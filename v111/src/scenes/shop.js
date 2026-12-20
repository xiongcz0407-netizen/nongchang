// 商城 + 邮箱（开发2，13-13，设计13 / 12-13 结果文档第七节）。不真付钱：点价格 = 确认框「向管理员申请购买」→ 写申请 → GM 批了发邮件 → 邮箱领。
// 商城 6 个页签：首充（横幅 + 3 天）、月卡（小 / 大，每天领、剩几天）、战令（50 级两条线、一键领）、礼包（每日 / 每周特惠、成长基金、弹窗礼包）、
// 钻石（6 档，首次双倍）、VIP（徽章、经验条、特权、每级礼包）。右上「我的申请」。邮箱：goScene('shop', { mail: true })。
// 弹窗礼包（抽到传说+ / 打输了 / 13、16、23 级）：drawPopupGift 在农场画。逻辑只调开发1 的 core/paid.js、core/mail.js、save/paid.js。
import { drawBgIn } from '../art/frames.js';
import { requestDraw, goScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import { bus } from '../core/events.js';
import * as P from '../core/paid.js';
import * as M from '../core/mail.js';
import * as PS from '../save/paid.js';
import * as GD from '../core/guide.js';
import { createUI, text, pill, toast, fmtNum, fmtTime, C, card, dim, bar, redDot, flyText } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, artInfo, QUALITY } from '../art/index.js';
import { rr, fs, circle } from '../art/draw.js';

const ui = createUI();
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const S = () => game.state;
const TABS = [['first', '首充'], ['card', '月卡'], ['pass', '战令'], ['gift', '礼包'], ['diamond', '钻石'], ['vip', 'VIP']];
let tab = 'diamond', mailMode = false, mailSel = null, reqOpen = false, confirmBuy = null, got = null, passPage = 0, vipSel = 1, backTo = 'farm', pickA = false;

// ——— 小工具 ———
export function giveArt(k) {
  if (k === 'gold') return 'icon.coin'; if (k === 'diamond') return 'icon.diamond'; if (k === 'hero') return 'icon.hero';
  if (k === 'pickS' || k === 'pickX') return 'icon.hero'; if (k === 'frame') return 'frame.season';
  return artInfo(`item.${k}`) ? `item.${k}` : 'icon.chest';
}
/** 奖励格子一排 */
export function cells(ctx, r, x, y, sz = 40, o = {}) {
  const list = Object.entries(r || {}).filter(([, v]) => v);
  const step = sz + (o.gap ?? 6), w = list.length * step - (o.gap ?? 6), x0 = o.align === 'right' ? x - w : o.align === 'center' ? x - w / 2 : x;
  list.forEach(([k, v], i) => {
    const cx = x0 + i * step, hero = k === 'hero' && cfg.hero[v];
    ctx.save(); rr(ctx, cx, y, sz, sz, 8); fs(ctx, o.dim ? '#e4e0ea' : '#fff6e0', o.dim ? '#c8c2d4' : '#e0b860', 1.5); ctx.restore();
    if (hero) { const Q = QUALITY[hero.q] || QUALITY.R; ctx.save(); rr(ctx, cx + 2, cy0(y), sz - 4, sz - 4, 7); fs(ctx, Q.col); ctx.clip(); drawArt(ctx, hero.art, cx + sz / 2, y + sz - 2, sz * 0.9); ctx.restore(); }
    else drawArt(ctx, giveArt(k), cx + sz / 2, y + sz / 2 - 2, sz * 0.72, { alpha: o.dim ? 0.6 : 1 });
    const label = hero ? '' : k === 'pickS' ? '自选' : k === 'pickX' ? '超凡' : k === 'frame' ? '' : k === 'pickShardA' ? `自选${v}` : fmtNum(v);
    if (label) text(ctx, label, cx + sz - 3, y + sz - 7, { size: Math.max(9, sz * 0.26), align: 'right', lw: 3 });
  });
  return w;
}
const cy0 = (y) => y + 2;
const yuan = (n) => `¥${n}`;
const REASON = { pending: '等待批准', limit: '买完了', vip: 'VIP 不够', hidden: '已过期', bad: '没有这个', off: '还没开', got: '领过了', later: '还不能领', none: '没有' };
/** 价格按钮：能买 → 确认框；等待批准 → 灰；买完了 → 灰 */
function priceBtn(ctx, id, x, y, w, h, v, size = 17) {
  const label = v.pending ? '等待批准' : !v.can ? REASON[v.reason] || '不能买' : yuan(v.price);
  ui.button(ctx, { id, x, y, w, h, text: label, color: v.can ? 'green' : v.pending ? 'yellow' : 'gray', size: v.can ? size : size - 3, onTap: () => { if (!v.can) { toast(REASON[v.reason] || '现在不能买', { color: v.pending ? undefined : 'red' }); return; } confirmBuy = v.id; requestDraw(); } });
}
async function doRequest(id) {
  const s = S(), t = now(), r = P.requestBuy(s, id, t); confirmBuy = null;
  if (!r.ok) { toast(REASON[r.reason] || '现在不能买', { color: 'red' }); return; }
  game.changed('paid'); sfx('ticket');
  const up = await PS.postRequest(s, r.req);
  if (!up || !up.ok) { delete P.pst(s).req[r.req.id]; game.changed('paid'); toast('没连上，等一下再试', { color: 'red' }); requestDraw(); return; } // 没发出去：本地也不留，免得一直「等待批准」
  toast('申请发出去了', { icon: 'icon.mail' }); requestDraw();
}
const claimed = (give, snd = 'claim') => { if (!give || !Object.keys(give).length) return; got = give; sfx(snd); game.changed('paid'); };

