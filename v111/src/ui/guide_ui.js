// 新手引导 + 新功能引导的画法（开发2，13-15，设计14 第一、五节）。逻辑全在开发1 的 core/guide.js（guideView / guideTap / guideNext / guideSkip）。
// 一层盖在所有场景上面（main.js 画完场景调 drawGuideOverlay，点击先过 guidePointer）：
//   - 闪框：目标的点击区往外 4px，金色 1.2 秒一呼一吸；地上的东西（地块）画菱形
//   - 手指 fx.hand 点着框；强制段框外盖 55% 黑、只有框里能点；功能引导不盖、右上「✕」跳过，点框外也算跳过
//   - 左下大壮（17-06 换人，按每句 face 换表情）半身 + 名字牌 + 气泡（say 一句句放，点一下下一句）；目标在左下时人挪到上面
//   - 弹窗盖住目标（目标中心最上面那层不是它自己）、升级 / 离线弹窗开着 → 先不画、不拦
// 目标 id 跟 guides.json 对齐：界面里叫法不一样的在 ALIAS 里对上；地上的东西（地块、订单板、厨房…）由场景登记的 rect 提供者给。
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { bus } from '../core/events.js';
import { currentScene, requestDraw } from '../core/scenes.js';
import * as G from '../core/guide.js';
import { lastUi } from './kit.js';
import { sfx } from './sound.js'; // 16-02 talk
import { text, flyText, fmtNum, C } from './kit.js';
import { drawArt } from '../art/index.js';
import { rr, fs } from '../art/draw.js';
import { cfg } from '../core/config.js';

// 17-06：说话的人换成光头小弟「大壮」（assets/big/guide.dazhuang.<face>.webp，高 440 的半身，下边是切平的）
export const FACES = ['happy', 'talk', 'shock', 'shy'];
const dzImgs = new Map();
function dzImg(face) {
  let e = dzImgs.get(face);
  if (!e && typeof Image !== 'undefined' && typeof document !== 'undefined') { const im = new Image(); e = { img: im, ok: false }; im.onload = () => { e.ok = true; requestDraw(); }; im.src = `assets/big/guide.dazhuang.${face}.webp`; dzImgs.set(face, e); }
  return e && e.ok ? e.img : null;
}
const BODY_X = { happy: 0.4, talk: 0.33, shock: 0.5, shy: 0.55 }; // 身体中线在图里的横向位置（挥手 / 指人那只手伸出去）
/** 这一句的表情：配置里这一步的 face（字符串 / 每句一个的数组）或者这句本身 { text, face }；没写 = talk */
export function faceOfLine(v, i) {
  const seg = v.kind === 'main' ? cfg.guides?.main?.[v.seg] : (cfg.guides?.features || []).find((f) => f.id === v.id);
  const step = seg && seg.steps ? seg.steps[v.step] : null, raw = Array.isArray(v.say) ? v.say[i] : v.say;
  const f = (raw && typeof raw === 'object' && raw.face) || (Array.isArray(step?.face) ? step.face[i] : step?.face) || (Array.isArray(v.face) ? v.face[i] : v.face);
  return FACES.includes(f) ? f : 'talk';
}
const lineText = (x) => (x && typeof x === 'object' ? x.text ?? x.t ?? '' : x);
function drawDazhuang(ctx, face, by) {
  const im = dzImg(face), h = 214;
  if (im) { const w = im.width * h / im.height, x = 70 - w * (BODY_X[face] ?? 0.45); ctx.drawImage(im, x, by - h, w, h); }
  else { ctx.save(); ctx.beginPath(); ctx.arc(66, by - 120, 56, 0, Math.PI * 2); fs(ctx, '#f2b98a', '#5a3216', 3); ctx.restore(); } // 图没下好：先画个光头
  // 名字牌
  ctx.save(); rr(ctx, 14, by - 78, 74, 28, 14); fs(ctx, '#ffd23a', '#7a3a06', 2.5); ctx.restore();
  text(ctx, '大壮', 51, by - 64, { size: 16, color: '#5a2a06', stroke: null });
}

