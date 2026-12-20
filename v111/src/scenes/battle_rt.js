// 左右即时战斗的画面（开发2，13-03，设计10 第二、二点五节）。只按带时间戳的事件播（格式见 battle_fake.js 开头）。
//   我方在左朝右、敌方在右朝左；12 格 × 6 道的横战场；英雄走路 4 帧 / 出手 4 帧，小怪一颠一颠滑 + 出手 4 帧，BOSS 0↔1 待机、2→5 出招。
//   顶上：双方 5 个头像 + 总血条（左绿右红、中间 VS）+ 倒计时；守护兽 / BOSS 小框；底下：大招圆按钮、2 倍速、跳过。
//   特效：刀光、打中爆点、法术爆炸、治疗、护盾、暴击、飞行物（箭 / 石头 / 法球 / 火球）、大招专属；伤害数字往上叠着飘。
//   大招：全屏变暗 + 立绘 + 技能名 + 震屏，别人停 0.8 秒。
// 出图还没加载好的时候退回代码画（drawArt），不卡。
import { drawHeroBig } from '../art/livebig.js';
import { cfg } from '../core/config.js';
import { text, pill, fmtNum } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, QUALITY } from '../art/index.js';
import { rr, fs } from '../art/draw.js';
import { ell } from '../art/iso.js';
import { drawFrame, frameMeta, wantFrames, bodyScale, drawBg } from '../art/frames.js';

const ROLE_SFX = { warrior: 'slash', tank: 'slash', archer: 'arrow', mage: 'magic', healer: 'magic' };
const MELEE = { tank: 1, warrior: 1 };
const PROJ = { archer: 'arrow', mage: 'orb', healer: 'orb' };
export const ULT_FREEZE = 800; // 大招时别人停多久（毫秒，真实时间）
export const FIELD_X = 11;      // 战场格子 0～11

/** 13-07 改：召唤物的图 id。12-07 的 unit 带 summon:true + art（summon_goose / summon_bee …）；key 是 big_goose / bee 这种 */
export function smArt(u) { const a = String(u.art || ''), k = String(u.key || ''); if (/^(summon|form)_/.test(a)) return a; if (/^(summon|form)_/.test(k)) return k; if (u.summon) return 'summon_' + k; return null; }
/** 变身 form：12-07 发 giant_frog / poison_frog / tin_iron → 图 id form_<form> */
export const formArt = (f) => (!f ? null : String(f).startsWith('form_') ? String(f) : 'form_' + f);
/** 单位用哪组帧：英雄 hw/ha、小怪 ma、BOSS bo（世界 BOSS bo.wboss_<id>） */
export function sheetsOf(u) {
  const k = String(u.key);
  if (k.startsWith('wboss.')) return { kind: 'boss', bo: 'bo.wboss_' + k.slice(6) };
  const sa = smArt(u); if (sa) return { kind: 'sm', atk: 'sm.' + sa }; // 13-07：召唤物 / 变身（帧朝右，没走路帧）
  if (cfg.hero && cfg.hero[k]) return { kind: 'hero', walk: 'hw.' + k, atk: 'ha.' + k };
  if (u.boss) return { kind: 'boss', bo: 'bo.' + k };
  return { kind: 'mon', atk: 'ma.' + k };
}
const artOf = (u) => { const k = String(u.key); if (k.startsWith('wboss.')) return k; if (smArt(u)) return 'summon.' + smArt(u); return (cfg.hero && cfg.hero[k]?.art) || (cfg.monster && cfg.monster[k]?.art) || `mon.${k}`; };

/**
 * 开发1 12-02 的事件（start 单位 x / y、move 每 0.3 秒一个点、skill kind:'ult'、death dst、energy src）
 * → 画面用的格式（battle_fake.js 开头那套）。已经是画面格式的原样返回。
 */
export function normalizeEvents(evs) {
  const st = evs.find((e) => e.type === 'start');
  if (!st || (st.units || []).every((u) => u.lane != null)) return evs;
  const pos = new Map(), out = [];
  for (const u of st.units) pos.set(u.uid, { x: u.x, y: u.y });
  // 每个人的下一个 move 是什么时候（插值时长用）
  const nextMove = new Map(); const nm = []; for (let i = evs.length - 1; i >= 0; i--) { const e = evs[i]; if (e.type === 'move') { nm[i] = nextMove.get(e.src); nextMove.set(e.src, e.t); } }
  evs.forEach((e, i) => {
    switch (e.type) {
      case 'start': out.push({ ...e, dur: e.maxTime || e.dur || 90, units: e.units.map((u) => ({ ...u, lane: u.y ?? u.lane ?? 0, ult: u.ult ?? evs.some((q) => q.type === 'energy' && q.src === u.uid) })) }); break;
      case 'move': { const p = pos.get(e.src) || { x: e.x, y: e.y }; const d = Math.max(0.05, Math.min(0.3, (nm[i] ?? e.t + 0.3) - e.t)); out.push({ t: e.t, type: 'move', uid: e.src, x0: p.x, x1: e.x, l0: p.y, l1: e.y ?? p.y, d: e.stop ? 0.05 : d }); pos.set(e.src, { x: e.x, y: e.y ?? p.y }); break; }
      case 'skill': if (e.src === 'g0') break; out.push(e.kind === 'ult' ? { t: e.t, type: 'ult', src: e.src, name: e.name, again: e.again, last: e.last } : { t: e.t, type: 'skill', src: e.src, name: e.name }); break;
      case 'pos': { const p = pos.get(e.dst) || { x: e.x, y: e.y }; out.push({ ...e, x0: p.x, l0: p.y }); pos.set(e.dst, { x: e.x, y: e.y ?? p.y }); break; }
      case 'summon': { const v = e.unit || e; pos.set(v.uid, { x: v.x, y: v.y }); out.push(e); break; }
      case 'status': if (e.st === 'knockback' && e.x != null) pos.set(e.dst, { x: e.x, y: e.y ?? (pos.get(e.dst) || {}).y }); if (e.st === 'transform' || e.st === 'revive') { out.push({ t: e.t, type: 'transform', src: e.dst ?? e.src, form: e.form ?? null, hp: e.hp, maxHp: e.maxHp, revive: e.st === 'revive' || e.revive }); break; } out.push(e); break;
      case 'energy': out.push({ t: e.t, type: 'energy', uid: e.src ?? e.uid, v: e.v }); break;
      case 'death': out.push({ t: e.t, type: 'die', uid: e.dst ?? e.uid }); break;
      case 'taunt': out.push({ t: e.t, type: 'status', dst: e.src, st: 'taunt', sec: e.sec }); break;
      case 'miss': if (e.why === 'immune') out.push({ t: e.t, type: 'status', dst: e.dst, st: 'immuneHit' }); break;
      case 'turn': case 'buff': break;
      default: out.push(e);
    }
  });
  return out;
}

