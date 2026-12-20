// 远征 + 试炼（13-09 改成 3 副本）+ 闯关达标 + 竞技场（13-09）（开发2，8-02，设计08 第二、四节）：荒野页右边两个按钮打开，画在荒野场景上面（wild.js 调）。
// 远征：每队一张卡——在外的：头像、剩多久进度条、「召回」/ 回来了绿「领取」；空的：选英雄（最多 5 个，头像格点选）、1 / 4 / 8 小时页签、
//       每人扣饱食、战力、「约 金币 N · 英雄经验 N …」、蓝「出发」。
// 试炼塔：一座塔一层层，当前层发光；第 N 层、推荐战力 vs 我的战力、首通奖励、今天还能打 N；红「挑战」（进战斗播放）、黄「扫荡第 N 层」。
// 逻辑只调开发1 的 core/expedition.js、core/trial.js。
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as EX from '../core/expedition.js';
import * as TR from '../core/trial.js';
import { arenaReal } from '../save/world.js'; // 13-14 必须查 2：竞技场真人对手（世界名片带 pub.arena）
import * as AR from '../core/arena.js';
import * as W from '../core/wild.js';
import * as HG from '../core/herogrow.js';
import { text, toast, C, card, bar, fmtNum, fmtTime, flyText, dim, pill } from '../ui/kit.js';
import { sfx } from '../ui/sound.js';
import { drawArt, QUALITY } from '../art/index.js';
import { rr, fs, star } from '../art/draw.js';
import { rewardItems } from '../ui/panels/daily.js';
import { faceOf } from '../ui/face.js';

const S = () => game.state;
let sub = null;           // 'exped' | 'trial' | null
let pick = [], hours = 4, slotSel = 0, confirmO = null;
export const subOpen = () => sub;
export function openSub(k) { sub = k; pick = []; slotSel = 0; requestDraw(); }
export function closeSub() { sub = null; confirmO = null; requestDraw(); }
const RES_ART = { gold: 'icon.coin', heroexp: 'item.heroexp', skillbook: 'item.skillbook', soil: 'item.soil', meat: 'item.meat', egg: 'item.egg', ticket: 'item.ticket', washStone: 'item.washStone', equip: 'item.equip', iron: 'item.iron' };
const ERR = { hungry: '有英雄饿了', busy: '这队在外面', none: '先选英雄', many: '最多 5 个', stationed: '驻场的不能去', away: '已经在外面', locked: '还没开', count: '今天打完了', top: '到顶了', team: '先布阵', exped: '上阵的人在远征' };

function heroFace(ctx, id, x, y, sz, gray) {
  const d = cfg.hero[id], Q = QUALITY[d.q];
  ctx.save(); rr(ctx, x, y, sz, sz, 8); const g = ctx.createLinearGradient(0, y, 0, y + sz); g.addColorStop(0, Q.light); g.addColorStop(1, Q.col); fs(ctx, g, Q.dark, 1.5); ctx.clip();
  if (gray) ctx.globalAlpha = 0.4; drawArt(ctx, d.art, x + sz / 2, y + sz - 3, sz * 0.85); ctx.restore();
}
function rewardRow(ctx, x, y, r, maxN = 6, approx) {
  const list = Object.entries(r || {}).filter(([k, v]) => v > 0 && RES_ART[k]).slice(0, maxN);
  list.forEach(([k, v], i) => { const ix = x + i * 52; drawArt(ctx, RES_ART[k], ix + 14, y + 12, 26); text(ctx, `${approx ? '约' : ''}${fmtNum(v < 1 ? Math.round(v * 10) / 10 : Math.round(v))}`, ix + 14, y + 32, { size: 11, color: C.ink, stroke: null }); });
}

