// 好友页（开发2，6-01）：设计07 第一节。
// 顶上：标题条「好友」、我的邀请码胶囊 + 「复制」、友情点胶囊；页签「好友 n/20」「邻居」（谁想加你有红点）。
// 好友页签：「加好友」（输名字或 6 位邀请码 → 找到的人一张卡 + 「加好友」）、「谁想加你」（同意 / 拒绝）、
//   好友一行行：头像、名字、等级星、农场名、小标（缺水 N 块 / 英雄饿了 / 有菜熟了），能帮的排前面 + 红点，右边「去串门」；
//   我发出去还没回的灰行「等对方同意」。点头像弹确认框删好友。
// 邻居页签：AI 邻居（5-03 给数据前空着）。
// 逻辑只调开发1 的 core/friends.js、save/social.js。
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as FR from '../core/friends.js';
import * as SO from '../save/social.js';
import { createUI, text, pill, toast, fmtNum, C, card, redDot } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { askText, copyText } from '../ui/input.js';
import { faceOf } from '../ui/face.js';
import * as NB from '../core/neighbors.js';
import { drawArt } from '../art/index.js';
import { rr, fs, star } from '../art/draw.js';
import { navItems } from './farm.js';
import { LV } from '../ui/lively.js'; // 16-01 推荐好友
import { openCard, faceArt, agoText } from '../ui/lively_ui.js';

const ui = createUI();
const S = () => game.state;
let tab = 0, rows = null, loading = false, found = null, busy = false, confirmO = null, scroll = 0, drag = null;
const ERR = { lv: '8 级才能加好友', self: '这是你自己', friend: '已经是好友了', full: '好友满了', sent: '已经发过了', nouser: '没找到这个人', noreq: '请求过期了', net: '连不上云端' };
const save = () => { game.changed('friends'); if (game.save) game.save(); };

async function refresh() {
  loading = true; requestDraw();
  const s = S(), t = now();
  await SO.pollFriends(s, t);
  const r = await SO.friendRows(s);
  rows = r && r.ok ? r.rows : null; loading = false; requestDraw();
}
/** 云端拿不到时：用存档里记的名字 */
function listRows() {
  const s = S();
  if (rows) return rows;
  return FR.sortRows(s.friends.list.map((uk) => ({ uk, name: s.friends.info[uk]?.name || '？', pub: s.friends.info[uk] ? { ...s.friends.info[uk] } : null })));
}
async function doFind() {
  const q = await askText({ title: '加好友', placeholder: '名字 或 6 位邀请码', max: 16 });
  if (!q) return;
  busy = true; requestDraw();
  let r = FR.normCode(q) ? await SO.findByCode(q) : { ok: true, user: null };
  if (r.ok && !r.user) r = await SO.findByName(q);
  busy = false;
  if (!r.ok) { toast(ERR[r.err] || ERR.net, { color: 'red' }); requestDraw(); return; }
  if (!r.user) { toast(ERR.nouser, { color: 'red', icon: 'icon.friends' }); requestDraw(); return; }
  found = r.user; requestDraw();
}
async function act(fn, okMsg) {
  if (busy) return; busy = true; requestDraw();
  const r = await fn(); busy = false;
  if (r && r.ok) { if (okMsg) toast(okMsg, { icon: 'icon.friends' }); sfx('pop', 6); save(); refresh(); } else toast(ERR[r && r.err] || ERR.net, { color: 'red' });
  requestDraw();
}

function tags(p) {
  const out = [];
  if (!p) return out;
  if (p.dry) out.push([`缺水 ${p.dry} 块`, '#2a7ae8']);
  if (p.hungry) out.push(['英雄饿了', '#e8701a']);
  if (p.ripe) out.push(['有菜熟了', '#2f9a22']);
  return out;
}
function rowCard(ctx, x, y, w, h, { uk, name, pub, gray }) {
  card(ctx, { x, y, w, h, color: gray ? '#e2deef' : C.card });
  ctx.save(); rr(ctx, x + 8, y + 8, h - 16, h - 16, 10); fs(ctx, '#bfe6ff', '#5a6aa0', 1.5); ctx.restore();
  drawArt(ctx, faceOf(uk), x + h / 2, y + h / 2, h - 22);
  if (pub && pub.lv) { star(ctx, x + 14, y + h - 14, 11, 5); fs(ctx, '#ffc21a', '#7a3a06', 1.2); text(ctx, String(pub.lv), x + 14, y + h - 13, { size: 10, lw: 2 }); }
  text(ctx, name, x + h + 4, y + 20, { size: 17, align: 'left', color: C.ink, stroke: null, maxW: w - h - 120 });
  if (pub && pub.farm) text(ctx, pub.farm, x + h + 4, y + 41, { size: 12, align: 'left', color: C.inkSoft, stroke: null, maxW: w - h - 120 });
  let tx = x + h + 4;
  for (const [s, col] of tags(pub)) { ctx.font = 'bold 11px sans-serif'; const tw = ctx.measureText(s).width + 12; ctx.save(); rr(ctx, tx, y + h - 22, tw, 17, 8.5); fs(ctx, col); ctx.restore(); text(ctx, s, tx + tw / 2, y + h - 13, { size: 11, lw: 2 }); tx += tw + 4; }
}

