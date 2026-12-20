// 荒野（3-05，设计06 第三、四节）：阵容、关卡进度、打关、首通奖励、章节通关解锁作物、挂机收获、阵营光环。
// s.team = [{ hero, cell:[列,行] }]（最多 5 个）
// s.wild = { best(打通的最高关卡号，0 = 一关没打；12-08 起是关卡号，原来是老关卡的序号), chapterDone, idleAt, bank:{攒着没领的}, bankH, frac:{领剩的零头}, ms:{领过的闯关达标档}, pickS(没选的传说+ 自选), quick:{ day, n } }
// 12-08 关卡号制（设计12A 第四节）：关卡定义在 stagegen.js；老的「章-关」那 55 关留着给城战中立守军用。
import { techTotal, addRelic, randomRelic } from './growth.js'; // 12-11
import { ally } from './allybonus.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, addGold } from './level.js';
import { addItem } from './store.js';
import { teamUnits, stageUnits, simulate } from './battle.js';
import { heroMods, eatForBattle, addRes, fightStats } from './herogrow.js';
import { power } from './heroes.js';
import { addTickets, addShards } from './gacha.js';
import { isStationed } from './station.js';
import { canAssist, assistUnit, useAssist } from './assist.js';
import { badgeOpen, addBadges } from './gear.js';
import { guardUnit, withGuardBuff } from './guard.js';
import { stageDef, MAX_STAGE, oldIdToN, chapterEndN, genPower } from './stagegen.js';
import { dayNo, grantHero } from './gacha.js';
/** 7-02：在远征里的英雄（这里不 import expedition.js，免得互相引用） */
export const onExped = (s, id) => (s.exped?.slots || []).some((x) => x && x.heroes.includes(id));

const B = () => cfg.battle;
const GEN = () => cfg.stages.gen;
export const wildOpen = (s) => hasFeature(s, 'wild');
/** 关卡 id → 关卡号（老「章-关」按 oldIdToN 换） */
export const stageIndex = (id) => (/^\d+$/.test(String(id)) ? +id : oldIdToN(id) ?? -1);
/** 'done' 打过 / 'current' 下一关 / 'locked' */
export function stageState(s, id) { const n = stageIndex(id); return n <= s.wild.best ? 'done' : n === s.wild.best + 1 ? 'current' : 'locked'; }
/** 下一关（3000 关都打完了返回 null） */
export const currentStage = (s) => (s.wild.best < MAX_STAGE() ? stageDef(s.wild.best + 1) : null);
/** 推荐战力（关卡页：我方 < 推荐 × 0.8 字变红） */
export const stageRecPower = (n) => genPower(n, power);

// ---------- 阵容 ----------
const cellKey = (c) => c.join(',');
/** 设阵容：最多 5 人、不重复、格子能放且不重复、英雄是自己的、不在驻场 */
export function setTeam(s, team) {
  if (team.length > B().teamSize) return { ok: false, reason: 'size' };
  const ok = new Set(B().grid.cells.map(cellKey));
  if (new Set(team.map((m) => m.hero)).size !== team.length || new Set(team.map((m) => cellKey(m.cell))).size !== team.length) return { ok: false, reason: 'dup' };
  for (const m of team) {
    if (!ok.has(cellKey(m.cell))) return { ok: false, reason: 'cell' };
    if (!s.heroes[m.hero]) return { ok: false, reason: 'noHero' };
    if (isStationed(s, m.hero)) return { ok: false, reason: 'stationed' };
  }
  s.team = team.map((m) => ({ hero: m.hero, cell: [m.cell[0], m.cell[1]] }));
  bus.emit('team', { team: s.team });
  return { ok: true };
}
/** 一键上阵：按战力挑 5 个（不挑驻场的、饱食 0 的），坦克战士站前排，其余站后排 */
export function autoTeam(s) {
  const pool = Object.keys(s.heroes).filter((id) => !isStationed(s, id) && !onExped(s, id) && heroMods(s, id).canFight)
    .map((id) => ({ id, p: power(fightStats(s, id)), role: cfg.hero[id].role })).sort((a, b) => b.p - a.p).slice(0, B().teamSize);
  const front = B().grid.cells.filter((c) => B().grid.frontRows.includes(c[1])), back = B().grid.cells.filter((c) => !B().grid.frontRows.includes(c[1]));
  const team = []; const melee = (r) => r === 'tank' || r === 'warrior';
  for (const h of pool.filter((x) => melee(x.role))) team.push({ hero: h.id, cell: (front.shift() || back.shift()) });
  for (const h of pool.filter((x) => !melee(x.role))) team.push({ hero: h.id, cell: (back.shift() || front.shift()) });
  return setTeam(s, team);
}
/** 阵容战力 */
export const teamPower = (s, team = s.team) => team.reduce((a, m) => a + power(fightStats(s, m.hero)), 0);

