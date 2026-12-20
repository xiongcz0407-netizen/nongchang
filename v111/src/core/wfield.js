// 世界资源地 + 荒地野怪（12-12，设计12A 第八节 1）：16 级，在世界地图上。
// 资源地：每个势力 12 块（麦田 / 林场 / 矿坑 / 鱼塘各 3，等级 1～5 按种子）。派 1 队英雄去占（不占上阵队，占着的英雄不能远征），
//   每小时出那种资源（等级 1～5 → 每小时 2000～10000 金币等价），最多攒 8 小时；别人（真人 / AI）来打，打赢就换人占；AI 每天来抢我们 1～2 次（我们联盟的 AI 不抢我们）。
//   没人占的地由中立守军守（这块地等级的关卡怪）。走世界动作 + 确定性结算：真人在自己手机上打完发 { type:'land', land, win, units, power, prev }。
//   世界那半：st.lands = { 地: { uid, alliance, since, units, power, ai } }，st.landLog = [{ t, land, from, to }]（最近 50 条）
//   我那半：s.wfield = { teams: { 地: [英雄] }, since: { 地: 领到的时间 }, day, used（今天剿匪几次）, best（打过的野怪最高级）, kills, raids }
// 野怪：每势力 20 个，等级 = 开服天数 + 1～5（按种子）；打一次扣 1 次（每天 10 次），给金币 + 强化石 + 10% 藏品；打过的等级能扫荡。只在我这边算。
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { simulate, teamUnits } from './battle.js';
import { auraOf, withAura, teamPower, onExped } from './wild.js';
import { aiList, aiUnits, R, strSeed } from './world.js';
import { genUnits } from './stagegen.js';
import { addRes } from './herogrow.js';
import { addItem } from './store.js';
import { grant } from './grant.js';
import { addRelic, randomRelic, relicOpen } from './growth.js';
import { onDayStart, onAction, addAiPlanner, sysMsg, dayAt } from './worldsim.js';
import { power } from './heroes.js';

