// 荒野（开发2，4-04）：设计02 第五节 6（关卡）、7（布阵）；设计06 第三、四节。
// 关卡页：代码画的荒野场景（枯树、裂地、紫雾）+ 我方上阵英雄站在格子上（脚下等级）+ 对面这关的怪；
//         左上战力、右上「布阵」、左下挂机收获篮 + 计时（满了发光）、底部关卡号链（打过绿、当前深蓝、没打灰）、大红「出征」。
// 布阵：上半屏 6×5 田埂格子（下面 2 行前排，黄框是能放的 10 格），英雄站上面写等级；顶上「上阵 n/5」+ 战力；左下阵营光环圆标；
//       下半屏英雄头像格子（上阵的绿勾、驻场的小锄头、饿的变灰）；点头像上 / 下阵，拖头像到格子、拖格子上的人换位置 / 拖出去下阵；「一键上阵」。
// 出征：有 battle 场景（4-05）就进去播；没有就直接出结果（赢：星星 + 首通奖励；输：三个按钮）。
// 逻辑只调开发1 的 core/wild.js、herogrow.js、heroes.js。
import { drawFrame, bodyScale, wantFrames, drawBg } from '../art/frames.js';
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as W from '../core/wild.js';
import * as HG from '../core/herogrow.js';
import { createUI, text, pill, icon, toast, fmtNum, fmtTime, C, card, dim, flyText, redDot, backRect, bar } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, QUALITY, drawQualityFrame, FACTION } from '../art/index.js';
import { faceOf } from '../ui/face.js';
import { drawChapterBg } from '../art/wildbg.js';
import * as GD from '../core/guard.js';
import * as CW from '../core/citywar.js';
import { postAction, refreshWorld } from '../save/world.js';
import { drawGuardPop, openGuard, closeGuard, guardPopOpen } from '../ui/panels/animals.js';
import { rr, fs, star, circle } from '../art/draw.js';
import { ell, rng } from '../art/iso.js';
import { navItems } from './farm.js';
import { drawWildMore, subOpen, openSub, closeSub } from './wild_more.js';
import * as AS from '../core/assist.js';
import * as SO from '../save/social.js';
import { drawMarquee } from '../ui/lively_ui.js'; // 16-01 跑马灯

const ui = createUI();
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const S = () => game.state;
let mode = 'stage';   // 'stage' | 'team'
let idleOpen = false, result = null, dragH = null, lastTouch = 0;
let bgCv = null;
const curChapter = () => { const st = W.currentStage(S()); return st ? st.chapter : 1; };
let assistSel = null, assistRows = null; // 5-04 / 6-03 助战：选了谁（{ opt, cell }）、好友行（云端拿的，拿不到 = []）
const G = () => cfg.battle.grid;
const allowed = (c, r) => G().cells.some(([a, b]) => a === c && b === r);

// ——— 荒野场景底（画一次，按章节；画法在 src/art/wildbg.js）———
export function wildBg(ctx, view, ch = 1) { bg(ctx, view, ch); }
function bg(ctx, view, ch = curChapter()) {
  if (drawBg(ctx, `wild_${Math.min(5, Math.max(1, ch))}`, view)) return; // 13-06：出图的荒野 5 章
  if (!bgCv || bgCv.w !== view.w || bgCv.ch !== ch) {
    const d = view.dpr || 1, c = typeof OffscreenCanvas !== 'undefined' ? new OffscreenCanvas(view.w * d, view.h * d) : (typeof document !== 'undefined' ? Object.assign(document.createElement('canvas'), { width: view.w * d, height: view.h * d }) : null);
    if (!c) { drawChapterBg(ctx, view.w, view.h, ch); return; }
    const g = c.getContext('2d'); g.scale(d, d); drawChapterBg(g, view.w, view.h, ch); bgCv = { c, w: view.w, ch };
  }
  ctx.drawImage(bgCv.c, 0, 0, view.w, view.h);
}

// ——— 格子位置：rect = 棋盘区域；我方在下（行 4 最下），怪在上（镜像）———

/** 13-04 左右站位（设计10 第二节 5、6）：横 12 格 × 6 道；我方前排（行号大）在右、朝着怪，怪的前排在左。col = 道，row = 纵深 */
export function sideXY(rect, col, row, enemy) {
  const X = enemy ? 11 - row : row; // 我方 0～4、怪 7～11
  return [rect.x + ((X + 0.5) / 12) * rect.w, rect.y + ((col + 0.8) / G().cols) * rect.h];
}