const S = () => game.state;
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
/** guides.json 的目标 id → 界面里的点击区 id（按顺序找第一个有的；/…/ 是正则） */
export const ALIAS = {
  plantBtn: ['plantOne', 'plantTree'], tab_tavern: ['_nav:4'], tab_hero: ['_nav:1'], tab_wild: ['_nav:2'], tab_friends: ['_nav:3'], tab_world: ['worldBtn'],
  hero_scarecrow_knight: ['card_scarecrow_knight'], back: ['_back'], formation: ['toTeam'], autoTeam: ['auto'], fight: ['go', '_back'],
  ultBtn: [/^ultReady_/], battleOk: ['resOk'], idleBasket: ['idle'], deliver: [/^deliver\d+$/], stationSlot: [/^st_/], stationPick: [/^pick_/],
  autoToggle: ['autoCook', /^wsAuto_/], feedSlot: ['feed', /^fd_/], auraBadge: ['bond'], signinClaim: [/^sign\d+$/], dailyBox: [/^box/], tab_neighbors: ['tab:1'], visitGo: [/^go_/],
  assistRow: [/^as_/], arenaFight: [/^arGo\d/], trialPick: [/^dun_/], trialFight: ['trGo'], pondCollect: ['pondGet'], expedPick: [/^exh_/], expedGo: ['exGo'],
  donate: ['donateBtn', /^don_/], wbossFight: ['wbFight'], toCity: [/^city_/], toLand: ['layerTab:1'], mobGo: [/^mob\d+$/], cartSend: ['cartGo'],
  heroTab_gear: ['dtab:3'], swTab: ['dtab:4'], wsMake: [/^wsMake_/], seedTab_tree: ['seedTab:1'], toRelic: ['relicBtn'], relic_0: [/^relic_/],
  coreOn: [/^core_/], msClaim: [/^ms\d+$/], wishPick: [/^pick_/], uprootBtn: ['uproot'], speedHourglass: ['hgAll', /^speed_/], shopTab: ['shopTab:0'],
  myRequests: ['myReq'], mailClaim: ['mailAll', 'mailGet'], seasonPanel: ['seasonOk'], seasonClaim: ['mailAll', 'mailGet'], toTech: [/^tech_/],
  build_farmhouse: ['build_farmhouse', 'fhBuild'], wsBuild: ['wsBuild', /^build_mill/], showOk: ['showOk', 'flipAll'],
};
const providers = {}; // 场景名 → (目标 id) => rect | null（地上的东西）
export function registerGuideRects(scene, fn) { providers[scene] = fn; }
let sayKey = '', sayI = 0, shown = null, talkKey = '', lastFace = null; // shown：这一帧画出来的 { v, r, xr（✕）}

function findHit(hits, t) {
  const pats = [t, ...(ALIAS[t] || [])];
  for (const p of pats) for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (typeof p === 'string' ? h.id === p : p.test(h.id)) return h; }
  return null;
}
/** 点 (x, y) 最上面那层 */
const topAt = (hits, x, y) => { for (let i = hits.length - 1; i >= 0; i--) { const h = hits[i]; if (x >= h.x && x <= h.x + h.w && y >= h.y && y <= h.y + h.h) return h; } return null; };
const modalOpen = (hits) => hits.some((h) => /^_block|^_cf_|^lvOk$|^offOk$|^offClaim$|^notesOk$|^visOk$|^migOk$/.test(h.id) || (h.block && h.w >= 300 && h.h >= 600));
/** 现在要框的东西：{ x, y, w, h, diamond?, id } | null */
function targetRect(v, hits) {
  if (!v.t) return null;
  const h = findHit(hits, v.t);
  if (h) { const top = topAt(hits, h.x + h.w / 2, h.y + h.h / 2); if (top && top !== h && (top.block || /^_panel|^_block/.test(top.id))) return null; return { x: h.x, y: h.y, w: h.w, h: h.h, id: h.id }; }
  for (const k of Object.keys(providers)) { const fn = providers[k]; if (fn.active && !fn.active()) continue; const r = fn(v.t); if (r) { const top = topAt(hits, r.x + r.w / 2, r.y + r.h / 2); if (top) return null; return r; } }
  return null;
}
/** 战斗里「暂停」那步：框着大招按钮时战斗停 */
export const guidePaused = () => !!(shown && shown.v.pause && shown.r);

