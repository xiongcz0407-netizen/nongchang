// 农场逻辑（1-02）：地块种 / 浇水 / 4 阶段生长 / 缺水停住 / 收获 / 离线补算 / 扩地。
// 时间一律用游戏时间戳 t（clock.now()），不按帧数。
//
// 地块 plot = { id, x, y, crop, plantedAt, waterNeed, waterDone, stage, grown, at }
//   crop       作物 id，空地 = null
//   waterNeed  要浇几次；waterDone 浇了几次
//   stage      0 种子 / 1 芽 / 2 长高 / 3 成熟
//   grown      已经长了多少毫秒（缺水时不加）；at 上次结算的时间
// 浇水点：第 1 次在种下时（grown = 0），第 2 次在进入「长高」时（grown = 生长 × 2/3）。
import { cfg } from './config.js';
import { bus } from './events.js';
import { addExp, spendGold, hasFeature } from './level.js';
import { addItem, storeFree } from './store.js';
import { stationBonus, stationParam } from './station.js';
import { ally } from './allybonus.js';
import { harvestAllTrees, treeRipe } from './trees.js';

const growMs = (c) => c.grow * 1000;
/** 这块地要长多少毫秒（种下时按驻场农技定好，存在 p.gms；老存档没有就按配置） */
const gmsOf = (p) => p.gms || growMs(cfg.crop[p.crop]);
/** 第 k 次浇水在长到多少毫秒时（k 从 0 起） */
export const waterGate = (c, k) => (k === 0 ? 0 : Math.round(growMs(c) * 2 / 3));
const gate = (p, k) => (k === 0 ? 0 : Math.round(gmsOf(p) * 2 / 3));
const stageOf = (p, grown) => (grown >= gmsOf(p) ? 3 : Math.min(2, Math.floor(grown / (gmsOf(p) / 3))));
/** 种下时定生长时间：驻场农技 growLong（长作物）/ growShort（短作物）/ growAll（N、R 效率） */
export function plantGrowMs(s, c) {
  const long = c.grow > cfg.battle.station.longCropSec;
  const k = 1 + stationBonus(s, 'plot', long ? 'growLong' : 'growShort') + stationBonus(s, 'plot', 'growAll') + ally(s, 'grow'); // 9-03 联盟科技「沃土」
  return Math.max(1000, Math.round(growMs(c) * Math.max(0.3, k)));
}

export function newPlot(i) {
  const [x, y] = cfg.levels.plots.slots[i];
  return { id: i, x, y, crop: null, plantedAt: 0, waterNeed: 0, waterDone: 0, stage: 0, grown: 0, at: 0 };
}

/** 结算一块地到时间 t（只往前走） */
export function settlePlot(p, t) {
  if (!p.crop) return p;
  const limit = p.waterDone < p.waterNeed ? gate(p, p.waterDone) : gmsOf(p);
  if (t > p.at) {
    let d = t - p.at;
    // 樵夫大熊：浇水后 boost 毫秒内长得快 boostPct（种下 / 浇水时记在 p.boostTo、p.boostPct）
    if (p.boostTo && p.boostTo > p.at) d += Math.round((Math.min(t, p.boostTo) - p.at) * (p.boostPct || 0));
    p.grown = Math.min(limit, p.grown + d); p.at = t;
  }
  if (p.grown > limit) p.grown = limit;
  p.stage = stageOf(p, p.grown);
  return p;
}
export function settleAll(s, t) { for (const p of s.plots) settlePlot(p, t); }

/** 离线补算：最多算 8 小时（cfg.levels.offlineMaxH），多出来的时间不算 */
export function settleOffline(s, t) {
  const last = s.t || t;
  const capT = Math.min(t, last + cfg.levels.offlineMaxH * 3600e3);
  for (const p of s.plots) { settlePlot(p, capT); if (p.crop) p.at = Math.max(p.at, t); }
  s.t = t;
  return { away: t - last, counted: capT - last };
}