// ——— 页签：首充 ———
function tabFirst(ctx, v, a) {
  const s = S(), t = now(), fv = P.firstView(s, t), it = P.itemOf('firstpay'), sv = P.shopItemView(s, 'firstpay', t);
  const bh = Math.round(a.w * 0.62), r = { x: a.x, y: a.y, w: a.w, h: bh };
  ctx.save(); rr(ctx, r.x, r.y, r.w, r.h, 14); ctx.clip(); if (!drawBgIn(ctx, 'shop_firstpay', r, 0.4)) { ctx.fillStyle = '#ffb020'; ctx.fillRect(r.x, r.y, r.w, r.h); drawArt(ctx, 'hero.corn_gunner', r.x + r.w * 0.7, r.y + r.h - 8, r.h * 0.9); } ctx.restore();
  ctx.save(); rr(ctx, r.x, r.y, r.w, r.h, 14); fs(ctx, null, '#8a4a06', 3); ctx.restore();
  text(ctx, `首充 ${it.price} 元`, r.x + r.w * 0.3, r.y + 36, { size: 30, color: '#ffe25a', lw: 7, stroke: '#8a2a06' });
  text(ctx, cfg.hero.corn_gunner?.name || '玉米炮手', r.x + r.w * 0.3, r.y + 72, { size: 18, color: '#fff', lw: 5, stroke: '#8a2a06' });
  // 3 天
  const dy = r.y + bh + 10, cw = (a.w - 16) / 3;
  it.days.forEach((g, i) => {
    const d = fv.bought ? fv.days[i] : null, st = d ? d.state : 'later', cx = a.x + i * (cw + 8);
    card(ctx, { x: cx, y: dy, w: cw, h: 128, color: st === 'ready' ? '#fff4c8' : st === 'got' ? '#e6f6dc' : C.card, line: st === 'ready' ? '#ffb020' : undefined });
    text(ctx, `第 ${i + 1} 天`, cx + cw / 2, dy + 16, { size: 14, color: C.ink, stroke: null });
    const ks = Object.entries(g), cz = Math.min(48, (cw - 12) / ks.length - 4);
    ks.forEach(([k, n], j) => cells(ctx, { [k]: n }, cx + cw / 2 + (j - (ks.length - 1) / 2) * (cz + 4), dy + 34, cz, { align: 'center', dim: st === 'got' }));
    text(ctx, st === 'got' ? '已领' : st === 'ready' ? '能领' : '', cx + cw / 2, dy + 110, { size: 13, color: st === 'got' ? '#2f9a22' : '#e8701a', stroke: null });
  });
  const by = dy + 140;
  if (!fv.bought) priceBtn(ctx, 'buyFirst', a.x + a.w / 2 - 90, by, 180, 56, sv, 22);
  else { const can = fv.days.some((d) => d.state === 'ready'); ui.button(ctx, { id: 'firstGet', x: a.x + a.w / 2 - 90, y: by, w: 180, h: 56, text: can ? '领取' : '明天再来', color: can ? 'green' : 'gray', size: 20, onTap: () => { const before = JSON.stringify(s.res) + s.gold; const r2 = P.claimFirst(S(), now()); if (!r2.ok) return toast('明天再来'); claimed(fv.days.filter((d) => d.state === 'ready').reduce((o, d) => Object.assign(o, d.give), {})); void before; } }); }
}
// ——— 页签：月卡 ———
const PRIV = { small: (c) => [`挂机 +${Math.round(c.idleBonus * 100)}%`, `快速挂机免费 +${c.quickFree}`], big: (c) => [`挂机上限 +${c.idleMaxH} 小时`, `订单每天 +${c.orderBonus}`, `点金免费 +${c.alchemyFree}`] };
function tabCard(ctx, v, a) {
  const s = S(), t = now(), C2 = cfg.shop_paid.cards, ch = (a.h - 12) / 2;
  ['small', 'big'].forEach((k, i) => {
    const it = cfg.shop_paid.items.find((x) => x.card === k), cv = P.cardView(s, k, t), sv = P.shopItemView(s, it.id, t), y = a.y + i * (ch + 12);
    card(ctx, { x: a.x, y, w: a.w, h: ch, color: k === 'big' ? '#fff6e0' : '#eef6ff', line: k === 'big' ? '#ffb020' : '#6ab8f0' });
    drawArt(ctx, `card.month_${k}`, a.x + 70, y + 66, 120);
    text(ctx, it.name, a.x + 140, y + 22, { size: 20, align: 'left', color: C.ink, stroke: null });
    // 马上给 + 每天给
    text(ctx, '马上', a.x + 140, y + 54, { size: 12, align: 'left', color: C.inkSoft, stroke: null }); cells(ctx, it.now, a.x + 176, y + 36, 36);
    text(ctx, `每天 × ${it.days}`, a.x + 140, y + 98, { size: 12, align: 'left', color: C.inkSoft, stroke: null }); cells(ctx, it.daily, a.x + 202, y + 80, 36);
    PRIV[k](C2[k]).forEach((line, j) => text(ctx, line, a.x + 14, y + 136 + j * 20, { size: 13, align: 'left', color: '#2f9a22', stroke: null }));
    const by = y + ch - 54;
    if (cv.on) { text(ctx, `剩 ${cv.left} 天`, a.x + a.w - 12, y + 22, { size: 15, align: 'right', color: cv.warn ? C.red : '#2f9a22', stroke: null }); ui.button(ctx, { id: 'cardGet_' + k, x: a.x + a.w - 248, y: by, w: 116, h: 46, text: cv.canClaim ? '今天领' : '领过了', color: cv.canClaim ? 'green' : 'gray', size: 16, onTap: () => { const r = P.claimCard(S(), k, now()); if (!r.ok) return toast('明天再来'); claimed(r.give); } }); }
    priceBtn(ctx, 'buyCard_' + k, a.x + a.w - 124, by, 116, 46, sv);
  });
}
// ——— 页签：战令 ———
function tabPass(ctx, v, a) {
  const s = S(), t = now(), pv = P.passView(s), sv = P.shopItemView(s, 'pass', t), PC = cfg.shop_paid.pass;
  card(ctx, { x: a.x, y: a.y, w: a.w, h: 96, color: '#f4ecff', line: '#a06ae8' });
  drawArt(ctx, 'icon.passchest', a.x + 50, a.y + 48, 84);
  text(ctx, `第 ${pv.season} 赛季战令`, a.x + 100, a.y + 20, { size: 17, align: 'left', color: C.ink, stroke: null });
  ctx.save(); circle(ctx, a.x + 118, a.y + 56, 18); fs(ctx, '#a06ae8', '#fff', 2.5); ctx.restore(); text(ctx, String(pv.lv), a.x + 118, a.y + 56, { size: 16, lw: 3 });
  const exIn = pv.exp % PC.perLv; bar(ctx, { x: a.x + 142, y: a.y + 49, w: a.w - 270, h: 14, v: pv.lv >= PC.maxLv ? 1 : exIn / PC.perLv, color: '#a06ae8' });
  text(ctx, pv.lv >= PC.maxLv ? '满级' : `${exIn}/${PC.perLv}`, a.x + 142 + (a.w - 270) / 2, a.y + 56, { size: 10, lw: 2 });
  if (pv.premium) { ctx.save(); rr(ctx, a.x + a.w - 120, a.y + 34, 110, 40, 12); fs(ctx, '#e6f6dc', '#3fbf2e', 2); ctx.restore(); text(ctx, '已解锁', a.x + a.w - 65, a.y + 54, { size: 16, color: '#2f9a22', stroke: null }); }
  else priceBtn(ctx, 'buyPass', a.x + a.w - 120, a.y + 30, 110, 46, sv);
  // 列头
  const ly = a.y + 108, colF = a.x + 70, colP = a.x + a.w * 0.58;
  text(ctx, '免费', colF + 40, ly + 8, { size: 15, lw: 3 }); text(ctx, '高级', colP + 50, ly + 8, { size: 15, color: '#ffd24a', lw: 3 });
  // 一页 8 级
  const per = 8, rh = Math.min(62, (a.h - 108 - 30 - 56) / per), pages = Math.ceil(PC.maxLv / per); passPage = Math.max(0, Math.min(pages - 1, passPage));
  pv.rows.slice(passPage * per, passPage * per + per).forEach((r, i) => {
    const ry = ly + 24 + i * rh, reached = pv.lv >= r.lv;
    ctx.save(); rr(ctx, a.x, ry, a.w, rh - 4, 10); fs(ctx, reached ? '#fffbe8' : '#f4f2f8', reached ? '#ffd24a' : '#e0dcea', 1.2); ctx.restore();
    ctx.save(); circle(ctx, a.x + 26, ry + (rh - 4) / 2, 16); fs(ctx, reached ? '#a06ae8' : '#b8b2c8', '#fff', 2); ctx.restore(); text(ctx, String(r.lv), a.x + 26, ry + (rh - 4) / 2, { size: 13, lw: 2 });
    const cz = rh - 12;
    if (r.free) { cells(ctx, r.free, colF, ry + 4, cz, { dim: r.freeState === 'got' }); if (r.freeState === 'got') text(ctx, '✓', colF + cz + 14, ry + rh / 2, { size: 18, color: '#2f9a22', stroke: null }); }
    cells(ctx, r.paid, colP, ry + 4, cz, { dim: r.paidState === 'got' || !pv.premium });
    if (r.paidState === 'got') text(ctx, '✓', colP + Object.keys(r.paid).length * (cz + 6) + 8, ry + rh / 2, { size: 18, color: '#2f9a22', stroke: null });
    else if (!pv.premium) drawArt(ctx, 'lock', colP + Object.keys(r.paid).length * (cz + 6) + 10, ry + rh / 2, 20);
  });
  const by = a.y + a.h - 50, ready = pv.rows.some((r) => r.freeState === 'ready' || r.paidState === 'ready');
  ui.button(ctx, { id: 'passPrev', x: a.x, y: by, w: 60, h: 46, text: '◀', color: passPage > 0 ? 'blue' : 'gray', size: 18, onTap: () => { passPage -= 1; requestDraw(); } });
  text(ctx, `${passPage * per + 1}～${Math.min(PC.maxLv, passPage * per + per)}`, a.x + 96, by + 23, { size: 13, color: '#fff', lw: 3 });
  ui.button(ctx, { id: 'passNext', x: a.x + 132, y: by, w: 60, h: 46, text: '▶', color: passPage < pages - 1 ? 'blue' : 'gray', size: 18, onTap: () => { passPage += 1; requestDraw(); } });
  ui.button(ctx, { id: 'passGet', x: a.x + a.w - 150, y: by, w: 150, h: 48, text: '一键领取', color: ready ? 'green' : 'gray', size: 18, onTap: () => {
    const before = P.passView(S()), r = P.claimPass(S()); if (!r.ok) return toast('没有能领的');
    const sum = {}; for (const x of before.rows) { if (x.freeState === 'ready') for (const [k, n] of Object.entries(x.free)) sum[k] = (sum[k] || 0) + (typeof n === 'number' ? n : 1); if (x.paidState === 'ready') for (const [k, n] of Object.entries(x.paid)) sum[k] = (sum[k] || 0) + (typeof n === 'number' ? n : 1); }
    claimed(sum);
  } });
}
// ——— 页签：礼包 ———
function tabGift(ctx, v, a) {
  const s = S(), t = now(), list = P.shopTab(s, 'gift', t);
  const fundOn = P.fundView(s).on, rows = list.filter((x) => x.kind !== 'fund' || !fundOn).sort((a1, b1) => (b1.kind === 'popup') - (a1.kind === 'popup')); // 限时的放最上面
  let y = a.y; const rh = 76;
  // 成长基金买了：单独一块
  if (fundOn) {
    const fv = P.fundView(s), n = fv.list.length, cw = (a.w - 16) / n;
    card(ctx, { x: a.x, y, w: a.w, h: 118, color: '#fff6e0', line: '#ffb020' });
    text(ctx, '成长基金', a.x + 12, y + 16, { size: 16, align: 'left', color: C.ink, stroke: null });
    fv.list.forEach((r, i) => { const cx = a.x + 8 + i * cw; cells(ctx, { diamond: r.diamond }, cx + cw / 2, y + 40, Math.min(40, cw - 4), { align: 'center', dim: r.state === 'got' }); text(ctx, `${r.lv}级`, cx + cw / 2, y + 94, { size: 11, color: r.state === 'ready' ? '#e8701a' : r.state === 'got' ? '#2f9a22' : C.inkSoft, stroke: null }); });
    const ready = fv.list.some((r) => r.state === 'ready');
    ui.button(ctx, { id: 'fundGet', x: a.x + a.w - 96, y: y + 4, w: 88, h: 30, text: '领取', color: ready ? 'green' : 'gray', size: 14, onTap: () => { const before = P.fundView(S()).list.filter((r) => r.state === 'ready').reduce((n, r) => n + r.diamond, 0); const r = P.claimFund(S()); if (r.ok) claimed({ diamond: before }); } });
    y += 124;
  }
  rows.forEach((g) => {
    if (y + rh > a.y + a.h) return;
    const it = P.itemOf(g.id), popup = g.kind === 'popup';
    card(ctx, { x: a.x, y, w: a.w, h: rh - 6, color: popup ? '#ffeef0' : C.card, line: popup ? '#e8413b' : undefined });
    drawArt(ctx, g.art || 'icon.chest', a.x + 38, y + 34, 54);
    text(ctx, g.name, a.x + 74, y + 16, { size: 15, align: 'left', color: popup ? C.red : C.ink, stroke: null, maxW: a.w - 200 });
    if (g.kind === 'fund') text(ctx, `${it.fund.length} 档 共 ${fmtNum(it.fund.reduce((n, [, d]) => n + d, 0))}`, a.x + 74, y + 40, { size: 12, align: 'left', color: C.inkSoft, stroke: null }), drawArt(ctx, 'icon.diamond', a.x + 196, y + 40, 18);
    else cells(ctx, it.give, a.x + 74, y + 30, 38);
    // 限购：今天 / 本周 / 只能一次
    const lim = it.limit, per = lim ? { day: '今天', week: '本周', once: '限', season: '本赛季' }[lim.per] : '';
    if (popup) { const p = (P.pst(s).popup.list || []).find((x) => x.item === g.id); if (p) text(ctx, fmtTime(Math.max(0, p.until - t)), a.x + a.w - 12, y + 14, { size: 12, align: 'right', color: C.red, stroke: null }); }
    else if (lim && g.left !== Infinity) text(ctx, `${per} ${g.left}/${lim.n}`, a.x + a.w - 12, y + 14, { size: 12, align: 'right', color: g.left ? C.inkSoft : C.red, stroke: null });
    priceBtn(ctx, 'buy_' + g.id, a.x + a.w - 104, y + 24, 96, 40, g, 16);
    y += rh;
  });
  if ((P.pst(s).pickA || 0) > 0) ui.button(ctx, { id: 'pickA', x: a.x, y: a.y + a.h - 46, w: a.w, h: 44, text: `传说碎片自选 ×${P.pst(s).pickA}`, icon: 'icon.hero', color: 'red', size: 16, onTap: () => { pickA = true; requestDraw(); } });
}
// ——— 页签：钻石 ———
function tabDiamond(ctx, v, a) {
  const s = S(), t = now(), list = P.shopTab(s, 'diamond', t), cw = (a.w - 10) / 2, ch = Math.min(190, (a.h - 20) / 3);
  list.forEach((d, i) => {
    const x = a.x + (i % 2) * (cw + 10), y = a.y + Math.floor(i / 2) * (ch + 10), it = P.itemOf(d.id);
    card(ctx, { x, y, w: cw, h: ch, color: '#fff8f0' });
    drawArt(ctx, d.art, x + cw / 2, y + ch * 0.38, ch * 0.5);
    text(ctx, fmtNum(it.give.diamond), x + cw / 2 - 8, y + ch * 0.68, { size: 20, color: C.ink, stroke: null }); drawArt(ctx, 'icon.diamond', x + cw / 2 + measureN(it.give.diamond) + 4, y + ch * 0.68, 20);
    if (d.double) { ctx.save(); ctx.translate(x + 30, y + 22); ctx.rotate(-0.3); rr(ctx, -30, -12, 60, 24, 10); fs(ctx, '#e8413b', '#fff', 2); ctx.restore(); text(ctx, '首次×2', x + 30, y + 22, { size: 12, lw: 2 }); }
    priceBtn(ctx, 'buy_' + d.id, x + 10, y + ch - 44, cw - 20, 38, d, 17);
  });
}
const measureN = (n) => String(fmtNum(n)).length * 6;
// ——— 页签：VIP ———
/** VIP 徽章 + 数字（出图牌子是空的，数字代码画） */
export function drawVip(ctx, lv, x, y, size) { drawArt(ctx, `vip.badge.${Math.max(0, Math.min(12, lv))}`, x, y, size); text(ctx, String(lv), x, y - size * 0.02, { size: size * 0.32, color: '#fff', lw: Math.max(2, size * 0.06), stroke: '#5a2a06', weight: '900' }); }
function vipPriv(lv) {
  const V = cfg.shop_paid.vip, out = [];
  if (!lv) return out;
  out.push(`挂机 +${Math.round(V.idlePerLv * lv * 100)}%`);
  const al = Math.floor(lv / V.alchemyEvery); if (al) out.push(`点金次数 +${al}`);
  const q = V.quickAt.filter((l) => lv >= l).length; if (q) out.push(`快速挂机 +${q}`);
  const tr = V.trialAt.filter((l) => lv >= l).length; if (tr) out.push(`试炼次数 +${tr}`);
  const ak = V.arenaTkAt.filter((l) => lv >= l).length * V.arenaTk; if (ak) out.push(`竞技券上限 +${ak}`);
  if (lv >= V.buildAt) out.push('建造队列 +1');
  return out;
}
function tabVip(ctx, v, a) {
  const s = S(), vv = P.vipView(s), V = cfg.shop_paid.vip;
  card(ctx, { x: a.x, y: a.y, w: a.w, h: 96, color: '#fff6e0', line: '#ffb020' });
  drawVip(ctx, vv.lv, a.x + 50, a.y + 48, 80);
  text(ctx, `VIP ${vv.lv}`, a.x + 100, a.y + 24, { size: 20, align: 'left', color: '#8a4a06', stroke: null });
  if (vv.next != null) { bar(ctx, { x: a.x + 100, y: a.y + 46, w: a.w - 112, h: 16, v: Math.min(1, vv.exp / vv.next), color: '#ffb020' }); text(ctx, `${fmtNum(vv.exp)}/${fmtNum(vv.next)}`, a.x + 100 + (a.w - 112) / 2, a.y + 54, { size: 11, lw: 2 }); text(ctx, `再充 ${Math.ceil((vv.next - vv.exp) / cfg.shop_paid.vipPerYuan)} 元到 VIP ${vv.lv + 1}`, a.x + 100, a.y + 80, { size: 12, align: 'left', color: C.inkSoft, stroke: null }); }
  else text(ctx, '满级', a.x + 100, a.y + 56, { size: 16, align: 'left', color: '#e8701a', stroke: null });
  // 1～12 级小徽章一排（两行），点哪级看哪级
  const by = a.y + 108, bw = (a.w - 5 * 6) / 6;
  for (let l = 1; l <= 12; l++) {
    const x = a.x + ((l - 1) % 6) * (bw + 6), y = by + Math.floor((l - 1) / 6) * 64, g = vv.gifts[l - 1], on = vipSel === l;
    ctx.save(); rr(ctx, x, y, bw, 58, 10); fs(ctx, on ? '#fff4c8' : '#f4f0fa', on ? '#ffb020' : '#d8d0e8', on ? 2.5 : 1.2); ctx.restore();
    ctx.save(); if (vv.lv < l) ctx.globalAlpha = 0.5; drawVip(ctx, l, x + bw / 2, y + 28, 46); ctx.restore();
    if (g.state === 'ready') redDot(ctx, x + bw - 6, y + 6, 7);
    ui.hit('vipLv' + l, { x, y, w: bw, h: 58 }, () => { vipSel = l; requestDraw(); });
  }
  // 选中那级：特权 + 礼包
  const g = vv.gifts[vipSel - 1], py = by + 138;
  card(ctx, { x: a.x, y: py, w: a.w, h: a.y + a.h - py });
  text(ctx, `VIP ${vipSel} 特权`, a.x + 12, py + 18, { size: 16, align: 'left', color: '#8a4a06', stroke: null });
  vipPriv(vipSel).forEach((line, i) => text(ctx, line, a.x + 16 + (i % 2) * (a.w / 2 - 8), py + 46 + Math.floor(i / 2) * 22, { size: 13, align: 'left', color: '#2f9a22', stroke: null }));
  const gy = py + 46 + Math.ceil(vipPriv(vipSel).length / 2) * 22 + 10;
  text(ctx, `VIP ${vipSel} 礼包`, a.x + 12, gy + 4, { size: 15, align: 'left', color: C.ink, stroke: null });
  cells(ctx, g.give, a.x + 12, gy + 20, 46, { dim: g.state === 'got' });
  ui.button(ctx, { id: 'vipGift', x: a.x + a.w - 112, y: gy + 22, w: 100, h: 44, text: g.state === 'got' ? '领过了' : g.state === 'ready' ? '免费领' : '未达到', color: g.state === 'ready' ? 'green' : 'gray', size: 16, onTap: () => { const r = P.claimVipGift(S(), vipSel); if (!r.ok) return toast(r.reason === 'later' ? `VIP ${vipSel} 才能领` : '领过了'); claimed(r.give); } });
  void V;
}