/** 一场的播放器。events：即时事件；info：{ title, bg（'battle_1'…）, wboss } */
export function createRt(events0, info = {}) {
  const events = normalizeEvents(events0);
  const st0 = events.find((e) => e.type === 'start');
  const end = events.find((e) => e.type === 'end');
  const P = { events, info, i: 0, pt: 0, dur: (st0 && st0.dur) || 90, endT: end ? end.t : 0, win: end ? !!end.win : false,
    units: new Map(), fx: [], proj: [], ult: null, freeze: 0, shake: 0, shakeAt: -9, done: false, doneAt: 0, stats: {} };
  const reset = () => {
    P.i = 0; P.pt = 0; P.fields = []; P.fx = []; P.proj = []; P.ult = null; P.freeze = 0; P.shakeAt = -9; P.done = false; P.doneAt = 0; P.stats = {}; P.units = new Map();
    for (const u of (st0 ? st0.units : [])) {
      P.units.set(u.uid, { ...u, x0: u.x, seg: null, alive: true, deadAt: 0, atkAt: -9, atkDst: null, hitAt: -9, hitFrom: 0, en: 0, floats: [], st: {}, dodgeAt: -9, upAt: -9, upDur: 0, sk: sheetsOf(u), art: artOf(u), phase: (u.uid.charCodeAt(1) || 0) * 0.37 });
      P.stats[u.uid] = { dmg: 0, taken: 0, heal: 0 };
    }
  };
  reset();
  // 要用的帧带先下
  const keys = new Set(['fx.slash', 'fx.hit', 'fx.magic_boom', 'fx.heal', 'fx.shield', 'fx.crit', 'fx.dust', 'pj.arrow', 'pj.orb', 'pj.rock', 'pj.fire']);
  for (const u of P.units.values()) { const s = u.sk; [s.walk, s.atk, s.bo].filter(Boolean).forEach((k) => keys.add(k)); if (u.ult) keys.add('fx.ult_' + u.key); }
  for (const e of events) { const k = e.type === 'summon' ? smArt({ summon: true, ...(e.unit || e) }) : e.type === 'transform' ? formArt(e.form) : e.type === 'status' && e.st === 'field' ? 'summon_straw_circle' : null; if (k) keys.add('sm.' + k); }
  for (const u of P.units.values()) if (HIVE[u.key]) keys.add('sm.summon_beehive');
  wantFrames([...keys]);
  P.reset = reset;
  return P;
}

const posX = (view, x) => 24 + (x / FIELD_X) * (view.w - 48);
export function field(view) { const top = view.h * 0.34, bot = view.h * 0.72; return { top, bot, lane: (l) => top + ((l + 0.5) / 6) * (bot - top) }; }
function xAt(u, pt) { const s = u.seg; if (!s || pt >= s.t + s.d) return u.x; const k = Math.max(0, (pt - s.t) / (s.d || 0.01)); return s.x0 + (s.x1 - s.x0) * k; }
function laneAt(u, pt) { const s = u.seg; if (!s || pt >= s.t + s.d) return u.lane; const k = Math.max(0, (pt - s.t) / (s.d || 0.01)); return s.l0 + (s.l1 - s.l0) * k; }
const moving = (u, pt) => !!(u.seg && pt < u.seg.t + u.seg.d + 0.06 && pt >= u.seg.t && (u.seg.x1 !== u.seg.x0 || u.seg.l1 !== u.seg.l0)); // 12-02 的 move 每 0.3 秒一个，中间留一点不停脚
export function unitXY(P, view, u) { const F = field(view); return [posX(view, xAt(u, P.pt)), F.lane(laneAt(u, P.pt))]; }
const SM_SIZE = { summon_goose: 46, summon_gosling: 30, summon_beehive: 46, summon_bee: 26, summon_straw_circle: 58, form_giant_frog: 82, form_poison_frog: 70, form_tin_iron: 72 };
const sizeOf = (u) => (u.sk.kind === 'sm' ? SM_SIZE[u.sk.atk.slice(3)] || 56 : u.sk.kind === 'boss' ? (String(u.key).startsWith('wboss.') ? 190 : 104) : u.sk.kind === 'hero' ? 66 : 56);
// 13-07：状态的字和颜色（12-05 status.st；stun / taunt 也算进来）
export const ST_TXT = { stun: ['晕', '#ffe25a'], freeze: ['冰冻', '#8fe0ff'], silence: ['沉默', '#d7b8ff'], knockup: ['击飞', '#ffb35a'], knockback: ['击退', '#ffb35a'], immune: ['免控', '#ffd86a'], grievous: ['重伤', '#ff6a6a'], doom: ['厄运', '#c06aff'], fear: ['胆怯', '#9ad0a0'], stealth: ['隐身', '#c8d0e0'], taunt: ['嘲讽', '#ff8a5a'], immuneHit: ['免疫', '#ffd86a'], dot: ['中毒', '#8ae05a'], share: ['分担', '#8fd0ff'], drain: ['吸能', '#c06aff'] };
const HIVE = { bee_sister: 1 }; // 蜂巢不是单位：画在蜜蜂姐姐脚边（12-07 结果文档）
const has = (u, k, pt) => (u.st[k] || -1) > pt;

/** 飘字：同一个人 0.3 秒内的往上错开一层；最多同时 4 个，再来的伤害数字合并进最近那个同色的（数加起来、字变大）——13-07 验收顺手 */
function addFloat(P, u, s, color, size, v) {
  const live = u.floats.filter((f) => P.pt - f.at < 0.9);
  if (v != null && live.length >= 4) { const m = [...live].reverse().find((f) => f.v != null && f.color === color); if (m) { m.v += v; m.s = (m.pre || '') + fmtNum(m.v); m.size = Math.min(30, m.size + 2); m.at = P.pt; return; } }
  const recent = live.filter((f) => P.pt - f.at < 0.3).length;
  if (live.length >= 4) live[0].at = P.pt - 0.9; // 太多了：最老的那个直接收掉
  u.floats.push({ s, color, size, at: P.pt, dy: recent * 15, v, pre: v != null ? String(s).replace(/[\d,.万亿]+$/, '') : '' });
}
function addFx(P, view, key, u, opt = {}) { const [x, y] = unitXY(P, view, u); P.fx.push({ key, x: x + (opt.dx || 0), y: y - sizeOf(u) * (opt.hy ?? 0.5), at: P.pt, sc: opt.sc || 0.36, flip: !!opt.flip }); }