// ——— 远征 ———
function drawExped(ctx, view, ui) {
  const s = S(), t = now(), x = 8, y = view.safe.top + 70, w = view.w - 16, h = ui.backRect(view).y - 10 - y; // 14-02：面板底在返回键上面（返回键在底栏上面）
  const inner = ui.panel(ctx, { x, y, w, h, title: '远征', onClose: closeSub });
  const slots = EX.expedView(s, t);
  let cy = inner.y;
  // 在外的队
  for (const sl of slots.filter((q) => q.busy)) {
    card(ctx, { x: inner.x, y: cy, w: inner.w, h: 96, color: sl.done ? '#e6f6dc' : C.card });
    sl.heroes.forEach((id, i) => heroFace(ctx, id, inner.x + 8 + i * 40, cy + 8, 36));
    text(ctx, `${sl.hours} 小时`, inner.x + inner.w - 12, cy + 18, { size: 13, align: 'right', color: C.inkSoft, stroke: null });
    if (sl.done) {
      text(ctx, '回来了', inner.x + 8, cy + 66, { size: 16, align: 'left', color: '#2f9a22', stroke: null });
      ui.button(ctx, { id: 'exClaim' + sl.i, x: inner.x + inner.w - 110, y: cy + 46, w: 102, h: 42, text: '领取', color: 'green', size: 18, onTap: () => {
        const r = EX.claimExped(s, sl.i, now()); if (!r.ok) return;
        sfx('expedition_back'); setTimeout(() => sfx('popout'), 350); rewardItems(r.reward).forEach((it, j) => flyText(`+${fmtNum(it.n)}`, view.w / 2, view.h * 0.5 - j * 26, { icon: it.art, delay: j * 100, size: 20 }));
        Object.entries(r.reward).filter(([k]) => ['washStone', 'equip', 'iron', 'meat', 'egg'].includes(k)).forEach(([k, n], j) => flyText(`+${n}`, view.w / 2 + 60, view.h * 0.5 - j * 26, { icon: RES_ART[k], delay: 300 + j * 100, size: 20 }));
        game.changed('exped');
      } });
    } else {
      bar(ctx, { x: inner.x + 8, y: cy + 60, w: inner.w - 130, h: 14, v: 1 - sl.left / (sl.hours * 3600e3), color: '#4a8ae0' });
      text(ctx, fmtTime(sl.left), inner.x + 8 + (inner.w - 130) / 2, cy + 82, { size: 12, color: C.ink, stroke: null });
      ui.button(ctx, { id: 'exRecall' + sl.i, x: inner.x + inner.w - 100, y: cy + 50, w: 92, h: 38, text: '召回', color: 'gray', size: 15, onTap: () => { confirmO = { title: '召回', text: '提前回来不带东西\n扣的饱食也不退', ok: '召回', okColor: 'red', onOk: () => { EX.recallExped(s, sl.i); game.changed('exped'); toast('召回了', { icon: 'icon.expedition' }); } }; requestDraw(); } }); // 验收 8-02：先确认
    }
    cy += 104;
  }
  const free = slots.filter((q) => !q.busy);
  if (!free.length) return;
  slotSel = free[0].i;
  // 派一队：选人
  text(ctx, `派一队（最多 ${cfg.midgame?.expedition?.maxHeroes || 5} 个）`, inner.x + 4, cy + 10, { size: 15, align: 'left', color: C.ink, stroke: null });
  const pool = EX.expedPool(s).sort((a, b) => HG.heroLvInfo(s, b).lv - HG.heroLvInfo(s, a).lv), sz = 54, gap = 8, cols = Math.floor((inner.w + gap) / (sz + gap));
  const foodNeed = cfg.midgame.expedition.food[cfg.midgame.expedition.hours.indexOf(hours)] || 0;
  pool.slice(0, cols * 3).forEach((id, i) => {
    const hx = inner.x + (i % cols) * (sz + gap), hy = cy + 24 + Math.floor(i / cols) * (sz + 20), on = pick.includes(id), hungry = s.heroes[id].food < foodNeed;
    heroFace(ctx, id, hx, hy, sz, hungry);
    text(ctx, `${s.heroes[id].lv}级`, hx + 4, hy + sz - 8, { size: 10, align: 'left', lw: 2.5 });
    if (on) drawArt(ctx, 'icon.check', hx + sz - 10, hy + 10, 20);
    text(ctx, hungry ? '饿' : `饱食 ${Math.round(s.heroes[id].food)}`, hx + sz / 2, hy + sz + 9, { size: 10, color: hungry ? C.red : C.inkSoft, stroke: null });
    ui.hit('exh_' + id, { x: hx, y: hy, w: sz, h: sz }, () => { if (on) pick = pick.filter((q) => q !== id); else if (pick.length >= 5) toast(ERR.many, { color: 'red' }); else if (hungry) toast(ERR.hungry, { color: 'red', icon: 'icon.food' }); else pick.push(id); requestDraw(); });
  });
  cy += 24 + Math.min(3, Math.ceil(pool.length / cols)) * (sz + 20) + 4;
  // 时长
  ui.tabs(ctx, { id: 'exHours', x: inner.x, y: cy, w: inner.w, h: 38, sel: [1, 4, 8].indexOf(hours), items: [1, 4, 8].map((hh, i) => ({ text: `${hh} 小时 · 饱食 −${cfg.midgame?.expedition?.food?.[i] ?? '?'}` })), onTap: (i) => { hours = [1, 4, 8][i]; requestDraw(); } });
  cy += 46;
  const pw = EX.teamPowerOf(s, pick);
  pill(ctx, { x: inner.x, y: cy, h: 26, icon: 'icon.role.warrior', text: `战力 ${fmtNum(pw)}` });
  if (pick.length) rewardRow(ctx, inner.x, cy + 30, EX.expedPreview(pw, hours), 6, true);
  const c = EX.canSend(s, slotSel, pick, hours);
  ui.button(ctx, { id: 'exGo', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 52, w: 160, h: 50, text: '出发', icon: 'icon.expedition', color: c.can ? 'blue' : 'gray', size: 20, onTap: () => {
    const r = EX.sendExped(s, slotSel, pick, hours, now()); if (!r.ok) { toast(ERR[r.reason] || '派不了', { color: 'red' }); return; }
    sfx('expedition_go'); toast(`出发了，${hours} 小时回来`, { icon: 'icon.expedition' }); pick = []; game.changed('exped');
  } });
}

