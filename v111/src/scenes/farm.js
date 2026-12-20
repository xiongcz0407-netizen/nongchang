// 农场主界面（开发2，2-03）：照设计02 第六节「农场主界面」、设计04 第十节。
// 地图：枯荒地（花纹铺底）→ 绿岛（预渲染一次）→ 地块 → 作物 / 建筑 / 居民（按前后排序）→ 紫雾 → 气泡；
// 界面：顶栏（头像 + 星形等级 + 经验条 + 金币 / 人口胶囊）、底栏 5 页签、一键浇水 / 收菜、面板（种子面板在这里，2-04 的面板用 registerPanel 挂进来）。
// 游戏数据只通过开发1 的逻辑接口读写（core/farm.js 等），改完 game.changed()。
// 省电：碰过屏幕后 30 秒内按约 15 帧画待机动画（作物晃、居民走、紫雾飘），之后每秒画一次（倒计时、作物长大）；拖动 / 缩放 / 飞字时 60 帧。
import * as MIG from '../save/migrate2.js';
import { bgImage, drawFrame, bodyScale, wantFrames } from '../art/frames.js';
import { syncWalkers, stepWalkers, drawWalker } from './walkers.js';
import { requestDraw, hasScene, goScene } from '../core/scenes.js';
import { bus } from '../core/events.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as F from '../core/farm.js';
import { expNeed, isMaxLv, featureLv, hasFeature } from '../core/level.js';
import * as AU from '../core/auto.js';
import * as VI from '../core/visit.js';
import * as DY from '../core/daily.js';
import * as AN from '../core/animals.js';
import * as WS from '../core/workshop.js';
import * as TR from '../core/trees.js';
import '../ui/panels/animals.js';
import { PEN_ANIMAL } from '../art/index.js';
import '../ui/panels/daily.js';
import '../ui/panels/help.js';
import { notifyOn, setNotify, attachNotify } from '../ui/notify.js';
import * as NB from '../core/neighbors.js';
import { faceOf } from '../ui/face.js';
import { questView, claimQuest } from '../core/quests.js';
import { buildList } from '../core/buildings.js';
import { heroRedDot, starInfo } from '../core/herogrow.js';
const heroDotFn = (s, id) => ((s.team || []).some((t) => t.hero === id) ? heroRedDot(s, id) : starInfo(s, id).can);
import { popView } from '../core/buildings.js';
import { deliverableCount, orderSlots } from '../core/orders.js';
/** 订单板外观：7 张单 .1、8 张 .2（8-05 建筑高等级外观） */
const ordersArt = (s) => { const n = orderSlots(s.lv || 1); return n >= 8 ? 'bld.orders.2' : n >= 7 ? 'bld.orders.1' : 'bld.orders'; };
import { queueView } from '../core/kitchen.js';
import { createUI, text, pill, bar, icon, toast, flyText, fmtNum, fmtTime, C, navRect, redDot, dim, rollNum, card, wrapText } from '../ui/kit.js';
import { sfx, soundOn, setSound } from '../ui/sound.js';
import * as Off from '../core/offline.js';
import * as CL from '../core/changelog.js'; // 1-08：offlineReport / claimOffline（开发1 加上之前没有，弹窗就不出）
import { drawArt, artInfo, bldId, npcId, drawIsland, drawBridge, drawWaste, drawMist, drawSmoke, cropSway, cropSparkle, plotNeedBob } from '../art/index.js';
import { rr, fs } from '../art/draw.js';
import { ell } from '../art/iso.js';

import { TW, iso, unIso, ISLAND, LAYOUT, setIslandTop } from './farm_layout.js';
import { panels, registerPanel } from '../ui/panels/registry.js';
import { drawStationSlots, drawStationPicker, closeStationPicker } from '../ui/panels/station.js';
import * as PD from '../core/paid.js';
import { mailRedDot } from '../core/mail.js';
import { drawPopupGift, shopRedDot } from './shop.js';
import { registerGuideRects } from '../ui/guide_ui.js';
import * as GD from '../core/guide.js';
import { currentScene } from '../core/scenes.js';
import '../ui/panels/board.js';
import '../ui/panels/orders.js';
import '../ui/panels/store.js';
import '../ui/panels/kitchen.js';
import '../ui/panels/workshop.js';
import '../ui/panels/build.js';
import { drawMarquee, drawFarmVisitors, drawTodayVisits } from '../ui/lively_ui.js'; // 16-01 热闹感
import { jobKeyOf } from '../ui/panels/home13.js'; // 13-10：建造加速 / 点金 / 居民需求 / 鱼塘拾荒车
import * as CN from '../core/construct.js';
import * as ND from '../core/needs.js';
import * as GA from '../core/gather.js';
import * as ODR from '../core/orders.js';
import * as GW from '../core/growth.js';
/** 13-11 农舍：没建是空地、1～4 级 farmhouse.1、5 级起 farmhouse.5 */
const fhArt = (s) => { const lv = s.farmhouse?.lv || 0; return !lv ? 'bld.pen.empty' : lv >= 5 ? 'bld.farmhouse.5' : 'bld.farmhouse.1'; };
export { registerPanel };
const plotCenter = (p) => [p.x + 0.5, p.y + 0.5];
// 居民散步的点（草地上）；靠地块的点会停下来锄地
const WAYS = [[-0.45, -0.5, 0], [1.2, -0.5, 1], [2.6, -0.55, 1], [4.0, -0.5, 1], [5.45, -0.4, 0], [5.5, 1.2, 1], [5.5, 3.0, 1], [5.45, 4.8, 1], [5.4, 6.5, 0], [3.6, 6.55, 1], [2.0, 6.55, 1], [0.4, 6.5, 0], [-0.45, 5.0, 1], [-0.45, 3.0, 1], [-0.45, 1.2, 1], [-1.9, 1.3, 0], [-1.9, 4.6, 0], [7.2, 1.8, 0], [7.0, 5.6, 0], [2.6, -2.9, 0]]; // 13-05：田 5 × 6 的四周小路

/** 点到建筑开哪个面板（2-04 改这里或 registerPanel 同名） */
export const BUILDING_PANEL = { orders: 'orders', store: 'store', kitchen: 'kitchen', house: 'build', board: 'board', coop: 'pen', barn: 'pen', pigsty: 'pen', kennel: 'pen', feedmill: 'feedmill', farmhouse: 'farmhouse', pond: 'gather', cart: 'gather', mill: 'workshop', cheese: 'workshop', jam: 'workshop', dessert: 'workshop' };

// ——— 场景状态 ———
const ui = createUI();
const cam = { x: 0, y: 0, z: 1.2 };
let camAnim = null;           // { from, to, at, dur }
let sideOpen = false, sideW = 74; // 14-01：右边一列「更多」展开没有；那一列多宽（镜头右边多留这么多）
let camSaved = null;          // 开面板前的镜头
let panel = null;             // { name, p, params }
let confirmBox = null;        // { title, text, ok, okIcon, onOk }
let lastTouch = 0;
let gesture = null;           // { mode:'tap'|'drag'|'pinch', ... }
let islandCv = null, islandKey = '', wasteCv = null, wastePat = null, patCtx = null;
const bounce = new Map();     // 建筑 key → 开始时间
const popIn = new Map();      // plotId → 开始时间（扩地长出来）
const timerTip = { plotId: -1, until: 0 };
const pulse = { gold: 0, exp: 0 };
let npcs = [];
let lastUpd = 0;
const offs = [];
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
attachNotify(() => game.state, () => now()); // 8-01 切后台排通知（只接一次）
let viewOverride = null; // 串门（6-02）：画别人的农场时临时换成对方存档
const S = () => viewOverride || game.state;

// ——— 镜头 ———
const toScreen = (u, v) => { const [wx, wy] = iso(u, v); return [cam.x + wx * cam.z, cam.y + wy * cam.z]; };
const toWorld = (sx, sy) => unIso((sx - cam.x) / cam.z, (sy - cam.y) / cam.z);
/** 留言板 8 级（好友开了）出现 */
const boardShown = (s) => (s.lv || 1) >= featureLv('friends');
function mapArea(view) { const top = view.safe.top + 70, bot = navRect(view).y; return { top, bot, cx: view.w / 2, cy: (top + bot) / 2 }; }
/** 让格子 (u,v) 落在屏幕 (sx,sy)，缩放 z */
function camFor(u, v, z, sx, sy) { const [wx, wy] = iso(u, v); return { x: sx - wx * z, y: sy - wy * z, z }; }
// 17-07：镜头拉近（对标疯狂水世界一进来就是家门口）：起始 1.35、双指 0.9～2.2；对着田中心偏下
export const CAM_Z = { home: 1.35, min: 0.9, max: 2.2 };
const clampZ = (z) => Math.max(CAM_Z.min, Math.min(CAM_Z.max, z));
/** 17-09：起始画面能放地块的区域（右边让出按钮列、上面让出顶栏 + 跑马灯、下面让出任务条） */
export function homeRect(view) { const nb = navRect(view).y; return { x0: 8, x1: view.w - sideW - 4, y0: view.safe.top + 122, y1: nb - 46 - 12 - 6 }; }
/** 17-09：对准已开地块的中心（开得多了自然就是整块田中心），全部地块完整放进 homeRect；放不下才降 z（最低 1.1） */
function homeCam(view, plots = S()?.plots) {
  const a = mapArea(view);
  if (!plots || !plots.length) return camFor(2.7, 2.9, CAM_Z.home, a.cx, a.cy);
  let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
  for (const p of plots) for (const [du, dv] of [[0, 0], [1, 0], [0, 1], [1, 1]]) { const [wx, wy] = iso(p.x + du, p.y + dv); x0 = Math.min(x0, wx); x1 = Math.max(x1, wx); y0 = Math.min(y0, wy); y1 = Math.max(y1, wy); }
  y0 -= TW * 0.35; // 地上的菜 / 果树往上冒一点
  const R = homeRect(view), z = Math.max(1.1, Math.min(CAM_Z.home, (R.x1 - R.x0) / (x1 - x0), (R.y1 - R.y0) / (y1 - y0)));
  return { x: (R.x0 + R.x1) / 2 - ((x0 + x1) / 2) * z, y: (R.y0 + R.y1) / 2 - ((y0 + y1) / 2) * z, z };
}
function clampCam(view) {
  cam.z = clampZ(cam.z);
  const [u, v] = toWorld(view.w / 2, (mapArea(view).top + mapArea(view).bot) / 2);
  // 14-01：右边多留一列按钮宽（加上下顶栏 / 底栏），任何楼都能拖到不被按钮挡住的地方
  const ex = sideW / (TW * cam.z); // 一列按钮宽换成格子数
  const cu = Math.max(ISLAND.u0 + 1 - ex, Math.min(ISLAND.u1 - 1 + ex, u)), cv = Math.max(ISLAND.v0 + 1 - ex, Math.min(ISLAND.v1 - 1 + ex, v));
  if (cu !== u || cv !== v) { const [ax, ay] = iso(u, v), [bx, by] = iso(cu, cv); cam.x += (ax - bx) * cam.z; cam.y += (ay - by) * cam.z; }
}
function animCam(to, dur = 320) { camAnim = { from: { ...cam }, to, at: T(), dur }; requestDraw(); }

// ——— 面板 ———
const api = {
  get state() { return S(); },
  now,
  close: () => closePanel(),
  open: (name, params) => openPanel(name, params),
  confirm: (o) => { confirmBox = o; requestDraw(); },
  changed: (what) => game.changed(what),
  toScreen, iso, cam,
  view: null,
  get topPos() { return topPos; },
};
export function openPanel(name, params = {}) {
  const p = panels.get(name); if (!p) return false;
  if (!panel) camSaved = { ...cam };
  panel = { name, p, params }; sfx('panel');
  if (p.enter) p.enter(params, api);
  const f = p.focus && p.focus(api, params);
  if (f && api.view) { const v = api.view; animCam(camFor(f.u, f.v, f.z || 1.5, v.w / 2, v.h * (f.sy || 0.3))); }
  requestDraw();
  return true;
}
export function closePanel() {
  closeStationPicker();
  if (!panel) return;
  if (panel.p.exit) panel.p.exit();
  panel = null;
  if (camSaved) { animCam(camSaved); camSaved = null; }
  requestDraw();
}
export const currentPanel = () => (panel ? panel.name : '');

