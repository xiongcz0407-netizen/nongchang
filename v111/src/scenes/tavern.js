// 酒馆（开发2，4-02）：设计06 第二节 + 设计02 第三节 5。单抽 / 十连、「再 N 抽必出 SSR」、抽卡动画、第二天登录 SSR 三选一。
// 抽卡动画：卡背从下面一张张飞出排好 → 一张张自动翻（可点「全翻」/ 点一张翻一张）→ 品质光（N 灰、R 蓝、SR 紫光柱、
// SSR 金光柱 + 全屏闪 + 星星 + 长音 + 停下来大立绘「新英雄！」）；重复的写「星魂 ×N」。
// 小卖部等开发1 的 3-06（接口还没有）。逻辑只调开发1 的 core/gacha.js。
import { drawBg } from '../art/frames.js';
import { drawHeroBig, heroIdOfArt } from '../art/livebig.js';
import { requestDraw, goScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as G from '../core/gacha.js';
import * as Shop from '../core/shop.js';
import { createUI, text, pill, icon, toast, fmtNum, C, card, dim } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, drawQualityFrame, QUALITY, qLabel, qTier } from '../art/index.js';
import { rr, fs, star, circle } from '../art/draw.js';
import { navItems } from './farm.js';
import { friendsOpen } from '../core/friends.js';
import { drawMarquee } from '../ui/lively_ui.js'; // 16-01 跑马灯

const ui = createUI();
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const S = () => game.state;
let show = null;   // 抽卡动画：{ n, cards:[{ r, x, y, w, h, flipAt, flipped }], at, phase, auto, bigAt, big }
let day2Pick = null;
let shopOpen = false; // 小卖部（验收 4-02：3-06 逻辑好了）

function layout(view, n) {
  const cards = [];
  if (n === 1) { const w = 150, h = 216; cards.push({ x: (view.w - w) / 2, y: view.h * 0.3, w, h }); }
  else { const w = 66, h = 98, gx = 8, gy = 16, x0 = (view.w - (w * 5 + gx * 4)) / 2, y0 = view.h * 0.26; for (let i = 0; i < n; i++) cards.push({ x: x0 + (i % 5) * (w + gx), y: y0 + Math.floor(i / 5) * (h + gy), w, h }); }
  return cards;
}
function doPull(view, n) {
  const s = S(), c = G.canPull(s, n);
  if (!c.can) { toast(c.reason === 'tickets' ? '招募令不够' : '3 级开放', { color: 'red', icon: 'item.ticket' }); return; }
  const r = G.pull(s, n, now()); if (!r.ok) return;
  const pos = layout(view, n), t = T();
  show = { n, at: t, auto: true, big: null, cards: r.results.map((res, i) => ({ r: res, ...pos[i], flyAt: t + i * 70, flipAt: t + 700 + n * 70 + i * 260, flipped: false })) };
  sfx('gacha_fly'); game.changed('gacha'); requestDraw();
}
/** 友情召唤（12-06）：友情点一抽，出真英雄（传说+ 1%、传说 2%、史诗 11.5%、稀有 85.5%） */
function doFriendPull(view) {
  const s = S();
  if (!G.canFriendPull(s)) { toast('友情点不够', { color: 'red', icon: 'icon.friends' }); return; }
  const r = G.friendPull(s, now()); if (!r.ok) return;
  const pos = layout(view, 1), t = T();
  show = { n: 1, friend: true, at: t, auto: true, big: null, cards: [{ r: r.result, ...pos[0], flyAt: t, flipAt: t + 770, flipped: false }] };
  game.changed('gacha'); requestDraw();
}
function flipAll() { const t = T(); if (!show) return; for (const c of show.cards) if (!c.flipped) c.flipAt = Math.min(c.flipAt, t); }