// ——— 试炼 3 副本（13-09，12-10）：英雄经验 / 强化石 / 守护兽经验，共用每天 3 次；档 = 关卡号 ÷ 10 ———
let trDun = 'exp', trTier = null;
function drawTrial(ctx, view, ui, ta) {
  const s = S(), t = now(), v0 = TR.trialView(s, t), x = 8, y = view.safe.top + 70, w = view.w - 16, h = ui.backRect(view).y - 10 - y; // 14-02：面板底在返回键上面（返回键在底栏上面）
  if (!v0.list.find((d) => d.id === trDun && d.open)) trDun = 'exp';
  const tier = Math.min(trTier || v0.list[0].maxTier, v0.list[0].maxTier), v = TR.trialView(s, t, tier), d = v.list.find((q) => q.id === trDun);
  const inner = ui.panel(ctx, { x, y, w, h, title: '试炼', onClose: closeSub });
  // 3 个副本卡片
  const cw = (inner.w - 16) / 3, ch = 118;
  v.list.forEach((q, i) => {
    const cx = inner.x + i * (cw + 8), sel = q.id === trDun;
    card(ctx, { x: cx, y: inner.y, w: cw, h: ch, color: !q.open ? '#e6e2ee' : sel ? '#fff4c8' : undefined });
    if (sel) { ctx.save(); rr(ctx, cx - 2, inner.y - 2, cw + 4, ch + 4, 12); fs(ctx, null, '#f5a316', 3); ctx.restore(); }
    ctx.save(); if (!q.open) ctx.globalAlpha = 0.4; drawArt(ctx, q.art, cx + cw / 2, inner.y + 42, 52); ctx.restore();
    text(ctx, `${q.name}试炼`, cx + cw / 2, inner.y + 82, { size: 13, color: q.open ? C.ink : C.inkSoft, stroke: null, maxW: cw - 6 });
    text(ctx, q.open ? (q.done ? `打过第 ${q.done} 档` : '还没打过') : '还没开', cx + cw / 2, inner.y + 102, { size: 11, color: C.inkSoft, stroke: null, maxW: cw - 6 });
    ui.hit('dun_' + q.id, { x: cx, y: inner.y, w: cw, h: ch }, () => { if (!q.open) { toast('还没开', { color: 'red', icon: 'lock' }); return; } trDun = q.id; requestDraw(); });
  });
  // 档位：‹ 第 N 档 ›（最高 = 关卡号 ÷ 10）
  const ty = inner.y + ch + 16;
  ui.button(ctx, { id: 'tierDn', x: inner.x, y: ty, w: 48, h: 44, text: '‹', color: tier > 1 ? 'yellow' : 'gray', size: 26, onTap: () => { trTier = Math.max(1, tier - 1); requestDraw(); } });
  ui.button(ctx, { id: 'tierUp', x: inner.x + inner.w - 48, y: ty, w: 48, h: 44, text: '›', color: tier < d.maxTier ? 'yellow' : 'gray', size: 26, onTap: () => { trTier = Math.min(d.maxTier, tier + 1); requestDraw(); } });
  text(ctx, `第 ${tier} 档`, inner.x + inner.w / 2, ty + 14, { size: 22, color: C.ink, stroke: null });
  text(ctx, `最高第 ${d.maxTier} 档（打到第 ${d.maxTier * 10} 关）`, inner.x + inner.w / 2, ty + 36, { size: 11, color: C.inkSoft, stroke: null });
  // 推荐战力 / 我的战力 / 奖励
  const iy = ty + 62, my = W.teamPower(s);
  text(ctx, '推荐战力', inner.x + 8, iy, { size: 13, align: 'left', color: C.inkSoft, stroke: null }); text(ctx, fmtNum(d.power), inner.x + 78, iy, { size: 15, align: 'left', color: C.ink, stroke: null });
  text(ctx, '我的战力', inner.x + inner.w / 2 + 8, iy, { size: 13, align: 'left', color: C.inkSoft, stroke: null }); text(ctx, fmtNum(my), inner.x + inner.w / 2 + 78, iy, { size: 15, align: 'left', color: my >= d.power ? '#2f9a22' : C.red, stroke: null });
  Object.entries(d.reward || {}).filter(([, n]) => n > 0).slice(0, 4).forEach(([k, n], i) => ui.slot(ctx, { id: 'trw' + i, x: inner.x + 8 + i * 74, y: iy + 40, size: 62, art: k === 'gold' ? 'icon.coin' : `item.${k}`, n: fmtNum(n) }));
  // 今天次数 + 这次花多少
  const ly = iy + 124;
  text(ctx, `今天还能打 ${v.left}/${v.max}（3 个副本一起算）`, inner.x + 8, ly, { size: 14, align: 'left', color: v.left > 0 ? C.ink : C.red, stroke: null });
  if (v.left > 0) { if (v.cost) { drawArt(ctx, 'icon.diamond', inner.x + inner.w - 70, ly, 20); text(ctx, `这次 ${v.cost}`, inner.x + inner.w - 58, ly, { size: 13, align: 'left', color: (s.res.diamond || 0) >= v.cost ? C.ink : C.red, stroke: null }); } else text(ctx, '这次免费', inner.x + inner.w - 8, ly, { size: 13, align: 'right', color: '#2f9a22', stroke: null }); }
  const by = inner.y + inner.h - 56, err = (r) => toast(ERR[r.reason] || ({ diamond: '钻石不够', tier: '这档还不能打', none: '这档还没打过' })[r.reason] || '不行', { color: 'red' });
  ui.button(ctx, { id: 'trSweep', x: inner.x, y: by, w: inner.w / 2 - 6, h: 52, text: '扫荡', sub: d.canSweep ? `第 ${tier} 档 ×1.0` : '这档要先打过', color: d.canSweep && v.left > 0 ? 'yellow' : 'gray', size: 18, onTap: () => {
    const r = TR.trialSweep(s, now(), { dun: trDun, tier }); if (!r.ok) { err(r); return; }
    sfx('claim'); rewardItems(r.reward).forEach((it, j) => flyText(`+${fmtNum(it.n)}`, view.w / 2, view.h * 0.5 - j * 26, { icon: it.art, delay: j * 100, size: 20 })); game.changed('trial');
  } });
  ui.button(ctx, { id: 'trGo', x: inner.x + inner.w / 2 + 6, y: by, w: inner.w / 2 - 6, h: 52, text: '打一场', sub: '30 秒', color: v.left > 0 ? 'red' : 'gray', size: 20, onTap: () => {
    if (v.left <= 0) { toast(ERR.count, { color: 'red' }); return; }
    if ((s.res.diamond || 0) < v.cost) { toast('钻石不够', { color: 'red', icon: 'icon.diamond' }); return; }
    if (!s.team.length) { toast(ERR.team, { color: 'red', icon: 'icon.formation' }); return; }
    if (hasScene('battle')) { goScene('battle', { trial: { dun: trDun, tier } }); return; }
    const r = TR.trialFight(s, now(), now(), { dun: trDun, tier }); if (!r.ok) err(r); else game.changed('trial');
  } });
}