// ——— 地图底 ———
function occupied(u, v) {
  if (u > 0.8 && u < 4.2 && v > -0.2 && v < 4.2) return true;
  for (const k of ['store', 'kitchen']) { const b = LAYOUT[k]; if (Math.abs(u - b.u) < 1.2 && Math.abs(v - b.v) < 1.2) return true; }
  const o = LAYOUT.orders; if (Math.abs(u - o.u) < 0.6 && Math.abs(v - o.v) < 0.6) return true;
  if (ISLAND.v0 < -4) for (const w of Object.values(LAYOUT.workshops)) if (Math.abs(u - w.u) < 1 && Math.abs(v - w.v) < 1) return true;
  return LAYOUT.houses.some(([hu, hv]) => Math.abs(u - hu) < 0.6 && Math.abs(v - hv) < 0.6);
}
function buildIsland(dpr) {
  setIslandTop(WS.workshopOpen(S()), Math.max(0, Math.min(3, (S().wild?.chapterDone || 0) - 2)));
  const d = Math.min(3, dpr * 1.6), key = [d, ISLAND.u0, ISLAND.v0, ISLAND.u1, ISLAND.v1].join(':');
  if (islandCv && islandKey === key) return;
  const [x0] = iso(ISLAND.u0, ISLAND.v1), [x1] = iso(ISLAND.u1, ISLAND.v0), [, y0] = iso(ISLAND.u0, ISLAND.v0), [, y1] = iso(ISLAND.u1, ISLAND.v1);
  const pad = 8, W = x1 - x0 + pad * 2, H = y1 - y0 + TW * 0.4 + pad * 2;
  const cv = mk(W * d, H * d); if (!cv) return; const g = cv.getContext('2d'); g.scale(d, d);
  const uc = (ISLAND.u0 + ISLAND.u1) / 2, vc = (ISLAND.v0 + ISLAND.v1) / 2, [cx, cy] = iso(uc, vc);
  g.translate(-x0 + pad, -y0 + pad);
  drawIsland(g, cx, cy, TW, 0, { cols: ISLAND.u1 - ISLAND.u0, rows: ISLAND.v1 - ISLAND.v0, skip: (lu, lv) => occupied(lu + uc, lv + vc) });
  islandCv = { cv, x: x0 - pad, y: y0 - pad, w: W, h: H }; islandKey = key;
}
function buildWaste(dpr) {
  if (wasteCv) return;
  const d = Math.min(2, dpr), N = 320;
  const cv = mk(N * d, N * d); if (!cv) return;
  wasteCv = { cv, d, N };
  const g = cv.getContext('2d'); g.scale(d, d);
  drawWaste(g, N / 2, N / 2, TW, 0, { w: N, h: N, seed: 42, wrap: true });
}
function mk(w, h) { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(Math.ceil(w), Math.ceil(h)); if (typeof document === 'undefined') return null; const c = document.createElement('canvas'); c.width = Math.ceil(w); c.height = Math.ceil(h); return c; }

// ——— 居民 ———
// 13-02：上阵的英雄也在农场里走来走去（走路 4 帧；站着第 0 帧 + 呼吸）
let heroWalk = [];
const pickWay = (w) => { let to, k = 0; do { to = WAYS[Math.floor(Math.random() * WAYS.length)]; } while (k++ < 12 && (Math.hypot(to[0] - w.u, to[1] - w.v) < 0.5 || Math.hypot(to[0] - w.u, to[1] - w.v) > 3.5)); return [to[0] + 0.25, to[1] + 0.25]; };
function syncNpcs() {
  if (!npcs.length) wantFrames(['vl.villager_a_walk', 'vl.villager_a_work', 'vl.villager_b_walk', 'vl.villager_b_work', 'vl.villager_c_walk', 'vl.villager_c_work']);
  heroWalk = syncWalkers(heroWalk, (S().team || []).map((m) => m.hero).filter((id) => cfg.hero[id]).slice(0, 5), (i) => { const w = WAYS[(i * 3 + 2) % WAYS.length]; return [w[0] + 0.25, w[1] + 0.25]; }, pickWay);
  const n = Math.min(8, popView(S()).residents);
  while (npcs.length < n) { const w = WAYS[(npcs.length * 5) % WAYS.length]; npcs.push({ u: w[0], v: w[1], to: null, mode: 'idle', until: T() + 400 + npcs.length * 700, c: npcs.length % 3, dir: 1, fx: 0 }); }
  if (npcs.length > n) npcs.length = n;
}
function stepNpcs(dt) {
  stepWalkers(heroWalk, dt);
  const t = T();
  for (const p of npcs) {
    if (p.mode === 'walk') {
      const du = p.to[0] - p.u, dv = p.to[1] - p.v, d = Math.hypot(du, dv), step = 0.65 * dt / 1000;
      if (d <= step) {
        p.u = p.to[0]; p.v = p.to[1];
        const hoe = p.to[2] && Math.random() < 0.6;
        p.mode = hoe ? 'hoe' : 'idle'; p.until = t + (hoe ? 2600 : 900 + Math.random() * 1800);
      } else { p.u += (du / d) * step; p.v += (dv / d) * step; const sx = du - dv; if (Math.abs(sx) > 0.01) p.dir = sx > 0 ? 1 : -1; }
    } else if (t > p.until) {
      let w; do { w = WAYS[Math.floor(Math.random() * WAYS.length)]; } while (Math.hypot(w[0] - p.u, w[1] - p.v) < 0.5 || Math.hypot(w[0] - p.u, w[1] - p.v) > 4.5);
      p.to = w; p.mode = 'walk';
    }
  }
}

// ——— 点地图 ———
function plotAt(u, v) { return S().plots.find((p) => u >= p.x && u < p.x + 1 && v >= p.y && v < p.y + 1) || null; }
function buildingRects() {
  const s = S(), out = [];
  const add = (key, kind, u, v, size, id) => { const a = artInfo(id); if (!a) return; const [x, y] = toScreen(u, v), k = (size / a.size) * cam.z; out.push({ key, kind, u, v, x: x - a.ax * k * 0.8, y: y - a.ay * k * 0.9, w: a.w * k * 0.8, h: a.ay * k * 0.9 + (a.h - a.ay) * k * 0.4 }); };
  add('store', 'store', LAYOUT.store.u, LAYOUT.store.v, 128, bldId('bld.store', s.store.lv || 0));
  if (s.kitchen.built) add('kitchen', 'kitchen', LAYOUT.kitchen.u, LAYOUT.kitchen.v, 128, bldId('bld.kitchen', s.kitchen.lv || 0));
  add('orders', 'orders', LAYOUT.orders.u, LAYOUT.orders.v, LAYOUT.orders.size, ordersArt(s));
  if (boardShown(s)) add('board', 'board', LAYOUT.board.u, LAYOUT.board.v, LAYOUT.board.size, 'bld.board');
  if (AN.animalsOpen(s)) { for (const [id, pos] of Object.entries(LAYOUT.pens)) add(id, id, pos.u, pos.v, LAYOUT.penSize, s.pens && s.pens[id] ? `bld.${id}` : 'bld.pen.empty'); add('feedmill', 'feedmill', LAYOUT.feedmill.u, LAYOUT.feedmill.v, LAYOUT.feedmill.size, 'bld.feedmill'); }
  if (s.ws && WS.workshopOpen(s)) for (const [id, w] of Object.entries(LAYOUT.workshops)) add(id, id, w.u, w.v, s.ws[id] ? LAYOUT.wsSize : 84, s.ws[id] ? bldId(`bld.${id}`, s.ws[id].lv || 0) : 'bld.pen.empty');
  for (let i = 0; i < Math.min(s.houses, LAYOUT.houses.length); i++) add('house' + i, 'house', LAYOUT.houses[i][0], LAYOUT.houses[i][1], 72, 'bld.house');
  if (GW.farmhouseOpen(s)) add('farmhouse', 'farmhouse', LAYOUT.farmhouse.u, LAYOUT.farmhouse.v, LAYOUT.farmhouse.size, fhArt(s));
  if (GA.pondOpen(s)) add('pond', 'pond', LAYOUT.pond.u, LAYOUT.pond.v, LAYOUT.pond.size, 'bld.pond');
  if (GA.cartOpen(s)) add('cart', 'cart', LAYOUT.cart.u, LAYOUT.cart.v, LAYOUT.cart.size, 'bld.cart');
  return out.sort((a, b) => b.u + b.v - (a.u + a.v));
}
function tapMap(sx, sy) {
  const s = S(), t = now();
  const [u, v] = toWorld(sx, sy);
  const p = plotAt(u, v);
  if (p) return tapPlot(p, t);
  const info = F.nextPlotInfo(s);
  if (info && showExpand(info) && u >= info.x && u < info.x + 1 && v >= info.y && v < info.y + 1) return tapExpand(info);
  if (needBang && npcs[needBang.i]) { const n = npcs[needBang.i], [nx, ny] = toScreen(n.u, n.v); if (Math.abs(sx - nx) < 22 * cam.z + 8 && sy < ny + 6 && sy > ny - 60 * cam.z) { openPanel('needs'); return; } } // 13-10：点头上有「!」的居民
  const b = buildingRects().find((r) => sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h);
  if (b) { const jk = jobKeyOf(b.key), job = jk && CN.jobOf(s, jk); bounce.set(b.key, T()); setTimeout(() => (job && job.end > now() ? openPanel('speed', { key: jk }) : openPanel(BUILDING_PANEL[b.kind], { kind: b.kind })), 160); requestDraw(); }
}
function tapPlot(p, t) {
  const s = S();
  F.settlePlot(p, t);
  if (p.tree) return tapTree(p, t); // 13-05：果树在田里
  if (!p.crop) return openPanel('seeds', { plotId: p.id });
  if (F.needsWater(p)) { const r = F.water(s, p.id, t); if (r.ok) game.changed('water'); return; }
  if (F.isMature(p)) { const r = F.harvest(s, p.id, t); if (r.ok) game.changed('harvest'); return; }
  timerTip.plotId = p.id; timerTip.until = T() + 2500; requestDraw();
}
/** 点果树：熟了就收（飞果子）；没熟问要不要砍掉（不退树苗钱） */
function tapTree(p, t) {
  const s = S();
  if (TR.treeRipe(p, t)) {
    const n = TR.harvestTree(s, p.id, t);
    if (n > 0) { const [x, y] = toScreen(...plotCenter(p)); flyText(`+${n}`, x, y - 60 * cam.z, { icon: `crop.${p.tree}`, size: 22 }); sfx('pop', 8); game.changed('tree'); }
    else toast('仓库满了', { color: 'red', icon: 'icon.store' });
    return;
  }
  const st = TR.treeState(p, t), name = TR.TREES()[p.tree]?.name;
  confirmBox = { title: '砍掉这棵树', text: `${name || '果树'}${st && st.next ? `\n${fmtTime(st.next - t)} 后结果` : ''}\n砍掉不退树苗钱`, ok: '砍掉', okColor: 'red', onOk: () => { const r = TR.chopTree(S(), p.id); if (r.ok) { sfx('build'); game.changed('tree'); } } };
  requestDraw();
}
/** 13-05 铲掉（设计11 二点五节）：长着、没熟的地。2 分钟内直接铲、飞「+1」种子；超过弹确认框 */
function doUproot(p) {
  const s = S(), t = now(), refund = F.uprootRefund(p, t), crop = p.crop;
  const go = () => {
    const r = F.uproot(S(), p.id, now()); if (!r.ok) return;
    const [x, y] = toScreen(...plotCenter(p)); bounce.set('plot' + p.id, T());
    if (r.seed) flyText('+1', x, y - 30 * cam.z, { icon: `seed.${r.seed}`, size: 20 });
    sfx('pop', 3); timerTip.until = 0; game.changed('uproot');
  };
  if (refund) return go();
  confirmBox = { title: '铲掉', text: `${cfg.crop[crop]?.name || ''}\n铲掉不退种子`, ok: '铲掉', okColor: 'red', onOk: go };
  requestDraw();
}
const showExpand = (info) => info && (info.reason === null || info.reason === 'gold');
function tapExpand(info) {
  if (!info.can) { toast('金币不够', { color: 'red', icon: 'coin' }); return; }
  confirmBox = { title: '扩地', text: `花 ${fmtNum(info.price)} 金币\n再开一块地？`, ok: '扩地', okIcon: 'coin', onOk: () => { const r = F.expand(S(), now()); if (r.ok) game.changed('expand'); else if (r.reason === 'gold') toast('金币不够', { color: 'red', icon: 'coin' }); } };
  requestDraw();
}

/** 小铲子（代码画，铲掉按钮用） */
function drawShovel(ctx, x, y, s) {
  ctx.save(); ctx.translate(x, y); ctx.rotate(-0.7); const k = s / 15;
  ctx.fillStyle = '#8a5a2a'; ctx.fillRect(-1.5 * k, -12 * k, 3 * k, 13 * k); ctx.fillRect(-4 * k, -13 * k, 8 * k, 2.5 * k);
  ctx.beginPath(); ctx.moveTo(-5 * k, 1 * k); ctx.lineTo(5 * k, 1 * k); ctx.lineTo(4 * k, 8 * k); ctx.quadraticCurveTo(0, 13 * k, -4 * k, 8 * k); ctx.closePath(); ctx.fillStyle = '#b8c4d0'; ctx.fill(); ctx.strokeStyle = '#4a5560'; ctx.lineWidth = 1.2 * k; ctx.stroke();
  ctx.restore();
}

