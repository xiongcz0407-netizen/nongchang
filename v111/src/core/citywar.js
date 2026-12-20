// 城战（9-05，设计09 第五节）。全异步：宣战 → 到北京时间 21 点前各自出征打守军 → 21 点结算换主。
//   世界那半（挂在 worldsim 上）：
//     st.owners { 城: 联盟 }、st.war { 城: { by:[联盟], beaten:{ 联盟: 打掉几个守军 }, taken:{ a, t } } }（每天清空）、
//     st.merit { uid: 战功 }、st.defTeams { uid: { units, power } }（真人设的防守阵容，第二天起算数）、st.warTries { uid: 今天出征几次 }
//     守军：中立城 = 怪（npc 配置的章节关卡 × 倍数，按开服天数变强）；有主的城 = 那个联盟战力最高的 N 个成员（真人用防守阵容、AI 用算出来的），不够用怪补。
//     真人出征：本机算好（同一个模拟器、种子 = 双方 + 日期 + 第几次），动作带 { city, k, win }；k 不是当前那个（别人先打掉了）就只算次数。
//     AI 出征：动作只说「打哪座城」，结算时轮到它才真打当前那个守军（谁算都一样）。AI 联盟每天按种子挑一座相邻的城宣战；同盟的 AI 也会来打我们宣战的城。
//   我那半（s.alliance）：warDay / warToday 今天出征几次、merit 战功、defTeam 防守阵容；战功商店。
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { simulate, teamUnits, stageUnits, rng } from './battle.js';
import { auraOf, withAura, teamPower } from './wild.js';
import { eatForBattle, addRes } from './herogrow.js';
import { power } from './heroes.js';
import { aiList, aiUnits, attackable, warOpen as worldWarOpen } from './world.js';
import { onDayStart, onDayEnd, onAction, addAiPlanner, sysMsg, dayStart, dayAt } from './worldsim.js';

const C = () => cfg.world.citywar;
const cityOf = (id) => cfg.world.cities.find((c) => c.id === id);
const alName = (a) => (cfg.world.alliances.find((x) => x.id === a) || {}).name || a;
const hash = (...k) => { let h = 2166136261; for (const x of k) for (const c of String(x)) { h ^= c.charCodeAt(0); h = Math.imul(h, 16777619); } return h >>> 0; };
export const citywarOpen = (s) => !!s.world && s.lv >= C().openLv;
const deadline = (d) => dayAt(d, C().deadlineH);

// ---------- 守军 ----------
function npcDefender(kind, k, wd) {
  const N = C().npc[kind], stId = `${N.chapter}-${1 + ((k * 3) % 10)}`, m = N.mul * (1 + C().npc.perDay * Math.max(0, wd));
  const units = stageUnits(stId).map((u) => ({ ...u, stats: { ...u.stats, hp: Math.round(u.stats.hp * m), atk: Math.round(u.stats.atk * m), def: Math.round(u.stats.def * Math.sqrt(m)), res: Math.round((u.stats.res ?? u.stats.def) * Math.sqrt(m)) } }));
  // 名字用这一关里最大的那只怪（验收 10-04：别都叫「守城的怪」）
  const lead = units.slice().sort((a, b) => (b.boss ? 1 : 0) - (a.boss ? 1 : 0) || b.stats.hp - a.stats.hp)[0];
  return { uid: `npc:${kind}:${k}`, npc: true, name: lead.name, art: lead.art, units, power: Math.round(units.reduce((a, u) => a + power({ spd: 0, crit: 0, ...u.stats }), 0)) };
}
/** 城里的守军（这一天固定：用当天开头的城主和防守阵容）：[{ uid, name, ai, npc, units, power }] */
export function garrisonOf(ctx, cityId) {
  const c = cityOf(cityId), n = C().garrison[c.kind], owner = ctx.st.owners[cityId] || null, out = [];
  if (owner) {
    const ais = ctx.ais.filter((x) => x.alliance === owner && x.lv >= C().aiMinLv).map((x) => ({ uid: x.uid, name: x.name, ai: true, units: aiUnits(x), power: x.power }));
    const hum = Object.entries(ctx.st.defAtStart || {}).filter(([uid]) => ctx.allianceOf(uid) === owner).map(([uid, d]) => ({ uid, name: (ctx.who(uid) || {}).name || '', units: d.units, power: d.power }));
    const all = [...hum, ...ais].sort((a, b) => a.power - b.power || (a.uid < b.uid ? -1 : 1)); // 弱的先上
    if (all.length <= n) out.push(...all); else for (let i = 0; i < n; i++) out.push(all[Math.round((i * (all.length - 1)) / (n - 1))]); // 从弱到强均匀挑 n 个
  }
  for (let k = out.length; k < n; k++) out.push(npcDefender(c.kind, k, ctx.wd));
  return out;
}
const garrisonCache = (ctx, id) => ((ctx._gar ||= {})[id] ||= garrisonOf(ctx, id));
function siegeSim(att, def, seed) { return simulate(att, def.units, seed >>> 0); }