function drawCardBack(ctx, c, sc) {
  ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.scale(sc, 1); ctx.translate(-c.w / 2, -c.h / 2);
  rr(ctx, 0, 0, c.w, c.h, 10); const g = ctx.createLinearGradient(0, 0, 0, c.h); g.addColorStop(0, '#6a4ad8'); g.addColorStop(1, '#2a1a6a'); fs(ctx, g, '#ffe25a', 2.5);
  rr(ctx, 5, 5, c.w - 10, c.h - 10, 7); fs(ctx, null, 'rgba(255,226,90,.5)', 1.5);
  star(ctx, c.w / 2, c.h / 2, c.w * 0.22, c.w * 0.09); fs(ctx, '#ffe25a', '#8a5a08', 1.5);
  ctx.restore();
}
function drawCardFront(ctx, c, sc, ta) {
  const h = cfg.hero[c.r.hero], q = c.r.q, Q = QUALITY[q];
  ctx.save(); ctx.translate(c.x + c.w / 2, c.y + c.h / 2); ctx.scale(sc, 1); ctx.translate(-c.x - c.w / 2, -c.y - c.h / 2);
  rr(ctx, c.x, c.y, c.w, c.h, 10); const g = ctx.createLinearGradient(0, c.y, 0, c.y + c.h); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g);
  ctx.save(); rr(ctx, c.x, c.y, c.w, c.h, 10); ctx.clip();
  drawHeroBig(ctx, c.r.hero, c.x + c.w / 2, c.y + c.h * 0.8, c.h * 0.78, { live: false });
  ctx.fillStyle = 'rgba(0,0,0,.4)'; ctx.fillRect(c.x, c.y + c.h * 0.8, c.w, c.h * 0.2);
  ctx.restore();
  text(ctx, h.name, c.x + c.w / 2, c.y + c.h * 0.9, { size: Math.max(11, c.w * 0.16), lw: 3, maxW: c.w - 6 });
  text(ctx, qLabel(q), c.x + 5, c.y + 11, { size: Math.max(10, c.w * 0.15), align: 'left', color: Q.light, lw: 3 });
  if (c.r.wish) { ctx.save(); rr(ctx, c.x + 4, c.y + c.h * 0.8 - 16, 34, 14, 7); fs(ctx, '#ff6fb0', '#fff', 1); ctx.restore(); text(ctx, '心愿', c.x + 21, c.y + c.h * 0.8 - 9, { size: 9, lw: 2 }); }
  drawQualityFrame(ctx, c.x, c.y, c.w, c.h, q, ta);
  if (c.r.isNew) { ctx.save(); rr(ctx, c.x + c.w - 34, c.y - 6, 38, 16, 8); fs(ctx, '#e8413b', '#fff', 1.5); ctx.restore(); text(ctx, 'NEW', c.x + c.w - 15, c.y + 2, { size: 10, lw: 2 }); }
  else { ctx.save(); rr(ctx, c.x + c.w - 44, c.y - 6, 48, 18, 9); fs(ctx, '#7a4ad8', '#fff', 1.5); ctx.restore(); icon(ctx, 'item.soul', c.x + c.w - 34, c.y + 3, 16); text(ctx, `×${c.r.soul}`, c.x + c.w - 24, c.y + 4, { size: 11, align: 'left', lw: 2.5 }); } // 重复的：碎片 ×N（画在卡里，不被下一排挡）
  ctx.restore();
}
function drawPillar(ctx, c, k, col) { // 品质光柱
  const a = Math.sin(Math.min(1, k) * Math.PI) * 0.9, cx = c.x + c.w / 2;
  const g = ctx.createLinearGradient(cx - c.w * 0.6, 0, cx + c.w * 0.6, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(0.5, col); g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.save(); ctx.globalAlpha = a; ctx.fillStyle = g; ctx.fillRect(cx - c.w * 0.6, 0, c.w * 1.2, c.y + c.h); ctx.restore();
}
function drawShow(ctx, view, ta) {
  dim(ctx, view, 0.72);
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { if (show.big) { show.big = null; requestDraw(); } else flipAll(); });
  let pending = 0;
  for (const c of show.cards) {
    if (ta < c.flyAt) { pending++; continue; }
    const fk = Math.min(1, (ta - c.flyAt) / 320), e = 1 - (1 - fk) ** 3;
    const y = view.h + 40 + (c.y - view.h - 40) * e;
    if (!c.flipped && ta >= c.flipAt && !show.big) {
      c.flipped = true; c.flippedAt = ta;
      const tr = qTier(c.r.q); // 13-08：传说+ / 超凡停下来出大立绘；传说紫光柱
      if (tr >= 3) { sfx(c.r.q === 'X' ? 'ur' : 'ssr'); show.flash = ta; show.big = { hero: c.r.hero, at: ta + 500, isNew: c.r.isNew, q: c.r.q }; }
      else sfx(tr === 2 ? 'sr' : 'card_flip');
    }
    const cc = { ...c, y };
    if (!c.flipped) { drawCardBack(ctx, cc, 1); pending++; }
    else {
      const k = (ta - c.flippedAt) / 260, sc = k < 0.5 ? 1 - k * 2 : Math.min(1, (k - 0.5) * 2);
      { const tr = qTier(c.r.q); if (tr >= 2) drawPillar(ctx, cc, (ta - c.flippedAt) / 900, tr === 4 ? 'rgba(255,110,80,.9)' : tr === 3 ? 'rgba(255,214,90,.9)' : 'rgba(190,130,255,.85)'); }
      if (k < 0.5) drawCardBack(ctx, cc, Math.max(0.02, sc)); else drawCardFront(ctx, cc, Math.max(0.02, sc), ta);
    }
    ui.hit('card' + show.cards.indexOf(c), { x: c.x, y: c.y, w: c.w, h: c.h }, () => { if (!c.flipped && !show.big) { c.flipAt = T(); requestDraw(); } });
  }
  // SSR 全屏闪 + 星星
  if (show.flash) { const k = (ta - show.flash) / 600; if (k < 1) { ctx.save(); ctx.globalAlpha = (1 - k) * 0.9; ctx.fillStyle = '#fff8d8'; ctx.fillRect(0, 0, view.w, view.h); ctx.restore(); } }
  // 大立绘「新英雄！」
  if (show.big && ta >= show.big.at) {
    const h = cfg.hero[show.big.hero], k = Math.min(1, (ta - show.big.at) / 400), e = 1 + 2.4 * (k - 1) ** 3 + 1.4 * (k - 1) ** 2;
    ctx.save(); ctx.fillStyle = 'rgba(20,10,40,.85)'; ctx.fillRect(0, 0, view.w, view.h); ctx.restore();
    const cx = view.w / 2, cy = view.h * 0.42;
    ctx.save(); ctx.translate(cx, cy); ctx.rotate(ta / 2400);
    for (let i = 0; i < 16; i++) { ctx.rotate(Math.PI / 8); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(-20, -view.h); ctx.lineTo(20, -view.h); ctx.closePath(); ctx.fillStyle = 'rgba(255,214,90,.16)'; ctx.fill(); }
    ctx.restore();
    for (let i = 0; i < 10; i++) { const ph = ((ta / 1600) + i * 0.13) % 1, sx = cx + Math.cos(i * 2.4) * (60 + ph * 140), sy = cy + Math.sin(i * 2.4) * (60 + ph * 140); ctx.globalAlpha = 1 - ph; star(ctx, sx, sy, 6, 2.4, 4, 0); fs(ctx, '#fff3a0'); ctx.globalAlpha = 1; }
    drawHeroBig(ctx, show.big.hero, cx, cy + 120 * e, 260 * Math.max(0.3, e)); // 13-02：抽到新英雄的大立绘会动
    text(ctx, show.big.isNew ? '新英雄！' : '又来了！', cx, view.h * 0.14, { size: 34, color: '#ffe25a', lw: 7 });
    { const bq = show.big.q || h.q; ctx.save(); rr(ctx, cx - 70, view.h * 0.14 + 28, 140, 30, 15); fs(ctx, (QUALITY[bq] || QUALITY.S).col, '#fff', 2); ctx.restore();
    text(ctx, qLabel(bq), cx, view.h * 0.14 + 43, { size: 18, lw: 4 }); }
    text(ctx, h.name, cx, cy + 160, { size: 30, color: '#ffe25a', lw: 6 });
    drawArt(ctx, `icon.faction.${h.faction}`, cx - 22, cy + 200, 34); drawArt(ctx, `icon.role.${h.role}`, cx + 22, cy + 200, 34);
    text(ctx, '点一下继续', cx, view.h - view.safe.bottom - 40, { size: 14, color: '#d8d0f0', lw: 3 });
    ui.hit('bigClose', { x: 0, y: 0, w: view.w, h: view.h }, () => { show.big = null; if (!show.cards.length) show = null; requestDraw(); }); // 最上面一层：点哪都关
  }
  // 全翻 / 完了
  const done = show.cards.every((c) => c.flipped) && !show.big && ta - Math.max(...show.cards.map((c) => c.flippedAt || 0)) > 300;
  const by = view.h - view.safe.bottom - 74;
  if (!done && !show.big) ui.button(ctx, { id: 'flipAll', x: view.w / 2 - 70, y: by, w: 140, h: 48, text: '全翻', color: 'yellow', size: 19, onTap: flipAll });
  if (done) {
    if (show.friend) ui.button(ctx, { id: 'again', x: view.w / 2 - 150, y: by, w: 140, h: 50, text: '再抽一次', sub: `${cfg.social.friendGacha.cost} 友情点`, icon: 'icon.friends', size: 17, color: G.canFriendPull(S()) ? 'green' : 'gray', onTap: () => doFriendPull(view) });
    else if (show.cls) ui.button(ctx, { id: 'again', x: view.w / 2 - 150, y: by, w: 140, h: 50, text: '再招一次', sub: `${show.n} 职业招募令`, icon: 'item.classTicket', size: 17, color: (S().res?.classTicket || 0) >= show.n ? 'blue' : 'gray', onTap: () => { const sel = show.cls; pop = { k: 'class', sel: sel.slice() }; show = null; requestDraw(); } });
    else ui.button(ctx, { id: 'again', x: view.w / 2 - 150, y: by, w: 140, h: 50, text: show.n === 10 ? '再十连' : '再抽一次', sub: `${show.n} 招募令`, icon: 'item.ticket', size: 17, color: G.canPull(S(), show.n).can ? 'blue' : 'gray', onTap: () => doPull(view, show.n) });
    ui.button(ctx, { id: 'showOk', x: view.w / 2 + 10, y: by, w: 140, h: 50, text: '好的', color: 'yellow', size: 19, onTap: () => { show = null; requestDraw(); } });
  }
}

