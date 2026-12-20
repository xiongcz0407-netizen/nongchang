// AI 邻居（5-03，设计07 第一、三节）：真人少，8 级自动来 3 个邻居，保证有人可串。纯算：
//   - 邻居的一切（名字、头像、等级、农场、英雄）都按种子 + 时间算出来，不存农场，不碰网络
//   - 等级跟着你走（你的等级 + lvOffset）
//   - 每 2～4 小时来你家一次（离线也算，最多补 maxCatchUp 次）：帮浇 1～3 块、喂 1 个英雄、留一句话 → 走 5-02 的 settleInbox，进「谁来过」
//   - 你去它家帮忙：用 5-02 的 visitWater / visitFeed …（v.uk = 邻居 id，'ai_' 开头，sendVisit 不写云端），只记在本机；likeMe +1 → 它来得更勤
// 存档 s.neighbors = [{ id, seed, lvOffset, ni(名字), fi(农场名), face(头像), lastVisit, nextVisit, likeMe, wet: { day, plots } }]
import { cfg } from './config.js';
import { bus } from './events.js';
import { rng } from './battle.js';
import { dayNo, newHeroRec } from './gacha.js';
import { hasFeature } from './level.js';
import { qRank } from './heroes.js';
import { plotCap, newPlot, settlePlot, needsWater, getPlot } from './farm.js';
import { settleInbox, startVisit } from './visit.js';

const N = () => cfg.social.neighbors;
const H = 3600e3, MIN = 60e3;
export const isAI = (uk) => typeof uk === 'string' && uk.startsWith('ai_');
const R = (...k) => { let h = 2166136261; for (const x of k) { h ^= x >>> 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return rng(h >>> 0); };
const pick = (r, a) => a[Math.floor(r() * a.length)];
const between = (r, [a, b]) => a + r() * (b - a);
const ibetween = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));

/** 到 8 级（好友开放）补齐 count 个邻居（种子用存档 gid + 第几个，换手机也一样）。返回新来了几个 */
export function ensureNeighbors(s, t) {
  if (!hasFeature(s, 'friends')) return 0;
  let n = 0; const base = [...String(s.gid || s.name || 'nc')].reduce((h, c) => Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0, 2166136261);
  const want = neighborCount(s), own = () => s.neighbors.filter((x) => !x.fr).length;
  while (own() < want) {
    const i = own(), seed = (base + i * 7919) >>> 0, r = R(seed, 1);
    const free = (key, len) => { const used = new Set(s.neighbors.map((x) => x[key])); let k = Math.floor(r() * len); while (used.has(k) && used.size < len) k = (k + 1) % len; return k; }; // 名字 / 农场名 / 头像不重复
    s.neighbors.push({ id: `ai_${seed.toString(36)}`, seed, lvOffset: pick(r, N().lvOffsets), ni: free('ni', N().names.length), fi: free('fi', N().farmNames.length), face: free('face', N().faces), lastVisit: t, nextVisit: t + nextGap(seed, 0, 0), likeMe: 0, wet: { day: 0, plots: [] } });
    n++;
  }
  if (n) bus.emit('neighbors', { n });
  return n;
}
function nextGap(seed, k, likeMe) { const r = R(seed, 2, k); return Math.round(between(r, N().visitH) * H * (1 - Math.min(N().likeMax, likeMe * N().likeShorten))); }
export const getNeighbor = (s, id) => s.neighbors.find((x) => x.id === id);
/** 设计15：邻居随等级 8 级 3 个、15 级 5 个、25 级 8 个（AI 好友 fr 不算在里面） */
export function neighborCount(s) { let n = N().count; for (const [lv, k] of cfg.crowd?.neighborsByLv || []) if (s.lv >= lv) n = k; return n; }

/** 邻居的名片：{ id, name, face, farm, lv }（好友页「邻居」页签每行） */
export function neighborCard(s, nb) {
  return { id: nb.id, ai: true, name: nb.name || N().names[nb.ni], face: nb.face, farm: nb.farm || N().farmNames[nb.fi], lv: neighborLv(s, nb), fr: !!nb.fr }; // 设计15：AI 好友（fr）用世界 AI 的名字 / 农场名
}
export const neighborLv = (s, nb) => Math.max(1, Math.min(cfg.levels.maxLv, s.lv + nb.lvOffset));