// ——— 闯关达标（13-09，12-08 第三节）：每 10 关一档 ———
function drawMs(ctx, view, ui) {
  const s = S(), x = 8, y = view.safe.top + 70, w = view.w - 16, h = ui.backRect(view).y - 10 - y; // 14-02：面板底在返回键上面（返回键在底栏上面）
  const inner = ui.panel(ctx, { x, y, w, h, title: '闯关达标', onClose: closeSub });
  const best = s.wild.best || 0, from = Math.max(10, Math.floor(Math.max(0, best - 20) / 10) * 10 || 10);
  const firstClaim = W.stageMsList(s, 10, 300).find((q) => q.state === 'claim');
  const list = W.stageMsList(s, firstClaim ? firstClaim.n : from, 12), rh = 66, rows = Math.floor((inner.h - 30) / (rh + 6));
  text(ctx, `打到第 ${best} 关`, inner.x + 4, inner.y + 10, { size: 15, align: 'left', color: C.ink, stroke: null });
  list.slice(0, rows).forEach((q, i) => {
    const ry = inner.y + 28 + i * (rh + 6);
    card(ctx, { x: inner.x, y: ry, w: inner.w, h: rh, color: q.state === 'done' ? '#e6e2ee' : q.state === 'claim' ? '#fff4c8' : undefined });
    text(ctx, `第 ${q.n} 关`, inner.x + 12, ry + rh / 2, { size: 16, align: 'left', color: q.state === 'locked' ? C.inkSoft : C.ink, stroke: null });
    const items = Object.entries(q.reward || {}).filter(([, n]) => n);
    items.slice(0, 4).forEach(([k, n], j) => { const ix = inner.x + 92 + j * 50, art = k === 'pickS' ? 'icon.hero' : k === 'gold' ? 'icon.coin' : `item.${k}`; drawArt(ctx, art, ix + 18, ry + 24, 30); text(ctx, k === 'pickS' ? '传说+自选' : fmtNum(n), ix + 18, ry + 52, { size: 10, color: C.ink, stroke: null, maxW: 48 }); });
    if (q.state === 'claim') ui.button(ctx, { id: 'ms' + q.n, x: inner.x + inner.w - 84, y: ry + 12, w: 76, h: 42, text: '领取', color: 'green', size: 16, onTap: () => {
      const r = W.claimStageMs(S(), q.n); if (!r || r.ok === false) return;
      sfx('claim'); rewardItems(q.reward).forEach((it, j) => flyText(`+${fmtNum(it.n)}`, view.w / 2, view.h * 0.5 - j * 26, { icon: it.art, delay: j * 100, size: 20 })); game.changed('stageMs');
    } });
    else text(ctx, q.state === 'done' ? '领过了' : `还差 ${q.n - best} 关`, inner.x + inner.w - 12, ry + rh / 2, { size: 13, align: 'right', color: C.inkSoft, stroke: null });
  });
}