function drawFriends(ctx, view, area) {
  const s = S(), t = now(), w = area.w, x = area.x;
  let y = area.y - scroll;
  ctx.save(); ctx.beginPath(); ctx.rect(area.x - 4, area.y, area.w + 8, area.h); ctx.clip();
  // 加好友
  ui.button(ctx, { id: 'find', x, y, w: 150, h: 44, text: '加好友', icon: 'icon.friends', color: 'yellow', size: 18, onTap: doFind });
  if (loading || busy) text(ctx, '…', x + w - 20, y + 22, { size: 22 });
  y += 54;
  if (found) {
    const st = FR.isFriend(s, found.uk) ? 'friend' : s.friends.sent.includes(found.uk) ? 'sent' : null;
    rowCard(ctx, x, y, w, 72, found);
    if (st) text(ctx, st === 'friend' ? '已是好友' : '等对方同意', x + w - 60, y + 36, { size: 14, color: C.inkSoft, stroke: null });
    else ui.button(ctx, { id: 'ask', x: x + w - 108, y: y + 14, w: 100, h: 44, text: '加好友', size: 17, onTap: () => { const uk = found.uk; act(() => SO.askFriend(S(), uk, now()), '请求发出去了').then(() => requestDraw()); } });
    ui.button(ctx, { id: 'foundX', x: x + w - 30, y: y - 8, w: 30, h: 26, text: '✕', color: 'gray', size: 13, onTap: () => { found = null; requestDraw(); } });
    y += 82;
  }
  // 谁想加你
  if (s.friends.req.length) {
    text(ctx, `谁想加你 ${s.friends.req.length}`, x + 4, y + 10, { size: 15, align: 'left', color: '#ffe25a', lw: 3 }); y += 24;
    for (const r of s.friends.req) {
      rowCard(ctx, x, y, w, 72, { uk: r.uk, name: r.name, pub: s.friends.info[r.uk] || null });
      ui.button(ctx, { id: 'no_' + r.uk, x: x + w - 172, y: y + 16, w: 74, h: 40, text: '拒绝', color: 'gray', size: 16, onTap: () => act(() => SO.rejectFriend(S(), r.uk, now())) });
      ui.button(ctx, { id: 'yes_' + r.uk, x: x + w - 92, y: y + 16, w: 84, h: 40, text: '同意', color: 'green', size: 17, onTap: () => act(() => SO.acceptFriend(S(), r.uk, now()), `和 ${r.name} 成了好友`) });
      y += 80;
    }
  }
  // 好友
  const list = listRows();
  if (!list.length && !s.friends.sent.length && !s.friends.req.length) { drawArt(ctx, 'icon.friends', view.w / 2, y + 60, 70); text(ctx, `邀请码 ${s.friends.code || '——'}`, view.w / 2, y + 120, { size: 17, color: '#e8dcff', lw: 3 }); }
  for (const r of list) {
    rowCard(ctx, x, y, w, 72, r);
    const canVisit = hasScene('visit');
    ui.button(ctx, { id: 'go_' + r.uk, x: x + w - 100, y: y + 16, w: 92, h: 40, text: '去串门', color: canVisit ? 'blue' : 'gray', size: 16, onTap: () => { if (canVisit) goScene('visit', { uk: r.uk, name: r.name }); } });
    if (tags(r.pub).some(([k]) => !k.startsWith('有菜'))) redDot(ctx, x + w - 6, y + 6, 8);
    ui.hit('del_' + r.uk, { x: x + 4, y: y + 4, w: 64, h: 64 }, () => { confirmO = { title: '删好友', text: `不和 ${r.name} 做好友了？`, ok: '删掉', okColor: 'red', onOk: () => act(() => SO.deleteFriend(S(), r.uk, now())) }; requestDraw(); });
    y += 80;
  }
  for (const uk of s.friends.sent) {
    rowCard(ctx, x, y, w, 64, { uk, name: s.friends.info[uk]?.name || '？', pub: null, gray: true });
    text(ctx, '等对方同意', x + w - 56, y + 32, { size: 13, color: C.inkSoft, stroke: null });
    y += 72;
  }
  ctx.restore();
  return y + scroll - area.y;
}
function drawNeighbors(ctx, view, area) {
  const s = S(), list = (s.neighbors && s.neighbors.length) ? NB.neighborRows(s, now()) : [];
  if (!list.length) { drawArt(ctx, 'icon.friends', view.w / 2, area.y + 90, 70); text(ctx, `${FR.friendsLv()} 级来 3 个邻居`, view.w / 2, area.y + 150, { size: 17, color: '#e8dcff', lw: 3 }); return 0; }
  let y = area.y - scroll;
  for (const n of list) {
    rowCard(ctx, area.x, y, area.w, 72, { uk: n.id, name: n.name, pub: { ...n.pub, lv: n.lv, farm: n.farm } });
    ui.button(ctx, { id: 'go_' + n.id, x: area.x + area.w - 100, y: y + 16, w: 92, h: 40, text: '去串门', color: hasScene('visit') ? 'blue' : 'gray', size: 16, onTap: () => { if (hasScene('visit')) goScene('visit', { npc: n.id, name: n.name }); } });
    if (n.pub.dry + n.pub.hungry > 0) redDot(ctx, area.x + area.w - 6, y + 6, 8);
    y += 80;
  }
  return y + scroll - area.y;
}