function drawShop(ctx, view) { // 13-10：折扣商店（12-09）：6 格、原价划掉、X 折角标、金币 / 钻石价、刷新
  const s = S(), t = now(), list = Shop.shopToday(s, t), rf = Shop.refreshInfo ? Shop.refreshInfo(s, t) : null;
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { shopOpen = false; requestDraw(); });
  const x = 10, w = view.w - 20, cols = 3, gap = 8, cw = (w - 24 - gap * (cols - 1)) / cols, chh = cw * 1.55, rows = Math.ceil(list.length / cols);
  const h = 51 + 24 + rows * (chh + gap) + 62, y = Math.max(view.safe.top + 50, (view.h - h) / 2 - 20);
  const inner = ui.panel(ctx, { x, y, w, h, title: '折扣商店', onClose: () => { shopOpen = false; requestDraw(); } });
  list.forEach((it, i) => {
    const cx = inner.x + (i % cols) * (cw + gap), cy = inner.y + Math.floor(i / cols) * (chh + gap), sold = it.left <= 0;
    card(ctx, { x: cx, y: cy, w: cw, h: chh, color: sold ? '#e6e2ee' : undefined });
    ctx.save(); if (sold) ctx.globalAlpha = 0.45; if (it.hero) { ctx.save(); rr(ctx, cx + 6, cy + 6, cw - 12, cw * 0.68, 8); ctx.clip(); drawHeroBig(ctx, it.hero, cx + cw / 2, cy + cw * 0.78, cw * 0.9, { live: false }); ctx.restore(); drawArt(ctx, 'item.soul', cx + 18, cy + cw * 0.66, 22); } else drawArt(ctx, it.art, cx + cw / 2, cy + cw * 0.42, cw * 0.56); // 碎片：英雄大图半身 + 碎片角标 ctx.restore();
    text(ctx, `×${it.n}`, cx + cw - 10, cy + cw * 0.7, { size: 13, align: 'right', lw: 3 });
    text(ctx, it.hero ? `${cfg.hero[it.hero].name}碎片` : it.name, cx + cw / 2, cy + cw * 0.88, { size: 12, color: C.ink, stroke: null, maxW: cw - 6 });
    if (it.off && it.off < 1 && !sold) { ctx.save(); ctx.translate(cx + 4, cy + 4); ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(34, 0); ctx.lineTo(0, 34); ctx.closePath(); fs(ctx, '#e8413b'); ctx.restore(); ctx.save(); ctx.translate(cx + 15, cy + 15); ctx.rotate(-Math.PI / 4); text(ctx, `${Math.round(it.off * 10)}折`, 0, 0, { size: 11, lw: 2 }); ctx.restore(); }
    const curIc = it.cur === 'diamond' ? 'icon.diamond' : 'coin';
    if (it.orig && it.orig > it.price && !sold) { const oy = cy + cw * 0.88 + 17; text(ctx, fmtNum(it.orig), cx + cw / 2, oy, { size: 11, color: C.inkSoft, stroke: null }); ctx.save(); ctx.strokeStyle = C.inkSoft; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(cx + cw / 2 - 18, oy); ctx.lineTo(cx + cw / 2 + 18, oy); ctx.stroke(); ctx.restore(); }
    if (sold) text(ctx, '买过了', cx + cw / 2, cy + chh - 24, { size: 13, color: C.inkSoft, stroke: null });
    else ui.button(ctx, { id: 'buy' + i, x: cx + 4, y: cy + chh - 44, w: cw - 8, h: 38, text: fmtNum(it.price), icon: curIc, color: it.can ? 'blue' : 'gray', size: 15, onTap: () => {
      const r = Shop.buy(S(), i, now());
      if (r.ok) { sfx('cash'); toast(`买到了 ${it.name} ×${it.n}`, { icon: it.art }); game.changed('shop'); } else toast(r.reason === 'diamond' ? '钻石不够' : r.reason === 'gold' ? '金币不够' : '买过了', { color: 'red', icon: curIc });
    } });
  });
  if (rf) ui.button(ctx, { id: 'shopRefresh', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 54, w: 180, h: 50, text: '换一批', sub: rf.left <= 0 ? '今天换完了' : rf.cost ? `${rf.cost} 钻石` : `免费 ${rf.free}`, icon: rf.cost ? 'icon.diamond' : null, color: rf.can ? 'yellow' : 'gray', size: 17, onTap: () => {
    const r = Shop.refreshShop(S(), now()); if (!r || r.ok === false) { toast(r && r.reason === 'diamond' ? '钻石不够' : '今天换完了', { color: 'red', icon: 'icon.diamond' }); return; } sfx('card_flip'); game.changed('shop');
  } });
}

