// 英雄（开发2，4-03）：设计02 第五节 4（英雄列表）、5（英雄详情）；设计06 第一节。
// 列表：4 列卡片，底色按品质，左下等级、底部星星、左上阵营、右上职业、红点；页签按阵营；底部「英雄招募」去酒馆。
// 详情：上半屏小屋 + 大立绘 + 金色名字 + 品质飘带 + 左右切换 + 战力；下半屏页签：属性（属性、饱食 / 心情、喂饭、摸摸头、升级）/ 升星 / 技能。
// 逻辑只调开发1 的 core/herogrow.js、core/heroes.js。
import { drawBgIn } from '../art/frames.js';
import { drawHeroBig, heroIdOfArt } from '../art/livebig.js';
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as HG from '../core/herogrow.js';
import { heroStats, heroPower, skillsOf, power } from '../core/heroes.js';
import { createUI, text, pill, icon, toast, fmtNum, C, card, bar, redDot, flyText, backRect } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, drawQualityFrame, QUALITY, FACTION, qLabel } from '../art/index.js';
import { rr, fs, star, circle } from '../art/draw.js';
import { navItems } from './farm.js';
import * as AS from '../core/assist.js';
import * as GR from '../core/gear.js';
import { tabGear, drawGearPop, closeGearPop, popBoxExt } from './hero_gear.js';
import { tabGrowth, drawCorePick, drawRelics } from '../ui/growth13.js'; // 13-11
import * as GW from '../core/growth.js';

const ui = createUI();
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const S = () => game.state;
let tab = 0;            // 列表页签：0 所有、1～4 阵营
let cur = null;         // 详情：英雄 id
let dtab = 0;           // 详情页签：0 属性、1 升星、2 技能
let feedOpen = false;
let relicOpen = false; // 13-11 藏品馆
let confirmO = null; // 重生确认框
let scroll = 0, drag = null, lastTouch = 0;
const FACS = ['field', 'free', 'craft']; // 12-06：3 阵营
/** 红点（验收 4-03）：上阵的英雄能升级 / 升星 / 升技能才有；没上阵的只在能升星时有 */
export function heroDot(s, id) { const inTeam = (s.team || []).some((t) => t.hero === id); return inTeam ? HG.heroRedDot(s, id) : HG.starInfo(s, id).can; }
const STAT_NAMES = [['hp', '生命'], ['atk', '攻击'], ['def', '防御'], ['spd', '速度'], ['crit', '暴击']];

function list() { const all = HG.myHeroes(S()); return tab ? all.filter((h) => h.def.faction === FACS[tab - 1]) : all; }
function stars(ctx, x, y, n, size = 10, max = 5) { for (let i = 0; i < max; i++) { star(ctx, x + i * size * 1.15, y, size / 2, size / 4.4); fs(ctx, i < n ? '#ffb81a' : 'rgba(40,30,60,.45)', i < n ? '#7a3a06' : null, 1); } }

