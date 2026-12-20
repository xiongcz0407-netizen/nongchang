// 战斗播放（开发2，4-05）：设计06 第三节「战斗」、设计02 第四节。
// 逻辑在开发1 的 core/wild.js fight()（里面是 core/battle.js 的纯算模拟），这里只按事件列表播：
//   一个 turn 事件 = 一个人出手；近战走过去打再走回来，射手射箭、法师法球、治疗加血光；技能头顶出技能名；
//   大招：全屏变暗 + 放射光 + 立绘滑进来 + 技能名，然后打。
//   伤害数字往上飘（暴击大黄字），血条、护盾、晕星星；死了往下沉、变淡。
//   底部我方有大招的英雄一排圆按钮 + 能量圈，满了发光：点了就放；轮到他放大招时没点，等 3 秒自动放（结果一样，只是画面）。
//   ×2 倍速（记在本机）；打过的关 10 秒后右上「跳过」。打完：胜利星星 + 掉落 / 失败三个按钮（和荒野页同一个弹窗）。
import { requestDraw, goScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as W from '../core/wild.js';
import * as SO from '../save/social.js';
import * as TR from '../core/trial.js';
import * as AR from '../core/arena.js';
import * as WB from '../core/wboss.js';
import * as CW from '../core/citywar.js';
import { postAction, refreshWorld, worldNow } from '../save/world.js';
import { noteSiegeWin } from './siege.js';
import { guidePaused } from '../ui/guide_ui.js';
import { createUI, text, pill, toast, C, bar, dim, fmtNum } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
/** 出手的声音按职业（13-01）：战士 / 坦克刀光、射手箭、法师 / 奶妈法球；没写的用普通打中 */
const ROLE_SFX = { warrior: 'slash', tank: 'slash', archer: 'arrow', mage: 'magic', healer: 'magic' };
import { drawArt, drawSlash, drawArrow, drawOrb, drawHeal, drawHit, drawUltimate, QUALITY } from '../art/index.js';
import { rr, fs, star } from '../art/draw.js';
import { ell } from '../art/iso.js';
import { drawBattleResult, wildBg } from './wild.js';
import { createRt, stepRt, skipRt, drawRtField, drawRtHud, drawRtUlts, rtStats } from './battle_rt.js';
import { fakeRealtime } from './battle_fake.js';
import { teamUnits, stageUnits } from '../core/battle.js';

/** 13-03：事件带时间戳（左右即时，12-02 起）就用新画面播 */
export const isRealtime = (events) => Array.isArray(events) && events.some((e) => e.type === 'start' && e.units && e.units.some((u) => u.lane != null || (u.x != null && u.y != null)));
/** 战斗背景：第 1～5 章、世界 BOSS、城战（13-03 新出的 7 张） */
const bgOf = (r, id) => (r.siege ? 'battle_siege' : r.wboss ? 'battle_wboss' : r.arena ? 'battle_siege' : `battle_${Math.min(5, Math.max(1, r.trialFloor ? 3 : cfg.stage[id]?.chapter || 1))}`);
/** 13-09：关卡号制的关名「第 50 关 · 枯林 大BOSS」 */
const stageTitle = (sg) => (sg.gen || sg.n ? `第 ${sg.n ?? sg.id} 关 · ${sg.sceneName || ''}${sg.bigBoss ? ' 大BOSS' : sg.boss ? ' BOSS' : ''}` : `${CH_NAME[sg.chapter] || ''} ${sg.id || ''}${sg.boss ? ' BOSS' : ''}`);
/** 调试 / 13-03 预览：拿现在的阵容和这关的怪跑假的即时战斗（不发奖、不扣饱食） */
function fakeRes(s, stageId, wboss) {
  const allies = teamUnits(s, s.team || []);
  const enemies = wboss ? [{ key: 'wboss.' + wboss, name: '世界 BOSS', role: 'tank', boss: true, stats: { hp: 1e9, atk: 900, def: 50, spd: 60 }, cell: [2, 4] }] : stageUnits(stageId);
  const f = fakeRealtime(allies, enemies, 7, wboss ? { dur: 30, wboss: true } : {});
  return { ok: true, fake: true, result: { win: f.win, stars: f.win ? 3 : 0, events: f.events } };
}

const ui = createUI();
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const S = () => game.state;
const G = () => cfg.battle.grid;
const CH_NAME = { 1: '枯林', 2: '旧村', 3: '废矿', 4: '沼泽', 5: '荒城' };
const ULT_WAIT = 3000, SKIP_AFTER = 10000;
const DUR = { atk: 540, skill: 780, ult: 1600, miss: 300 };
const MELEE = ['tank', 'warrior'];

let st = null;  // 这一场的播放状态
let back = {}, backTo = null; // backTo：13-12 世界里打的（资源地 / 野怪 / 货车）打完回 { scene, p }
const goBack = () => (backTo ? goScene(backTo.scene, backTo.p) : goScene('wild', back));  // 打完回荒野带的参数（试炼塔回试炼塔）
let speed = 1;
try { speed = Number(localStorage.getItem('nc_bspeed')) === 2 ? 2 : 1; } catch { /* 没有本机存储 */ }

/** 事件列表 → 出手列表：[{ src, evs, skill, miss, dur }] */
export function buildActs(events) {
  const acts = []; let cur = null;
  for (const e of events) {
    if (e.type === 'turn') { cur = { src: e.src, r: e.r, evs: [] }; acts.push(cur); continue; }
    if (e.type === 'start' || e.type === 'end') { cur = null; continue; }
    if (cur) cur.evs.push(e);
  }
  for (const a of acts) {
    a.skill = a.evs.find((e) => e.type === 'skill') || null;
    a.miss = a.evs.some((e) => e.type === 'miss');
    a.dur = a.miss ? DUR.miss : a.skill ? (a.skill.kind === 'ult' ? DUR.ult : DUR.skill) : DUR.atk;
    a.hitAt = a.skill && a.skill.kind === 'ult' ? 0.62 : 0.42;
    const tg = a.evs.filter((e) => e.dst && e.dst !== a.src && ['hit', 'heal', 'shield', 'buff', 'stun'].includes(e.type)).map((e) => e.dst);
    a.targets = [...new Set(tg)];
    a.heal = a.evs.some((e) => e.type === 'heal' || e.type === 'shield') && !a.evs.some((e) => e.type === 'hit');
  }
  return acts;
}

function layout(view) {
  const top = view.safe.top + 62, fh = view.h * 0.66;
  return { e: { x: 20, y: top, w: view.w - 40, h: fh * 0.46 }, a: { x: 20, y: top + fh * 0.5, w: view.w - 40, h: fh * 0.46 } };
}
/** 守护兽站在我方那块左下角 */
const guardXY = (L) => [L.a.x + 22, L.a.y + L.a.h + 6];
/** 世界 BOSS 站在敌方那块正中、脚在下沿（大个子不顶到顶栏） */
const wbXY = (L) => [L.e.x + L.e.w / 2, L.e.y + L.e.h + 10];
function cellXY(rect, col, row, enemy) {
  const cw = rect.w / G().cols, ch = rect.h / G().rows, r = enemy ? row : G().rows - 1 - row; // 前排朝中间
  return [rect.x + (col + 0.5) * cw, rect.y + (r + 0.75) * ch];
}

/** 开一场：先让逻辑算完（饱食扣了、首通发了），再播 */
function trialRes(s, opt) { const o = opt && typeof opt === 'object' ? opt : {}; const r = TR.trialFight(s, now(), now(), o); return r && r.ok ? { ok: true, result: r.result, first: r.reward, trialFloor: r.floor, trial: { dun: o.dun || 'exp', tier: r.tier, mul: r.mul, cost: r.cost } } : r; }
/** 13-09 竞技场：打第 i 个对手 */
function arenaRes(s, i) { const r = AR.arenaFight(s, i, now()); return r && r.ok ? { ok: true, result: r.result, first: r.coin ? { arenaCoin: r.coin } : {}, arena: { delta: r.delta, coin: r.coin, score: r.score, opp: r.opp } } : r; }
const dunName = (id) => (cfg.midgame?.trial?.list || TR.trialView(S(), now()).list || []).find?.((d) => d.id === id)?.name || '英雄经验';
/** 世界 BOSS（10-03）：打 30 秒算伤害，血打不完；有新纪录就发动作 */
function wbossRes(s) {
  const r = WB.wbossFight(s, now()); if (!r || !r.ok) return r;
  if (r.act) postAction(s, r.act, now()).then(() => refreshWorld()).catch(() => {});
  return { ok: true, result: { win: true, stars: 0, events: r.events }, wboss: r };
}
/** 城战出征（10-04）：打城里当前那个守军，发动作 */
function siegeRes(s, city) {
  const r = CW.siegeFight(s, worldNow.world || s.world, worldNow.st, worldNow.real || [], s.uk || s.name, city, now()); if (!r || !r.ok) return r;
  if (r.defender && r.defender.npc) { const ek = (r.result.events.find((e) => e.type === 'start')?.units || []).find((u) => u.side === 'e'); const m = ek && cfg.monster[ek.key]; if (m) r.defender = { ...r.defender, name: m.name }; } // 守城的怪写怪名
  if (r.win && r.act) noteSiegeWin(city, r.act.k, now()); // 回城战页马上算上，不等同步
  if (r.act) postAction(s, r.act, now()).then(() => refreshWorld()).catch(() => {});
  return { ok: true, result: r.result, siege: { ...r, city } };
}
function start(stageId, assist, trial, wboss, siege, fake, arena, pre) {
  const s = S(), was = fake || wboss || siege ? true : !!s.wild.cleared[stageId];
  // 试炼塔（8-02）：一样播，打完回试炼塔
  const r = pre ? { ok: true, ...pre.r } : fake ? fakeRes(s, stageId, fake.wboss) : siege ? siegeRes(s, siege) : wboss ? wbossRes(s) : arena != null ? arenaRes(s, arena) : trial ? trialRes(s, trial) : W.fight(s, stageId, now(), now(), assist ? { assist: assist.opt, cell: assist.cell } : {});
  if (r && r.ok && r.assist) SO.thankAssist(s, r, now()); // 借了好友的英雄：往他信箱写谢谢（邻居不写）
  if (!r || !r.ok) { if (r && r.reason === 'assist') { toast({ count: '今天借满了', cell: '助战没地方放' }[r.assist] || '助战不行', { color: 'red' }); goScene('wild', { mode: 'team' }); return; }
    if (siege) { toast({ limit: '今天打完了', team: '先布阵', late: '过了 21 点', taken: '已经打下来了', notDeclared: '还没宣战', hungry: '有英雄饿了' }[r && r.reason] || '还不能打', { color: 'red' }); goScene('siege', { city: siege }); return; }
    if (wboss) { toast(r && r.reason === 'limit' ? '今天打完了' : r && r.reason === 'team' ? '先布阵' : '还不能打', { color: 'red' }); goScene('wboss'); return; }
    toast(r && r.reason === 'hungry' ? '有英雄饿了，先喂饭' : r && r.reason === 'team' ? '先布阵' : r && r.reason === 'exped' ? '上阵的人在远征' : r && r.reason === 'count' ? '今天打完了' : r && r.reason === 'diamond' ? '钻石不够' : r && r.reason === 'tk' ? '竞技券不够' : '还不能打', { color: 'red', icon: 'icon.formation' }); goScene('wild', r && r.reason === 'team' ? { mode: 'team' } : back); return; }
  game.changed('battle');
  const evs = r.result.events, st0 = evs.find((e) => e.type === 'start');
  if (isRealtime(evs)) { // 13-03：左右即时
    const sg = cfg.stage[stageId] || {}, cy = r.siege && cfg.world.cities.find((c) => c.id === r.siege.city);
    const title = r.pre ? r.pre.title : r.siege ? `${cy ? cy.name : ''} · ${r.siege.defender?.name || ''}` : r.wboss ? r.wboss.boss?.name || '世界 BOSS' : fake && fake.wboss ? '世界 BOSS' : r.arena ? `竞技场 · ${r.arena.opp?.name || ''}` : r.trial ? `${dunName(r.trial.dun)}试炼 · 第 ${r.trial.tier} 档` : stageTitle(sg);
    const rt = createRt(evs, { title, bg: r.pre ? r.pre.bg || 'battle_siege' : bgOf(fake && fake.wboss ? { wboss: true } : r, stageId) });
    const hasBoss = [...rt.units.values()].some((u) => u.boss || u.sk.kind === 'boss');
    setTimeout(() => { if (st && st.rt === rt) sfx(siege ? 'war_horn' : hasBoss ? 'boss_appear' : 'panel'); }, 120);
    const raw = evs.reduce((n, e) => n + (e.type === 'hit' && String(e.dst).startsWith('e') ? e.dmg : 0), 0);
    const units = new Map(rt.units); if (st0.guard) units.set('g0', { ...st0.guard, side: 'a', guard: true }); // 测试 / 老接口用：st.units（含守护兽 g0）
    st = { id: stageId, was, r, rt, units, tapped: new Set(), wbRaw: raw, fake: !!fake, guard: st0.guard ? { art: st0.guard.art || `guard.${st0.guard.key}` } : null, startAt: T(), last: T(), done: false, res: null, pop: null };
    return;
  }
  const units = new Map();
  for (const u of st0.units) {
    const enemy = u.side === 'e', helper = !enemy && String(u.key).startsWith('assist:'), wb = enemy && String(u.key).startsWith('wboss.'), def = wb ? { art: u.key, role: 'tank' } : enemy ? cfg.monster[u.key] || cfg.hero[u.key] || { art: `mon.${u.key}`, role: 'warrior' } : cfg.hero[helper ? u.key.slice(7) : u.key];
    units.set(u.uid, { ...u, enemy, helper, wb, art: def.art, role: def.role, q: def.q, ult: !enemy && evs.some((e) => e.type === 'energy' && e.src === u.uid), hp: u.hp, shield: 0, energy: 0, stun: 0, alive: true, deadAt: 0, flash: 0 });
  }
  if (st0.guard) units.set(st0.guard.uid, { ...st0.guard, side: 'a', enemy: false, guard: true, cell: null, hp: 1, maxHp: 1, shield: 0, energy: 0, stun: 0, alive: true, deadAt: 0, flash: 0 }); // 7-04 守护兽：不站格子、不挨打
  const raw = wboss ? evs.reduce((n, e) => n + (e.type === 'hit' && String(e.dst).startsWith('e') ? e.dmg + (e.shield || 0) : 0), 0) : 0;
  setTimeout(() => { if (st && st.units === units) sfx(siege ? 'war_horn' : [...units.values()].some((u) => u.boss || u.wb) ? 'boss_appear' : 'panel'); }, 120); // 13-01：BOSS / 世界 BOSS 进场、城战出征号角
  st = { id: stageId, was, r, units, wbRaw: raw, wbSeen: 0, acts: buildActs(evs), i: 0, actT: 0, applied: 0, startAt: T(), last: T(), pt: 0, floats: [], tapped: new Set(), waitAt: 0, done: false, res: null, round: 1, shake: 0 };
}

/** 一个事件落到画面状态上 + 飘字 */
function applyEv(e, view, L) {
  const u = e.dst ? st.units.get(e.dst) : null, sx = st.units.get(e.src);
  const pos = (v) => (v.guard ? guardXY(L) : v.wb ? wbXY(L) : cellXY(v.enemy ? L.e : L.a, v.cell[0], v.cell[1], v.enemy));
  const fl = (v, s, color, size = 18) => { const [x, y] = pos(v); st.floats.push({ s, x: x + (Math.random() - 0.5) * 16, y: y - 46, color, size, at: st.pt }); };
  switch (e.type) {
    case 'hit':
      if (u.wb) st.wbSeen += e.dmg + (e.shield || 0);
      u.hp = e.hp; u.shield = Math.max(0, u.shield - (e.shield || 0)); u.flash = st.pt; if (e.en != null && u.ult) u.energy = e.en;
      if (e.dmg - (e.shield || 0) > 0) fl(u, e.crit ? `暴击 ${e.dmg - (e.shield || 0)}` : `${e.dmg - (e.shield || 0)}`, e.crit ? '#ffd23a' : u.enemy ? '#fff' : '#ff8a8a', e.crit ? 24 : 18);
      if (e.shield) fl(u, `盾 ${e.shield}`, '#cfe8ff', 14);
      if (e.crit) st.shake = st.pt;
      sfx(e.crit ? 'crit' : 'hit'); break;
    case 'heal': u.hp = e.hp; if (e.v > 0) { fl(u, `+${e.v}`, '#7dff7a', 18); sfx('heal'); } break;
    case 'shield': u.shield += e.v; fl(u, `盾 +${e.v}`, '#cfe8ff', 14); sfx('shield'); break;
    case 'stun': u.stun = e.turns; fl(u, '晕', '#ffe25a', 16); sfx('stun'); break;
    case 'buff': if (e.dst !== e.src || e.pct) fl(u, `${{ atk: '攻击', def: '防御', spd: '速度', crit: '暴击', hp: '生命' }[e.stat] || e.stat}${e.pct > 0 ? '↑' : '↓'}`, e.pct > 0 ? '#9cf06a' : '#ff9a9a', 14); break;
    case 'taunt': fl(sx, '嘲讽', '#ffb05a', 15); break;
    case 'death': u.alive = false; u.deadAt = st.pt; sfx('death'); break;
    case 'energy': if (sx && sx.ult) sx.energy = e.v; break;
    case 'miss': if (e.why === 'immune') { if (sx) fl(sx, '免控', '#cfe8ff', 15); } else if (sx) { sx.stun = 0; fl(sx, '晕', '#ffe25a', 15); } break;
    default:
  }
}
function finish() {
  if (st.done) return;
  st.done = true; st.res = { stage: st.id, ...st.r, at: T() };
  for (const u of st.units.values()) if (u.ult) u.energy = 0;
  sfx(st.r.result.win ? 'victory' : 'defeat');
  if (st.r.result.win) for (let i = 0; i < (st.r.result.stars || 0); i++) setTimeout(() => sfx('star'), 300 + i * 250); // 胜利星星一颗一声（wild.js 隔 250ms 蹦一颗）
}
/** 跳到最后：剩下的事件一次落完 */
function skipAll(view) {
  const L = layout(view);
  for (; st.i < st.acts.length; st.i++) { const a = st.acts[st.i]; for (let j = st.applied; j < a.evs.length; j++) applyEv(a.evs[j], view, L); st.applied = 0; }
  st.floats = []; finish();
}
/** 往前走 dt 毫秒播放时间 */
function step(dt, view) {
  if (st.done) return;
  const L = layout(view);
  while (dt > 0 && st.i < st.acts.length) {
    const a = st.acts[st.i], src = st.units.get(a.src);
    // 轮到我方大招：没点就停在这儿等（最多 3 秒）
    if (a.skill && a.skill.kind === 'ult' && !src.enemy && st.actT === 0 && !st.tapped.has(a.src)) {
      if (!st.waitAt) st.waitAt = st.pt;
      const left = ULT_WAIT - (st.pt - st.waitAt); if (left > dt) { st.pt += dt; return; }
      st.tapped.add(a.src); dt -= left; st.pt += left;
    }
    if (st.actT === 0) { st.waitAt = 0; st.round = a.r; if (a.skill && a.skill.kind === 'ult') sfx('ult'); else if (!a.miss) sfx(ROLE_SFX[src && src.role] || 'hit'); }
    const take = Math.min(dt, a.dur - st.actT); st.actT += take; st.pt += take; dt -= take;
    const k = st.actT / a.dur, n = a.evs.length;
    // 打中的那一下开始，事件一个个落（多段的隔 70ms）
    while (st.applied < n && k >= a.hitAt + (st.applied * 70) / a.dur * (a.skill ? 1 : 0.5)) { applyEv(a.evs[st.applied], view, L); st.applied++; }
    if (st.actT >= a.dur) { while (st.applied < n) applyEv(a.evs[st.applied++], view, L); st.i++; st.actT = 0; st.applied = 0; if (a.skill && a.skill.kind === 'ult') st.tapped.delete(a.src); }
  }
  if (st.i >= st.acts.length) { st.pt += dt; if (st.floats.every((f) => st.pt - f.at > 700)) finish(); }
}

// ——— 画 ———
function drawUnit(ctx, u, x, y, pose, alpha) {
  if (u.guard) { ctx.save(); ctx.globalAlpha = alpha; ell(ctx, x, y, 18, 5); fs(ctx, 'rgba(255,220,120,.4)'); drawArt(ctx, u.art, x, y - (pose ? 6 : 0), pose ? 52 : 46); ctx.restore(); return; }
  const sz = u.wb ? 150 : u.enemy ? (u.boss ? 84 : 44) : 46;
  ctx.save(); ctx.globalAlpha = alpha;
  ell(ctx, x, y, sz * 0.36, sz * 0.11); fs(ctx, u.enemy ? 'rgba(160,60,200,.35)' : 'rgba(255,240,150,.35)');
  drawArt(ctx, pose ? `${u.art}.atk` : u.art, x, y, sz, { flip: false });
  if (st.pt - u.flash < 140 && u.alive) { ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5 * alpha; drawArt(ctx, pose ? `${u.art}.atk` : u.art, x, y, sz); }
  ctx.restore();
  if (!u.alive) return;
  if (u.wb) return; // 世界 BOSS 血打不完：不画血条，顶上写伤害
  if (u.helper) { ctx.save(); rr(ctx, x - 15, y + 2, 30, 14, 7); fs(ctx, '#2f9a22', '#fff', 1); ctx.restore(); text(ctx, '助战', x, y + 9, { size: 9, lw: 2 }); }
  // 血条 + 护盾
  const bw = u.boss ? 70 : 42, by = y - sz * (u.boss ? 1.05 : 1.12) - 4;
  ctx.save(); rr(ctx, x - bw / 2 - 1, by - 1, bw + 2, 8, 3); fs(ctx, 'rgba(20,10,30,.75)');
  rr(ctx, x - bw / 2, by, Math.max(0, bw * u.hp / u.maxHp), 6, 3); fs(ctx, u.enemy ? '#ff5a4a' : '#5ad84a');
  if (u.shield > 0) { rr(ctx, x - bw / 2, by, Math.min(bw, bw * u.shield / u.maxHp), 3, 1.5); fs(ctx, 'rgba(220,240,255,.95)'); }
  ctx.restore();
  if (u.stun > 0) for (let i = 0; i < 3; i++) { const a = st.pt / 300 + i * 2.09; star(ctx, x + Math.cos(a) * 14, by - 8 + Math.sin(a) * 4, 4.5, 2); fs(ctx, '#ffe25a', '#8a5a00', 1); }
}
function drawField(ctx, view) {
  const L = layout(view), a = st.i < st.acts.length ? st.acts[st.i] : null, k = a ? st.actT / a.dur : 0;
  const posOf = (u) => (u.guard ? guardXY(L) : u.wb ? wbXY(L) : cellXY(u.enemy ? L.e : L.a, u.cell[0], u.cell[1], u.enemy));
  // 屏幕震一下（暴击）
  const sh = st.pt - st.shake < 160 ? (1 - (st.pt - st.shake) / 160) * 4 : 0;
  ctx.save(); if (sh) ctx.translate((Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2);
  // 画顺序：上面的先画（远的先画）
  const list = [...st.units.values()].sort((p, q) => posOf(p)[1] - posOf(q)[1]);
  for (const u of list) {
    let [x, y] = posOf(u), pose = false, alpha = 1;
    if (!u.alive) { const d = Math.min(1, (st.pt - u.deadAt) / 450); alpha = 1 - d; y += d * 10; if (d >= 1) continue; }
    if (a && a.src === u.uid && !a.miss) {
      const tgt = a.targets.length && st.units.get(a.targets[0]);
      const ult = a.skill && a.skill.kind === 'ult';
      if (MELEE.includes(u.role) && tgt && !a.heal && tgt.enemy !== u.enemy) {
        const [tx, ty] = posOf(tgt), go = k < 0.35 ? k / 0.35 : k < 0.55 ? 1 : Math.max(0, 1 - (k - 0.55) / 0.35);
        const e2 = go * go * (3 - 2 * go); x += (tx - x) * 0.72 * e2; y += (ty + (u.enemy ? -24 : 24) - y) * 0.72 * e2;
        pose = k > 0.25 && k < 0.6;
      } else { pose = k > 0.2 && k < 0.55; y -= Math.sin(Math.min(1, k / 0.5) * Math.PI) * (ult ? 0 : 6); }
    }
    drawUnit(ctx, u, x, y, pose, alpha);
  }
  // 出手特效
  if (a && !a.miss) {
    const src = st.units.get(a.src), [sx, sy] = posOf(src), ult = a.skill && a.skill.kind === 'ult';
    const hk = (k - a.hitAt + 0.1) / 0.45;
    for (const id of a.targets) {
      const t = st.units.get(id), [tx, ty] = posOf(t), mid = ty - 22;
      if (a.heal || t.enemy === src.enemy) { drawHeal(ctx, tx, ty - 10, 46, (k - a.hitAt + 0.15) / 0.6); continue; }
      if (src.role === 'archer') drawArrow(ctx, sx, sy - 22, tx, mid, (k - 0.12) / (a.hitAt - 0.1));
      else if (src.role === 'mage' || (src.role === 'healer' && !MELEE.includes(src.role))) drawOrb(ctx, sx, sy - 24, tx, mid, (k - 0.12) / (a.hitAt - 0.1), src.enemy ? '#c070ff' : '#b88aff');
      else drawSlash(ctx, tx, mid, a.skill ? 50 : 38, hk, src.enemy ? 1 : -1, ult ? '#ffe25a' : '#ffffff');
      drawHit(ctx, tx, mid, a.skill ? 34 : 24, (k - a.hitAt) / 0.3, ult ? '#ffe25a' : '#fff');
    }
    // 技能名（头顶）
    if (a.skill && !ult && k < 0.85) pill(ctx, { x: sx - 52, y: sy - 96, w: 104, h: 24, text: a.skill.name, color: '#ffe25a' });
  }
  ctx.restore();
  // 大招全屏：变暗 + 光 + 立绘滑进来 + 技能名
  if (a && a.skill && a.skill.kind === 'ult') {
    const src = st.units.get(a.src), uk = k / 0.58;
    if (uk > 0 && uk < 1) {
      drawUltimate(ctx, view, uk, src.enemy ? '#c070ff' : '#ffc21a');
      if (!src.enemy) { const slide = Math.min(1, uk / 0.25), out = uk > 0.8 ? (uk - 0.8) / 0.2 : 0; ctx.save(); ctx.globalAlpha = 1 - out; drawArt(ctx, `${src.art}.big`, view.w * (1.35 - 0.75 * (1 - (1 - slide) ** 3)) - out * 60, view.h * 0.6, 230); ctx.restore(); }
      text(ctx, a.skill.name, view.w / 2, view.h * 0.3, { size: 34 + 6 * Math.min(1, uk / 0.15), color: '#ffe25a', lw: 7 });
    }
  }
  // 飘字
  for (const f of st.floats) { const d = (st.pt - f.at) / 800; if (d >= 1) continue; const s = d < 0.15 ? 1 + (0.15 - d) * 3 : 1; ctx.save(); ctx.globalAlpha = d > 0.7 ? (1 - d) / 0.3 : 1; text(ctx, f.s, f.x, f.y - d * 34, { size: f.size * s, color: f.color, lw: 4 }); ctx.restore(); }
  st.floats = st.floats.filter((f) => st.pt - f.at < 800);
}
function drawHud(ctx, view) {
  const top = view.safe.top + 6, sg = cfg.stage[st.id] || {};
  if (st.r.siege) { const cy = cfg.world.cities.find((c) => c.id === st.r.siege.city); text(ctx, `${cy ? cy.name : ''} · ${st.r.siege.defender.name}`, view.w / 2, top + 18, { size: 20, color: '#ffe25a', lw: 5, maxW: view.w - 180 }); }
  else if (st.r.wboss) { const d = st.wbRaw ? Math.round(st.r.wboss.dmg * Math.min(1, st.wbSeen / st.wbRaw)) : 0; text(ctx, st.r.wboss.boss.name, view.w / 2, top + 18, { size: 20, color: '#ffe25a', lw: 5 }); text(ctx, `伤害 ${fmtNum(d)}`, view.w / 2, top + 48, { size: 24, color: '#fff', lw: 5 }); }
  else text(ctx, st.r.pre ? st.r.pre.title : st.r.arena ? `竞技场 · ${st.r.arena.opp?.name || ''}` : st.r.trial ? `${dunName(st.r.trial.dun)}试炼 · 第 ${st.r.trial.tier} 档` : stageTitle(sg), view.w / 2, top + 18, { size: 20, color: '#ffe25a', lw: 5 });
  if (st.round != null) pill(ctx, { x: 12, y: top + 8, h: 26, text: `第 ${st.round} 回合`, color: '#e8dcff' }); // 验收 12-05（开发1 改）：老画面只留给没有位置的老回放，没回合数就不显示
  // 倍速、跳过（右上胶囊下面，空出微信胶囊）
  const ry = top + 40;
  ui.button(ctx, { id: 'speed', x: view.w - 74, y: ry, w: 62, h: 36, text: `×${speed}`, color: speed === 2 ? 'yellow' : 'gray', size: 17, onTap: () => { speed = speed === 2 ? 1 : 2; try { localStorage.setItem('nc_bspeed', String(speed)); } catch { /* 没有 */ } } });
  if (st.was && T() - st.startAt > SKIP_AFTER && !st.done) ui.button(ctx, { id: 'skip', x: view.w - 74, y: ry + 44, w: 62, h: 36, text: '跳过', color: 'blue', size: 16, onTap: () => skipAll(view) });
  // 底部：我方有大招的英雄
  const ults = [...st.units.values()].filter((u) => u.ult), r = 30, gap = 14, total = ults.length * (r * 2 + gap) - gap, y = view.h - view.safe.bottom - 70;
  const waiting = st.i < st.acts.length && st.acts[st.i].skill?.kind === 'ult' && st.waitAt ? st.acts[st.i].src : null;
  ults.forEach((u, i) => {
    const x = view.w / 2 - total / 2 + r + i * (r * 2 + gap), full = u.alive && u.energy >= 100, ready = full || waiting === u.uid;
    ctx.save();
    if (ready) { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 14 + 8 * Math.sin(T() / 160); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); fs(ctx, u.alive ? '#3a2a6a' : '#4a4a55', ready ? '#ffe25a' : QUALITY[u.q]?.col || '#fff', 3);
    ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip(); if (!u.alive) ctx.globalAlpha = 0.4; drawArt(ctx, u.art, x, y + 26, 54); ctx.restore();
    // 能量圈
    ctx.save(); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = ready ? '#ffe25a' : '#6ad0ff'; ctx.beginPath(); ctx.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, u.energy / 100)); ctx.stroke(); ctx.restore();
    if (waiting === u.uid) { const left = Math.max(0, Math.ceil((ULT_WAIT - (st.pt - st.waitAt)) / 1000)); text(ctx, String(left), x + r - 2, y - r + 4, { size: 15, color: '#ffe25a', lw: 4 }); }
    ui.hit('ult_' + u.uid, { x: x - r - 4, y: y - r - 4, w: r * 2 + 8, h: r * 2 + 8 }, () => { if (!ready || st.done) return; st.tapped.add(u.uid); sfx('pop', 6); });
  });
}