function drawDay2(ctx, view, ta) {
  const ids = G.day2Choices(S()); if (!ids) return;
  dim(ctx, view, 0.6);
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  const x = 10, w = view.w - 20, h = 360, y = view.h * 0.2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '第二天的礼物' });
  text(ctx, '选一个传说+英雄带回家', x + w / 2, inner.y + 12, { size: 16, color: C.ink, stroke: null });
  const cw = (inner.w - 20) / 3;
  ids.forEach((id, i) => {
    const hh = cfg.hero[id], cx = inner.x + i * (cw + 10), cy = inner.y + 32, ch = 190, sel = day2Pick === id;
    rr(ctx, cx, cy, cw, ch, 10); const g = ctx.createLinearGradient(0, cy, 0, cy + ch); g.addColorStop(0, QUALITY.SSR.light); g.addColorStop(1, QUALITY.SSR.col); fs(ctx, g);
    ctx.save(); rr(ctx, cx, cy, cw, ch, 10); ctx.clip(); drawHeroBig(ctx, id, cx + cw / 2, cy + ch - 30, 150, { live: false }); ctx.restore();
    text(ctx, hh.name, cx + cw / 2, cy + ch - 14, { size: 14, lw: 3, maxW: cw - 4 });
    drawQualityFrame(ctx, cx, cy, cw, ch, hh.q || 'S', ta);
    if (sel) { ctx.save(); rr(ctx, cx - 4, cy - 4, cw + 8, ch + 8, 12); ctx.setLineDash([7, 5]); ctx.lineDashOffset = -(ta / 60) % 12; fs(ctx, null, '#ffffff', 3.5); ctx.restore(); }
    ui.hit('d2_' + id, { x: cx, y: cy, w: cw, h: ch }, () => { day2Pick = id; requestDraw(); });
  });
  if (day2Pick) ui.button(ctx, { id: 'd2ok', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 52, w: 160, h: 50, text: '就要它', color: 'blue', size: 20, onTap: () => {
    const r = G.claimDay2(S(), day2Pick, now()); if (!r || r.ok === false) return;
    game.changed('day2'); sfx('ssr');
    const t = T(); show = { n: 1, at: t, big: { hero: day2Pick, at: t, isNew: true }, flash: t, cards: [] }; day2Pick = null; requestDraw();
  } });
}

