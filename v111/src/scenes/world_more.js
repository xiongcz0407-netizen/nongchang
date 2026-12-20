// 13-12 世界和活动画面（开发2，设计12 第八节 / 12-12 结果文档第六节）：世界地图上的资源地层、资源地弹窗（派队 / 收）、
// 荒地野怪页、开服活动页（6 个榜 + 翻车货车 + 首周目标 + 超凡自选）、赛季转盘页、赛季结束弹窗。画在世界场景上面（world.js 调）。
// 逻辑只调开发1 的 core/wfield.js、core/festival.js、core/season.js。打一场的进战斗播放（battle 的 pre），打完回世界。
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import { bus } from '../core/events.js';
import * as WF from '../core/wfield.js';
import * as FE from '../core/festival.js';
import * as SE from '../core/season.js';
import * as W from '../core/wild.js';
import { worldNow, postAction, refreshWorld } from '../save/world.js';
import { text, toast, C, card, bar, fmtNum, fmtTime, flyText, dim, pill } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, artInfo, QUALITY, REALM } from '../art/index.js';
import { rr, fs, circle } from '../art/draw.js';
import { faceOf } from '../ui/face.js';

const S = () => game.state;
const H = 3600e3;
const ctxW = () => { const s = S(); return { s, w: worldNow.world || s.world, st: worldNow.st, real: worldNow.real || [], me: s.uk || s.name, t: now() }; };
let sub = null, landSel = null, pick = [], festSel = null, xPick = null, spin = null, gotPop = null, seasonPop = null;
export const moreOpen = () => !!(sub || landSel || seasonPop);
export function openMore(k) { sub = k; festSel = null; xPick = null; gotPop = null; requestDraw(); }
export function selLand(id) { landSel = id; pick = []; requestDraw(); }
const closeAll = () => { sub = null; landSel = null; festSel = null; xPick = null; gotPop = null; requestDraw(); };
let offSeason = null; // 赛季结束弹窗：在哪个场景结束的都记下来，进世界时弹
export function listenSeason() { if (offSeason) try { offSeason(); } catch (e) { /* 总线清过了 */ } offSeason = bus.on('seasonEnd', (r) => { seasonPop = r; requestDraw(); }); }
listenSeason();
export const _more = { get sub() { return sub; }, get landSel() { return landSel; }, setPick: (a) => { pick = a; }, setFest: (id) => { festSel = id; }, setXPick: (k) => { xPick = k; }, setSeasonPop: (r) => { seasonPop = r; }, setGot: (g) => { gotPop = g; } };

// ——— 小工具 ———
const KIND_ART = { wheat: 'land.wheat', wood: 'land.wood', mine: 'land.mine', pond: 'land.pond' };
const RES_ART = { gold: 'icon.coin', wood: 'item.wood', iron: 'item.iron', fish: 'item.fish' };
const ERR = { locked: '16 级开', team: '先选英雄', busy: '有人在占地或远征', mine: '已经是我们的', count: '今天打完了', closed: '活动没开', none: '没有', coin: '赛季币不够', shard: '超凡碎片不够', pts: '分不够', got: '领过了', bad: '不行' };
const err = (r) => toast(ERR[r && r.reason] || '现在不行', { color: 'red' });
function giveArt(k) {
  if (k === 'gold') return 'icon.coin'; if (k === 'diamond') return 'icon.diamond';
  if (k === 'pickX' || k === 'pickS') return 'icon.hero';
  return artInfo(`item.${k}`) ? `item.${k}` : 'icon.hero';
}
/** 奖励格子一排（右对齐 / 居中），返回宽 */
function cells(ctx, r, x, y, sz = 40, o = {}) {
  const list = Object.entries(r || {}).filter(([, v]) => v);
  const step = sz + 6, w = list.length * step - 6, x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  list.forEach(([k, v], i) => {
    const cx = x0 + i * step; ctx.save(); rr(ctx, cx, y, sz, sz, 8); fs(ctx, k === 'pickX' ? '#ffd6d6' : '#fff6e0', k === 'pickX' ? '#e8413b' : '#e0b860', 1.5); ctx.restore();
    drawArt(ctx, giveArt(k), cx + sz / 2, y + sz / 2 - 2, sz * 0.72);
    text(ctx, k === 'pickX' ? '超凡' : k === 'pickS' ? '传说+' : fmtNum(v), cx + sz - 3, y + sz - 7, { size: Math.max(9, sz * 0.26), align: 'right', lw: 3 });
  });
  return w;
}
function heroFace(ctx, id, x, y, sz, o = {}) {
  const d = cfg.hero[id]; if (!d) return; const Q = QUALITY[d.q] || QUALITY.R;
  ctx.save(); rr(ctx, x, y, sz, sz, 8); const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g, o.sel ? '#ffe25a' : Q.dark, o.sel ? 3 : 1.5); ctx.clip();
  if (o.gray) ctx.globalAlpha = 0.35; drawArt(ctx, d.art, x + sz / 2, y + sz - 3, sz * 0.85); ctx.restore();
}
const hash8 = (u) => [...String(u || '')].reduce((a, ch) => a + ch.charCodeAt(0), 0) % 8;
const heroPow = (s, id) => Math.round(W.teamPower(s, [{ hero: id }]));
/** 打一场去战斗播放（打完回世界，带 back 参数） */
function playFight(r, pre) {
  if (hasScene('battle') && r.result && r.result.events) { goScene('battle', { pre: { r: { result: r.result, first: pre.first || {}, pre }, ...pre, back: { scene: 'world', p: pre.backP || {} } } }); return; }
  toast(pre.extra || (r.win ? '赢了' : '输了'), { color: r.win === false ? 'red' : undefined });
}

