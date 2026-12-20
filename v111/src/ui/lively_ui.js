// 热闹感画面（开发2，16-01，设计15）：全服跑马灯、名片弹窗、「今天来过」面板、农场路过访客小人。
// 数据都从 ./lively.js 的 LV 拿（开发1 15-01 没交前是假数据）。
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import { requestDraw, goScene, hasScene, currentSceneName } from '../core/scenes.js';
import { text, toast, C, card, dim, fmtNum, flyText } from './kit.js';
import { drawArt, REALM } from '../art/index.js';
import { rr, fs, circle } from '../art/draw.js';
import { faceOf } from './face.js';
import { sfx } from './sound.js';
import { registerPanel } from './panels/registry.js';
import { fullBox } from './panels/common.js';
import { drawWalker } from '../scenes/walkers.js';
import { LV } from './lively.js';

const S = () => game.state;
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const MIN = 60e3;
export const faceArt = (x) => (x && (x.ai || /^ai_/.test(x.uid || '')) ? `face.ai.${(x.face || 0) % 8}` : faceOf(x && x.uid));
export const agoText = (ms) => (ms < 2 * MIN ? '刚刚' : ms < 60 * MIN ? `${Math.round(ms / MIN)} 分钟前` : ms < 24 * 60 * MIN ? `${Math.round(ms / 60 / MIN)} 小时前` : `${Math.round(ms / 1440 / MIN)} 天前`);

// ——— 跑马灯（农场 / 酒馆 / 荒野顶栏下面一条细的）———
// 每 20～40 秒滚一条最近的大事（没有就不显示）；滚一遍约 8 秒；点它打开那个人的名片。
const mq = { cur: null, start: 0, nextAt: 0, shown: new Set() };
const SCROLL_MS = 9000;
function nextItem(t) {
  const list = LV.feed(S(), t, 30) || [];
  return list.find((f) => !mq.shown.has(f.id) && t - f.t < 10 * MIN) || null;
}
/** 画跑马灯：x0～x1、中线 y；返回是否正在显示 */
export function drawMarquee(ctx, view, ui, y, x0 = 96, x1 = view.w - 74) {
  const s = S(); if (!s) return false;
  const t = now(), ta = T();
  if (!mq.cur && ta >= mq.nextAt) { const f = nextItem(t); if (f) { mq.cur = f; mq.start = ta; mq.shown.add(f.id); } else mq.nextAt = ta + 5000; }
  if (!mq.cur) return false;
  const k = (ta - mq.start) / SCROLL_MS;
  if (k >= 1) { mq.cur = null; mq.nextAt = ta + 20000 + (mq.shown.size * 7919 % 20) * 1000; return false; } // 下一条 20～40 秒后
  const w = x1 - x0, h = 24, fade = Math.min(1, k * 8, (1 - k) * 8);
  ctx.save(); ctx.globalAlpha = fade; rr(ctx, x0, y - h / 2, w, h, h / 2); fs(ctx, 'rgba(26,14,60,.72)', 'rgba(255,226,90,.55)', 1.5);
  drawArt(ctx, 'icon.horn', x0 + 14, y, 18);
  ctx.beginPath(); ctx.rect(x0 + 26, y - h / 2, w - 32, h); ctx.clip();
  ctx.font = 'bold 13px sans-serif'; const tw = ctx.measureText(mq.cur.text).width;
  const tx = x0 + 26 + (w - 32) - k * (w - 32 + tw + 20) * 1.05;
  const hot = /超凡|拿下|BOSS/.test(mq.cur.text);
  text(ctx, mq.cur.text, tx, y + 1, { size: 13, align: 'left', color: hot ? '#ffe25a' : '#fff', lw: 3, stroke: '#1a0e3c' });
  ctx.restore();
  if (ui) { const uid = mq.cur.uid; ui.hit('marquee', { x: x0, y: y - h / 2 - 4, w, h: h + 8 }, () => openCard(uid)); }
  requestDraw();
  return true;
}
export const _marquee = { mq, reset: () => { mq.cur = null; mq.start = 0; mq.nextAt = 0; mq.shown.clear(); }, show: (f) => { mq.cur = f; mq.start = T() - SCROLL_MS * 0.35; mq.shown.add(f.id); } };