// ——— 关卡页（13-09：关卡号制，12-08）———
/** 关卡里的怪用哪组帧：世界 BOSS bo.wboss_<id>、BOSS bo.<id>、小怪 ma.<id> */
const enemyFrame = (e) => (String(e.m).startsWith('wboss.') ? 'bo.wboss_' + String(e.m).slice(6) : (e.boss ?? cfg.monster[e.m]?.boss) ? 'bo.' + e.m : 'ma.' + e.m);
const enemyArt = (e) => e.art || cfg.monster[e.m]?.art || `mon.${e.m}`;
function drawStage(ctx, view, ta) {
  const s = S(), st = W.currentStage(s) || W.stageDef?.(s.wild.best) || cfg.stage[String(s.wild.best)], top = view.safe.top + 6;
  bg(ctx, view);
  if (st.round >= 1) { ctx.save(); ctx.fillStyle = st.round >= 2 ? 'rgba(20,0,30,.42)' : 'rgba(20,10,50,.28)'; ctx.fillRect(0, 0, view.w, view.h); ctx.restore(); } // 第二轮「暗·」、第三轮「深·」压暗
  // 我方（左，朝右）+ 对面的怪（右，朝左），按道从上往下画
  const field = { x: 12, y: top + 112, w: view.w - 24, h: view.h * 0.34 };
  wantFrames([...st.enemies.map(enemyFrame), ...(s.team || []).map((m) => 'hw.' + m.hero)]);
  const who = [...st.enemies.map((e) => ({ e, lane: e.cell[0] })), ...(s.team || []).map((m) => ({ m, lane: m.cell[0] }))].sort((a, b) => a.lane - b.lane);
  for (const o of who) {
    if (o.e) { const big = String(o.e.m).startsWith('wboss.'), boss = o.e.boss || big, fk = enemyFrame(o.e), [x, y] = sideXY(field, o.e.cell[0], o.e.cell[1], true), hh = big ? 110 : boss ? 84 : 46;
      ell(ctx, x, y, boss ? 30 : 15, 5); fs(ctx, 'rgba(120,40,160,.35)'); if (!drawFrame(ctx, fk, boss ? Math.floor(ta / 500) % 2 : 0, x, y, bodyScale(fk, hh))) drawArt(ctx, enemyArt(o.e), x, y, boss ? 78 : 40);
      if (o.e.lv != null) text(ctx, `${o.e.lv}级`, x, y + 10, { size: 11, color: '#ffb0b0', lw: 3 }); }
    else { const d = cfg.hero[o.m.hero], rec = s.heroes[o.m.hero], fk = 'hw.' + o.m.hero; const [x, y] = sideXY(field, o.m.cell[0], o.m.cell[1], false); ell(ctx, x, y, 16, 5); fs(ctx, 'rgba(255,240,150,.35)'); if (!drawFrame(ctx, fk, 0, x, y, bodyScale(fk, 52), { sy: 1 + 0.014 * Math.sin(ta / 380 + o.m.cell[0]) })) drawArt(ctx, d.art, x, y, 44); text(ctx, `${rec.lv}级`, x, y + 11, { size: 11, lw: 3 }); }
  }
  if (!(s.team || []).length) text(ctx, '还没上阵', field.x + field.w * 0.22, field.y + field.h / 2, { size: 18, color: '#e8dcff', lw: 4 });
  text(ctx, 'VS', view.w / 2, field.y + field.h / 2, { size: 22, color: '#ffe25a', lw: 5 });
  // 顶上：大关卡号 + 场景名 + BOSS 牌
  text(ctx, `第 ${st.n ?? st.id} 关`, view.w / 2, top + 22, { size: 30, color: '#ffe25a', lw: 6 });
  const tag = st.bigBoss ? '大 BOSS' : st.boss ? 'BOSS' : '';
  text(ctx, st.sceneName || '', view.w / 2 - (tag ? 26 : 0), top + 50, { size: 15, color: '#f0e8ff', lw: 4 });
  if (tag) { ctx.save(); rr(ctx, view.w / 2 + 8, top + 41, tag.length > 4 ? 58 : 46, 19, 9.5); fs(ctx, st.bigBoss ? '#e8402e' : '#9a4af0', '#fff', 1.5); ctx.restore(); text(ctx, tag, view.w / 2 + 8 + (tag.length > 4 ? 29 : 23), top + 50.5, { size: 11, lw: 2 }); }
  // 战力 vs 推荐（我方 < 推荐 × 0.8 字变红）
  const my = W.teamPower(s), recP = W.stageRecPower ? W.stageRecPower(st.n ?? +st.id) : 0, low = recP && my < recP * 0.8;
  pill(ctx, { x: 12, y: top + 66, h: 26, icon: 'icon.role.warrior', text: `战力 ${fmtNum(my)}`, color: low ? '#ff8a7a' : undefined });
  if (recP) text(ctx, `推荐 ${fmtNum(recP)}`, 18, top + 104, { size: 12, align: 'left', color: low ? '#ff8a7a' : '#e8dcff', lw: 3 });
  ui.button(ctx, { id: 'toTeam', x: view.w - 112, y: top + 64, w: 100, h: 40, text: '布阵', icon: 'icon.formation', color: 'yellow', size: 17, onTap: () => { mode = 'team'; requestDraw(); } });
  // 左下：挂机收获篮（9 小时）+ 闯关达标
  const ib = W.idleBox(s, now()), bx = 14, by = view.h * 0.6;
  ctx.save(); if (ib.full) { ctx.shadowColor = '#ffe25a'; ctx.shadowBlur = 14 + 6 * Math.sin(ta / 250); } rr(ctx, bx, by, 70, 70, 14); fs(ctx, 'rgba(30,20,60,.75)', ib.full ? '#ffe25a' : 'rgba(255,255,255,.4)', 2); ctx.restore();
  drawArt(ctx, 'icon.idle', bx + 35, by + 30, 40);
  { const k = Math.min(1, (ib.hours || 0) / (cfg.stages.gen?.idle?.maxH || 9)); ctx.save(); rr(ctx, bx + 6, by + 52, 58, 7, 3.5); fs(ctx, 'rgba(0,0,0,.5)'); if (k > 0) { rr(ctx, bx + 6, by + 52, 58 * k, 7, 3.5); fs(ctx, ib.full ? '#ffe25a' : '#6ad0ff'); } ctx.restore(); }
  text(ctx, ib.full ? '满了' : (ib.hours || 0) * 60 >= 1 ? fmtTime((ib.hours || 0) * 3600e3) : '挂机', bx + 35, by + 66, { size: 11, color: ib.full ? '#ffe25a' : '#fff', lw: 3 });
  ui.hit('idle', { x: bx, y: by, w: 70, h: 70 }, () => { idleOpen = true; requestDraw(); });
  if (ib.hours >= 1) redDot(ctx, bx + 66, by + 4, 8);
  if (W.stageMsList) { const dot = W.stageMsRedDot && W.stageMsRedDot(s); ui.button(ctx, { id: 'toMs', x: bx, y: by - 64, w: 70, h: 54, icon: 'icon.trophy', color: 'yellow', onTap: () => openSub('ms') }); text(ctx, '闯关达标', bx + 35, by - 2, { size: 11, lw: 3 }); if (dot) redDot(ctx, bx + 66, by - 60, 8); }
  // 关卡号链：前 2 后 2；每 10 关 BOSS 骷髅、每 50 关大 BOSS 皇冠
  const n0 = st.n ?? +st.id, chainY = view.h * 0.75, gw = (view.w - 40) / 5, from = Math.max(1, n0 - 2);
  for (let i = 0; i < 5; i++) {
    const n = from + i, state = n <= s.wild.best ? 'done' : n === s.wild.best + 1 ? 'current' : 'locked', x = 20 + i * gw + gw / 2, big = n % 50 === 0, boss = n % 10 === 0;
    if (i < 4) { ctx.fillStyle = 'rgba(255,255,255,.6)'; ctx.beginPath(); ctx.moveTo(x + gw / 2 - 4, chainY - 5); ctx.lineTo(x + gw / 2 + 4, chainY); ctx.lineTo(x + gw / 2 - 4, chainY + 5); ctx.fill(); }
    ctx.save(); rr(ctx, x - 28, chainY - 17, 56, 34, 10); fs(ctx, state === 'done' ? '#3fbf2e' : state === 'current' ? '#1f3a9a' : '#7a7888', big ? '#ff6a4a' : boss ? '#d8b0ff' : '#fff', state === 'current' || boss ? 3 : 1.5); ctx.restore();
    text(ctx, String(n), x, chainY + 1, { size: n >= 1000 ? 13 : 15, lw: 3 });
    if (boss) text(ctx, big ? '大BOSS' : 'BOSS', x, chainY - 24, { size: 10, color: big ? '#ff9a7a' : '#e0c8ff', lw: 3 });
  }
  // 出征
  const cf = W.canFight(s, st.id);
  if (!subOpen()) ui.button(ctx, { id: 'go', x: view.w / 2 - 90, y: view.h * 0.81, w: 180, h: 58, text: '出征', color: 'red', size: 26, onTap: () => go(st.id) }); // 14-02：远征 / 试炼这些页开着时不画（面板挪上去以后会露出来）
  if (!cf.can && cf.reason === 'hungry') text(ctx, '有英雄饿了', view.w / 2, view.h * 0.81 - 10, { size: 13, color: '#ffb0b0', lw: 3 });
  const navs = navItems();
  ui.nav(ctx, view, { items: navs, sel: 2, onTap: (i) => { if (navs[i].scene !== 'wild') goScene(navs[i].scene); }, onLocked: (i) => { if (navs[i].lockText) toast(`${navs[i].need} 级开放`, { icon: 'lock' }); } });
}
function go(id) {
  const s = S(), cf = W.canFight(s, id);
  if (!cf.can) { toast(cf.reason === 'team' ? '先布阵' : cf.reason === 'hungry' ? '有英雄饿了，先喂饭' : '还不能打', { color: 'red', icon: 'icon.formation' }); if (cf.reason === 'team') { mode = 'team'; requestDraw(); } return; }
  const an = assistNow();
  if (hasScene('battle')) { goScene('battle', { stage: id, assist: an }); assistSel = null; return; } // 4-05 的战斗播放
  const r = W.fight(s, id, now(), now(), an ? { assist: an.opt, cell: an.cell } : {}); assistSel = null; if (!r || !r.result) { toast('还不能打', { color: 'red' }); return; } game.changed('battle');
  result = { stage: id, ...r, at: T() }; sfx(r.result.win ? 'levelup' : 'error'); requestDraw();
}
function drawResult(ctx, view, ta) {
  drawBattleResult(ctx, view, ui, result, ta, { onOk: () => { result = null; requestDraw(); }, onTeam: () => { result = null; mode = 'team'; requestDraw(); } });
}
/** 打完的弹窗（荒野页和 4-05 的战斗播放共用）：赢 = 胜利 + 星星一颗颗蹦 + 首通奖励 + 新作物；输 = 再养养英雄 + 升级 / 喂饭 / 布阵 */
export function drawBattleResult(ctx, view, ui, r, ta, { onOk, onTeam }) {
  const win = r.result.win;
  if (win && r.chapter && cfg.stages.chapters.find((x) => x.id === r.chapter)?.end) return drawFinal(ctx, view, ui, r, ta, onOk); // V1.0 终点：整页换成通关画面（验收必须改：不叠在胜利面板上）
  dim(ctx, view, 0.7); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  text(ctx, win ? '胜利！' : '没打过', view.w / 2, view.h * 0.22, { size: 40, color: win ? '#ffe25a' : '#ff9a9a', lw: 8 });
  if (win) {
    for (let i = 0; i < 3; i++) { const k = Math.min(1, Math.max(0, (ta - r.at - i * 250) / 300)); if (!k) continue; star(ctx, view.w / 2 + (i - 1) * 64, view.h * 0.33 - (i === 1 ? 14 : 0), 26 * (0.6 + 0.4 * k), 11 * (0.6 + 0.4 * k)); fs(ctx, i < r.result.stars ? '#ffc21a' : 'rgba(255,255,255,.2)', '#7a3a06', 2); }
    const items = Object.entries(r.first || {}).filter(([, n]) => n > 0);
    if (items.length) { text(ctx, '首通奖励', view.w / 2, view.h * 0.42, { size: 16, color: '#e8dcff', lw: 3 }); items.forEach(([k, n], i) => { const k2 = Math.min(1, Math.max(0, (ta - r.at - 800 - i * 120) / 260)); if (!k2) return; const x = view.w / 2 + (i - (items.length - 1) / 2) * 76, y = view.h * 0.5 + (1 - k2) * 40; ui.slot(ctx, { id: 'rw' + i, x: x - 30, y: y - 30, size: 60, art: k === 'gold' ? 'icon.coin' : `item.${k}`, n: fmtNum(n) }); }); }
    if (r.unlockCrop) text(ctx, `新作物：${cfg.crop[r.unlockCrop]?.name || r.unlockCrop}`, view.w / 2, view.h * 0.6, { size: 18, color: '#9cf06a', lw: 4 });
    else if (r.chapter) { const ch = cfg.stages.chapters.find((x) => x.id === r.chapter); text(ctx, `${ch?.name || '第 ' + r.chapter + ' 章'} 打通了！农场又绿了一圈`, view.w / 2, view.h * 0.6, { size: 17, color: '#9cf06a', lw: 4, maxW: view.w - 30 }); }
    ui.button(ctx, { id: 'resOk', x: view.w / 2 - 80, y: view.h * 0.7, w: 160, h: 54, text: '好的', size: 21, onTap: onOk });
  } else {
    text(ctx, '再养养英雄', view.w / 2, view.h * 0.33, { size: 18, color: '#e8dcff', lw: 4 });
    const btn = (id, i, label, ic, fn) => ui.button(ctx, { id, x: view.w / 2 - 160 + i * 110, y: view.h * 0.42, w: 100, h: 50, text: label, icon: ic, color: 'yellow', size: 16, onTap: fn });
    btn('loseLv', 0, '升级', 'item.heroexp', () => goScene('hero')); btn('loseFeed', 1, '喂饭', 'dish.tomato_soup', () => goScene('hero')); btn('loseTeam', 2, '布阵', 'icon.formation', onTeam);
    ui.button(ctx, { id: 'resOk', x: view.w / 2 - 70, y: view.h * 0.56, w: 140, h: 48, text: '好的', size: 19, onTap: onOk });
  }
}
/** 打通第 5 章（V1.0 终点）：整页通关画面（深紫底 + 金光转 + 彩带 + 大字 + 首通奖励 + 好的），不画普通胜利面板 */
function drawFinal(ctx, view, ui, r, ta, onOk) {
  const dt = ta - r.at, cx = view.w / 2, cy = view.h * 0.3;
  ctx.save(); ctx.fillStyle = '#2a1648'; ctx.fillRect(0, 0, view.w, view.h);
  const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, view.h * 0.75); g.addColorStop(0, 'rgba(255,240,160,.95)'); g.addColorStop(0.35, 'rgba(255,190,60,.55)'); g.addColorStop(1, 'rgba(60,20,90,0)'); ctx.fillStyle = g; ctx.fillRect(0, 0, view.w, view.h);
  for (let i = 0; i < 16; i++) { const ang = i / 16 * Math.PI * 2 + dt / 2400; ctx.beginPath(); ctx.moveTo(cx, cy); ctx.arc(cx, cy, view.h, ang, ang + 0.12); ctx.closePath(); ctx.fillStyle = 'rgba(255,255,210,.16)'; ctx.fill(); }
  const cols = ['#ff5a5a', '#ffd23f', '#5ad0ff', '#8ae06a', '#ff8ac8'];
  for (let i = 0; i < 60; i++) { const x = (i * 97) % view.w, y = ((dt / 3 + i * 53) % (view.h + 40)) - 20; ctx.save(); ctx.translate(x, y); ctx.rotate(dt / 300 + i); ctx.fillStyle = cols[i % 5]; ctx.fillRect(-4, -2, 8, 4); ctx.restore(); }
  const k = Math.min(1, dt / 500), sc = k < 1 ? 0.4 + 0.75 * k : 1.15 - Math.min(0.15, (dt - 500) / 2000);
  ctx.save(); ctx.translate(cx, cy); ctx.scale(sc, sc);
  text(ctx, '荒野全部打通！', 0, -10, { size: 36, color: '#ffe25a', lw: 8 });
  text(ctx, '枯潮退了', 0, 36, { size: 22, color: '#fff', lw: 5 });
  ctx.restore(); ctx.restore();
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  for (let i = 0; i < 3; i++) { const q = Math.min(1, Math.max(0, (dt - 600 - i * 250) / 300)); if (!q) continue; star(ctx, cx + (i - 1) * 64, view.h * 0.43 - (i === 1 ? 14 : 0), 26 * (0.6 + 0.4 * q), 11 * (0.6 + 0.4 * q)); fs(ctx, '#ffc21a', '#7a3a06', 2); }
  const items = Object.entries(r.first || {}).filter(([, n]) => n > 0);
  items.forEach(([key, n], i) => { const q = Math.min(1, Math.max(0, (dt - 1400 - i * 120) / 260)); if (!q) return; const x = cx + (i - (items.length - 1) / 2) * 76, y = view.h * 0.56 + (1 - q) * 40; ui.slot(ctx, { id: 'rw' + i, x: x - 30, y: y - 30, size: 60, art: key === 'gold' ? 'icon.coin' : `item.${key}`, n: fmtNum(n) }); });
  if (dt > 1600) ui.button(ctx, { id: 'resOk', x: cx - 80, y: view.h * 0.7, w: 160, h: 54, text: '好的', size: 21, onTap: onOk });
}
function drawIdle(ctx, view) { // 13-09：挂机 9 小时篮 + 碎片 / 招募令几次机会 + 快速挂机
  const s = S(), ib = W.idleBox(s, now()), maxH = cfg.stages.gen?.idle?.maxH || 9;
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { idleOpen = false; requestDraw(); });
  const x = 16, w = view.w - 32, h = 360, y = view.h * 0.2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '挂机收获', onClose: () => { idleOpen = false; requestDraw(); } });
  text(ctx, ib.full ? `篮子满了（最多 ${maxH} 小时）` : `攒了 ${fmtTime((ib.hours || 0) * 3600e3)} / ${maxH} 小时`, x + w / 2, inner.y + 10, { size: 15, color: ib.full ? C.red : C.ink, stroke: null });
  bar(ctx, { x: inner.x + 10, y: inner.y + 24, w: inner.w - 20, h: 10, v: Math.min(1, (ib.hours || 0) / maxH), color: ib.full ? '#f5a316' : '#4a8ae0' });
  const items = Object.entries(ib.items || {}).filter(([, n]) => n >= 1);
  items.slice(0, 5).forEach(([k, n], i) => { const sx = inner.x + i * 64; ui.slot(ctx, { id: 'ib' + i, x: sx, y: inner.y + 44, size: 58, art: k === 'gold' ? 'icon.coin' : `item.${k}`, n: fmtNum(n) }); });
  const rl = ib.rolls || {}, ry = inner.y + 124;
  { const extra = [rl.shard && ['item.soul', rl.shard], rl.ticket && ['item.ticket', rl.ticket]].filter(Boolean), n0 = Math.min(5, items.length); extra.forEach(([art, n], i) => { if (n0 + i < 5) ui.slot(ctx, { id: 'ibr' + i, x: inner.x + (n0 + i) * 64, y: inner.y + 44, size: 58, art, n: `?×${n}` }); }); } // 碎片 / 招募令：领的时候掷，格子写 ?×N
  const ph = ib.perH || {};
  text(ctx, `每小时 约 金币 ${fmtNum(ph.gold || 0)} · 英雄经验 ${fmtNum(ph.heroexp || 0)}`, x + w / 2, ry, { size: 12, color: C.inkSoft, stroke: null, maxW: inner.w });
  if (items.length) ui.button(ctx, { id: 'idleClaim', x: inner.x, y: inner.y + inner.h - 56, w: inner.w / 2 - 6, h: 52, text: '全收', color: 'green', size: 20, onTap: () => {
    const r = W.claimIdle(S(), now()); if (r && r.ok === false) return;
    for (let i = 0; i < 16; i++) flyText(' ', 40 + Math.random() * (view.w - 80), view.h * (0.35 + Math.random() * 0.25), { icon: 'coin', to: { x: 30, y: view.safe.top + 20 }, delay: i * 45, dur: 800, size: 22 });
    const hs = r && r.items && r.items.heroShard; if (hs) Object.entries(hs).forEach(([id, n], j) => flyText(`${cfg.hero[id]?.name || id} 碎片 +${n}`, view.w / 2, view.h * 0.45 - j * 26, { icon: 'item.soul', delay: 300 + j * 120, size: 18 }));
    if (r && r.items && r.items.ticket) flyText(`招募令 +${r.items.ticket}`, view.w / 2, view.h * 0.5, { icon: 'item.ticket', delay: 500, size: 18 });
    sfx('claim'); game.changed('idle'); idleOpen = false;
  } });
  if (W.quickIdleInfo) { const q = W.quickIdleInfo(s, now()); ui.button(ctx, { id: 'quickIdle', x: inner.x + (items.length ? inner.w / 2 + 6 : inner.w / 4), y: inner.y + inner.h - 56, w: inner.w / 2 - 6, h: 52, text: '快速挂机', sub: q.used >= q.max ? '今天用完了' : q.cost ? `${q.cost} 钻石 · ${q.hours} 小时` : `免费 · ${q.hours} 小时`, icon: q.cost ? 'icon.diamond' : 'icon.idle', color: q.can ? 'yellow' : 'gray', size: 16, onTap: () => {
    const r = W.quickIdle(S(), now()); if (!r || r.ok === false) { toast(r && r.reason === 'diamond' ? '钻石不够' : '今天用完了', { color: 'red', icon: 'icon.diamond' }); return; }
    sfx('claim'); Object.entries(r.items || {}).filter(([k, n]) => typeof n === 'number' && n >= 1).slice(0, 4).forEach(([k, n], j) => flyText(`+${fmtNum(n)}`, view.w / 2, view.h * 0.5 - j * 26, { icon: k === 'gold' ? 'coin' : `item.${k}`, delay: j * 100, size: 20 })); game.changed('idle');
  } }); text(ctx, `今天 ${q.used}/${q.max}`, inner.x + inner.w * 0.75, inner.y + inner.h - 64, { size: 11, color: C.inkSoft, stroke: null }); }
}