/** 城战打完：赢了「打掉了 XX！战功 +N」，输了「没打过 XX」；好的回城战页 */
function drawSiegeResult(ctx, view, r, dt) {
  dim(ctx, view, 0.7); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  text(ctx, r.win ? '打掉了！' : '没打过', view.w / 2, view.h * 0.24, { size: 40, color: r.win ? '#ffe25a' : '#ff9a9a', lw: 8 });
  text(ctx, r.defender.name, view.w / 2, view.h * 0.32, { size: 20, color: '#fff', lw: 4 });
  if (r.win && dt > 400) { const q = Math.min(1, (dt - 400) / 300); ctx.save(); ctx.translate(view.w / 2, view.h * 0.4); ctx.scale(0.6 + 0.4 * q, 0.6 + 0.4 * q); drawArt(ctx, 'icon.formation', -50, 0, 30); text(ctx, `战功 +${r.merit}`, 10, 0, { size: 24, color: '#9cf06a', lw: 5 }); ctx.restore(); }
  if (!r.win) text(ctx, '再养养英雄', view.w / 2, view.h * 0.4, { size: 17, color: '#e8dcff', lw: 4 });
  if (dt > 500) ui.button(ctx, { id: 'resOk', x: view.w / 2 - 80, y: view.h * 0.52, w: 160, h: 54, text: '好的', size: 21, onTap: () => goScene('siege', { city: r.city }) });
}
/** 世界 BOSS 打完：伤害大字滚上去、新纪录金字、好的回世界 BOSS 页 */
function drawWbossResult(ctx, view, r, dt) {
  dim(ctx, view, 0.7); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  const k = Math.min(1, dt / 900), e = 1 - Math.pow(1 - k, 3);
  text(ctx, '这次伤害', view.w / 2, view.h * 0.26, { size: 20, color: '#e8dcff', lw: 4 });
  text(ctx, fmtNum(Math.round(r.dmg * e)), view.w / 2, view.h * 0.34, { size: 46, color: '#ffe25a', lw: 8 });
  if (r.newBest && dt > 900) { const q = Math.min(1, (dt - 900) / 300); ctx.save(); ctx.translate(view.w / 2, view.h * 0.43); ctx.scale(0.6 + 0.4 * q, 0.6 + 0.4 * q); text(ctx, '新纪录！', 0, 0, { size: 28, color: '#ff8a3a', lw: 6 }); ctx.restore(); }
  else if (dt > 900) text(ctx, `今天最高 ${fmtNum(r.best)}`, view.w / 2, view.h * 0.43, { size: 17, color: '#e8dcff', lw: 4 });
  if (dt > 700) ui.button(ctx, { id: 'resOk', x: view.w / 2 - 80, y: view.h * 0.56, w: 160, h: 54, text: '好的', size: 21, onTap: () => goScene('wboss') });
}