// ——— 13-08：心愿单 / 200 抽自选 / 职业招募（12-06 结果文档第四节）———
let pop = null; // { k: 'wish' | 'ms' | 'class', sel: [] }
const ROLES = ['tank', 'warrior', 'archer', 'mage'];
function drawSideButtons(ctx, view, y) {
  const s = S(), ws = G.wishState(s), ml = G.milestoneLeft(s), every = cfg.gacha.milestone?.every || 200, ct = s.res?.classTicket || 0;
  const btn = (id, i, label, sub, ic, col, k, dot) => { ui.button(ctx, { id, x: 12, y: y + i * 52, w: 104, h: 46, text: label, sub, icon: ic, color: col, size: 14, onTap: () => { pop = { k, sel: k === 'wish' ? ws.ids.slice() : [] }; requestDraw(); } }); if (dot) { circle(ctx, 112, y + i * 52 + 4, 6); fs(ctx, '#e8413b', '#fff', 1.5); } };
  let i = 0;
  btn('wishBtn', i++, '心愿单', ws.open ? (ws.active ? `${ws.left} 抽必出` : ws.done ? '都拿到了' : '去选 2 个') : `${cfg.gacha.wish?.after || 100} 抽开`, 'icon.hero', ws.open ? 'yellow' : 'gray', 'wish', ws.open && !ws.ids.length);
  btn('msBtn', i++, '传说+自选', ml > 0 ? `能领 ${ml} 个` : `${(s.gacha.pulls || 0) % every}/${every} 抽`, 'icon.hero', ml > 0 ? 'green' : 'blue', 'ms', ml > 0);
  btn('classBtn', i++, '职业招募', `招募令 ${ct}`, 'item.classTicket', ct > 0 ? 'blue' : 'gray', 'class', false);
}
function heroGrid(ctx, inner, ids, sel, onTap, ta) {
  const cols = 4, gap = 8, cw = (inner.w - gap * (cols - 1)) / cols, ch = cw * 1.3;
  ids.forEach((id, i) => {
    const h = cfg.hero[id], x = inner.x + (i % cols) * (cw + gap), y = inner.y + 30 + Math.floor(i / cols) * (ch + gap), Q = QUALITY[h.q];
    ctx.save(); rr(ctx, x, y, cw, ch, 8); const g = ctx.createLinearGradient(0, y, 0, y + ch); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g); ctx.clip();
    drawHeroBig(ctx, id, x + cw / 2, y + ch * 0.82, ch * 0.72, { live: false }); ctx.fillStyle = 'rgba(20,10,40,.55)'; ctx.fillRect(x, y + ch - 20, cw, 20); ctx.restore();
    drawQualityFrame(ctx, x, y, cw, ch, h.q, ta); text(ctx, h.name, x + cw / 2, y + ch - 10, { size: 11, lw: 2.5, maxW: cw - 4 });
    if (S().heroes[id]) { ctx.save(); rr(ctx, x + cw - 30, y + 3, 27, 14, 7); fs(ctx, '#5a5470', '#fff', 1); ctx.restore(); text(ctx, '已有', x + cw - 16.5, y + 10, { size: 9, lw: 2 }); }
    if (sel.includes(id)) { ctx.save(); rr(ctx, x - 3, y - 3, cw + 6, ch + 6, 10); ctx.setLineDash([6, 4]); ctx.lineDashOffset = -(ta / 60) % 10; fs(ctx, null, '#ffffff', 3); ctx.restore(); }
    ui.hit('pick_' + id, { x, y, w: cw, h: ch }, () => onTap(id));
  });
}
function drawPop(ctx, view, ta) {
  const s = S(), close = () => { pop = null; requestDraw(); };
  dim(ctx, view, 0.55); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const x = 10, w = view.w - 20, y = view.safe.top + 70, h = view.h - y - view.safe.bottom - 90;
  if (pop.k === 'wish') {
    const ws = G.wishState(s), pick = cfg.gacha.wish?.pick || 2;
    const inner = ui.panel(ctx, { x, y, w, h, title: '心愿单', onClose: close });
    if (!ws.open) { text(ctx, `累计抽满 ${cfg.gacha.wish?.after || 100} 次开（现在 ${s.gacha.pulls || 0}）`, x + w / 2, inner.y + 60, { size: 15, color: C.ink, stroke: null }); return; }
    text(ctx, `选 ${pick} 个传说+，每 ${cfg.gacha.wish?.every || 30} 抽必出其中一个`, x + w / 2, inner.y + 10, { size: 14, color: C.ink, stroke: null });
    heroGrid(ctx, inner, ws.choices, pop.sel, (id) => { const i = pop.sel.indexOf(id); if (i >= 0) pop.sel.splice(i, 1); else { if (pop.sel.length >= pick) pop.sel.shift(); pop.sel.push(id); } requestDraw(); }, ta);
    ui.button(ctx, { id: 'wishOk', x: x + w / 2 - 80, y: y + h - 62, w: 160, h: 50, text: `定了（${pop.sel.length}/${pick}）`, color: pop.sel.length === pick ? 'blue' : 'gray', size: 18, onTap: () => { const r = G.setWish(S(), pop.sel); if (r.ok) { sfx('claim'); toast('心愿单定好了', { icon: 'icon.hero' }); game.changed('wish'); pop = null; } else toast(`选 ${pick} 个`, { color: 'red' }); } });
  } else if (pop.k === 'ms') {
    const ml = G.milestoneLeft(s), every = cfg.gacha.milestone?.every || 200;
    const inner = ui.panel(ctx, { x, y, w, h, title: '传说+ 自选', onClose: close });
    text(ctx, ml > 0 ? `能领 ${ml} 个，点一个带回家（已有的变碎片）` : `累计每 ${every} 抽送 1 个（还差 ${every - ((s.gacha.pulls || 0) % every)} 抽）`, x + w / 2, inner.y + 10, { size: 14, color: C.ink, stroke: null });
    heroGrid(ctx, inner, G.milestoneChoices(s), pop.sel, (id) => { if (ml <= 0) return; pop.sel = [id]; requestDraw(); }, ta);
    if (ml > 0) ui.button(ctx, { id: 'msOk', x: x + w / 2 - 80, y: y + h - 62, w: 160, h: 50, text: '就要它', color: pop.sel.length ? 'blue' : 'gray', size: 18, onTap: () => { const id = pop.sel[0]; if (!id) return; const r = G.claimMilestone(S(), id, now()); if (!r.ok) return; game.changed('milestone'); sfx(cfg.hero[id]?.q === 'X' ? 'ur' : 'ssr'); const t = T(); show = { n: 1, at: t, big: { hero: id, at: t, isNew: r.isNew, q: cfg.hero[id].q }, flash: t, cards: [] }; pop = null; requestDraw(); } });
  } else {
    const ct = s.res?.classTicket || 0;
    const inner = ui.panel(ctx, { x, y: y + 60, w, h: 330, title: '职业招募', onClose: close });
    text(ctx, '选 2 个职业，只出这两个职业的英雄', x + w / 2, inner.y + 10, { size: 14, color: C.ink, stroke: null });
    const bw = (inner.w - 24) / 4;
    ROLES.forEach((r, i) => { const on = pop.sel.includes(r), bx = inner.x + i * (bw + 8), by = inner.y + 34;
      ctx.save(); rr(ctx, bx, by, bw, bw + 24, 12); fs(ctx, on ? '#ffe9a0' : '#f4efe6', on ? '#f5a316' : '#c8bca8', on ? 3 : 1.5); ctx.restore();
      drawArt(ctx, `icon.role.${r}`, bx + bw / 2, by + bw / 2 + 2, bw * 0.62); text(ctx, cfg.battle.roleName?.[r] || r, bx + bw / 2, by + bw + 10, { size: 14, color: C.ink, stroke: null });
      ui.hit('role_' + r, { x: bx, y: by, w: bw, h: bw + 24 }, () => { const k = pop.sel.indexOf(r); if (k >= 0) pop.sel.splice(k, 1); else { if (pop.sel.length >= 2) pop.sel.shift(); pop.sel.push(r); } requestDraw(); }); });
    icon(ctx, 'item.classTicket', inner.x + 18, inner.y + bw + 92, 26); text(ctx, `职业招募令 ${ct}`, inner.x + 36, inner.y + bw + 93, { size: 15, align: 'left', color: C.ink, stroke: null });
    const go = (n) => () => { if (pop.sel.length !== 2) { toast('选 2 个职业', { color: 'red' }); return; } const r = G.pull(S(), n, now(), Math.random, { roles: pop.sel.slice() }); if (!r.ok) { toast(r.reason === 'tickets' ? '职业招募令不够' : '还不能招募', { color: 'red', icon: 'item.classTicket' }); return; } const pos = layout(view, n), t = T(); show = { n, cls: pop.sel.slice(), at: t, auto: true, big: null, cards: r.results.map((res, i) => ({ r: res, ...pos[i], flyAt: t + i * 70, flipAt: t + 700 + n * 70 + i * 260, flipped: false })) }; pop = null; sfx('gacha_fly'); game.changed('gacha'); requestDraw(); };
    const by2 = inner.y + inner.h - 58, ok = pop.sel.length === 2;
    ui.button(ctx, { id: 'cls1', x: inner.x, y: by2, w: inner.w / 2 - 6, h: 52, text: '招 1 次', sub: '1 职业招募令', color: ok && ct >= 1 ? 'blue' : 'gray', size: 17, onTap: go(1) });
    ui.button(ctx, { id: 'cls10', x: inner.x + inner.w / 2 + 6, y: by2, w: inner.w / 2 - 6, h: 52, text: '招 10 次', sub: '10 职业招募令', color: ok && ct >= 10 ? 'yellow' : 'gray', size: 17, onTap: go(10) });
  }
}