// ——— 弹层 ———
function drawConfirm(ctx, v) {
  const it = P.itemOf(confirmBuy); if (!it) { confirmBuy = null; return; }
  ui.confirm(ctx, v, { title: '申请购买', text: `向管理员申请购买\n${it.name}（${yuan(it.price)}）？`, h: 250, ok: '申请', okColor: 'green', onOk: () => doRequest(confirmBuy), onCancel: () => { confirmBuy = null; requestDraw(); },
    draw: (c, inner) => { drawArt(c, 'icon.mail', inner.x + inner.w / 2 - 54, inner.y + inner.h - 72, 22); text(c, '批准后发到邮箱', inner.x + inner.w / 2 + 10, inner.y + inner.h - 72, { size: 13, color: C.inkSoft, stroke: null }); } });
}
const ST = { pending: ['等待批准', '#ffb020'], ok: ['已批准', '#3fbf2e'], no: ['没有通过', '#9a96a8'] };
function drawRequests(ctx, v) {
  const close = () => { reqOpen = false; requestDraw(); }, list = P.myRequests(S()).slice(0, 12);
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const x = 12, y = v.safe.top + 80, w = v.w - 24, h = v.h - y - v.safe.bottom - 90;
  const inner = ui.panel(ctx, { x, y, w, h, title: '我的申请', onClose: close });
  if (!list.length) text(ctx, '还没有申请', inner.x + inner.w / 2, inner.y + 60, { size: 15, color: C.inkSoft, stroke: null });
  const rh = Math.min(56, inner.h / Math.max(1, list.length));
  list.forEach((r, i) => {
    const ry = inner.y + i * rh, it = P.itemOf(r.item), [lab, col] = ST[r.status] || ST.pending; if (ry + rh > inner.y + inner.h) return;
    ctx.save(); rr(ctx, inner.x, ry, inner.w, rh - 4, 10); fs(ctx, i % 2 ? '#f6f2fc' : '#fff'); ctx.restore();
    drawArt(ctx, it?.art || 'icon.chest', inner.x + 24, ry + (rh - 4) / 2, 34);
    text(ctx, it?.name || r.item, inner.x + 48, ry + 16, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 170 });
    text(ctx, `${yuan(r.price)} · ${new Date(r.at).toLocaleDateString('zh-CN', { month: 'numeric', day: 'numeric' })} ${new Date(r.at).toLocaleTimeString('zh-CN', { hour: '2-digit', minute: '2-digit' })}`, inner.x + 48, ry + 36, { size: 11, align: 'left', color: C.inkSoft, stroke: null });
    ctx.save(); rr(ctx, inner.x + inner.w - 92, ry + (rh - 4) / 2 - 13, 84, 26, 13); fs(ctx, col, '#fff', 1.5); ctx.restore(); text(ctx, lab, inner.x + inner.w - 50, ry + (rh - 4) / 2, { size: 12, lw: 2 });
  });
}
/** 拿到了（获得界面） */
export function drawGot(ctx, v, u, give, close) {
  const ks = Object.entries(give).filter(([, n]) => n);
  dim(ctx, v, 0.6); u.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const perRow = 4, rows = Math.max(1, Math.ceil(ks.length / perRow)), h = 160 + rows * 72, w = v.w - 40, x = 20, y = (v.h - h) / 2;
  const inner = u.panel(ctx, { x, y, w, h, title: '获得', onClose: close });
  const k = 1 + 0.03 * Math.sin(T() / 200);
  ks.forEach(([key, n], i) => { const row = Math.floor(i / perRow), inRow = Math.min(perRow, ks.length - row * perRow), col = i % perRow; ctx.save(); const cx = inner.x + inner.w / 2 + (col - (inRow - 1) / 2) * 72, cy = inner.y + 14 + row * 72 + 30; ctx.translate(cx, cy); ctx.scale(k, k); ctx.translate(-cx, -cy); cells(ctx, { [key]: n }, cx, cy - 30, 60, { align: 'center' }); ctx.restore(); });
  u.button(ctx, { id: 'gotOk', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 48, w: 140, h: 46, text: '好', color: 'yellow', size: 19, onTap: close });
}
function drawPickA(ctx, v) {
  const close = () => { pickA = false; requestDraw(); }, list = Object.values(cfg.hero).filter((h) => h.q === 'A').map((h) => h.id).slice(0, 12);
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const w = v.w - 30, h = 130 + Math.ceil(list.length / 4) * 96, x = 15, y = (v.h - h) / 2, inner = ui.panel(ctx, { x, y, w, h, title: '选一个传说英雄', onClose: close }), cw = (inner.w - 18) / 4;
  list.forEach((id, i) => { const cx = inner.x + (i % 4) * (cw + 6), cy = inner.y + 6 + Math.floor(i / 4) * 96, d = cfg.hero[id], Q = QUALITY[d.q] || QUALITY.R; ctx.save(); rr(ctx, cx + (cw - 66) / 2, cy, 66, 66, 10); fs(ctx, Q.col, Q.dark, 2); ctx.clip(); drawArt(ctx, d.art, cx + cw / 2, cy + 64, 60); ctx.restore(); text(ctx, d.name, cx + cw / 2, cy + 80, { size: 11, color: C.ink, stroke: null, maxW: cw });
    ui.hit('pa_' + id, { x: cx, y: cy, w: cw, h: 90 }, () => { const n = P.pst(S()).pickA, r = P.claimPickA(S(), id); if (!r.ok) return; pickA = false; flyText(`${d.name} 碎片 +${n}`, v.w / 2, v.h * 0.4, { size: 22, color: '#ffe25a' }); game.changed('paid'); }); });
}