// ——— 事件（飞字等）———
let needBang = null;
let topPos = { gold: [80, 70], exp: [120, 40], pop: [160, 70], store: [0, 0] };
const builtPop = new Map();   // 新建的建筑：从地里长出来
const lvQueue = [];          // 升级弹窗排队
let questFlash = 0;
let combo = { n: 0, start: 0 }; // 一键收菜连击
let menuOpen = false;          // 点头像：小菜单（声音开关）
let offline = null;            // 离线回来弹窗：offlineReport 的结果
let offlineChecked = false;
let migChecked = false;
let notes = undefined; // 11-02 更新说明弹窗：undefined 还没查、null 没有 / 看过了
function onEvt(name, fn) { bus.on(name, fn); offs.push(() => bus.off(name, fn)); }
function plotScreen(id) { const p = F.getPlot(S(), id); if (!p) return null; const [u, v] = plotCenter(p); return toScreen(u, v); }
function storeScreen() { const [x, y] = toScreen(LAYOUT.store.u, LAYOUT.store.v); return [x, y - 60 * cam.z]; }
function hookEvents() {
  // 收菜：一块一块收就一个作物 + 一个经验飞字；一键收菜（同一下收了好几块）作物一个隔 60ms 飞仓库、出「×N」，
  // 经验合成一个大的「★+总数」在连击结束时从「×N」下面飞向经验条（验收 2-05 必须改 2）
  let batch = [];
  const flush = () => {
    const list = batch; batch = []; if (!list.length) return;
    const t = T(), [sx, sy] = storeScreen();
    if (list.length > 1) combo = { n: list.length, start: t };
    list.forEach((d, k) => {
      const ps = plotScreen(d.plotId); if (!ps) return;
      setTimeout(() => sfx('pop', k), k * 60);
      flyText(`+${d.n}`, ps[0], ps[1] - 26, { icon: `crop.${d.crop}`, to: { x: sx, y: sy }, size: 20, dur: 900, delay: k * 60 });
    });
    const exp = list.reduce((a, d) => a + d.exp, 0);
    if (list.length === 1) { const ps = plotScreen(list[0].plotId); if (ps) flyText(`+${fmtNum(exp)}`, ps[0] + 8, ps[1] - 40, { icon: 'exp', color: '#9ff3ff', to: { x: topPos.exp[0], y: topPos.exp[1] }, delay: 150, dur: 900 }); }
    else { const v = api.view || { w: 390, h: 844 }; flyText(`+${fmtNum(exp)}`, v.w / 2, v.h * 0.36 + 46, { icon: 'exp', color: '#9ff3ff', to: { x: topPos.exp[0], y: topPos.exp[1] }, delay: list.length * 60 + 250, dur: 1000, size: 28 }); }
  };
  onEvt('harvested', (d) => { if (!batch.length) Promise.resolve().then(flush); batch.push(d); });
  onEvt('watered', (d) => { sfx('water'); const ps = plotScreen(d.plotId); if (ps) flyText(' ', ps[0], ps[1] - 30, { icon: 'drop', dur: 600, size: 18 }); });
  onEvt('planted', (d) => { sfx('plant'); const ps = plotScreen(d.plotId); if (ps) flyText(`-${cfg.crop[d.crop].seed}`, ps[0], ps[1] - 20, { icon: 'coin', color: '#ffd0c0', dur: 700, size: 15 }); });
  onEvt('storeFull', () => { toast('仓库满了', { color: 'red', icon: 'store' }); const [x, y] = storeScreen(); flyText(' ', x, y, { icon: 'store', dur: 800, size: 24 }); });
  onEvt('plotAdded', (d) => { popIn.set(d.plotId, T()); requestDraw(); });
  onEvt('built', (d) => {
    const key = d.kind === 'house' ? 'house' + (d.count - 1) : d.kind;
    const pos = d.kind === 'house' ? LAYOUT.houses[d.count - 1] : [LAYOUT.kitchen.u, LAYOUT.kitchen.v];
    if (!pos) return;
    builtPop.set(key, T());
    if (api.view) { const v = api.view, a = mapArea(v); setTimeout(() => animCam(camFor(pos[0], pos[1], cam.z, v.w / 2, a.cy)), 340); }
    if (d.kind === 'house') setTimeout(() => { const [x, y] = toScreen(pos[0], pos[1]); flyText(`+${cfg.buildings.house.pop}`, x, y - 50, { icon: 'pop', to: { x: topPos.pop[0], y: topPos.pop[1] }, dur: 1100 }); }, 700);
  });
  onEvt('levelUp', (d) => { lvQueue.push({ ...d, at: 0 }); requestDraw(); });
  onEvt('orderDone', () => sfx('cash'));
  onEvt('sold', () => sfx('coin'));
  onEvt('questClaim', () => sfx('claim'));
  onEvt('cooked', () => sfx('pop', 4));
  onEvt('built', () => sfx('build'));
  onEvt('storeUp', () => sfx('build'));
  onEvt('kitchenUp', () => sfx('build'));
  onEvt('plotAdded', () => sfx('unlock')); // 13-01
  onEvt('tickets', (d) => { if (d && d.n > 0) sfx('ticket'); });
  onEvt('questDone', () => { questFlash = T(); requestDraw(); });
  onEvt('gold', () => { pulse.gold = T(); });
  onEvt('exp', () => { pulse.exp = T(); });
}