/** 邻居的英雄（种子定是谁，等级 / 星跟着邻居等级走；饱食心情按天变）→ { id: 英雄记录 } */
export function neighborHeroes(s, nb, t) {
  const r = R(nb.seed, 4), lv = neighborLv(s, nb), n = ibetween(r, N().heroN), out = {}, d = dayNo(t);
  const ssr = cfg.heroes.filter((h) => h.q === 'S'), rest = cfg.heroes.filter((h) => ['A', 'B'].includes(h.q)); // 12-06 五档
  if (r() < N().ssrChance + 0.15 * Math.max(0, lv - 8)) out[pick(r, ssr).id] = null;
  while (Object.keys(out).length < n) out[pick(r, rest).id] = null;
  for (const id of Object.keys(out)) {
    const rd = R(nb.seed, 5, d, id.length + id.charCodeAt(0)), h = newHeroRec(t);
    h.lv = Math.max(1, Math.round(lv * 5 * between(R(nb.seed, 6, id.charCodeAt(1)), [0.55, 0.85])));
    h.star = Math.min(3, Math.floor(lv / 4)); h.food = Math.round(between(rd, [15, 95])); h.mood = Math.round(between(rd, [30, 90]));
    out[id] = h;
  }
  return out;
}
/** 助战英雄（5-04 用）：最强的那个 */
export function neighborAssist(s, nb, t) { const hs = neighborHeroes(s, nb, t); const id = Object.keys(hs).sort((a, b) => hs[b].lv - hs[a].lv || (qRank(cfg.hero[b].q) - qRank(cfg.hero[a].q)))[0]; return id ? { hero: id, rec: hs[id] } : null; }

/** 邻居的农场（只读的存档样子，给串门画面和 visitWater 用）：地块按种子 + 时间一轮一轮地种、长、收；有些停在缺水。
 *  你今天帮它浇过的地记在 nb.wet，算出来是湿的 */
export function neighborFarm(s, nb, t) {
  const card = neighborCard(s, nb), lv = card.lv;
  const crops = cfg.crops.filter((c) => !c.unlockChapter && c.unlock <= lv);
  const plots = [];
  for (let i = 0; i < plotCap(lv); i++) {
    const p = newPlot(i), rc = R(nb.seed, 7, i), c = crops[Math.min(crops.length - 1, Math.floor(Math.pow(rc(), 0.6) * crops.length))];
    const gms = c.grow * 1000, L = gms * 1.6 + between(rc, N().idleMin) * MIN, phase = Math.floor(rc() * L);
    const k = Math.floor((t + phase) / L), start = k * L - phase, el = t - start, rk = R(nb.seed, 8, i, k);
    plots.push(p);
    if (el > gms * 1.5) continue; // 收了、还没种下一轮（空地）
    const dry = rk() < N().dryChance;
    Object.assign(p, { crop: c.id, plantedAt: start, waterNeed: c.water, waterDone: c.water, gms, at: start, grown: 0, stage: 0 });
    if (dry) p.waterDone = c.water - 1; // 停在最后一个浇水点等人浇（只浇一次的作物：种下就等着）
    settlePlot(p, t);
  }
  const d = dayNo(t);
  if (nb.wet && nb.wet.day === d) for (const id of nb.wet.plots) { const p = getPlot({ plots }, id); if (p && p.crop && needsWater(p)) { p.waterDone += 1; p.at = t; } }
  return { name: card.name, farmName: card.farm, lv, plots, heroes: neighborHeroes(s, nb, t), fame: nb.likeMe, ai: true, t };
}

/** 你在邻居家帮了忙（visitWater 之类成功以后调）：浇的地记下来、likeMe +1（以后来得更勤） */
export function noteHelpNeighbor(s, id, act, t) {
  const nb = getNeighbor(s, id); if (!nb) return;
  if (act.type === 'water') { const d = dayNo(t); if (nb.wet.day !== d) nb.wet = { day: d, plots: [] }; nb.wet.plots.push(act.plotId); }
  nb.likeMe += 1;
}

