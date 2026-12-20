// 联盟页（开发2，10-02，设计09 第三、七节）：顶上联盟旗 + 名字 + 联盟等级经验条 + 人数战力 + 我的联盟币；页签「成员 / 频道 / 科技 / 商店」；底下「捐献」「互助」两个按钮（弹窗）。
// 联盟逻辑全走开发1 core/alliance.js（9-03）：allianceInfo / contribOf / donateOptions / donate / helpTargets / askHelp / helpList / helpAll / allyShop / allyBuy；动作 postAction 再 refreshWorld。
// 成员：开发1 world.js 的 members(w, 联盟, 开服第几天, 真人名单, ref)（真人在前、AI 按战力），点 AI 去他农场串门（aiFarm）。
// 频道：worldsim.channel(worldNow.st)（AI 预设句、系统消息、真人发言）；底下一排预设句 + 自己写（≤ 20 字），发 postAction({ type: 'chat' }) 再 refreshWorld()。
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { cfg } from '../core/config.js';
import * as WD from '../core/world.js';
import * as WS from '../core/worldsim.js';
import * as AL from '../core/alliance.js';
import { bus } from '../core/events.js';
import { worldNow, postAction, refreshWorld } from '../save/world.js';
import { createUI, text, card, C, fmtNum, toast, redDot, bar, pill, dim, flyText, fmtTime } from '../ui/kit.js';
import { drawArt, REALM } from '../art/index.js';
import { faceOf } from '../ui/face.js';
import { askText } from '../ui/input.js';
import { sfx } from '../ui/sound.js';
import { LV } from '../ui/lively.js'; // 16-01 世界频道
import { openCard } from '../ui/lively_ui.js';

const ui = createUI();
const S = () => game.state;
let tab = 0, scroll = 0, drag = null, picker = false, pop = null, soulPick = null, view = null; // pop: 'donate' | 'help'
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());
const world = () => worldNow.world || S().world;
const myAlliance = () => S().world?.alliance || cfg.world?.realAlliance || 'wheat';

/** 成员表（可以测试里换） */
export function memberRows(s, t) {
  const w = world(); if (!w || !WD.members) return [];
  const st = worldNow.st;
  return WD.members(w, myAlliance(), WD.worldDay(w, t), worldNow.real || [], st ? st.ref : 0);
}
export const chatRows = () => (worldNow.st && WS.channel ? WS.channel(worldNow.st, myAlliance()) : []);

const TABS = ['成员', '频道', '科技', '商店', '世界']; // 16-01：世界（内部第 4 个），显示排在频道后面
const ORDER = [0, 1, 4, 2, 3];
const isChat = (k) => k === 1 || k === 4;
export const worldRows = () => LV.worldChat(S(), now());
const meUk = () => S().uk || S().name;
const send = (act) => postAction(S(), act, now()).then(() => refreshWorld()).then(requestDraw);
function hmm(t) { const d = new Date(t + 8 * 3600e3); return `${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`; } // 北京时间