// ——— 画 ———
function drawGround(ctx, view, ta) {
  const s = S();
  // 枯荒地：花纹铺满屏幕
  buildWaste(view.dpr);
  if (wasteCv && (!wastePat || patCtx !== ctx)) {
    wastePat = ctx.createPattern(wasteCv.cv, 'repeat'); patCtx = ctx;
  }
  ctx.save();
  ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  if (wastePat && wastePat.setTransform && typeof DOMMatrix !== 'undefined') wastePat.setTransform(new DOMMatrix().scale(1 / wasteCv.d));
  const [ax, ay] = [-cam.x / cam.z, -cam.y / cam.z];
  ctx.fillStyle = wastePat || '#7a6e5e'; ctx.fillRect(ax, ay, view.w / cam.z, view.h / cam.z);
  { // 13-06：出图的农场荒地（中间空着放绿岛），按岛的中心摆、盖过岛一圈
    const im = bgImage('farm');
    if (im) { const [cx, cy] = iso((ISLAND.u0 + ISLAND.u1) / 2, (ISLAND.v0 + ISLAND.v1) / 2), [x0] = iso(ISLAND.u0, ISLAND.v1), [x1] = iso(ISLAND.u1, ISLAND.v0), w = (x1 - x0) * 1.9, h = w * im.height / im.width; ctx.drawImage(im, cx - w / 2, cy - h / 2, w, h); }
  }
  // 绿岛
  buildIsland(view.dpr);
  if (islandCv) ctx.drawImage(islandCv.cv, islandCv.x, islandCv.y, islandCv.w, islandCv.h);
  // 果园岛 + 木桥（20 级）
  // 地块（平的，先画）
  for (const p of s.plots) {
    const [u, v] = plotCenter(p), [x, y] = iso(u, v);
    const pi = popIn.get(p.id), k = pi ? Math.min(1, (T() - pi) / 450) : 1;
    if (pi && k >= 1) popIn.delete(p.id);
    const sc = k < 1 ? 0.4 + 0.6 * k + Math.sin(k * Math.PI) * 0.15 : 1;
    drawArt(ctx, F.isWet(p) ? 'plot.wet' : 'plot', x, y, TW * sc);
  }
  // 扩地虚线
  const info = F.nextPlotInfo(s);
  if (showExpand(info)) { const [x, y] = iso(info.x + 0.5, info.y + 0.5); drawArt(ctx, 'plot.expand', x, y, TW); }
  // 选中的地块（种子面板）
  if (panel && panel.name === 'seeds') {
    const p = F.getPlot(s, panel.params.plotId);
    if (p) { const [x, y] = iso(...plotCenter(p)); ctx.save(); ctx.shadowColor = '#fff59a'; ctx.shadowBlur = 10; ctx.beginPath(); ctx.moveTo(x, y - 17); ctx.lineTo(x + 33, y); ctx.lineTo(x, y + 17); ctx.lineTo(x - 33, y); ctx.closePath(); ctx.setLineDash([6, 4]); ctx.lineDashOffset = -(ta / 60) % 10; ctx.strokeStyle = '#fff36b'; ctx.lineWidth = 3; ctx.stroke(); ctx.restore(); }
  }
  ctx.restore();
}
function drawObjects(ctx, view, ta, t) {
  const s = S(), list = [];
  const own = s === game.state; // 串门画别人家时不算需求 / 鱼塘（别动别人的存档）
  needBang = own && npcs.length && ND.needsRedDot(s, t) ? { i: 0, c: npcs[0].c } : null;
  for (const p of s.plots) if (p.tree) { // 13-05：果树画在地里
    const [u, v] = plotCenter(p), art = TR.treeArt(p, t), ripe = TR.treeRipe(p, t);
    list.push([u + v, () => { const [x, y] = iso(u, v); drawArt(ctx, art, x, y + 4, TW * 0.72, { rot: ripe ? cropSway(ta, x) * 0.5 : 0 }); }]);
  }
  for (const p of s.plots) {
    const art = F.plotArt(p); if (!art) continue;
    const [u, v] = plotCenter(p);
    list.push([u + v, () => {
      const [x, y] = iso(u, v);
      if (p.stage === 3) {
        drawArt(ctx, art, x, y, TW, { rot: cropSway(ta, x) });
        const k = cropSparkle(ta, x, y); if (k) drawArt(ctx, 'fx.sparkle', x + TW * 0.15, y - TW * 0.48, TW * 0.4, { alpha: k });
      } else drawArt(ctx, art, x, y, TW);
    }]);
  }
  const bld = (key, u, v, size, id, smoke) => list.push([u + v + 0.01, () => {
    const [x, y] = iso(u, v), b = bounce.get(key);
    let k = 0; if (b) { k = (T() - b) / 260; if (k >= 1) { bounce.delete(key); k = 0; } }
    const bp = builtPop.get(key); let g = 1; if (bp) { const q = (T() - bp) / 600; if (q >= 1) builtPop.delete(key); else g = q < 0.7 ? (q / 0.7) * 1.08 : 1.08 - (q - 0.7) / 0.3 * 0.08; }
    ctx.save(); ctx.translate(x, y); ctx.scale(g * (1 - Math.sin(k * Math.PI) * 0.04), g * (1 + Math.sin(k * Math.PI) * 0.08));
    drawArt(ctx, id, 0, 0, size); ctx.restore();
    if (smoke) { const a = artInfo(id); if (a && a.smoke) drawSmoke(ctx, x, y, size, ta, a.smoke); }
  }]);
  bld('store', LAYOUT.store.u, LAYOUT.store.v, 128, bldId('bld.store', s.store?.lv || 0));
  if (s.kitchen?.built) bld('kitchen', LAYOUT.kitchen.u, LAYOUT.kitchen.v, 128, bldId('bld.kitchen', s.kitchen?.lv || 0), true);
  bld('orders', LAYOUT.orders.u, LAYOUT.orders.v, LAYOUT.orders.size, ordersArt(s));
  if (boardShown(s)) bld('board', LAYOUT.board.u, LAYOUT.board.v, LAYOUT.board.size, 'bld.board');
  if (s.lv && AN.animalsOpen(s)) { // 8-04 动物房子 + 饲料机（没建的画虚线框）
    for (const [id, pos] of Object.entries(LAYOUT.pens)) {
      const built = s.pens && s.pens[id];
      bld(id, pos.u, pos.v, LAYOUT.penSize, built ? `bld.${id}` : 'bld.pen.empty');
      if (built) for (let i = 0; i < built.n; i++) { const ph = (ta / 1000 + i * 2.3 + id.length) * 0.35, du = Math.sin(ph) * 0.32 + (i % 2 ? 0.12 : -0.08), dv = Math.cos(ph * 0.8 + i) * 0.22 + 0.15, walk = Math.floor(ta / 300 + i) % 2;
        list.push([pos.u + du + pos.v + dv + 0.03, () => { const [x, y] = iso(pos.u + du, pos.v + dv); drawArt(ctx, `animal.${PEN_ANIMAL[id]}.${walk}`, x, y, 26, { flip: Math.cos(ph) > 0 }); }]); }
    }
    bld('feedmill', LAYOUT.feedmill.u, LAYOUT.feedmill.v, LAYOUT.feedmill.size, s.farm2?.feedmill?.built ? 'bld.feedmill' : 'bld.pen.empty');
  }
  if (s.lv && s.ws && WS.workshopOpen(s)) for (const [id, w] of Object.entries(LAYOUT.workshops)) bld(id, w.u, w.v, s.ws[id] ? LAYOUT.wsSize : 84, s.ws[id] ? bldId(`bld.${id}`, s.ws[id].lv || 0) : 'bld.pen.empty', true);
  for (let i = 0; i < Math.min(s.houses || 0, LAYOUT.houses.length); i++) bld('house' + i, LAYOUT.houses[i][0], LAYOUT.houses[i][1], 72, 'bld.house');
  if (own && GW.farmhouseOpen(s)) bld('farmhouse', LAYOUT.farmhouse.u, LAYOUT.farmhouse.v, LAYOUT.farmhouse.size, fhArt(s));
  if (own && GA.pondOpen(s)) bld('pond', LAYOUT.pond.u, LAYOUT.pond.v, LAYOUT.pond.size, 'bld.pond');
  if (own && GA.cartOpen(s) && !GA.cartView(s, t).trip) bld('cart', LAYOUT.cart.u, LAYOUT.cart.v, LAYOUT.cart.size, 'bld.cart'); // 车出门了地上就空着
  for (const n of npcs) list.push([n.u + n.v + 0.02, () => {
    const [x, y] = iso(n.u, n.v), f = Math.floor(ta / (n.mode === 'hoe' ? 320 : 220)) % 2;
    // 13-06：出图的村民（走路 4 帧、干活 举锄 / 锄下 ×3 → 浇水 → 抱菜筐），没好用代码画
    const who = 'abc'[n.c % 3], walk = n.mode === 'walk', key = `vl.villager_${who}_${walk || n.mode === 'idle' ? 'walk' : 'work'}`;
    const fi = walk ? Math.floor(ta / 250) % 4 : n.mode === 'hoe' ? [0, 1, 0, 1, 0, 1, 2, 3][Math.floor(ta / 320) % 8] : 0;
    if (!drawFrame(ctx, key, fi, x, y, bodyScale(key, 32), { flip: n.dir < 0 })) drawArt(ctx, npcId(n.c, n.mode === 'walk' ? 'walk' : n.mode, f), x, y, 30, { flip: n.dir < 0 });
    if (needBang && n.c === needBang.c && n === npcs[needBang.i]) { const b = Math.abs(Math.sin(ta / 260)) * 3; ctx.save(); ctx.beginPath(); ctx.arc(x, y - 44 - b, 9, 0, Math.PI * 2); fs(ctx, '#ffd23f', '#7a4a08', 2); ctx.restore(); text(ctx, '!', x, y - 43 - b, { size: 14, color: '#7a3a06', stroke: null }); } // 13-10：有能交的需求，一个居民头上冒「!」
  }]);
  for (const w of heroWalk) list.push([w.u + w.v + 0.03, () => { const [x, y] = iso(w.u, w.v); ctx.save(); ctx.globalAlpha = 0.3; ell(ctx, x, y, 11, 3.5); fs(ctx, '#2a1a0a'); ctx.restore(); drawWalker(ctx, w, x, y, 40, ta); }]);
  list.sort((a, b) => a[0] - b[0]);
  ctx.save(); ctx.translate(cam.x, cam.y); ctx.scale(cam.z, cam.z);
  for (const [, f] of list) f();
  // 紫雾：绕绿岛一圈
  const [cx, cy] = iso((ISLAND.u0 + ISLAND.u1) / 2, (ISLAND.v0 + ISLAND.v1) / 2);
  const mf = (ISLAND.u1 - ISLAND.u0 + ISLAND.v1 - ISLAND.v0) / 18.2; drawMist(ctx, cx, cy + 12, TW, ta, { w: 720 * mf, h: 420 * mf });
  ctx.restore();
}
function drawBubbles(ctx, view, ta, t) {
  const s = S();
  ctx.save();
  ctx.beginPath(); ctx.rect(0, view.safe.top + 70, view.w, view.h); ctx.clip(); // 气泡不压顶栏（验收 2-04）
  // 缺水水滴
  for (const p of s.plots) if (p.crop && F.needsWater(p)) { const [x, y] = toScreen(...plotCenter(p)); const nz = Math.min(TW * cam.z, 72); drawArt(ctx, 'plot.need', x, y - plotNeedBob(ta, nz), nz); } // 17-07：拉近后别太大
  // 点了长着的地：剩多久
  if (timerTip.until > T()) {
    const p = F.getPlot(s, timerTip.plotId);
    const ms = p && F.msLeft(p, t);
    if (ms !== null && ms !== undefined) {
      const [x, y] = toScreen(...plotCenter(p)); pill(ctx, { x: x - 40, y: y - 62 * cam.z, h: 24, icon: 'clock', text: fmtTime(ms), w: 86 });
      if (p.crop && !F.isMature(p)) { // 13-05：小铲子按钮（不写字）
        const bx = x + 52, by = y - 50 * cam.z; ctx.save(); ctx.beginPath(); ctx.arc(bx, by, 17, 0, Math.PI * 2); fs(ctx, '#f0e6d0', '#5a3a1a', 2.5); ctx.restore(); drawShovel(ctx, bx, by, 15);
        ui.hit('uproot', { x: bx - 20, y: by - 20, w: 40, h: 40 }, () => doUproot(p)); if (GD.mainDone(s) && !(s.guide?.seen || {}).uproot) GD.guideUi(s, 'uproot', t); // 第一次看到小铲子
      }
    }
  }
  // 建筑气泡：订单板能交几张、厨房做好了
  const pin = (u, v, size, draw) => { const [x, y] = toScreen(u, v); const a = artInfo('bld.orders'); const bob = Math.sin(ta / 380) * 3; drawArt(ctx, 'fx.pin', x, y - size * 0.95 * cam.z + bob, 40); draw(x, y - size * 0.95 * cam.z + bob - 31); };
  const nOrd = deliverableCount(s);
  if (nOrd > 0) pin(LAYOUT.orders.u, LAYOUT.orders.v, LAYOUT.orders.size, (x, y) => text(ctx, String(nOrd), x, y + 1, { size: 18, color: '#1f5fbf', stroke: null }));
  if (s.kitchen.built) { const done = queueView(s, t).find((q) => q.done); if (done) pin(LAYOUT.kitchen.u, LAYOUT.kitchen.v, 96, (x, y) => drawArt(ctx, done.art, x, y, 24)); }
  if (AN.animalsOpen(s)) {
    for (const id of Object.keys(LAYOUT.pens)) { const v = AN.penView(s, id, t); if (v.built && v.ready) pin(LAYOUT.pens[id].u, LAYOUT.pens[id].v, 70, (x, y) => drawArt(ctx, v.product.item ? `item.${v.product.item}` : 'item.essence', x, y, 24)); }
    const fm = s.farm2?.feedmill; if (fm?.built && fm.queue.some((q) => q.end <= t)) pin(LAYOUT.feedmill.u, LAYOUT.feedmill.v, 70, (x, y) => drawArt(ctx, 'item.feed', x, y, 24));
  }
  if (s.ws && WS.workshopOpen(s)) for (const [id, w] of Object.entries(LAYOUT.workshops)) { const x = s.ws[id]; const r = x && x.queue.find((q) => q.end <= t); if (r) { const out = cfg.workshops.workshops[id].recipes.find((y) => y.id === r.r)?.out; pin(w.u, w.v, 90, (px, py) => drawArt(ctx, cfg.workshops.goods?.[out]?.art || `item.${out}`, px, py, 24)); } }
  // 13-10：鱼塘有鱼、拾荒车回来了
  if (GA.pondOpen(s)) { const pv = GA.pondView(s, t); if (pv.fish > 0) pin(LAYOUT.pond.u, LAYOUT.pond.v, 64, (x, y) => { drawArt(ctx, 'item.fish', x, y, 24); if (pv.full) redDot(ctx, x + 14, y - 14, 6); }); }
  if (GA.cartOpen(s)) { const cv = GA.cartView(s, t); if (cv.trip && cv.trip.back) pin(LAYOUT.cart.u, LAYOUT.cart.v, 60, (x, y) => drawArt(ctx, 'item.wood', x, y, 24)); else if (cv.trip) { const [x, y] = toScreen(LAYOUT.cart.u, LAYOUT.cart.v); pill(ctx, { x: x - 36, y: y - 20 * cam.z, h: 20, icon: 'clock', text: fmtTime(cv.trip.left), w: 72 }); } }
  // 13-10：建造中的建筑：脚手架 + 倒计时（点了开加速）
  for (const j of CN.jobsView(s, t)) { const pos = jobPos(j.key, s); if (!pos) continue; const [x, y] = toScreen(pos.u, pos.v); drawScaffold(ctx, x, y, pos.size * cam.z, ta); pill(ctx, { x: x - 44, y: y - pos.size * 0.9 * cam.z - 12, h: 24, icon: 'item.hourglass', text: fmtTime(j.left), w: 88 }); }
  // 13-05：果树熟了头上冒果子（跟作物一样）
  for (const p of s.plots) if (p.tree && TR.treeRipe(p, t)) { const [u, v] = plotCenter(p); pin(u, v, 62, (px, py) => drawArt(ctx, `crop.${p.tree}`, px, py, 24)); }
  // 扩地价格牌
  const info = F.nextPlotInfo(s);
  if (showExpand(info)) {
    const [x, y] = toScreen(info.x + 0.5, info.y + 0.5);
    pill(ctx, { x: x - 30, y: y + 8 * cam.z, h: 20, icon: 'coin', text: fmtNum(info.price), color: info.can ? '#fff' : '#ff8a80', w: 62 });
    if (!info.can) text(ctx, `还差 ${fmtNum(info.price - s.gold)}`, x + 4, y + 8 * cam.z + 31, { size: 12, color: '#ff8a80', lw: 3 }); // 设计05「差一点」
  }
  ctx.restore();
}
/** 13-10：建造队列 key → 地图上的位置（新建的小木屋 = 下一栋的位置） */
function jobPos(key, s) {
  if (key === 'kitchen') return { ...LAYOUT.kitchen, size: 110 }; if (key === 'store') return { ...LAYOUT.store, size: 110 };
  if (key === 'house') { const h = LAYOUT.houses[Math.min(LAYOUT.houses.length - 1, s.houses || 0)]; return h && { u: h[0], v: h[1], size: 72 }; }
  const m = /^(ws|pen):(.+)$/.exec(key); if (!m) return null;
  const p = m[1] === 'ws' ? LAYOUT.workshops[m[2]] : LAYOUT.pens[m[2]]; return p && { ...p, size: m[1] === 'ws' ? LAYOUT.wsSize : LAYOUT.penSize };
}
/** 脚手架：两根木杆 + 横档 + 斜撑，挡在建筑前面一半透明 */
function drawScaffold(ctx, x, y, size, ta) {
  const w = size * 0.7, h = size * 0.72, l = x - w / 2, top = y - h;
  ctx.save(); ctx.globalAlpha = 0.9; ctx.lineCap = 'round';
  ctx.strokeStyle = '#7a4a1e'; ctx.lineWidth = Math.max(2, size * 0.035);
  for (const px of [l, l + w / 2, l + w]) { ctx.beginPath(); ctx.moveTo(px, y); ctx.lineTo(px, top); ctx.stroke(); }
  ctx.strokeStyle = '#a8703a'; for (let k = 1; k <= 3; k++) { const yy = y - (h * k) / 3.4; ctx.beginPath(); ctx.moveTo(l - 3, yy); ctx.lineTo(l + w + 3, yy); ctx.stroke(); }
  ctx.strokeStyle = 'rgba(122,74,30,.8)'; ctx.lineWidth = Math.max(1.5, size * 0.022); ctx.beginPath(); ctx.moveTo(l, y); ctx.lineTo(l + w / 2, top + h * 0.3); ctx.moveTo(l + w / 2, y); ctx.lineTo(l + w, top + h * 0.3); ctx.stroke();
  // 一把锤子上下敲
  const k = Math.abs(Math.sin(ta / 220)), hx = l + w * 0.8, hy = top + h * 0.35;
  ctx.translate(hx, hy); ctx.rotate(-0.6 + k * 0.7); ctx.fillStyle = '#8a5a2a'; ctx.fillRect(-1.5, 0, 3, size * 0.16); ctx.fillStyle = '#9aa0b0'; ctx.fillRect(-size * 0.05, -size * 0.02, size * 0.1, size * 0.05);
  ctx.restore();
}
function drawTopBar(ctx, view) {
  const s = S(), top = view.safe.top + 4, ta = T();
  // 头像（方形带框）+ 星形等级
  drawArt(ctx, 'avatar.farmer', 38, top + 28, 54);
  ui.hit('avatar', { x: 10, y: top, w: 56, h: 56 }, () => { menuOpen = !menuOpen; requestDraw(); });
  drawArt(ctx, 'icon.levelstar', 14, top + 52, 30);
  text(ctx, String(s.lv), 14, top + 54, { size: 14, lw: 3 });
  // 名字 + 经验条
  const need = expNeed(s.lv), pe = Math.max(0, 1 - (ta - pulse.exp) / 300);
  text(ctx, s.name || '农场主', 74, top + 9, { size: 14, align: 'left', lw: 3, maxW: 120 });
  const bx = 74, by = top + 20, bw = 128, ex = Math.min(rollNum('exp', s.exp), need || s.exp), v = isMaxLv(s.lv) ? 1 : ex / need;
  const near = !isMaxLv(s.lv) && s.exp / need >= 0.9; // 设计05「差一点」：≥ 90% 发光跳动 + 再 N
  if (near) { ctx.save(); ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 8 + 6 * Math.sin(ta / 180); rr(ctx, bx - 1, by - 1, bw + 2, 16, 8); fs(ctx, 'rgba(255,226,90,.6)'); ctx.restore(); }
  const bump = near ? Math.abs(Math.sin(ta / 220)) * 2 : 0;
  bar(ctx, { x: bx, y: by - bump / 2, w: bw, h: 14 + pe * 2 + bump, v, color: near ? '#ffc21a' : '#ff9f1c' });
  text(ctx, isMaxLv(s.lv) ? '满级' : `${fmtNum(ex)}/${fmtNum(need)}`, bx + bw / 2, by + 7.5, { size: 11, lw: 2.5, maxW: bw - 6 });
  if (near) text(ctx, `再 ${fmtNum(need - s.exp)}`, bx + bw + 6, by + 7.5, { size: 13, align: 'left', color: '#ffe25a', lw: 3, maxW: view.capsule.x - bx - bw - 12 });
  topPos.exp = [bx + bw / 2, by + 7];
  // 金币、人口
  const pg = Math.max(0, 1 - (ta - pulse.gold) / 300);
  const g = pill(ctx, { x: 74, y: top + 40, h: 24 + pg * 3, icon: 'coin', text: fmtNum(rollNum('gold', s.gold)), w: 86 });
  topPos.gold = [g.x + 14, g.y + 12];
  const pv = popView(s);
  const pp = pill(ctx, { x: g.x + g.w + 8, y: top + 40, h: 24, icon: 'pop', text: `${pv.residents}/${pv.cap}` });
  topPos.pop = [pp.x + 14, pp.y + 12];
  // 13-10：钻石胶囊；金币胶囊点开点金
  const dp = pill(ctx, { x: pp.x + pp.w + 8, y: top + 40, h: 24, icon: 'icon.diamond', text: fmtNum(s.res?.diamond || 0), w: Math.min(80, (view.capsule ? view.capsule.x : view.w) - pp.x - pp.w - 16) });
  topPos.diamond = [dp.x + 14, dp.y + 12];
  // 16-01：「今天 N 人来过」+ 全服跑马灯（顶栏下面一行）
  if (s.lv >= 2 && !panel) { drawTodayVisits(ctx, ui, 74, top + 78, openPanel); drawMarquee(ctx, view, ui, top + 104, 74, view.w - 80); }
  ui.hit('goldPill', { x: g.x, y: g.y - 4, w: g.w, h: 32 }, () => openPanel('alchemy'));
  // 13-13：钻石胶囊点开商城钻石页；后面一个信封 = 邮箱（有没领的红点）
  if (hasScene('shop')) {
    ui.hit('diamondPill', { x: dp.x, y: dp.y - 4, w: dp.w, h: 32 }, () => goScene('shop', { tab: 'diamond' }));
    const mx = dp.x + dp.w + 6;
    if (mx + 30 <= view.w - 4) { drawArt(ctx, 'icon.mail', mx + 15, top + 52, 30); const md = !!mailRedDot(s, now()); if (md) redDot(ctx, mx + 27, top + 40, 6); if (md && mailDot === false) sfx('mail'); mailDot = md; ui.hit('mailBtn', { x: mx - 2, y: top + 34, w: 34, h: 34 }, () => goScene('shop', { mail: true })); } // 16-02：新邮件红点出现时响一次 mail
  }
}
let mailDot = null;
export function navItems() {
  const lv = S().lv;
  const tab = (text, ic, scene, feat) => { const need = featureLv(feat); const open = hasScene(scene) && lv >= need; return { text, icon: ic, scene, lock: !open, lockText: lv < need ? `${need}级` : '', need }; };
  const heroTab = tab('英雄', 'icon.hero', 'hero', 'tavern');
  if (!heroTab.lock) { const st = S(); heroTab.dot = Object.keys(st.heroes || {}).some((id) => heroDotFn(st, id)); } // 验收 4-03：按上阵算
  const frTab = tab('好友', 'icon.friends', 'friends', 'friends'); if (!frTab.lock) frTab.dot = (S().friends?.req || []).length > 0;
  return [{ text: '农场', icon: 'icon.farm', scene: 'farm' }, heroTab, tab('荒野', 'icon.wild', 'wild', 'wild'), frTab, tab('酒馆', 'icon.tavern', 'tavern', 'tavern')];
}
function drawHud(ctx, view, t) {
  const s = S();
  drawTopBar(ctx, view);
  const items = navItems();
  const nr = ui.nav(ctx, view, { items, sel: 0, onTap: (i) => { if (items[i].scene !== 'farm') goScene(items[i].scene); }, onLocked: (i) => { if (items[i].lockText) toast(`${items[i].need} 级开放`, { icon: 'lock' }); } });
  // 右边一列（胶囊下面）：七日、每日、世界、首充、商城……（14-01：做完的不画；最多 5 个，多的收进「更多」，点开往左排一行）
  { const list = [], tg = now(), add = (id, art, label, dot, onTap) => list.push({ id, art, label, dot, onTap });
    if (!DY.signinDone(s)) add('signinBtn', 'icon.calendar', '七日', DY.signinRedDot(s), () => openPanel('signin'));
    if (DY.dailyView(s, now()).open) add('dailyBtn', 'icon.daily', '每日', DY.dailyRedDot(s, now()), () => openPanel('daily'));
    if (hasFeature(s, 'alliance') && hasScene('world')) add('worldBtn', 'icon.world', '世界', false, () => goScene('world'));
    if (hasScene('shop')) { const fv = PD.firstView(s, tg), firstLeft = !fv.bought || fv.days.some((d) => d.state !== 'got'); if (firstLeft) add('firstBtn', 'icon.chest.gold', '首充', fv.bought && fv.days.some((d) => d.state === 'ready'), () => goScene('shop', { tab: 'first' })); add('shopBtn', 'icon.shop', '商城', shopRedDot(s, tg), () => goScene('shop', { tab: fv.bought ? 'gift' : 'first' })); }
    const MAXR = 5, col = list.length > MAXR ? list.slice(0, MAXR - 1) : list, more = list.length > MAXR ? list.slice(MAXR - 1) : [];
    const one = (b, x, y) => { ui.button(ctx, { id: b.id, x, y, w: 54, h: 54, icon: b.art, color: 'blue', onTap: () => { sideOpen = false; b.onTap(); } }); text(ctx, b.label, x + 27, y + 66, { size: 13, lw: 3 }); if (b.dot) redDot(ctx, x + 50, y + 2, 8); };
    let ry = view.safe.top + 86;
    col.forEach((b) => { one(b, view.w - 64, ry); ry += 84; });
    if (more.length) {
      ui.button(ctx, { id: 'moreBtn', x: view.w - 64, y: ry, w: 54, h: 54, icon: sideOpen ? 'icon.less' : 'icon.more', color: sideOpen ? 'yellow' : 'blue', onTap: () => { sideOpen = !sideOpen; requestDraw(); } });
      text(ctx, sideOpen ? '收起' : '更多', view.w - 37, ry + 66, { size: 13, lw: 3 }); if (!sideOpen && more.some((b) => b.dot)) redDot(ctx, view.w - 14, ry + 2, 8);
      if (sideOpen) more.forEach((b, k) => one(b, view.w - 64 - (k + 1) * 64, ry));
    }
    sideW = 74; }
  // 左边：建造（2 级开小木屋起）
  const canBuild = buildList(s).filter((b) => b.reason !== 'built' && b.reason !== 'max');
  const nJobs = CN.jobsView(s, t).length;
  if (hasFeature(s, 'house') && (canBuild.length || nJobs)) {
    const by = view.safe.top + 86;
    ui.button(ctx, { id: 'buildBtn', x: 10, y: by, w: 54, h: 54, icon: 'icon.build', color: 'yellow', onTap: () => openPanel('build') });
    text(ctx, '建造', 37, by + 66, { size: 13, lw: 3 });
    if (canBuild.some((b) => b.can)) redDot(ctx, 60, by + 2, 8);
  }
  // 13-10：居民今日需求（左边第二个）
  { const nv = ND.needsView(s, t); if (nv.total) { const ny = view.safe.top + 86 + 84; ui.button(ctx, { id: 'needsBtn', x: 10, y: ny, w: 54, h: 54, icon: 'icon.pop', color: 'yellow', onTap: () => openPanel('needs') }); text(ctx, `需求 ${nv.done}/${nv.total}`, 37, ny + 66, { size: 12, lw: 3 }); if (ND.needsRedDot(s, t)) redDot(ctx, 60, ny + 2, 8); } }
  drawQuest(ctx, view, nr.y);
  // 一键浇水 / 一键收菜（底栏上方右边，有地能浇 / 收才显示）
  let y = nr.y - 58, x = view.w - 12 - 128;
  if (F.canHarvestAny(s, t)) { ui.button(ctx, { id: 'harvestAll', x, y, w: 128, h: 46, text: '一键收菜', icon: 'crop.cabbage', color: 'green', size: 17, onTap: () => { const r = F.harvestAll(S(), now()); if (r.ok) game.changed('harvest'); } }); y -= 56; }
  if (F.canWaterAny(s, t)) ui.button(ctx, { id: 'waterAll', x, y, w: 128, h: 46, text: '一键浇水', icon: 'drop', color: 'blue', size: 17, onTap: () => { const r = F.waterAll(S(), now()); if (r.ok) game.changed('water'); } });
}