/** 一个事件落下去（画面状态 + 声音 + 特效） */
function apply(P, view, e, quiet) {
  const U = (id) => P.units.get(id);
  const snd = (n, k) => { if (!quiet) sfx(n, k); };
  switch (e.type) {
    case 'move': { const u = U(e.uid); if (!u) break; u.seg = { t: e.t, x0: e.x0, x1: e.x1, l0: e.l0 ?? u.lane, l1: e.l1 ?? u.lane, d: e.d || 0.01 }; u.x = e.x1; u.lane = e.l1 ?? u.lane; break; }
    case 'attack': {
      const u = U(e.src), d = U(e.dst); if (!u) break; u.atkAt = e.t; u.atkDst = e.dst;
      if (d && !MELEE[u.role]) { const key = u.sk.kind === 'hero' ? PROJ[u.role] || 'orb' : u.role === 'mage' ? 'fire' : 'rock'; P.proj.push({ key: 'pj.' + key, src: e.src, dst: e.dst, at: e.t + 0.18, d: 0.22 }); }
      if (u.sk.kind !== 'boss' || !String(u.key).startsWith('wboss.')) snd(ROLE_SFX[u.role] || 'hit');
      break;
    }
    case 'hit': {
      const u = U(e.dst), s = U(e.src); if (!u) break;
      u.hp = e.hp; u.hitAt = e.t; u.hitFrom = s ? Math.sign(xAt(s, P.pt) - xAt(u, P.pt)) || (u.side === 'a' ? 1 : -1) : 0;
      const real = Math.max(0, e.dmg - (e.shield || 0));
      if (P.stats[e.src]) P.stats[e.src].dmg += e.dmg; if (P.stats[e.dst]) P.stats[e.dst].taken += e.dmg;
      if (real > 0) addFloat(P, u, (e.execute ? '斩杀 ' : e.reflect ? '反伤 ' : '') + fmtNum(real), e.execute ? '#ff4a3a' : e.crit ? '#ffd23a' : e.dot ? '#8ae05a' : e.dtype === 'energy' ? '#d29bff' : '#ffffff', e.execute || e.crit ? 24 : e.dot ? 14 : 17, real); // 能量伤害紫色、物理白色、持续伤害绿色小字
      if (e.shield) addFloat(P, u, `${e.shield}`, '#8fd0ff', 14);
      const melee = s && MELEE[s.role];
      addFx(P, view, melee ? 'fx.slash' : s && s.role === 'mage' ? 'fx.magic_boom' : 'fx.hit', u, { flip: s && s.side === 'e', sc: melee ? 0.4 : 0.3 });
      if (e.crit) { addFx(P, view, 'fx.crit', u, { sc: 0.34, hy: 0.7 }); P.shakeAt = P.pt; P.shake = 5; snd('crit'); } else snd('hit');
      if (s && s.sk.kind === 'boss') { P.shakeAt = P.pt; P.shake = Math.max(P.shake, 4); }
      break;
    }
    case 'heal': { const u = U(e.dst); if (!u) break; u.hp = e.hp; if (P.stats[e.src]) P.stats[e.src].heal += e.v; if (e.v > 0) addFloat(P, u, `+${fmtNum(e.v)}`, '#7dff7a', 17); addFx(P, view, 'fx.heal', u, { sc: 0.3, hy: 0.45 }); const sr = U(e.src); if (sr) sr.atkAt = e.t; snd('heal'); break; }
    case 'shield': { const u = U(e.dst); if (!u) break; addFloat(P, u, `盾 +${fmtNum(e.v)}`, '#8fd0ff', 14); addFx(P, view, 'fx.shield', u, { sc: 0.3, hy: 0.45 }); snd('shield'); break; }
    case 'skill': { const u = U(e.src); if (u) u.skill = { name: e.name, at: e.t }; break; }
    case 'ult': {
      const u = U(e.src); if (!u) break;
      P.ult = { u, name: e.again ? `${e.name} 再来一次！` : e.last ? `${e.name}（最后一击）` : e.name, el: 0 }; P.freeze = ULT_FREEZE; P.shakeAt = P.pt; P.shake = 7; u.en = 0;
      const foes = [...P.units.values()].filter((v) => v.alive && v.side !== u.side);
      if (foes.length) { const mid = foes[Math.floor(foes.length / 2)]; addFx(P, view, frameMeta('fx.ult_' + u.key) ? 'fx.ult_' + u.key : 'fx.magic_boom', mid, { sc: 0.55, hy: 0.4 }); }
      snd('ult'); break;
    }
    case 'energy': { const u = U(e.uid); if (u) u.en = e.v; break; }
    case 'stun': { const u = U(e.dst); if (u) { addFloat(P, u, '眩晕', '#ffe25a', 15); u.st.stun = e.t + (e.sec || 1); snd('stun'); } break; }
    case 'dodge': { const u = U(e.dst); if (u) { addFloat(P, u, '闪避', '#bfe8ff', 16); u.dodgeAt = e.t; snd('dodge'); } break; }
    case 'status': {
      const u = U(e.dst); if (!u) break; const tx = ST_TXT[e.st];
      if (e.st === 'immuneHit') { addFloat(P, u, '免疫', '#ffd86a', 14); break; }
      if (e.st === 'field') { (P.fields ||= []).push({ x: e.x ?? u.x, lane: e.y ?? u.lane, at: e.t, until: e.t + (e.sec || 8), side: u.side }); addFloat(P, u, '唤魂阵', '#ffe25a', 15); break; }
      if (e.st === 'seeds') { u.badge = e.n ? { n: e.n, c: '#5ad84a' } : null; break; }
      if (e.st === 'stack') { u.badge = { n: e.stacks, c: '#ffb35a' }; if (e.stacks <= 3 || e.stacks % 5 === 0) addFloat(P, u, `叠层×${e.stacks}`, '#ffb35a', 13); break; }
      if (e.st === 'knockback' && e.x != null) { u.seg = { t: e.t, x0: xAt(u, P.pt), x1: e.x, l0: laneAt(u, P.pt), l1: e.y ?? u.lane, d: 0.2 }; u.x = e.x; u.lane = e.y ?? u.lane; u.st.knockback = e.t + 0.3; addFx(P, view, 'fx.dust', u, { sc: 0.26, hy: 0.05 }); }
      else if (e.st === 'knockup') { u.upAt = e.t; u.upDur = Math.max(0.4, e.sec || 0.8); u.st.knockup = e.t + u.upDur; }
      else u.st[e.st] = e.t + (e.sec || 2);
      if (e.st === 'doom') u.doom = e.stacks || 1;
      { const n = { stun: 'stun', freeze: 'freeze', knockup: 'knockup' }[e.st]; if (n) snd(n); } // 16-02
      if (tx) addFloat(P, u, e.st === 'doom' && e.stacks > 1 ? `厄运×${e.stacks}` : tx[0], tx[1], 15);
      break;
    }
    case 'summon': { // 13-07：召唤物也是单位。接 { src, unit: { uid, key, side, x, y, hp, maxHp } } 或者这些字段直接平铺
      const v = e.unit || e, o = U(e.src); if (!v.uid || P.units.has(v.uid)) break;
      const nu = { uid: v.uid, key: v.key, art: v.art, summon: true, name: v.name, side: v.side || o?.side || 'a', x: v.x ?? o?.x ?? 0, lane: v.y ?? v.lane ?? o?.lane ?? 0, hp: v.hp ?? v.maxHp ?? 1, maxHp: v.maxHp ?? v.hp ?? 1, role: v.role || 'warrior', owner: v.owner || o?.uid, ult: false };
      P.units.set(nu.uid, { ...nu, x0: nu.x, seg: null, alive: true, deadAt: 0, atkAt: -9, atkDst: null, hitAt: -9, hitFrom: 0, en: 0, floats: [], st: {}, dodgeAt: -9, upAt: -9, upDur: 0, sk: sheetsOf(nu), art: artOf(nu), phase: (nu.uid.charCodeAt(1) || 0) * 0.37, bornAt: e.t });
      P.stats[nu.uid] = { dmg: 0, taken: 0, heal: 0 };
      const nn = P.units.get(nu.uid); addFx(P, view, 'fx.magic_boom', nn, { sc: 0.3, hy: 0.3 }); if (o) o.atkAt = e.t; snd('magic'); break;
    }
    case 'transform': { // 13-07：变身 { src, form: 'form_giant_frog', hp?, maxHp? }；form 空 = 变回来
      const u = U(e.src); if (!u) break; if (!u.sk0) u.sk0 = u.sk;
      const fa = formArt(e.form); u.sk = fa ? { kind: 'sm', atk: 'sm.' + fa, form: fa } : u.sk0; if (e.hp != null) u.hp = e.hp; if (e.maxHp != null) u.maxHp = e.maxHp;
      if (e.revive) { u.alive = true; addFloat(P, u, '复活！', '#ffe25a', 20); addFx(P, view, 'fx.heal', u, { sc: 0.4, hy: 0.45 }); }
      u.formAt = e.t; addFx(P, view, 'fx.magic_boom', u, { sc: 0.42, hy: 0.4 }); P.shakeAt = P.pt; P.shake = 4; snd(e.revive ? 'star' : 'ult'); break;
    }
    case 'pos': { // 12-07：拉人 / 闪现 / 冲锋 / 甩人 / 聚拢 / 冲进人堆。闪现瞬移 + 烟，别的 0.15 秒滑过去
      const u = U(e.dst); if (!u) break; const x0 = xAt(u, P.pt), l0 = laneAt(u, P.pt);
      if (e.why === 'blink') { addFx(P, view, 'fx.dust', u, { sc: 0.34, hy: 0.4 }); u.seg = null; u.x = e.x; u.lane = e.y ?? u.lane; addFx(P, view, 'fx.dust', u, { sc: 0.34, hy: 0.4 }); u.blinkAt = e.t; }
      else { u.seg = { t: e.t, x0, x1: e.x, l0, l1: e.y ?? l0, d: 0.15 }; u.x = e.x; u.lane = e.y ?? l0; if (e.why === 'charge' || e.why === 'dive') addFx(P, view, 'fx.dust', u, { sc: 0.28, hy: 0.05 }); }
      snd('dash'); break; // 16-02
    }
    case 'death': case 'die': { const u = U(e.uid ?? e.dst); if (u) { u.alive = false; u.deadAt = e.t; addFx(P, view, 'fx.dust', u, { sc: 0.3, hy: 0.1 }); snd('death', u.summon ? { vol: 0.5 } : undefined); } break; } // 16-02：召唤物减半
    case 'end': P.done = true; P.doneAt = e.t; break;
    default:
  }
}
const nowMs = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** 往前走 dt 毫秒（已经乘过倍速）。大招冻结期间不走。 */
export function stepRt(P, view, dtMs) {
  if (P.ult) { P.ult.el += dtMs; if (P.ult.el >= ULT_FREEZE + 200) P.ult = null; }
  if (P.freeze > 0) { P.freeze -= dtMs; if (P.freeze > 0) return; dtMs = -P.freeze; P.freeze = 0; }
  P.pt = Math.min(P.endT + 2, P.pt + dtMs / 1000);
  while (P.i < P.events.length && P.events[P.i].t <= P.pt) {
    apply(P, view, P.events[P.i++]);
    if (P.freeze > 0) { P.pt = P.events[P.i - 1].t; return; } // 大招：别人停在放大招那一刻
  }
}
/** 跳过：剩下的事件一次落完（不出声） */
export function skipRt(P, view) { while (P.i < P.events.length) apply(P, view, P.events[P.i++], true); P.pt = P.endT + 1; P.freeze = 0; P.ult = null; P.fx = []; P.proj = []; for (const u of P.units.values()) u.floats = []; }