export function drawGuideOverlay(ctx, view) {
  shown = null;
  const s = S(); if (!s) return;
  const v = G.guideView(s); if (!v) return;
  const ui = lastUi(); const hits = ui ? ui._hits() : [];
  if (modalOpen(hits)) return; // 弹窗开着：引导先停
  const key = `${v.kind}:${v.id}:${v.step}`; if (key !== sayKey) { sayKey = key; sayI = 0; }
  const says = (Array.isArray(v.say) ? v.say : v.say ? [v.say] : []).map(lineText);
  const sayNow = sayI < says.length ? says[sayI] : null;
  if (sayNow && talkKey !== key + '#' + sayI) { talkKey = key + '#' + sayI; sfx('talk'); } // 16-02：每说一句响一下
  const r = sayNow && !v.t ? null : targetRect(v, hits);
  if (v.t && !r && !sayNow) return; // 目标不在这个界面：不画、不拦
  const ta = T(), pulse = 0.5 + 0.5 * Math.sin((ta / 1200) * Math.PI * 2), pad = 4;
  const box = r ? { x: r.x - pad, y: r.y - pad, w: r.w + pad * 2, h: r.h + pad * 2, diamond: r.diamond } : null;
  // 遮罩（强制段）
  if (v.force) { // 框外四块 70% 黑
    ctx.save(); ctx.globalAlpha = 1; ctx.globalCompositeOperation = 'source-over'; ctx.fillStyle = 'rgba(8,4,24,.7)'; // 验收 13-15：要明显变暗
    if (box && !sayNow) { const x0 = Math.max(0, box.x), y0 = Math.max(0, box.y), x1 = Math.min(view.w, box.x + box.w), y1 = Math.min(view.h, box.y + box.h); ctx.fillRect(0, 0, view.w, y0); ctx.fillRect(0, y1, view.w, view.h - y1); ctx.fillRect(0, y0, x0, y1 - y0); ctx.fillRect(x1, y0, view.w - x1, y1 - y0); }
    else ctx.fillRect(0, 0, view.w, view.h);
    ctx.restore();
  }
  // 闪框 + 手指
  if (box && !sayNow) {
    ctx.save(); ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 8 + 10 * pulse; ctx.lineWidth = 3 + 1.5 * pulse; ctx.strokeStyle = `rgba(255,${200 + 30 * pulse},60,${0.65 + 0.35 * pulse})`;
    if (box.diamond) { ctx.beginPath(); ctx.moveTo(box.x + box.w / 2, box.y); ctx.lineTo(box.x, box.y + box.h / 2); ctx.lineTo(box.x + box.w / 2, box.y + box.h); ctx.lineTo(box.x + box.w, box.y + box.h / 2); ctx.closePath(); ctx.stroke(); }
    else { rr(ctx, box.x, box.y, box.w, box.h, 10); ctx.stroke(); }
    ctx.restore();
    const bob = Math.abs(Math.sin(ta / 300)) * 10, hx = Math.min(view.w - 30, box.x + box.w * 0.62), hy = box.y + box.h * 0.6 + bob;
    drawArt(ctx, 'fx.hand', hx, hy, 48);
  }
  // 说话：左下大壮半身 + 气泡（目标在左下就挪到上面）
  const line = sayNow || (says.length && v.force && !box ? says[says.length - 1] : null);
  if (line) {
    const low = !box || !(box.y + box.h > view.h * 0.58 && box.x < view.w * 0.55), by = low ? view.h - view.safe.bottom - 20 : view.safe.top + 300;
    const li = sayNow ? sayI : says.length - 1; drawDazhuang(ctx, faceOfLine(v, li), by); lastFace = faceOfLine(v, li);
    const bx = 128, bw = view.w - bx - 14, bh = 64, bby = by - 150;
    ctx.save(); rr(ctx, bx, bby, bw, bh, 16); fs(ctx, '#fffdf4', '#8a4a06', 3); ctx.beginPath(); ctx.moveTo(bx + 4, bby + bh - 22); ctx.lineTo(bx - 14, bby + bh - 6); ctx.lineTo(bx + 10, bby + bh - 10); ctx.closePath(); fs(ctx, '#fffdf4', '#8a4a06', 3); rr(ctx, bx + 2, bby + bh - 26, 12, 20, 4); fs(ctx, '#fffdf4'); ctx.restore();
    text(ctx, line, bx + bw / 2, bby + bh / 2, { size: 17, color: C.ink, stroke: null, maxW: bw - 20 });
    if (sayNow) text(ctx, '▼', bx + bw - 16, bby + bh - 12 + Math.sin(ta / 200) * 2, { size: 12, color: '#e8701a', stroke: null });
  }
  // 功能引导：右上（胶囊下面）名字 + ✕
  let xr = null;
  if (v.skip && (box || sayNow)) { // 功能引导：框旁边一个小牌「名字 ✕」（框在上半屏就放框下面）
    const cw = Math.min(170, 56 + (v.name || '').length * 15), bxx = box || { x: view.w / 2, y: view.h / 2, w: 0, h: 0 };
    const cx = Math.max(8, Math.min(view.w - cw - 8, bxx.x + bxx.w / 2 - cw / 2)), cy = bxx.y > view.h * 0.4 ? bxx.y - 42 : bxx.y + bxx.h + 10;
    ctx.save(); rr(ctx, cx, cy, cw, 32, 16); fs(ctx, 'rgba(18,10,48,.85)', '#ffe25a', 2); ctx.restore();
    text(ctx, v.name || '新功能', cx + 14, cy + 16, { size: 14, align: 'left', color: '#ffe25a', lw: 3, maxW: cw - 50 });
    xr = { x: cx + cw - 38, y: cy - 4, w: 40, h: 40 }; text(ctx, '✕', cx + cw - 18, cy + 16, { size: 17, lw: 3 });
  }
  shown = { v, r: box, xr, say: !!sayNow, says };
  requestDraw();
}
let down = null;
const inside = (r, x, y) => r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
/** 点击先过这里：返回 true = 吃掉了（场景收不到） */
export function guidePointer(ev) {
  if (!shown) return false;
  const s = S(), v = shown.v;
  if (ev.type === 'down') down = { x: ev.x, y: ev.y };
  const tap = ev.type === 'up' && down && Math.hypot(ev.x - down.x, ev.y - down.y) < 12;
  if (ev.type === 'up') down = null;
  if (v.skip && inside(shown.xr, ev.x, ev.y)) { if (tap) { G.guideSkip(s); shown = null; game.changed('guide'); requestDraw(); } return true; }
  // 说话：点一下下一句，说完（没有目标的那步）告诉逻辑
  if (shown.say) { if (tap) { sayI += 1; if (sayI >= shown.says.length && !v.t) { G.guideNext(s, now()); game.changed('guide'); } requestDraw(); } return v.force; }
  if (shown.r && inside(shown.r, ev.x, ev.y)) { if (tap) { G.guideTap(s, v.t, now()); game.changed('guide'); } return false; }
  if (v.force) return true; // 强制段：框外点不动
  if (tap && shown.r) { G.guideSkip(s); shown = null; game.changed('guide'); } // 功能引导：点框外 = 跳过
  return false;
}
/** 引导段做完：奖励飞进顶栏 */
let offDone = null;
export function listenGuide() {
  if (offDone) try { offDone(); } catch (e) { /* 总线清过了 */ }
  offDone = bus.on('guideDone', (d) => { const r = d && d.reward; if (!r) return; Object.entries(r).forEach(([k, n], i) => { if (typeof n !== 'number') return; flyText(`+${fmtNum(n)}`, 195, 420 - i * 30, { icon: k === 'diamond' ? 'icon.diamond' : k === 'gold' ? 'coin' : `item.${k}`, to: { x: 250, y: 60 }, delay: i * 120, size: 22, color: '#ffe25a' }); }); });
}
listenGuide();
export const _guideUi = { get face() { return lastFace; }, get shown() { return shown; }, ALIAS, findHit, reset: () => { shown = null; sayKey = ''; sayI = 0; talkKey = ''; } };
