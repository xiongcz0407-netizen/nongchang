// 世界地图（开发2，10-01，设计09 第一、五节）：4 个势力的地 + 老家大旗、村 6 镇 3 城 1、屋顶按归属上色、在打的城冒战火 + 城防条、点城看详情。
// 城、老家、相邻、加成从 cfg.world（开发1 9-01）；归属从 core/world.js 的 worldMap(w, owners)；owners / 城防 / 谁在打等 9-02 世界结算、9-05 城战（现在全中立）。
// 宣战 / 出征按钮要 core/world.js 有 canDeclare / declareWar、有 siege 场景才出。
import { drawBgIn } from '../art/frames.js';
import { sfx } from '../ui/sound.js';
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { hasFeature } from '../core/level.js';
import { now } from '../core/clock.js';
import { createUI, text, pill, bar, card, C, dim, fmtNum, toast } from '../ui/kit.js';
import { drawArt, REALM } from '../art/index.js';
import { drawWorldBg } from '../art/worldmap.js';
import { cfg } from '../core/config.js';
import { MAP_W, MAP_H, homes, cities, center, roads, posOf, KIND, bonusText } from './world_layout.js';
import * as WD0 from '../core/world.js';
import { worldNow, postAction, refreshWorld } from '../save/world.js';
import * as CW from '../core/citywar.js';
import * as WF from '../core/wfield.js';
import * as SE from '../core/season.js';
import { drawLandLayer, drawMore, openMore, checkLost, listenSeason, _more } from './world_more.js';

const ui = createUI();
const S = () => game.state;
let WD = WD0, bgCv = null, bgKey = '', sel = null, view = null, layer = 'city'; // 13-12：layer 城池 / 资源地
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** 拿世界数据（开发1 的接口没有时给一份全无主的） */
/** 地图数据：worldMapView（以后 9-02 / 9-05 给归属、城防、战火）有就用，没有用 9-01 的 worldMap(w, {}) 全中立 */
const BON = { sell: '卖价', orderExp: '订单经验', atk: '攻击', hp: '生命', yield: '作物产量', exp: '经验' };
export const bonusLine = (b) => Object.entries(b || {}).map(([k, v]) => `${BON[k] || k} +${Math.round(v * 100)}%`).join('  ');
export function mapView(s, t) {
  // 9-05 城战：归属 / 战火 / 能不能宣战都从 cityList 来；城防 = 守军个数 − 我们（没宣战就看打得最多的那家）打掉的
  if (worldNow.st && CW.cityList && s.world) {
    try {
      const me = s.world.alliance, G = cfg.world.citywar?.garrison || {};
      const cities = CW.cityList(s, worldNow.st, t).map((c) => {
        const by = c.war ? c.war.by || [] : [], bt = c.war ? c.war.beaten || {} : {}, n = G[c.kind] || 0, hit = by.includes(me) ? bt[me] || 0 : Math.max(0, ...Object.values(bt));
        return { id: c.id, owner: c.owner, war: c.war && !c.war.taken ? { by, mine: by.includes(me) } : null, taken: c.war && c.war.taken, def: c.war ? Math.max(0, n - hit) : 0, maxDef: c.war ? n : 0, canDeclare: c.canDeclare, bonus: bonusLine(c.bonus) };
      });
      return { me, open: !!(WD.warOpen && WD.warOpen(worldNow.world || s.world, t)), cities, citywar: CW.citywarOpen(s) };
    } catch (e) { /* 结算还没好：照下面 */ }
  }
  if (WD && WD.worldMapView) { try { const v = WD.worldMapView(s, t); if (v) return v; } catch (e) { /* 接口还在改：照没有处理 */ } }
  const w = worldNow.world || s.world, m = WD && WD.worldMap ? WD.worldMap(w || {}, {}) : null;
  return { me: s.world?.alliance || 'wheat', open: !!(w && WD && WD.warOpen && WD.warOpen(w, t)), cities: (m ? m.cities : cities()).map((c) => ({ id: c.id, owner: c.owner || null, def: 0, maxDef: 0, war: null })) };
}
function mapRect(v) { const top = v.safe.top + 64, bot = v.h - v.safe.bottom - 70, k = Math.min(v.w / MAP_W, (bot - top) / MAP_H); return { x: (v.w - MAP_W * k) / 2, y: top, k, w: MAP_W * k, h: MAP_H * k }; }
function buildBg(v) {
  const r = mapRect(v), d = Math.min(2, v.dpr || 1), key = `${r.w}:${d}`;
  if (bgCv && bgKey === key) return;
  if (typeof OffscreenCanvas === 'undefined' && typeof document === 'undefined') return;
  const cv = typeof document !== 'undefined' ? document.createElement('canvas') : new OffscreenCanvas(1, 1); cv.width = Math.ceil(r.w * d); cv.height = Math.ceil(r.h * d);
  const g = cv.getContext('2d'); g.scale(d, d); drawWorldBg(g, r.w, r.h, homes(), center()); bgCv = cv; bgKey = key;
}
const cityArt = (c, owner) => `map.${c.kind}${owner ? '.' + owner : ''}`;
const SIZE = { village: 34, town: 46, castle: 66 };

