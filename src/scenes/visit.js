// 串门（开发2，6-02）：设计07 第二节。
// 用自己农场同一套画法画对方最近一次上传的存档（只读）：能拖能缩放；缺水的地上有水滴，点了就帮浇。
// 顶上：对方头像 + 名字 + 等级 + 农场名 + 人气；我的友情点；下面一排限次胶囊（浇水 / 喂饭 / 摸摸 / 点赞 还剩几次）。
// 对方的英雄（上阵 + 驻场的，最多 5 个）站在他家门口，点了弹小卡：饱食 / 心情 / 最爱的菜，「喂饭」（用我仓库的菜）「摸摸」。
// 底部：左下返回、「一键帮浇」「点赞」「留言」（预设 12 句 + 自己写）。离开时把攒的动作写进对方信箱（攒到 5 条也写一次）。
// 逻辑只调开发1 的 core/visit.js、save/social.js。
import { syncWalkers, stepWalkers, drawWalker } from './walkers.js';
import { requestDraw, goScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as VI from '../core/visit.js';
import * as SO from '../save/social.js';
import * as F from '../core/farm.js';
import { itemCount } from '../core/store.js';
import { createUI, text, pill, toast, fmtNum, C, flyText, bar, dim } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, plotNeedBob } from '../art/index.js';
import { rr, fs, star } from '../art/draw.js';
import { ell } from '../art/iso.js';
import { TW, LAYOUT } from './farm_layout.js';
import { drawFarmOf, farmCam } from './farm.js';
import { faceOf } from '../ui/face.js';
import * as NB from '../core/neighbors.js';
import { drawMsgPick, openMsgPick, msgPicking, closeMsgPick } from '../ui/panels/msgpick.js';

const ui = createUI();
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const S = () => game.state;
let v = null, info = null, loading = false, heroCard = null, feedOpen = false, gesture = null, lastTouch = 0, back = 'friends';
const SPOTS = [[0.2, -1.4], [0.9, -2.0], [-0.2, -0.4], [1.5, -1.3], [0.4, 3.6]]; // 英雄站的地方（格子坐标，小木屋前面）
const ERR = { limit: '今天对他做满了', noWater: '这块不缺水', notEnough: '仓库里没有这道菜', full: '吃饱了', noHero: '英雄不在' };

async function open(p) {
  v = null; info = null; walk = []; heroCard = null; feedOpen = false; closeMsgPick(); back = p.from || 'friends';
  if (p.fs) { info = { name: p.name || '？', pub: p.pub || null }; v = VI.startVisit(S(), p.uk || p.npc, info.name, p.fs, now()); requestDraw(); return; } // 已经有存档（AI 邻居 / 测试）
  if (p.npc) { v = NB.startNeighborVisit(S(), p.npc, now()); if (!v) { toast('邻居不在', { color: 'red' }); goScene(back); return; } info = { name: v.fs.name || p.name || '？', pub: null }; requestDraw(); return; } // AI 邻居：本机算的农场
  if (!p.uk) { toast('邻居还没来', { icon: 'icon.friends' }); goScene(back); return; }
  loading = true; requestDraw();
  const r = await SO.loadFarm(p.uk, now());
  loading = false;
  if (!r || !r.ok) { toast(r && r.err === 'nouser' ? '没找到这个人' : '连不上云端', { color: 'red' }); goScene(back); return; }
  info = { name: r.name || p.name || '？', pub: r.pub };
  v = VI.startVisit(S(), p.uk, info.name, r.fs, now());
  requestDraw();
}
async function flush(force) {
  if (!v || !v.acts.length || (!force && v.acts.length < 5)) return;
  const r = await SO.sendVisit(S(), v, now());
  if (!r || !r.ok) toast('连不上云端', { color: 'red' });
}
async function leave() { await flush(true); game.changed('visit'); if (game.save) game.save(); goScene(back); }
const left = () => VI.visitLeft(S(), v.uk, now());
const changed = () => { game.changed('visit'); flush(false); requestDraw(); };
const ptsFly = (pts, x, y) => { if (pts > 0) flyText(`+${pts}`, x, y, { icon: 'icon.friends', color: '#ffb0d8' }); };

