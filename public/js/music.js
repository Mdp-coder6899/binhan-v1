// Một nguồn nhạc nền dùng chung cho toàn bộ Bình An Tự (người chơi chọn bài trong bảng 🎵).
// Âm lượng và chuyển trạng thái được làm mượt bằng Web Audio. start(url, { loop }) — loop=false thì
// khi hết bài gọi setOnEnded(...) để phát bài kế. Đổi bài dùng LẠI cùng một thẻ <audio>: iPhone chỉ cho
// tự phát tiếp (không cần chạm) trên thẻ đã được người dùng "mở khóa" bằng một lần chạm trước đó.
const MUSIC_GAIN = .42;
const FADE_IN_SECONDS = 1.8;
const FADE_OUT_SECONDS = 1.1;

export function createMusic(ctx, destination) {
  const gain = ctx && destination ? ctx.createGain() : null;
  if (gain) { gain.gain.value = 0; gain.connect(destination); }

  let audio = null, source = null, url = '', volume = .32, duck = 1;
  let playing = false, hidden = false, stopTimer = 0, fadeFrame = 0, generation = 0;
  let errorHandler = () => {}, endedHandler = () => {};

  function targetGain() { return playing && !hidden ? volume * duck * MUSIC_GAIN : 0; }

  function silenceOutput() {
    if (gain && ctx) {
      const now = ctx.currentTime;
      gain.gain.cancelScheduledValues(now);
      gain.gain.setValueAtTime(0, now);
    } else if (audio) {
      cancelAnimationFrame(fadeFrame);
      audio.volume = 0;
    }
  }

  function applyLevel(seconds = .5) {
    if (gain && ctx) {
      const now = ctx.currentTime, param = gain.gain, target = targetGain();
      param.cancelScheduledValues(now);
      param.setValueAtTime(param.value, now);
      param.linearRampToValueAtTime(target, now + Math.max(.01, seconds));
      return;
    }
    if (!audio) return;
    cancelAnimationFrame(fadeFrame);
    const el = audio, from = el.volume, to = targetGain(), start = performance.now(), duration = Math.max(.01, seconds) * 1000;
    const step = now => {
      if (audio !== el) return;
      const p = Math.min(1, (now - start) / duration);
      el.volume = from + (to - from) * p;
      if (p < 1) fadeFrame = requestAnimationFrame(step);
    };
    fadeFrame = requestAnimationFrame(step);
  }

  function disposeAudio() {
    if (!audio) return;
    const old = audio;
    old.pause();
    old.removeAttribute('src');
    old.load();
    if (source) { try { source.disconnect(); } catch {} }
    audio = null; source = null; url = '';
  }

  function prepareAudio(nextUrl, loop) {
    if (audio && url === nextUrl) { audio.loop = loop; if (audio.error) audio.load(); return; }
    // Đã có thẻ <audio> (đã được mở khóa) → chỉ đổi nguồn, giữ nguyên kết nối Web Audio.
    if (audio) { audio.loop = loop; audio.src = nextUrl; url = nextUrl; return; }
    const el = new Audio();
    el.preload = 'none';
    el.loop = loop;
    el.playsInline = true;
    el.crossOrigin = 'anonymous';
    el.volume = gain ? 1 : 0;
    el.addEventListener('error', () => {
      if (audio === el) errorHandler(el.error || new Error('Không tải được file nhạc nền.'));
    });
    el.addEventListener('ended', () => { if (audio === el && playing && !el.loop) endedHandler(); });
    el.src = nextUrl;
    audio = el; url = nextUrl;
    if (ctx && gain) {
      try { source = ctx.createMediaElementSource(el); source.connect(gain); }
      catch { source = null; }
    }
  }

  return {
    get playing() { return playing; },
    get url() { return url; },
    start(nextUrl, { loop = true } = {}) {
      if (!nextUrl) return Promise.reject(new Error('Chưa cấu hình file nhạc nền.'));
      let startGeneration;
      try {
        prepareAudio(nextUrl, loop);
        startGeneration = ++generation;
        clearTimeout(stopTimer);
        playing = true;
        silenceOutput();

        // Gọi resume và play trực tiếp trong thao tác người dùng để tương thích Safari iOS.
        let resumePromise = Promise.resolve();
        if (ctx && ctx.state === 'suspended') resumePromise = ctx.resume();
        const playPromise = audio.play();
        return Promise.all([resumePromise, Promise.resolve(playPromise)]).then(() => {
          if (startGeneration === generation && playing) applyLevel(FADE_IN_SECONDS);
          return true;
        }, error => {
          if (startGeneration === generation) { playing = false; applyLevel(.15); }
          throw error;
        });
      } catch (error) {
        if (startGeneration === generation) { playing = false; applyLevel(.15); }
        return Promise.reject(error);
      }
    },
    stop() {
      playing = false;
      const currentGeneration = ++generation;
      clearTimeout(stopTimer);
      applyLevel(FADE_OUT_SECONDS);
      stopTimer = setTimeout(() => {
        if (currentGeneration === generation && !playing) audio?.pause();
      }, FADE_OUT_SECONDS * 1000 + 80);
    },
    setVolume(value) {
      volume = Math.max(0, Math.min(1, Number(value) || 0));
      applyLevel(.16);
    },
    setDuck(on) { duck = on ? .25 : 1; applyLevel(.8); },
    setHall() {},
    setHidden(value) {
      hidden = !!value;
      applyLevel(hidden ? .25 : .7);
    },
    setOnError(handler) { errorHandler = typeof handler === 'function' ? handler : () => {}; },
    setOnEnded(handler) { endedHandler = typeof handler === 'function' ? handler : () => {}; }
  };
}