// ——— 名片弹窗（跑马灯、世界频道、排行、推荐点头像都开它；main.js 画完场景画在最上面）———
let cardUid = null;
export function openCard(uid) { if (!uid) return; cardUid = uid; sfx('panel'); requestDraw(); }
export const cardOpen = () => !!cardUid;
export function drawNameCard(ctx, view, ui) {
  if (!cardUid || !ui) return; const s = S(), t = now(), c = LV.card(s, cardUid, t);
  const close = () => { cardUid = null; requestDraw(); };
  if (!c) { cardUid = null; return; }
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const w = view.w - 50, h = 300, x = 25, y = (view.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: c.name || '？', onClose: close });
  ctx.save(); circle(ctx, inner.x + 46, inner.y + 46, 40); fs(ctx, '#8a84a8', '#fff', 3); ctx.clip(); drawArt(ctx, faceArt(c), inner.x + 46, inner.y + 46, 80); ctx.restore();
  drawArt(ctx, 'icon.levelstar', inner.x + 78, inner.y + 80, 30); text(ctx, String(c.lv || 1), inner.x + 78, inner.y + 82, { size: 13, lw: 3 });
  const R = REALM[c.alliance];
  const lines = [[`战力 ${fmtNum(c.power || 0)}`, '#e8701a'], [R ? `${R.name}` : '还没进世界', R ? R.dark : C.inkSoft], [c.ago != null ? `最近活跃 ${agoText(c.ago)}` : '', '#2f9a22']].filter((l) => l[0]);
  lines.forEach(([l, col], i) => { text(ctx, l, inner.x + 104, inner.y + 16 + i * 26, { size: 15, align: 'left', color: col, stroke: null, maxW: inner.w - 130 }); });
  if (c.me) return;
  const by = inner.y + inner.h - 54, bw = (inner.w - 12) / 2;
  ui.button(ctx, { id: 'cardVisit', x: inner.x, y: by, w: bw, h: 50, text: '去串门', icon: 'icon.friends', color: 'blue', size: 17, onTap: () => { const p = LV.visitParams(S(), c.uid, now()); if (!p || !hasScene('visit')) { toast('去不了', { color: 'red' }); return; } cardUid = null; goScene('visit', { ...p, from: currentSceneName() || 'farm' }); } });
  const isFriend = (s.friends?.list || []).some((f) => f.uk === c.uid);
  ui.button(ctx, { id: 'cardAdd', x: inner.x + bw + 12, y: by, w: bw, h: 50, text: isFriend ? '已是好友' : '加好友', color: isFriend ? 'gray' : 'green', size: 17, onTap: () => { if (isFriend) return; const r = LV.addFriend(S(), c.uid, now()); toast(r.ok ? '请求发出去了' : '已经发过了', { icon: 'icon.friends' }); } });
}

// ——— 「今天来过」面板（农场头像下面「今天 N 人来过」点开）———
const ACT = { water: '帮你浇了水', like: '给你点了赞', msg: '留了一句话' };
registerPanel('visitlog', {
  dim: true,
  draw(ctx, view, ui, a) {
    const s = a.state, t = a.now(), d0 = Math.floor((t + 8 * 3600e3) / 86400e3) * 86400e3 - 8 * 3600e3;
    const list = (LV.visitors(s, t, d0) || []).filter((v) => v.at <= t).reverse(), box = fullBox(view);
    const inner = ui.panel(ctx, { ...box, title: `今天 ${LV.todayCount(s, t)} 人来过`, onClose: a.close });
    ui.back(ctx, view, a.close);
    const rh = 62, n = Math.floor(inner.h / (rh + 6));
    list.slice(0, n).forEach((v, i) => {
      const y = inner.y + i * (rh + 6);
      card(ctx, { x: inner.x, y, w: inner.w, h: rh });
      ctx.save(); circle(ctx, inner.x + 30, y + rh / 2, 22); fs(ctx, '#8a84a8', '#fff', 2); ctx.clip(); drawArt(ctx, faceArt({ ...v, ai: true }), inner.x + 30, y + rh / 2, 44); ctx.restore();
      ui.hit('vlFace' + i, { x: inner.x + 6, y: y + 6, w: 50, h: 50 }, () => openCard(v.uid));
      text(ctx, v.name, inner.x + 62, y + 18, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 170 });
      text(ctx, v.act === 'msg' ? `「${v.msg}」` : ACT[v.act], inner.x + 62, y + 42, { size: 12, align: 'left', color: v.act === 'msg' ? C.inkSoft : '#2f6a1a', stroke: null, maxW: inner.w - 170 });
      text(ctx, agoText(t - v.at), inner.x + inner.w - 92, y + 18, { size: 11, align: 'right', color: C.inkSoft, stroke: null });
      ui.button(ctx, { id: 'vlGo' + i, x: inner.x + inner.w - 80, y: y + 12, w: 72, h: 38, text: '回访', color: 'blue', size: 15, onTap: () => { const p = LV.visitParams(S(), v.uid, now()); if (p && hasScene('visit')) { a.close(); goScene('visit', { ...p, from: 'farm' }); } } });
    });
  },
});

