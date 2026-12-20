// 七日登录 + 每日任务（开发2，8-01，设计08 第一节）：农场右边两个图标按钮打开（farm.js），逻辑只调开发1 的 core/daily.js。
// 七日登录：7 张卡（4 + 3），第 N 天、奖励；能领的发光 + 「领取」，领过的打勾变灰，没到的暗；第 2 / 6 天点了弹英雄三选一。
// 每日任务：上面活跃度条 + 5 个宝箱（20 / 40 / 60 / 80 / 100，够了发光、点了开），下面 8 条任务（图标、名字、进度条、+活跃）。
import { drawHeroBig, heroIdOfArt } from '../../art/livebig.js';
import { registerPanel } from './registry.js';
import * as DY from '../../core/daily.js';
import { cfg } from '../../core/config.js';
import { text, toast, C, card, flyText, fmtNum, bar, dim, redDot } from '../kit.js';
import { drawArt, drawQualityFrame } from '../../art/index.js';
import { rr, fs, star } from '../../art/draw.js';
import { requestDraw } from '../../core/scenes.js';
import { sfx } from '../sound.js';
import { fullBox } from './common.js';

const RES_ART = { gold: 'icon.coin', ticket: 'item.ticket', skillbook: 'item.skillbook', soil: 'item.soil', heroexp: 'item.heroexp', ticketShard: 'item.ticketShard', soul: 'item.soul' };
/** 奖励 → [{ art, n, label }] */
export function rewardItems(r) {
  const out = [];
  for (const [k, v] of Object.entries(r || {})) {
    if (k === 'pickSSR') out.push({ art: 'icon.hero', label: '传说+ 自选' });
    else if (k === 'pickSR') out.push({ art: 'icon.hero', label: '传说 自选' });
    else if (k === 'frame') out.push({ art: v, label: '头像框' });
    else if (RES_ART[k] && v) out.push({ art: RES_ART[k], n: v });
  }
  return out;
}
const flyReward = (r, x, y) => rewardItems(r).forEach((it, i) => flyText(it.n ? `+${fmtNum(it.n)}` : it.label, x, y - i * 26, { icon: it.art, delay: i * 120, size: 20 }));

let pick = null; // { day, choices, sel }
registerPanel('signin', {
  dim: true,
  enter() { pick = null; },
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now(), box = fullBox(view);
    const inner = ui.panel(ctx, { ...box, title: '七日登录', onClose: a.close });
    ui.back(ctx, view, a.close);
    const days = DY.signinView(s), gap = 8, cw = Math.floor((inner.w - gap * 3) / 4), ch = 128;
    days.forEach((d, i) => {
      const row = i < 4 ? 0 : 1, col = i < 4 ? i : i - 4, x = inner.x + col * (cw + gap) + (row ? (cw + gap) / 2 : 0), y = inner.y + row * (ch + gap), big = d.day === 7;
      const w = big ? cw * 1 : cw;
      ctx.save();
      if (d.state === 'ready') { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 12 + 6 * Math.sin(ta / 220); }
      rr(ctx, x, y, w, ch, 12); fs(ctx, d.state === 'got' ? '#d8d2e8' : big ? '#fff0c0' : '#ffffff', d.state === 'ready' ? '#f5a316' : C.cardLine, d.state === 'ready' ? 3 : 1.5);
      ctx.restore();
      ctx.save(); rr(ctx, x, y, w, 24, 12); ctx.clip(); ctx.fillStyle = d.state === 'got' ? '#9a94b0' : big ? '#e8413b' : '#7a4fe0'; ctx.fillRect(x, y, w, 24); ctx.restore();
      text(ctx, `第 ${d.day} 天`, x + w / 2, y + 12.5, { size: 13, lw: 3 });
      const items = rewardItems(d.reward).slice(0, 2);
      items.forEach((it, j) => { // 两样就左右排开（验收 8-01：第 7 天的 ×20 不压头像框）
        const two = items.length > 1, ix = two ? x + w * (j ? 0.73 : 0.27) : x + w / 2, iy = y + (two ? 56 : 52);
        ctx.save(); if (d.state === 'later') ctx.globalAlpha = 0.6; drawArt(ctx, it.art, ix, iy, two ? 30 : 42); ctx.restore();
        text(ctx, it.n ? `×${fmtNum(it.n)}` : it.label, ix, iy + (two ? 24 : 28), { size: two ? 11 : 12, color: C.ink, stroke: null, maxW: two ? w / 2 - 2 : w - 6 });
      });
      if (d.state === 'got') { drawArt(ctx, 'icon.check', x + w - 16, y + ch - 16, 28); return; }
      if (d.state === 'ready') ui.button(ctx, { id: 'sign' + d.day, x: x + 6, y: y + ch - 34, w: w - 12, h: 30, text: '领取', color: 'green', size: 14, onTap: () => {
        const ch2 = DY.signinChoices(s, d.day);
        if (ch2 && ch2.length) { pick = { day: d.day, choices: ch2, sel: null }; requestDraw(); return; }
        const r = DY.claimSignin(s, d.day, a.now()); if (r && r.ok === false) { toast('领不了', { color: 'red' }); return; }
        sfx('claim'); flyReward(d.reward, view.w / 2, view.h * 0.5); a.changed('signin');
      } });
    });
    if (pick) drawPick(ctx, view, ui, a);
  },
});
function drawPick(ctx, view, ui, a) {
  const close = () => { pick = null; requestDraw(); };
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const w = view.w - 30, h = 330, x = 15, y = view.h * 0.22;
  const inner = ui.panel(ctx, { x, y, w, h, title: `第 ${pick.day} 天 · 选一个`, onClose: close });
  const n = pick.choices.length, cw = Math.min(104, (inner.w - (n - 1) * 10) / n), x0 = inner.x + (inner.w - (cw * n + (n - 1) * 10)) / 2;
  pick.choices.forEach((id, i) => {
    const d = cfg.hero[id], cx = x0 + i * (cw + 10), cy = inner.y + 4, chh = cw * 1.45;
    drawQualityFrame(ctx, cx, cy, cw, chh, d.q, performance.now ? performance.now() : 0);
    ctx.save(); rr(ctx, cx, cy, cw, chh, 10); ctx.clip(); drawHeroBig(ctx, heroIdOfArt(d.art), cx + cw / 2, cy + chh * 0.84, chh * 0.8, { live: false }); ctx.restore();
    text(ctx, d.name, cx + cw / 2, cy + chh + 14, { size: 14, color: C.ink, stroke: null, maxW: cw });
    if (pick.sel === id) { ctx.save(); rr(ctx, cx - 3, cy - 3, cw + 6, chh + 6, 12); ctx.strokeStyle = '#3fdc2e'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); }
    ui.hit('pk_' + id, { x: cx, y: cy, w: cw, h: chh }, () => { pick.sel = id; requestDraw(); });
  });
  if (pick.sel) ui.button(ctx, { id: 'pickOk', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 50, w: 160, h: 48, text: '就要它', color: 'blue', size: 19, onTap: () => {
    const r = DY.claimSignin(a.state, pick.day, a.now(), pick.sel); if (r && r.ok === false) { toast('领不了', { color: 'red' }); return; }
    sfx(cfg.hero[pick.sel]?.q === 'X' ? 'ur' : 'ssr'); flyText(`${cfg.hero[pick.sel].name}！`, view.w / 2, view.h * 0.45, { color: '#ffe25a', size: 26 }); pick = null; a.changed('signin');
  } });
}