// ——— 布阵 ———
/** 13-04：布阵棋盘转横：左边我方 5 列（纵深，前排在右）× 6 行（道）；右边是这关怪的站位虚影 */
function boardRect(view) { const top = view.safe.top + 92; return { x: 12, y: top, w: Math.round(view.w * 0.6), h: view.h * 0.34 }; }
const ghostRect = (view, R) => ({ x: R.x + R.w + 10, y: R.y, w: view.w - (R.x + R.w + 10) - 12, h: R.h });
/** 格子 [col（道）, row（纵深）] → 屏幕上第几列、第几行 */
const scr = (c, r) => [r, c];
function teamCopy() { return (S().team || []).map((m) => ({ hero: m.hero, cell: [...m.cell] })); }
function trySet(team) { const r = W.setTeam(S(), team); if (r && r.ok === false) { toast({ stationed: '驻场的英雄不能上阵', size: '最多上 5 个', cell: '这格不能放' }[r.reason] || '放不了', { color: 'red', icon: 'icon.formation' }); return false; } sfx('pop', 5); game.changed('team'); return true; }
function placeHero(id, cell) {
  const team = teamCopy(), i = team.findIndex((m) => m.hero === id), j = team.findIndex((m) => m.cell[0] === cell[0] && m.cell[1] === cell[1]);
  if (i >= 0 && j >= 0) { const c = team[i].cell; team[i].cell = team[j].cell; team[j].cell = c; }
  else if (i >= 0) team[i].cell = cell;
  else if (j >= 0) team[j] = { hero: id, cell };
  else team.push({ hero: id, cell });
  return trySet(team);
}
function toggleHero(id) {
  const team = teamCopy(), i = team.findIndex((m) => m.hero === id);
  if (i >= 0) { team.splice(i, 1); return trySet(team); }
  const d = cfg.hero[id], front = ['tank', 'warrior'].includes(d.role);
  const free = G().cells.filter(([c, r]) => !team.some((m) => m.cell[0] === c && m.cell[1] === r));
  const pick = free.find(([, r]) => G().frontRows.includes(r) === front) || free[0];
  if (!pick) { toast('最多上 5 个', { color: 'red', icon: 'icon.formation' }); return false; }
  team.push({ hero: id, cell: pick }); return trySet(team);
}
function cellAt(rect, x, y) { const sc = Math.floor((x - rect.x) / (rect.w / G().rows)), sr = Math.floor((y - rect.y) / (rect.h / G().cols)); return sc >= 0 && sr >= 0 && sc < G().rows && sr < G().cols ? [sr, sc] : null; }
/** 助战放哪格：坦克 / 战士放前排空格，别的放后排空格 */
function assistCell(opt) {
  const s = S(), taken = (c) => (s.team || []).some((m) => m.cell[0] === c[0] && m.cell[1] === c[1]);
  const role = cfg.hero[opt.hero].role, front = role === 'tank' || role === 'warrior';
  const free = G().cells.filter((c) => !taken(c));
  return free.find((c) => G().frontRows.includes(c[1]) === front) || free[0] || null;
}
function assistNow() { if (!assistSel) return null; const c = assistCell(assistSel.opt); return c ? { opt: assistSel.opt, cell: c } : null; }
async function loadAssist() { assistRows = []; const r = await SO.friendRows(S()); assistRows = r && r.ok ? r.rows : []; requestDraw(); }
function drawAssistStrip(ctx, view, y, w) {
  const s = S(), t = now(), opts = AS.assistOptions(s, assistRows || [], t).slice(0, 4), leftN = AS.assistLeft(s, t);
  text(ctx, '助战', 22, y + 12, { size: 15, align: 'left', color: C.ink, stroke: null });
  text(ctx, `今天还能借 ${Math.max(0, leftN)}`, 62, y + 12, { size: 12, align: 'left', color: leftN > 0 ? C.inkSoft : C.red, stroke: null });
  const sz = 50, gap = 8;
  opts.forEach((o, i) => {
    const x = 16 + i * (sz + 30 + gap), yy = y + 24, Q = QUALITY[cfg.hero[o.hero].q], sel = assistSel && assistSel.opt.from === o.from;
    ctx.save(); rr(ctx, x, yy, sz, sz, 8); const g = ctx.createLinearGradient(0, yy, 0, yy + sz); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g, sel ? '#3fdc2e' : Q.dark, sel ? 3 : 1.5); ctx.clip();
    drawArt(ctx, cfg.hero[o.hero].art, x + sz / 2, yy + sz - 3, sz * 0.85); ctx.restore();
    text(ctx, `${o.lv}级`, x + 3, yy + sz - 7, { size: 10, align: 'left', lw: 2.5 });
    drawArt(ctx, faceOf(o.from), x + sz + 14, yy + 14, 26);
    text(ctx, o.name, x + sz + 14, yy + 38, { size: 10, color: C.ink, stroke: null, maxW: 36 });
    if (sel) drawArt(ctx, 'icon.check', x + sz - 8, yy + 8, 18);
    ui.hit('as_' + o.from, { x, y: yy, w: sz + 30, h: sz }, () => {
      if (sel) { assistSel = null; requestDraw(); return; }
      if (leftN <= 0) { toast('今天借满了', { color: 'red', icon: 'icon.friends' }); return; }
      if (!assistCell(o)) { toast('没有空格子了', { color: 'red', icon: 'icon.formation' }); return; }
      assistSel = { opt: o }; sfx('pop', 6); requestDraw();
    });
  });
  if (!opts.length) text(ctx, '好友设了助战英雄才有', view.w / 2, y + 48, { size: 13, color: C.inkSoft, stroke: null });
  return 84;
}
function drawTeam(ctx, view, ta) {
  const s = S(), top = view.safe.top + 6;
  bg(ctx, view);
  const team = s.team || [];
  text(ctx, `上阵 ${team.length}/5`, 16, top + 18, { size: 18, align: 'left', lw: 4 });
  pill(ctx, { x: view.w - 170, y: top + 4, h: 28, icon: 'icon.role.warrior', text: `战力 ${fmtNum(W.teamPower(s))}`, w: 150 });
  // 田埂格子
  const R = boardRect(view), cw = R.w / G().rows, ch = R.h / G().cols;
  for (let c = 0; c < G().cols; c++) for (let r = 0; r < G().rows; r++) {
    const [sc, sr] = scr(c, r), x = R.x + sc * cw, y = R.y + sr * ch, ok = allowed(c, r), front = G().frontRows.includes(r);
    ctx.save(); rr(ctx, x + 2, y + 2, cw - 4, ch - 4, 6); fs(ctx, front ? '#8a5a32' : '#7a4f2c', 'rgba(40,20,10,.6)', 1.5);
    ctx.strokeStyle = 'rgba(60,35,15,.45)'; ctx.lineWidth = 1; for (let k = 1; k < 3; k++) { ctx.beginPath(); ctx.moveTo(x + (k * cw) / 3, y + 5); ctx.lineTo(x + (k * cw) / 3, y + ch - 5); ctx.stroke(); }
    if (ok) { rr(ctx, x + 3, y + 3, cw - 6, ch - 6, 6); ctx.strokeStyle = '#ffd23f'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.restore();
  }
  // 「后排」「前排」写在棋盘上面：前排在右边，靠着怪
  const fr = G().frontRows, frontX = R.x + cw * (Math.min(...fr) + Math.max(...fr) + 1) / 2, backX = R.x + cw * Math.min(...fr) / 2;
  text(ctx, '后排', backX, R.y - 10, { size: 13, color: '#e8dcff', lw: 3 }); text(ctx, '前排 →', frontX, R.y - 10, { size: 13, color: '#ffe25a', lw: 3 });
  const at = (cell) => { const [sc, sr] = scr(cell[0], cell[1]); return [R.x + (sc + 0.5) * cw, R.y + (sr + 0.9) * ch]; };
  const hsz = Math.min(46, ch * 1.15);
  for (const m of [...team].sort((a, b) => a.cell[0] - b.cell[0])) {
    if (dragH && dragH.from === 'cell' && dragH.hero === m.hero && dragH.moved) continue;
    const d = cfg.hero[m.hero], [x, y] = at(m.cell);
    drawArt(ctx, d.art, x, y, hsz); text(ctx, `${s.heroes[m.hero].lv}级`, x, y + 2, { size: 10, lw: 2.5 });
  }
  const an = assistNow();
  if (an) { const d = cfg.hero[an.opt.hero], [x, y] = at(an.cell); drawArt(ctx, d.art, x, y, hsz); ctx.save(); rr(ctx, x - 16, y - ch * 0.98, 32, 15, 7.5); fs(ctx, '#2f9a22', '#fff', 1); ctx.restore(); text(ctx, '助战', x, y - ch * 0.98 + 7.5, { size: 10, lw: 2 }); }
  ui.hit('board', R, null);
  // 右边：这关怪的站位虚影（前排在左、朝着我们）
  const st0 = W.currentStage(s), E = ghostRect(view, R), ecw = E.w / G().rows;
  ctx.save(); rr(ctx, E.x, E.y, E.w, E.h, 10); fs(ctx, 'rgba(60,20,70,.35)', 'rgba(255,160,160,.35)', 1.5); ctx.restore();
  text(ctx, st0 ? `${st0.id}${st0.boss ? ' BOSS' : ''}` : '', E.x + E.w / 2, E.y - 10, { size: 13, color: '#ffb0b0', lw: 3 });
  for (const e of [...((st0 && st0.enemies) || [])].sort((a, b) => a.cell[0] - b.cell[0])) { const m = cfg.monster[e.m], x = E.x + (G().rows - 1 - e.cell[1] + 0.5) * ecw, y = E.y + (e.cell[0] + 0.9) * ch; drawArt(ctx, m.art, x, y, m.boss ? Math.min(64, ch * 1.6) : Math.min(36, ch * 0.95), { alpha: 0.6 }); }
  // 羁绊圆标（13-08；9 级开）：上阵最多的阵营，外圈 5 格亮几格 = 几个人，3 人起生效
  drawBond(ctx, view, s, R);
  if (GD.guardOpen(S()) && Object.keys(S().guards || {}).length) { // 布阵右下守护兽位（8-04）
    const gx = view.w / 2 + 34, gy = R.y + R.h + 27, gid = S().guardOn; circle(ctx, gx, gy, 22); fs(ctx, 'rgba(30,20,60,.8)', gid ? '#ffe25a' : 'rgba(255,255,255,.5)', 2);
    if (gid) drawArt(ctx, cfg.animals.guard.list[gid].art, gx, gy + 16, 34); else text(ctx, '兽', gx, gy, { size: 16, color: '#e8dcff', lw: 3 });
    ui.hit('guardSlot', { x: gx - 24, y: gy - 24, w: 48, h: 48 }, () => openGuard(gid)); }
  if (CW.citywarOpen(S())) { // 10-04 城战：现在的上阵设成防守阵容（第 3 套），守城时别人打的就是它
    const isDef = JSON.stringify((S().alliance?.defTeam || []).map((m) => m.hero).sort()) === JSON.stringify(S().team.map((m) => m.hero).sort()) && S().team.length > 0;
    ui.button(ctx, { id: 'defTeam', x: 12, y: R.y + R.h + 6, w: 118, h: 42, text: isDef ? '防守中' : '设为防守', icon: 'map.castle', color: isDef ? 'gray' : 'yellow', size: 15, onTap: () => {
      const r = CW.setDefTeam(S()); if (!r.ok) { toast('先布阵', { color: 'red' }); return; }
      sfx('pop', 7); toast('守城用这一队', { icon: 'map.castle' }); game.changed('defTeam'); postAction(S(), r.act, now()).then(() => refreshWorld()).catch(() => {});
    } });
  }
  ui.button(ctx, { id: 'auto', x: view.w - 130, y: R.y + R.h + 6, w: 118, h: 42, text: '一键上阵', color: 'blue', size: 16, onTap: () => { const r = W.autoTeam(S()); if (r && r.ok !== false) { sfx('pop', 7); game.changed('team'); } } });
  // 下半屏头像
  const heroes = HG.myHeroes(s), py0 = R.y + R.h + 60, b = ui.backRect(view);
  ctx.save(); rr(ctx, 8, py0, view.w - 16, b.y - 8 - py0, 14); fs(ctx, 'rgba(230,222,250,.95)', '#16133a', 2); ctx.restore();
  const py = AS.assistOpen(s) ? py0 + drawAssistStrip(ctx, view, py0 + 4, view.w - 16) : py0, ph = b.y - 8 - py;
  const n = 5, gap = 8, sz = Math.floor((view.w - 32 - gap * (n - 1)) / n);
  heroes.forEach((h, i) => {
    const x = 16 + (i % n) * (sz + gap), y = py + 8 + Math.floor(i / n) * (sz + 22); if (y + sz > py + ph) return;
    const onTeam = team.some((m) => m.hero === h.id), stationed = W.isStationed ? W.isStationed(s, h.id) : false, mods = HG.heroMods(s, h.id), Q = QUALITY[h.def.q];
    ctx.save(); rr(ctx, x, y, sz, sz, 8); const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g, Q.dark, 1.5); ctx.clip();
    if (!mods.canFight || stationed) ctx.globalAlpha = 0.45;
    drawArt(ctx, h.def.art, x + sz / 2, y + sz - 4, sz * 0.85); ctx.restore();
    text(ctx, `${h.rec.lv}级`, x + 4, y + sz - 8, { size: 10, align: 'left', lw: 2.5 });
    drawArt(ctx, `icon.faction.${h.def.faction}`, x + 9, y + 9, 15); drawArt(ctx, `icon.role.${h.def.role}`, x + sz - 9, y + 9, 15);
    if (onTeam) drawArt(ctx, 'icon.check', x + sz - 10, y + sz - 10, 20);
    if (stationed) drawArt(ctx, 'icon.build', x + sz - 10, y + sz - 10, 20);
    if (mods.hungry) text(ctx, '饿', x + sz / 2, y + sz + 9, { size: 11, color: C.red, stroke: null });
    else text(ctx, h.def.name, x + sz / 2, y + sz + 9, { size: 10, color: C.ink, stroke: null, maxW: sz });
    ui.hit('hp_' + h.id, { x, y, w: sz, h: sz }, () => { if (dragH && dragH.moved) return; if (stationed) { toast('驻场的英雄不能上阵', { color: 'red', icon: 'icon.build' }); return; } if (!mods.canFight && !onTeam) { toast('饿了，先喂饭', { color: 'red' }); return; } toggleHero(h.id); });
  });
  ui.back(ctx, view, () => { mode = 'stage'; closeGuard(); requestDraw(); });
  drawGuardPop(ctx, view, ui, { state: S(), changed: (k) => game.changed(k) });
  // 拖着走的英雄
  if (dragH && dragH.moved) { drawArt(ctx, cfg.hero[dragH.hero].art, dragH.x, dragH.y + 20, 52, { alpha: 0.9 }); const c = cellAt(R, dragH.x, dragH.y); if (c && allowed(...c)) { const [sc, sr] = scr(c[0], c[1]); ctx.save(); rr(ctx, R.x + sc * cw + 3, R.y + sr * ch + 3, cw - 6, ch - 6, 6); ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 3.5; ctx.stroke(); ctx.restore(); } }
}
function teamPointer(ev, view) {
  const R = boardRect(view);
  if (ev.type === 'down') {
    const c = cellAt(R, ev.x, ev.y), m = c && (S().team || []).find((t) => t.cell[0] === c[0] && t.cell[1] === c[1]);
    if (m) dragH = { from: 'cell', hero: m.hero, x0: ev.x, y0: ev.y, x: ev.x, y: ev.y, moved: false };
    else { const h = ui._hits().slice().reverse().find((q) => q.id.startsWith('hp_') && ev.x >= q.x && ev.x <= q.x + q.w && ev.y >= q.y && ev.y <= q.y + q.h); if (h) dragH = { from: 'list', hero: h.id.slice(3), x0: ev.x, y0: ev.y, x: ev.x, y: ev.y, moved: false }; }
  } else if (ev.type === 'move' && dragH) { dragH.x = ev.x; dragH.y = ev.y; if (Math.hypot(ev.x - dragH.x0, ev.y - dragH.y0) > 10) dragH.moved = true; requestDraw(); }
  else if ((ev.type === 'up' || ev.type === 'cancel') && dragH) {
    const d = dragH;
    if (d.moved && ev.type === 'up') {
      const c = cellAt(R, ev.x, ev.y);
      if (c && allowed(...c)) placeHero(d.hero, c);
      else if (d.from === 'cell') { const team = teamCopy().filter((m) => m.hero !== d.hero); trySet(team); } // 拖出棋盘 = 下阵
    }
    setTimeout(() => { dragH = null; requestDraw(); }, 0);
  }
}

