// Giả lập tối thiểu API D1 của Cloudflare bằng node:sqlite, chỉ dùng để chạy thử cục bộ.
// Hỗ trợ: prepare().bind().first()/all()/run(), batch() trong một giao dịch, exec().
import { DatabaseSync } from 'node:sqlite';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const norm = args => args.map(v => (v === undefined ? null : typeof v === 'boolean' ? (v ? 1 : 0) : v));
const plain = row => (row ? { ...row } : null);

export function createD1(file = ':memory:', migrationsDir) {
  const db = new DatabaseSync(file);
  db.exec('PRAGMA journal_mode=WAL; PRAGMA busy_timeout=3000;');
  // Giống "wrangler d1 migrations apply": mỗi file chỉ chạy một lần (có migration ALTER TABLE không chạy lại được).
  if (migrationsDir) {
    db.exec('CREATE TABLE IF NOT EXISTS _shim_migrations (name TEXT PRIMARY KEY)');
    const done = new Set(db.prepare('SELECT name FROM _shim_migrations').all().map(r => r.name));
    for (const f of readdirSync(migrationsDir).filter(x => x.endsWith('.sql')).sort()) {
      if (done.has(f)) continue;
      db.exec('BEGIN'); try { db.exec(readFileSync(join(migrationsDir, f), 'utf8')); db.prepare('INSERT INTO _shim_migrations(name) VALUES(?)').run(f); db.exec('COMMIT'); } catch (e) { db.exec('ROLLBACK'); throw e; }
    }
  }

  const execOne = (sql, args) => {
    const st = db.prepare(sql);
    if (st.columns().length) return { success: true, results: st.all(...norm(args)).map(plain), meta: { changes: 0 } };
    const r = st.run(...norm(args));
    return { success: true, results: [], meta: { changes: Number(r.changes), last_row_id: Number(r.lastInsertRowid) } };
  };
  class Stmt {
    constructor(sql, args = []) { this.sql = sql; this.args = args; }
    bind(...args) { return new Stmt(this.sql, args); }
    async first(col) { const r = execOne(this.sql, this.args).results[0] || null; return col && r ? r[col] : r; }
    async all() { return execOne(this.sql, this.args); }
    async run() { return execOne(this.sql, this.args); }
  }
  return {
    raw: db,
    prepare: sql => new Stmt(sql),
    async batch(stmts) {
      db.exec('BEGIN IMMEDIATE');
      try { const out = stmts.map(s => execOne(s.sql, s.args)); db.exec('COMMIT'); return out; }
      catch (e) { db.exec('ROLLBACK'); throw e; }
    },
    async exec(sql) { db.exec(sql); return { count: 1 }; }
  };
}
