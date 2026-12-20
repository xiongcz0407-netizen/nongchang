// 新手引导 + 新功能第一次引导（12-15，设计14）。只管逻辑：现在该框什么、说什么、做完没有、给奖励；画法（闪框、手指、遮罩、大壮对话）在开发2。
// 配置 src/config/guides.json：main = 强制 8 段，features = 新功能引导。
// s.guide = { main: 第几段（0 起，= 段数 就是走完了）, step: 段里第几步, seen: { 功能: 1 }, queue: [等着的功能], fstep: 当前功能第几步 }
// 界面要做的：
//   - guideView(s) → 现在的一步 { kind: 'main' | 'feature', id, name, step, steps, t（框的目标 id）, say, face（17-05：跟 say 一样长的表情，没写的是 talk）, force（遮罩、只能点框里）, pause, skip（能不能 ✕） } 或 null
//   - 玩家点了某个目标：guideTap(s, 目标id, t)（不是当前那步的目标就不管）；说话那步点一下：guideNext(s, t)
//   - 打开某个界面要触发的（铲掉、商城）：guideUi(s, 'uproot' | 'shop', t)
//   - 功能引导 ✕ / 点框外：guideSkip(s)
//   - 弹窗开着时界面自己先别画引导（设计14 第一节 5）
//   事件（planted、orderDone…）由 attachGuide 接上 bus，自动往下走。
import { cfg } from './config.js';
import { bus } from './events.js';
import { featureLv } from './level.js';
import { grant } from './grant.js';