// ——— 资源地层（地图上） ———
/** 每个势力一块：左上 / 右上 / 左下 / 右下（按老家在哪），里面 3 × 4 个资源地牌 */
export function landQuad(home) { const left = home[0] < 195, top = home[1] < 340; return { x: left ? 8 : 199, y: top ? 8 : 346, w: 183, h: 326 }; }
export function drawLandLayer(ctx, v, r, ui, ta, homes) {
  const { s, w, st, real, me, t } = ctxW(); if (!w) return;
  const fv = WF.fieldView(s, w, st, real, me, t); if (!fv.open) return;
  const P = (x, y) => [r.x + x * r.k, r.y + y * r.k], K = r.k;
  ctx.save(); ctx.fillStyle = 'rgba(14,10,40,.32)'; ctx.fillRect(r.x, r.y, r.w, r.h); ctx.restore();
  const myRealm = s.world?.alliance;
  for (const [realm, home] of Object.entries(homes)) {
    const q = landQuad(home), [qx, qy] = P(q.x, q.y), R0 = REALM[realm] || { col: '#ccc', dark: '#555' };
    ctx.save(); rr(ctx, qx, qy, q.w * K, q.h * K, 14); ctx.globalAlpha = 0.78; fs(ctx, '#fbf4e2', R0.dark, 2.5); ctx.restore();
    // 头：旗 + 势力名
    drawArt(ctx, `map.flag.${realm}`, qx + 18 * K, qy + 28 * K, 24 * K);
    text(ctx, (R0.name || realm) + (realm === myRealm ? '（我们）' : ''), qx + 34 * K, qy + 18 * K, { size: 14, align: 'left', color: R0.dark, stroke: null });
    const mine = fv.lands.filter((L) => L.realm === realm && L.owner && L.owner.me).length;
    if (mine) text(ctx, `我占 ${mine}`, qx + (q.w - 8) * K, qy + 18 * K, { size: 12, align: 'right', color: '#2f9a22', stroke: null });
    fv.lands.filter((L) => L.realm === realm).forEach((L, i) => {
      const col = i % 3, row = Math.floor(i / 3), bs = 46 * K, bx = qx + (14 + col * 58) * K, by = qy + (40 + row * 70) * K;
      const o = L.owner, oc = o ? (REALM[o.alliance] || R0) : null, on = landSel === L.id;
      if (o && o.me) { ctx.save(); ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 10 + 4 * Math.sin(ta / 300); rr(ctx, bx, by, bs, bs, 10); fs(ctx, '#ffe25a'); ctx.restore(); }
      ctx.save(); rr(ctx, bx, by, bs, bs, 10); const g = ctx.createLinearGradient(0, by, 0, by + bs); g.addColorStop(0, o ? '#fffaf0' : '#f2eee4'); g.addColorStop(1, o ? oc.col || '#ccc' : '#c8c2b0'); fs(ctx, g, o && o.me ? '#ffb020' : on ? '#ffe25a' : '#6a5a40', o && o.me ? 3 : on ? 3 : 1.5); ctx.restore();
      drawArt(ctx, KIND_ART[L.kind], bx + bs / 2, by + bs / 2 - 2, bs * 0.74);
      ctx.save(); rr(ctx, bx + bs - 22 * K, by - 6 * K, 26 * K, 16 * K, 8 * K); fs(ctx, '#3a2a6a', '#fff', 1.2); ctx.restore();
      text(ctx, `${L.lv}级`, bx + bs - 9 * K, by + 2 * K, { size: 10, stroke: null });
      text(ctx, o ? (o.me ? '我' : o.name || '') : '中立', bx + bs / 2, by + bs + 9 * K, { size: 10, color: o ? (o.me ? '#e8701a' : oc.dark || C.ink) : C.inkSoft, stroke: '#fff', lw: 2, maxW: 56 * K });
      ui.hit('land_' + L.id, { x: bx - 4, y: by - 4, w: bs + 8, h: bs + 18 }, () => selLand(L.id));
    });
  }
}

