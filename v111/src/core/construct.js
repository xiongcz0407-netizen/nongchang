// 建造队列（12-09，设计12A 第五节 3）：建筑升级要 金币 + 蓝图 + 时间；同一时间只能升 1 栋（农舍 10 级起 2 栋）；升级中照常用。
// 新建一栋也走时间（小木屋 1 分钟、加工坊 30 分钟、动物房 10 分钟；厨房马上好），新建不占升级队列。
// 沙漏 1 个 = 减 5 分钟；「直接完成」先用沙漏，不够的差多少分钟花多少钻石（1 钻石 = 1 分钟，最少 1）。
// s.build = { jobs: [{ key, kind: 'up' | 'new', toLv?, start, end }] }
//   key：升级 'kitchen' / 'store' / 'ws:<id>'；新建 'house' / 'ws:<id>' / 'pen:<id>'
// 等级：显示等级 = 内部 lv + 1（厨房 lv 0 = 1 级）；toLv = 升到第几级，查 home.json build.table。
import { cfg } from './config.js';
import { bus } from './events.js';
import { spendGold } from './level.js';
import { addRes } from './herogrow.js';
import { spendDiamond } from './grant.js';
import { kitchenUpgradeInfo, upgradeKitchen } from './kitchen.js';
import { storeUpgradeInfo, upgradeStore } from './store.js';
import { wsUpgrade, buildWorkshop, workshopOpen } from './workshop.js';
import { buildPen, animalsOpen } from './animals.js';
import { buildInfo, build, freeWorkers } from './buildings.js';
import { fhState, farmhouseOpen } from './growth.js'; // 12-11 农舍

const B = () => cfg.home.build;
const MIN = 60e3;
const st = (s) => s.build || (s.build = { jobs: [] });
export const jobOf = (s, key) => st(s).jobs.find((j) => j.key === key) || null;
/** 同时能升几栋 */
export const upQueueSize = (s) => B().queue + ((s.farmhouse?.lv || 0) >= B().queueFarmhouseLv ? 1 : 0) + (s.buildBonus || 0);
export const upJobs = (s) => st(s).jobs.filter((j) => j.kind === 'up');
/** 升到第 toLv 级要多少蓝图、几分钟（表外的按最后一档） */
export function upCost(toLv) {
  const T = B().table, keys = Object.keys(T).map(Number).sort((a, b) => a - b);
  const k = keys.filter((x) => x <= toLv).pop() ?? keys[0];
  return T[k];
}

// ---------- 升级 ----------
function rawUp(s, key) {
  if (key === 'kitchen') { const u = kitchenUpgradeInfo(s); return { lv: u.lv, price: u.price, reason: u.reason === 'gold' ? null : u.reason, apply: () => upgradeKitchen(s, { paid: true }) }; }
  if (key === 'store') { const u = storeUpgradeInfo(s); return { lv: u.lv, price: u.price, reason: u.reason === 'gold' ? null : u.reason, apply: () => upgradeStore(s, { paid: true }) }; }
  if (key === 'farmhouse') { // 12-11 农舍 1～10 级，每级开 6 个科技
    const fh = fhState(s), F = cfg.growth.farmhouse;
    if (!fh.lv) return { lv: 0, price: 0, reason: 'notBuilt' };
    if (fh.lv >= F.maxLv) return { lv: fh.lv - 1, price: 0, reason: 'max' };
    return { lv: fh.lv - 1, price: F.upPrice[fh.lv - 1], reason: null, apply: () => { fh.lv += 1; bus.emit('farmhouseUp', { lv: fh.lv }); } };
  }
  if (key.startsWith('ws:')) {
    const id = key.slice(3), x = s.ws[id], L = cfg.workshops.levels;
    if (!x) return { lv: 0, price: 0, reason: 'notBuilt' };
    if (x.lv >= L.queue.length - 1) return { lv: x.lv, price: 0, reason: 'max' };
    return { lv: x.lv, price: L.upgradePrice[x.lv], reason: null, apply: () => wsUpgrade(s, id, { paid: true }) };
  }
  return null;
}
/** 升级按钮：{ key, lv, toLv, price, bp, min, can, reason, job } ；reason：max / notBuilt / noKitchen / busy（这栋在升）/ queue（队列满）/ blueprint / gold */
export function upInfo(s, key, t) {
  const r = rawUp(s, key); if (!r) return null;
  const lv = r.lv + 1, toLv = lv + 1, c = upCost(toLv), job = jobOf(s, key);
  let reason = r.reason;
  if (!reason && job) reason = 'busy';
  else if (!reason && upJobs(s).length >= upQueueSize(s)) reason = 'queue';
  else if (!reason && (s.res.blueprint || 0) < c.bp) reason = 'blueprint';
  else if (!reason && s.gold < r.price) reason = 'gold';
  return { key, lv, toLv, price: r.price, bp: c.bp, min: c.min, can: !reason, reason, job: job ? jobView(job, t) : null };
}
export function startUp(s, key, t) {
  const u = upInfo(s, key, t); if (!u) return { ok: false, reason: 'bad' };
  if (!u.can) return { ok: false, reason: u.reason };
  spendGold(s, u.price, 'buildUp'); if (u.bp) addRes(s, 'blueprint', -u.bp, 'buildUp');
  const job = { key, kind: 'up', toLv: u.toLv, start: t, end: t + u.min * MIN };
  st(s).jobs.push(job);
  bus.emit('buildStart', { key, kind: 'up', toLv: u.toLv, end: job.end });
  return { ok: true, end: job.end };
}