function heroesOf(fs) {
  const ids = [...(fs.team || []).map((m) => m.hero), ...Object.values(fs.station || {}).flat().filter(Boolean)];
  const out = []; for (const id of ids) if (fs.heroes && fs.heroes[id] && cfg.hero[id] && !out.includes(id)) out.push(id);
  if (!out.length) out.push(...Object.keys(fs.heroes || {}).filter((id) => cfg.hero[id]).slice(0, SPOTS.length));
  return out.slice(0, SPOTS.length);
}

function drawTop(ctx, view) {
  const top = view.safe.top + 6, s = S(), fsv = v.fs;
  ctx.save(); rr(ctx, 8, top - 2, 236, 62, 14); fs(ctx, 'rgba(18,10,48,.62)', 'rgba(255,255,255,.2)', 1); ctx.restore();
  ctx.save(); rr(ctx, 14, top + 3, 52, 52, 10); fs(ctx, '#bfe6ff', '#16133a', 2); ctx.restore();
  drawArt(ctx, faceOf(v.uk), 40, top + 29, 46);
  const lv = fsv ? fsv.lv : info.pub?.lv;
  if (lv) { star(ctx, 16, top + 50, 13, 6); fs(ctx, '#ffc21a', '#7a3a06', 1.5); text(ctx, String(lv), 16, top + 51, { size: 11, lw: 2 }); }
  text(ctx, info.name, 74, top + 16, { size: 17, align: 'left', lw: 3, maxW: 140 });
  text(ctx, (fsv && fsv.farmName) || info.pub?.farm || '', 74, top + 38, { size: 12, align: 'left', color: '#e8dcff', lw: 2, maxW: 96 });
  pill(ctx, { x: 176, y: top + 27, h: 22, icon: 'icon.levelstar', text: fmtNum((fsv && fsv.fame) || 0), w: 54 });
  pill(ctx, { x: 12, y: top + 66, h: 26, icon: 'icon.friends', text: `友情点 ${fmtNum(s.friendPts || 0)}` });
  // 限次胶囊
  const L = left(), lim = cfg.social.visit.limit;
  [['icon.water', L.water, lim.water], ['dish.tomato_soup', L.feed, lim.feed], ['icon.friends', L.pet, lim.pet], ['icon.levelstar', L.like, lim.like]].forEach(([ic, n, m], i) => {
    pill(ctx, { x: 12 + i * 92, y: top + 98, h: 26, icon: ic, text: `${Math.max(0, n)}/${m}`, w: 84, color: n > 0 ? '#fff' : '#ff9a9a' });
  });
}
// 13-02：对方的英雄在自己那块地方附近走来走去（走路 4 帧），点一下照旧出小卡
let walk = [], lastStep = 0;
function drawHeroes(ctx, view, ta) {
  const list = heroesOf(v.fs), cam = farmCam.cam;
  walk = syncWalkers(walk, list, (i) => SPOTS[i]);
  stepWalkers(walk, Math.min(200, ta - (lastStep || ta))); lastStep = ta;
  [...walk].sort((a, b) => a.u + a.v - (b.u + b.v)).forEach((w) => {
    const id = w.id, [sx, sy] = farmCam.toScreen(w.u, w.v), h = v.fs.heroes[id];
    ell(ctx, sx, sy, 15 * cam.z, 5 * cam.z); fs(ctx, 'rgba(255,240,150,.35)');
    drawWalker(ctx, w, sx, sy, 46 * cam.z, ta);
    if (h.food < (cfg.battle.food.lowAt ?? 30)) { ctx.save(); rr(ctx, sx - 16, sy - 58 * cam.z, 32, 18, 9); fs(ctx, '#e8701a'); ctx.restore(); text(ctx, '饿', sx, sy - 58 * cam.z + 9.5, { size: 12, lw: 2 }); }
    ui.hit('hero_' + id, { x: sx - 22 * cam.z, y: sy - 48 * cam.z, w: 44 * cam.z, h: 50 * cam.z }, () => { heroCard = id; feedOpen = false; requestDraw(); });
  });
}
function drawHeroCard(ctx, view) {
  const id = heroCard, h = v.fs.heroes[id], d = cfg.hero[id], close = () => { heroCard = null; feedOpen = false; requestDraw(); };
  dim(ctx, view, 0.45); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const w = view.w - 40, x = 20, hh = feedOpen ? 360 : 250, y = view.h - view.safe.bottom - 96 - hh;
  const inner = ui.panel(ctx, { x, y, w, h: hh, title: d.name, onClose: close });
  drawArt(ctx, d.art, inner.x + 40, inner.y + 84, 76);
  const bx = inner.x + 92, bw = inner.w - 140;
  text(ctx, '饱食', bx, inner.y + 14, { size: 14, align: 'left', color: C.ink, stroke: null }); bar(ctx, { x: bx + 40, y: inner.y + 7, w: bw - 40, h: 14, v: h.food / 100, color: h.food < 30 ? '#e8413b' : '#ff9f1c' }); text(ctx, String(Math.round(h.food)), bx + bw + 6, inner.y + 14, { size: 13, align: 'left', color: C.ink, stroke: null });
  text(ctx, '心情', bx, inner.y + 40, { size: 14, align: 'left', color: C.ink, stroke: null }); bar(ctx, { x: bx + 40, y: inner.y + 33, w: bw - 40, h: 14, v: h.mood / 100, color: '#ff6fb0' }); text(ctx, String(Math.round(h.mood)), bx + bw + 6, inner.y + 40, { size: 13, align: 'left', color: C.ink, stroke: null });
  text(ctx, '最爱', bx, inner.y + 70, { size: 14, align: 'left', color: C.ink, stroke: null }); drawArt(ctx, `dish.${d.fav}`, bx + 62, inner.y + 70, 32); text(ctx, cfg.recipe[d.fav]?.name || '', bx + 82, inner.y + 70, { size: 13, align: 'left', color: C.inkSoft, stroke: null });
  const L = left(), by = inner.y + 112;
  ui.button(ctx, { id: 'vFeed', x: inner.x, y: by, w: inner.w / 2 - 6, h: 46, text: `喂饭 ${Math.max(0, L.feed)}`, icon: `dish.${d.fav}`, color: L.feed > 0 ? 'yellow' : 'gray', size: 17, onTap: () => { if (L.feed <= 0) { toast(ERR.limit, { color: 'red' }); return; } feedOpen = !feedOpen; requestDraw(); } });
  ui.button(ctx, { id: 'vPet', x: inner.x + inner.w / 2 + 6, y: by, w: inner.w / 2 - 6, h: 46, text: `摸摸 ${Math.max(0, L.pet)}`, icon: 'icon.friends', color: L.pet > 0 ? 'green' : 'gray', size: 17, onTap: () => {
    const r = VI.visitPet(S(), v, id, now()); if (!r.ok) { toast(ERR[r.reason] || '不行', { color: 'red' }); return; }
    sfx('pop', 8); flyText('♥ +5', view.w / 2, inner.y + 20, { color: '#ffb0d8', size: 22 }); ptsFly(r.pts, view.w / 2, inner.y + 50); changed();
  } });
  if (!feedOpen) return;
  // 我仓库里的菜（最爱的有爱心）
  const dishes = Object.keys(cfg.recipe).filter((k) => itemCount(S(), k) > 0);
  if (!dishes.length) { text(ctx, '仓库里没有菜', inner.x + inner.w / 2, by + 80, { size: 15, color: C.inkSoft, stroke: null }); return; }
  const sz = 56, gap = 8;
  dishes.slice(0, 5).forEach((k, i) => {
    const sx = inner.x + i * (sz + gap), sy = by + 58;
    ui.slot(ctx, { id: 'vd_' + k, x: sx, y: sy, size: sz, art: `dish.${k}`, n: itemCount(S(), k), onTap: () => {
      const r = VI.visitFeed(S(), v, id, k, now()); if (!r.ok) { toast(ERR[r.reason] || '不行', { color: 'red' }); return; }
      sfx('pop', 6); flyText(r.fav ? '最爱！♥ +30' : '吃饱了', view.w / 2, inner.y + 20, { color: r.fav ? '#ffb0d8' : '#fff', size: 22 });
      ptsFly(r.pts, view.w / 2, inner.y + 50);
      if (r.gift) flyText(`谢礼 ×${r.gift.n}`, view.w / 2, inner.y + 80, { icon: r.gift.item ? `item.${r.gift.item}` : `item.${r.gift.res}`, delay: 300, size: 20 });
      feedOpen = false; changed();
    } });
    if (k === d.fav) text(ctx, '♥', sx + sz - 8, sy + 10, { size: 16, color: '#ff5a8a', lw: 3 });
  });
}