// ---------- 查询（界面用） ----------
export const getPlot = (s, id) => s.plots.find((p) => p.id === id);
export const isMature = (p) => !!p.crop && p.stage === 3;
/** 现在缺水（停住等浇） */
export function needsWater(p) {
  if (!p.crop || p.waterDone >= p.waterNeed) return false;
  return p.grown >= gate(p, p.waterDone);
}
/** 浇过水、还没到下一次要浇（地面画深色发亮） */
export const isWet = (p) => !!p.crop && p.waterDone > 0 && !needsWater(p);
/** 离成熟还要多少毫秒：缺水返回 null（停住了） */
export function msLeft(p, t) {
  if (!p.crop) return null;
  settlePlot(p, t);
  if (p.stage === 3) return 0;
  if (needsWater(p)) return null;
  if (p.waterDone < p.waterNeed) return null; // 还有下一次浇水点，不确定
  return gmsOf(p) - p.grown;
}
/** 到下一阶段 / 下一个浇水点还要多少毫秒（界面倒计时）；停住返回 null */
export function msToNext(p, t) {
  if (!p.crop) return null;
  settlePlot(p, t);
  if (p.stage === 3 || needsWater(p)) return null;
  const g = gmsOf(p);
  const nextStage = Math.min(g, (p.stage + 1) * g / 3);
  const gt = p.waterDone < p.waterNeed ? gate(p, p.waterDone) : Infinity;
  return Math.max(0, Math.round(Math.min(nextStage, gt) - p.grown));
}
/** 防卡死（验收 1-06）：金币买不起最便宜的种子、仓库里也没有能卖的东西 → crops.json 里标了 freeWhenBroke 的作物种子免费 */
export function isBroke(s) {
  const cheapest = Math.min(...cfg.crops.filter((c) => c.unlock <= s.lv).map((c) => c.seed));
  return s.gold < cheapest && Object.values(s.store.items).every((n) => !n);
}
/** 种子价（种子面板显示用；免费返回 0） */
export const seedPrice = (s, cropId) => (cfg.crop[cropId]?.freeWhenBroke && isBroke(s) ? 0 : cfg.crop[cropId].seed);
/** 存着几颗这种种子（12-04 铲掉退回的；种子面板那格右下 ×N） */
export const seedsHave = (s, cropId) => (s.seeds && s.seeds[cropId]) || 0;
/** 当前能种的作物（按解锁等级） */
/** 作物解锁了没：按等级；荒野解锁的（玉米、南瓜）看通了第几章 */
export const cropUnlocked = (s, c) => (c.unlockChapter ? (s.wild?.chapterDone || 0) >= c.unlockChapter : c.unlock <= s.lv);
export const plantable = (s) => cfg.crops.filter((c) => cropUnlocked(s, c));
/** 画面用的素材 id：crop.<id>.<阶段 0～3> */
export const plotArt = (p) => (p.crop ? `${cfg.crop[p.crop].art}.${p.stage}` : null);

// ---------- 动作 ----------
// 都返回 { ok:true, ... } 或 { ok:false, reason }；reason：'busy' 'locked' 'gold' 'notReady' 'noWater' 'storeFull' 'level' 'max' 'noPlot'