// ——— 竞技场（13-09，12-10 第二节）———
let arTab = 0, arPick = null, arLastRefresh = 0;
function drawArena(ctx, view, ui, ta) {
  const s = S(), t = now(), x = 8, y = view.safe.top + 70, w = view.w - 16, h = ui.backRect(view).y - 10 - y; // 14-02：面板底在返回键上面（返回键在底栏上面）
  const inner = ui.panel(ctx, { x, y, w, h, title: '竞技场', onClose: closeSub });
  const x0 = s.arena || {}, tv = AR.ticketView(s, t);
  // 顶上：积分 + 竞技券（倒计时、买）+ 竞技币
  pill(ctx, { x: inner.x, y: inner.y, h: 28, icon: 'icon.arena', text: `积分 ${fmtNum(x0.score ?? 1000)}` });
  pill(ctx, { x: inner.x + 128, y: inner.y, h: 28, icon: 'item.arenaTicket', text: `${tv.tk}/${tv.max}` });
  if (tv.next != null) text(ctx, fmtTime(tv.next), inner.x + 170, inner.y + 38, { size: 10, color: C.inkSoft, stroke: null });
  ui.button(ctx, { id: 'arBuyTk', x: inner.x + 214, y: inner.y - 2, w: 34, h: 32, text: '+', color: tv.buyLeft > 0 ? 'green' : 'gray', size: 20, onTap: () => { const r = AR.buyTicket(S(), now()); if (!r.ok) { toast(r.reason === 'diamond' ? '钻石不够' : '今天买满了', { color: 'red', icon: 'icon.diamond' }); return; } sfx('cash'); toast(`竞技券 +1（${tv.buyCost} 钻石）`, { icon: 'item.arenaTicket' }); game.changed('arena'); } });
  pill(ctx, { x: inner.x + inner.w - 96, y: inner.y, h: 28, icon: 'item.arenaCoin', text: fmtNum(s.res.arenaCoin || 0) });
  ui.tabs(ctx, { id: 'arTab', x: inner.x, y: inner.y + 46, w: inner.w, h: 36, sel: arTab, items: [{ text: '挑战' }, { text: '排行' }, { text: '记录' }, { text: '商店' }], onTap: (i) => { arTab = i; arPick = null; requestDraw(); } });
  const a = { x: inner.x, y: inner.y + 90, w: inner.w, h: inner.h - 90 };
  if (x0.reward) { ui.button(ctx, { id: 'arRank', x: a.x, y: a.y, w: a.w, h: 44, text: `领昨天的排名奖（第 ${x0.reward.rank || '?'} 名）`, color: 'green', size: 15, onTap: () => { const r = AR.claimArenaReward(S()); if (r.ok) { sfx('claim'); game.changed('arena'); } } }); a.y += 52; a.h -= 52; }
  if (arTab === 0) {
    let opp = AR.oppView(s, t); if (!opp.length) { AR.refreshOpp(s, t, arenaReal(s.uk || s.name)); opp = AR.oppView(s, t); }
    const faces = Object.fromEntries(AR.aiPool(s, t).map((o) => [o.uid, o.face || 0]));
    const rh = 80;
    opp.slice(0, 3).forEach((o, i) => {
      const ry = a.y + i * (rh + 8); card(ctx, { x: a.x, y: ry, w: a.w, h: rh });
      ctx.save(); rr(ctx, a.x + 8, ry + 10, 60, 60, 10); fs(ctx, o.ai ? '#8a84a8' : '#4a8ae0', '#fff', 2); ctx.clip(); drawArt(ctx, o.ai ? `face.ai.${(faces[o.uid] || 0) % 8}` : faceOf(o.uid || o.name), a.x + 38, ry + 40, 56); ctx.restore(); // 13-09 顺手：AI 头像 0～7，真人用他自己的
      text(ctx, o.name || '', a.x + 80, ry + 20, { size: 16, align: 'left', color: C.ink, stroke: null, maxW: a.w - 200 });
      text(ctx, `积分 ${fmtNum(o.score || 0)}`, a.x + 80, ry + 44, { size: 13, align: 'left', color: C.inkSoft, stroke: null });
      text(ctx, `战力 ${fmtNum(o.power || 0)}`, a.x + 80, ry + 64, { size: 13, align: 'left', color: (o.power || 0) > W.teamPower(s) ? C.red : '#2f9a22', stroke: null });
      ui.button(ctx, { id: 'arGo' + i, x: a.x + a.w - 104, y: ry + 18, w: 96, h: 44, text: '挑战', sub: '1 竞技券', color: tv.tk > 0 ? 'red' : 'gray', size: 17, onTap: () => {
        if (tv.tk <= 0) { toast('竞技券不够', { color: 'red', icon: 'item.arenaTicket' }); return; }
        if (!s.team.length) { toast(ERR.team, { color: 'red', icon: 'icon.formation' }); return; }
        if (hasScene('battle')) { goScene('battle', { arena: i }); return; }
        const r = AR.arenaFight(s, i, now()); if (r.ok) game.changed('arena');
      } });
    });
    const by = a.y + 3 * (rh + 8) + 4, cd = Math.max(0, 5000 - (Date.now() - arLastRefresh));
    ui.button(ctx, { id: 'arRefresh', x: a.x, y: by, w: a.w / 2 - 6, h: 46, text: cd ? `刷新 ${Math.ceil(cd / 1000)}` : '换一批', color: cd ? 'gray' : 'blue', size: 16, onTap: () => { if (Date.now() - arLastRefresh < 5000) return; arLastRefresh = Date.now(); AR.refreshOpp(S(), now(), arenaReal(S().uk || S().name)); sfx('pop', 4); game.changed('arena'); } });
    const isDef = JSON.stringify(AR.defTeam(s).map((m) => m.hero).sort()) === JSON.stringify(s.team.map((m) => m.hero).sort());
    ui.button(ctx, { id: 'arDef', x: a.x + a.w / 2 + 6, y: by, w: a.w / 2 - 6, h: 46, text: isDef && x0.def ? '防守中' : '设为防守', icon: 'icon.formation', color: isDef && x0.def ? 'gray' : 'yellow', size: 15, onTap: () => { const r = AR.setArenaDef(S()); if (r.ok) { sfx('pop', 7); toast('别人挑战你时打这一队', { icon: 'icon.formation' }); game.changed('arenaDef'); } else toast('先布阵', { color: 'red' }); } });
  } else if (arTab === 1) {
    // 名次奖励一排（21 点发）：第 1 / 2～3 / 4～10 / 11～50 / 其余
    const tiers = cfg.midgame?.arena?.rank || [], tw = a.w / Math.max(1, tiers.length);
    tiers.forEach(([upto, rw], i) => { const tx = a.x + i * tw, prev = i ? tiers[i - 1][0] + 1 : 1; text(ctx, upto >= 9999 ? `${prev}+` : prev === upto ? `第 ${upto}` : `${prev}～${upto}`, tx + tw / 2, a.y + 8, { size: 11, color: C.ink, stroke: null });
      Object.entries(rw).slice(0, 2).forEach(([k, n], j) => { drawArt(ctx, k === 'diamond' ? 'icon.diamond' : `item.${k}`, tx + tw / 2 - 14 + j * 28, a.y + 30, 22); text(ctx, fmtNum(n), tx + tw / 2 - 14 + j * 28, a.y + 48, { size: 9, color: C.ink, stroke: null }); }); });
    a.y += 62; a.h -= 62;
    const rk = AR.arenaRanks(s, t, arenaReal(s.uk || s.name), 50), rh = 30, rows = Math.floor((a.h - 40) / rh);
    rk.top.slice(0, rows).forEach((r, i) => { const ry = a.y + i * rh; if (r.me) { ctx.save(); rr(ctx, a.x, ry, a.w, rh - 2, 6); fs(ctx, '#fff4c8'); ctx.restore(); }
      text(ctx, `${r.rank}`, a.x + 20, ry + rh / 2, { size: 14, color: r.rank <= 3 ? '#c05a08' : C.ink, stroke: null }); text(ctx, r.name || '', a.x + 48, ry + rh / 2, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: a.w - 140 }); text(ctx, fmtNum(r.score), a.x + a.w - 10, ry + rh / 2, { size: 14, align: 'right', color: C.ink, stroke: null }); });
    if (rk.me && rk.me.rank > rows) { const ry = a.y + a.h - 34; ctx.save(); rr(ctx, a.x, ry, a.w, 30, 6); fs(ctx, '#fff4c8'); ctx.restore(); text(ctx, `我 第 ${rk.me.rank} 名`, a.x + 10, ry + 15, { size: 14, align: 'left', color: C.ink, stroke: null }); text(ctx, fmtNum(rk.me.score), a.x + a.w - 10, ry + 15, { size: 14, align: 'right', color: C.ink, stroke: null }); }
  } else if (arTab === 2) {
    const log = x0.log || [], rh = 44;
    if (!log.length) text(ctx, '还没打过', a.x + a.w / 2, a.y + 40, { size: 15, color: C.inkSoft, stroke: null });
    log.slice(0, Math.floor(a.h / rh)).forEach((l, i) => { const ry = a.y + i * rh; card(ctx, { x: a.x, y: ry, w: a.w, h: rh - 6, color: l.win ? '#e6f6dc' : '#fbe4e0' });
      text(ctx, l.win ? '赢' : '输', a.x + 20, ry + 19, { size: 16, color: l.win ? '#2f9a22' : C.red, stroke: null }); text(ctx, l.name || '', a.x + 44, ry + 19, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: a.w - 160 });
      text(ctx, `${l.delta >= 0 ? '+' : ''}${l.delta}`, a.x + a.w - 12, ry + 19, { size: 14, align: 'right', color: l.delta >= 0 ? '#2f9a22' : C.red, stroke: null }); });
  } else {
    const list = AR.arenaShop(s, t), rh = 62;
    list.slice(0, Math.floor(a.h / (rh + 6))).forEach((it, i) => { const ry = a.y + i * (rh + 6); card(ctx, { x: a.x, y: ry, w: a.w, h: rh, color: it.left > 0 ? undefined : '#e6e2ee' });
      drawArt(ctx, it.art || 'item.ticket', a.x + 32, ry + rh / 2, 40); text(ctx, `${it.name}${it.n > 1 ? ' ×' + it.n : ''}`, a.x + 62, ry + 20, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: a.w - 180 });
      text(ctx, `本周还能买 ${it.left}`, a.x + 62, ry + 44, { size: 11, align: 'left', color: it.left > 0 ? C.inkSoft : C.red, stroke: null });
      ui.button(ctx, { id: 'arBuy' + i, x: a.x + a.w - 108, y: ry + 10, w: 100, h: 42, text: fmtNum(it.price), icon: 'item.arenaCoin', color: it.can ? 'blue' : 'gray', size: 15, onTap: () => {
        if (it.pick) { arPick = it.key; requestDraw(); return; }
        const r = AR.arenaBuy(S(), it.key, now()); if (!r.ok) { toast(r.reason === 'coin' ? '竞技币不够' : '本周买完了', { color: 'red', icon: 'item.arenaCoin' }); return; } sfx('cash'); toast(`买到了 ${it.name}`, { icon: it.art }); game.changed('arenaBuy');
      } }); });
    if (arPick) { // 传说碎片自选：选一个传说品质的英雄
      const ids = cfg.heroes.filter((hh) => hh.q === 'A').map((hh) => hh.id), py = a.y + 20, ph = 74 + Math.ceil(ids.length / 5) * 64;
      ui.block({ x: 0, y: 0, w: view.w, h: view.h }, () => { arPick = null; requestDraw(); });
      const pin = ui.panel(ctx, { x: a.x - 4, y: py, w: a.w + 8, h: ph, title: '选一个传说英雄', onClose: () => { arPick = null; requestDraw(); } });
      ids.forEach((id, i) => { const hx = pin.x + (i % 5) * 62, hy = pin.y + Math.floor(i / 5) * 64; heroFace(ctx, id, hx, hy, 54); ui.hit('arp_' + id, { x: hx, y: hy, w: 54, h: 54 }, () => { const r = AR.arenaBuy(S(), arPick, now(), id); arPick = null; if (!r.ok) { toast(r.reason === 'coin' ? '竞技币不够' : '买不了', { color: 'red' }); return; } sfx('cash'); toast(`${cfg.hero[id].name} 碎片 +10`, { icon: 'item.soul' }); game.changed('arenaBuy'); }); });
    }
  }
}