function drawRoom(ctx, view) { // 酒馆里面：木墙、吧台、吊灯、酒桶
  if (drawBg(ctx, 'tavern', view)) return; // 13-06：出图的酒馆
  const g = ctx.createLinearGradient(0, 0, 0, view.h); g.addColorStop(0, '#5a3a24'); g.addColorStop(1, '#2a1a10'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  ctx.strokeStyle = 'rgba(30,15,5,.45)'; ctx.lineWidth = 2; for (let x = 0; x < view.w; x += 48) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, view.h * 0.62); ctx.stroke(); }
  for (const lx of [view.w * 0.25, view.w * 0.75]) { ctx.strokeStyle = '#2a1a10'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(lx, 0); ctx.lineTo(lx, 120); ctx.stroke(); const lg = ctx.createRadialGradient(lx, 130, 4, lx, 130, 120); lg.addColorStop(0, 'rgba(255,220,140,.55)'); lg.addColorStop(1, 'rgba(255,220,140,0)'); ctx.fillStyle = lg; ctx.fillRect(lx - 120, 10, 240, 240); circle(ctx, lx, 128, 12); fs(ctx, '#ffe9a0', '#2a1a10', 2); }
  const by = view.h * 0.62; ctx.fillStyle = '#7a4a24'; ctx.fillRect(0, by, view.w, 40); ctx.fillStyle = '#9a6234'; ctx.fillRect(0, by, view.w, 8); ctx.fillStyle = '#3a2210'; ctx.fillRect(0, by + 40, view.w, view.h);
  for (const [bx, sc] of [[40, 1], [view.w - 46, 0.9]]) { ctx.save(); ctx.translate(bx, by - 2); ctx.scale(sc, sc); rr(ctx, -26, -60, 52, 60, 14); fs(ctx, '#a8683a', '#2a1a10', 2); for (const yy of [-48, -12]) { ctx.fillStyle = '#5a5a6a'; ctx.fillRect(-26, yy, 52, 5); } ctx.restore(); }
}