// ——— 资源地弹窗 ———
function drawLandPop(ctx, v, ui) {
  const { s, w, st, real, me, t } = ctxW(), close = () => { landSel = null; requestDraw(); };
  const fv = WF.fieldView(s, w, st, real, me, t), L = fv.lands.find((x) => x.id === landSel); if (!L) { landSel = null; return; }
  dim(ctx, v, 0.45); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const mine = L.owner && L.owner.me, h = mine ? 330 : 470, x = 12, y = v.h - v.safe.bottom - 80 - h, pw = v.w - 24;
  const inner = ui.panel(ctx, { x, y, w: pw, h, title: L.name, onClose: close });
  // 左：大图标 + 等级；右：每小时多少、谁占的
  ctx.save(); rr(ctx, inner.x + 4, inner.y + 4, 84, 84, 14); fs(ctx, '#fff6e0', '#e0b860', 2); ctx.restore();
  drawArt(ctx, KIND_ART[L.kind], inner.x + 46, inner.y + 44, 66);
  text(ctx, `${L.lv} 级`, inner.x + 46, inner.y + 100, { size: 14, color: C.ink, stroke: null });
  const lx = inner.x + 104;
  drawArt(ctx, RES_ART[L.res], lx + 12, inner.y + 18, 26);
  text(ctx, `+${fmtNum(L.perH)} / 小时`, lx + 30, inner.y + 18, { size: 17, align: 'left', color: '#2f9a22', stroke: null });
  text(ctx, `最多 ${cfg.season.field.lands.maxH} 小时`, lx, inner.y + 44, { size: 13, align: 'left', color: C.inkSoft, stroke: null });
  const o = L.owner;
  if (o) { ctx.save(); circle(ctx, lx + 14, inner.y + 76, 14); fs(ctx, '#8a84a8', '#fff', 2); ctx.clip(); drawArt(ctx, o.ai ? `face.ai.${hash8(o.uid)}` : faceOf(o.uid), lx + 14, inner.y + 76, 28); ctx.restore(); }
  else drawArt(ctx, 'icon.mob', lx + 14, inner.y + 76, 28);
  text(ctx, o ? (o.me ? '我占着' : o.name || '') : '中立守军', lx + 34, inner.y + 76, { size: 15, align: 'left', color: o ? (REALM[o.alliance]?.dark || C.ink) : C.inkSoft, stroke: null, maxW: inner.w - 150 });
  if (o && L.since) text(ctx, fmtTime(Math.max(0, t - L.since)), inner.x + inner.w - 4, inner.y + 76, { size: 12, align: 'right', color: C.inkSoft, stroke: null });
  const cy = inner.y + 120;
  if (mine) {
    // 占着的那队 + 攒了多少 + 收
    const team = (s.wfield?.teams || {})[L.id] || [];
    card(ctx, { x: inner.x, y: cy, w: inner.w, h: 64 });
    team.forEach((id, i) => heroFace(ctx, id, inner.x + 8 + i * 50, cy + 8, 46));
    const since = (s.wfield?.since || {})[L.id] || t, got = Math.floor(L.perH * Math.min(cfg.season.field.lands.maxH, Math.max(0, (t - since) / H)));
    card(ctx, { x: inner.x, y: cy + 74, w: inner.w, h: 56 });
    drawArt(ctx, RES_ART[L.res], inner.x + 28, cy + 102, 34);
    text(ctx, fmtNum(got), inner.x + 52, cy + 92, { size: 20, align: 'left', color: C.ink, stroke: null });
    bar(ctx, { x: inner.x + 52, y: cy + 108, w: inner.w - 180, h: 10, v: Math.min(1, (t - since) / (cfg.season.field.lands.maxH * H)), color: '#3fbf2e' });
    ui.button(ctx, { id: 'landGet', x: inner.x + inner.w - 112, y: cy + 80, w: 104, h: 44, text: '收', color: got > 0 ? 'green' : 'gray', size: 19, onTap: () => {
      const c = ctxW(), r = WF.collectLands(c.s, c.w, c.st, c.me, c.t); if (!r.ok) return err(r);
      sfx('claim'); Object.entries(r.got).forEach(([k, n], j) => flyText(`+${fmtNum(n)}`, v.w / 2, v.h * 0.45 - j * 26, { icon: RES_ART[k], delay: j * 100, size: 20 }));
      r.lost.forEach((id) => toast(`${WF.landList(c.w).find((x) => x.id === id)?.name || ''} 被抢走了`, { color: 'red' })); game.changed('land');
    } });
    return;
  }
  // 不是我的：守军战力 + 选英雄（最多 5 个，在占地 / 远征的灰掉）+ 出战
  const def = WF.defenderOf(w, st, real, L.id, t), myP = pick.length ? Math.round(W.teamPower(s, pick.map((hero) => ({ hero })))) : 0;
  text(ctx, `守军战力 ${fmtNum(Math.round(def.power || 0))}`, inner.x, cy, { size: 15, align: 'left', color: C.red, stroke: null });
  text(ctx, `我方 ${fmtNum(myP)}`, inner.x + inner.w, cy, { size: 15, align: 'right', color: myP >= (def.power || 0) ? '#2f9a22' : C.inkSoft, stroke: null });
  const ids = Object.keys(s.heroes).sort((a, b) => heroPow(s, b) - heroPow(s, a)).slice(0, 15), fz = Math.min(56, (inner.w - 4 * 8) / 5);
  ids.forEach((id, i) => {
    const hx = inner.x + (i % 5) * (fz + 8), hy = cy + 20 + Math.floor(i / 5) * (fz + 22), busy = WF.onLand(s, id) || W.onExped(s, id), sel = pick.includes(id);
    heroFace(ctx, id, hx, hy, fz, { gray: busy, sel });
    if (sel) { ctx.save(); circle(ctx, hx + fz - 8, hy + 8, 9); fs(ctx, '#3fbf2e', '#fff', 2); ctx.restore(); text(ctx, String(pick.indexOf(id) + 1), hx + fz - 8, hy + 8, { size: 11, lw: 2 }); }
    text(ctx, busy ? (WF.onLand(s, id) ? '占地' : '远征') : fmtNum(heroPow(s, id)), hx + fz / 2, hy + fz + 9, { size: 10, color: busy ? C.inkSoft : C.ink, stroke: null });
    ui.hit('lpick_' + id, { x: hx, y: hy, w: fz, h: fz }, () => { if (busy) { toast(WF.onLand(s, id) ? '在占地' : '在远征', { color: 'red' }); return; } pick = sel ? pick.filter((x) => x !== id) : pick.length >= cfg.battle.teamSize ? pick : [...pick, id]; requestDraw(); });
  });
  const by = inner.y + inner.h - 50;
  ui.button(ctx, { id: 'landAuto', x: inner.x, y: by, w: 110, h: 46, text: '自动选', color: 'blue', size: 16, onTap: () => { pick = ids.filter((id) => !WF.onLand(s, id) && !W.onExped(s, id)).slice(0, cfg.battle.teamSize); requestDraw(); } });
  ui.button(ctx, { id: 'landGo', x: inner.x + inner.w - 150, y: by, w: 150, h: 48, text: o ? '抢' : '占领', color: pick.length ? 'red' : 'gray', size: 20, onTap: () => {
    const c = ctxW(), r = WF.landFight(c.s, c.w, c.st, c.real, c.me, L.id, pick, c.t); if (!r.ok) return err(r);
    if (r.act) postAction(c.s, r.act, c.t).then(() => refreshWorld()).then(requestDraw).catch(() => {});
    game.changed('land'); sfx(r.win ? 'victory' : 'defeat'); landSel = null; pick = [];
    playFight(r, { title: `${L.name} · ${r.defender?.name || ''}`, extra: r.win ? `占下了${L.name}` : '没打过', extraCol: r.win ? '#9cf06a' : '#ff9a9a', backP: { layer: 'land' } });
  } });
}