const G = () => cfg.guides;
const st = (s) => s.guide || (s.guide = { main: 0, step: 0, seen: {}, queue: [], fstep: 0 });
export const mainDone = (s) => st(s).main >= G().main.length;
const CHECK = {
  allPlanted: (s) => (s.plots || []).every((p) => p.crop || p.tree || p.locked),
};
const match = (step, ev, d) => step.ev === ev && (!step.where || Object.entries(step.where).every(([k, v]) => d && d[k] === v));
/** 现在的一步（没有 = null） */
export function guideView(s) {
  const g = st(s);
  if (!mainDone(s)) {
    const seg = G().main[g.main]; if (s.lv < seg.lv) return null; // 等级没到：先自由玩（任务条带路）
    const step = seg.steps[g.step]; if (!step) return null;
    return { kind: 'main', id: seg.id, name: seg.name, seg: g.main, step: g.step, steps: seg.steps.length, t: step.t || null, say: step.say || null, face: step.say ? step.say.map((_, i) => (step.face && step.face[i]) || 'talk') : null, force: true, pause: !!step.pause, skip: false };
  }
  const fid = g.queue[0]; if (!fid) return null;
  const f = G().features.find((x) => x.id === fid); if (!f) { g.queue.shift(); return guideView(s); }
  const step = f.steps[g.fstep]; if (!step) return null;
  return { kind: 'feature', id: f.id, name: f.name, step: g.fstep, steps: f.steps.length, t: step.t || null, say: step.say || null, face: step.say ? step.say.map((_, i) => (step.face && step.face[i]) || 'talk') : null, force: false, pause: !!step.pause, skip: true };
}
function finishMain(s, t) {
  const g = st(s), seg = G().main[g.main];
  if (seg.reward) grant(s, seg.reward, 'guide');
  bus.emit('guideDone', { kind: 'main', id: seg.id, reward: seg.reward || null });
  g.main += 1; g.step = 0;
  if (mainDone(s)) bus.emit('guideMainDone', {});
}
function finishFeature(s) {
  const g = st(s), fid = g.queue.shift(), f = G().features.find((x) => x.id === fid);
  g.seen[fid] = 1; g.fstep = 0;
  if (f && f.reward) grant(s, f.reward, 'guide');
  bus.emit('guideDone', { kind: 'feature', id: fid, reward: (f && f.reward) || null });
}
/** 往前走一步（main 走到段尾就给奖励进下一段） */
function advance(s, n, t) {
  const g = st(s);
  if (!mainDone(s)) { g.step = n; if (g.step >= G().main[g.main].steps.length) finishMain(s, t); return; }
  g.fstep = n; const f = G().features.find((x) => x.id === g.queue[0]); if (f && g.fstep >= f.steps.length) finishFeature(s);
}
const curSteps = (s) => { const g = st(s); if (!mainDone(s)) return { steps: G().main[g.main].steps, i: g.step, lvOk: s.lv >= G().main[g.main].lv }; const f = G().features.find((x) => x.id === g.queue[0]); return f ? { steps: f.steps, i: g.fstep, lvOk: true } : null; };
/** 点了一个目标 */
export function guideTap(s, target, t) {
  const v = guideView(s); if (!v || !v.t || v.t !== target) return false;
  const c = curSteps(s); if (c.steps[c.i].ev) return false; // 要等事件的步，点了不算
  advance(s, c.i + 1, t); return true;
}
/** 说话那步：点一下下一句 / 下一步 */
export function guideNext(s, t) { const c = curSteps(s); if (!c || !c.lvOk) return false; const step = c.steps[c.i]; if (!step || step.t || step.ev) return false; advance(s, c.i + 1, t); return true; }
/** 事件：当前这步或后面某一步等的就是它 → 跳到那步后面（前面的点击步跳过） */
export function guideEvent(s, ev, d, t) {
  const c = curSteps(s); if (!c || !c.lvOk) return false;
  for (let k = c.i; k < c.steps.length; k++) {
    const step = c.steps[k];
    if (match(step, ev, d)) { if (step.check && CHECK[step.check] && !CHECK[step.check](s)) return false; advance(s, k + 1, t); return true; }
  }
  return false;
}
/** 功能引导 ✕：记看过，不给奖励 */
export function guideSkip(s) { const g = st(s); if (!mainDone(s) || !g.queue.length) return false; const fid = g.queue.shift(); g.seen[fid] = 1; g.fstep = 0; bus.emit('guideSkip', { id: fid }); return true; }
/** 排一个功能引导（看过的、排着的不重复） */
export function guideQueue(s, fid) { const g = st(s); if (g.seen[fid] || g.queue.includes(fid) || !G().features.some((f) => f.id === fid)) return false; g.queue.push(fid); bus.emit('guideQueued', { id: fid }); return true; }
/** 界面叫一下（第一次点长着的地 → 'uproot'、第一次打开商城 → 'shop'） */
export function guideUi(s, key, t) { let n = 0; for (const f of G().features) if (f.on.ui === key && guideQueue(s, f.id)) n++; return n > 0; }
/** 按现在的状态看有没有该开始的功能引导（升级后、事件后调） */
export function guideScan(s, d = {}) {
  for (const f of G().features) {
    const o = f.on; let ok = false;
    if (o.feature) ok = s.lv >= featureLv(o.feature);
    else if (o.lv) ok = s.lv >= o.lv;
    else if (o.loginDays) ok = (s.login?.days || 0) >= o.loginDays;
    else if (o.stage) ok = (s.wild?.best || 0) >= o.stage;
    else if (o.pulls) ok = (s.gacha?.pulls || 0) >= o.pulls;
    else if (o.res) ok = (s.res?.[o.res] || 0) > 0;
    if (ok) guideQueue(s, f.id);
  }
}
/** 接上事件（main / 测试 attach 一次） */
export function attachGuide(getState, now) {
  const evs = new Set([...G().main.flatMap((x) => x.steps.map((y) => y.ev)), ...G().features.flatMap((x) => x.steps.map((y) => y.ev)), ...G().features.map((x) => x.on.ev)].filter(Boolean));
  for (const ev of evs) bus.on(ev, (d) => {
    const s = getState(); if (!s) return;
    for (const f of G().features) if (f.on.ev === ev && (!f.on.where || Object.entries(f.on.where).every(([k, v]) => d && d[k] === v))) guideQueue(s, f.id);
    guideEvent(s, ev, d || {}, now());
  });
  for (const ev of ['levelUp', 'gacha', 'battle', 'res', 'loginDay']) bus.on(ev, () => { const s = getState(); if (s && mainDone(s)) guideScan(s); });
}
/** 调试：重置 / 跳到第 n 段 */
export function guideReset(s) { s.guide = { main: 0, step: 0, seen: {}, queue: [], fstep: 0 }; }
export function guideJump(s, n) { const g = st(s); g.main = Math.max(0, Math.min(G().main.length, n)); g.step = 0; }
/** 老档：有英雄或 ≥ 5 级 → 强制段算走完（不给奖励）；老功能用过的算看过；V1.1 新的照样引导（到了等级的先排上） */
const USED = {
  kitchen: (s) => !!s.kitchen?.built, feed: (s) => Object.values(s.heroes || {}).some((h) => h.food < 100 || h.mood > 50), station: (s) => Object.values(s.station || {}).some((x) => x && x.length),
  auto: (s) => !!s.auto?.kitchen, lv: () => true, signin: (s) => (s.signin?.got || []).length > 0, visit: (s) => (s.visitLog?.perUser && Object.keys(s.visitLog.perUser).length > 0) || (s.friends?.list || []).length > 0,
  guard: (s) => Object.keys(s.guards || {}).length > 0, exped: (s) => (s.exped?.slots || []).some(Boolean) || (s.stats?.exped || 0) > 0, alliance: (s) => (s.alliance?.coins || 0) > 0 || !!s.world,
  wboss: (s) => (s.wboss?.best || 0) > 0 || !!s.world, citywar: (s) => (s.alliance?.merit || 0) > 0 || !!s.world, equip: (s) => (s.gear?.list || []).length > 0, workshop: (s) => Object.keys(s.ws || {}).length > 0,
};
export function migrateGuide(s) {
  const g = { main: 0, step: 0, seen: {}, queue: [], fstep: 0 };
  const old = Object.keys(s.heroes || {}).length > 0 || s.lv >= 5;
  if (old) g.main = G().main.length;
  for (const f of G().features) {
    if (f.v11) continue;
    const reached = f.on.feature ? s.lv >= featureLv(f.on.feature) : f.on.lv ? s.lv >= f.on.lv : old;
    if (old && reached && (!USED[f.used] || USED[f.used](s))) g.seen[f.id] = 1; // 老版本就有的功能：用过的算看过；没用过的照样引导
  }
  s.guide = g;
  if (old) guideScan(s);
  return s;
}