function draw(ctx, v, ta) {
  view = v; ui.begin();
  const s = S(), t = now(), mv = mapView(s, t), r = mapRect(v), P = (x, y) => [r.x + x * r.k, r.y + y * r.k];
  ctx.fillStyle = '#2a5a98'; ctx.fillRect(0, 0, v.w, v.h);
  if (drawBgIn(ctx, 'worldmap', r)) { /* 13-06：出图的世界地图 */ } else if ((buildBg(v), bgCv)) ctx.drawImage(bgCv, r.x, r.y, r.w, r.h); else { ctx.save(); ctx.translate(r.x, r.y); drawWorldBg(ctx, r.w, r.h, homes(), center()); ctx.restore(); }
  const landOn = layer === 'land' && WF.fieldOpen(s);
  const byId = Object.fromEntries((mv.cities || []).map((c) => [c.id, c]));
  if (landOn) drawLandLayer(ctx, v, r, ui, ta, homes());
  else {
  // 路
  ctx.save(); ctx.setLineDash([6 * r.k, 4 * r.k]); ctx.lineWidth = 3 * r.k; ctx.strokeStyle = 'rgba(120,80,40,.75)';
  for (const [a, b] of roads()) { const pa = posOf(a), pb = posOf(b); if (!pa || !pb) continue; ctx.beginPath(); ctx.moveTo(...P(...pa)); ctx.lineTo(...P(...pb)); ctx.stroke(); }
  ctx.restore();
  // 老家
  for (const [id, [hx, hy]] of Object.entries(homes())) {
    const [x, y] = P(hx, hy); drawArt(ctx, `map.flag.${id}`, x - 6, y + 2, 40 * r.k, { t: ta });
    const nm = REALM[id].name + (mv.me === id ? '（我们）' : '');
    text(ctx, nm, x, y + 22 * r.k, { size: 13, color: '#fff', stroke: REALM[id].dark, lw: 3 });
  }
  // 城
  for (const c of cities()) {
    const d = byId[c.id] || {}, [x, y] = P(c.mx, c.my), sz = SIZE[c.kind] * r.k * 1.1, on = sel === c.id;
    if (on) { ctx.save(); ctx.shadowColor = '#fff36b'; ctx.shadowBlur = 14; drawArt(ctx, cityArt(c, d.owner), x, y, sz); ctx.restore(); }
    drawArt(ctx, cityArt(c, d.owner), x, y, sz);
    if (d.war) for (let i = 0; i < 2; i++) drawArt(ctx, `fx.warfire.${Math.floor(ta / 140 + i) % 3}`, x + (i ? 12 : -12) * r.k, y - 4 * r.k, 22 * r.k);
    text(ctx, c.name, x, y + 12 * r.k, { size: c.kind === 'castle' ? 14 : 11, color: '#fff', stroke: d.owner ? REALM[d.owner].dark : '#3a3020', lw: 3 });
    if (d.war && d.maxDef) bar(ctx, { x: x - 20 * r.k, y: y + 20 * r.k, w: 40 * r.k, h: 5, v: d.def / d.maxDef, color: '#e8413b' });
    ui.hit('city_' + c.id, { x: x - sz * 0.6, y: y - sz * 0.9, w: sz * 1.2, h: sz * 1.2 }, () => { sel = c.id; requestDraw(); });
  }
  }
  // 顶上：标题 + 我们的势力 + 占了几座
  const mine = (mv.cities || []).filter((c) => c.owner === mv.me).length;
  text(ctx, '世界', v.w / 2, v.safe.top + 26, { size: 22 });
  pill(ctx, { x: 10, y: v.safe.top + 14, h: 28, w: 120, icon: `map.flag.${mv.me}`, text: `${REALM[mv.me].name} ${mine}座` });
  // 13-12：赛季几 + 剩几天
  if (s.world) { const left = SE.seasonLeftDays(s, t); pill(ctx, { x: 10, y: v.safe.top + 48, h: 24, icon: 'item.seasonCoin', text: `第 ${SE.seasonNow(s, t)} 赛季 · 剩 ${left} 天` }); }
  // 13-12 右上「城池 | 资源地」切换；左边一列（返回键上面）：活动、野怪；右边世界 BOSS 上面：转盘
  const side = (id, i, icon, label, onTap, right) => { const bx = right ? v.w - 74 : 12, by = v.h - v.safe.bottom - 68 - 10 - i * 82; ui.button(ctx, { id, x: bx, y: by, w: 62, h: 62, icon, color: id === 'toLayer' && landOn ? 'yellow' : 'blue', onTap }); text(ctx, label, bx + 31, by + 70, { size: 12, lw: 3 }); };
  if (WF.fieldOpen(s)) ui.tabs(ctx, { id: 'layerTab', x: v.w - 176, y: v.safe.top + 44, w: 166, h: 30, sel: landOn ? 1 : 0, items: [{ text: '城池' }, { text: '资源地' }], onTap: (i) => { layer = i ? 'land' : 'city'; sel = null; requestDraw(); } });
  if (!landOn) { // 资源地层铺满地图，旁边的按钮收起来
    if (WF.fieldOpen(s)) side('toMob', 2, 'icon.mob', '野怪', () => openMore('mob'));
    side('toFest', 1, 'icon.fest', '活动', () => openMore('fest'));
    if (s.world) side('toWheel', 1, 'icon.wheel', '转盘', () => openMore('wheel'), true);
  }
  // 下边中间：联盟页
  if (hasScene('alliance')) ui.button(ctx, { id: 'toAlliance', x: v.w / 2 - 60, y: v.h - v.safe.bottom - 66, w: 120, h: 52, icon: `map.flag.${mv.me}`, text: '联盟', color: 'blue', size: 18, onTap: () => goScene('alliance') });
  // 右下：世界 BOSS（20 级）
  if (hasScene('wboss') && hasFeature(s, 'wboss')) { ui.button(ctx, { id: 'toWboss', x: v.w - 74, y: v.h - v.safe.bottom - 74, w: 62, h: 62, icon: 'icon.wboss', color: 'red', onTap: () => goScene('wboss') }); text(ctx, '世界BOSS', v.w - 43, v.h - v.safe.bottom - 4, { size: 12, lw: 3 }); }
  ui.back(ctx, v, () => goScene('farm'));
  if (sel) drawDetail(ctx, v, mv, byId[sel] || {}, cities().find((c) => c.id === sel), ta);
  drawMore(ctx, v, ui, ta);
  ui.fx(ctx, v);
}
function drawDetail(ctx, v, mv, d, c, ta) {
  const close = () => { sel = null; requestDraw(); };
  dim(ctx, v, 0.45); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const w = v.w - 40, h = 320, x = 20, y = v.h - v.safe.bottom - 90 - h;
  const inner = ui.panel(ctx, { x, y, w, h, title: c.name, onClose: close });
  drawArt(ctx, cityArt(c, d.owner), inner.x + 60, inner.y + 92, c.kind === 'castle' ? 100 : 80);
  const lx = inner.x + 130;
  text(ctx, KIND[c.kind], lx, inner.y + 16, { size: 15, align: 'left', color: C.inkSoft, stroke: null });
  text(ctx, d.bonus || bonusText(c.kind), lx, inner.y + 42, { size: 17, align: 'left', color: '#2f9a22', stroke: null });
  text(ctx, d.owner ? REALM[d.owner].name : '无主', lx, inner.y + 70, { size: 16, align: 'left', color: d.owner ? REALM[d.owner].dark : C.inkSoft, stroke: null });
  if (d.maxDef) { text(ctx, `城防 ${d.def}/${d.maxDef}`, lx, inner.y + 96, { size: 14, align: 'left', color: C.ink, stroke: null }); bar(ctx, { x: lx, y: inner.y + 108, w: inner.w - 140, h: 10, v: d.def / d.maxDef, color: '#e8413b' }); }
  if (d.war) text(ctx, `${(Array.isArray(d.war.by) ? d.war.by : [d.war.by]).map((a) => REALM[a]?.name || a).join('、')} 在打`, lx, inner.y + 136, { size: 15, align: 'left', color: C.red, stroke: null, maxW: inner.w - 140 });
  // 按钮：开发1 的接口有才出（宣战 / 出征）
  const by = inner.y + inner.h - 54;
  if (mv.citywar !== undefined) { // 9-05：宣战（能宣的）/ 守军 + 出征（进城战页）
    const bw = 140, two = d.canDeclare && hasScene('siege');
    if (d.canDeclare) ui.button(ctx, { id: 'declare', x: two ? inner.x + 4 : inner.x + inner.w / 2 - bw / 2, y: by, w: bw, h: 50, text: '宣战', color: 'red', size: 19, onTap: () => {
      const r = CW.declareWar(S(), worldNow.st, c.id, now()); if (!r || !r.ok) { toast({ peace: '发育期还不能打', late: '今天过了 21 点', locked: '22 级开城战' }[r && r.reason] || '现在不能宣战', { color: 'red' }); return; }
      sfx('war_horn'); game.changed('war'); postAction(S(), r.act, now()).then(() => refreshWorld()).then(requestDraw); toast('宣战了！', { icon: 'fx.warfire.0' });
    } });
    if (hasScene('siege') && mv.citywar) ui.button(ctx, { id: 'attack', x: two ? inner.x + inner.w - bw - 4 : inner.x + inner.w / 2 - bw / 2, y: by, w: bw, h: 50, text: d.war && d.war.mine ? '出征' : '守军', color: d.war && d.war.mine ? 'red' : 'blue', size: 19, onTap: () => goScene('siege', { city: c.id }) });
  } else if (WD && WD.canDeclare && mv.open && d.owner !== mv.me && !d.war) { const can = WD.canDeclare(S(), c.id, now()); ui.button(ctx, { id: 'declare', x: inner.x + inner.w / 2 - 80, y: by, w: 160, h: 50, text: '宣战', color: can && can.ok ? 'red' : 'gray', size: 19, onTap: () => { const r = WD.declareWar(S(), c.id, now()); if (!r || !r.ok) { toast('现在不能宣战', { color: 'red' }); return; } game.changed('war'); } }); }
  else if (d.war && d.war.by === mv.me && hasScene('siege')) ui.button(ctx, { id: 'attack', x: inner.x + inner.w / 2 - 80, y: by, w: 160, h: 50, text: '出征', color: 'red', size: 19, onTap: () => goScene('siege', { city: c.id }) });
  void ta; void fmtNum; void card;
}

const scene = {
  tickMs: 200,
  enter(p) { sel = (p && p.city) || null; if (p && p.layer) layer = p.layer; if (p && p.more) { openMore(p.more); if (p.fest) _more.setFest(p.fest); } checkLost(); listenSeason(); requestDraw(); },
  update() { return true; },
  draw(ctx, v) { draw(ctx, v, T()); },
  pointer(ev) { ui.pointer(ev); requestDraw(); },
};
export const _world = { setLayer: (l) => { layer = l; }, get layer() { return layer; }, ui, get sel() { return sel; }, setSel: (id) => { sel = id; }, mapView, setWD: (w) => { WD = w || WD0; } };
export default { name: 'world', scene };