// ——— 13-03 左右即时：播放 + 结算 ———
function finishRt() {
  if (st.done) return;
  st.done = true; st.res = { stage: st.id, ...st.r, at: T() };
  if (!st.r.wboss && !st.r.siege) { sfx(st.r.result.win ? 'victory' : 'defeat'); if (st.r.result.win) for (let i = 0; i < (st.r.result.stars || 0); i++) setTimeout(() => sfx('star'), 300 + i * 250); }
  else sfx(st.r.result.win ? 'victory' : 'defeat');
}
function drawRtScene(ctx, view, t, dt) {
  const P = st.rt;
  if (!st.res) stepRt(P, view, guidePaused() ? 0 : dt * speed); // 13-15：引导框着大招按钮时停住
  drawRtField(ctx, P, view);
  if (!st.res) {
    drawRtHud(ctx, P, view, { guard: st.guard });
    drawRtUlts(ctx, P, view, ui);
    if (st.r.wboss || (st.fake && P.info.title === '世界 BOSS')) { const seen = rtStats(P).filter((x) => x.side === 'a').reduce((n, x) => n + x.dmg, 0), d = st.r.wboss && st.wbRaw ? Math.round(st.r.wboss.dmg * Math.min(1, seen / st.wbRaw)) : seen; text(ctx, `伤害 ${fmtNum(d)}`, view.w / 2, view.h * 0.3, { size: 24, color: '#fff', lw: 5 }); }
    const bx = view.w - 82, by = view.h - view.safe.bottom - 62;
    ui.button(ctx, { id: 'speed', x: bx, y: by, w: 70, h: 44, text: `${speed} 倍速`, color: speed === 2 ? 'yellow' : 'gray', size: 15, onTap: () => { speed = speed === 2 ? 1 : 2; try { localStorage.setItem('nc_bspeed', String(speed)); } catch { /* 没有 */ } } });
    if (st.was && T() - st.startAt > SKIP_AFTER) ui.button(ctx, { id: 'skip', x: bx, y: by - 52, w: 70, h: 44, text: '跳过', color: 'blue', size: 17, onTap: () => { skipRt(P, view); finishRt(); } });
    if (P.done && P.pt >= P.endT + 0.8) finishRt();
    return;
  }
  if (st.r.wboss) return drawWbossResult(ctx, view, st.r.wboss, t - st.res.at);
  if (st.r.siege) return drawSiegeResult(ctx, view, st.r.siege, t - st.res.at);
  drawRtResult(ctx, view, st.res, t);
}
/** 13-09 试炼 / 竞技场结算多一行：试炼「打掉 N% · 奖励 ×倍数」、竞技场「积分 +N → 总分 · 竞技币」 */
function resultExtra(ctx, view, res, y) {
  if (res.pre && res.pre.extra) text(ctx, res.pre.extra, view.w / 2, y + 26, { size: 20, color: res.pre.extraCol || '#ffe25a', lw: 4, maxW: view.w - 30 });
  if (res.trial) text(ctx, `奖励 ×${res.trial.mul}${res.result.win ? '（全打光）' : ''}`, view.w / 2, y + 26, { size: 18, color: '#ffe25a', lw: 4 });
  if (res.arena) { const a = res.arena; text(ctx, `积分 ${a.delta >= 0 ? '+' : ''}${a.delta}，现在 ${fmtNum(a.score)}`, view.w / 2, y + 26, { size: 20, color: a.delta >= 0 ? '#9cf06a' : '#ff9a9a', lw: 4 }); if (!a.coin) text(ctx, '今天的竞技币次数用完了', view.w / 2, y + 52, { size: 13, color: '#d8d0f0', lw: 3 }); }
}
/** 回放：同一份事件从头再播一遍（不再打一场） */
function replay() { st.rt.reset(); st.res = null; st.done = false; st.pop = null; st.startAt = T() - SKIP_AFTER; requestDraw(); }
/** 结算（设计10 二点五 4）：顶上大横幅「挑战成功 / 挑战失败」+ 双方头像 WIN / LOSE + 星星和首通奖励；左下回放、数据，右下确定 */
function drawRtResult(ctx, view, res, ta) {
  const win = res.result.win, dt = ta - res.at, onOk = goBack, onTeam = () => goScene('wild', { mode: 'team' });
  if (win && res.chapter && cfg.stages.chapters.find((x) => x.id === res.chapter)?.end) return drawBattleResult(ctx, view, ui, res, ta, { onOk, onTeam }); // V1.0 终点照旧
  dim(ctx, view, 0.66); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  // 横幅
  const k = Math.min(1, dt / 260), by = view.h * 0.16, bw = (view.w - 20) * (0.6 + 0.4 * k);
  ctx.save(); ctx.globalAlpha = k;
  const g = ctx.createLinearGradient(0, by, 0, by + 58); if (win) { g.addColorStop(0, '#ffe27a'); g.addColorStop(1, '#f0a020'); } else { g.addColorStop(0, '#9aa6c8'); g.addColorStop(1, '#5a6488'); }
  ctx.beginPath(); ctx.moveTo(view.w / 2 - bw / 2, by); ctx.lineTo(view.w / 2 + bw / 2, by); ctx.lineTo(view.w / 2 + bw / 2 - 14, by + 29); ctx.lineTo(view.w / 2 + bw / 2, by + 58); ctx.lineTo(view.w / 2 - bw / 2, by + 58); ctx.lineTo(view.w / 2 - bw / 2 + 14, by + 29); ctx.closePath(); fs(ctx, g, win ? '#8a4a06' : '#2a2a48', 3);
  ctx.restore();
  text(ctx, win ? '挑战成功' : '挑战失败', view.w / 2, by + 30, { size: 32 * (0.8 + 0.2 * k), color: '#fff', lw: 7, stroke: win ? '#8a4a06' : '#2a2a48' });
  // 双方头像 + WIN / LOSE
  const list = rtStats(st.rt), A = list.filter((u) => u.side === 'a').slice(0, 5), E = list.filter((u) => u.side === 'e').slice(0, 5), av = 30, ay = by + 80;
  const row = (L, x0, dir) => L.forEach((u, i) => { const x = x0 + dir * i * (av + 3) - (dir < 0 ? av : 0); ctx.save(); rr(ctx, x, ay, av, av, 6); fs(ctx, '#2a2048', QUALITY[u.q]?.col || '#aaa', 2); ctx.clip(); drawArt(ctx, u.art, x + av / 2, ay + av + 6, av * 1.25); ctx.restore(); });
  row(A, 12, 1); row(E, view.w - 12, -1);
  text(ctx, win ? 'WIN' : 'LOSE', 12 + (A.length * (av + 3)) / 2, ay + av + 16, { size: 18, color: win ? '#ffe25a' : '#9aa6c8', lw: 4 });
  text(ctx, win ? 'LOSE' : 'WIN', view.w - 12 - (E.length * (av + 3)) / 2, ay + av + 16, { size: 18, color: win ? '#9aa6c8' : '#ffe25a', lw: 4 });
  const cy = ay + av + 52;
  if (win) {
    if (res.trial || res.arena || res.pre) resultExtra(ctx, view, res, cy);
    else if (res.result.stars != null && !cfg.stage[st.id]?.gen) for (let i = 0; i < 3; i++) { const q = Math.min(1, Math.max(0, (dt - 300 - i * 250) / 300)); if (!q) continue; star(ctx, view.w / 2 + (i - 1) * 60, cy + 26 - (i === 1 ? 12 : 0), 24 * (0.6 + 0.4 * q), 10 * (0.6 + 0.4 * q)); fs(ctx, i < res.result.stars ? '#ffc21a' : 'rgba(255,255,255,.2)', '#7a3a06', 2); } // 12-08 起关卡号制的关没有星了
    const items = Object.entries(res.first || {}).filter(([, n]) => n > 0);
    if (items.length) { text(ctx, res.trial || res.arena || res.pre ? '奖励' : '首通奖励', view.w / 2, cy + 72, { size: 15, color: '#e8dcff', lw: 3 }); items.forEach(([key, n], i) => { const q = Math.min(1, Math.max(0, (dt - 1000 - i * 120) / 260)); if (!q) return; const x = view.w / 2 + (i - (items.length - 1) / 2) * 72, y = cy + 120 + (1 - q) * 30; ui.slot(ctx, { id: 'rw' + i, x: x - 28, y: y - 28, size: 56, art: key === 'gold' ? 'icon.coin' : `item.${key}`, n: fmtNum(n) }); }); }
    if (res.unlockCrop) text(ctx, `新作物：${cfg.crop[res.unlockCrop]?.name || res.unlockCrop}`, view.w / 2, cy + 168, { size: 17, color: '#9cf06a', lw: 4 });
    else if (res.chapter) { const ch = cfg.stages.chapters.find((x) => x.id === res.chapter); text(ctx, `${ch?.name || '第 ' + res.chapter + ' 章'} 打通了！农场又绿了一圈`, view.w / 2, cy + 168, { size: 16, color: '#9cf06a', lw: 4, maxW: view.w - 30 }); }
  } else {
    if (res.trial || res.arena || res.pre) { resultExtra(ctx, view, res, cy + 90); const items = Object.entries(res.first || {}).filter(([, n]) => n > 0); items.forEach(([key, n], i) => { const x = view.w / 2 + (i - (items.length - 1) / 2) * 72; ui.slot(ctx, { id: 'rw' + i, x: x - 28, y: cy + 158, size: 56, art: key === 'gold' ? 'icon.coin' : `item.${key}`, n: fmtNum(n) }); }); }
    const btn = (id, i, label, ic, fn) => ui.button(ctx, { id, x: view.w / 2 - 160 + i * 110, y: cy + 10, w: 100, h: 50, text: label, icon: ic, color: 'yellow', size: 16, onTap: fn });
    btn('loseLv', 0, '升级', 'item.heroexp', () => goScene('hero')); btn('loseFeed', 1, '喂饭', 'dish.tomato_soup', () => goScene('hero')); btn('loseTeam', 2, '布阵', 'icon.formation', onTeam);
  }
  const yb = view.h - view.safe.bottom - 74;
  ui.button(ctx, { id: 'replay', x: 12, y: yb, w: 84, h: 46, text: '回放', color: 'blue', size: 17, onTap: replay });
  ui.button(ctx, { id: 'stats', x: 104, y: yb, w: 84, h: 46, text: '数据', color: 'blue', size: 17, onTap: () => { st.pop = 'stats'; requestDraw(); } });
  ui.button(ctx, { id: 'resOk', x: view.w - 142, y: yb, w: 130, h: 50, text: '确定', color: 'yellow', size: 20, onTap: onOk });
  if (st.pop === 'stats') drawRtStats(ctx, view);
}
/** 数据：我方每个人打了多少、挨了多少、治疗多少（条按最大值比例） */
function drawRtStats(ctx, view) {
  const L = rtStats(st.rt).filter((u) => u.side === 'a'), close = () => { st.pop = null; requestDraw(); };
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const rh = 62, h = 80 + L.length * rh, y = (view.h - h) / 2, inner = ui.panel(ctx, { x: 14, y, w: view.w - 28, h, title: '数据', onClose: close });
  const mx = { dmg: Math.max(1, ...L.map((u) => u.dmg)), taken: Math.max(1, ...L.map((u) => u.taken)), heal: Math.max(1, ...L.map((u) => u.heal)) };
  L.forEach((u, i) => {
    const ry = inner.y + 6 + i * rh, bx = inner.x + 54, bw = inner.w - 60;
    ctx.save(); rr(ctx, inner.x + 4, ry + 4, 44, 44, 8); fs(ctx, '#2a2048', QUALITY[u.q]?.col || '#aaa', 2); ctx.clip(); drawArt(ctx, u.art, inner.x + 26, ry + 56, 56); ctx.restore();
    [['dmg', '#ff8a3a', '输出'], ['taken', '#7a9aff', '承伤'], ['heal', '#5ad84a', '治疗']].forEach(([k, col, lb], j) => {
      const yy = ry + 4 + j * 17; text(ctx, lb, bx, yy + 7, { size: 11, align: 'left', color: C.ink, stroke: null });
      ctx.save(); rr(ctx, bx + 30, yy + 2, bw - 100, 10, 5); fs(ctx, 'rgba(40,30,80,.15)'); if (u[k] > 0) { rr(ctx, bx + 30, yy + 2, Math.max(4, (bw - 100) * u[k] / mx[k]), 10, 5); fs(ctx, col); } ctx.restore();
      text(ctx, fmtNum(u[k]), bx + bw - 64, yy + 7, { size: 12, align: 'left', color: C.ink, stroke: null });
    });
  });
}