// ——— 农场路过访客：走到一块地边，浇水（水滴）/ 点赞（爱心）/ 留言（气泡），再走开 ———
// 一个访客在场 dur（18 秒）：前 7 秒走进来、中间 4 秒做事、后 7 秒走出去。
const IN = 7000, DO = 4000;
/** 现在在场的访客 */
export function activeVisitors(s, t) { return (LV.visitors(s, t, t - 30e3) || []).filter((v) => v.at <= t && t < v.at + v.dur).slice(0, 6); }
/** plotUV(i) → 那块地中心 [u, v]；toScreen(u, v) → [x, y]；z = 镜头缩放 */
export function drawFarmVisitors(ctx, s, t, plotUV, toScreen, z, edge) {
  const list = activeVisitors(s, t), ta = T(); if (!list.length) return false;
  for (const v of list) {
    const [pu, pv] = plotUV(v.plot), [eu, ev] = edge(v), k = t - v.at;
    const tgt = [pu + 0.55, pv - 0.35];
    let u, w, mode = 'walk', dir;
    if (k < IN) { const e = k / IN; u = eu + (tgt[0] - eu) * e; w = ev + (tgt[1] - ev) * e; dir = tgt[0] - tgt[1] - (eu - ev) > 0 ? 1 : -1; }
    else if (k < IN + DO) { u = tgt[0]; w = tgt[1]; mode = 'idle'; dir = -1; }
    else { const e = Math.min(1, (k - IN - DO) / IN); u = tgt[0] + (eu - tgt[0]) * e; w = tgt[1] + (ev - tgt[1]) * e; dir = eu - ev - (tgt[0] - tgt[1]) > 0 ? 1 : -1; }
    const [x, y] = toScreen(u, w), h = 46 * z;
    drawWalker(ctx, { id: v.hero, mode, dir, ph: (v.at % 1000) / 1000 }, x, y, h, ta);
    // 头上名字
    ctx.save(); ctx.font = 'bold 11px sans-serif'; const nw = ctx.measureText(v.name).width + 12; ctx.restore();
    ctx.save(); rr(ctx, x - nw / 2, y - h - 20, nw, 16, 8); fs(ctx, 'rgba(255,255,255,.88)', '#8a84a8', 1); ctx.restore();
    text(ctx, v.name, x, y - h - 12, { size: 11, color: '#3a2a6a', stroke: null });
    // 做事：水滴 / 爱心 / 话
    if (mode === 'idle' || (k >= IN + DO && k < IN + DO + 1500)) {
      const e = ((k - IN) % 1400) / 1400, [px, py] = toScreen(pu + 0.5, pv + 0.5);
      if (v.act === 'water') { drawArt(ctx, 'icon.water', px, py - 20 * z - e * 16, 22 * z, { alpha: 1 - e }); drawArt(ctx, 'fx.drop', px + 10, py - 6 - e * 10, 14 * z, { alpha: 1 - e }); }
      else if (v.act === 'like') drawArt(ctx, 'icon.heart', x, y - h - 30 - e * 22, 22, { alpha: 1 - e * 0.8 });
      else { ctx.save(); ctx.font = 'bold 12px sans-serif'; const mw = Math.min(150, ctx.measureText(v.msg).width + 16); ctx.restore(); card(ctx, { x: x - mw / 2, y: y - h - 50, w: mw, h: 24, color: '#ffffff' }); text(ctx, v.msg, x, y - h - 38, { size: 12, color: C.ink, stroke: null, maxW: mw - 10 }); }
    }
  }
  requestDraw();
  return true;
}
/** 「今天 N 人来过」小字（农场头像下面）；点开「今天来过」面板 */
export function drawTodayVisits(ctx, ui, x, y, openPanel) {
  const s = S(), n = LV.todayCount(s, now()); if (!n) return;
  const label = `今天 ${n} 人来过`;
  ctx.save(); ctx.font = 'bold 11px sans-serif'; const w = ctx.measureText(label).width + 22; ctx.restore();
  ctx.save(); rr(ctx, x, y - 9, w, 18, 9); fs(ctx, 'rgba(26,14,60,.55)'); ctx.restore();
  drawArt(ctx, 'icon.heart', x + 9, y, 12);
  text(ctx, label, x + 17, y + 1, { size: 11, align: 'left', lw: 2 });
  ui.hit('todayVisits', { x, y: y - 12, w, h: 24 }, () => openPanel('visitlog'));
}
void cfg; void flyText;
