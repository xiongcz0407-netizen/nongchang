// 关卡号制（12-08，设计12 第五节 / 设计12A 第四节）：第 1～3000 关，一关就是一个号，怪按公式成长；每 10 关小 BOSS、每 50 关大 BOSS（世界 BOSS 那 7 个轮着），每 50 关换场景（5 个场景 = 老第 1～5 章），5 个轮完从头再来、怪名加「暗·」「深·」。
// 关卡定义按号现算、同一关每次一样（种子 = 关卡号），算过的缓存进 cfg.stage[String(n)]，别处用 cfg.stage[id] 照样拿得到（老的「1-1」那 55 关还在，城战中立守军用）。
import { cfg } from './config.js';
import { rng } from './battle.js';

const G = () => cfg.stages.gen;
export const MAX_STAGE = () => G().max;
/** 关卡倍率 M(n)：分段每关乘 */
export function stageMul(n) {
  let m = 1, prev = 1;
  for (const [upto, k] of G().growth) { const hi = Math.min(n, upto); if (hi > prev) m *= k ** (hi - prev); prev = Math.max(prev, upto); if (n <= upto) break; }
  return m;
}
/** 第 n 关在第几个场景（1～5）、第几轮（0 起） */
export const sceneOf = (n) => ((Math.ceil(n / G().scene) - 1) % 5) + 1;
export const roundOf = (n) => Math.floor((n - 1) / (G().scene * 5));
export const isSmallBoss = (n) => n % 10 === 0 && n % G().scene !== 0;
export const isBigBoss = (n) => n % G().scene === 0;
const ROW_FRONT = [[1, 4], [2, 4], [3, 4], [4, 4], [2, 3]], ROW_BACK = [[1, 1], [2, 2], [3, 1], [4, 2], [3, 0]];
const MELEE = ['tank', 'warrior'];
/** 第 n 关的定义：{ id, n, gen:true, chapter(=场景), boss, bigBoss, round, enemies:[{ m, name, role, art, boss, hpMul, atkMul, cell }], first, power } */
export function stageDef(n) {
  n = Math.max(1, Math.min(MAX_STAGE(), Math.floor(+n)));
  const key = String(n); if (cfg.stage[key] && cfg.stage[key].gen) return cfg.stage[key];
  const sc = sceneOf(n), rd = roundOf(n), ch = cfg.stages.chapters[sc - 1], r = rng(n * 7919 + 13);
  const pre = rd === 0 ? '' : rd === 1 ? G().roundPrefix[0] : G().roundPrefix[1];
  const pool = ch.pool.map((id) => cfg.monster[id]);
  const list = [];
  const big = isBigBoss(n), small = isSmallBoss(n);
  if (big) {
    const wb = cfg.world.wboss.list[(Math.floor(n / G().scene) - 1) % cfg.world.wboss.list.length];
    list.push({ m: 'wboss.' + wb.id, name: pre + wb.name, role: 'tank', art: 'wboss.' + wb.id, boss: true, hpMul: G().bigBoss.hp, atkMul: G().bigBoss.atk });
  } else if (small) {
    const b = cfg.monster[ch.boss];
    list.push({ m: b.id, name: pre + b.name, role: b.role, art: b.art, boss: true, hpMul: G().smallBoss.hp, atkMul: G().smallBoss.atk });
  }
  const nMob = big ? 2 : small ? 4 : 5;
  for (let i = 0; i < nMob; i++) { const m = pool[Math.floor(r() * pool.length)]; list.push({ m: m.id, name: pre + m.name, role: m.role, art: m.art, boss: false, hpMul: 1, atkMul: 1 }); }
  // 站位：坦克 / 战士站前排，射手 / 法师 / 治疗后排（跟我方一样 5 列 × 6 行转过来）
  const fr = ROW_FRONT.slice(), bk = ROW_BACK.slice();
  for (const e of list) e.cell = e.boss ? (MELEE.includes(e.role) ? fr.shift() : bk.shift()) : MELEE.includes(e.role) ? (fr.shift() || bk.shift()) : (bk.shift() || fr.shift());
  const lv = recLv(n); for (const e of list) e.lv = lv; // 验收 12-08：关卡页写「N级」
  const M = stageMul(n);
  const first = { gold: Math.round(G().first.gold * M ** 0.6), heroexp: Math.round(G().first.heroexp * M ** 0.6), hourglass: G().first.hourglass };
  if (n % 10 === 0) Object.assign(first, { ticket: (first.ticket || 0) + G().first.every10.ticket, enhStone: G().first.every10.enhStone, blueprint: G().first.every10.blueprint });
  if (n % 50 === 0) { first.ticket += G().first.every50.ticket; Object.assign(first, { skillbook: G().first.every50.skillbook, diamond: G().first.every50.diamond }); }
  const def = { id: key, n, gen: true, chapter: sc, round: rd, boss: small || big, bigBoss: big, enemies: list, first, name: `第 ${n} 关`, sceneName: ch.name };
  cfg.stage[key] = def;
  return def;
}
/** 推荐英雄等级（怪头上「N级」，验收 12-08）：qRef 品质 starRef 星的英雄几级时属性 = M(n) 倍的小怪；英雄每级 +lvGrowth，最多 玩家最高级 × 5 */
export function recLv(n) {
  const R = G().recLv || { a: 54, p: 0.3, c: 53 }, M = stageMul(n); // 12-03：按模拟玩家真实的「打到第几关时英雄几级」拟合
  return Math.max(1, Math.min(cfg.levels.maxLv * 5, Math.round(R.a * M ** R.p - R.c)));
}
/** 第 n 关一个怪的属性：职业基础 × M(n) × BOSS 倍率；护甲抗性按 √M 涨；第二轮起每轮 +3% 闪避、+3% 暴击 */
export function genStats(n, e) {
  const rb = cfg.battle.roleBase[e.role] || cfg.battle.roleBase.warrior, M = stageMul(n), rd = roundOf(n), sq = Math.sqrt(M);
  const NB = G().newbie, nb = NB && n <= NB.upTo ? NB.mul + (1 - NB.mul) * (n - 1) / NB.upTo : 1; // 验收 13-15：前几关给新手打折、慢慢回到 1（引导第 7 段一定能过）
  return { hp: Math.round(rb.hp * M * e.hpMul * nb), atk: Math.round(rb.atk * M * e.atkMul * nb), def: Math.round(rb.def * sq), res: Math.round((rb.res ?? rb.def) * sq), spd: rb.spd || 100, aspd: rb.aspd || 0, crit: (rb.crit ?? 0.05) + rd * G().roundBonus, dodge: (rb.dodge || 0) + rd * G().roundBonus, hit: 0, armorPen: 0, resPen: 0, lifesteal: 0, skillPow: 0, dmgUp: 0, dmgDown: 0 };
}
/** 战斗单位（stageUnits 认关卡号时用） */
export function genUnits(n) {
  const st = stageDef(n);
  return st.enemies.map((e) => {
    const m = cfg.monster[e.m];
    const skills = m && m.skill ? [{ id: null, lv: 1, open: true, mon: m.skill }] : [];
    return { key: e.m, name: e.name, role: e.role, boss: e.boss, art: e.art, lv: e.lv ?? recLv(n), stats: genStats(n, e), cell: e.cell, skills };
  });
}
/** 推荐战力 = 这关怪的战力合计（跟我方战力同一个算法） */
export function genPower(n, power) { return stageDef(n).enemies.reduce((a, e) => a + power(genStats(n, e)), 0); }
/** 老「章-关」→ 新关卡号（主线任务、换算用）：第 1～5 章打到 22 / 44 / 66 / 88 / 100 关 */
export function oldIdToN(id) {
  const [c, k] = String(id).split('-'), ch = +c, END = G().chapterEnd, start = END[ch - 2] || 0, end = END[ch - 1];
  if (!end) return null;
  if (k === 'B') return end;
  return start + Math.max(1, Math.round(((+k - 0.5) * (end - start)) / 11)); // 1-1 → 1、1-10 → 19、1-B → 22
}
/** 老章节 → 打到第几关算通关（作物解锁、农场绿一圈照旧用 chapterDone） */
export const chapterEndN = (ch) => G().chapterEnd[ch - 1];