// ——— 画 ———
// 13-07：状态图标（代码画，12 像素小圆）
export const ST_ICON_ORDER = ['stun', 'freeze', 'silence', 'fear', 'grievous', 'doom', 'dot', 'immune', 'taunt', 'share', 'stealth'];
export function drawStIcon(ctx, k, x, y, n) {
  const r = 6; ctx.save(); ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
  const C = { dot: '#3a8a2a', share: '#2a6a9a', stun: '#c8a020', freeze: '#3a90d0', silence: '#7a4ab0', fear: '#3a8a5a', grievous: '#b02a2a', doom: '#5a2a7a', immune: '#c89a20', taunt: '#c0502a', stealth: '#5a6a80' };
  fs(ctx, C[k] || '#555', '#fff', 1.2); ctx.strokeStyle = '#fff'; ctx.fillStyle = '#fff'; ctx.lineWidth = 1.4; ctx.lineCap = 'round';
  ctx.beginPath();
  if (k === 'stun') { for (let i = 0; i < 5; i++) { const a = -Math.PI / 2 + i * Math.PI * 0.8; ctx[i ? 'lineTo' : 'moveTo'](x + Math.cos(a) * 3.6, y + Math.sin(a) * 3.6); } ctx.closePath(); ctx.fill(); }
  else if (k === 'freeze') { for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ctx.moveTo(x - Math.cos(a) * 4, y - Math.sin(a) * 4); ctx.lineTo(x + Math.cos(a) * 4, y + Math.sin(a) * 4); } ctx.stroke(); }
  else if (k === 'silence') { ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y + 3); ctx.moveTo(x + 3, y - 3); ctx.lineTo(x - 3, y + 3); ctx.stroke(); }
  else if (k === 'grievous') { ctx.moveTo(x, y + 3.5); ctx.bezierCurveTo(x - 6, y - 1, x - 2, y - 5, x, y - 2); ctx.bezierCurveTo(x + 2, y - 5, x + 6, y - 1, x, y + 3.5); ctx.fill(); ctx.strokeStyle = C.grievous; ctx.beginPath(); ctx.moveTo(x - 0.5, y - 2); ctx.lineTo(x + 1, y); ctx.lineTo(x - 1, y + 2); ctx.stroke(); }
  else if (k === 'doom') { ctx.arc(x, y - 0.8, 3.2, 0, Math.PI * 2); ctx.fill(); ctx.fillRect(x - 2, y + 1.5, 4, 2.2); ctx.fillStyle = C.doom; ctx.fillRect(x - 2, y - 1.5, 1.4, 1.4); ctx.fillRect(x + 0.6, y - 1.5, 1.4, 1.4); }
  else if (k === 'immune') { ctx.moveTo(x, y - 4); ctx.lineTo(x + 3.5, y - 2.5); ctx.lineTo(x + 3, y + 1.5); ctx.lineTo(x, y + 4); ctx.lineTo(x - 3, y + 1.5); ctx.lineTo(x - 3.5, y - 2.5); ctx.closePath(); ctx.fill(); }
  else if (k === 'dot') { ctx.arc(x, y + 1, 2.6, 0, Math.PI * 2); ctx.fill(); ctx.moveTo(x, y - 4); ctx.lineTo(x + 2.3, y); ctx.lineTo(x - 2.3, y); ctx.fill(); }
  else if (k === 'share') { ctx.arc(x - 1.8, y, 2.4, 0, Math.PI * 2); ctx.moveTo(x + 4.2, y); ctx.arc(x + 1.8, y, 2.4, 0, Math.PI * 2); ctx.stroke(); }
  else if (k === 'fear') { ctx.moveTo(x, y - 4); ctx.quadraticCurveTo(x + 3.5, y + 1, x, y + 3.5); ctx.quadraticCurveTo(x - 3.5, y + 1, x, y - 4); ctx.fill(); }
  else if (k === 'taunt') { ctx.moveTo(x - 3, y - 3); ctx.lineTo(x + 3, y); ctx.lineTo(x - 3, y + 3); ctx.stroke(); }
  else { ctx.arc(x, y, 3, 0, Math.PI * 2); ctx.stroke(); }
  ctx.restore();
  if (k === 'doom' && n > 1) text(ctx, String(n), x + 5, y + 5, { size: 9, lw: 2 });
}
function drawStunStars(ctx, x, y, pt, s = 1) { // 眩晕：头上 3 颗星星转圈
  for (let i = 0; i < 3; i++) {
    const a = pt * 5 + i * Math.PI * 2 / 3, sx = x + Math.cos(a) * 13 * s, sy = y + Math.sin(a) * 4 * s, r = (3.4 + Math.sin(a) * 0.8) * s;
    ctx.save(); ctx.globalAlpha = Math.sin(a) > 0 ? 1 : 0.7; ctx.beginPath();
    for (let j = 0; j < 10; j++) { const b = -Math.PI / 2 + j * Math.PI / 5, rr0 = j % 2 ? r * 0.45 : r; ctx[j ? 'lineTo' : 'moveTo'](sx + Math.cos(b) * rr0, sy + Math.sin(b) * rr0); }
    ctx.closePath(); fs(ctx, '#ffe25a', '#a06a10', 1); ctx.restore();
  }
}
function drawOverlay(ctx, u, x, y, h, kind, pt) { // 冰冻：一块冰包着；免控：金色圈
  ctx.save();
  if (kind === 'ice') {
    const w = h * 0.62, hh = h * 1.0; ctx.globalAlpha = 0.5; rr(ctx, x - w / 2, y - hh, w, hh, 8); const g = ctx.createLinearGradient(x - w / 2, y - hh, x + w / 2, y); g.addColorStop(0, '#dff6ff'); g.addColorStop(1, '#6ac0f0'); ctx.fillStyle = g; ctx.fill();
    ctx.globalAlpha = 0.9; ctx.strokeStyle = '#e8fbff'; ctx.lineWidth = 2; ctx.stroke(); ctx.beginPath(); ctx.moveTo(x - w * 0.3, y - hh * 0.85); ctx.lineTo(x - w * 0.1, y - hh * 0.6); ctx.stroke();
  } else {
    ctx.globalAlpha = 0.55 + 0.2 * Math.sin(pt * 6); ctx.strokeStyle = '#ffd86a'; ctx.lineWidth = 2.5; ell(ctx, x, y - h * 0.45, h * 0.42, h * 0.58); ctx.stroke();
  }
  ctx.restore();
}
function drawUnit(ctx, P, view, u) {
  const pt = P.pt, [x, y0] = unitXY(P, view, u), h = sizeOf(u), sk = u.sk;
  let y = y0, alpha = 1;
  if (!u.alive) { const d = Math.min(1, (pt - u.deadAt) / 0.5); if (d >= 1) return; alpha = 1 - d; y += d * 8; }
  if (u.bornAt != null && pt - u.bornAt < 0.3) alpha *= Math.max(0, (pt - u.bornAt) / 0.3);
  if (has(u, 'stealth', pt)) alpha *= u.side === 'a' ? 0.45 : 0.3;
  const upK = (pt - u.upAt) / (u.upDur || 1), lift = upK >= 0 && upK < 1 ? Math.sin(upK * Math.PI) * 46 : 0; // 击飞
  const dgK = pt - u.dodgeAt, dodgeX = dgK >= 0 && dgK < 0.3 ? Math.sin(dgK / 0.3 * Math.PI) * 10 * (u.side === 'a' ? -1 : 1) : 0; // 闪避往后一晃
  const frozen = has(u, 'freeze', pt), stunned = has(u, 'stun', pt), still = frozen || stunned || lift > 0;
  const faceL = u.side === 'e'; // 敌方朝左
  const hitK = pt - u.hitAt, shakeX = hitK < 0.22 ? Math.sin(hitK * 90) * 3 * (1 - hitK / 0.22) - u.hitFrom * 4 * Math.max(0, 1 - hitK / 0.22) : 0;
  const atkK = pt - u.atkAt, mv = moving(u, pt);
  if (HIVE[u.key] && u.alive) drawFrame(ctx, 'sm.summon_beehive', 0, x + (u.side === 'a' ? -20 : 20), y0 + 4, bodyScale('sm.summon_beehive', 30), { flip: u.side === 'e', alpha: 0.95 }); // 蜂巢在她脚边
  // 影子
  ctx.save(); ctx.globalAlpha = 0.35 * alpha * (1 - lift / 70); ell(ctx, x, y, h * 0.32 * (1 - lift / 120), h * 0.09); fs(ctx, 'rgba(30,20,10,.7)'); ctx.restore();
  let drawn = false;
  const dx = x + shakeX + dodgeX; y -= lift;
  const tt = frozen ? (u.frozeT ??= pt) : (u.frozeT = null, pt); // 冰冻：停在那一帧
  if (sk.kind === 'hero') {
    const sc = bodyScale(sk.walk, h);
    if (atkK >= 0 && atkK < 0.48 && frameMeta(sk.atk)) drawn = drawFrame(ctx, sk.atk, Math.floor(atkK / 0.12), dx + (faceL ? -1 : 1) * Math.sin(Math.min(1, atkK / 0.36) * Math.PI) * 6, y, bodyScale(sk.atk, h), { flip: faceL, alpha });
    if (!drawn) drawn = drawFrame(ctx, sk.walk, mv && !still ? Math.floor((pt + u.phase) / 0.25) : 0, dx, y, sc, { flip: faceL, alpha, sy: mv || still ? 1 : 1 + 0.014 * Math.sin((tt + u.phase) * Math.PI * 2 / 2.4), rot: lift ? (u.side === 'a' ? -1 : 1) * Math.sin(upK * Math.PI) * 0.35 : 0 });
  } else if (sk.kind === 'sm') { // 召唤物 / 变身：帧朝右，走路用第 0 帧一颠一颠滑；蜜蜂一直上下飞
    const sc = bodyScale(sk.atk, h), fly = /bee$/.test(sk.atk) ? Math.sin((pt + u.phase) * 6) * 4 + 14 : 0;
    if (atkK >= 0 && atkK < 0.48 && !still) drawn = drawFrame(ctx, sk.atk, Math.floor(atkK / 0.12), dx + (faceL ? -1 : 1) * Math.sin(Math.min(1, atkK / 0.36) * Math.PI) * 5, y - fly, sc, { flip: faceL, alpha });
    else drawn = drawFrame(ctx, sk.atk, 0, dx, y - fly - (mv && !still ? Math.abs(Math.sin((pt + u.phase) * 9)) * 4 : 0), sc, { flip: faceL, alpha, sy: 1 + 0.02 * Math.sin((tt + u.phase) * 3) });
  } else if (sk.kind === 'mon') {
    const sc = bodyScale(sk.atk, h), flip = !faceL; // 怪本来朝左
    if (atkK >= 0 && atkK < 0.48) drawn = drawFrame(ctx, sk.atk, Math.floor(atkK / 0.12), dx + (faceL ? -1 : 1) * Math.sin(Math.min(1, atkK / 0.36) * Math.PI) * 6, y, sc, { flip, alpha });
    else drawn = drawFrame(ctx, sk.atk, 0, dx, y - (mv && !still ? Math.abs(Math.sin((pt + u.phase) * 9)) * 5 : 0), sc, { flip, alpha, rot: lift ? (faceL ? 1 : -1) * Math.sin(upK * Math.PI) * 0.35 : mv || still ? 0 : Math.sin((tt + u.phase) * 2.6) * 0.035 });
  } else {
    const sc = bodyScale(sk.bo, h), flip = !faceL;
    const f = atkK >= 0 && atkK < 0.6 && !still ? 2 + Math.floor(atkK / 0.15) : Math.floor((tt + u.phase) / 0.5) % 2;
    drawn = drawFrame(ctx, sk.bo, f, dx, y, sc, { flip, alpha });
  }
  if (!drawn) drawArt(ctx, atkK >= 0 && atkK < 0.4 ? `${u.art}.atk` : u.art, dx, y, h * (sk.kind === 'boss' ? 1 : 0.95), { flip: sk.kind === 'hero' ? faceL : false });
  // 挨打闪白：同一张图叠亮一下
  if (hitK >= 0 && hitK < 0.1 && u.alive) { ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; if (sk.kind === 'hero') drawFrame(ctx, sk.walk, 0, dx, y, bodyScale(sk.walk, h), { flip: faceL }) || drawArt(ctx, u.art, dx, y, h); else drawFrame(ctx, sk.atk || sk.bo, 0, dx, y, bodyScale(sk.atk || sk.bo, h), { flip: !faceL }) || drawArt(ctx, u.art, dx, y, h); ctx.restore(); }
  if (u.alive && (frozen || has(u, 'immune', pt))) drawOverlay(ctx, u, dx, y, h, frozen ? 'ice' : 'immune', pt);
  if (!u.alive) return;
  const wb = String(u.key).startsWith('wboss.');
  if (stunned) drawStunStars(ctx, dx, y - h * (sk.kind === 'boss' ? 0.98 : 1.0), pt, wb ? 1.8 : 1);
  if (wb) return;
  // 头上血条（我方绿、敌方红）+ 下面一条细的能量条（13-07：每个人都有）
  const bw = sk.kind === 'boss' ? 62 : sk.kind === 'sm' ? 30 : 36, by = y - h * (sk.kind === 'boss' ? 1.02 : 1.05) - 6, en = u.ult !== false;
  ctx.save(); rr(ctx, x - bw / 2 - 1, by - 1, bw + 2, en ? 10 : 7, 3); fs(ctx, 'rgba(20,10,30,.78)');
  rr(ctx, x - bw / 2, by, Math.max(0, bw * u.hp / u.maxHp), 5, 2.5); fs(ctx, u.side === 'a' ? '#5ad84a' : '#ff5a4a');
  if (en) { rr(ctx, x - bw / 2, by + 6, Math.max(0, bw * Math.min(1, u.en / 100)), 2.5, 1.2); fs(ctx, u.en >= 100 ? '#ffe25a' : '#6ad0ff'); }
  ctx.restore();
  // 种子 / 叠层：血条左边一个小圆数字
  if (u.badge) { ctx.save(); ctx.beginPath(); ctx.arc(x - bw / 2 - 9, by + 3, 7, 0, Math.PI * 2); fs(ctx, u.badge.c, '#fff', 1.2); ctx.restore(); text(ctx, String(u.badge.n), x - bw / 2 - 9, by + 3.5, { size: 10, lw: 2 }); }
  // 状态小图标：血条右边一排
  const icons = ST_ICON_ORDER.filter((k) => has(u, k, pt));
  icons.slice(0, 4).forEach((k, i) => drawStIcon(ctx, k, x + bw / 2 + 8 + i * 13, by + 3, u.doom));
  if (u.skill && pt - u.skill.at < 0.9) pill(ctx, { x: x - 44, y: by - 28, w: 88, h: 22, text: u.skill.name, color: '#ffe25a' });
}