function drawMembers(ctx, v, box, rows, t, info) {
  const lh = 58, my = S(), meUk = my.uk || my.name, st = worldNow.st;
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  const maxScroll = Math.max(0, rows.length * lh - box.h + 8); scroll = Math.max(0, Math.min(maxScroll, scroll));
  rows.forEach((m, i) => {
    const y = box.y + 4 + i * lh - scroll; if (y + lh < box.y || y > box.y + box.h) return;
    const me = !m.ai && (m.uk === meUk || m.name === my.name);
    card(ctx, { x: box.x + 4, y, w: box.w - 8, h: lh - 6, color: me ? '#fff4c8' : m.ai ? C.card : '#eef8e4' });
    drawArt(ctx, m.ai ? `face.ai.${(m.face || 0) % 8}` : faceOf(m.uk || m.name), box.x + 30, y + 26, 38);
    if (!m.ai) { ctx.beginPath(); ctx.arc(box.x + 30, y + 26, 20, 0, Math.PI * 2); ctx.strokeStyle = '#f5b316'; ctx.lineWidth = 2.5; ctx.stroke(); }
    text(ctx, m.name, box.x + 58, y + 17, { size: 15, align: 'left', color: me ? '#c0601a' : C.ink, stroke: null, maxW: 150 });
    text(ctx, `${m.lv} 级`, box.x + 58, y + 38, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
    drawArt(ctx, 'icon.formation', box.x + box.w - 128, y + 26, 18); text(ctx, fmtNum(m.power || 0), box.x + box.w - 116, y + 27, { size: 14, align: 'left', color: C.ink, stroke: null });
    if (info && info.leader && info.leader.uid === m.uid) drawArt(ctx, 'icon.levelstar', box.x + 50, y + 8, 18); // 盟主
    const ct = AL.contribOf(st, m.uid).today; if (ct) { drawArt(ctx, 'icon.allycoin', box.x + 128, y + 38, 14); text(ctx, `今日 ${fmtNum(ct)}`, box.x + 138, y + 38, { size: 11, align: 'left', color: '#7a3ac8', stroke: null }); }
    if (m.ai && hasScene('visit')) ui.button(ctx, { id: 'mv_' + m.uid, x: box.x + box.w - 56, y: y + 10, w: 46, h: 32, icon: 'icon.farm', color: 'green', onTap: () => {
      const fs = WD.aiFarm && WD.aiFarm(S(), world(), m.uid, now(), { ref: worldNow.st ? worldNow.st.ref : 0 }); if (!fs) return;
      goScene('visit', { fs, npc: m.uid, name: m.name, from: 'alliance' });
    } });
  });
  ctx.restore();
  return maxScroll;
}
let faceMap = {};
/** 北京时间的「天」和日期分隔文字 */
const bjDay = (t) => Math.floor((t + 8 * 3600e3) / 86400e3);
function dayLabel(t, nowT) { const d = bjDay(t), n = bjDay(nowT); if (d === n) return '今天'; if (d === n - 1) return '昨天'; const x = new Date(t + 8 * 3600e3); return `${x.getUTCMonth() + 1}月${x.getUTCDate()}日`; }
/** 频道一行行：按时间从旧到新，换天插一条日期（验收 10-02 必须改） */
export function chatLines(rows, nowT) {
  const out = []; let last = null;
  for (const m of rows.slice().sort((a, b) => a.t - b.t).slice(-60)) { const d = bjDay(m.t); if (d !== last) { out.push({ sep: dayLabel(m.t, nowT) }); last = d; } out.push(m); }
  return out;
}
function drawChat(ctx, v, box, rows, t, sayFn) {
  const lh = 50, list = chatLines(rows, t);
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h - 52); ctx.clip();
  const total = list.length * lh, maxScroll = Math.max(0, total - (box.h - 60)); scroll = Math.max(0, Math.min(maxScroll, scroll));
  // 最新的在下面；scroll = 0 是看最底下
  list.forEach((m, i) => {
    const y = box.y + (box.h - 60) - (list.length - i) * lh + scroll + 4; if (y + lh < box.y || y > box.y + box.h) return;
    if (m.sep) { ctx.save(); ctx.strokeStyle = 'rgba(120,110,150,.35)'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(box.x + 20, y + lh / 2); ctx.lineTo(box.x + box.w - 20, y + lh / 2); ctx.stroke(); ctx.restore(); const w = 84; card(ctx, { x: box.x + box.w / 2 - w / 2, y: y + lh / 2 - 11, w, h: 22, color: '#e8e4f0' }); text(ctx, m.sep, box.x + box.w / 2, y + lh / 2, { size: 12, color: '#8a84a0', stroke: null }); return; }
    if (m.sys) { text(ctx, m.text, box.x + box.w / 2, y + lh / 2, { size: 13, color: '#7a5ad0', stroke: null, maxW: box.w - 20 }); return; }
    const me = !m.ai && m.uid === (S().uk || S().name);
    drawArt(ctx, m.ai ? `face.ai.${(m.face ?? faceMap[m.uid] ?? 0) % 8}` : faceOf(m.uid), box.x + 24, y + 22, 32);
    if (sayFn && !me && y > box.y && y + 40 < box.y + box.h - 52) ui.hit('wcFace' + i, { x: box.x + 6, y: y + 4, w: 36, h: 36 }, () => openCard(m.uid)); // 16-01：点头像开名片
    text(ctx, m.name, box.x + 46, y + 10, { size: 11, align: 'left', color: C.inkSoft, stroke: null });
    text(ctx, hmm(m.t), box.x + box.w - 10, y + 10, { size: 10, align: 'right', color: C.inkSoft, stroke: null });
    ctx.save(); ctx.font = 'bold 14px sans-serif'; const tw = Math.min(box.w - 70, ctx.measureText(m.text).width + 18); ctx.restore();
    card(ctx, { x: box.x + 44, y: y + 18, w: tw, h: 26, color: me ? '#d8f5c0' : '#ffffff' });
    text(ctx, m.text, box.x + 53, y + 31, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: tw - 14 });
  });
  ctx.restore();
  // 底下：预设句 / 自己写
  const by = box.y + box.h - 46, can = !!sayFn || !!(world() && postAction);
  const say = async (txt) => { picker = false; if (!txt) return; const r = sayFn ? await sayFn(String(txt).slice(0, cfg.world?.chatMax || 20)) : await postAction(S(), { type: 'chat', text: String(txt).slice(0, cfg.world?.chatMax || 20) }, now()); if (r && r.ok === false) { toast('没发出去', { color: 'red' }); return; } sfx('pop', 5); refreshWorld().then(requestDraw); requestDraw(); };
  if (can) {
    ui.button(ctx, { id: 'chatPick', x: box.x, y: by, w: box.w * 0.5 - 4, h: 42, text: '说一句', color: 'blue', size: 16, onTap: () => { picker = !picker; requestDraw(); } });
    ui.button(ctx, { id: 'chatType', x: box.x + box.w * 0.5 + 4, y: by, w: box.w * 0.5 - 4, h: 42, text: '自己写', color: 'yellow', size: 16, onTap: async () => say(await askText({ title: '说一句', max: cfg.world?.chatMax || 20 })) });
  }
  if (picker) { // 预设句（cfg.world.chat 里挑 8 句真人说得出口的：前 8 句）
    const L = (cfg.world?.chat || []).slice(0, 8), ph = L.length * 36 + 12, py = by - ph - 6;
    ui.block({ x: 0, y: 0, w: v.w, h: by - 4 }, () => { picker = false; requestDraw(); });
    card(ctx, { x: box.x, y: py, w: box.w, h: ph, color: '#f6f2ff' });
    L.forEach((line, i) => { ui.hit('say' + i, { x: box.x, y: py + 6 + i * 36, w: box.w, h: 34 }, () => say(line)); text(ctx, line, box.x + 14, py + 23 + i * 36, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: box.w - 20 }); });
  }
  return maxScroll;
}