// ---------- 羁绊（9 级；12-06 照设计12A 第一节 3） ----------
/** 上阵同阵营 3 / 4 / 5 人：{ name, faction, n, atk, hp, ctrlHit, spd:0, counts }；没有 null。extra = 助战英雄 id（算人数），守护兽不算 */
export function auraOf(s, team = s.team, extra = []) {
  const A = B().aura; if (s.lv < A.lv || !team.length) return null;
  const counts = {}; for (const id of [...team.map((m) => m.hero), ...extra]) { const f = cfg.hero[id]?.faction; if (f) counts[f] = (counts[f] || 0) + 1; }
  const top = Math.max(...Object.values(counts)), v = A.same[String(Math.min(5, top))];
  if (!v) return null;
  const f = Object.keys(counts).find((k) => counts[k] === top);
  const ta = s.farmhouse ? techTotal(s, f).aura || 0 : 0; // 12-11 农舍科技大节点：那个阵营羁绊效果 +1%
  return { name: `${B().factionName[f]}羁绊`, faction: f, n: top, atk: (v.atk || 0) + ta, hp: (v.hp || 0) + ta, ctrlHit: v.ctrlHit || 0, spd: 0, counts };
}
export function withAura(units, aura) {
  if (!aura) return units;
  return units.map((u) => ({ ...u, stats: { ...u.stats, atk: Math.round(u.stats.atk * (1 + aura.atk)), hp: Math.round(u.stats.hp * (1 + aura.hp)), ctrlHit: (u.stats.ctrlHit || 0) + (aura.ctrlHit || 0) } }));
}

// ---------- 打关 ----------
/** 能不能打：{ can, reason, hungry:[英雄] }；reason：'locked'（5 级前）'stage'（还没轮到）'team'（没人）'hungry'（有人饱食 0） */
export function canFight(s, id) {
  if (!wildOpen(s)) return { can: false, reason: 'locked' };
  const n = stageIndex(id); if (n < 1 || n > MAX_STAGE() || stageState(s, id) === 'locked') return { can: false, reason: 'stage' };
  if (!s.team.length) return { can: false, reason: 'team' };
  const away = s.team.filter((m) => onExped(s, m.hero)).map((m) => m.hero);
  if (away.length) return { can: false, reason: 'exped', away }; // 7-02 远征中的不能上阵
  const hungry = s.team.filter((m) => !heroMods(s, m.hero).canFight).map((m) => m.hero);
  if (hungry.length) return { can: false, reason: 'hungry', hungry };
  return { can: true };
}
/** 打一关（关卡号）：不管输赢上阵的饱食 −10；赢了下一关的才算进度、给首通奖励（12-08：没有 3 星了，一关只有过 / 没过）；打到 22 / 44 / 66 / 88 / 100 关 = 老第 1～5 章通关（解锁作物）。
 *  返回 { ok, result(simulate 的结果，给画面播), first(首通奖励或 null), chapter(这次通关的章或 null), unlockCrop } */