// ——— 左下任务条（设计04 第九节）———
let guide = null; // { u, v, until } 手指指一下
function panTo(u, v) { if (!api.view) return; const v2 = api.view, a = mapArea(v2); animCam(camFor(u, v, cam.z, v2.w / 2, a.cy)); } // 17-07：只平移、不改缩放
function goQuest(go) {
  const s = S(), t = now();
  if (go === 'plot' || go === 'seeds.tree') {
    const e = s.plots.find((p) => !p.crop && !p.tree); if (e) { openPanel('seeds', { plotId: e.id, tab: go === 'seeds.tree' ? 1 : 0 }); return; }
    F.settleAll(s, t);
    const p = s.plots.find((q) => q.crop && F.needsWater(q)) || s.plots.find((q) => F.isMature(q)) || s.plots[0];
    panTo(p.x + 0.5, p.y + 0.5); guide = { u: p.x + 0.5, v: p.y + 0.5, until: T() + 3000 }; return;
  }
  if (go === 'orders' || go === 'store') { openPanel(go); return; }
  if (go === 'expand') { const info = F.nextPlotInfo(s); if (info) { panTo(info.x + 0.5, info.y + 0.5); guide = { u: info.x + 0.5, v: info.y + 0.5, until: T() + 3000 }; } return; }
  if (go && go.startsWith('build')) { openPanel('build'); return; }
  if (go === 'kitchen') openPanel(s.kitchen.built ? 'kitchen' : 'build');
}
function drawQuest(ctx, view, navY) {
  const q = questView(S()); if (!q) return;
  const x = 10, h = 46, y = navY - h - 12, w = 226, ta = T(), pr = ui.pressed('quest') ? 2 : 0;
  const flash = Math.max(0, 1 - (ta - questFlash) / 1200);
  ctx.save();
  if (q.done) { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 10 + 8 * Math.sin(ta / 200); }
  rr(ctx, x, y + pr, w, h, 14);
  if (q.done) { const g = ctx.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#ffe77a'); g.addColorStop(1, '#f5b316'); fs(ctx, g, '#6b4306', 2.5); }
  else fs(ctx, `rgba(18,10,48,${0.72 + flash * 0.2})`, flash ? '#ffe25a' : 'rgba(255,255,255,.35)', 1.5 + flash * 2);
  ctx.restore();
  icon(ctx, 'quest', x + 24, y + h / 2 + pr, 34);
  if (q.done) {
    text(ctx, '领取奖励', x + 48, y + h / 2 + pr + 1, { size: 16, align: 'left', stroke: '#6b4306' });
    let rx = x + 132;
    if (q.reward.gold) { icon(ctx, 'coin', rx + 8, y + h / 2 + pr, 18); text(ctx, String(q.reward.gold), rx + 19, y + h / 2 + pr + 1, { size: 13, align: 'left', stroke: '#6b4306', lw: 3 }); rx += 46; }
    if (q.reward.exp) { icon(ctx, 'exp', rx + 8, y + h / 2 + pr, 18); text(ctx, String(q.reward.exp), rx + 19, y + h / 2 + pr + 1, { size: 13, align: 'left', stroke: '#6b4306', lw: 3 }); }
    redDot(ctx, x + w - 3, y + 3, 8);
  } else {
    const cnt = q.showCount ? ` ${q.progress}/${q.n}` : '';
    text(ctx, q.text, x + 48, y + h / 2 + pr + 1, { size: 15, align: 'left', lw: 3, maxW: w - 58 - (cnt ? 40 : 0) });
    if (cnt) text(ctx, cnt.trim(), x + w - 10, y + h / 2 + pr + 1, { size: 15, align: 'right', color: '#ffe25a', lw: 3 });
  }
  ui.hit('quest', { x, y, w, h }, () => {
    const cur = questView(S()); if (!cur) return;
    if (cur.done) {
      const r = claimQuest(S()); if (!r.ok) return;
      if (r.reward.gold) flyText(`+${r.reward.gold}`, x + 150, y, { icon: 'coin', color: '#ffe25a', to: { x: topPos.gold[0], y: topPos.gold[1] } });
      if (r.reward.exp) flyText(`+${r.reward.exp}`, x + 190, y, { icon: 'exp', color: '#9ff3ff', to: { x: topPos.exp[0], y: topPos.exp[1] }, delay: 150 });
      game.changed('quest');
    } else goQuest(cur.go);
  });
}
/** 引导手指：第一个任务（还没种过）指着第一块地；种子面板里指「种下」；点任务条跳过去时指 3 秒 */
function drawGuide(ctx, view, ta) {
  if (GD.guideView(S())) return; // 13-15：有正式引导时老的手指不画
  if (offline || notes || lvQueue.length || menuOpen || confirmBox || (!panel && VI.unseenVisitors(S()).length)) return;
  const s = S(), bob = Math.abs(Math.sin(ta / 300)) * 10;
  const first = s.quest.idx === 0 && !s.quest.done && !s.plots.some((p) => p.crop);
  if (panel) {
    if (first && panel.name === 'seeds') { const h = ui._hits().find((q) => q.id === 'plantOne'); if (h) drawArt(ctx, 'fx.hand', h.x + h.w / 2, h.y + 6 - bob, 46); }
    return;
  }
  let g = guide && guide.until > T() ? guide : null;
  if (!g && first) { const p = s.plots[0]; g = { u: p.x + 0.5, v: p.y + 0.5 }; }
  if (!g) return;
  const [x, y] = toScreen(g.u, g.v); drawArt(ctx, 'fx.hand', x, y - 4 - bob, 46);
}
const guideOn = () => (guide && guide.until > T()) || (S().quest.idx === 0 && !S().quest.done && !S().plots.some((p) => p.crop));

// ——— 升级弹窗（设计04 第四节）：全屏光圈 + 「升到 N 级！」+ 新开放（图标 + 名字）+ 好的 ———
function drawLevelUp(ctx, view, ta) {
  const L = lvQueue[0]; if (!L) return;
  if (!L.at) { L.at = ta; sfx('levelup'); }
  const k = Math.min(1, (ta - L.at) / 450), e = 1 + 2.7 * (k - 1) ** 3 + 1.7 * (k - 1) ** 2; // 回弹
  dim(ctx, view, 0.7 * Math.min(1, k * 2));
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  const cx = view.w / 2, cy = view.h * 0.3;
  ctx.save(); ctx.translate(cx, cy); ctx.rotate(ta / 2600);
  for (let i = 0; i < 14; i++) { ctx.rotate((Math.PI * 2) / 14); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-22, -view.w * 0.75); ctx.lineTo(22, -view.w * 0.75); ctx.closePath(); ctx.fillStyle = `rgba(255,226,90,${0.16 * k})`; ctx.fill(); }
  ctx.restore();
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 130); g.addColorStop(0, `rgba(255,245,170,${0.65 * k})`); g.addColorStop(1, 'rgba(255,245,170,0)'); ctx.fillStyle = g; ctx.fillRect(cx - 140, cy - 140, 280, 280);
  const sc = Math.max(0.2, e);
  drawArt(ctx, 'icon.levelstar', cx, cy, 150 * sc);
  text(ctx, String(L.lv), cx, cy + 6 * sc, { size: 58 * sc, lw: 7 });
  text(ctx, `升到 ${L.lv} 级！`, cx, cy + 112, { size: 32, color: '#ffe25a', lw: 6 });
  const items = (L.unlocks || []).slice(0, 8);
  if (items.length) {
    text(ctx, '新开放', cx, cy + 162, { size: 18, color: '#e8dcff', lw: 4 });
    const per = Math.min(4, items.length), cw = 82, rows = Math.ceil(items.length / per);
    items.forEach((u, i) => {
      const r = Math.floor(i / per), inRow = Math.min(per, items.length - r * per), col = i % per;
      const x = cx - ((inRow - 1) * cw) / 2 + col * cw, y = cy + 214 + r * 96;
      const q = (ta - L.at - 450 - i * 140) / 260; if (q <= 0) return; // 一个个蹦出来
      const sc = q >= 1 ? 1 : 0.3 + q * 0.7 + Math.sin(q * Math.PI) * 0.25;
      ctx.save(); ctx.translate(x, y); ctx.scale(sc, sc); ctx.translate(-x, -y);
      rr(ctx, x - 34, y - 34, 68, 68, 14); fs(ctx, 'rgba(255,255,255,.14)', 'rgba(255,255,255,.4)', 1.5);
      drawArt(ctx, u.art, x, y + (u.art.startsWith('bld.') ? 22 : 0), u.art.startsWith('bld.') ? 64 : 48);
      text(ctx, u.name, x, y + 48, { size: 13, lw: 3, maxW: cw - 4 });
      ctx.restore();
    });
    void rows;
  }
  ui.button(ctx, { id: 'lvOk', x: cx - 80, y: view.h - view.safe.bottom - 110, w: 160, h: 54, text: '好的', size: 22, onTap: () => { lvQueue.shift(); requestDraw(); } });
}