const scene = {
  get tickMs() { return T() - lastTouch < 30000 ? 66 : 1000; },
  enter(p) { assistSel = null; closeSub(); closeGuard(); if (p && p.sub) openSub(p.sub); if (AS.assistOpen(S())) loadAssist(); mode = p && p.mode === 'team' ? 'team' : 'stage'; idleOpen = false; result = null; dragH = null; lastTouch = T(); },
  update() { return ui.busy() || !!result || !!dragH; },
  draw(ctx, view) {
    const ta = T(); ui.begin(); scene._view = view;
    if (mode === 'team') { drawTeam(ctx, view, ta); if (bondPop && bondAt) drawBondPop(ctx, view); } else { drawStage(ctx, view, ta); if (!result && !idleOpen) drawWildMore(ctx, view, ui, ta); if (!result && !idleOpen && !subOpen()) drawMarquee(ctx, view, ui, view.safe.top + 130, 12, view.w - 84); }
    if (result) drawResult(ctx, view, ta); else if (idleOpen) drawIdle(ctx, view);
    ui.fx(ctx, view);
  },
  pointer(ev) { lastTouch = T(); if (mode === 'team' && !result && !guardPopOpen() && scene._view) teamPointer(ev, scene._view); ui.pointer(ev); requestDraw(); },
};
export default { name: 'wild', scene };
export const _wild = { ui, get assistSel() { return assistSel; }, setAssistRows: (r) => { assistRows = r; }, get mode() { return mode; }, set mode(v) { mode = v; }, get result() { return result; }, go, toggleHero, placeHero };