export function fight(s, id, t, seed = t, opt = {}) {
  const c = canFight(s, id); if (!c.can) return { ok: false, ...c };
  // 5-04 助战：opt.assist = assistOptions 里的一个，opt.cell = 放哪格（不占 5 人名额，一场 1 个，每天 3 次）
  let helper = null;
  if (opt.assist) { const a = canAssist(s, opt.assist, opt.cell || [], t); if (!a.can) return { ok: false, reason: 'assist', assist: a.reason }; helper = assistUnit(opt.assist, opt.cell); }
  const gu = guardUnit(s); // 7-04 守护兽
  const n = stageIndex(id), key = String(n); stageDef(n);
  const result = simulate(withGuardBuff(withAura(teamUnits(s, s.team).concat(helper ? [helper] : []), auraOf(s, s.team, helper ? [opt.assist.hero] : [])), gu) /* 12-06 助战算羁绊人数 */, stageUnits(key), seed, { guard: gu });
  if (helper) useAssist(s, opt.assist, t);
  eatForBattle(s, s.team.map((m) => m.hero));
  s.stats.battles = (s.stats.battles || 0) + 1;
  let first = null, chapter = null, unlockCrop = null;
  if (result.win && n === s.wild.best + 1) {
    first = { ...cfg.stage[key].first };
    if (badgeOpen(s)) first.badge = (first.badge || 0) + cfg.gear.badge.stageFirst; // 7-03 首通给徽章
    giveRewards(s, first);
    bankIdle(s, t); s.wild.best = n; if (!s.wild.idleAt) s.wild.idleAt = t;
    const ch = GEN().chapterEnd.indexOf(n) + 1; // 老章节通关：作物解锁、农场绿一圈
    if (ch > 0 && ch > s.wild.chapterDone) {
      chapter = ch; s.wild.chapterDone = ch;
      unlockCrop = cfg.stages.chapters.find((x) => x.id === ch)?.unlockCrop || null;
      bus.emit('chapterDone', { chapter, unlockCrop, final: false }); // 12-08：关卡一直往后打，不再有「V1.0 终点」
    }
  }
  bus.emit('battle', { stage: key, n, win: result.win, stars: result.stars, first, chapter });
  return { ok: true, result, first, chapter, unlockCrop, assist: helper ? { from: opt.assist.from, ai: !!opt.assist.ai, hero: opt.assist.hero } : null };
}
/** 发奖励：金币、英雄经验、技能书、招募令、沃土进资源；肉 / 蛋进仓库（仓库满了也放进去，不丢） */
export function giveRewards(s, r) {
  if (r.gold) addGold(s, r.gold, 'wild');
  for (const k of ['heroexp', 'skillbook', 'soil', 'washStone', 'iron', 'equipBox', 'enhStone', 'hourglass', 'blueprint', 'diamond', 'shard.S', 'shard.X', 'coreMat', 'fhCoin', 'swMat', 'redMat']) if (r[k]) addRes(s, k, r[k], 'wild'); // 7-02 起：洗炼石、铁矿、装备箱；12-08 起：强化石、沙漏、蓝图、钻石、万能碎片
  if (r.equip) addRes(s, 'equipBox', r.equip, 'wild'); // 14-03 查出：远征 perHour 写的是 equip，以前没发（一直拿不到装备）
  if (r.heroShard) for (const [id, k] of Object.entries(r.heroShard)) { if (s.heroes[id]) s.heroes[id].soul += k; else { s.pendingSoul = s.pendingSoul || {}; s.pendingSoul[id] = (s.pendingSoul[id] || 0) + k; } } // 挂机碎片
  if (r.ticket) addTickets(s, r.ticket, 'wild');
  if (r.ticketShard) addShards(s, r.ticketShard);
  if (r.badge && badgeOpen(s)) addBadges(s, r.badge); // 7-03 徽章（20 级起）
  for (const k of ['meat', 'egg']) if (r[k] && !addItem(s, k, r[k])) { s.store.items[k] = (s.store.items[k] || 0) + r[k]; }
}

