// 城战页（开发2，10-04，设计09 第五节）：一座城的详情 + 守军 + 出征 + 战功商店。全走开发1 core/citywar.js（9-05）。
// 上：城的图 + 名字 + 归属旗 + 加成；哪几家在打、到 21 点还剩多久、今天还能出征几次、我的战功。
// 中：守军一行行（第几个、头像、名字、战力；打掉的灰 + 勾、下一个高亮「下一个」）。
// 下：红「出征」（我们宣战了才有）→ battle 场景 { siege: 城 }；「战功商店」弹窗。打下来 / 21 点结算的消息在联盟频道里（9-05 的系统消息）。
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as CW from '../core/citywar.js';
import { worldNow } from '../save/world.js';
import { createUI, text, pill, card, C, fmtNum, fmtTime, toast, dim, flyText, bar } from '../ui/kit.js';
import { drawArt, REALM } from '../art/index.js';
import { faceOf } from '../ui/face.js';
import { sfx } from '../ui/sound.js';
import { bonusLine } from './world.js';

const ui = createUI();
const S = () => game.state;
let city = null, shop = false, soulPick = null, scroll = 0, drag = null;
const meUk = () => S().uk || S().name;
const KIND = { village: '村', town: '镇', castle: '城' };

/** 本机刚打赢、世界还没同步到的守军（验收 10-04：回城战页马上变灰、下一个往后挪）：{ 城: { day, k } } */
const pending = {};
const bjDay = (t) => Math.floor((t + 8 * 3600e3) / 86400e3);
export function noteSiegeWin(cityId, k, t) { const p = pending[cityId]; if (!p || p.day !== bjDay(t) || k + 1 > p.k) pending[cityId] = { day: bjDay(t), k: k + 1 }; }
export function siegeView(s, t) {
  const w = worldNow.world || s.world; if (!w || !worldNow.st || !city) return null;
  const v0 = CW.cityView(s, w, worldNow.st, worldNow.real || [], city, t), p = pending[city];
  const beaten = p && p.day === bjDay(t) ? Math.max(v0.beaten, p.k) : v0.beaten;
  // 守城的怪：用守军第一个单位的怪画法和名字（村 = 第 3 章、镇 = 第 4 章、城 = 第 5 章）
  let gar = []; try { gar = CW.garrisonOf(CW.warCtx(w, worldNow.st, worldNow.real || [], t), city); } catch (e) { gar = []; }
  const garrison = v0.garrison.map((d, i) => { const u = gar[i] && gar[i].units && gar[i].units[0], m = u && cfg.monster[u.key]; return { ...d, beaten: i < beaten, next: i === beaten, art: d.npc && m ? m.art : null, name: d.npc && m ? m.name : d.name }; });
  const v = { ...v0, beaten, garrison };
  const c = CW.cityList(s, worldNow.st, t).find((x) => x.id === city);
  return { ...v, bonus: c ? c.bonus : null, canDeclare: c ? c.canDeclare : false, merit: s.alliance?.merit || 0 };
}