// ——— 列表 ———
function drawList(ctx, view, ta) {
  const s = S(), top = view.safe.top + 6;
  const g = ctx.createLinearGradient(0, 0, 0, view.h); g.addColorStop(0, '#3a3070'); g.addColorStop(1, '#1d1845'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  // 标题条（带花纹底）
  ctx.save(); rr(ctx, 8, top + 34, view.w - 16, 46, 12); const tg = ctx.createLinearGradient(0, top + 34, 0, top + 80); tg.addColorStop(0, '#a37bff'); tg.addColorStop(1, '#4d2aa6'); fs(ctx, tg, '#16133a', 2); ctx.restore();
  for (let i = 0; i < 9; i++) { star(ctx, 30 + i * 42, top + 57, 5, 2); fs(ctx, 'rgba(255,255,255,.12)'); }
  text(ctx, '英雄', view.w / 2, top + 58, { size: 22, lw: 4 });
  if (hasScene('rank')) ui.button(ctx, { id: 'toRank', x: view.w - 92, y: top + 40, w: 78, h: 34, icon: 'icon.rank', text: '排行', color: 'yellow', size: 14, onTap: () => goScene('rank', { back: 'hero', board: 'power' }) }); // 16-01
  pill(ctx, { x: 12, y: top, h: 26, icon: 'item.heroexp', text: fmtNum(s.res?.heroexp || 0) });
  pill(ctx, { x: 120, y: top, h: 26, icon: 'item.skillbook', text: fmtNum(s.res?.skillbook || 0) });
  ui.tabs(ctx, { id: 'ftab', x: 12, y: top + 88, w: view.w - 24, h: 44, sel: tab, items: [{ text: '所有' }, ...FACS.map((f) => ({ icon: `icon.faction.${f}` }))], onTap: (i) => { tab = i; scroll = 0; requestDraw(); } });
  // 卡片
  const items = list(), cols = 4, gap = 8, cw = Math.floor((view.w - 24 - gap * (cols - 1)) / cols), ch = Math.round(cw * 1.42);
  const y0 = top + 142, bottom = view.h - view.safe.bottom - 66 - 70;
  const maxScroll = Math.max(0, Math.ceil(items.length / cols) * (ch + gap) - (bottom - y0));
  scroll = Math.max(0, Math.min(maxScroll, scroll));
  ctx.save(); ctx.beginPath(); ctx.rect(0, y0 - 6, view.w, bottom - y0 + 6); ctx.clip();
  items.forEach((h, i) => {
    const x = 12 + (i % cols) * (cw + gap), y = y0 + Math.floor(i / cols) * (ch + gap) - scroll;
    if (y > bottom || y + ch < y0 - 6) return;
    const Q = QUALITY[h.def.q];
    ctx.save(); rr(ctx, x, y, cw, ch, 10); const cg = ctx.createLinearGradient(0, y, 0, y + ch); cg.addColorStop(0, Q.light); cg.addColorStop(1, Q.col); fs(ctx, cg); ctx.clip();
    drawHeroBig(ctx, h.id, x + cw / 2, y + ch * 0.8, ch * 0.75, { live: false }); // 13-02：出图的大图（静态）
    ctx.fillStyle = 'rgba(20,10,40,.55)'; ctx.fillRect(x, y + ch - 30, cw, 30);
    ctx.restore();
    drawQualityFrame(ctx, x, y, cw, ch, h.def.q, ta);
    drawArt(ctx, `icon.faction.${h.def.faction}`, x + 12, y + 12, 20);
    drawArt(ctx, `icon.role.${h.def.role}`, x + cw - 12, y + 12, 20);
    ctx.save(); rr(ctx, x + cw / 2 - 20, y + 3, 40, 15, 7.5); fs(ctx, Q.dark, Q.light, 1); ctx.restore(); text(ctx, qLabel(h.def.q), x + cw / 2, y + 10.5, { size: 10, lw: 2 }); // 品质字
    text(ctx, `${h.rec.lv}级`, x + 5, y + ch - 39, { size: 12, align: 'left', lw: 3 });
    text(ctx, h.def.name, x + cw / 2, y + ch - 20, { size: 12, lw: 3, maxW: cw - 4 });
    stars(ctx, x + cw / 2 - 23, y + ch - 7, h.rec.star, 9);
    if (h.rec.food < 30) { ctx.save(); ctx.globalAlpha = 0.85; rr(ctx, x + cw - 30, y + ch - 48, 26, 16, 8); fs(ctx, '#e8413b'); ctx.restore(); text(ctx, '饿', x + cw - 17, y + ch - 40, { size: 11, lw: 2 }); }
    if (heroDot(S(), h.id)) redDot(ctx, x + cw - 4, y + 4, 8);
    ui.hit('card_' + h.id, { x, y: Math.max(y, y0 - 6), w: cw, h: Math.min(ch, bottom - Math.max(y, y0 - 6)) }, () => { if (drag && drag.moved) return; cur = h.id; dtab = 0; requestDraw(); });
  });
  ctx.restore();
  if (!items.length) text(ctx, tab ? '这个阵营还没有英雄' : '去酒馆招募英雄', view.w / 2, y0 + 80, { size: 16, color: '#c8c0e8', lw: 3 });
  ui.button(ctx, { id: 'recruit', x: view.w / 2 - 100, y: bottom + 10, w: 200, h: 54, text: '英雄招募', icon: 'icon.tavern', size: 21, onTap: () => goScene('tavern') });
  if (GW.relicOpen(s)) ui.button(ctx, { id: 'relicBtn', x: view.w - 92, y: bottom + 12, w: 80, h: 50, text: '藏品', icon: 'icon.relic', color: 'yellow', size: 15, onTap: () => { relicOpen = true; requestDraw(); } }); // 13-11 藏品馆
  if (relicOpen) { const b = ui.backRect(view), box = { x: 8, y: top + 34, w: view.w - 16, h: b.y - 10 - top - 34 }; ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null); const inner = ui.panel(ctx, { ...box, title: '藏品馆', onClose: () => { relicOpen = false; requestDraw(); } }); drawRelics(ctx, view, ui, inner, ta); ui.back(ctx, view, () => { relicOpen = false; requestDraw(); }); }
  const navs = navItems();
  ui.nav(ctx, view, { items: navs, sel: 1, onTap: (i) => { if (navs[i].scene !== 'hero') goScene(navs[i].scene); }, onLocked: (i) => { if (navs[i].lockText) toast(`${navs[i].need} 级开放`, { icon: 'lock' }); } });
}