// ---------- 新建 ----------
function rawNew(s, key) {
  if (key === 'house') { const b = buildInfo(s, 'house'); return { price: b.price, min: B().newMin.house, reason: b.reason === 'gold' ? null : b.reason, apply: () => build(s, 'house', 0, { paid: true }) }; }
  if (key.startsWith('ws:')) {
    const id = key.slice(3), w = cfg.workshops.workshops[id]; if (!w) return null;
    const reason = !workshopOpen(s) ? 'locked' : s.ws[id] ? 'built' : freeWorkers(s) < w.workers ? 'workers' : null;
    return { price: w.price, min: B().newMin.workshop, reason, workers: w.workers, apply: () => buildWorkshop(s, id, { paid: true }) };
  }
  if (key === 'farmhouse') { const F = cfg.growth.farmhouse; return { price: F.price, min: F.buildMin, reason: !farmhouseOpen(s) ? 'locked' : fhState(s).lv ? 'built' : null, apply: () => { fhState(s).lv = 1; bus.emit('built', { id: 'farmhouse' }); } }; }
  if (key.startsWith('pen:')) {
    const id = key.slice(4), b = cfg.animals.buildings[id]; if (!b) return null;
    const reason = !animalsOpen(s) ? 'locked' : s.pens[id] ? 'built' : null;
    return { price: b.price, min: B().newMin.pen, reason, apply: (t) => buildPen(s, id, t, { paid: true }) };
  }
  return null;
}
/** 新建：{ key, price, min, can, reason, job } ；reason 同各自的 build（level / max / locked / built / workers / gold）+ busy（正在建） */
export function newInfo(s, key, t) {
  const r = rawNew(s, key); if (!r) return null;
  const job = jobOf(s, key);
  let reason = job ? 'busy' : r.reason;
  if (!reason && s.gold < r.price) reason = 'gold';
  return { key, price: r.price, min: r.min, can: !reason, reason, job: job ? jobView(job, t) : null };
}
export function startNew(s, key, t) {
  const u = newInfo(s, key, t); if (!u) return { ok: false, reason: 'bad' };
  if (!u.can) return { ok: false, reason: u.reason, lack: u.reason === 'workers' ? rawNew(s, key).workers - freeWorkers(s) : 0 };
  spendGold(s, u.price, 'build');
  const r = rawNew(s, key); if (r.workers) s.pop.used += r.workers; // 工人开工就占上
  const job = { key, kind: 'new', start: t, end: t + u.min * MIN };
  st(s).jobs.push(job);
  bus.emit('buildStart', { key, kind: 'new', end: job.end });
  return { ok: true, end: job.end };
}

// ---------- 到点 / 加速 ----------
/** 每秒调：到点的建好 → 好了几个 */
export function settleBuild(s, t) {
  let n = 0;
  for (const j of st(s).jobs.slice()) {
    if (j.end > t) continue;
    st(s).jobs.splice(st(s).jobs.indexOf(j), 1);
    const r = j.kind === 'up' ? rawUp(s, j.key) : rawNew(s, j.key);
    if (r && r.apply) r.apply(j.end);
    n++; bus.emit('buildDone', { key: j.key, kind: j.kind, toLv: j.toLv || 1 });
  }
  return n;
}
export const jobView = (j, t) => ({ key: j.key, kind: j.kind, toLv: j.toLv || 1, start: j.start, end: j.end, left: Math.max(0, j.end - t), pct: Math.min(1, (t - j.start) / Math.max(1, j.end - j.start)) });
/** 建造面板：所有在建 / 在升的 */
export const jobsView = (s, t) => st(s).jobs.map((j) => jobView(j, t));
/** 加速：{ left, needHg, haveHg, useHg, diamond }（「直接完成」= 用 useHg 个沙漏 + diamond 钻石） */
export function speedInfo(s, key, t) {
  const j = jobOf(s, key); if (!j) return null;
  const left = Math.max(0, j.end - t), hgMs = B().hourglassMin * MIN;
  const needHg = Math.ceil(left / hgMs), haveHg = s.res.hourglass || 0, useHg = Math.min(needHg, haveHg);
  const rest = Math.max(0, left - useHg * hgMs), diamond = rest > 0 ? Math.max(1, Math.ceil(rest / MIN) * B().diamondPerMin) : 0;
  return { left, needHg, haveHg, useHg, diamond, can: (s.res.diamond || 0) >= diamond };
}
/** 用 n 个沙漏（不超过要的） */
export function useHourglass(s, key, n, t) {
  const v = speedInfo(s, key, t); if (!v) return { ok: false, reason: 'bad' };
  n = Math.min(n, v.needHg, v.haveHg); if (n <= 0) return { ok: false, reason: v.haveHg ? 'bad' : 'hourglass' };
  addRes(s, 'hourglass', -n, 'speed'); jobOf(s, key).end -= n * B().hourglassMin * MIN;
  bus.emit('buildSpeed', { key, hourglass: n });
  settleBuild(s, t);
  return { ok: true, used: n };
}
/** 直接完成：沙漏先用、不够的花钻石 */
export function finishNow(s, key, t) {
  const v = speedInfo(s, key, t); if (!v) return { ok: false, reason: 'bad' };
  if (!v.can) return { ok: false, reason: 'diamond', diamond: v.diamond };
  if (v.useHg) addRes(s, 'hourglass', -v.useHg, 'speed');
  if (v.diamond) spendDiamond(s, v.diamond, 'speed');
  jobOf(s, key).end = t;
  bus.emit('buildSpeed', { key, hourglass: v.useHg, diamond: v.diamond });
  settleBuild(s, t);
  return { ok: true, hourglass: v.useHg, diamond: v.diamond };
}