// ——— 更新说明（11-01 开发1 的 pendingNotes；11-02 弹窗）：升级后第一次进来弹一次，离线弹窗之后 ———
/** 刚开新农场的人不弹（1 级、0 经验、第一个任务）：pendingNotes(false) 直接记成看过（11-02 走一遍时发现新玩家也弹了） */
const brandNew = (s) => s.lv <= 1 && !s.exp && !(s.quest && s.quest.idx);
function checkNotes() { if (notes !== undefined) return; try { notes = CL.pendingNotes ? CL.pendingNotes(!brandNew(S())) : null; } catch (e) { notes = null; } }
function drawNotes(ctx, view) {
  const close = () => { try { CL.markNotesSeen(); } catch (e) { /* 没有 */ } notes = null; sfx('pop', 4); requestDraw(); };
  dim(ctx, view, 0.55); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  // 11-02 验收必须改 2：字号统一 15、不缩；长的折行（第二行不带星）
  const x = 18, w = view.w - 36, tw = w - 28 - 32, lh = 24, gap = 8;
  const rows = []; notes.lines.slice(0, 14).forEach((l) => wrapText(ctx, l, tw, 15).forEach((seg, j) => rows.push({ seg, star: j === 0 })));
  const nStar = rows.filter((r) => r.star).length, bodyH = rows.length * lh + nStar * gap;
  const h = Math.min(view.h * 0.8, 150 + bodyH), y = (view.h - h) / 2 - 10;
  const inner = ui.panel(ctx, { x, y, w, h, title: `${notes.name} 新加了什么`, onClose: close });
  let yy = inner.y + 14;
  rows.forEach((r, i) => {
    if (r.star && i) yy += gap;
    if (r.star) text(ctx, '★', inner.x + 10, yy, { size: 13, color: '#f5a316', stroke: null });
    text(ctx, r.seg, inner.x + 26, yy + 1, { size: 15, align: 'left', color: C.ink, stroke: null });
    yy += lh;
  });
  ui.button(ctx, { id: 'notesOk', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 54, w: 160, h: 50, text: '好的', color: 'green', size: 19, onTap: close });
}

// ——— 离线回来弹窗（设计05 第二节 6）：「你不在的时候」+ 全部收下（金币雨 + 连击）———
function checkOffline() {
  if (offlineChecked) return; offlineChecked = true;
  try { const r = typeof Off.offlineReport === 'function' ? Off.offlineReport(S()) : null; if (r) { offline = r; requestDraw(); } } catch (e) { console.warn('[离线汇总]', e); }
}
function coinRain(view, n = 18) {
  for (let i = 0; i < n; i++) flyText(' ', 30 + Math.random() * (view.w - 60), view.h * (0.3 + Math.random() * 0.3), { icon: 'coin', to: { x: topPos.gold[0], y: topPos.gold[1] }, delay: i * 45, dur: 800, size: 22 });
}
function drawOffline(ctx, view) {
  const r = offline;
  dim(ctx, view, 0.55);
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  const rows = [];
  for (const [id, n] of Object.entries(r.plots || {})) if (n > 0) rows.push({ art: `crop.${id}`, n });
  for (const [id, n] of Object.entries(r.dishes || {})) if (n > 0) rows.push({ art: cfg.recipe?.[id]?.art || `dish.${id}`, n });
  const per = 4, cell = 72, gridH = Math.max(1, Math.ceil(rows.length / per)) * (cell + 8);
  const vis = VI.unseenVisitors(S()).slice(0, 3);
  const w = Math.min(350, view.w - 30), h = 51 + 16 + 34 + gridH + (r.orders ? 40 : 0) + (vis.length ? 28 + vis.length * 64 : 0) + 76, x = (view.w - w) / 2, y = Math.max(view.safe.top + 70, (view.h - h) / 2 - 20);
  const close = () => { offline = null; VI.markVisitorsSeen(S()); game.changed('visitors'); requestDraw(); };
  const inner = ui.panel(ctx, { x, y, w, h, title: '你不在的时候', onClose: close });
  icon(ctx, 'clock', inner.x + inner.w / 2 - 66, inner.y + 14, 22);
  text(ctx, `离开了 ${fmtTime(r.away || 0)}`, inner.x + inner.w / 2 + 10, inner.y + 15, { size: 16, color: C.ink, stroke: null });
  const gx = inner.x + (inner.w - Math.min(per, Math.max(1, rows.length)) * (cell + 8) + 8) / 2;
  rows.forEach((it, i) => ui.slot(ctx, { id: 'off' + i, x: gx + (i % per) * (cell + 8), y: inner.y + 34 + Math.floor(i / per) * (cell + 8), size: cell, art: it.art, n: `×${it.n}` }));
  let oy = inner.y + 34 + gridH;
  if (r.orders) { icon(ctx, 'quest', inner.x + inner.w / 2 - 60, oy + 14, 26); text(ctx, `新订单 ${r.orders} 张`, inner.x + inner.w / 2 + 10, oy + 15, { size: 16, color: C.ink, stroke: null }); oy += 40; }
  if (vis.length) { text(ctx, '谁来过', inner.x + 4, oy + 12, { size: 15, align: 'left', color: C.ink, stroke: null }); drawVisitorRows(ctx, inner.x, oy + 28, inner.w, vis, close); }
  if (rows.length) ui.button(ctx, { id: 'offClaim', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 56, w: 180, h: 52, text: '全部收下', color: 'green', size: 21, onTap: () => {
    let got = null; try { got = Off.claimOffline(S()); } catch (e) { console.warn('[离线收取]', e); }
    const total = rows.reduce((a, b) => a + b.n, 0);
    combo = { n: Math.max(2, total), start: T() };
    for (let i = 0; i < Math.min(total, 16); i++) setTimeout(() => sfx('pop', i), i * 60);
    setTimeout(() => sfx('claim'), Math.min(total, 16) * 60);
    coinRain(view);
    if (got && got.full) toast('仓库满了', { color: 'red', icon: 'store' });
    game.changed('offline'); close();
  } });
  else ui.button(ctx, { id: 'offOk', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 56, w: 140, h: 52, text: '好的', size: 21, onTap: close });
}