// ——— 详情 ———
function drawRoom(ctx, view, y1) { // 小屋：木墙 + 窗 + 地板
  if (drawBgIn(ctx, 'heroroom', { x: 0, y: 0, w: view.w, h: y1 }, 0.62)) return; // 13-06：出图的英雄小屋
  const g = ctx.createLinearGradient(0, 0, 0, y1); g.addColorStop(0, '#c89060'); g.addColorStop(1, '#8a5a32'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, y1);
  ctx.strokeStyle = 'rgba(70,40,15,.35)'; ctx.lineWidth = 2; for (let yy = 20; yy < y1 * 0.72; yy += 26) { ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(view.w, yy); ctx.stroke(); }
  ctx.save(); rr(ctx, view.w - 120, 90, 86, 74, 6); fs(ctx, '#9fd8ff', '#5a3a1a', 5); ctx.restore(); ctx.strokeStyle = '#5a3a1a'; ctx.lineWidth = 4; ctx.beginPath(); ctx.moveTo(view.w - 77, 90); ctx.lineTo(view.w - 77, 164); ctx.moveTo(view.w - 120, 127); ctx.lineTo(view.w - 34, 127); ctx.stroke();
  ctx.fillStyle = '#6a4024'; ctx.fillRect(0, y1 * 0.72, view.w, y1 * 0.28); ctx.fillStyle = 'rgba(0,0,0,.18)'; for (let x = 0; x < view.w; x += 56) ctx.fillRect(x, y1 * 0.72, 2, y1 * 0.28);
}
function drawDetail(ctx, view, ta) {
  const s = S(), all = HG.myHeroes(s), idx = all.findIndex((h) => h.id === cur);
  if (idx < 0) { cur = null; return drawList(ctx, view, ta); }
  const h = all[idx], d = h.def, rec = h.rec, Q = QUALITY[d.q], y1 = Math.round(view.h * 0.44);
  drawRoom(ctx, view, y1);
  const lg = ctx.createRadialGradient(view.w / 2, y1 - 24, 4, view.w / 2, y1 - 24, 110); lg.addColorStop(0, 'rgba(255,250,200,.7)'); lg.addColorStop(1, 'rgba(255,250,200,0)'); ctx.fillStyle = lg; ctx.fillRect(0, y1 - 140, view.w, 160);
  drawHeroBig(ctx, h.id, view.w / 2, y1 - 14, 190); // 13-02：英雄详情上半屏，大图会动
  { const s = S(), h = { id: all[idx].id, def: d };
  // 我的助战英雄（5-04，15 级）：好友布阵时能借
  if (AS.assistOpen(s)) { const on = s.assistHero === h.id; ui.button(ctx, { id: 'assistSet', x: 12, y: y1 - 50, w: 116, h: 36, text: on ? '助战中' : '设为助战', icon: 'icon.friends', color: on ? 'green' : 'yellow', size: 15, onTap: () => { const r = AS.setAssistHero(S(), on ? null : h.id); if (r.ok) { sfx('pop', 5); toast(on ? '不当助战了' : `${d.name} 当助战`, { icon: 'icon.friends' }); game.changed('assist'); } } }); }
  // 重生（3-08：回 1 级、全额返还）
  const rb = HG.rebirthInfo(s, h.id);
  if (rb && rb.can) ui.button(ctx, { id: 'rebirth', x: view.w - 104, y: y1 - 50, w: 92, h: 36, text: '重生', icon: 'icon.replant', color: 'blue', size: 15, onTap: () => {
    confirmO = { title: '重生', text: `${d.name} 回到 1 级\n返还 英雄经验 ${fmtNum(rb.exp)}、金币 ${fmtNum(rb.gold)}`, ok: '重生', okColor: 'red', onOk: () => {
      const r = HG.rebirth(S(), h.id); if (!r.ok) return;
      sfx('cash'); flyText(`+${fmtNum(r.exp)}`, view.w / 2, view.h * 0.35, { icon: 'item.heroexp', color: '#9ff3ff' }); flyText(`+${fmtNum(r.gold)}`, view.w / 2, view.h * 0.4, { icon: 'coin', delay: 150 }); game.changed('rebirth');
    } };
    requestDraw();
  } });
  }
  const top = view.safe.top + 6;
  text(ctx, d.name, view.w / 2, top + 54, { size: 26, color: '#ffe25a', lw: 6 });
  ctx.save(); rr(ctx, view.w / 2 - 44, top + 70, 88, 24, 12); fs(ctx, Q.col, '#fff', 2); ctx.restore(); text(ctx, qLabel(d.q), view.w / 2, top + 82, { size: 15, lw: 3 });
  drawArt(ctx, `icon.faction.${d.faction}`, view.w / 2 - 66, top + 82, 26); drawArt(ctx, `icon.role.${d.role}`, view.w / 2 + 66, top + 82, 26);
  text(ctx, FACTION[d.faction]?.name || '', view.w / 2 - 66, top + 104, { size: 11, lw: 3 }); text(ctx, (cfg.battle.roleName || {})[d.role] + (d.tag ? `·${(cfg.battle.tagName || {})[d.tag] || ''}` : ''), view.w / 2 + 66, top + 104, { size: 11, lw: 3 });
  stars(ctx, view.w / 2 - 28, top + 108, rec.star, 12);
  pill(ctx, { x: 12, y: top + 128, h: 26, icon: 'icon.role.warrior', text: `战力 ${fmtNum(power(HG.fightStats(S(), cur)))}` });
  pill(ctx, { x: 12, y: top, h: 26, icon: 'item.heroexp', text: fmtNum(s.res?.heroexp || 0) });
  pill(ctx, { x: 120, y: top, h: 26, icon: 'coin', text: fmtNum(s.gold) });
  if (all.length > 1) {
    const arrow = (dir) => { const x = dir < 0 ? 10 : view.w - 54, y = y1 * 0.5; ui.button(ctx, { id: dir < 0 ? 'prev' : 'next', x, y, w: 44, h: 54, text: dir < 0 ? '‹' : '›', color: 'yellow', size: 30, onTap: () => { cur = all[(idx + dir + all.length) % all.length].id; feedOpen = false; requestDraw(); } }); };
    arrow(-1); arrow(1);
  }
  // 下半屏面板
  const b = ui.backRect(view), px = 8, py = y1 + 6, pw = view.w - 16, ph = b.y - 8 - py;
  const inner = ui.panel(ctx, { x: px, y: py, w: pw, h: ph, title: `${rec.lv} 级 / ${HG.heroLvInfo(s, cur).cap} 级`, onClose: () => { cur = null; requestDraw(); } });
  ui.tabs(ctx, { id: 'dtab', x: inner.x, y: inner.y, w: inner.w, h: 36, sel: dtab, items: [{ text: '属性', dot: HG.heroLvInfo(s, cur).can }, { text: '升星', dot: HG.starInfo(s, cur).can }, { text: '技能', dot: [0, 1, 2, 3].some((i) => HG.skillLvInfo(s, cur, i).can) }, ...(GR.equipOpen(s) ? [{ text: '装备', dot: (s.res.equipBox || 0) > 0 }] : []), ...(GW.coreOpen(s) || GW.swOpen(s) ? [{ text: '养成', dot: GW.swInfo(s, cur).can }] : [])], onTap: (i) => { dtab = i; feedOpen = false; closeGearPop(); requestDraw(); } });
  const area = { x: inner.x, y: inner.y + 44, w: inner.w, h: inner.h - 44 };
  const tabs = ['stats', 'star', 'skills', ...(GR.equipOpen(s) ? ['gear'] : []), ...(GW.coreOpen(s) || GW.swOpen(s) ? ['growth'] : [])], tk = tabs[Math.min(dtab, tabs.length - 1)];
  if (tk === 'gear') tabGear(ctx, view, ui, area, h); else if (tk === 'growth') tabGrowth(ctx, view, ui, area, h); else ({ stats: tabStats, star: tabStar, skills: tabSkills })[tk](ctx, view, area, h, ta);
  ui.back(ctx, view, () => { cur = null; feedOpen = false; closeGearPop(); requestDraw(); });
  if (feedOpen) drawFeed(ctx, view, h);
  if (tk === 'gear') drawGearPop(ctx, view, ui, h.id);
  if (tk === 'growth') drawCorePick(ctx, view, ui, h.id, popBoxExt);
  if (confirmO) ui.confirm(ctx, view, { ...confirmO, onOk: () => { const f = confirmO.onOk; confirmO = null; f(); requestDraw(); }, onCancel: () => { confirmO = null; requestDraw(); } });
}
function tabStats(ctx, view, a, h) {
  const s = S(), st = HG.fightStats(s, h.id), mods = HG.heroMods(s, h.id); // 7-03：属性带装备、徽章、饱食心情
  // 属性两列
  STAT_NAMES.forEach(([k, n], i) => {
    const x = a.x + (i % 2) * (a.w / 2), y = a.y + Math.floor(i / 2) * 24 + 10;
    text(ctx, n, x + 8, y, { size: 14, align: 'left', color: C.inkSoft, stroke: null });
    text(ctx, k === 'crit' ? `${Math.round(st[k] * 100)}%` : fmtNum(st[k]), x + a.w / 2 - 12, y, { size: 15, align: 'right', color: C.ink, stroke: null });
  });
  // 饱食 / 心情
  const by = a.y + 82;
  const row = (y, ic, label, v, col, tip) => { text(ctx, label, a.x + 8, y + 7, { size: 14, align: 'left', color: C.ink, stroke: null }); bar(ctx, { x: a.x + 48, y, w: a.w - 150, h: 14, v: v / 100, color: col }); text(ctx, `${Math.round(v)}`, a.x + a.w - 96, y + 7, { size: 13, align: 'left', color: C.ink, stroke: null }); if (tip) text(ctx, tip, a.x + a.w - 68, y + 7, { size: 11, align: 'left', color: tip.startsWith('攻') ? C.red : '#2f9a22', stroke: null }); };
  row(by, 'food', '饱食', h.rec.food, h.rec.food < 30 ? '#e8413b' : '#ff9f1c', h.rec.food <= 0 ? '不能上阵' : h.rec.food < 30 ? '攻击 −30%' : '');
  row(by + 24, 'mood', '心情', h.rec.mood, '#ff6fb0', mods.happy ? '经验 +20%' : '');
  // 喂饭 / 摸摸头
  const fy = by + 50, pl = HG.petsLeft(s, h.id, now());
  ui.button(ctx, { id: 'feed', x: a.x, y: fy, w: a.w / 2 - 6, h: 40, text: '喂饭', icon: `dish.${h.def.fav}`, color: 'yellow', size: 17, onTap: () => { feedOpen = true; requestDraw(); } });
  ui.button(ctx, { id: 'pet', x: a.x + a.w / 2 + 6, y: fy, w: a.w / 2 - 6, h: 40, text: `摸摸头 ${pl}`, icon: 'icon.friends', color: pl > 0 ? 'green' : 'gray', size: 17, onTap: () => { const r = HG.pet(S(), h.id, now()); if (r.ok) { sfx('pet'); flyText('+心情', view.w / 2, view.h * 0.3, { icon: 'icon.friends', color: '#ffb0d8' }); game.changed('pet'); } } });
  // 升级
  const li = HG.heroLvInfo(s, h.id), ly = a.y + a.h - 48;
  if (li.next) {
    icon(ctx, 'item.heroexp', a.x + 12, ly + 12, 20); text(ctx, `${fmtNum(li.exp)}`, a.x + 24, ly + 13, { size: 13, align: 'left', color: (s.res?.heroexp || 0) >= li.exp ? C.ink : C.red, stroke: null });
    icon(ctx, 'coin', a.x + 12, ly + 34, 20); text(ctx, `${fmtNum(li.gold)}`, a.x + 24, ly + 35, { size: 13, align: 'left', color: s.gold >= li.gold ? C.ink : C.red, stroke: null });
    const doUp = (n) => () => { const r = HG.heroLevelUp(S(), h.id, n); if (r && r.ok !== false) { sfx('levelup'); flyText('升级！', view.w / 2, view.h * 0.3, { color: '#ffe25a', size: 26 }); game.changed('heroLv'); } else toast(li.reason === 'cap' ? `玩家 ${Math.ceil((li.lv + 1) / 5)} 级才能再升` : li.reason === 'gold' ? '金币不够' : '英雄经验不够', { color: 'red', icon: li.reason === 'gold' ? 'coin' : 'item.heroexp' }); };
    ui.button(ctx, { id: 'lvMax', x: a.x + a.w - 216, y: ly, w: 100, h: 46, text: '升满', color: li.can ? 'yellow' : 'gray', size: 17, onTap: doUp('max') });
    ui.button(ctx, { id: 'lvUp', x: a.x + a.w - 108, y: ly, w: 108, h: 46, text: '升级', color: li.can ? 'blue' : 'gray', size: 19, onTap: doUp(1) });
    if (li.can) redDot(ctx, a.x + a.w - 4, ly + 2, 8);
  }
}
function tabStar(ctx, view, a, h) { // 13-08：碎片 + 万能碎片自动补；3 星解锁招牌强化
  const si = HG.starInfo(S(), h.id), rec = h.rec, wk = HG.wildKey ? HG.wildKey(h.id) : 'shard.S';
  stars(ctx, a.x + a.w / 2 - 50, a.y + 24, rec.star, 18);
  if (rec.star < 3) { ctx.save(); rr(ctx, a.x + 8, a.y + 44, a.w - 16, 22, 11); fs(ctx, 'rgba(245,163,22,.16)', '#f5a316', 1.2); ctx.restore(); text(ctx, `3 星解锁招牌强化（还差 ${3 - rec.star} 星）`, a.x + a.w / 2, a.y + 55, { size: 13, color: '#c05a08', stroke: null }); }
  else text(ctx, '招牌强化已解锁', a.x + a.w / 2, a.y + 55, { size: 13, color: '#2f9a22', stroke: null });
  if (!si.next) { text(ctx, '满星', a.x + a.w / 2, a.y + 90, { size: 20, color: C.ink, stroke: null }); return; }
  icon(ctx, 'item.soul', a.x + 24, a.y + 92, 30);
  text(ctx, `${h.def.name}的碎片`, a.x + 44, a.y + 82, { size: 14, align: 'left', color: C.ink, stroke: null });
  const bw = a.w - 60, own = Math.min(1, si.have / si.need), wildF = Math.min(1 - own, (si.wild || 0) / si.need);
  bar(ctx, { x: a.x + 44, y: a.y + 94, w: bw, h: 16, v: own, color: '#9a4af0' });
  if (wildF > 0) { ctx.save(); ctx.globalAlpha = 0.55; rr(ctx, a.x + 44 + bw * own, a.y + 95, bw * wildF, 14, 3); fs(ctx, wk === 'shard.X' ? '#ff5a4a' : '#ffb03a'); ctx.restore(); }
  text(ctx, `${si.have}/${si.need}`, a.x + 44 + bw / 2, a.y + 102, { size: 12, lw: 2.5 });
  if (si.wild) { icon(ctx, `item.${wk}`, a.x + 54, a.y + 126, 20); text(ctx, `万能碎片 ${si.wild}${si.useWild ? `，这次用 ${si.useWild}` : ''}`, a.x + 68, a.y + 127, { size: 12, align: 'left', color: si.useWild ? '#c05a08' : C.inkSoft, stroke: null }); }
  const sk = skillsOf(h.id, rec.star + 1, rec.skills).find((x, i) => x.open && !skillsOf(h.id, rec.star, rec.skills)[i].open);
  if (sk) { text(ctx, `升到 ${si.next} 星开：${sk.def.name}`, a.x + a.w / 2, a.y + 150, { size: 14, color: '#7a3ad8', stroke: null }); }
  ui.button(ctx, { id: 'starUp', x: a.x + a.w / 2 - 70, y: a.y + a.h - 52, w: 140, h: 48, text: '升星', color: si.can ? 'blue' : 'gray', size: 20, onTap: () => { const r = HG.starUp(S(), h.id); if (r && r.ok !== false) { sfx('star'); flyText(`${r.star} 星！`, view.w / 2, view.h * 0.3, { color: '#ffe25a', size: 28 }); game.changed('heroStar'); } else toast('碎片不够', { color: 'red', icon: 'item.soul' }); } });
  if (si.can) redDot(ctx, a.x + a.w / 2 + 66, a.y + a.h - 50, 8);
}
function tabSkills(ctx, view, a, h) {
  const s = S(), list = skillsOf(h.id, h.rec.star, h.rec.skills), rh = Math.min(62, (a.h - 6) / 4);
  list.forEach((sk, i) => {
    const y = a.y + i * rh, info = HG.skillLvInfo(s, h.id, i);
    card(ctx, { x: a.x, y, w: a.w, h: rh - 6, color: sk.open ? undefined : '#e6e2ee' });
    const kind = i === 3 ? '招牌强化' : sk.def.kind === 'ult' ? '能量技能' : sk.def.kind === 'passive' ? '被动' : '主动'; // 12-06：第 4 个是 3 星招牌强化
    text(ctx, sk.def.name, a.x + 10, y + 14, { size: 15, align: 'left', color: sk.open ? C.ink : C.inkSoft, stroke: null, maxW: a.w - 140 });
    text(ctx, `${kind} · ${sk.open ? sk.lv + ' 级' : info.needStar + ' 星解锁'}`, a.x + a.w - 120, y + 14, { size: 12, align: 'right', color: sk.def.kind === 'ult' ? '#c05a08' : C.inkSoft, stroke: null });
    text(ctx, sk.def.desc || '', a.x + 10, y + 36, { size: 12, align: 'left', color: C.inkSoft, stroke: null, maxW: a.w - 120 });
    if (sk.open && info.next) {
      ui.button(ctx, { id: 'sk' + i, x: a.x + a.w - 108, y: y + (rh - 6) / 2 - 18, w: 100, h: 36, text: `升 ${info.books}`, icon: 'item.skillbook', color: info.can ? 'blue' : 'gray', size: 14, onTap: () => { const r = HG.skillUp(S(), h.id, i); if (r && r.ok !== false) { sfx('coin'); game.changed('heroSkill'); } else toast('技能书不够', { color: 'red', icon: 'item.skillbook' }); } });
      if (info.can) redDot(ctx, a.x + a.w - 10, y + 4, 7);
    }
  });
}
function drawFeed(ctx, view, h) {
  const s = S(), ch = HG.feedChoices(s, h.id);
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { feedOpen = false; requestDraw(); });
  const rows = Math.max(1, Math.ceil(Math.min(8, ch.length) / 4)), w = view.w - 30, x = 15, hh = 51 + 28 + rows * 88, y = view.h - view.safe.bottom - hh - 90;
  const inner = ui.panel(ctx, { x, y, w, h: hh, title: '喂饭', onClose: () => { feedOpen = false; requestDraw(); } });
  if (!ch.length) { text(ctx, '仓库里还没有菜', x + w / 2, inner.y + 50, { size: 16, color: C.inkSoft, stroke: null }); return; }
  const sz = 62, gap = 10;
  ch.slice(0, 8).forEach((c, i) => {
    const sx = inner.x + (i % 4) * (sz + gap), sy = inner.y + Math.floor(i / 4) * (sz + 26);
    ui.slot(ctx, { id: 'fd_' + c.id, x: sx, y: sy, size: sz, art: `dish.${c.id}`, n: c.n, onTap: () => { const r = HG.feed(S(), h.id, c.id); if (r && r.ok !== false) { sfx('eat'); flyText(r.fav ? '最爱！' : '+饱食', view.w / 2, view.h * 0.3, { icon: r.fav ? 'icon.friends' : `dish.${c.id}`, color: r.fav ? '#ff8ac8' : '#ffe25a', size: r.fav ? 26 : 20 }); game.changed('feed'); } else toast(r && r.reason === 'full' ? '吃饱了' : '没有了', { color: 'red' }); } });
    if (c.fav) { ctx.save(); ctx.beginPath(); const hx = sx + 10, hy = sy + 8; ctx.moveTo(hx, hy + 5); ctx.bezierCurveTo(hx - 8, hy, hx - 5, hy - 6, hx, hy - 2); ctx.bezierCurveTo(hx + 5, hy - 6, hx + 8, hy, hx, hy + 5); fs(ctx, '#ff4f6a', '#fff', 1.5); ctx.restore(); }
    text(ctx, (c.good ? '+40' : '+25') + (c.fav ? ' ♥+30' : ''), sx + sz / 2, sy + sz + 12, { size: 12, color: c.fav ? '#e8306a' : C.ink, stroke: null }); // 最爱的写 ♥+30（验收 4-03）
  });
}