// ——— 野怪 ———
function drawMobs(ctx, v, ui) {
  const { s, w, t } = ctxW(), x = 8, y = v.safe.top + 60, pw = v.w - 16, h = v.h - y - v.safe.bottom - 80;
  const inner = ui.panel(ctx, { x, y, w: pw, h, title: '荒地野怪', onClose: closeAll });
  const left = WF.mobLeft(s, t), list = WF.mobList(s, w, t);
  pill(ctx, { x: inner.x, y: inner.y, h: 28, icon: 'icon.mob', text: `剿匪 ${left}/${cfg.season.field.mobs.perDay}` });
  pill(ctx, { x: inner.x + inner.w - 130, y: inner.y, h: 28, icon: 'icon.formation', text: fmtNum(Math.round(W.teamPower(s))) });
  const cols = 4, cw = (inner.w - (cols - 1) * 6) / cols, ch = Math.min(118, (inner.h - 40 - 4 * 6) / 5), mp = W.teamPower(s);
  list.forEach((m, i) => {
    const cx = inner.x + (i % cols) * (cw + 6), cy = inner.y + 38 + Math.floor(i / cols) * (ch + 6);
    card(ctx, { x: cx, y: cy, w: cw, h: ch, color: m.sweep ? '#eef8e6' : C.card });
    ctx.save(); rr(ctx, cx + 2, cy + 2, cw - 4, ch - 50, 8); ctx.clip(); drawArt(ctx, m.art, cx + cw / 2, cy + ch - 50, (ch - 50) * 0.92); ctx.restore();
    ctx.save(); rr(ctx, cx + 3, cy + 3, 38, 17, 8.5); fs(ctx, 'rgba(58,42,106,.9)'); ctx.restore(); text(ctx, `${m.lv}级`, cx + 22, cy + 12, { size: 11, stroke: null });
    text(ctx, fmtNum(Math.round(m.power)), cx + cw / 2, cy + ch - 40, { size: 11, color: m.power > mp ? C.red : '#2f9a22', stroke: null });
    ui.button(ctx, { id: 'mob' + i, x: cx + 5, y: cy + ch - 30, w: cw - 10, h: 26, text: m.sweep ? '扫荡' : '打', color: left <= 0 ? 'gray' : m.sweep ? 'green' : 'red', size: 14, onTap: () => {
      const c = ctxW(); if (WF.mobLeft(c.s, c.t) <= 0) return err({ reason: 'count' });
      if (m.sweep) { const r = WF.mobSweep(c.s, c.w, i, c.t); if (!r.ok) return err(r); sfx('claim'); game.changed('mob'); Object.entries(r.reward).filter(([k, n]) => typeof n === 'number' && n > 0).forEach(([k, n], j) => flyText(`+${fmtNum(n)}`, v.w / 2, v.h * 0.5 - j * 26, { icon: giveArt(k), delay: j * 100, size: 20 })); if (r.reward.relic) flyText('藏品！', v.w / 2, v.h * 0.5 - 60, { icon: 'icon.relic', delay: 250, size: 22, color: '#ffe25a' }); return; }
      const r = WF.mobFight(c.s, c.w, i, c.t); if (!r.ok) return err(r); game.changed('mob');
      const first = r.reward ? Object.fromEntries(Object.entries(r.reward).filter(([, n]) => typeof n === 'number')) : {};
      playFight(r, { title: `野怪 · ${m.name} ${m.lv}级`, first, extra: r.reward?.relic ? '拿到一件藏品！' : '', backP: { more: 'mob' } });
    } });
  });
}