// 16-01：推荐页签（同服最近活跃的人；点头像开名片，加好友 → 已申请 → 已是好友）
function drawRecommend(ctx, view, area) {
  const s = S(), t = now(), list = LV.recommend(s, t) || [];
  let y = area.y - scroll;
  if (hasScene('rank')) { ui.button(ctx, { id: 'toRank', x: area.x, y, w: area.w, h: 44, icon: 'icon.rank', text: '全服排行', color: 'yellow', size: 17, onTap: () => goScene('rank', { back: 'friends' }) }); y += 52; }
  list.forEach((r, i) => {
    const h = 72;
    if (y + h >= area.y - 10 && y <= area.y + area.h + 10) {
      card(ctx, { x: area.x, y, w: area.w, h, color: C.card });
      ctx.save(); rr(ctx, area.x + 8, y + 8, h - 16, h - 16, 10); fs(ctx, '#ffd8a8', '#a06a3a', 1.5); ctx.clip(); drawArt(ctx, faceArt(r), area.x + h / 2, y + h / 2, h - 18); ctx.restore();
      star(ctx, area.x + 14, y + h - 14, 11, 5); fs(ctx, '#ffc21a', '#7a3a06', 1.2); text(ctx, String(r.lv || 1), area.x + 14, y + h - 13, { size: 10, lw: 2 });
      ui.hit('recFace' + i, { x: area.x + 4, y: Math.max(area.y, y + 4), w: h - 8, h: h - 8 }, () => openCard(r.uid));
      text(ctx, r.name, area.x + h + 4, y + 22, { size: 17, align: 'left', color: C.ink, stroke: null, maxW: area.w - h - 120 });
      const on = r.ago < 10 * 60e3;
      ctx.save(); ctx.beginPath(); ctx.arc(area.x + h + 9, y + 47, 4.5, 0, Math.PI * 2); fs(ctx, on ? '#3ad04a' : '#b8b0c8'); ctx.restore();
      text(ctx, `最近活跃 ${agoText(r.ago)}`, area.x + h + 18, y + 47, { size: 12, align: 'left', color: on ? '#2f9a22' : C.inkSoft, stroke: null });
      const st = r.state, lab = st === 'friend' ? '已是好友' : st === 'sent' ? '已申请' : '加好友';
      ui.button(ctx, { id: 'rec_' + r.uid, x: area.x + area.w - 100, y: y + 16, w: 92, h: 40, text: lab, color: st === 'none' ? 'green' : 'gray', size: 16, onTap: () => { if (st !== 'none') return; const o = LV.addFriend(S(), r.uid, now()); if (o && o.ok) { sfx('pop', 3); toast('请求发出去了', { icon: 'icon.friends' }); } requestDraw(); } });
    }
    y += 80;
  });
  return y + scroll - area.y;
}