function draw(ctx, view) {
  const ta = T(), tg = now();
  ctx.fillStyle = '#5a4a6a'; ctx.fillRect(0, 0, view.w, view.h);
  if (!v) { text(ctx, loading ? '…' : '', view.w / 2, view.h / 2, { size: 30 }); ui.back(ctx, view, () => goScene(back)); return; }
  if (v.fs) {
    drawFarmOf(ctx, view, v.fs, ta, tg);
    // 缺水水滴（点了帮浇）
    for (const p of v.fs.plots) if (p.crop && F.needsWater(p)) { const [x, y] = farmCam.toScreen(p.x + 0.5, p.y + 0.5); drawArt(ctx, 'plot.need', x, y - plotNeedBob(ta, TW * farmCam.cam.z), TW * farmCam.cam.z); }
    drawHeroes(ctx, view, ta);
  } else text(ctx, '他还没上传农场', view.w / 2, view.h * 0.45, { size: 18, color: '#e8dcff', lw: 4 });
  drawTop(ctx, view);
  // 底部按钮
  const by = view.h - view.safe.bottom - 64, L = left(), dry = v.fs ? v.fs.plots.filter((p) => p.crop && F.needsWater(p)).length : 0;
  ui.back(ctx, view, leave);
  ui.button(ctx, { id: 'vWaterAll', x: 82, y: by, w: 108, h: 50, text: '一键帮浇', icon: 'icon.water', color: dry && L.water > 0 ? 'blue' : 'gray', size: 15, onTap: () => {
    const r = VI.visitWaterAll(S(), v, now());
    if (!r.ok) { toast(L.water <= 0 ? ERR.limit : '没有缺水的地', { color: 'red', icon: 'icon.water' }); return; }
    sfx('water'); flyText(`帮浇 ${r.n} 块`, view.w / 2, view.h * 0.4, { icon: 'icon.water', size: 22 }); ptsFly(r.pts, view.w / 2, view.h * 0.45); changed();
  } });
  ui.button(ctx, { id: 'vLike', x: 198, y: by, w: 88, h: 50, text: L.like > 0 ? '点赞' : '赞过', icon: 'icon.levelstar', color: L.like > 0 ? 'yellow' : 'gray', size: 16, onTap: () => {
    const r = VI.visitLike(S(), v, now()); if (!r.ok) { toast(ERR.limit, { color: 'red' }); return; }
    sfx('coin'); for (let i = 0; i < 6; i++) flyText('★', view.w / 2 + (i - 2.5) * 22, view.h * 0.42, { color: '#ffe25a', size: 26, delay: i * 60 }); ptsFly(r.pts, view.w / 2, view.h * 0.48); changed();
  } });
  ui.button(ctx, { id: 'vMsg', x: 294, y: by, w: 84, h: 50, text: '留言', color: 'green', size: 17, onTap: () => openMsgPick({ title: `给 ${info.name} 留言`, onPick: (m) => { const r = VI.visitMsg(S(), v, m, now()); if (r.ok) { sfx('pop', 4); toast('留好了', { icon: 'icon.friends' }); changed(); } } }) });
  if (heroCard) drawHeroCard(ctx, view);
  if (msgPicking()) drawMsgPick(ctx, view, ui);
}