// ——— 谁来过（6-03，设计07 第四节）：头像 + 做了什么 + 留言，右边「回访」———
function visitorLine(vz) {
  const a = [];
  if (vz.water) a.push(`浇了 ${vz.water} 块地`);
  if (vz.feeds && vz.feeds.length) { const f = vz.feeds[0]; a.push(`喂了${cfg.hero[f.heroId]?.name || '英雄'}${vz.feeds.length > 1 ? ` 等 ${vz.feeds.length} 次` : ''}`); }
  if (vz.pets) a.push(`摸了 ${vz.pets} 下`);
  if (vz.like) a.push('赞');
  return a.join(' · ');
}
function drawVisitorRows(ctx, x, y, w, list, close) {
  list.forEach((vz, i) => {
    const ry = y + i * 64;
    card(ctx, { x, y: ry, w, h: 58 });
    drawArt(ctx, faceOf(vz.uk), x + 28, ry + 29, 42);
    text(ctx, vz.name || '？', x + 54, ry + 15, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: w - 150 });
    const line = visitorLine(vz), msg = vz.msgs && vz.msgs[0];
    if (line) text(ctx, line, x + 54, ry + 33, { size: 12, align: 'left', color: '#2f6a1a', stroke: null, maxW: w - 140 });
    if (msg) text(ctx, `「${msg}」`, x + 54, ry + (line ? 49 : 35), { size: 12, align: 'left', color: C.inkSoft, stroke: null, maxW: w - 140 });
    if (vz.uk && hasScene('visit')) ui.button(ctx, { id: 'revisit' + i, x: x + w - 78, y: ry + 10, w: 72, h: 38, text: '回访', color: 'blue', size: 16, onTap: () => { close(); goScene('visit', NB.isAI(vz.uk) ? { npc: vz.uk, name: vz.name, from: 'farm' } : { uk: vz.uk, name: vz.name, from: 'farm' }); } });
  });
}
function drawVisitors(ctx, view) {
  const list = VI.unseenVisitors(S()).slice(0, 5), close = () => { VI.markVisitorsSeen(S()); game.changed('visitors'); requestDraw(); };
  dim(ctx, view, 0.55); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  const w = Math.min(350, view.w - 30), h = 51 + 16 + list.length * 64 + 72, x = (view.w - w) / 2, y = Math.max(view.safe.top + 70, (view.h - h) / 2 - 20);
  const inner = ui.panel(ctx, { x, y, w, h, title: '谁来过', onClose: close });
  drawVisitorRows(ctx, inner.x, inner.y, inner.w, list, close);
  ui.button(ctx, { id: 'visOk', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 52, w: 140, h: 50, text: '好的', size: 20, onTap: close });
}

// ——— 一键收菜连击「×N」：屏幕中间，越连越大 ———
function drawCombo(ctx, view, ta) {
  if (combo.n < 2) return;
  const shown = Math.min(combo.n, Math.floor((ta - combo.start) / 60) + 1), end = combo.start + combo.n * 60 + 700;
  if (ta > end) { combo.n = 0; return; }
  if (shown < 2) return;
  const k = ((ta - combo.start) % 60) / 60, a = ta > end - 300 ? (end - ta) / 300 : 1;
  const sz = 30 + Math.min(shown, 20) * 2.2 + (shown < combo.n ? (1 - k) * 8 : 0);
  ctx.save(); ctx.globalAlpha = a;
  text(ctx, `×${shown}`, view.w / 2, view.h * 0.36, { size: sz, color: '#ffe25a', lw: Math.max(5, sz * 0.14), stroke: '#8a3a08' });
  ctx.restore();
}
// ——— 头像小菜单：声音开关（存本机）———
function drawMenu(ctx, view) {
  const x = 10, y = view.safe.top + 66, w = 168, h = 162;
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { menuOpen = false; requestDraw(); });
  card(ctx, { x, y, w, h, color: '#f6f2ff' });
  text(ctx, '声音', x + 16, y + 29 + 1, { size: 17, align: 'left', color: C.ink, stroke: null });
  const on = soundOn();
  ui.button(ctx, { id: 'soundBtn', x: x + w - 82, y: y + 10, w: 72, h: 38, text: on ? '开' : '关', color: on ? 'green' : 'gray', size: 17, onTap: () => { setSound(!on); if (!on) sfx('coin'); requestDraw(); } });
  // 通知（8-01）：作物全熟、挂机篮满、远征回来各提醒一次；浏览器不让就灰
  text(ctx, '通知', x + 16, y + 52 + 29 + 1, { size: 17, align: 'left', color: C.ink, stroke: null });
  const nOn = notifyOn();
  ui.button(ctx, { id: 'notifyBtn', x: x + w - 82, y: y + 62, w: 72, h: 38, text: nOn ? '开' : '关', color: nOn ? 'green' : 'gray', size: 17, onTap: async () => { const r = await setNotify(!nOn); if (!nOn && !r) toast('浏览器没让开', { color: 'red' }); requestDraw(); } });
  // 游戏说明（8-06）
  ui.button(ctx, { id: 'helpBtn', x: x + 10, y: y + 114, w: w - 20, h: 40, text: '游戏说明', color: 'blue', size: 17, onTap: () => { menuOpen = false; openPanel('help'); } });
}

// ——— 种子面板（设计02 第六节「点地块」）———
/** 13-05：作物 / 果树 两个页签（果树 20 级开）；返回页签下面的内容区 */
function seedTabs(ctx, ui, a, inner) {
  if (!TR.treesOpen(a.state)) return inner;
  ui.tabs(ctx, { id: 'seedTab', x: inner.x, y: inner.y, w: Math.min(220, inner.w), h: 32, items: [{ text: '作物' }, { text: '果树' }], sel: seedTab, onTap: (i) => { seedTab = i; requestDraw(); } });
  return { ...inner, y: inner.y + 42, h: inner.h - 42 };
}
/** 果树页签：树苗（价、几级开、多久一熟）→ 种到选中的空地 */
function drawTreeTab(ctx, view, ui, a, ta) {
  const s = a.state, list = TR.treeList(s), t = a.now();
  if (!treeSel || !list.find((x) => x.id === treeSel && x.unlocked)) treeSel = (list.find((x) => x.unlocked) || list[0])?.id;
  const sz = 84, gap = 16, x = 8, w = view.w - 16, h = 51 + 42 + sz + 30 + 78 + 74, y = Math.round(Math.max(view.h * 0.46, view.h - view.safe.bottom - 6 - h));
  const inner = seedTabs(ctx, ui, a, ui.panel(ctx, { x, y, w, h: view.h - y - view.safe.bottom - 6, title: '种地', onClose: () => a.close() }));
  list.forEach((tr, i) => {
    const sx = inner.x + i * (sz + gap), sy = inner.y;
    ui.slot(ctx, { id: 'tree_' + tr.id, x: sx, y: sy, size: sz, art: `crop.${tr.id}`, sel: tr.id === treeSel, gray: !tr.unlocked || s.gold < tr.price, t: ta, onTap: () => { if (!tr.unlocked) { toast(`${tr.unlock} 级开放`, { icon: 'lock' }); return; } treeSel = tr.id; requestDraw(); } });
    if (!tr.unlocked) text(ctx, `${tr.unlock}级`, sx + sz / 2, sy + sz + 12, { size: 13, color: C.inkSoft, stroke: null });
    else { icon(ctx, 'coin', sx + sz / 2 - 16, sy + sz + 11, 14); text(ctx, fmtNum(tr.price), sx + sz / 2 - 7, sy + sz + 12, { size: 13, align: 'left', color: s.gold >= tr.price ? C.ink : C.red, stroke: null }); }
  });
  const tr = list.find((x) => x.id === treeSel), iy = inner.y + sz + 30;
  if (tr) {
    ctx.save(); rr(ctx, inner.x, iy, inner.w, 66, 12); fs(ctx, C.card, C.cardLine, 1.5); ctx.restore();
    drawArt(ctx, `crop.${tr.id}`, inner.x + 34, iy + 33, 46);
    text(ctx, tr.name, inner.x + 66, iy + 20, { size: 18, align: 'left', color: C.ink, stroke: null });
    text(ctx, `${tr.firstH} 小时结第一次 · 之后每 ${tr.everyH} 小时 ${tr.yield} 个 · 不用浇水`, inner.x + 66, iy + 46, { size: 13, align: 'left', color: C.inkSoft, stroke: null, maxW: inner.w - 76 });
  }
  ui.back(ctx, view, () => a.close());
  const plot = F.getPlot(s, a.params.plotId), can = tr && tr.unlocked && s.gold >= tr.price && plot && !plot.crop && !plot.tree;
  ui.button(ctx, { id: 'plantTree', x: view.w - 16 - 120, y: view.h - view.safe.bottom - 58, w: 120, h: 48, text: '种下', color: can ? 'blue' : 'gray', size: 19, onTap: () => {
    const r = TR.plantTree(S(), a.params.plotId, treeSel, now());
    if (r.ok) { sfx('plant'); game.changed('tree'); a.close(); } else toast(r.reason === 'gold' ? '金币不够' : r.reason === 'tree' ? '等级不够' : '种不了', { color: 'red', icon: r.reason === 'gold' ? 'coin' : 'lock' });
  } });
}
let seedSel = null, seedTab = 0, treeSel = null; // 13-05：页签 0 作物 / 1 果树
/** 自动种回开着：新种的地也记住种的什么 */
function rememberReplant(plotId) { const s = S(); if (hasFeature(s, 'replant') && Object.keys(s.auto.replant || {}).length) AU.setReplant(s, plotId, seedSel); }
registerPanel('seeds', {
  focus: (a, params) => { const p = F.getPlot(a.state, params.plotId); return p ? { u: p.x + 0.5, v: p.y + 0.5, z: 1.6, sy: 0.38 } : null; },
  enter(params, a) { const list = F.plantable(a.state); if (!seedSel || !list.find((c) => c.id === seedSel)) seedSel = list[0] && list[0].id; seedTab = params && params.tab === 1 && TR.treesOpen(a.state) ? 1 : 0; },
  draw(ctx, view, ui, a, ta) {
    if (seedTab === 1 && TR.treesOpen(a.state)) return drawTreeTab(ctx, view, ui, a, ta);
    const s = a.state, list = F.plantable(s), t = a.now();
    const n = 6, gap = 8, w = view.w - 16, sz = Math.floor((w - 32 - gap * (n - 1)) / n);
    const need = 51 + 16 + Math.ceil(list.length / n) * (sz + 24) + 78 + 74;
    const x = 8, y = Math.round(Math.max(view.h * 0.46, view.h - view.safe.bottom - 6 - need)), h = view.h - y - view.safe.bottom - 6;
    const inner0 = ui.panel(ctx, { x, y, w, h, title: '种地', onClose: () => a.close() });
    const inner = seedTabs(ctx, ui, a, inner0);
    drawStationSlots(ctx, ui, a, 'plot', { x, y, w });
    if (hasFeature(s, 'replant')) { const on = Object.keys(s.auto.replant || {}).length > 0; ctx.save(); rr(ctx, x + w - 156, y - 42, 154, 36, 18); fs(ctx, 'rgba(18,10,48,.7)', 'rgba(255,255,255,.25)', 1); ctx.restore(); ui.toggle(ctx, { id: 'replant', x: x + w - 148, y: y - 37, w: 138, h: 26, on, label: '自动种回', onTap: () => { AU.setReplantAll(S(), !on); game.changed('auto'); } }); }
    list.forEach((c, i) => {
      const sx = inner.x + (i % n) * (sz + gap), sy = inner.y + Math.floor(i / n) * (sz + 24);
      const price = F.seedPrice(s, c.id);
      const have = F.seedsHave(s, c.id); // 13-05：铲掉退回、存着的种子（右下 ×N，种的时候先用）
      ui.slot(ctx, { id: 'seed_' + c.id, x: sx, y: sy, size: sz, art: `seed.${c.id}`, n: have > 0 ? `×${have}` : undefined, sel: c.id === seedSel, gray: !have && s.gold < price, t: ta, onTap: () => { seedSel = c.id; requestDraw(); } });
      if (price === 0) text(ctx, '免费', sx + sz / 2, sy + sz + 12, { size: 13, color: '#2f9a22', stroke: null });
      else { icon(ctx, 'coin', sx + sz / 2 - 12, sy + sz + 11, 14); text(ctx, String(price), sx + sz / 2 - 3, sy + sz + 12, { size: 13, align: 'left', color: s.gold >= price ? C.ink : C.red, stroke: null }); }
    });
    const c = cfg.crop[seedSel];
    const rowsH = Math.ceil(list.length / n) * (sz + 24);
    const iy = inner.y + rowsH + 6;
    if (c) {
      ctx.save(); rr(ctx, inner.x, iy, inner.w, 66, 12); fs(ctx, C.card, C.cardLine, 1.5); ctx.restore();
      drawArt(ctx, `crop.${c.id}`, inner.x + 34, iy + 33, 50);
      text(ctx, c.name, inner.x + 66, iy + 20, { size: 18, align: 'left', color: C.ink, stroke: null });
      const water = c.water > 1 ? ` · 浇 ${c.water} 次水` : '';
      text(ctx, `生长 ${fmtTime(c.grow * 1000)} · 卖 ${c.sell} 金币${water}`, inner.x + 66, iy + 46, { size: 13, align: 'left', color: C.inkSoft, stroke: null, maxW: inner.w - 76 });
      icon(ctx, 'exp', inner.x + inner.w - 50, iy + 20, 18); text(ctx, `+${c.exp}`, inner.x + inner.w - 38, iy + 21, { size: 14, align: 'left', color: C.ink, stroke: null });
    }
    // 底排：返回（左下）、一键种满、种下
    ui.back(ctx, view, () => a.close());
    const plot = F.getPlot(s, a.params.plotId), empty = s.plots.filter((p) => !p.crop && !p.tree).length;
    const by = view.h - view.safe.bottom - 58, bw = 120;
    const can = c && (F.seedsHave(s, c.id) > 0 || s.gold >= F.seedPrice(s, c.id)) && plot && !plot.crop && !plot.tree;
    if (empty > 1 && c) ui.button(ctx, { id: 'plantAll', x: view.w - 16 - bw * 2 - 10, y: by, w: bw, h: 48, text: '一键种满', color: 'yellow', size: 17, onTap: () => {
      let k = 0; for (const p of S().plots) if (!p.crop && !p.tree && F.plant(S(), p.id, seedSel, now()).ok) { k++; rememberReplant(p.id); }
      if (k) { game.changed('plant'); a.close(); } else toast('金币不够', { color: 'red', icon: 'coin' });
    } });
    ui.button(ctx, { id: 'plantOne', x: view.w - 16 - bw, y: by, w: bw, h: 48, text: '种下', color: can ? 'blue' : 'gray', size: 19, onTap: () => {
      const r = F.plant(S(), a.params.plotId, seedSel, now());
      if (r.ok) { rememberReplant(a.params.plotId); game.changed('plant'); a.close(); } else if (r.reason === 'gold') toast('金币不够', { color: 'red', icon: 'coin' });
    } });
  },
});