const scene = {
  get tickMs() { return T() - lastTouch < 30000 ? (cur ? 33 : 66) : 1000; }, // 13-02：详情页大图会动 30 帧 // SSR 卡框流光：玩着的时候 15 帧
  enter(p) { lastTouch = T(); cur = p && p.hero ? p.hero : null; feedOpen = false; relicOpen = !!(p && p.relics); confirmO = null; closeGearPop(); scroll = 0; },
  update() { return ui.busy(); },
  draw(ctx, view) { const ta = T(); ui.begin(); if (cur) drawDetail(ctx, view, ta); else drawList(ctx, view, ta); ui.fx(ctx, view); },
  pointer(ev) {
    lastTouch = T();
    if (!cur) { // 列表上下拖
      if (ev.type === 'down') drag = { y: ev.y, s: scroll, moved: false };
      else if (ev.type === 'move' && drag) { if (Math.abs(ev.y - drag.y) > 8) drag.moved = true; if (drag.moved) { scroll = drag.s - (ev.y - drag.y); requestDraw(); } }
    }
    ui.pointer(ev);
    if (ev.type === 'up' || ev.type === 'cancel') drag = null;
    requestDraw();
  },
  wheel(ev) { if (!cur) { scroll += ev.dy * 0.5; requestDraw(); } },
};
export default { name: 'hero', scene };
export const _hero = { ui, get cur() { return cur; }, set cur(v) { cur = v; }, setTab: (i) => { dtab = i; } };