function tapMap(x, y) {
  if (!v || !v.fs) return;
  const [u, w] = farmCam.toWorld(x, y), p = farmCam.plotIn(v.fs, u, w);
  if (!p) return;
  if (!p.crop || !F.needsWater(p)) return;
  const r = VI.visitWater(S(), v, p.id, now());
  if (!r.ok) { toast(ERR[r.reason] || '不行', { color: 'red', icon: 'icon.water' }); return; }
  sfx('water'); ptsFly(r.pts, x, y - 30); changed();
}

const scene = {
  get tickMs() { return T() - lastTouch < 30000 ? 66 : 1000; },
  enter(p) { lastTouch = T(); gesture = null; if (scene._view) farmCam.home(scene._view); else farmCam.cam.x = NaN; open(p || {}); },
  exit() { closeMsgPick(); },
  update() { return ui.busy() || walk.some((w) => w.mode === 'walk'); },
  draw(ctx, view) {
    scene._view = view; if (Number.isNaN(farmCam.cam.x)) farmCam.home(view);
    ui.begin(); draw(ctx, view); ui.fx(ctx, view);
  },
  pointer(ev) {
    lastTouch = T();
    if (!gesture && ui.pointer(ev)) { requestDraw(); return; }
    if (heroCard || msgPicking()) return;
    const cam = farmCam.cam, ps = ev.pointers || [];
    if (ev.type === 'down') { gesture = ps.length >= 2 ? { mode: 'pinch', d0: Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y) || 1, z0: cam.z, mx: (ps[0].x + ps[1].x) / 2, my: (ps[0].y + ps[1].y) / 2, cx: cam.x, cy: cam.y } : { mode: 'tap', x0: ev.x, y0: ev.y, cx: cam.x, cy: cam.y }; return; }
    if (!gesture) return;
    if (ev.type === 'move') {
      if (gesture.mode === 'pinch' && ps.length >= 2) { const d = Math.hypot(ps[0].x - ps[1].x, ps[0].y - ps[1].y), z1 = Math.max(0.7, Math.min(1.6, gesture.z0 * d / gesture.d0)), k = z1 / gesture.z0; cam.z = z1; cam.x = gesture.mx - (gesture.mx - gesture.cx) * k; cam.y = gesture.my - (gesture.my - gesture.cy) * k; }
      else if (gesture.mode !== 'pinch') { const dx = ev.x - gesture.x0, dy = ev.y - gesture.y0; if (gesture.mode === 'tap' && Math.hypot(dx, dy) > 8) gesture.mode = 'drag'; if (gesture.mode === 'drag') { cam.x = gesture.cx + dx; cam.y = gesture.cy + dy; } }
      if (scene._view) farmCam.clamp(scene._view); requestDraw(); return;
    }
    if (ev.type === 'up' || ev.type === 'cancel') { const g = gesture; gesture = null; if (ev.type === 'up' && g.mode === 'tap') tapMap(ev.x, ev.y); requestDraw(); }
  },
  wheel(ev) { const cam = farmCam.cam, z1 = Math.max(0.7, Math.min(1.6, cam.z * (ev.dy > 0 ? 0.9 : 1.1))), k = z1 / cam.z; cam.x = ev.x - (ev.x - cam.x) * k; cam.y = ev.y - (ev.y - cam.y) * k; cam.z = z1; requestDraw(); },
};
export default { name: 'visit', scene };
/** 测试用 */
export const _visit = { ui, start: (uk, name, fs, pub = null) => { info = { name, pub }; v = VI.startVisit(S(), uk, name, fs, now()); loading = false; requestDraw(); }, get v() { return v; }, get heroCard() { return heroCard; }, tapMap, open, leave, flush };