// ——— 邮箱 ———
function mailGive(m) { if (m.items) return m.items; if (m.buy) { const it = P.itemOf(m.buy); return it ? it.give || it.now || (it.kind === 'first' ? it.days[0] : { diamond: 0 }) : {}; } return null; }
function drawMail(ctx, v, ta) {
  const s = S(), t = now(), list = M.mailView(s, t), x = 8, y = v.safe.top + 60, w = v.w - 16, h = v.h - y - v.safe.bottom - 84;
  const inner = ui.panel(ctx, { x, y, w, h, title: '邮箱', onClose: () => goScene(backTo) });
  if (!list.length) { drawArt(ctx, 'icon.mail', inner.x + inner.w / 2, inner.y + 120, 90, { alpha: 0.5 }); text(ctx, '没有邮件', inner.x + inner.w / 2, inner.y + 190, { size: 16, color: C.inkSoft, stroke: null }); }
  const rh = 72, maxN = Math.floor((inner.h - 60) / rh);
  list.slice(0, maxN).forEach((m, i) => {
    const ry = inner.y + i * rh, has = !!(m.items || m.buy), todo = has && !m.got;
    card(ctx, { x: inner.x, y: ry, w: inner.w, h: rh - 8, color: m.read && !todo ? '#f0eef4' : '#fff', line: todo ? '#ffb020' : undefined });
    drawArt(ctx, has ? (m.buy ? P.itemOf(m.buy)?.art || 'icon.chest' : 'icon.chest') : 'icon.mail', inner.x + 34, ry + (rh - 8) / 2, 44, { alpha: m.got ? 0.55 : 1 });
    text(ctx, m.title, inner.x + 66, ry + 20, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 150 });
    text(ctx, m.text, inner.x + 66, ry + 44, { size: 12, align: 'left', color: C.inkSoft, stroke: null, maxW: inner.w - 150 });
    text(ctx, m.got ? '已领' : `${m.left} 天`, inner.x + inner.w - 12, ry + 20, { size: 12, align: 'right', color: m.got ? '#2f9a22' : C.inkSoft, stroke: null });
    if (!m.read) redDot(ctx, inner.x + inner.w - 10, ry + 4, 7);
    if (todo) { const gv = mailGive(m); if (gv) cells(ctx, Object.fromEntries(Object.entries(gv).slice(0, 2)), inner.x + inner.w - 10, ry + 30, 28, { align: 'right', gap: 4 }); }
    ui.hit('mail_' + m.id, { x: inner.x, y: ry, w: inner.w, h: rh - 8 }, () => { mailSel = m.id; M.readMail(S(), m.id); game.changed('mail'); requestDraw(); });
  });
  const any = list.some((m) => (m.items || m.buy) && !m.got);
  ui.button(ctx, { id: 'mailAll', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 50, w: 180, h: 48, text: '一键全领', color: any ? 'green' : 'gray', size: 18, onTap: () => {
    const sum = {}; for (const m of M.mailView(S(), now())) if ((m.items || m.buy) && !m.got) for (const [k, n] of Object.entries(mailGive(m) || {})) if (typeof n === 'number') sum[k] = (sum[k] || 0) + n;
    const r = M.claimAllMail(S(), now()); if (!r.ok) return toast('没有能领的'); claimed(sum, 'mail'); // 16-02
  } });
  if (mailSel) drawMailOne(ctx, v);
  void ta;
}
function drawMailOne(ctx, v) {
  const s = S(), m = M.mailView(s, now()).find((x) => x.id === mailSel), close = () => { mailSel = null; requestDraw(); }; if (!m) { mailSel = null; return; }
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const w = v.w - 30, h = 380, x = 15, y = (v.h - h) / 2, inner = ui.panel(ctx, { x, y, w, h, title: m.title, onClose: close });
  const lines = String(m.text || '').match(/.{1,18}/g) || [];
  lines.slice(0, 6).forEach((l, i) => text(ctx, l, inner.x + 12, inner.y + 18 + i * 24, { size: 15, align: 'left', color: C.ink, stroke: null }));
  text(ctx, new Date(m.t).toLocaleDateString('zh-CN'), inner.x + inner.w - 8, inner.y + 18 + Math.min(6, lines.length) * 24, { size: 11, align: 'right', color: C.inkSoft, stroke: null });
  const gv = mailGive(m);
  if (m.buy) { const it = P.itemOf(m.buy); text(ctx, it ? `${it.name}（${yuan(it.price)}）` : m.buy, inner.x + inner.w / 2, inner.y + 112, { size: 15, color: '#e8701a', stroke: null }); }
  if (gv) cells(ctx, gv, inner.x + inner.w / 2, inner.y + 132, 54, { align: 'center', dim: m.got });
  if (m.items || m.buy) ui.button(ctx, { id: 'mailGet', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 50, w: 160, h: 48, text: m.got ? '已领' : '领取', color: m.got ? 'gray' : 'green', size: 19, onTap: () => {
    const r = M.claimMail(S(), m.id, now()); if (!r.ok) return toast(REASON[r.reason] || '领过了');
    mailSel = null; claimed(r.buy?.give ? { ...(r.items || {}), ...r.buy.give } : r.items || gv || {}, 'mail'); if (r.buy?.card) toast(`${P.itemOf(r.buy.id)?.name || '月卡'}开了`, { icon: `card.month_${r.buy.card}` }); if (r.buy?.pass) toast('战令解锁了', { icon: 'icon.passchest' });
  } });
}