// ——— 场景 ———
const scene = {
  get tickMs() { return T() - lastTouch < 30000 ? 66 : 1000; },
  enter() {
    lastTouch = T(); lastUpd = T();
    offs.splice(0).forEach((f) => f());
    hookEvents();
    camAnim = null; panel = null; confirmBox = null; guide = null; closeStationPicker();
    if (api.view) Object.assign(cam, homeCam(api.view)); else cam.x = NaN;
    syncNpcs();
  },
  exit() { offs.splice(0).forEach((f) => f()); panel = null; confirmBox = null; },
  update() {
    const t = T(), dt = Math.min(200, t - lastUpd); lastUpd = t;
    syncNpcs(); stepNpcs(dt);
    let anim = false;
    if (camAnim) { const k = Math.min(1, (t - camAnim.at) / camAnim.dur), e = 1 - (1 - k) ** 3; for (const key of ['x', 'y', 'z']) cam[key] = camAnim.from[key] + (camAnim.to[key] - camAnim.from[key]) * e; if (k >= 1) camAnim = null; anim = true; }
    if (bounce.size || popIn.size || builtPop.size || gesture || ui.busy() || lvQueue.length || guideOn() || t - questFlash < 1200) anim = true;
    if (combo.n >= 2) anim = true;
    if (t - lastTouch < 30000) { // 发光跳动只在玩着的时候（省电）
      if (questView(S())?.done) anim = true;
      const s = S(), need = expNeed(s.lv); if (need && s.exp / need >= 0.9) anim = true;
    }
    if (t - pulse.gold < 300 || t - pulse.exp < 300) anim = true;
    return anim;
  },
  draw(ctx, view, t) {
    api.view = view;
    if (Number.isNaN(cam.x)) Object.assign(cam, homeCam(view));
    const s = S(), ta = T(), tg = now();
    F.settleAll(s, tg);
    ui.begin();
    drawGround(ctx, view, ta);
    drawObjects(ctx, view, ta, tg);
    if (s === game.state && s.plots.length) drawFarmVisitors(ctx, s, tg, (i) => plotCenter(s.plots[i % s.plots.length]), toScreen, cam.z, (v) => { const k = [...String(v.uid)].reduce((a, c) => a + c.charCodeAt(0), 0) % 3; return k === 0 ? [ISLAND.u1 - 0.6, (ISLAND.v0 + ISLAND.v1) / 2] : k === 1 ? [(ISLAND.u0 + ISLAND.u1) / 2, ISLAND.v1 - 0.6] : [ISLAND.u1 - 0.8, ISLAND.v1 - 0.8]; }); // 16-01 路过访客
    drawBubbles(ctx, view, ta, tg);
    if (panel) {
      if (panel.p.dim) { ctx.fillStyle = 'rgba(10,6,30,.45)'; ctx.fillRect(0, 0, view.w, view.h); }
      const pa = { ...api, params: panel.params, state: s };
      panel.p.draw(ctx, view, ui, pa, ta);
      drawTopBar(ctx, view);
      drawStationPicker(ctx, view, ui, pa);
    } else drawHud(ctx, view, tg);
    checkOffline();
    checkNotes();
    if (!migChecked && !offline && !notes && !lvQueue.length && !confirmBox) { migChecked = true; const note = MIG.migrationNote(s); if (note) confirmBox = { title: '农场变大了', text: note.replace(/([：，])/g, '$1\n'), h: 260, cancel: null, ok: '好的', onOk: () => { MIG.markMigrationSeen(S()); game.changed('migNote'); } }; } // 13-05：sv 1→2 迁移小提示，弹一次
    if (offline && !panel) drawOffline(ctx, view);
    else if (notes && !panel && !lvQueue.length) drawNotes(ctx, view);
    else if (!panel && !lvQueue.length && !confirmBox && VI.unseenVisitors(s).length) drawVisitors(ctx, view);
    drawCombo(ctx, view, ta);
    if (menuOpen) drawMenu(ctx, view);
    drawGuide(ctx, view, ta);
    if (lvQueue.length) drawLevelUp(ctx, view, ta);
    else if (!panel && !confirmBox && !offline && !notes) drawPopupGift(ctx, view, ui); // 13-13 弹窗礼包
    if (confirmBox) ui.confirm(ctx, view, { ...confirmBox, onOk: () => { const f = confirmBox.onOk; confirmBox = null; f && f(); requestDraw(); }, onCancel: () => { confirmBox = null; requestDraw(); } });
    ui.fx(ctx, view);
  },
  pointer(ev) {
    lastTouch = T();
    if (gesture && gesture.mode === 'pinch') return mapGesture(ev);
    if (!gesture && ui.pointer(ev)) { requestDraw(); return; }
    if (confirmBox) return;
    mapGesture(ev);
  },
  wheel(ev) {
    lastTouch = T();
    const z0 = cam.z, z1 = clampZ(z0 * (ev.dy > 0 ? 0.9 : 1.1));
    cam.x = ev.x - (ev.x - cam.x) * (z1 / z0); cam.y = ev.y - (ev.y - cam.y) * (z1 / z0); cam.z = z1;
    if (api.view) clampCam(api.view);
    requestDraw();
  },
};
function mapGesture(ev) {
  const ps = ev.pointers || [];
  if (ev.type === 'down') {
    if (ps.length >= 2) { const [a, b] = ps; gesture = { mode: 'pinch', d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, z0: cam.z, mx: (a.x + b.x) / 2, my: (a.y + b.y) / 2, cx: cam.x, cy: cam.y }; }
    else gesture = { mode: 'tap', x0: ev.x, y0: ev.y, cx: cam.x, cy: cam.y };
    requestDraw(); return;
  }
  if (!gesture) return;
  if (ev.type === 'move') {
    if (gesture.mode === 'pinch' && ps.length >= 2) {
      const [a, b] = ps, d = Math.hypot(a.x - b.x, a.y - b.y), mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2;
      const z1 = clampZ(gesture.z0 * d / gesture.d0), k = z1 / gesture.z0;
      cam.z = z1; cam.x = mx - (gesture.mx - gesture.cx) * k; cam.y = my - (gesture.my - gesture.cy) * k;
    } else if (gesture.mode !== 'pinch') {
      const dx = ev.x - gesture.x0, dy = ev.y - gesture.y0;
      if (gesture.mode === 'tap' && Math.hypot(dx, dy) > 8) gesture.mode = 'drag';
      if (gesture.mode === 'drag' && !panel) { cam.x = gesture.cx + dx; cam.y = gesture.cy + dy; }
    }
    if (api.view) clampCam(api.view);
    camAnim = null; requestDraw(); return;
  }
  if (ev.type === 'up' || ev.type === 'cancel') {
    const g = gesture;
    if (g.mode === 'pinch') { if (ps.length === 0) gesture = null; requestDraw(); return; }
    gesture = null;
    if (ev.type === 'up' && g.mode === 'tap') { if (panel) closePanel(); else tapMap(ev.x, ev.y); }
    requestDraw();
  }
}

export default { name: 'farm', scene };
// 13-15：引导要框的地上的东西（地块菱形、订单板、厨房、动物房、鱼塘、拾荒车、农舍、在升级的楼）
const GBLD = { ordersBoard: 'orders', kitchen: 'kitchen', pen: 'coop', pond: 'pond', cart: 'cart', toTech: 'farmhouse' };
const guideRects = (t) => {
  if (panel) return null;
  const s = S(), m = /^plot_(\d+)$/.exec(t);
  if (m) { const p = s.plots[+m[1]] || F.getPlot(s, +m[1]); if (!p) return null; const [x, y] = toScreen(...plotCenter(p)), w = TW * cam.z; return { x: x - w / 2, y: y - w / 4, w, h: w / 2, diamond: true }; }
  if (t === 'plantAll') { const p = s.plots.find((q) => !q.crop && !q.tree && !q.locked); if (!p) return null; const [x, y] = toScreen(...plotCenter(p)), w = TW * cam.z; return { x: x - w / 2, y: y - w / 4, w, h: w / 2, diamond: true }; } // 种满：地图上框一块空地（点开种子面板再框「一键种满」）
  let key = GBLD[t];
  if (t === 'buildingUp') { const j = CN.jobsView(s, now())[0]; const pos = j && jobPos(j.key, s); if (!pos) return null; const [x, y] = toScreen(pos.u, pos.v), z = pos.size * cam.z; return { x: x - z / 2, y: y - z * 0.9, w: z, h: z }; }
  if (!key) return null;
  const b = buildingRects().find((r) => r.key === key); return b ? { x: b.x, y: b.y, w: b.w, h: b.h } : null;
};
guideRects.active = () => currentScene() === scene;
registerGuideRects('farm', guideRects);
// 测试用
/** 串门（6-02）用：同一套画法画别人的农场（地、地块、建筑、紫雾）；镜头和自己农场共用 */
export function drawFarmOf(ctx, view, fs, ta, tg) { viewOverride = fs; try { drawGround(ctx, view, ta); drawObjects(ctx, view, ta, tg); } finally { viewOverride = null; } }
export const farmCam = { cam, Z: CAM_Z, clampZ, homeRect, home: (view, plots) => Object.assign(cam, homeCam(view, plots)), clamp: (view) => clampCam(view), toWorld: (x, y) => toWorld(x, y), toScreen: (u, v) => toScreen(u, v), plotIn: (fs, u, v) => { viewOverride = fs; try { return plotAt(u, v); } finally { viewOverride = null; } }, mapArea: (view) => mapArea(view) };
export const _farm = { panTo: (u, v) => panTo(u, v), setNotes: (n) => { notes = n; }, get notes() { return notes; }, showOffline: (r) => { offline = r; offlineChecked = true; }, get offline() { return offline; }, get tickMs() { return scene.tickMs; }, closePanel, openPanel, cam, ui, npcs: () => npcs, tapMap, toScreen, toWorld, buildingRects, plotAt, panels, get panel() { return panel; }, get confirmBox() { return confirmBox; }, LAYOUT };