// ——— 开服活动 ———
const EV_ART = { stage: 'icon.wild', order: 'bld.orders', kill: 'icon.formation', raid: 'icon.mob', market: 'icon.coin', truck: 'icon.truck' };
function evArt(id) { const a = EV_ART[id]; return a && artInfo(a) ? a : 'icon.fest'; }
function drawFest(ctx, v, ui, ta) {
  const { s, st, real, me, t } = ctxW(), x = 8, y = v.safe.top + 60, pw = v.w - 16, h = v.h - y - v.safe.bottom - 80;
  if (festSel) return drawFestRank(ctx, v, ui, festSel);
  const inner = ui.panel(ctx, { x, y, w: pw, h, title: '开服活动', onClose: closeAll });
  pill(ctx, { x: inner.x, y: inner.y, h: 28, icon: 'icon.calendar', text: `开服第 ${FE.festDay(s, t)} 天` });
  let cy = inner.y + 38;
  // 首周目标：北境牛王
  const wk = FE.weekView(s, t);
  if (wk.open) {
    card(ctx, { x: inner.x, y: cy, w: inner.w, h: 70, color: wk.can ? '#fff4c8' : C.card });
    heroFace(ctx, wk.hero, inner.x + 8, cy + 8, 54);
    text(ctx, `首周目标 · ${cfg.hero[wk.hero]?.name || ''}`, inner.x + 72, cy + 18, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 190 });
    bar(ctx, { x: inner.x + 72, y: cy + 36, w: inner.w - 190, h: 14, v: Math.min(1, wk.pts / wk.goal), color: '#ffb020' });
    text(ctx, `${fmtNum(wk.pts)}/${fmtNum(wk.goal)}`, inner.x + 72 + (inner.w - 190) / 2, cy + 43, { size: 10, lw: 2 });
    text(ctx, wk.day <= cfg.season.fest.week.days ? `第 ${Math.max(1, wk.day)}/${cfg.season.fest.week.days} 天` : '', inner.x + 72, cy + 60, { size: 11, align: 'left', color: C.inkSoft, stroke: null });
    ui.button(ctx, { id: 'weekGet', x: inner.x + inner.w - 108, y: cy + 14, w: 100, h: 42, text: wk.got ? '领过了' : '领取', color: wk.can ? 'green' : 'gray', size: 16, onTap: () => { const r = FE.claimWeek(S(), now()); if (!r.ok) return err(r); sfx(cfg.hero[r.hero]?.q === 'X' ? 'ur' : 'ssr'); flyText(`${cfg.hero[r.hero]?.name || ''} 来了！`, v.w / 2, v.h * 0.4, { size: 26, color: '#ffe25a' }); game.changed('fest'); } });
    cy += 78;
  }
  // 超凡自选（闯关榜第 1 名）
  const fx = s.fest || {};
  if (fx.pickX > 0) { ui.button(ctx, { id: 'pickX', x: inner.x, y: cy, w: inner.w, h: 44, text: `超凡自选 ×${fx.pickX}`, icon: 'icon.hero', color: 'red', size: 17, onTap: () => { xPick = 'fest'; requestDraw(); } }); cy += 52; }
  // 6 个榜
  const list = FE.festView(s, t, st, real, me), rh = Math.min(76, (inner.y + inner.h - cy - list.length * 6) / list.length);
  list.forEach((e, i) => {
    const ry = cy + i * (rh + 6), on = e.state === 'on';
    card(ctx, { x: inner.x, y: ry, w: inner.w, h: rh, color: on ? '#fffbe8' : e.state === 'later' ? '#ece8f2' : C.card, line: on ? '#ffb020' : undefined });
    drawArt(ctx, evArt(e.id), inner.x + 30, ry + rh / 2, 40, { alpha: e.state === 'later' ? 0.5 : 1 });
    text(ctx, e.name, inner.x + 58, ry + 18, { size: 16, align: 'left', color: e.state === 'later' ? C.inkSoft : C.ink, stroke: null });
    text(ctx, `第 ${e.days[0]}～${e.days[1]} 天`, inner.x + 58, ry + 40, { size: 11, align: 'left', color: C.inkSoft, stroke: null });
    if (on) { text(ctx, fmtTime(Math.max(0, e.endT - t)), inner.x + 58, ry + rh - 14, { size: 11, align: 'left', color: '#e8701a', stroke: null }); }
    if (e.state !== 'later') { text(ctx, e.id === 'truck' ? `伤害 ${fmtNum(e.score)}` : `${fmtNum(e.score)}分`, inner.x + 168, ry + 20, { size: 13, align: 'left', color: C.ink, stroke: null, maxW: 90 }); if (e.rank && e.id !== 'truck') text(ctx, `第 ${e.rank} 名`, inner.x + 168, ry + 42, { size: 13, align: 'left', color: e.rank <= 3 ? '#e8701a' : C.inkSoft, stroke: null }); }
    const rw = e.reward ? Object.fromEntries(Object.entries(e.reward).slice(0, 2)) : null;
    if (e.claim) ui.button(ctx, { id: 'festGet' + e.id, x: inner.x + inner.w - 88, y: ry + rh / 2 - 21, w: 80, h: 42, text: '领取', color: 'green', size: 16, onTap: () => { const c = ctxW(), r = FE.claimFest(c.s, e.id, c.t, c.st, c.real, c.me); if (!r.ok) return err(r); sfx('claim'); gotPop = r.reward; game.changed('fest'); } });
    else if (e.state === 'done' && (s.fest?.claimed || {})[e.id]) text(ctx, '已领', inner.x + inner.w - 48, ry + rh / 2, { size: 14, color: C.inkSoft, stroke: null });
    else if (rw && e.state !== 'later') cells(ctx, rw, inner.x + inner.w - 8, ry + (rh - 38) / 2, 38, { align: 'right' });
    else if (e.state === 'later') text(ctx, `第 ${e.days[0]} 天开`, inner.x + inner.w - 12, ry + rh / 2, { size: 13, align: 'right', color: C.inkSoft, stroke: null });
    ui.hit('fest_' + e.id, { x: inner.x, y: ry, w: inner.w - (e.claim ? 96 : 0), h: rh }, () => { if (e.state === 'later') { toast(`第 ${e.days[0]} 天开`); return; } festSel = e.id; requestDraw(); });
  });
  void ta;
}
/** 一个榜点进去：名次奖励一排 + 前 10 + 我；货车：全服货车血条、我的档位、今天次数 + 打 */
function drawFestRank(ctx, v, ui, id) {
  const { s, st, real, me, t } = ctxW(), e = FE.festView(s, t, st, real, me).find((x) => x.id === id), def = cfg.season.fest.list.find((x) => x.id === id);
  const x = 8, y = v.safe.top + 60, pw = v.w - 16, h = v.h - y - v.safe.bottom - 80;
  const inner = ui.panel(ctx, { x, y, w: pw, h, title: e.name, onClose: () => { festSel = null; requestDraw(); } });
  let cy = inner.y - 38;
  if (e.state === 'on') { cy = inner.y; pill(ctx, { x: inner.x, y: cy, h: 28, icon: 'item.hourglass', text: fmtTime(Math.max(0, e.endT - t)) }); }
  if (def.truck) {
    const T = cfg.season.fest.truck, tr = st?.truck, hp = tr ? tr.hp : T.hpBase + T.hpPerReal * Math.max(1, real.length), dmg = tr ? tr.dmg : 0;
    cy += 38; card(ctx, { x: inner.x, y: cy, w: inner.w, h: 150 });
    drawArt(ctx, 'icon.truck', inner.x + 64, cy + 64, 110);
    text(ctx, tr && tr.last ? '打翻了！' : '全服货车', inner.x + 132, cy + 26, { size: 16, align: 'left', color: tr && tr.last ? '#e8413b' : C.ink, stroke: null });
    bar(ctx, { x: inner.x + 132, y: cy + 44, w: inner.w - 144, h: 16, v: Math.max(0, 1 - dmg / hp), color: '#e8413b' });
    text(ctx, `${fmtNum(Math.max(0, hp - dmg))}/${fmtNum(hp)}`, inner.x + 132 + (inner.w - 144) / 2, cy + 52, { size: 10, lw: 2 });
    text(ctx, `我 ${fmtNum(e.score)}`, inner.x + 132, cy + 82, { size: 15, align: 'left', color: '#e8701a', stroke: null });
    const left = FE.truckLeft(s, t);
    ui.button(ctx, { id: 'truckGo', x: inner.x + inner.w - 140, y: cy + 98, w: 132, h: 44, text: `打 ${left}/${T.tries}`, color: e.state === 'on' && left > 0 ? 'red' : 'gray', size: 17, onTap: () => {
      const c = ctxW(), r = FE.truckFight(c.s, c.t); if (!r.ok) return err(r);
      if (r.act) postAction(c.s, r.act, c.t).then(() => refreshWorld()).catch(() => {});
      game.changed('truck'); playFight({ result: { win: true, events: r.events } }, { title: '翻车货车', extra: `伤害 ${fmtNum(r.dmg)}`, backP: { more: 'fest', fest: 'truck' } });
    } });
    cy += 160;
    // 档位：伤害到了几万给什么
    const tiers = T.tiers, tw = inner.w / tiers.length;
    tiers.forEach(([at, give], i) => {
      const tx = inner.x + i * tw, got = e.score >= at;
      ctx.save(); rr(ctx, tx + 3, cy, tw - 6, 108, 10); fs(ctx, got ? '#e6f6dc' : '#f4f0fa', got ? '#3fbf2e' : '#d8d0e8', 1.5); ctx.restore();
      text(ctx, fmtNum(at), tx + tw / 2, cy + 14, { size: 12, color: got ? '#2f9a22' : C.ink, stroke: null });
      const ks = Object.entries(give); ks.forEach(([k, n], j) => cells(ctx, { [k]: n }, tx + tw / 2, cy + 28 + j * 38, 34, { align: 'center' }));
    });
    cy += 118;
    if (e.claim) ui.button(ctx, { id: 'festGetIn', x: inner.x + inner.w / 2 - 80, y: cy, w: 160, h: 46, text: '领取', color: 'green', size: 18, onTap: () => { const c = ctxW(), r = FE.claimFest(c.s, id, c.t, c.st, c.real, c.me); if (!r.ok) return err(r); sfx('claim'); gotPop = r.reward; game.changed('fest'); } });
    return;
  }
  // 名次奖励
  cy += 38; const tiers = def.rewards || [], tw = inner.w / Math.max(1, tiers.length);
  tiers.forEach(([upto, give], i) => {
    const tx = inner.x + i * tw, prev = i ? tiers[i - 1][0] + 1 : 1, mineT = e.rank && e.rank >= prev && e.rank <= upto;
    ctx.save(); rr(ctx, tx + 3, cy, tw - 6, 84, 10); fs(ctx, mineT ? '#fff4c8' : '#f4f0fa', mineT ? '#ffb020' : '#d8d0e8', mineT ? 2.5 : 1.5); ctx.restore();
    text(ctx, upto >= 99999 ? `${prev}+` : prev === upto ? `第 ${upto}` : `${prev}～${upto}`, tx + tw / 2, cy + 14, { size: 12, color: C.ink, stroke: null });
    const ks = Object.entries(give).slice(0, 2), cz = Math.min(40, (tw - 14) / ks.length - 4);
    ks.forEach(([k, n], j) => cells(ctx, { [k]: n }, tx + tw / 2 + (j - (ks.length - 1) / 2) * (cz + 4), cy + 30, cz, { align: 'center' }));
  });
  cy += 94;
  // 排行：前 10 + 我
  const rk = FE.evRanks(s, id, t, st, real, me), rows = rk.rows.slice(0, 10), rh = 32;
  if (rk.me.rank > 10) rows.push(rk.me);
  rows.forEach((r, i) => {
    const ry = cy + i * rh; if (ry + rh > inner.y + inner.h - (e.claim ? 54 : 0)) return;
    ctx.save(); rr(ctx, inner.x, ry, inner.w, rh - 3, 8); fs(ctx, r.me ? '#fff4c8' : i % 2 ? '#f6f2fc' : '#fff'); ctx.restore();
    text(ctx, String(r.rank), inner.x + 22, ry + 14, { size: 15, color: r.rank <= 3 ? '#e8701a' : C.ink, stroke: null });
    ctx.save(); circle(ctx, inner.x + 56, ry + 14, 12); fs(ctx, r.ai ? '#8a84a8' : '#4a8ae0', '#fff', 1.5); ctx.clip(); drawArt(ctx, r.ai ? `face.ai.${hash8(r.uid)}` : faceOf(r.me ? me : r.uid), inner.x + 56, ry + 14, 24); ctx.restore();
    text(ctx, r.name || '', inner.x + 76, ry + 14, { size: 14, align: 'left', color: r.me ? '#e8701a' : C.ink, stroke: null, maxW: inner.w - 180 });
    text(ctx, fmtNum(r.score), inner.x + inner.w - 10, ry + 14, { size: 14, align: 'right', color: C.ink, stroke: null });
  });
  if (e.claim) ui.button(ctx, { id: 'festGetIn', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 48, w: 160, h: 46, text: '领取', color: 'green', size: 18, onTap: () => { const c = ctxW(), r = FE.claimFest(c.s, id, c.t, c.st, c.real, c.me); if (!r.ok) return err(r); sfx('claim'); gotPop = r.reward; game.changed('fest'); } });
}