// ---------- 挂机收获（12-08：挂机等级 = 打过的最高关卡号；最多攒 9 小时；设计12A 第四节 4） ----------
const RATE_KEYS = ['gold', 'heroexp', 'enhStone', 'shardRoll', 'ticketRoll'];
const IDLE = () => GEN().idle;
/** 挂机等级 L 每小时产多少（碎片 / 招募令是「次数」，领的时候掷） */
export function idleRate(L) {
  if (!L) return null;
  const I = IDLE(), k = (L / I.base) ** I.pow;
  return { gold: I.gold * k, heroexp: I.heroexp * k * I.idleK, enhStone: I.enhStone[0] + L / I.enhStone[1], shardRoll: 1 / (L >= 100 ? I.shardEveryH100 : I.shardEveryH), ticketRoll: 1 / I.ticketEveryH };
}
const rateOf = (s) => idleRate(s.wild.best);
const maxH = (s) => IDLE().maxH + ((s && s.idleMaxHBonus) || 0); // 12-13 大月卡 +3 小时（9 → 12）
function hoursNow(s, t) { if (!s.wild.idleAt) return 0; return Math.max(0, Math.min(maxH(s) - s.wild.bankH, (t - s.wild.idleAt) / 3600e3)); }
/** 最高关卡变了：按旧的产量先攒进 bank */
function bankIdle(s, t) {
  const r = rateOf(s), h = hoursNow(s, t);
  if (r && h > 0) { for (const k of RATE_KEYS) s.wild.bank[k] = (s.wild.bank[k] || 0) + (r[k] || 0) * h; s.wild.bankH += h; }
  if (s.wild.idleAt) s.wild.idleAt = t;
}
/** 篮子里现在有多少：{ hours, full, items:{ gold, heroexp, enhStone }（取整）, rolls:{ shard, ticket }（领的时候掷几次）, perH } */
export function idleBox(s, t) {
  const r = rateOf(s), h = hoursNow(s, t), items = {}, am = 1 + ally(s, 'idle') + (s.idleBonus || 0); // 9-03 科技「守田」
  for (const k of RATE_KEYS) items[k] = Math.floor(((s.wild.bank[k] || 0) + (r ? (r[k] || 0) * h : 0)) * (k.endsWith('Roll') ? 1 : am) + (s.wild.frac[k] || 0));
  const rolls = { shard: items.shardRoll, ticket: items.ticketRoll }; delete items.shardRoll; delete items.ticketRoll;
  const hours = s.wild.bankH + h;
  return { hours, full: hours >= maxH(s) - 1e-9, items, rolls, perH: r };
}
/** 碎片：随机 史诗 85% / 传说 15% 英雄 1 片；招募令：10% 几率 */
function rollIdle(s, rolls, rnd) {
  const out = {}, I = IDLE();
  for (let i = 0; i < rolls.shard; i++) {
    const q = rnd() < I.shardQ.B ? 'B' : 'A', l = cfg.heroes.filter((h) => h.q === q && !h.noPool && (h.season || 1) <= (cfg.gacha.season || 1));
    const id = l[Math.floor(rnd() * l.length)].id; out.heroShard = out.heroShard || {}; out.heroShard[id] = (out.heroShard[id] || 0) + 1;
  }
  for (let i = 0; i < rolls.ticket; i++) if (rnd() < I.ticketChance) out.ticket = (out.ticket || 0) + 1;
  return out;
}
/** 全收：零头留着下次 */
export function claimIdle(s, t, rnd = Math.random) {
  const box = idleBox(s, t), r = rateOf(s), h = hoursNow(s, t);
  if (!r) return { ok: false, reason: 'none' };
  const am = 1 + ally(s, 'idle') + (s.idleBonus || 0);
  for (const k of RATE_KEYS) { const exact = ((s.wild.bank[k] || 0) + (r[k] || 0) * h) * (k.endsWith('Roll') ? 1 : am) + (s.wild.frac[k] || 0); s.wild.frac[k] = exact - Math.floor(exact); }
  s.wild.bank = {}; s.wild.bankH = 0; s.wild.idleAt = t;
  Object.assign(box.items, rollIdle(s, box.rolls, rnd));
  giveRewards(s, box.items);
  if (badgeOpen(s)) { const n = Math.floor(box.hours * cfg.gear.badge.idleChancePerH + rnd()); if (n > 0) { addBadges(s, n); box.badges = n; } } // 7-03 挂机掉徽章
  bus.emit('idleClaim', box);
  return { ok: true, ...box };
}
// ---------- 快速挂机：一次 = 2 小时的收益；每天第 1 次免费，之后花钻石 50 / 100 / 150 / 200，一天最多 5 次 ----------
export function quickIdleInfo(s, t) {
  const Q = IDLE().quick, d = dayNo(t), used = s.wild.quick && s.wild.quick.day === d ? s.wild.quick.n : 0;
  const free = Q.free + (s.quickFreeBonus || 0), qmax = Q.max + (s.quickFreeBonus || 0); // 12-13 月卡 / VIP 多给免费次数
  const cost = used < free ? 0 : Q.cost[Math.min(Q.cost.length - 1, used - free)];
  const reason = !rateOf(s) ? 'none' : used >= qmax ? 'max' : (s.res.diamond || 0) < cost ? 'diamond' : null;
  return { used, max: qmax, cost, hours: Q.hours, can: !reason, reason };
}
export function quickIdle(s, t, rnd = Math.random) {
  const q = quickIdleInfo(s, t); if (!q.can) return { ok: false, reason: q.reason };
  const d = dayNo(t); if (!s.wild.quick || s.wild.quick.day !== d) s.wild.quick = { day: d, n: 0 };
  s.wild.quick.n += 1; if (q.cost) s.res.diamond -= q.cost;
  const r = rateOf(s), am = 1 + ally(s, 'idle') + (s.idleBonus || 0), items = {};
  for (const k of ['gold', 'heroexp', 'enhStone']) items[k] = Math.floor(r[k] * q.hours * am);
  Object.assign(items, rollIdle(s, { shard: Math.floor(r.shardRoll * q.hours), ticket: Math.floor(r.ticketRoll * q.hours + rnd()) }, rnd));
  giveRewards(s, items);
  bus.emit('quickIdle', { cost: q.cost, items });
  return { ok: true, cost: q.cost, items };
}