const F = () => cfg.season.field;
const H = 3600e3;
export const fieldOpen = (s) => !!s.world && s.lv >= F().openLv;
// ---------- 资源地 ----------
/** 全部资源地：[{ id, realm, kind, name, lv, res, perH（每小时给多少） }] */
export function landList(w) {
  const out = [];
  for (const a of cfg.world.alliances) for (const k of F().lands.kinds) for (let i = 0; i < F().lands.perRealm; i++) {
    const lv = 1 + Math.floor(R(w.seed, 61, strSeed(a.id + k.id), i)() * 5), id = `${a.id}_${k.id}_${i}`;
    out.push({ id, realm: a.id, kind: k.id, name: (F().names[k.id] || [k.name])[i] || k.name, lv, res: k.res, perH: Math.max(1, Math.round((F().lands.goldEqPerLv * lv) / k.per)) });
  }
  return out;
}
const landOf = (w, id) => landList(w).find((x) => x.id === id) || null;
/** 中立守军：这块地等级的关卡怪（lv × 20 关） */
export const neutralUnits = (lv) => genUnits(lv * 20);
/** 现在守这块地的（战斗单位 + 是谁） */
export function defenderOf(w, st, real, landId, t) {
  const L = landOf(w, landId), o = st?.lands?.[landId];
  if (!o) return { uid: null, name: '中立守军', units: neutralUnits(L.lv), npc: true, power: neutralUnits(L.lv).reduce((a, u) => a + power(u.stats), 0) };
  if (o.ai) { const ai = aiList(w, dayNo(t) - w.openDay, real, st.ref).find((x) => x.uid === o.uid); if (ai) return { uid: o.uid, name: ai.name, units: aiUnits(ai), ai: true, power: ai.power }; }
  const who = (real || []).find((x) => x.uk === o.uid);
  return { uid: o.uid, name: who ? who.name : '', units: o.units || [], power: o.power || 0 };
}
/** 地图页：[{ ...地, owner: { uid, name, ai, me, alliance } | null, since }] */
export function fieldView(s, w, st, real, me, t) {
  if (!fieldOpen(s)) return { open: false, lands: [] };
  const ais = aiList(w, dayNo(t) - w.openDay, real, st?.ref || 0);
  return { open: true, lands: landList(w).map((L) => {
    const o = st?.lands?.[L.id]; let owner = null;
    if (o) { const ai = o.ai ? ais.find((x) => x.uid === o.uid) : null, r = !o.ai ? (real || []).find((x) => x.uk === o.uid) : null; owner = { uid: o.uid, name: ai ? ai.name : r ? r.name : '', ai: !!o.ai, me: o.uid === me, alliance: o.alliance }; }
    return { ...L, owner, since: o ? o.since : null };
  }), used: Object.values(st0(s).teams).flat() };
}
const st0 = (s) => s.wfield || (s.wfield = { teams: {}, since: {}, day: 0, used: 0, best: 0, kills: 0, raids: 0 });
/** 哪些英雄在占地（不能远征、不能再派） */
export const onLand = (s, id) => Object.values(st0(s).teams).some((x) => x.includes(id));
/** 派 heroes 去打 / 占一块地 → { ok, win, result, act（拿去 postAction）, defender } ；reason：locked / team / busy（英雄在占别的地 / 远征）/ mine（已经是我的） */
export function landFight(s, w, st, real, me, landId, heroes, t) {
  if (!fieldOpen(s)) return { ok: false, reason: 'locked' };
  const L = landOf(w, landId); if (!L) return { ok: false, reason: 'bad' };
  if (!heroes.length || heroes.length > cfg.battle.teamSize || heroes.some((h) => !s.heroes[h])) return { ok: false, reason: 'team' };
  if (heroes.some((h) => onLand(s, h) || onExped(s, h))) return { ok: false, reason: 'busy' };
  if (st?.lands?.[landId]?.uid === me) return { ok: false, reason: 'mine' };
  const team = heroes.map((hero, i) => ({ hero, cell: (s.team.find((m) => m.hero === hero) || {}).cell || cfg.battle.grid.cells[i] }));
  const mine = withAura(teamUnits(s, team), auraOf(s, team)), def = defenderOf(w, st, real, landId, t);
  const seed = (strSeed(me + landId) ^ Math.floor(t / 1000)) >>> 0;
  const result = def.units.length ? simulate(mine, def.units, seed) : { win: true, events: [] };
  if (result.win) { st0(s).teams[landId] = heroes.slice(); st0(s).since[landId] = t; }
  bus.emit('landFight', { land: landId, win: result.win });
  return { ok: true, win: result.win, result, defender: { uid: def.uid, name: def.name, npc: !!def.npc, ai: !!def.ai, power: def.power }, act: { type: 'land', land: landId, win: result.win, prev: def.uid || null, units: mine, power: Math.round(teamPower(s, team)) } };
}
/** 收产出：我占着的地，从上次领到现在（最多 8 小时）；地丢了的：算到丢的那一刻，英雄回来 → { ok, got: { gold?, wood?, iron?, fish? }, lost: [地] } */
export function collectLands(s, w, st, me, t) {
  const x = st0(s), got = {}, lost = [];
  for (const [landId, heroes] of Object.entries(x.teams)) {
    const L = landOf(w, landId), o = st?.lands?.[landId]; if (!L) { delete x.teams[landId]; continue; }
    const still = !st || (o && o.uid === me);
    const end = still ? t : Math.min(t, Math.max(x.since[landId] || t, ((st.landLog || []).filter((e) => e.land === landId && e.from === me).pop() || {}).t || t));
    const h = Math.min(F().lands.maxH, Math.max(0, (end - (x.since[landId] || end)) / H));
    const n = Math.floor(L.perH * h);
    if (n > 0) got[L.res] = (got[L.res] || 0) + n;
    if (still) x.since[landId] = t; else { lost.push(landId); delete x.teams[landId]; delete x.since[landId]; }
  }
  for (const [k, n] of Object.entries(got)) { if (k === 'gold') grant(s, { gold: n }, 'land'); else if (k === 'iron') addRes(s, 'iron', n, 'land'); else if (!addItem(s, k, n)) s.store.items[k] = (s.store.items[k] || 0) + n; }
  if (Object.keys(got).length || lost.length) bus.emit('landCollect', { got, lost });
  return { ok: true, got, lost };
}
// ---------- 世界那半 ----------
onDayStart('wfield', (ctx) => { ctx.st.lands ||= {}; ctx.st.landLog ||= []; });
function take(st, land, uid, alliance, t, extra = {}) {
  const from = st.lands[land]?.uid || null;
  st.lands[land] = { uid, alliance, since: t, ...extra };
  st.landLog.push({ t, land, from, to: uid }); st.landLog = st.landLog.slice(-50);
  return from;
}
onAction('land', (st, act, ctx) => {
  if (!act.win || !act.land || !landOf(ctx.w, act.land)) return;
  st.lands ||= {}; st.landLog ||= [];
  const cur = st.lands[act.land]?.uid || null; if (cur !== (act.prev || null)) return; // 打的时候和结算时守的人不一样了：作废
  const from = take(st, act.land, act.uid, ctx.allianceOf(act.uid), act.t, { units: (act.units || []).slice(0, cfg.battle.teamSize), power: Math.round(act.power || 0) });
  if (from && !String(from).startsWith('ai_')) sysMsg(st, act.t, `${(ctx.who(act.uid) || {}).name || ''} 抢下了${landOf(ctx.w, act.land).name}`);
});
// AI 每天来抢真人占的地 1～2 次（我们联盟的 AI 不来）
addAiPlanner('wfield', (ctx) => {
  const out = [], held = Object.entries(ctx.st.lands || {}).filter(([, o]) => !o.ai && o.alliance === cfg.world.realAlliance);
  if (!held.length) return out;
  const r = ctx.R(63), n = F().lands.aiRaids[0] + Math.floor(r() * (F().lands.aiRaids[1] - F().lands.aiRaids[0] + 1));
  const foes = ctx.ais.filter((x) => x.alliance !== cfg.world.realAlliance && x.lv >= F().openLv);
  for (let k = 0; k < n && foes.length; k++) {
    const [land] = held[Math.floor(r() * held.length)], ai = foes[Math.floor(r() * foes.length)];
    const h = F().lands.aiRaidHours[0] + r() * (F().lands.aiRaidHours[1] - F().lands.aiRaidHours[0]);
    out.push({ t: Math.round(dayAt(ctx.d, h)), uid: ai.uid, ai: true, type: 'landAi', land, k });
  }
  return out;
});
onAction('landAi', (st, act, ctx) => {
  const o = st.lands?.[act.land]; if (!o || o.ai) return;
  const ai = ctx.who(act.uid); if (!ai) return;
  const res = simulate(aiUnits(ai), o.units || [], (strSeed(act.uid + act.land) ^ ctx.d) >>> 0);
  if (!res.win) return;
  take(st, act.land, ai.uid, ai.alliance, act.t, { ai: true });
  sysMsg(st, act.t, `${ai.name} 抢走了${landOf(ctx.w, act.land).name}`);
});

