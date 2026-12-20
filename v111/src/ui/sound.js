// 声音（开发2，2-05；13-01 换成真声音）：assets/sfx/<名字>.mp3，加载页一次解码好，WebAudio 播；
// 没有文件（或没加载好）的才用下面的代码合成音。pop 连击用 playbackRate 每连一下 +4%（最多 +50%）。
export const SFX_NAMES = ['tap', 'pop', 'plant', 'water', 'coin', 'cash', 'levelup', 'error', 'panel', 'build', 'unlock', 'popout', 'claim', 'expedition_go', 'expedition_back',
  'ssr', 'sr', 'card_flip', 'gacha_fly', 'hit', 'slash', 'arrow', 'magic', 'heal', 'shield', 'crit', 'ult', 'victory', 'defeat', 'boss_appear', 'war_horn', 'eat', 'pet', 'star', 'chest_open', 'ticket',
  'dodge', 'dash', 'stun', 'freeze', 'knockup', 'death', 'ur', 'talk', 'mail', 'hourglass', 'splash', 'forge']; // 16-02 补的 12 个
// 浏览器规矩：第一次点屏幕后才能出声（unlockAudio 在 pointerdown 里调）。开关存本机 nc_sound（'0' = 关）。
const KEY = 'nc_sound';
let ac = null, master = null, on = true;
try { on = localStorage.getItem(KEY) !== '0'; } catch { on = true; }
const last = new Map(); // 同一种声音 40ms 内只响一次（一键收菜不会炸耳朵）

export const soundOn = () => on;
export function setSound(v) { on = !!v; try { localStorage.setItem(KEY, on ? '1' : '0'); } catch { /* 存不了就算了 */ } if (on) unlockAudio(); }
export function unlockAudio() {
  if (!on) return;
  const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
  if (!AC) return;
  if (!ac) { try { ac = new AC(); master = ac.createGain(); master.gain.value = 0.5; master.connect(ac.destination); } catch { ac = null; return; } }
  if (ac.state === 'suspended') ac.resume().catch(() => {});
}
/** 测试用：记下响过什么 */
export const _played = [];

function tone(t0, { f = 440, f2, type = 'sine', dur = 0.12, vol = 0.3, attack = 0.005 }) {
  const o = ac.createOscillator(), g = ac.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t0);
  if (f2) o.frequency.exponentialRampToValueAtTime(f2, t0 + dur);
  g.gain.setValueAtTime(0.0001, t0); g.gain.exponentialRampToValueAtTime(vol, t0 + attack); g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(t0, { dur = 0.2, vol = 0.2, freq = 1200, q = 1 }) {
  const n = Math.floor(ac.sampleRate * dur), buf = ac.createBuffer(1, n, ac.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = buf; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f); f.connect(g); g.connect(master); s.start(t0);
}

// ——— 声音文件：模块一加载（加载页时）就开始下载 + 解码 ———
const bufs = new Map();
let loading = null, bytes = 0;
/** 下载解码全部音效（只做一次）。返回 Promise<{ n, bytes }> */
export function loadSfx(base = 'assets/sfx/') {
  if (loading) return loading;
  const W = typeof window !== 'undefined' ? window : null;
  const OAC = W && (W.OfflineAudioContext || W.webkitOfflineAudioContext);
  if (!OAC || typeof fetch !== 'function') return (loading = Promise.resolve({ n: 0, bytes: 0 }));
  let dec; try { dec = new OAC(1, 1, 44100); } catch { return (loading = Promise.resolve({ n: 0, bytes: 0 })); }
  loading = Promise.all(SFX_NAMES.map((n) => fetch(base + n + '.mp3').then((r) => (r.ok ? r.arrayBuffer() : null))
    .then((ab) => { if (!ab) return; bytes += ab.byteLength; return dec.decodeAudioData(ab).then((b) => { bufs.set(n, b); }); })
    .catch(() => { /* 这个没有就用合成音 */ }))).then(() => ({ n: bufs.size, bytes }));
  return loading;
}
export const sfxLoaded = () => ({ n: bufs.size, bytes });
if (typeof window !== 'undefined' && typeof document !== 'undefined') loadSfx();
const VOL = { pop: 0.9, tap: 0.7, hit: 0.8, card_flip: 0.8, talk: 0.7 };
function playBuf(name, t, k) {
  const src = ac.createBufferSource(), g = ac.createGain();
  src.buffer = bufs.get(name);
  if (name === 'pop') src.playbackRate.value = 1 + Math.min(0.5, Math.max(0, k || 0) * 0.04);
  g.gain.value = (VOL[name] || 1) * (k && typeof k === 'object' && k.vol != null ? k.vol : 1); // 16-02：sfx('death', { vol: 0.5 }) src.connect(g); g.connect(master); src.start(t);
}

const SFX = {
  tap: (t) => tone(t, { f: 900, f2: 700, type: 'triangle', dur: 0.05, vol: 0.12 }),
  pop: (t, k = 0) => tone(t, { f: 420 + Math.min(k, 12) * 40, f2: 900 + Math.min(k, 12) * 60, type: 'sine', dur: 0.09, vol: 0.32 }), // 收菜「啵」，连击越来越高
  plant: (t) => { tone(t, { f: 300, f2: 180, type: 'triangle', dur: 0.08, vol: 0.2 }); noise(t, { dur: 0.06, vol: 0.08, freq: 600 }); },
  water: (t) => { noise(t, { dur: 0.25, vol: 0.18, freq: 2200, q: 2 }); tone(t + 0.02, { f: 1200, f2: 600, dur: 0.1, vol: 0.06 }); },
  coin: (t) => { tone(t, { f: 1320, type: 'square', dur: 0.07, vol: 0.08 }); tone(t + 0.06, { f: 1760, type: 'square', dur: 0.16, vol: 0.08 }); }, // 「叮」
  cash: (t) => { noise(t, { dur: 0.05, vol: 0.2, freq: 3000 }); tone(t + 0.05, { f: 2093, type: 'triangle', dur: 0.12, vol: 0.18 }); tone(t + 0.12, { f: 2637, type: 'triangle', dur: 0.3, vol: 0.18 }); }, // 收银机
  levelup: (t) => [523, 659, 784, 1047].forEach((f, i) => tone(t + i * 0.11, { f, type: 'sawtooth', dur: i === 3 ? 0.55 : 0.14, vol: 0.12 })), // 号角
  error: (t) => tone(t, { f: 220, f2: 160, type: 'square', dur: 0.14, vol: 0.08 }),
  ssr: (t) => { [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone(t + i * 0.09, { f, type: 'triangle', dur: 0.4, vol: 0.14 })); tone(t + 0.55, { f: 1568, type: 'sine', dur: 1.6, vol: 0.18, attack: 0.05 }); },
};
export function sfx(name, k) {
  _played.push(name); if (_played.length > 50) _played.shift();
  if (!on || !ac || ac.state !== 'running' || (!bufs.has(name) && !SFX[name])) return;
  const now = ac.currentTime, p = last.get(name) || 0;
  if (name !== 'pop' && now - p < 0.04) return;
  last.set(name, now);
  try { if (bufs.has(name)) playBuf(name, now + 0.005, k); else SFX[name](now + 0.005, k); } catch { /* 出不了声不影响玩 */ }
}