function drawShop(ctx, v, t) {
  const close = () => { shop = false; requestDraw(); }, list = CW.meritShop(S(), t);
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const x = 16, w = v.w - 32, h = 120 + Math.ceil(list.length / 2) * 160, y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '战功商店', onClose: close });
  pill(ctx, { x: inner.x, y: inner.y, h: 26, icon: 'icon.formation', text: `战功 ${fmtNum(S().alliance?.merit || 0)}` });
  const cw = (inner.w - 10) / 2;
  list.forEach((it, i) => {
    const cx = inner.x + (i % 2) * (cw + 10), cy = inner.y + 36 + Math.floor(i / 2) * 160;
    card(ctx, { x: cx, y: cy, w: cw, h: 150, color: it.left > 0 ? C.card : '#e6e2ee' });
    drawArt(ctx, it.art, cx + cw / 2, cy + 40, 50); if (it.n > 1) text(ctx, `×${it.n}`, cx + cw / 2 + 28, cy + 60, { size: 14 });
    text(ctx, it.name, cx + cw / 2, cy + 82, { size: 14, color: C.ink, stroke: null, maxW: cw - 10 });
    text(ctx, `今天还能买 ${Math.max(0, it.left)}`, cx + cw / 2, cy + 100, { size: 11, color: C.inkSoft, stroke: null });
    ui.button(ctx, { id: 'mbuy_' + it.key, x: cx + 12, y: cy + 112, w: cw - 24, h: 32, icon: 'icon.formation', text: String(it.merit), color: it.can ? 'yellow' : 'gray', size: 15, onTap: () => {
      if (!it.can) { toast(it.left <= 0 ? '今天买完了' : '战功不够', { color: 'red' }); return; }
      if (it.soul) { soulPick = it; requestDraw(); return; }
      const r = CW.meritBuy(S(), it.key, now()); if (r.ok) { sfx('cash'); flyText(`+${it.n}`, cx + cw / 2, cy + 30, { icon: it.art }); game.changed('meritBuy'); }
    } });
  });
}
function drawSoulPick(ctx, v) {
  const close = () => { soulPick = null; requestDraw(); }, it = soulPick;
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const ids = Object.keys(S().heroes || {}).filter((id) => !it.ssrOnly || ['S', 'X'].includes(cfg.hero[id]?.q));
  const x = 16, w = v.w - 32, h = 100 + Math.max(1, Math.ceil(ids.length / 4)) * 92, y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '碎片给谁', onClose: close }), sz = (inner.w - 24) / 4;
  ids.slice(0, 16).forEach((id, i) => { const hx = inner.x + (i % 4) * (sz + 8), hy = inner.y + Math.floor(i / 4) * (sz + 22); ui.slot(ctx, { id: 'msp_' + id, x: hx, y: hy, size: sz, art: cfg.hero[id]?.art || `hero.${id}`, onTap: () => { const r = CW.meritBuy(S(), it.key, now(), id); soulPick = null; if (r.ok) { sfx('cash'); toast(`${cfg.hero[id]?.name || id} 碎片 +${it.n}`, { icon: 'icon.soul' }); game.changed('meritBuy'); } } }); text(ctx, cfg.hero[id]?.name || id, hx + sz / 2, hy + sz + 10, { size: 11, color: C.ink, stroke: null, maxW: sz }); });
}