/** 战场：背景 + 人 + 特效 + 飘字 */
export function drawRtField(ctx, P, view) {
  const bgName = P.info.bg || 'battle_1';
  if (!drawBg(ctx, bgName, view)) { ctx.save(); const g = ctx.createLinearGradient(0, 0, 0, view.h); g.addColorStop(0, '#7fb6e8'); g.addColorStop(0.35, '#9fd07a'); g.addColorStop(1, '#6a8a4a'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h); ctx.restore(); }
  const sh = P.pt - P.shakeAt < 0.18 ? (1 - (P.pt - P.shakeAt) / 0.18) * P.shake : 0;
  ctx.save(); if (sh) ctx.translate((Math.random() - 0.5) * sh * 2, (Math.random() - 0.5) * sh * 2);
  const list = [...P.units.values()].sort((a, b) => a.lane - b.lane || (a.side === 'a' ? -1 : 1));
  // 唤魂阵（12-07 status field）：地上放 summon_straw_circle 那套帧，到时间淡掉
  const F = field(view);
  for (const f of P.fields || []) {
    if (P.pt < f.at || P.pt > f.until + 0.4) continue;
    const a = Math.min(1, (P.pt - f.at) / 0.3, (f.until + 0.4 - P.pt) / 0.4), fx = posX(view, f.x), fy = F.lane(f.lane);
    ctx.save(); ctx.globalAlpha = a * 0.5; ell(ctx, fx, fy, 58, 17); fs(ctx, 'rgba(255,220,110,.35)', '#ffe25a', 2); ctx.restore();
    if (!drawFrame(ctx, 'sm.summon_straw_circle', Math.floor((P.pt - f.at) / 0.2) % 4, fx, fy, bodyScale('sm.summon_straw_circle', 58), { flip: f.side === 'e', alpha: a })) drawArt(ctx, 'fx.pin', fx, fy, 30);
  }
  for (const u of list) drawUnit(ctx, P, view, u);
  // 飞行物
  for (const p of P.proj) {
    const k = (P.pt - p.at) / p.d; if (k < 0 || k > 1) continue;
    const s = P.units.get(p.src), d = P.units.get(p.dst); if (!s || !d) continue;
    const [x0, y0] = unitXY(P, view, s), [x1, y1] = unitXY(P, view, d), hs = sizeOf(s) * 0.55, hd = sizeOf(d) * 0.5;
    const x = x0 + (x1 - x0) * k, y = y0 - hs + (y1 - hd - (y0 - hs)) * k - Math.sin(k * Math.PI) * (p.key === 'pj.rock' ? 26 : 8);
    const ang = Math.atan2((y1 - hd) - (y0 - hs), x1 - x0);
    if (!drawFrame(ctx, p.key, 0, x, y, 0.42, { rot: p.key === 'pj.orb' || p.key === 'pj.fire' ? 0 : ang })) { ctx.save(); ctx.beginPath(); ctx.arc(x, y, 4, 0, Math.PI * 2); fs(ctx, '#ffe9a0'); ctx.restore(); }
  }
  P.proj = P.proj.filter((p) => P.pt - p.at < p.d + 0.05);
  // 特效（每帧 0.07 秒，4 帧播完消失）
  for (const f of P.fx) { const m = frameMeta(f.key), ft = (m && m.ft) || 0.07, n = (m && m.n) || 4, i = Math.floor((P.pt - f.at) / ft); if (i < 0 || i >= n) continue; drawFrame(ctx, f.key, i, f.x, f.y, f.sc, { flip: f.flip }); }
  P.fx = P.fx.filter((f) => { const m = frameMeta(f.key); return P.pt - f.at < ((m && m.ft) || 0.07) * ((m && m.n) || 4) + 0.02; });
  // 飘字（往上叠，不重合）
  for (const u of P.units.values()) {
    for (const f of u.floats) {
      const d = (P.pt - f.at) / 0.9; if (d < 0 || d >= 1) continue;
      const [x, y] = unitXY(P, view, u), pop = d < 0.12 ? 1 + (0.12 - d) * 4 : 1;
      ctx.save(); ctx.globalAlpha = d > 0.7 ? (1 - d) / 0.3 : 1; text(ctx, f.s, x, y - sizeOf(u) - 10 - f.dy - d * 26, { size: f.size * pop, color: f.color, lw: 4 }); ctx.restore();
    }
    u.floats = u.floats.filter((f) => P.pt - f.at < 0.9);
  }
  ctx.restore();
  // 大招全屏：变暗 + 立绘 + 技能名
  if (P.ult) {
    const k = P.ult.el / (ULT_FREEZE + 200);
    {
      const u = P.ult.u, a = k < 0.15 ? k / 0.15 : k > 0.85 ? (1 - k) / 0.15 : 1;
      ctx.save(); ctx.globalAlpha = a * 0.72; ctx.fillStyle = '#120820'; ctx.fillRect(0, 0, view.w, view.h); ctx.restore();
      ctx.save(); ctx.globalAlpha = a; const slide = 1 - (1 - Math.min(1, k / 0.25)) ** 3;
      const fromL = u.side === 'a', bx = fromL ? -120 + slide * (view.w * 0.42 + 120) : view.w + 120 - slide * (view.w * 0.42 + 120);
      if (u.sk.form) drawHeroBig(ctx, u.sk.form, bx, view.h * 0.62, 240, { flip: !fromL }); else if (u.sk.kind === 'hero') drawHeroBig(ctx, String(u.key), bx, view.h * 0.62, 240, { flip: !fromL }); else drawArt(ctx, `${u.art}.big`, bx, view.h * 0.62, 240);
      text(ctx, P.ult.name, view.w / 2, view.h * 0.3, { size: 32 + 6 * Math.min(1, k / 0.15), color: '#ffe25a', lw: 7, maxW: view.w - 40 });
      ctx.restore();
    }
  }
}

