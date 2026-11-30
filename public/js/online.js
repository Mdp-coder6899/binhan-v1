// =====================================================================
// KẾT NỐI MÁY CHỦ CỘNG ĐỒNG (Cloudflare Pages Functions + D1)
// Khi mở file tĩnh hoặc máy chủ chưa cấu hình, Online.ready = false và game
// chạy ở chế độ ngoại tuyến: không giả vờ có tính năng nhiều người.
// =====================================================================
// Phiên: tài khoản khách dùng mã phiên trong localStorage (như V1); tài khoản Google dùng cookie
// HttpOnly do máy chủ đặt (trình duyệt không đọc được, không lưu email/mã Google ở localStorage).
import { ACTIONS } from './catalog.js';

const TOKEN_KEY = 'acv_temple_token', GUEST_BACKUP = 'acv_temple_guest_backup';
const newRef = p => `${p}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
// Không gửi lên máy chủ những lượt chắc chắn bị từ chối (đang hồi / đã đủ trong ngày): trước đây ~90% lượt "earn"
// là bấm liên tục trong thời gian hồi, mỗi lượt vẫn tốn truy vấn D1.
const vnDay = () => new Date(Date.now() + 7 * 3600000).toISOString().slice(0, 10);
const lastTry = {}, cappedDay = {};

export const Online = {
  ready: false, enabled: true, me: null, listeners: new Set(), config: {},
  token() { try { return localStorage.getItem(TOKEN_KEY); } catch { return null; } },
  setToken(t) { try { t ? localStorage.setItem(TOKEN_KEY, t) : localStorage.removeItem(TOKEN_KEY); } catch {} },
  on(fn) { this.listeners.add(fn); return () => this.listeners.delete(fn); },
  emit() { for (const fn of this.listeners) try { fn(this.me); } catch (e) { console.error(e); } },
  get live() { return this.ready && this.enabled && !!this.me; },

  async probe() {
    try { const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 4000);
      const r = await fetch('/api/health', { cache: 'no-store', signal: ctl.signal }); clearTimeout(tm);
      const j = r.ok ? await r.json() : {}; this.config = j || {}; this.ready = r.ok && !!j.ok; } catch { this.ready = false; }
    return this.ready;
  },
  async api(path, { method = 'GET', body } = {}) {
    // x-ba: header riêng để máy chủ chặn yêu cầu giả mạo từ trang khác khi dùng cookie.
    const h = { 'content-type': 'application/json', 'x-ba': '1' }; const t = this.token(); if (t) h.authorization = 'Bearer ' + t;
    let r; try { r = await fetch('/api/' + path, { method, headers: h, body: body ? JSON.stringify(body) : undefined, cache: 'no-store', credentials: 'same-origin' }); }
    catch { const e = new Error('Mất kết nối máy chủ, thử lại sau'); e.status = 0; throw e; }
    let j = {}; try { j = await r.json(); } catch {}
    if (!r.ok) { const e = new Error(j.message || 'Máy chủ gặp lỗi'); e.status = r.status; e.code = j.error; e.data = j; throw e; }
    return j;
  },
  async connect(name, unit) {
    if (!this.enabled || !(await this.probe())) { this.me = null; this.emit(); return null; }
    try {
      // Phiên Google (cookie) hoặc mã khách đã có → dùng lại; không có thì tạo tài khoản khách như V1.
      try { const s = await this.api('auth/session'); if (!s.signedIn) { const e = new Error(s.merged ? 'Tài khoản khách này đã hợp nhất vào tài khoản Google. Hãy đăng nhập Google.' : 'no session'); e.status = 401; if (s.merged) e.code = 'merged'; throw e; }
        this.me = await this.api('me');
        if (name && (this.me.user.name !== name || this.me.user.unit !== unit)) {
          // Tên mới vừa bị người khác dùng mất: vẫn kết nối bằng tên cũ, chỉ cập nhật đơn vị; game báo cho người chơi.
          try { await this.api('me/update', { method: 'POST', body: { name, unit } }); }
          catch (e) { if (e.code !== 'name_taken') throw e; this.nameRejected = { name, message: e.message }; if (this.me.user.unit !== unit) await this.api('me/update', { method: 'POST', body: { unit } }); }
          this.me = await this.api('me');
        }
        this.emit(); return this.me;
      } catch (e) {
        if (e.status !== 401) throw e;
        if (e.code === 'merged') { this.setToken(null); this.me = null; this.emit(); throw e; }
        this.setToken(null);
      }
      const r = await this.api('auth/anon', { method: 'POST', body: { name, unit } });
      this.setToken(r.token); this.me = await this.api('me'); this.emit(); return this.me;
    } catch (e) { console.warn('Không kết nối được cộng đồng:', e.message); this.me = null; this.emit(); throw e; }
  },
  async refresh() { if (!this.ready || !this.enabled || !this.me) return null; try { this.me = await this.api('me'); this.emit(); } catch {} return this.me; },
  apply(r) { if (this.me && r && typeof r.balance === 'number') { Object.assign(this.me, { balance: r.balance, earned: r.earned, level: r.level }); this.emit(); } return r; },

  // Ghi nhận hoạt động: instant (nút bấm) hoặc phiên có đo thời gian phía máy chủ.
  async instant(action) {
    if (!this.live) return null;
    const A = ACTIONS[action], now = Date.now(), skip = reason => ({ amount: 0, reason, balance: this.me.balance, earned: this.me.earned, level: this.me.level });
    if (A && cappedDay[action] === vnDay()) return skip('daily');
    if (A && now - (lastTry[action] || 0) < A.cooldown * 1000) return skip('cooldown');
    lastTry[action] = now;
    try { const r = await this.api('earn', { method: 'POST', body: { action, ref: newRef(action) } }); if (r?.reason === 'daily') cappedDay[action] = vnDay(); return this.apply(r); }
    catch (e) { console.warn(e.message); return { error: e.message }; }
  },
  async begin(action) { if (!this.live) return null; try { return (await this.api('session/start', { method: 'POST', body: { action } })).sid; } catch (e) { console.warn(e.message); return null; } },
  async finish(sid) { if (!sid || !this.live) return null; try { return this.apply(await this.api('session/finish', { method: 'POST', body: { sid } })); } catch (e) { return { error: e.message, code: e.code }; } },
  /** Kiểm tra pháp danh: { ok, own } | ném lỗi code 'name_taken' / 'name'. Mất mạng → { ok: true, unchecked: true } (máy chủ kiểm tra lại khi lưu). */
  async checkName(name) { try { return await this.api('names/check?name=' + encodeURIComponent(name)); } catch (e) { if (e.code === 'name_taken' || e.status === 400) throw e; return { ok: true, unchecked: true }; } },
  async rename(name) { const r = await this.api('me/update', { method: 'POST', body: { name } }); this.me.user = r.user; this.emit(); return r.user; },
  async setSchool(school) { if (!this.live) return; const r = await this.api('me/update', { method: 'POST', body: { school } }); this.me.user = r.user; this.emit(); },
  buy(item) { return this.api('shop/buy', { method: 'POST', body: { item, ref: newRef('buy') } }).then(r => { this.me.inventory = r.inventory; return this.apply(r); }); },
  equip(slot, item) { return this.api('equip', { method: 'POST', body: { slot, item } }).then(r => { this.me.user.equip = r.equip; this.emit(); return r; }); },
  gift(to, item) { return this.api('gift', { method: 'POST', body: { to, item, ref: newRef('gift') } }).then(r => { this.me.inventory = r.inventory; this.emit(); return r; }); },

  // ---- Tài khoản Google ----
  get isGoogle() { return !!this.me?.account?.google; },
  /** Gửi ID token Google lên máy chủ. opts: { dry, resolve: 'switch'|'merge', name, unit }. */
  async google(credential, opts = {}) {
    if (!this.ready && !(await this.probe())) { const e = new Error('Chưa kết nối được máy chủ để đăng nhập'); e.status = 0; throw e; }
    const r = await this.api('auth/google', { method: 'POST', body: { credential, ...opts } });
    if (['linked', 'merged', 'switched', 'signed_in', 'created'].includes(r.status)) {
      const t = this.token();
      // Chuyển sang tài khoản Google khác: giữ lại mã khách cũ (tài khoản khách không bị xóa) để có thể quay lại.
      if (t && r.status === 'switched') try { localStorage.setItem(GUEST_BACKUP, t); } catch {}
      this.setToken(null); this.enabled = true;
      this.me = await this.api('me'); this.emit();
    }
    return r;
  },
  async logout() { await this.api('auth/logout', { method: 'POST', body: {} }); this.me = null; this.emit(); },
  hasGuestBackup() { try { return !!localStorage.getItem(GUEST_BACKUP); } catch { return false; } },
  async restoreGuest() { let t = null; try { t = localStorage.getItem(GUEST_BACKUP); } catch {} if (!t) return null; this.setToken(t); try { localStorage.removeItem(GUEST_BACKUP); } catch {} this.me = await this.api('me'); this.emit(); return this.me; },
  getData() { return this.api('me/data'); },
  putData(data, rev) { return this.api('me/data', { method: 'POST', body: { data, rev } }); }
};