// ——— 赛季转盘 ———
const WH = () => cfg.season.season.wheel;
function drawWheel(ctx, v, ui, ta) {
  const s = S(), x = 8, y = v.safe.top + 60, pw = v.w - 16, h = v.h - y - v.safe.bottom - 80, ss = s.season || { pity: 0 };
  const inner = ui.panel(ctx, { x, y, w: pw, h, title: '赛季转盘', onClose: () => { if (!spin) closeAll(); } });
  pill(ctx, { x: inner.x, y: inner.y, h: 28, icon: 'item.seasonCoin', text: fmtNum(s.res.seasonCoin || 0) });
  pill(ctx, { x: inner.x + inner.w - 110, y: inner.y, h: 28, icon: 'item.xShard', text: fmtNum(s.res.xShard || 0) });
  const P = WH().prizes, n = P.length, cx = inner.x + inner.w / 2, R = Math.min(inner.w * 0.42, 150), cy = inner.y + 50 + R;
  // 转：spin = { from, to, at, dur, got }
  let ang = spin ? spin.to : (s.season?._ang || 0);
  if (spin) { const k = Math.min(1, (ta - spin.at) / spin.dur), e = 1 - Math.pow(1 - k, 3); ang = spin.from + (spin.to - spin.from) * e; if (k >= 1) { const g = spin.got; s.season._ang = spin.to % (Math.PI * 2); spin = null; gotPop = g; sfx('popout'); } requestDraw(); }
  const cols = ['#ffd24a', '#ff9a6a', '#8ad86a', '#6ab8f0', '#c49af0', '#ff6a8a'];
  ctx.save(); circle(ctx, cx, cy + 6, R + 10); fs(ctx, 'rgba(20,10,50,.3)'); circle(ctx, cx, cy, R + 10); fs(ctx, '#8a4a06', '#4a2a06', 3); ctx.restore();
  for (let i = 0; i < n; i++) {
    const a0 = ang + (i / n) * Math.PI * 2 - Math.PI / 2 - Math.PI / n, a1 = a0 + (Math.PI * 2) / n;
    ctx.save(); ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, R, a0, a1); ctx.closePath(); fs(ctx, cols[i % cols.length], '#fff', 2); ctx.restore();
    const am = (a0 + a1) / 2, ix = cx + Math.cos(am) * R * 0.64, iy = cy + Math.sin(am) * R * 0.64, [k, nn] = Object.entries(P[i].give)[0];
    drawArt(ctx, giveArt(k), ix, iy - 4, R * 0.3); text(ctx, `×${fmtNum(nn)}`, ix, iy + R * 0.16, { size: 12, lw: 3 });
  }
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2 + ta / 400; ctx.save(); circle(ctx, cx + Math.cos(a) * (R + 5), cy + Math.sin(a) * (R + 5), 3); fs(ctx, i % 2 ? '#fff6c8' : '#ffd24a'); ctx.restore(); }
  ctx.save(); circle(ctx, cx, cy, R * 0.18); fs(ctx, '#fff8ea', '#8a4a06', 3); ctx.restore(); drawArt(ctx, 'item.seasonCoin', cx, cy, R * 0.28);
  ctx.save(); ctx.beginPath(); ctx.moveTo(cx - 14, cy - R - 16); ctx.lineTo(cx + 14, cy - R - 16); ctx.lineTo(cx, cy - R + 12); ctx.closePath(); fs(ctx, '#e8413b', '#fff', 2.5); ctx.restore();
  // 保底
  let by = cy + R + 24;
  drawArt(ctx, 'item.xShard', inner.x + 18, by + 8, 26);
  bar(ctx, { x: inner.x + 36, y: by + 2, w: inner.w - 44, h: 14, v: (ss.pity || 0) / WH().pity, color: '#a06ae8' });
  text(ctx, `保底 ${ss.pity || 0}/${WH().pity}`, inner.x + 36 + (inner.w - 44) / 2, by + 9, { size: 10, lw: 2 });
  by += 30;
  const go = (nn) => () => { if (spin) return; const r = SE.spinWheel(S(), nn); if (!r.ok) return err(r); sfx('card_flip'); game.changed('wheel');
    const last = r.got[r.got.length - 1], idx = Math.max(0, P.findIndex((p) => JSON.stringify(Object.keys(p.give)) === JSON.stringify(Object.keys(last)))), cur = s.season?._ang || 0;
    const target = -((idx / n) * Math.PI * 2), base = cur - (cur % (Math.PI * 2)); spin = { from: cur, to: base + Math.PI * 2 * (nn > 1 ? 4 : 3) + ((target % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2), at: performance.now(), dur: 1600, got: r.got }; requestDraw(); };
  const bw = (inner.w - 12) / 2;
  ui.button(ctx, { id: 'spin1', x: inner.x, y: by, w: bw, h: 52, text: '转 1 次', sub: `${WH().cost} 赛季币`, color: (s.res.seasonCoin || 0) >= WH().cost ? 'blue' : 'gray', size: 17, onTap: go(1) });
  ui.button(ctx, { id: 'spin10', x: inner.x + bw + 12, y: by, w: bw, h: 52, text: '转 10 次', sub: `${WH().cost * 10} 赛季币`, color: (s.res.seasonCoin || 0) >= WH().cost * 10 ? 'yellow' : 'gray', size: 17, onTap: go(10) });
  by += 64;
  // 超凡碎片换当季超凡
  if (by + 64 <= inner.y + inner.h) {
    card(ctx, { x: inner.x, y: by, w: inner.w, h: 64 });
    const xs = SE.xChoices(); xs.slice(0, 3).forEach((id, i) => heroFace(ctx, id, inner.x + 8 + i * 50, by + 8, 46));
    const have = s.res.xShard || 0, need = WH().xHero;
    text(ctx, `${have}/${need}`, inner.x + 8 + Math.min(3, xs.length) * 50 + 34, by + 32, { size: 15, color: have >= need ? '#2f9a22' : C.ink, stroke: null });
    ui.button(ctx, { id: 'xHero', x: inner.x + inner.w - 108, y: by + 10, w: 100, h: 44, text: '换超凡', color: have >= need && xs.length ? 'red' : 'gray', size: 16, onTap: () => { if (have < need) return err({ reason: 'shard' }); xPick = 'wheel'; requestDraw(); } });
  }
}
/** 选超凡（fest：闯关榜第 1 名自选；wheel：超凡碎片换） */
function drawXPick(ctx, v, ui) {
  const close = () => { xPick = null; requestDraw(); }, list = xPick === 'fest' ? FE.pickXChoices() : SE.xChoices();
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const w = v.w - 40, h = 150 + Math.ceil(Math.max(1, list.length) / 3) * 120, x = 20, y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '选一个超凡', onClose: close });
  const cw = (inner.w - 16) / 3;
  list.forEach((id, i) => {
    const cx = inner.x + (i % 3) * (cw + 8), cy = inner.y + 8 + Math.floor(i / 3) * 120;
    heroFace(ctx, id, cx + (cw - 84) / 2, cy, 84); text(ctx, cfg.hero[id]?.name || id, cx + cw / 2, cy + 98, { size: 13, color: C.ink, stroke: null, maxW: cw });
    ui.hit('xp_' + id, { x: cx, y: cy, w: cw, h: 110 }, () => { const r = xPick === 'fest' ? FE.claimPickX(S(), id, now()) : SE.claimXHero(S(), id, now()); if (!r.ok) return err(r); sfx('ur'); flyText(`${cfg.hero[id]?.name || ''} 来了！`, v.w / 2, v.h * 0.4, { size: 26, color: '#ffe25a' }); xPick = null; game.changed('hero'); });
  });
  if (!list.length) text(ctx, '这个赛季还没有超凡', inner.x + inner.w / 2, inner.y + 60, { size: 15, color: C.inkSoft, stroke: null });
}
/** 拿到了：一排格子 */
function drawGot(ctx, v, ui) {
  const close = () => { gotPop = null; requestDraw(); }, list = Array.isArray(gotPop) ? gotPop : [gotPop], sum = {};
  for (const g of list) for (const [k, n] of Object.entries(g || {})) sum[k] = (sum[k] || 0) + n;
  dim(ctx, v, 0.55); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const ks = Object.entries(sum).filter(([, n]) => n), perRow = 4, rows = Math.ceil(ks.length / perRow), h = 150 + rows * 70, w = v.w - 40, x = 20, y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '拿到了', onClose: close });
  ks.forEach(([k, n], i) => { const row = Math.floor(i / perRow), inRow = Math.min(perRow, ks.length - row * perRow), col = i % perRow; cells(ctx, { [k]: n }, inner.x + inner.w / 2 + (col - (inRow - 1) / 2) * 70, inner.y + 10 + row * 70, 60, { align: 'center' }); });
  ui.button(ctx, { id: 'gotOk', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 48, w: 140, h: 46, text: '好', color: 'yellow', size: 19, onTap: close });
}
/** 赛季结束：第 N 赛季、联盟第几、奖励格子（走邮件）+ 头像框 + 称号 */
function drawSeasonEnd(ctx, v, ui, ta) {
  const r = seasonPop, close = () => { seasonPop = null; requestDraw(); };
  dim(ctx, v, 0.6); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const w = v.w - 40, h = 420, x = 20, y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: `第 ${r.season || ''} 赛季结束`, onClose: close });
  const k = 1 + 0.04 * Math.sin(ta / 260);
  drawArt(ctx, 'frame.season', inner.x + inner.w / 2, inner.y + 52, 84 * k); drawArt(ctx, 'map.flag.' + (S().world?.alliance || 'wheat'), inner.x + inner.w / 2, inner.y + 58, 40);
  text(ctx, `联盟第 ${r.rank || '?'} 名`, inner.x + inner.w / 2, inner.y + 112, { size: 22, color: '#e8701a', stroke: null });
  if (r.title) { ctx.save(); rr(ctx, inner.x + inner.w / 2 - 62, inner.y + 130, 124, 26, 13); fs(ctx, '#a06ae8', '#fff', 2); ctx.restore(); text(ctx, r.title, inner.x + inner.w / 2, inner.y + 143, { size: 14, lw: 3 }); }
  cells(ctx, r.give || {}, inner.x + inner.w / 2, inner.y + 172, 56, { align: 'center' });
  drawArt(ctx, 'icon.mail', inner.x + inner.w / 2 - 34, inner.y + 246, 26);
  text(ctx, '在邮箱', inner.x + inner.w / 2 + 6, inner.y + 246, { size: 14, color: C.inkSoft, stroke: null });
  ui.button(ctx, { id: 'seasonOk', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 48, w: 140, h: 46, text: '好', color: 'yellow', size: 19, onTap: close });
}