function draw(ctx, v) {
  ui.begin();
  const s = S(), t = now(), sv = siegeView(s, t);
  const g = ctx.createLinearGradient(0, 0, 0, v.h); g.addColorStop(0, '#5a3a2a'); g.addColorStop(0.3, '#3a2a5a'); g.addColorStop(1, '#2a1f42'); ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
  ui.back(ctx, v, () => goScene(hasScene('world') ? 'world' : 'farm', { city }));
  if (!sv) { ui.fx(ctx, v); return; }
  const top = v.safe.top, me = s.world.alliance, owner = sv.owner ? REALM[sv.owner] : null;
  // 城
  drawArt(ctx, `map.${sv.kind}${sv.owner ? '.' + sv.owner : ''}`, 66, top + 110, sv.kind === 'castle' ? 110 : 92);
  if (sv.by.length) for (let i = 0; i < 2; i++) drawArt(ctx, `fx.warfire.${Math.floor(T() / 140 + i) % 3}`, 50 + i * 34, top + 100, 26);
  text(ctx, sv.name, 130, top + 22, { size: 24, align: 'left', lw: 5 });
  text(ctx, `${KIND[sv.kind]} · ${owner ? owner.name : '无主'}`, 130, top + 50, { size: 14, align: 'left', color: owner ? owner.col : '#e8dcff', lw: 3 });
  if (sv.bonus) text(ctx, bonusLine(sv.bonus), 130, top + 74, { size: 13, align: 'left', color: '#9cf06a', lw: 3, maxW: v.w - 140 });
  // 在打的 + 时间 + 次数 + 战功
  let iy = top + 100;
  if (sv.by.length) { sv.by.forEach((a, i) => drawArt(ctx, `map.flag.${a}`, 130 + i * 30, iy + 20, 24)); text(ctx, '在打', 130 + sv.by.length * 30 + 6, iy + 10, { size: 13, align: 'left', color: '#ffb0a0', lw: 3 }); }
  if (sv.taken) text(ctx, `今天被${REALM[sv.taken.a]?.name || ''}打下来了`, 130, iy + 40, { size: 14, align: 'left', color: '#ffe25a', lw: 3 });
  else if (t < sv.deadline) pill(ctx, { x: 130, y: iy + 28, h: 24, icon: 'clock', text: `21 点 ${fmtTime(sv.deadline - t)}` });
  // 守军
  const ly = top + 160, lh = 54, box = { x: 10, y: ly, w: v.w - 20, h: v.h - v.safe.bottom - 178 - ly };
  card(ctx, { x: box.x, y: box.y, w: box.w, h: box.h });
  text(ctx, `守军 ${sv.garrison.length - sv.beaten}/${sv.garrison.length}`, box.x + 12, box.y + 16, { size: 15, align: 'left', color: C.ink, stroke: null });
  bar(ctx, { x: box.x + 110, y: box.y + 10, w: box.w - 124, h: 12, v: sv.garrison.length ? (sv.garrison.length - sv.beaten) / sv.garrison.length : 0, color: '#e8413b' });
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y + 32, box.w, box.h - 36); ctx.clip();
  const maxScroll = Math.max(0, sv.garrison.length * lh - (box.h - 40)); scroll = Math.max(0, Math.min(maxScroll, scroll));
  sv.garrison.forEach((d, i) => {
    const y = box.y + 34 + i * lh - scroll; if (y + lh < box.y || y > box.y + box.h) return;
    card(ctx, { x: box.x + 6, y, w: box.w - 12, h: lh - 6, color: d.next ? '#fff0c8' : d.beaten ? '#e0dce8' : C.card });
    text(ctx, String(i + 1), box.x + 22, y + 24, { size: 15, color: C.inkSoft, stroke: null });
    ctx.save(); if (d.beaten) ctx.globalAlpha = 0.45;
    drawArt(ctx, d.npc ? d.art || 'mon.armor_ghost' : d.ai ? `face.ai.${(d.uid.length + i) % 8}` : faceOf(d.uid), box.x + 56, y + (d.npc ? 42 : 24), d.npc ? 38 : 34);
    text(ctx, d.name, box.x + 82, y + 16, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: 150 });
    drawArt(ctx, 'icon.formation', box.x + 88, y + 35, 14); text(ctx, fmtNum(d.power), box.x + 98, y + 35, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
    ctx.restore();
    if (d.beaten) drawArt(ctx, 'icon.check', box.x + box.w - 36, y + 24, 26);
    else if (d.next) text(ctx, '下一个', box.x + box.w - 48, y + 24, { size: 14, color: '#e8701a', stroke: null });
  });
  ctx.restore();
  // 下：出征 / 战功商店
  const by = v.h - v.safe.bottom - 168; // 左下是返回键，按钮排在它上面
  pill(ctx, { x: 12, y: by + 4, h: 26, icon: 'icon.formation', text: `战功 ${fmtNum(sv.merit)}` });
  ui.button(ctx, { id: 'meritShop', x: 12, y: by + 36, w: 120, h: 44, text: '战功商店', color: 'yellow', size: 16, onTap: () => { shop = true; requestDraw(); } });
  if (sv.declared && !sv.taken && t < sv.deadline) ui.button(ctx, { id: 'siegeGo', x: v.w - 170, y: by + 4, w: 158, h: 76, text: '出征', sub: `今天还能 ${Math.max(0, sv.left)}`, color: sv.left > 0 ? 'red' : 'gray', size: 26, onTap: () => {
    if (sv.left <= 0) { toast('今天打完了', { color: 'red' }); return; }
    goScene('battle', { siege: city });
  } });
  else if (sv.canDeclare) ui.button(ctx, { id: 'siegeDeclare', x: v.w - 170, y: by + 4, w: 158, h: 76, text: '宣战', color: 'red', size: 26, onTap: () => goScene('world', { city }) });
  if (shop) drawShop(ctx, v, t);
  if (soulPick) drawSoulPick(ctx, v);
  ui.fx(ctx, v);
}
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const scene = {
  tickMs: 200,
  enter(p) { city = (p && p.city) || city; shop = false; soulPick = null; scroll = 0; requestDraw(); },
  update() { return true; },
  draw(ctx, v) { draw(ctx, v); },
  pointer(ev) {
    if (ev.type === 'down') drag = { y: ev.y, s: scroll, moved: false };
    else if (ev.type === 'move' && drag) { const dy = ev.y - drag.y; if (Math.abs(dy) > 6) drag.moved = true; if (drag.moved) { scroll = drag.s - dy; requestDraw(); return; } }
    else if (ev.type === 'up' && drag) { const m = drag.moved; drag = null; if (m) return; }
    ui.pointer(ev); requestDraw();
  },
};
export const _siege = { ui, setCity: (c) => { city = c; }, setShop: (b) => { shop = b; requestDraw(); }, siegeView };
export default { name: 'siege', scene };