let contentH = 0, areaH = 0;
function draw(ctx, view) {
  const s = S(), top = view.safe.top + 6;
  const g = ctx.createLinearGradient(0, 0, 0, view.h); g.addColorStop(0, '#3a3070'); g.addColorStop(1, '#1d1845'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  ctx.save(); rr(ctx, 8, top + 34, view.w - 16, 46, 12); const tg = ctx.createLinearGradient(0, top + 34, 0, top + 80); tg.addColorStop(0, '#a37bff'); tg.addColorStop(1, '#4d2aa6'); fs(ctx, tg, '#16133a', 2); ctx.restore();
  for (let i = 0; i < 9; i++) { star(ctx, 30 + i * 42, top + 57, 5, 2); fs(ctx, 'rgba(255,255,255,.12)'); }
  text(ctx, '好友', view.w / 2, top + 58, { size: 22, lw: 4 });
  // 左上：邀请码 + 复制、友情点
  const code = s.friends.code || '——';
  const pc = pill(ctx, { x: 12, y: top, h: 26, icon: 'icon.friends', text: `邀请码 ${code}` });
  if (s.friends.code) ui.button(ctx, { id: 'copy', x: pc.x + pc.w + 4, y: top - 2, w: 54, h: 30, text: '复制', color: 'blue', size: 13, onTap: async () => { toast((await copyText(code)) ? '复制了' : code, { icon: 'icon.friends' }); } });
  // 页签
  ui.tabs(ctx, { id: 'tab', x: 12, y: top + 88, w: view.w - 24, h: 44, sel: tab, items: [{ text: `好友 ${s.friends.list.length}/${cfg.social.friends.max}`, dot: s.friends.req.length > 0 }, { text: '邻居', dot: (s.neighbors || []).length > 0 && NB.neighborRows(s, now()).some((n) => n.pub.dry + n.pub.hungry > 0) }, { text: '推荐' }], onTap: (i) => { tab = i; scroll = 0; requestDraw(); } });
  const navTop = view.h - 66 - view.safe.bottom;
  const area = { x: 12, y: top + 142, w: view.w - 24, h: navTop - (top + 142) - 6 };
  areaH = area.h;
  contentH = tab === 0 ? drawFriends(ctx, view, area) : tab === 1 ? drawNeighbors(ctx, view, area) : drawRecommend(ctx, view, area);
  const navs = navItems();
  ui.nav(ctx, view, { items: navs, sel: 3, onTap: (i) => { if (navs[i].scene !== 'friends') goScene(navs[i].scene); }, onLocked: (i) => { if (navs[i].lockText) toast(`${navs[i].need} 级开放`, { icon: 'lock' }); } });
  if (confirmO) ui.confirm(ctx, view, { ...confirmO, onOk: () => { const f = confirmO.onOk; confirmO = null; f(); requestDraw(); }, onCancel: () => { confirmO = null; requestDraw(); } });
  ui.fx(ctx, view);
}

const scene = {
  tickMs: 1000,
  enter() { tab = 0; found = null; confirmO = null; scroll = 0; rows = null; refresh(); },
  update() { return ui.busy(); },
  draw(ctx, view) { ui.begin(); draw(ctx, view); },
  pointer(ev) {
    // 上下拖动滚列表（按钮还是能点）
    if (ev.type === 'down') drag = { y: ev.y, s: scroll, moved: false };
    else if (ev.type === 'move' && drag) { const d = ev.y - drag.y; if (Math.abs(d) > 8) drag.moved = true; if (drag.moved) { scroll = Math.max(0, Math.min(Math.max(0, contentH - areaH), drag.s - d)); requestDraw(); return; } }
    else if (ev.type === 'up' && drag) { const m = drag.moved; drag = null; if (m) { ui.pointer({ ...ev, type: 'cancel' }); requestDraw(); return; } }
    ui.pointer(ev); requestDraw();
  },
};
export default { name: 'friends', scene };
/** 测试用 */
export const _friends = { ui, refresh, doFind, get found() { return found; }, get rows() { return rows; }, setTab: (i) => { tab = i; }, setRows: (r) => { rows = r; loading = false; } };