const scene = {
  tickMs: 1000,
  enter(p) { st = null; backTo = (p && p.pre && p.pre.back) || null; back = p && p.trial ? { sub: 'trial' } : p && p.arena != null ? { sub: 'arena' } : {}; start(p && p.stage, p && p.assist, p && p.trial, p && p.wboss, p && p.siege, p && p.fake, p && p.arena, p && p.pre); },
  exit() { st = null; },
  update() { return !!st; },
  draw(ctx, view) {
    if (!st) return;
    const t = T(), dt = Math.min(100, t - st.last); st.last = t;
    ui.begin();
    if (st.rt) { drawRtScene(ctx, view, t, dt); ui.fx(ctx, view); return; }
    step(dt * speed, view);
    wildBg(ctx, view, st.r.siege ? 5 : st.r.wboss ? 5 : st.r.trialFloor ? 3 : (cfg.stage[st.id]?.chapter || 1));
    drawField(ctx, view);
    if (!st.done || !st.res) drawHud(ctx, view);
    if (st.res && st.r.wboss) drawWbossResult(ctx, view, st.r.wboss, t - st.res.at);
  else if (st.res && st.r.siege) drawSiegeResult(ctx, view, st.r.siege, t - st.res.at);
  else if (st.res) drawBattleResult(ctx, view, ui, st.res, t, { onOk: goBack, onTeam: () => goScene('wild', { mode: 'team' }) });
    ui.fx(ctx, view);
  },
  pointer(ev) { ui.pointer(ev); requestDraw(); },
};
export default { name: 'battle', scene };
/** 测试用 */
export const _battle = { ui, get st() { return st; }, step: (ms, view) => { if (st && st.rt) { if (!st.res) { stepRt(st.rt, view, ms); if (st.rt.done && st.rt.pt >= st.rt.endT + 0.8) finishRt(); } } else step(ms, view); }, skipAll: (view) => (st && st.rt ? (skipRt(st.rt, view), finishRt()) : skipAll(view)), replay, setPop: (p) => { st.pop = p; requestDraw(); }, get speed() { return speed; } };
// 13-03：进游戏 4 秒后空闲时把出图的动作帧都下好，打仗不用等
if (typeof window !== 'undefined' && typeof document !== 'undefined') setTimeout(() => import('../art/frames.js').then((m) => m.wantAllFrames()).catch(() => {}), 4000);