/** 13-08 羁绊圆标：布阵页守护兽位左边。点开看 3 / 4 / 5 人各加多少 */
let bondPop = false;
function drawBond(ctx, view, s, R) {
  bondAt = null; const A = cfg.battle.aura; if (!A || s.lv < A.lv || !s.team.length) return;
  const extra = assistNow() ? [assistNow().opt.hero] : [];
  const counts = {}; for (const id of [...s.team.map((m) => m.hero), ...extra]) { const f = cfg.hero[id]?.faction; if (f) counts[f] = (counts[f] || 0) + 1; }
  const top = Math.max(0, ...Object.values(counts)), f = Object.keys(counts).find((k) => counts[k] === top); if (!f) return;
  const on = top >= 3, ax = view.w / 2 - 34, ay = R.y + R.h + 27, col = FACTION[f]?.col || '#ffe25a';
  circle(ctx, ax, ay, 22); fs(ctx, 'rgba(30,20,60,.85)', on ? '#ffe25a' : 'rgba(255,255,255,.4)', 2);
  ctx.save(); if (!on) ctx.globalAlpha = 0.55; drawArt(ctx, `icon.faction.${f}`, ax, ay, 28); ctx.restore();
  ctx.save(); ctx.lineWidth = 4; ctx.lineCap = 'round';
  for (let i = 0; i < 5; i++) { const a0 = -Math.PI / 2 + i * (Math.PI * 2 / 5) + 0.12, a1 = a0 + Math.PI * 2 / 5 - 0.24; ctx.strokeStyle = i < top ? (on ? col : 'rgba(255,255,255,.75)') : 'rgba(0,0,0,.45)'; ctx.beginPath(); ctx.arc(ax, ay, 27, a0, a1); ctx.stroke(); }
  ctx.restore();
  ctx.save(); rr(ctx, ax + 11, ay + 8, 22, 15, 7.5); fs(ctx, on ? '#2f9a22' : '#5a5470', '#fff', 1); ctx.restore(); text(ctx, `${Math.min(5, top)}`, ax + 22, ay + 15.5, { size: 11, lw: 2 });
  ui.hit('bond', { x: ax - 26, y: ay - 26, w: 52, h: 52 }, () => { bondPop = !bondPop; requestDraw(); });
  bondAt = { ax, ay, f, top, col, A };
}
let bondAt = null;
function drawBondPop(ctx, view) {
  const { ax, ay, f, top, col, A } = bondAt;
  const w = 220, h = 112, x = Math.max(8, ax - w / 2), y = ay - 34 - h;
  ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { bondPop = false; requestDraw(); });
  ctx.save(); rr(ctx, x, y, w, h, 12); fs(ctx, 'rgba(20,14,44,.94)', col, 2); ctx.restore();
  text(ctx, `${cfg.battle.factionName?.[f] || ''}羁绊 · 上阵 ${top} 人`, x + w / 2, y + 16, { size: 14, color: '#ffe25a', lw: 3 });
  ['3', '4', '5'].forEach((k, i) => { const v = A.same[k] || {}, act = top >= +k, ty = y + 40 + i * 22;
    text(ctx, `${k} 人`, x + 14, ty, { size: 13, align: 'left', color: act ? '#9cf06a' : '#a8a0c8', lw: 2 });
    text(ctx, `生命 +${Math.round((v.hp || 0) * 100)}%  攻击 +${Math.round((v.atk || 0) * 100)}%${v.ctrlHit ? `  控制命中 +${Math.round(v.ctrlHit * 100)}%` : ''}`, x + 52, ty, { size: 12, align: 'left', color: act ? '#ffffff' : '#a8a0c8', lw: 2, maxW: w - 60 }); });
}