/** wild.js 画完关卡页后调：右边两个按钮 + 打开的面板 */
export function drawWildMore(ctx, view, ui, ta) {
  const s = S(), t = now(), top = view.safe.top + 6;
  let ry = top + 116; // 13-09：让开「布阵」按钮
  const side = (id, art, label, dot, k) => { ui.button(ctx, { id, x: view.w - 64, y: ry, w: 54, h: 54, icon: art, color: 'blue', onTap: () => openSub(k) }); text(ctx, label, view.w - 37, ry + 66, { size: 13, lw: 3 }); if (dot) { ctx.save(); ctx.beginPath(); ctx.arc(view.w - 14, ry + 2, 8, 0, Math.PI * 2); fs(ctx, '#e8413b', '#fff', 2); ctx.restore(); text(ctx, '!', view.w - 14, ry + 2.5, { size: 11, lw: 0, stroke: null }); } ry += 84; };
  if (EX.expedOpen(s)) side('toExped', 'icon.expedition', '远征', EX.expedReady(s, t) || EX.expedView(s, t).some((q) => !q.busy), 'exped');
  if (TR.trialView(s, t).open) side('toTrial', 'icon.trial', '试炼', TR.trialView(s, t).left > 0, 'trial');
  if (AR.arenaOpen(s)) side('toArena', 'icon.arena', '竞技场', AR.ticketView(s, t).tk > 0 || !!s.arena?.reward, 'arena');
  if (!sub) return;
  dim(ctx, view, 0.45); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, null);
  if (sub === 'exped') drawExped(ctx, view, ui); else if (sub === 'ms') drawMs(ctx, view, ui); else if (sub === 'arena') drawArena(ctx, view, ui, ta); else drawTrial(ctx, view, ui, ta);
  ui.back(ctx, view, closeSub);
  if (confirmO) ui.confirm(ctx, view, { ...confirmO, onOk: () => { const f = confirmO.onOk; confirmO = null; f(); requestDraw(); }, onCancel: () => { confirmO = null; requestDraw(); } });
}