// ================= 世界那半 =================
onDayStart('citywar', (ctx) => {
  const st = ctx.st; st.owners ||= {}; st.merit ||= {}; st.defTeams ||= {};
  st.keep = {}; for (const [c, w] of Object.entries(st.war || {})) if ((C().keepProgress || []).includes(cityOf(c).kind) && !w.taken) for (const [a, n] of Object.entries(w.beaten)) (st.keep[c] ||= {})[a] = n; // keepProgress 的城：昨天打掉的守军今天接着算（今天还宣战才算）
  st.war = {}; st.warTries = {}; st.declared = {}; st.warDone = false;
  st.defAtStart = JSON.parse(JSON.stringify(st.defTeams));
});
onAction('defTeam', (st, act) => { if (Array.isArray(act.units) && act.units.length) st.defTeams[act.uid] = { units: act.units.slice(0, cfg.battle.teamSize), power: Math.round(act.power || 0) }; });
function canDeclare(ctx, a, city, t) {
  if (ctx.wd < cfg.world.peaceDays || t >= deadline(ctx.d)) return false;
  if ((ctx.st.declared[a] || 0) >= C().declareMax) return false;
  return attackable(a, ctx.st.owners).includes(city);
}
onAction('declare', (st, act, ctx) => {
  const a = ctx.allianceOf(act.uid); if (!canDeclare(ctx, a, act.city, act.t)) return;
  st.declared[a] = (st.declared[a] || 0) + 1;
  const w = (st.war[act.city] ||= { by: [], beaten: {}, taken: null }); w.by.push(a);
  if (st.keep && st.keep[act.city] && st.keep[act.city][a]) w.beaten[a] = st.keep[act.city][a];
  const own = st.owners[act.city];
  if (a === cfg.world.realAlliance || own === cfg.world.realAlliance) sysMsg(st, act.t, `${alName(a)} 向${cityOf(act.city).name}宣战了${own ? `（城主 ${alName(own)}）` : ''}`);
});
onAction('siege', (st, act, ctx) => {
  const a = ctx.allianceOf(act.uid), w = st.war[act.city];
  if (!w || !w.by.includes(a) || w.taken || act.t >= deadline(ctx.d)) return;
  if ((st.warTries[act.uid] || 0) >= C().tries) return;
  st.warTries[act.uid] = (st.warTries[act.uid] || 0) + 1;
  const gar = garrisonCache(ctx, act.city), k = w.beaten[a] || 0; if (k >= gar.length) return;
  let win;
  if (act.ai) { const ai = ctx.ais.find((x) => x.uid === act.uid); if (!ai) return; win = siegeSim(aiUnits(ai), gar[k], hash(act.uid, gar[k].uid, ctx.d, st.warTries[act.uid])).win; }
  else { if (act.k !== k) return; win = !!act.win; }
  if (!win) return;
  w.beaten[a] = k + 1; st.merit[act.uid] = (st.merit[act.uid] || 0) + C().meritWin;
  if (w.beaten[a] >= gar.length) { w.taken = { a, t: act.t }; if (a === cfg.world.realAlliance || st.owners[act.city] === cfg.world.realAlliance) sysMsg(st, act.t, `${alName(a)} 打光了${cityOf(act.city).name}的守军，21 点换主`); }
});
// AI：宣战（AI 联盟每天挑一座）+ 出征（宣战的联盟的 AI 成员，包括我们联盟的 AI 帮我们打）
addAiPlanner('citywar', (ctx) => {
  if (ctx.wd < cfg.world.peaceDays) return [];
  const out = [], st = ctx.st, decl = {};
  for (const h of ctx.humans) if (h.type === 'declare') (decl[ctx.allianceOf(h.uid)] ||= []).push(h);
  for (const al of cfg.world.alliances) {
    const a = al.id, r = ctx.R(61, a.charCodeAt(0) * 7 + a.length);
    let targets = [];
    if (a !== cfg.world.realAlliance) {
      const spare = ctx.wd < cfg.world.peaceDays + C().aiSpareDays, home = 'home:' + cfg.world.realAlliance;
      const can = attackable(a, st.owners).filter((c) => !(spare && !st.owners[c] && cityOf(c).adj.includes(home)) && !(cityOf(c).kind === 'castle' && ctx.wd < C().aiCastleDay)); if (!can.length) continue;
      const w8 = (c) => ({ village: 3, town: 2, castle: 1 }[cityOf(c).kind]) * (st.owners[c] ? 0.7 : 1);
      let tot = can.reduce((x, c) => x + w8(c), 0), p = r() * tot, pick = can[0];
      for (const c of can) { p -= w8(c); if (p <= 0) { pick = c; break; } }
      const td = Math.round(dayStart(ctx.d) + (C().aiDeclareH[0] + r() * (C().aiDeclareH[1] - C().aiDeclareH[0])) * 3600e3);
      const lead = ctx.ais.find((x) => x.alliance === a); if (!lead) continue;
      out.push({ t: td, uid: lead.uid, ai: true, type: 'declare', city: pick }); targets.push({ city: pick, t: td });
    } else targets = (decl[a] || []).map((h) => ({ city: h.city, t: h.t }));
    if (!targets.length) continue;
    const { city, t: t0 } = targets[0];
    for (const ai of ctx.ais.filter((x) => x.alliance === a && x.lv >= C().aiMinLv)) {
      const rr = ctx.R(62, ai.i, a.charCodeAt(0)), n = a === cfg.world.realAlliance ? C().aiTries.ally : C().aiTries.enemy;
      for (let k = 0; k < n; k++) {
        const lo = Math.max(t0 + 600e3, dayAt(ctx.d, C().aiSiegeH[0])), hi = dayAt(ctx.d, C().aiSiegeH[1]);
        if (hi > lo) out.push({ t: Math.round(lo + rr() * (hi - lo)), uid: ai.uid, ai: true, type: 'siege', city });
      }
    }
  }
  return out;
});
onDayEnd('citywar', (ctx) => {
  const st = ctx.st; if (st.warDone || ctx.t < deadline(ctx.d)) return;
  for (const [city, w] of Object.entries(st.war)) {
    const old = st.owners[city] || null;
    if (w.taken) {
      st.owners[city] = w.taken.a;
      st.feed ||= []; st.feed.push({ t: deadline(ctx.d), uid: 'al_' + w.taken.a, name: '', kind: 'city', alliance: w.taken.a, city }); if (st.feed.length > 200) st.feed.splice(0, st.feed.length - 200); // 设计15：拿城上跑马灯
      if (w.taken.a === cfg.world.realAlliance || old === cfg.world.realAlliance) sysMsg(st, deadline(ctx.d), w.taken.a === cfg.world.realAlliance ? `我们打下了${cityOf(city).name}！` : `${cityOf(city).name}被${alName(w.taken.a)}打下了`);
    } else if (w.by.includes(cfg.world.realAlliance)) sysMsg(st, deadline(ctx.d), `${cityOf(city).name}没打下来，明天再来`);
    else if (old === cfg.world.realAlliance) sysMsg(st, deadline(ctx.d), `守住了${cityOf(city).name}！`);
  }
  st.warDone = true;
});