// ——— 弹窗礼包（农场上画） ———
let popGift = null;
let offPop = null;
export function listenPopup() { if (offPop) try { offPop(); } catch (e) { /* 总线清过了 */ } offPop = bus.on('popupGift', (d) => { popGift = d && d.id; requestDraw(); }); }
listenPopup();
export const popupOpen = () => !!popGift;
export function drawPopupGift(ctx, v, u) {
  if (!popGift) return; const s = S(), t = now(), it = P.itemOf(popGift), sv = it && P.shopItemView(s, popGift, t); if (!it || !sv || sv.reason === 'hidden') { popGift = null; return; }
  const close = () => { popGift = null; requestDraw(); };
  dim(ctx, v, 0.6); u.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const w = v.w - 50, h = 420, x = 25, y = (v.h - h) / 2, inner = u.panel(ctx, { x, y, w, h, title: it.name, onClose: close });
  const k = 1 + 0.05 * Math.sin(T() / 220); drawArt(ctx, it.art || 'icon.chest.gold', inner.x + inner.w / 2, inner.y + 60, 100 * k);
  const p = (P.pst(s).popup.list || []).find((q) => q.item === popGift); if (p) text(ctx, fmtTime(Math.max(0, p.until - t)), inner.x + inner.w / 2, inner.y + 120, { size: 14, color: C.red, stroke: null });
  cells(ctx, it.give, inner.x + inner.w / 2, inner.y + 140, 58, { align: 'center' });
  u.button(ctx, { id: 'popBuy', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 104, w: 160, h: 52, text: sv.pending ? '等待批准' : yuan(it.price), color: sv.can ? 'green' : 'gray', size: 20, onTap: () => { if (!sv.can) return; confirmBuy = popGift; popGift = null; goScene('shop', { tab: 'gift', confirm: confirmBuy }); } });
  u.button(ctx, { id: 'popOff', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 44, w: 140, h: 38, text: '今天不再弹', color: 'gray', size: 14, onTap: () => { P.popupOffToday(S(), now()); game.changed('paid'); close(); } });
  requestDraw();
}
/** 商城入口要不要红点：月卡能领 / 首充能领 / VIP 礼包能领 / 战令能领 / 基金能领 */
export function shopRedDot(s, t) {
  const fv = P.firstView(s, t), pv = P.passView(s);
  return ['small', 'big'].some((k) => P.cardView(s, k, t).canClaim) || (fv.bought && fv.days.some((d) => d.state === 'ready')) || P.vipView(s).gifts.some((g) => g.state === 'ready') || pv.rows.some((r) => r.freeState === 'ready' || r.paidState === 'ready') || P.fundView(s).list.some((r) => r.state === 'ready');
}