/** 顶部 HUD：双方头像 + 总血条（VS）+ 倒计时 + 守护兽 / BOSS 小框。y0 让开微信胶囊 */
export function drawRtHud(ctx, P, view, opt = {}) {
  const y0 = view.safe.top + 44, A = [...P.units.values()].filter((u) => u.side === 'a'), E = [...P.units.values()].filter((u) => u.side === 'e');
  const av = 30, gap = 3;
  const face = (u, x, y) => {
    ctx.save(); rr(ctx, x, y, av, av, 6); fs(ctx, u.side === 'a' ? '#2c5a2a' : '#5a2a2a', QUALITY[u.q]?.col || (u.side === 'a' ? '#9cf06a' : '#ff8a7a'), 2); ctx.clip();
    if (!u.alive) ctx.globalAlpha = 0.35; drawArt(ctx, u.art, x + av / 2, y + av + 6, av * 1.25); ctx.restore();
    if (!u.alive) { ctx.save(); ctx.globalAlpha = 0.55; rr(ctx, x, y, av, av, 6); fs(ctx, '#000'); ctx.restore(); }
  };
  A.slice(0, 5).forEach((u, i) => face(u, 8 + i * (av + gap), y0));
  E.slice(0, 5).forEach((u, i) => face(u, view.w - 8 - av - i * (av + gap), y0));
  // 倒计时
  const left = Math.max(0, Math.ceil(P.dur - P.pt)), mm = String(Math.floor(left / 60)).padStart(2, '0'), ss = String(left % 60).padStart(2, '0');
  text(ctx, `${mm}:${ss}`, view.w / 2, y0 + av / 2, { size: 18, color: left <= 10 ? '#ff8a7a' : '#fff', lw: 4 });
  // 总血条：左绿右红，中间 VS
  const sum = (L, k) => L.reduce((n, u) => n + Math.max(0, k === 'hp' ? u.hp : u.maxHp), 0);
  const by = y0 + av + 8, bh = 12, half = (view.w - 24) / 2 - 16, cx = view.w / 2;
  const fa = Math.min(1, sum(A, 'hp') / Math.max(1, sum(A, 'max'))), fe = Math.min(1, sum(E, 'hp') / Math.max(1, sum(E, 'max')));
  ctx.save();
  rr(ctx, 12, by, half, bh, 6); fs(ctx, 'rgba(20,10,30,.7)'); if (fa > 0) { rr(ctx, 12 + half * (1 - fa), by, half * fa, bh, 6); fs(ctx, '#5ad84a'); }
  rr(ctx, cx + 16, by, half, bh, 6); fs(ctx, 'rgba(20,10,30,.7)'); if (fe > 0) { rr(ctx, cx + 16, by, half * fe, bh, 6); fs(ctx, '#ff5a4a'); }
  ctx.restore();
  text(ctx, 'VS', cx, by + bh / 2, { size: 16, color: '#ffe25a', lw: 4 });
  // 守护兽（左）/ BOSS（右）小框（红框）
  const box = (x, art, label) => { ctx.save(); rr(ctx, x, by + bh + 8, 44, 44, 8); fs(ctx, 'rgba(40,20,40,.75)', '#ff4a3a', 2.5); ctx.restore(); ctx.save(); rr(ctx, x + 2, by + bh + 10, 40, 40, 6); ctx.clip(); drawArt(ctx, art, x + 22, by + bh + 50, 46); ctx.restore(); if (label) text(ctx, label, x + 22, by + bh + 60, { size: 11, lw: 3 }); };
  if (opt.guard) box(12, opt.guard.art, null);
  const boss = E.find((u) => u.boss || u.sk.kind === 'boss');
  if (boss) box(view.w - 56, boss.art, 'BOSS');
  if (P.info.title) text(ctx, P.info.title, cx, by + bh + 22, { size: 15, color: '#ffe25a', lw: 4, maxW: view.w - 140 });
}