// ================= 我那半 =================
/** 拼一个跟结算时一样的 ctx（算守军用）：w、st（worldNow.st）、真人名单、现在 */
export function warCtx(w, st, real, t) {
  const d = dayNo(t), wd = d - w.openDay, ais = aiList(w, wd, real, st.ref || 0);
  const ctx = { w, d, wd, st, real, t, ais };
  ctx.who = (uid) => (String(uid).startsWith('ai_') ? ais.find((x) => x.uid === uid) : real.find((x) => x.uk === uid)) || null;
  ctx.allianceOf = (uid) => { const x = ctx.who(uid); return x && x.alliance ? x.alliance : cfg.world.realAlliance; };
  return ctx;
}
function today(s, t) { const d = dayNo(t), x = s.alliance; if (x.warDay !== d) { x.warDay = d; x.warToday = 0; x.meritBought = {}; } return x; }

/** 地图上每座城：{ id, name, kind, owner, war:{ by, beaten, taken } | null, canDeclare, bonus } */
export function cityList(s, st, t) {
  const a = s.world ? s.world.alliance : cfg.world.realAlliance, can = attackable(a, st.owners || {}), open = citywarOpen(s) && worldWarOpen(s.world, t) && t < deadline(dayNo(t)) && !((st.declared || {})[a]);
  return cfg.world.cities.map((c) => ({ id: c.id, name: c.name, kind: c.kind, x: c.x, y: c.y, owner: (st.owners || {})[c.id] || null, war: (st.war || {})[c.id] || null, canDeclare: open && can.includes(c.id), bonus: C().bonus[c.kind] }));
}
/** 一座城的详情（城战页）：守军 + 我们打掉了几个 */
export function cityView(s, w, st, real, cityId, t) {
  const ctx = warCtx(w, st, real, t), a = s.world.alliance, war = (st.war || {})[cityId] || null, gar = garrisonOf(ctx, cityId), beaten = war ? war.beaten[a] || 0 : 0;
  return { id: cityId, name: cityOf(cityId).name, kind: cityOf(cityId).kind, owner: st.owners[cityId] || null, declared: !!war && war.by.includes(a), by: war ? war.by : [], taken: war ? war.taken : null,
    garrison: gar.map((g, i) => ({ uid: g.uid, name: g.name, art: g.art || null, ai: !!g.ai, npc: !!g.npc, power: g.power, beaten: i < beaten, next: i === beaten })), beaten, left: C().tries - today(s, t).warToday, deadline: deadline(dayNo(t)) };
}
/** 宣战 → { ok, act } */
export function declareWar(s, st, cityId, t) {
  if (!citywarOpen(s)) return { ok: false, reason: 'locked' };
  const c = cityList(s, st, t).find((x) => x.id === cityId); if (!c) return { ok: false, reason: 'bad' };
  if (!c.canDeclare) return { ok: false, reason: !worldWarOpen(s.world, t) ? 'peace' : t >= deadline(dayNo(t)) ? 'late' : 'cant' };
  return { ok: true, act: { type: 'declare', city: cityId } };
}
/** 出征：打当前那个守军（扣饱食、每天 3 次）→ { ok, win, result, defender, merit, act } */
export function siegeFight(s, w, st, real, me, cityId, t) {
  if (!citywarOpen(s)) return { ok: false, reason: 'locked' };
  const x = today(s, t); if (x.warToday >= C().tries) return { ok: false, reason: 'limit' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  if (t >= deadline(dayNo(t))) return { ok: false, reason: 'late' };
  const v = cityView(s, w, st, real, cityId, t); if (!v.declared) return { ok: false, reason: 'notDeclared' }; if (v.taken) return { ok: false, reason: 'taken' };
  const k = v.beaten, gar = garrisonOf(warCtx(w, st, real, t), cityId), def = gar[k]; if (!def) return { ok: false, reason: 'taken' };
  const mine = withAura(teamUnits(s, s.team), auraOf(s));
  const result = simulate(mine, def.units, hash(me, def.uid, dayNo(t), x.warToday + 1));
  x.warToday += 1; eatForBattle(s, s.team.map((m) => m.hero));
  if (result.win) x.merit += C().meritWin;
  bus.emit('siege', { city: cityId, win: result.win }); if (result.win) bus.emit('kill', { n: 1, why: 'siege' }); // 12-12 杀敌榜
  return { ok: true, win: result.win, result, defender: { uid: def.uid, name: def.name, npc: !!def.npc, power: def.power }, merit: result.win ? C().meritWin : 0, act: { type: 'siege', city: cityId, k, win: result.win } };
}
/** 设防守阵容（用现在的上阵）→ { ok, act } */
export function setDefTeam(s) {
  if (!citywarOpen(s)) return { ok: false, reason: 'locked' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  s.alliance.defTeam = s.team.map((m) => ({ hero: m.hero, cell: [...m.cell] }));
  const units = withAura(teamUnits(s, s.team), auraOf(s));
  return { ok: true, act: { type: 'defTeam', units, power: Math.round(teamPower(s)) } };
}
/** 我们联盟占了哪些城 → 加成合计（alliance.applyWorld 合进 s.alliance.bonus） */
export function cityBonusOf(st, a) {
  const out = {};
  for (const [city, o] of Object.entries((st && st.owners) || {})) if (o === a) for (const [k, v] of Object.entries(C().bonus[cityOf(city).kind])) out[k] = (out[k] || 0) + v;
  return out;
}
/** 战功商店 */
export function meritShop(s, t) {
  const x = today(s, t);
  return C().meritShop.map((it) => ({ key: it.key, name: it.name, art: it.art, n: it.n, merit: it.merit, soul: !!it.soul, ssrOnly: !!it.ssrOnly, left: it.limit - (x.meritBought[it.key] || 0), can: citywarOpen(s) && (x.meritBought[it.key] || 0) < it.limit && x.merit >= it.merit }));
}
export function meritBuy(s, key, t, heroId) {
  const v = meritShop(s, t).find((x) => x.key === key); if (!v) return { ok: false, reason: 'bad' };
  if (!v.can) return { ok: false, reason: v.left <= 0 ? 'limit' : 'merit' };
  const it = C().meritShop.find((x) => x.key === key);
  if (it.soul) { if (!s.heroes[heroId] || (it.ssrOnly && !['S', 'X'].includes(cfg.hero[heroId].q))) return { ok: false, reason: 'hero' }; s.heroes[heroId].soul += it.n; }
  else addRes(s, it.res, it.n, 'merit');
  s.alliance.merit -= it.merit; s.alliance.meritBought[key] = (s.alliance.meritBought[key] || 0) + 1;
  return { ok: true };
}
export { rng };