// ——— 场景 ———
function draw(ctx, v) {
  const s = S(), ta = T(); ui.begin();
  if (!drawBgIn(ctx, 'tavern', { x: 0, y: 0, w: v.w, h: v.h })) { ctx.fillStyle = '#3a2a6a'; ctx.fillRect(0, 0, v.w, v.h); }
  dim(ctx, v, 0.55);
  if (mailMode) { pill(ctx, { x: 12, y: v.safe.top + 14, h: 28, icon: 'icon.diamond', text: fmtNum(s.res?.diamond || 0) }); drawMail(ctx, v, ta); }
  else {
    const top = v.safe.top;
    text(ctx, '商城', v.w / 2, top + 26, { size: 24, color: '#ffe25a', lw: 6 });
    drawVip(ctx, P.vipLv(s), 34, top + 30, 44);
    pill(ctx, { x: 62, y: top + 16, h: 28, icon: 'icon.diamond', text: fmtNum(s.res?.diamond || 0), w: 100 });
    const nPend = P.myRequests(s).filter((r) => r.status === 'pending').length;
    ui.button(ctx, { id: 'myReq', x: v.w - 124, y: top + 50, w: 112, h: 36, text: '我的申请', color: 'blue', size: 14, onTap: () => { reqOpen = true; requestDraw(); } });
    if (nPend) { ctx.save(); circle(ctx, v.w - 14, top + 52, 10); fs(ctx, '#ffb020', '#fff', 2); ctx.restore(); text(ctx, String(nPend), v.w - 14, top + 52, { size: 11, lw: 2 }); }
    ui.button(ctx, { id: 'toMail', x: 12, y: top + 50, w: 112, h: 36, text: '邮箱', icon: 'icon.mail', color: 'yellow', size: 14, onTap: () => { mailMode = true; requestDraw(); } });
    if (M.mailRedDot(s, now())) redDot(ctx, 120, top + 52, 8);
    const idx = TABS.findIndex(([k]) => k === tab), dots = { first: P.firstView(s, now()).bought && P.firstView(s, now()).days.some((d) => d.state === 'ready'), card: ['small', 'big'].some((k) => P.cardView(s, k, now()).canClaim), pass: P.passView(s).rows.some((r) => r.freeState === 'ready' || r.paidState === 'ready'), vip: P.vipView(s).gifts.some((g) => g.state === 'ready'), gift: P.fundView(s).list.some((r) => r.state === 'ready') };
    const rects = ui.tabs(ctx, { id: 'shopTab', x: 8, y: top + 96, w: v.w - 16, h: 38, sel: idx, items: TABS.map(([, n]) => ({ text: n })), onTap: (i) => { tab = TABS[i][0]; requestDraw(); } });
    TABS.forEach(([k], i) => { if (dots[k] && rects[i]) redDot(ctx, rects[i].x + rects[i].w - 6, rects[i].y + 4, 6); });
    const a = { x: 12, y: top + 146, w: v.w - 24, h: v.h - v.safe.bottom - 84 - (top + 146) };
    ({ first: tabFirst, card: tabCard, pass: tabPass, gift: tabGift, diamond: tabDiamond, vip: tabVip })[tab](ctx, v, a);
  }
  ui.back(ctx, v, () => { if (mailMode && !mailSel && backTo === 'shop') { mailMode = false; requestDraw(); return; } goScene(backTo); });
  if (confirmBuy) drawConfirm(ctx, v);
  if (reqOpen) drawRequests(ctx, v);
  if (pickA) drawPickA(ctx, v);
  if (got) drawGot(ctx, v, ui, got, () => { got = null; requestDraw(); });
  ui.fx(ctx, v);
}
const scene = {
  tickMs: 500,
  enter(p) { p = p || {}; mailMode = !!p.mail; mailSel = null; reqOpen = false; got = null; pickA = false; confirmBuy = p.confirm || null; if (p.tab) tab = p.tab; backTo = p.back || 'farm'; P.applyPriv(S(), now()); if (!mailMode && GD.mainDone(S())) GD.guideUi(S(), 'shop', now()); requestDraw(); },
  update() { return !!got; },
  draw(ctx, v) { draw(ctx, v); },
  pointer(ev) { ui.pointer(ev); requestDraw(); },
};
export default { name: 'shop', scene };
export const _shop = { ui, get tab() { return tab; }, setTab: (k) => { tab = k; }, setMail: (on) => { mailMode = on; }, setMailSel: (id) => { mailSel = id; }, setReq: (on) => { reqOpen = on; }, setGot: (g) => { got = g; }, setConfirm: (id) => { confirmBuy = id; }, setPopup: (id) => { popGift = id; }, get confirm() { return confirmBuy; }, get got() { return got; }, setPassPage: (n) => { passPage = n; }, setVipSel: (n) => { vipSel = n; } };