/** 底下：我方有大招的英雄一排圆按钮（能量环），满了发光 */
export function drawRtUlts(ctx, P, view, ui) {
  const ults = [...P.units.values()].filter((u) => u.side === 'a' && u.ult), r = 27, gap = 12, total = ults.length * (r * 2 + gap) - gap, y = view.h - view.safe.bottom - 52;
  ults.forEach((u, i) => {
    const x = 24 + r + i * (r * 2 + gap), ready = u.alive && u.en >= 100;
    ctx.save(); if (ready) { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 14 + 8 * Math.sin(nowMs() / 160); }
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); fs(ctx, u.alive ? '#3a2a6a' : '#4a4a55', ready ? '#ffe25a' : QUALITY[u.q]?.col || '#fff', 3); ctx.restore();
    ctx.save(); ctx.beginPath(); ctx.arc(x, y, r - 3, 0, Math.PI * 2); ctx.clip(); if (!u.alive) ctx.globalAlpha = 0.4; drawArt(ctx, u.art, x, y + 24, 50); ctx.restore();
    ctx.save(); ctx.lineWidth = 5; ctx.lineCap = 'round'; ctx.strokeStyle = 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(x, y, r + 5, 0, Math.PI * 2); ctx.stroke();
    ctx.strokeStyle = ready ? '#ffe25a' : '#6ad0ff'; ctx.beginPath(); ctx.arc(x, y, r + 5, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, u.en / 100)); ctx.stroke(); ctx.restore();
    if (ui) ui.hit((ready ? 'ultReady_' : 'ult_') + u.uid, { x: x - r - 4, y: y - r - 4, w: r * 2 + 8, h: r * 2 + 8 }, () => {}); // 13-15：满了的单独 id，引导等它满了再框
  });
  return total;
}

/** 战报数据：每个人打了多少、挨了多少、治疗多少 */
export function rtStats(P) { return [...P.units.values()].map((u) => ({ uid: u.uid, side: u.side, art: u.art, name: u.name || u.key, q: u.q, ...P.stats[u.uid] })); }