function drawTech(ctx, v, box, info) {
  const lh = 56;
  ctx.save(); ctx.beginPath(); ctx.rect(box.x, box.y, box.w, box.h); ctx.clip();
  const maxScroll = Math.max(0, info.tech.length * lh - box.h + 8); scroll = Math.max(0, Math.min(maxScroll, scroll));
  info.tech.forEach((tc, i) => {
    const y = box.y + 4 + i * lh - scroll; if (y + lh < box.y || y > box.y + box.h) return;
    card(ctx, { x: box.x + 4, y, w: box.w - 8, h: lh - 6, color: tc.open ? C.card : '#e6e2ee' });
    ctx.save(); if (!tc.open) ctx.globalAlpha = 0.45; drawArt(ctx, tc.art, box.x + 30, y + 25, 34); ctx.restore();
    text(ctx, tc.name, box.x + 56, y + 16, { size: 15, align: 'left', color: tc.open ? C.ink : C.inkSoft, stroke: null });
    const LBL = { grow: '作物快', orderExp: '订单经验', atk: '攻击', cook: '做菜快', hp: '生命', sell: '卖价', exped: '远征收获', idle: '挂机收获', donateCoins: '捐献联盟币', helpMax: '互助人数' };
    const bonusTxt = tc.key === 'helpMax' ? `互助 +${tc.bonus} 人` : `${LBL[tc.key] || ''} +${Math.round(Math.abs(tc.bonus) * 1000) / 10}%`;
    if (!tc.open) text(ctx, `联盟 ${tc.unlock} 级`, box.x + 56, y + 37, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
    else { text(ctx, `${tc.lv}/${tc.max} 级`, box.x + 56, y + 37, { size: 12, align: 'left', color: C.inkSoft, stroke: null }); if (tc.lv) text(ctx, bonusTxt, box.x + 108, y + 37, { size: 12, align: 'left', color: '#2f9a22', stroke: null }); }
    if (tc.open && tc.cost != null) { const k = Math.min(1, info.fund / tc.cost); bar(ctx, { x: box.x + box.w - 132, y: y + 18, w: 116, h: 12, v: k, color: '#9a6ad8' }); text(ctx, `${fmtNum(Math.min(info.fund, tc.cost))}/${fmtNum(tc.cost)}`, box.x + box.w - 74, y + 39, { size: 11, color: C.inkSoft, stroke: null }); }
    else if (tc.open) text(ctx, '满级', box.x + box.w - 40, y + 25, { size: 14, color: '#2f9a22', stroke: null });
  });
  ctx.restore();
}
function drawShop(ctx, v, box, t) {
  const s = S(), list = AL.allyShop(s, t), per = 2, gap = 10, cw = (box.w - gap * (per - 1)) / per, ch = 150;
  list.forEach((it, i) => {
    const x = box.x + (i % per) * (cw + gap), y = box.y + 6 + Math.floor(i / per) * (ch + gap);
    card(ctx, { x, y, w: cw, h: ch, color: it.left > 0 ? C.card : '#e6e2ee' });
    drawArt(ctx, it.art, x + cw / 2, y + 44, 52); if (it.n > 1) text(ctx, `×${it.n}`, x + cw / 2 + 28, y + 64, { size: 14 });
    text(ctx, it.name, x + cw / 2, y + 86, { size: 14, color: C.ink, stroke: null, maxW: cw - 10 });
    text(ctx, `今天还能买 ${Math.max(0, it.left)}`, x + cw / 2, y + 104, { size: 11, color: C.inkSoft, stroke: null });
    ui.button(ctx, { id: 'buy_' + it.key, x: x + 12, y: y + ch - 40, w: cw - 24, h: 34, icon: 'icon.allycoin', text: String(it.price), color: it.can ? 'yellow' : 'gray', size: 15, onTap: () => {
      if (!it.can) { toast(it.left <= 0 ? '今天买完了' : '联盟币不够', { color: 'red', icon: 'icon.allycoin' }); return; }
      if (it.soul) { soulPick = it.key; requestDraw(); return; }
      const r = AL.allyBuy(S(), it.key, now()); if (r.ok) { sfx('cash'); flyText(`+${it.n}`, x + cw / 2, y + 30, { icon: it.art, size: 20 }); game.changed('allyBuy'); }
    } });
  });
}
function drawSoulPick(ctx, v) {
  const close = () => { soulPick = null; requestDraw(); };
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const heroes = Object.keys(S().heroes || {}), x = 16, w = v.w - 32, h = Math.min(v.h * 0.6, 90 + Math.ceil(heroes.length / 4) * 92), y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '碎片给谁', onClose: close });
  const sz = (inner.w - 24) / 4;
  heroes.slice(0, 16).forEach((id, i) => { const hx = inner.x + (i % 4) * (sz + 8), hy = inner.y + Math.floor(i / 4) * (sz + 22); ui.slot(ctx, { id: 'sp_' + id, x: hx, y: hy, size: sz, art: cfg.hero[id]?.art || `hero.${id}`, onTap: () => { const r = AL.allyBuy(S(), soulPick, now(), id); soulPick = null; if (r.ok) { sfx('cash'); toast(`${cfg.hero[id]?.name || id} 碎片 +5`, { icon: 'icon.soul' }); game.changed('allyBuy'); } } }); text(ctx, cfg.hero[id]?.name || id, hx + sz / 2, hy + sz + 10, { size: 11, color: C.ink, stroke: null, maxW: sz }); });
}
function drawDonate(ctx, v, t) {
  const close = () => { pop = null; requestDraw(); }, s = S(), o = AL.donateOptions(s, t);
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const x = 12, w = v.w - 24, h = Math.min(v.h * 0.62, 120 + Math.ceil(o.list.length / 3) * 112), y = v.h - v.safe.bottom - 84 - h;
  const inner = ui.panel(ctx, { x, y, w, h, title: `捐献 · 今天还能 ${o.left} 次`, onClose: close });
  const per = 3, gap = 8, cw = (inner.w - gap * (per - 1)) / per;
  o.list.slice(0, 9).forEach((it, i) => {
    const cx = inner.x + (i % per) * (cw + gap), cy = inner.y + Math.floor(i / per) * 112;
    card(ctx, { x: cx, y: cy, w: cw, h: 104, color: it.can ? C.card : '#e6e2ee' });
    const art = it.kind === 'gold' ? 'icon.coin' : cfg.recipe[it.item]?.art || `crop.${it.item}`;
    drawArt(ctx, art, cx + cw / 2, cy + 26, 36);
    text(ctx, it.kind === 'gold' ? fmtNum(it.cost) : `×${it.n}`, cx + cw / 2, cy + 52, { size: 14, color: it.kind === 'gold' || it.have >= it.n ? C.ink : C.red, stroke: null });
    ui.button(ctx, { id: 'don_' + (it.item || 'gold'), x: cx + 8, y: cy + 66, w: cw - 16, h: 32, icon: 'icon.allycoin', text: `+${it.coins}`, color: it.can ? 'green' : 'gray', size: 14, onTap: () => {
      if (!it.can) { toast(o.left <= 0 ? '今天捐完了' : '不够', { color: 'red' }); return; }
      const r = AL.donate(S(), it.kind, it.item, now()); if (!r.ok) return;
      sfx('cash'); flyText(`+${r.coins}`, cx + cw / 2, cy + 20, { icon: 'icon.allycoin', size: 20 }); game.changed('donate'); send(r.act);
    } });
  });
}
function drawHelp(ctx, v, t) {
  const close = () => { pop = null; requestDraw(); }, s = S(), mine = AL.helpTargets(s, t), others = AL.helpList(worldNow.st, meUk(), t);
  dim(ctx, v, 0.5); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, close);
  const x = 12, w = v.w - 24, h = Math.min(v.h * 0.66, 170 + (mine.length + Math.min(5, others.length)) * 52), y = v.h - v.safe.bottom - 84 - h;
  const inner = ui.panel(ctx, { x, y, w, h, title: '互助', onClose: close });
  const NAME = { exped: '远征', kitchen: '厨房', ws: '加工坊' }, ART = { exped: 'icon.expedition', kitchen: 'icon.kitchen', ws: 'bld.mill' };
  let ry = inner.y;
  mine.forEach((m, i) => {
    card(ctx, { x: inner.x, y: ry, w: inner.w, h: 46 }); drawArt(ctx, m.kind === 'ws' ? `bld.${m.ref}` : ART[m.kind], inner.x + 24, ry + 23, 32);
    text(ctx, NAME[m.kind], inner.x + 48, ry + 15, { size: 14, align: 'left', color: C.ink, stroke: null }); text(ctx, fmtTime(m.end - t), inner.x + 48, ry + 33, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
    ui.button(ctx, { id: 'ask_' + i, x: inner.x + inner.w - 110, y: ry + 6, w: 104, h: 34, text: '请求帮助', color: 'blue', size: 14, onTap: () => { const r = AL.askHelp(S(), m.kind, m.ref, now()); if (r.ok) { sfx('pop', 6); game.changed('askHelp'); send(r.act); } } });
    ry += 52;
  });
  if (others.length) {
    text(ctx, `${others.length} 人等着帮`, inner.x + 4, ry + 14, { size: 14, align: 'left', color: C.ink, stroke: null }); ry += 28;
    others.slice(0, 5).forEach((h) => { drawArt(ctx, faceOf(h.uid), inner.x + 18, ry + 14, 26); text(ctx, `${h.name || ''} · ${NAME[h.kind] || ''}`, inner.x + 38, ry + 15, { size: 13, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 140 }); text(ctx, `${h.by.length}/${AL.helpCap(worldNow.st, myAlliance())}`, inner.x + inner.w - 10, ry + 15, { size: 12, align: 'right', color: C.inkSoft, stroke: null }); ry += 32; });
    ui.button(ctx, { id: 'helpAll', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 48, w: 160, h: 46, text: '一键帮忙', color: 'green', size: 18, onTap: () => {
      const acts = AL.helpAll(S(), worldNow.st, meUk(), now()); if (!acts.length) return;
      sfx('cash'); flyText(`帮了 ${acts.length} 个`, v.w / 2, inner.y, { color: '#9cf06a', size: 22 }); game.changed('helpGive');
      acts.reduce((p, act) => p.then(() => postAction(S(), act, now())), Promise.resolve()).then(() => refreshWorld()).then(requestDraw);
    } });
  }
}