/** 种：扣种子钱，种下后要先浇第一次水 */
export function plant(s, plotId, cropId, t) {
  const p = getPlot(s, plotId); if (!p) return { ok: false, reason: 'noPlot' };
  if (p.crop || p.tree) return { ok: false, reason: 'busy' };
  const c = cfg.crop[cropId]; if (!c || !cropUnlocked(s, c)) return { ok: false, reason: 'locked' };
  // 12-04：先用存着的种子（铲掉退回的），没有才花钱
  let fromSeed = false;
  if (seedsHave(s, cropId) > 0) { s.seeds[cropId] -= 1; if (!s.seeds[cropId]) delete s.seeds[cropId]; fromSeed = true; }
  const price = fromSeed ? 0 : seedPrice(s, cropId);
  if (price > 0 && !spendGold(s, price, 'seed')) return { ok: false, reason: 'gold' };
  Object.assign(p, { crop: cropId, plantedAt: t, waterNeed: c.water, waterDone: 0, stage: 0, grown: 0, at: t, gms: plantGrowMs(s, c), boostTo: 0, boostPct: 0 });
  bus.emit('planted', { plotId, crop: cropId, fromSeed });
  return { ok: true, fromSeed };
}
/** 浇水（只有缺水时能浇） */
export function water(s, plotId, t) {
  const p = getPlot(s, plotId); if (!p) return { ok: false, reason: 'noPlot' };
  settlePlot(p, t);
  if (!needsWater(p)) return { ok: false, reason: 'noWater' };
  // 稻草人骑士：浇一次顶两次
  p.waterDone = Math.min(p.waterNeed, p.waterDone + 1 + (stationBonus(s, 'plot', 'waterDouble') > 0 ? 1 : 0)); p.at = t;
  const boost = stationBonus(s, 'plot', 'growAfterWater');
  if (boost > 0) { p.boostTo = t + (stationParam(s, 'plot', 'growAfterWater', 'sec') || 60) * 1000; p.boostPct = boost; }
  bus.emit('watered', { plotId, crop: p.crop });
  return { ok: true };
}
/** 一键浇水：返回浇了几块 */
export function waterAll(s, t) {
  let n = 0;
  for (const p of s.plots) if (water(s, p.id, t).ok) n++;
  return { ok: n > 0, n };
}
/** 收获：成熟才能收；进仓库 1 个 + 经验。仓库满了不收 */
export function harvest(s, plotId, t) {
  const p = getPlot(s, plotId); if (!p) return { ok: false, reason: 'noPlot' };
  settlePlot(p, t);
  if (!isMature(p)) return { ok: false, reason: 'notReady' };
  const c = cfg.crop[p.crop];
  if (!addItem(s, c.id, 1)) return { ok: false, reason: 'storeFull' };
  // 蜜蜂姐姐：一定几率多收 1 个（仓库放得下才多）
  let n = 1; const ex = stationBonus(s, 'plot', 'harvestExtra');
  if (ex > 0 && Math.random() < ex && addItem(s, c.id, 1)) n = 2;
  Object.assign(p, { crop: null, plantedAt: 0, waterNeed: 0, waterDone: 0, stage: 0, grown: 0, at: 0, gms: 0, boostTo: 0, boostPct: 0 });
  bus.emit('harvested', { plotId, crop: c.id, n, exp: c.exp, t });
  addExp(s, c.exp, 'harvest');
  return { ok: true, crop: c.id, n, exp: c.exp };
}
/** 铲掉一块正在长、还没熟的地（12-04，设计11 第二点五节）→ { ok, seed: 作物 id | null }
 *  种下 uprootSec（120）秒内铲：退 1 颗种子进 s.seeds（下次种先用）；之后铲：不退（界面先弹确认框「铲掉不退种子」）。
 *  不给收成、不给经验；不发 harvested，所以自动续种不会马上种回去。reason：noPlot / empty / mature */