/** 世界场景每帧最后调 */
export function drawMore(ctx, v, ui, ta) {
  if (landSel) drawLandPop(ctx, v, ui);
  if (sub === 'mob') drawMobs(ctx, v, ui);
  else if (sub === 'fest') drawFest(ctx, v, ui, ta);
  else if (sub === 'wheel') drawWheel(ctx, v, ui, ta);
  if (xPick) drawXPick(ctx, v, ui);
  if (gotPop) drawGot(ctx, v, ui);
  if (seasonPop) drawSeasonEnd(ctx, v, ui, ta);
}
/** 进世界时：我占的地有被抢走的 → 结一下（算到丢的那一刻）+ 飘字 */
export function checkLost() {
  const c = ctxW(); if (!c.w || !c.st || !WF.fieldOpen(c.s)) return;
  const teams = c.s.wfield?.teams || {}, lost = Object.keys(teams).filter((id) => c.st.lands?.[id]?.uid !== c.me);
  if (!lost.length) return;
  const r = WF.collectLands(c.s, c.w, c.st, c.me, c.t);
  r.lost.forEach((id, i) => setTimeout(() => toast(`${WF.landList(c.w).find((x) => x.id === id)?.name || ''} 被抢走了`, { color: 'red', icon: 'icon.mob' }), i * 400));
  game.changed('land');
}
export const spinning = () => !!spin;