function draw(ctx, v) {
  ui.begin(); view = v;
  const s = S(), t = now(), a = myAlliance(), R = REALM[a] || { name: a, col: '#888', dark: '#444' };
  const g = ctx.createLinearGradient(0, 0, 0, v.h); g.addColorStop(0, R.col); g.addColorStop(0.18, '#3a2a6a'); g.addColorStop(1, '#2a1f52'); ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
  const top = v.safe.top, rows = memberRows(s, t); faceMap = Object.fromEntries(rows.filter((m) => m.ai).map((m) => [m.uid, m.face || 0]));
  const info = worldNow.st ? AL.allianceInfo(worldNow.st, a, rows) : null;
  drawArt(ctx, `map.flag.${a}`, 22, top + 62, 50, { t: T() });
  text(ctx, R.name, 66, top + 22, { size: 24, align: 'left', lw: 5, stroke: R.dark });
  if (info) { text(ctx, `${info.lv} 级`, 66 + 26 * R.name.length + 10, top + 24, { size: 15, align: 'left', color: '#ffe25a', lw: 3 }); if (info.next) bar(ctx, { x: 66, y: top + 40, w: 150, h: 8, v: info.exp / info.next, color: '#ffe25a' }); }
  const total = rows.reduce((n, m) => n + (m.power || 0), 0);
  text(ctx, `${rows.length}/${cfg.world?.allianceSize || 20} 人 · 战力 ${fmtNum(total)}`, 66, top + 60, { size: 12, align: 'left', color: '#fff', lw: 3 });
  pill(ctx, { x: 228, y: top + 48, h: 26, icon: 'icon.allycoin', text: fmtNum(s.alliance?.coins || 0) }); // 右上留给胶囊
  ui.tabs(ctx, { id: 'alTab', x: 10, y: top + 80, w: v.w - 20, h: 36, items: ORDER.map((k) => ({ text: TABS[k] })), sel: ORDER.indexOf(tab), onTap: (i) => { tab = ORDER[i]; scroll = 0; picker = false; requestDraw(); } });
  const bottomY = v.h - v.safe.bottom - 76 - (isChat(tab) ? 0 : 54);
  const box = { x: 10, y: top + 122, w: v.w - 20, h: bottomY - (top + 122) };
  card(ctx, { x: box.x, y: box.y, w: box.w, h: box.h });
  const inner = { x: box.x + 4, y: box.y + 4, w: box.w - 8, h: box.h - 8 };
  if (tab === 0) drawMembers(ctx, v, inner, rows, t, info);
  else if (tab === 1) drawChat(ctx, v, inner, chatRows(), t);
  else if (tab === 4) { drawChat(ctx, v, inner, worldRows(), t, (txt) => LV.sayWorld(S(), txt, now())); if (hasScene('rank')) ui.button(ctx, { id: 'toRank', x: v.w - 84, y: top + 44, w: 76, h: 32, icon: 'icon.rank', text: '排行', color: 'yellow', size: 14, onTap: () => goScene('rank', { back: 'alliance', backTab: 4 }) }); }
  else if (tab === 2 && info) drawTech(ctx, v, inner, info);
  else if (tab === 3) drawShop(ctx, v, inner, t);
  // 底下：捐献 / 互助（频道页签底下是说话的按钮，不放）
  if (!isChat(tab) && AL.allianceOpen(s)) {
    const by = bottomY + 6, o = AL.donateOptions(s, t), helpN = AL.helpList(worldNow.st, meUk(), t).length, mineN = AL.helpTargets(s, t).length;
    ui.button(ctx, { id: 'donateBtn', x: 10, y: by, w: (v.w - 30) / 2, h: 46, icon: 'icon.allycoin', text: `捐献 ${o.left}`, color: o.left > 0 ? 'yellow' : 'gray', size: 17, onTap: () => { pop = 'donate'; requestDraw(); } });
    if (o.left > 0 && o.list.some((x) => x.can)) redDot(ctx, 10 + (v.w - 30) / 2 - 6, by + 4, 7);
    ui.button(ctx, { id: 'helpBtn', x: 20 + (v.w - 30) / 2, y: by, w: (v.w - 30) / 2, h: 46, icon: 'icon.friends', text: '互助', color: helpN || mineN ? 'blue' : 'gray', size: 17, onTap: () => { if (!helpN && !mineN) { toast('现在没有要帮的', { icon: 'icon.friends' }); return; } pop = 'help'; requestDraw(); } });
    if (helpN || mineN) redDot(ctx, v.w - 16, by + 4, 7);
  }
  ui.back(ctx, v, () => goScene(hasScene('world') ? 'world' : 'farm'));
  if (pop === 'donate') drawDonate(ctx, v, t); else if (pop === 'help') drawHelp(ctx, v, t);
  if (soulPick) drawSoulPick(ctx, v);
  ui.fx(ctx, v);
}

