// 全服排行（开发2，16-01，设计15）：4 个页签「关卡 / 战力 / 农场等级 / 竞技场」，前 100 名，我那一行高亮，底下钉一条「我的名次」。
// 进来：goScene('rank', { back, backTab, board })。点一行开名片。数据走 ui/lively.js 的 LV.rank（开发1 15-01 没交前是假数据）。
import { drawBgIn } from '../art/frames.js';
import { requestDraw, goScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { createUI, text, card, C, fmtNum, dim } from '../ui/kit.js';
import { drawArt, REALM } from '../art/index.js';
import { rr, fs, circle } from '../art/draw.js';
import { LV } from '../ui/lively.js';
import { openCard, faceArt } from '../ui/lively_ui.js';
import { faceOf } from '../ui/face.js';

const ui = createUI();
const S = () => game.state;
const BOARDS = [['stage', '关卡'], ['power', '战力'], ['farm', '农场等级'], ['arena', '竞技场']];
const UNIT = { stage: (v) => `第 ${fmtNum(v)} 关`, power: (v) => fmtNum(v), farm: (v) => `${v} 级`, arena: (v) => `${fmtNum(v)} 分` };
let board = 'stage', scroll = 0, drag = null, back = 'farm', backP = null, cache = null;
const RH = 54;

function data(t) { const k = `${board}|${Math.floor(t / 60e3)}`; if (!cache || cache.k !== k) cache = { k, d: LV.rank(S(), t, board) }; return cache.d; }
function medal(ctx, rank, x, y) {
  if (rank <= 3) { const col = ['#ffd23a', '#c8d0e0', '#e09a5a'][rank - 1]; ctx.save(); circle(ctx, x, y, 15); fs(ctx, col, '#7a5a1a', 2); ctx.restore(); text(ctx, String(rank), x, y + 1, { size: 15, color: '#5a3a08', stroke: null }); }
  else text(ctx, String(rank), x, y + 1, { size: rank >= 100 ? 13 : 15, color: C.inkSoft, stroke: null });
}
function row(ctx, r, x, y, w, mine) {
  card(ctx, { x, y, w, h: RH - 6, color: mine ? '#fff3c0' : '#ffffff' });
  if (mine) { ctx.save(); rr(ctx, x, y, w, RH - 6, 12); ctx.strokeStyle = '#ffb020'; ctx.lineWidth = 2.5; ctx.stroke(); ctx.restore(); }
  medal(ctx, r.rank, x + 24, y + (RH - 6) / 2);
  ctx.save(); circle(ctx, x + 64, y + (RH - 6) / 2, 19); fs(ctx, '#8a84a8', '#fff', 2); ctx.clip(); drawArt(ctx, r.me ? faceOf(r.uid) : faceArt(r), x + 64, y + (RH - 6) / 2, 38); ctx.restore();
  const R = REALM[r.alliance];
  text(ctx, r.me ? `${r.name}（我）` : r.name, x + 90, y + 16, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: w - 200 });
  if (R) { drawArt(ctx, `map.flag.${r.alliance}`, x + 93, y + 42, 15); text(ctx, R.name, x + 112, y + 35, { size: 11, align: 'left', color: R.dark, stroke: null }); }
  text(ctx, UNIT[board](r.value), x + w - 12, y + (RH - 6) / 2, { size: 15, align: 'right', color: '#e8701a', stroke: null });
}
function draw(ctx, v) {
  const s = S(), t = now(); ui.begin();
  if (!drawBgIn(ctx, 'tavern', { x: 0, y: 0, w: v.w, h: v.h })) { ctx.fillStyle = '#3a2a6a'; ctx.fillRect(0, 0, v.w, v.h); }
  dim(ctx, v, 0.55);
  const top = v.safe.top;
  drawArt(ctx, 'icon.rank', 30, top + 26, 36);
  text(ctx, '全服排行', 54, top + 26, { size: 24, align: 'left', color: '#ffe25a', lw: 6 });
  const idx = BOARDS.findIndex(([k]) => k === board);
  ui.tabs(ctx, { id: 'rankTab', x: 8, y: top + 60, w: v.w - 16, h: 38, sel: idx, items: BOARDS.map(([, n]) => ({ text: n })), onTap: (i) => { board = BOARDS[i][0]; scroll = 0; requestDraw(); } });
  const d = data(t), meRow = d.rows.find((r) => r.me) || { ...(LV.card(s, s.uk || s.name, t) || {}), uid: s.uk || s.name, name: s.name || '我', me: true, rank: d.me.rank, value: d.me.value };
  const br = ui.backRect(v), box = { x: 10, y: top + 106, w: v.w - 20, h: br.y - 10 - RH - 8 - (top + 106) };
  card(ctx, { ...box, color: 'rgba(255,248,232,.94)' });
  const list = { x: box.x + 6, y: box.y + 6, w: box.w - 12, h: box.h - 12 };
  const maxScroll = Math.max(0, d.rows.length * RH - list.h); scroll = Math.max(0, Math.min(maxScroll, scroll));
  ctx.save(); ctx.beginPath(); ctx.rect(list.x, list.y, list.w, list.h); ctx.clip();
  d.rows.forEach((r, i) => {
    const y = list.y + i * RH - scroll; if (y + RH < list.y || y > list.y + list.h) return;
    row(ctx, r, list.x, y, list.w, !!r.me);
    if (!r.me && y >= list.y - 4 && y + RH - 6 <= list.y + list.h + 4) ui.hit('rankRow' + i, { x: list.x, y: Math.max(list.y, y), w: list.w, h: Math.min(RH - 6, list.y + list.h - y) }, () => openCard(r.uid));
  });
  ctx.restore();
  // 滚动条
  if (maxScroll) { const k = list.h / (d.rows.length * RH), bh = Math.max(30, list.h * k), by = list.y + (list.h - bh) * (scroll / maxScroll); ctx.save(); rr(ctx, box.x + box.w - 5, by, 3, bh, 1.5); fs(ctx, 'rgba(90,70,140,.35)'); ctx.restore(); }
  // 我的名次（钉在底下）
  const my = { x: 10, y: box.y + box.h + 8, w: v.w - 20 };
  row(ctx, { ...meRow, rank: d.me.rank }, my.x, my.y, my.w, true);
  if (d.me.rank > 100) { ctx.save(); rr(ctx, my.x + 6, my.y - 2, 52, 18, 9); fs(ctx, '#ff7a3a'); ctx.restore(); text(ctx, '未上榜', my.x + 32, my.y + 7, { size: 11, lw: 2 }); }
  ui.back(ctx, v, () => goScene(back, backP));
  ui.fx(ctx, v);
}
const scene = {
  tickMs: 1000,
  enter(p) { p = p || {}; back = p.back || 'farm'; backP = p.backTab != null ? { tab: p.backTab } : null; if (p.board) board = p.board; scroll = 0; cache = null; requestDraw(); },
  update() { return !!drag; },
  draw(ctx, v) { draw(ctx, v); },
  pointer(ev) {
    if (ev.type === 'down') drag = { y: ev.y, s: scroll, moved: false };
    else if (ev.type === 'move' && drag) { const dy = ev.y - drag.y; if (Math.abs(dy) > 6) drag.moved = true; if (drag.moved) { scroll = drag.s - dy; requestDraw(); return; } }
    else if (ev.type === 'up' && drag) { const moved = drag.moved; drag = null; if (moved) { requestDraw(); return; } }
    ui.pointer(ev); requestDraw();
  },
  wheel(ev) { scroll += ev.dy; requestDraw(); },
};
export const _rank = { ui, setBoard: (b) => { board = b; scroll = 0; cache = null; requestDraw(); }, get board() { return board; }, setScroll: (y) => { scroll = y; requestDraw(); } };
export default { name: 'rank', scene };