// ---------- 闯关达标（每 10 关一档，一次性领；设计12A 第四节 5） ----------
/** 第 k 档（= 第 10k 关）给什么 */
export function stageMsReward(n) {
  const T = GEN().ms.tiers.find((x) => n <= x.upto) || GEN().ms.tiers.at(-1), r = { ...T.give };
  if (n % 100 === 0) for (const [k, v] of Object.entries(GEN().ms.every100)) r[k] = (r[k] || 0) + v; // 万能碎片；验收 14-03 加专武材料 5
  if (n % 500 === 0) r.pickS = 1;
  const X = GEN().ms.extra || {}; // 12-11：每 200 关藏品 1 件、每 500 关专武材料、1010 关起每档红装材料
  if (X.relicEvery && n % X.relicEvery === 0) r.relic = 1;
  if (X.swMatEvery && n % X.swMatEvery === 0) r.swMat = (r.swMat || 0) + X.swMat;
  if (X.redMatFrom && n >= X.redMatFrom) r.redMat = (r.redMat || 0) + X.redMat;
  return r;
}
/** 档位列表（页面用）：[{ n, reward, state: 'claim' 能领 / 'done' 领过 / 'locked' 没到 }]；from / count 分页 */
export function stageMsList(s, from = 10, count = 20) {
  const out = []; for (let n = from; n < from + count * 10 && n <= MAX_STAGE(); n += 10) out.push({ n, reward: stageMsReward(n), state: s.wild.ms[n] ? 'done' : n <= s.wild.best ? 'claim' : 'locked' });
  return out;
}
export const stageMsRedDot = (s) => { for (let n = 10; n <= s.wild.best; n += 10) if (!s.wild.ms[n]) return true; return false; };
export function claimStageMs(s, n) {
  if (n % 10 !== 0 || n > s.wild.best) return { ok: false, reason: 'locked' };
  if (s.wild.ms[n]) return { ok: false, reason: 'done' };
  s.wild.ms[n] = 1; const r = stageMsReward(n);
  if (r.pickS) { s.wild.pickS = (s.wild.pickS || 0) + 1; delete r.pickS; }
  if (r.relic) { r.relicId = addRelic(s, randomRelic())?.id; delete r.relic; }
  giveRewards(s, r); bus.emit('stageMs', { n, reward: r });
  return { ok: true, reward: r };
}
/** 每 500 关的传说+ 自选 */
export const pickSChoices = () => cfg.heroes.filter((h) => h.q === 'S').map((h) => h.id);
export function claimPickS(s, heroId, t) {
  if (!(s.wild.pickS > 0)) return { ok: false, reason: 'none' };
  if (!pickSChoices().includes(heroId)) return { ok: false, reason: 'hero' };
  s.wild.pickS -= 1; return { ok: true, ...grantHero(s, heroId, t) };
}