const scene = {
  tickMs: 1000,
  enter() { show = null; day2Pick = null; shopOpen = false; pop = null; },
  update() { return !!show || ui.busy() || !!G.day2Choices(S()); },
  draw(ctx, view) {
    const s = S(), ta = T();
    ui.begin();
    drawRoom(ctx, view);
    // 顶上：招募令 + 金币
    const top = view.safe.top + 6;
    pill(ctx, { x: 12, y: top, h: 28, icon: 'item.ticket', text: String(G.tickets(s)) });
    pill(ctx, { x: 120, y: top, h: 28, icon: 'coin', text: fmtNum(s.gold) });
    text(ctx, '酒馆', view.w / 2, top + 74, { size: 34, color: '#ffe25a', lw: 7 });
    // 柜台上的招牌英雄
    drawHeroBig(ctx, 'scarecrow_knight', view.w / 2, view.h * 0.62, 190, { live: false });
    // 保底：再 N 抽必出 SSR（设计05「差一点」）
    const left = G.pityLeft(s), pity = cfg.gacha.pity || 50;
    const px = 30, py = view.h * 0.66, pw = view.w - 60;
    ctx.save(); rr(ctx, px, py, pw, 18, 9); fs(ctx, 'rgba(0,0,0,.45)', '#ffe25a', 1.5); rr(ctx, px + 2, py + 2, Math.max(14, (pw - 4) * (1 - left / pity)), 14, 7); fs(ctx, '#f5a316'); ctx.restore();
    text(ctx, `再 ${left} 抽必出传说+`, view.w / 2, py + 9.5, { size: 13, lw: 3 });
    // 单抽 / 十连
    const by = view.h * 0.72, bw = (view.w - 48) / 2;
    ui.button(ctx, { id: 'pull1', x: 16, y: by, w: bw, h: 64, text: '单抽', sub: '1 招募令', icon: 'item.ticket', color: G.canPull(s, 1).can ? 'blue' : 'gray', size: 22, onTap: () => doPull(view, 1) });
    ui.button(ctx, { id: 'pull10', x: 32 + bw, y: by, w: bw, h: 64, text: '十连', sub: '10 招募令 · 必出史诗', icon: 'item.ticket', color: G.canPull(s, 10).can ? 'yellow' : 'gray', size: 22, onTap: () => doPull(view, 10) });
    // 友情招募（8 级，好友开了）
    if (friendsOpen(s)) ui.button(ctx, { id: 'pullF', x: 16, y: by + 72, w: view.w - 32, h: 52, text: '友情召唤', sub: `${cfg.social.friendGacha.cost} 友情点 · 有 ${fmtNum(s.friendPts || 0)}`, icon: 'icon.friends', color: G.canFriendPull(s) ? 'green' : 'gray', size: 17, onTap: () => doFriendPull(view) });
    // 底栏
    const items = navItems();
    ui.nav(ctx, view, { items, sel: 4, onTap: (i) => { if (items[i].scene !== 'tavern') goScene(items[i].scene); }, onLocked: (i) => { if (items[i].lockText) toast(`${items[i].need} 级开放`, { icon: 'lock' }); } });
    // 小卖部入口（右上，招牌下面）
    ui.button(ctx, { id: 'shop', x: view.w - 112, y: top + 100, w: 100, h: 44, text: '折扣商店', icon: 'coin', color: 'yellow', size: 14, onTap: () => { shopOpen = true; requestDraw(); } });
    drawSideButtons(ctx, view, top + 100);
    if (!show && !shopOpen && !pop) drawMarquee(ctx, view, ui, top + 44, 12, view.w - 12); // 16-01
    if (show) drawShow(ctx, view, ta); else if (shopOpen) drawShop(ctx, view); else if (pop) drawPop(ctx, view, ta); else drawDay2(ctx, view, ta);
    ui.fx(ctx, view);
  },
  pointer(ev) { ui.pointer(ev); requestDraw(); },
};
export default { name: 'tavern', scene };
export const _tavern = { ui, get show() { return show; }, doPull, flipAll, openShop: () => { shopOpen = true; }, openPop: (k) => { pop = { k, sel: k === 'wish' ? G.wishState(S()).ids.slice() : [] }; requestDraw(); }, get pop() { return pop; } };