/** 邻居来你家：从上次到 t，每到 nextVisit 来一次（最多补 maxCatchUp 次，补不完的往后推）。返回「谁来过」新加的 */
export function settleNeighbors(s, t) {
  ensureNeighbors(s, t);
  const msgs = [];
  for (const nb of s.neighbors) {
    let k = 0;
    if (t - nb.nextVisit > N().maxCatchUp * N().visitH[1] * H) nb.nextVisit = t - N().maxCatchUp * N().visitH[0] * H; // 离开太久只补最近几次
    while (nb.nextVisit <= t && k < N().maxCatchUp) {
      const tv = nb.nextVisit; msgs.push(aiVisit(s, nb, tv));
      nb.lastVisit = tv; k++; nb.nextVisit = tv + nextGap(nb.seed, Math.floor(tv / H), nb.likeMe);
    }
    if (nb.nextVisit <= t) nb.nextVisit = t + nextGap(nb.seed, Math.floor(t / H), nb.likeMe);
  }
  return msgs.length ? settleInbox(s, msgs, t) : [];
}
function aiVisit(s, nb, tv) {
  const r = R(nb.seed, 9, Math.floor(tv / MIN)), card = neighborCard(s, nb), acts = [];
  const dry = s.plots.filter((p) => { if (!p.crop) return false; const q = { ...p }; if (q.at <= tv) settlePlot(q, tv); return needsWater(q) && q.plantedAt <= tv; });
  for (const p of dry.slice(0, ibetween(r, N().waterN))) acts.push({ type: 'water', t: tv, plotId: p.id, plantedAt: p.plantedAt, waterIdx: p.waterDone });
  const ids = Object.keys(s.heroes);
  if (ids.length) {
    const h = pick(r, ids), dishes = cfg.recipes.filter((x) => x.unlock <= card.lv && !x.unlockChapter);
    const dish = r() < 0.5 && cfg.recipe[cfg.hero[h].fav] ? cfg.hero[h].fav : (dishes.length ? pick(r, dishes).id : null);
    if (dish) acts.push({ type: 'feed', t: tv, heroId: h, dish });
  }
  acts.push({ type: 'msg', t: tv, msg: pick(r, cfg.social.visit.presets) });
  if (nb.fr && cfg.crowd?.aiFriend?.giftPts) acts.push({ type: 'gift', t: tv, n: cfg.crowd.aiFriend.giftPts }); // 设计15：AI 好友来串门送友情点
  return { from: nb.id, name: card.name, t: tv, acts };
}

/** 去邻居家串门：返回 v（跟 5-02 的一样用 visitWater / visitFeed …；离开时 sendVisit 对 AI 不写云端，只清空） */
export function startNeighborVisit(s, id, t) {
  const nb = getNeighbor(s, id); if (!nb) return null;
  const fs = neighborFarm(s, nb, t), v = startVisit(s, id, fs.name, fs, t);
  v.ai = true; v.onAct = (a) => noteHelpNeighbor(s, id, a, a.t); return v;
}

/** 好友页「邻居」页签：[{ id, ai, name, face, farm, lv, pub: { dry, ripe, hungry } }]，能帮的排前面 */
export function neighborRows(s, t) {
  const low = cfg.battle.food.lowAt;
  return s.neighbors.filter((nb) => !nb.fr).map((nb) => neighborRow(s, nb, t, low)) // AI 好友在好友页签里，不在邻居页签.sort((a, b) => (b.pub.dry + b.pub.hungry > 0) - (a.pub.dry + a.pub.hungry > 0));
}

/** 一行（邻居页签 / AI 好友行）：{ id, ai, name, face, farm, lv, pub: { lv, dry, ripe, hungry } } */
export function neighborRow(s, nb, t, low = cfg.battle.food.lowAt) {
  const f = neighborFarm(s, nb, t); let dry = 0, ripe = 0;
  for (const p of f.plots) if (p.crop) { if (p.stage === 3) ripe++; else if (needsWater(p)) dry++; }
  return { ...neighborCard(s, nb), pub: { lv: f.lv, dry, ripe, hungry: Object.values(f.heroes).filter((h) => h.food < low).length } };
}