// 别人帮了我（9-03 结算后发的事件）：飞字「N 人帮你加速 −M 分钟」
bus.on && bus.on('allianceHelped', ({ helpers, pulled }) => { const v = view || { w: 390, h: 844 }; flyText(`${helpers} 人帮你 −${Math.max(1, Math.round(pulled / 60e3))} 分钟`, v.w / 2, v.h * 0.3, { icon: 'icon.friends', color: '#9cf06a', size: 22, dur: 1600 }); });

const scene = {
  tickMs: 1000,
  enter(p) { tab = (p && p.tab) || 0; scroll = 0; picker = false; pop = null; soulPick = null; requestDraw(); },
  update() { return !!drag; },
  draw(ctx, v) { draw(ctx, v); },
  pointer(ev) {
    // 列表上下拖（频道是往上拖看更早的）
    if (ev.type === 'down') drag = { y: ev.y, s: scroll, moved: false };
    else if (ev.type === 'move' && drag) { const dy = ev.y - drag.y; if (Math.abs(dy) > 6) drag.moved = true; if (drag.moved) { scroll = drag.s + (isChat(tab) ? dy : -dy); requestDraw(); return; } }
    else if (ev.type === 'up' && drag) { const moved = drag.moved; drag = null; if (moved) { requestDraw(); return; } }
    ui.pointer(ev); requestDraw();
  },
};
export const _alliance = { ui, setTab: (i) => { tab = i; scroll = 0; requestDraw(); }, get tab() { return tab; }, setPop: (p) => { pop = p; requestDraw(); }, get pop() { return pop; }, get scroll() { return scroll; } };
export default { name: 'alliance', scene };