export const uprootRefund = (p, t) => !!p && !!p.crop && t - p.plantedAt <= (cfg.levels.plots.uprootSec ?? 120) * 1000;
export function uproot(s, plotId, t) {
  const p = getPlot(s, plotId); if (!p) return { ok: false, reason: 'noPlot' };
  if (!p.crop) return { ok: false, reason: 'empty' };
  settlePlot(p, t);
  if (isMature(p)) return { ok: false, reason: 'mature' };
  const crop = p.crop, seed = uprootRefund(p, t) ? crop : null;
  if (seed) { s.seeds = s.seeds || {}; s.seeds[seed] = (s.seeds[seed] || 0) + 1; }
  Object.assign(p, { crop: null, plantedAt: 0, waterNeed: 0, waterDone: 0, stage: 0, grown: 0, at: 0, gms: 0, boostTo: 0, boostPct: 0 });
  bus.emit('uprooted', { plotId, crop, seed });
  return { ok: true, seed };
}
/** 一键收菜：仓库满了就停；熟了的果树顺带收（12-04）。返回 { n, items:{id:n}, exp, full, fruit } */
export function harvestAll(s, t) {
  const r = { ok: false, n: 0, items: {}, exp: 0, full: false };
  for (const p of s.plots) {
    settlePlot(p, t);
    if (!isMature(p)) continue;
    if (storeFree(s) < 1) { r.full = true; break; }
    const h = harvest(s, p.id, t);
    if (h.ok) { r.n++; r.items[h.crop] = (r.items[h.crop] || 0) + h.n; r.exp += h.exp; }
  }
  const tr = r.full ? { n: 0, items: {} } : harvestAllTrees(s, t);
  for (const [k, v] of Object.entries(tr.items)) r.items[k] = (r.items[k] || 0) + v;
  r.fruit = tr.n;
  r.ok = r.n > 0 || tr.n > 0;
  return r;
}
/** 有没有地可以浇 / 收（一键按钮显示用） */
export function canWaterAny(s, t) { return s.plots.some((p) => settlePlot(p, t) && needsWater(p)); }
export function canHarvestAny(s, t) { return s.plots.some((p) => (settlePlot(p, t) && isMature(p)) || treeRipe(p, t)); }

// ---------- 扩地 ----------
/** 这个等级最多几块地 */
export function plotCap(lv) {
  let cap = cfg.levels.plots.start;
  for (const [l, n] of Object.entries(cfg.levels.plots.capByLv)) if (lv >= +l) cap = Math.max(cap, n);
  return Math.min(cap, cfg.levels.plots.max);
}
/** 扩第 n 块的价格：k × (n − base)² */
/** 扩第 n 块要几个沃土（第 13 块起） */
export const plotSoil = (n) => (cfg.levels.plots.soil && n >= cfg.levels.plots.soil.from ? n - cfg.levels.plots.soil.from + 1 : 0);
export const plotPrice = (n) => cfg.levels.plots.price.k * (n - cfg.levels.plots.price.base) ** 2;
/** 下一块地的信息（虚线空地 + 价格牌用）：{ n, x, y, price, can, reason, needLv } ；没有下一块返回 null */
export function nextPlotInfo(s) {
  const n = s.plots.length + 1;
  if (n > cfg.levels.plots.max) return null;
  const [x, y] = cfg.levels.plots.slots[n - 1];
  const price = plotPrice(n), soil = plotSoil(n);
  let needLv = 0;
  if (n > plotCap(s.lv)) { needLv = Object.entries(cfg.levels.plots.capByLv).map(([l, c]) => [+l, c]).filter(([, c]) => c >= n).sort((a, b) => a[0] - b[0])[0]?.[0] || 0; }
  const reason = !hasFeature(s, 'expand') ? 'locked' : needLv ? 'level' : s.gold < price ? 'gold' : (s.res?.soil || 0) < soil ? 'soil' : null;
  return { n, x, y, price, soil, can: !reason, reason, needLv };
}
/** 扩一块地 */
export function expand(s, t) {
  const info = nextPlotInfo(s);
  if (!info) return { ok: false, reason: 'max' };
  if (!info.can) return { ok: false, reason: info.reason };
  spendGold(s, info.price, 'expand');
  if (info.soil) s.res.soil -= info.soil;
  const p = newPlot(info.n - 1);
  s.plots.push(p);
  bus.emit('plotAdded', { plotId: p.id, x: p.x, y: p.y, price: info.price });
  return { ok: true, plotId: p.id, price: info.price };
}