registerPanel('daily', {
  dim: true,
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now(), box = fullBox(view), v = DY.dailyView(s, t);
    const inner = ui.panel(ctx, { ...box, title: '每日任务', onClose: a.close });
    ui.back(ctx, view, a.close);
    // 活跃度条 + 宝箱
    const by = inner.y + 50, bw = inner.w - 20, max = v.boxes[v.boxes.length - 1]?.at || 100;
    text(ctx, `活跃度 ${v.act}`, inner.x + 4, inner.y + 10, { size: 15, align: 'left', color: C.ink, stroke: null });
    bar(ctx, { x: inner.x + 10, y: by, w: bw, h: 14, v: Math.min(1, v.act / max), color: '#ffb81a' });
    v.boxes.forEach((b, i) => {
      const bx = inner.x + 10 + bw * (b.at / max), last = i === v.boxes.length - 1, art = `icon.chest${last ? '.gold' : ''}${b.state === 'got' ? '.open' : ''}`;
      ctx.save(); if (b.state === 'ready') { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 12 + 6 * Math.sin(ta / 200); } drawArt(ctx, art, bx - (last ? 10 : 0), by - 4 + (b.state === 'ready' ? Math.sin(ta / 160) * 2 : 0), last ? 44 : 36); ctx.restore();
      text(ctx, String(b.at), bx - (last ? 10 : 0), by + 30, { size: 11, color: C.inkSoft, stroke: null });
      if (b.state === 'ready') { redDot(ctx, bx + 12, by - 18, 7); ui.hit('box' + b.at, { x: bx - 22, y: by - 26, w: 44, h: 46 }, () => {
        const r = DY.openBox(s, b.at, a.now()); if (!r || r.ok === false) return;
        sfx('chest_open'); setTimeout(() => sfx('popout'), 450); flyReward({ ...(r.reward || b.reward), ...(r.soul ? { soul: r.soul.n || r.soul } : {}) }, view.w / 2, view.h * 0.45); a.changed('dailyBox');
      }); }
    });
    // 任务
    const ty = by + 50, rh = Math.min(56, (inner.y + inner.h - ty) / v.tasks.length - 6);
    v.tasks.forEach((tk, i) => {
      const y = ty + i * (rh + 6);
      card(ctx, { x: inner.x, y, w: inner.w, h: rh, color: tk.done ? '#e6f6dc' : C.card });
      drawArt(ctx, tk.art, inner.x + rh / 2 + 2, y + rh / 2, rh * 0.68);
      text(ctx, tk.name, inner.x + rh + 8, y + rh * 0.32, { size: 15, align: 'left', color: C.ink, stroke: null });
      bar(ctx, { x: inner.x + rh + 8, y: y + rh * 0.58, w: inner.w - rh - 110, h: 10, v: Math.min(1, tk.prog / tk.n), color: tk.done ? '#3fbf2e' : '#4a8ae0' });
      text(ctx, `${Math.min(tk.prog, tk.n)}/${tk.n}`, inner.x + inner.w - 96, y + rh * 0.62, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
      if (tk.done) drawArt(ctx, 'icon.check', inner.x + inner.w - 24, y + rh / 2, 28);
      else text(ctx, `+${tk.act}`, inner.x + inner.w - 24, y + rh / 2, { size: 14, color: '#e8701a', stroke: null });
    });
  },
});