// ---------- 荒地野怪（我这边算） ----------
const M = () => F().mobs;
function today(s, t) { const x = st0(s), d = dayNo(t); if (x.day !== d) { x.day = d; x.used = 0; } return x; }
/** 我这个势力今天的 20 个野怪：[{ i, lv, name, art, power, sweep }] */
export function mobList(s, w, t) {
  const wd = Math.max(0, dayNo(t) - w.openDay), realm = s.world?.alliance || cfg.world.realAlliance, best = st0(s).best, out = [];
  for (let i = 0; i < M().perRealm; i++) {
    const r = R(w.seed, 71, strSeed(realm), dayNo(t), i), lv = Math.max(1, wd * M().lvDay + M().lvJitter[0] + Math.floor(r() * (M().lvJitter[1] - M().lvJitter[0] + 1)));
    const u = genUnits(lv * M().stagePerLv)[0];
    out.push({ i, lv, name: u.name, art: u.art, power: genUnits(lv * M().stagePerLv).reduce((a, x) => a + power(x.stats), 0), sweep: lv <= best });
  }
  return out;
}
export const mobReward = (lv) => ({ gold: M().gold[0] + M().gold[1] * lv, enhStone: M().enhStone[0] + M().enhStone[1] * lv, ...(M().coreMat ? { coreMat: M().coreMat } : {}) }); // 验收 14-03：必给核芯材料
export const mobLeft = (s, t) => M().perDay - today(s, t).used;
function giveMob(s, lv, rnd) { const r = mobReward(lv); grant(s, r, 'mob'); if (relicOpen(s) && rnd() < M().relicP) r.relic = addRelic(s, randomRelic(rnd))?.id; return r; }
/** 打第 i 个（扣 1 次，不管输赢）→ { ok, win, result, reward } ；reason：locked / count / team / bad */
export function mobFight(s, w, i, t, seed = t, rnd = Math.random) {
  if (!fieldOpen(s)) return { ok: false, reason: 'locked' };
  const m = mobList(s, w, t)[i]; if (!m) return { ok: false, reason: 'bad' };
  if (mobLeft(s, t) <= 0) return { ok: false, reason: 'count' };
  if (!s.team.length) return { ok: false, reason: 'team' };
  const result = simulate(withAura(teamUnits(s, s.team), auraOf(s)), genUnits(m.lv * M().stagePerLv), seed >>> 0);
  const x = today(s, t); x.used += 1; x.raids += 1;
  let reward = null; if (result.win) { x.kills += 1; x.best = Math.max(x.best, m.lv); reward = giveMob(s, m.lv, rnd); }
  bus.emit('mobFight', { lv: m.lv, win: result.win }); if (result.win) bus.emit('kill', { n: 1, why: 'mob' });
  return { ok: true, win: result.win, result, reward };
}
/** 扫荡（打过的等级以内）→ { ok, reward } */
export function mobSweep(s, w, i, t, rnd = Math.random) {
  if (!fieldOpen(s)) return { ok: false, reason: 'locked' };
  const m = mobList(s, w, t)[i]; if (!m) return { ok: false, reason: 'bad' };
  if (!m.sweep) return { ok: false, reason: 'none' };
  if (mobLeft(s, t) <= 0) return { ok: false, reason: 'count' };
  const x = today(s, t); x.used += 1; x.raids += 1; x.kills += 1;
  const reward = giveMob(s, m.lv, rnd); bus.emit('mobFight', { lv: m.lv, win: true, sweep: true }); bus.emit('kill', { n: 1, why: 'mob' });
  return { ok: true, reward };
}
