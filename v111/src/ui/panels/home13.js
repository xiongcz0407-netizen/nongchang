// 13-10 经营画面（开发2，设计12 第六、七节；接口在 12-09 结果文档）：
//   speed  建造加速（沙漏一个个用 / 直接完成，差的花钻石）
//   alchemy 点金（金币胶囊点开）
//   needs  居民每日需求 6 个 + 3 / 6 宝箱
//   gather 鱼塘 / 拾荒车
import { registerPanel } from './registry.js';
import { sfx } from '../sound.js'; // 16-02
import * as Cn from '../../core/construct.js';
import * as AL from '../../core/alchemy.js';
import * as N from '../../core/needs.js';
import * as G from '../../core/gather.js';
import { text, icon, bar, card, fmtNum, fmtTime, C, flyText, toast } from '../kit.js';
import { drawArt } from '../../art/index.js';
import { artOf, nameOf, lowerBox, fullBox } from './common.js';
import { cfg } from '../../core/config.js';
import * as GW from '../../core/growth.js';
import { FACTION } from '../../art/index.js';
import { fs } from '../../art/draw.js';
import { upUI, newUI, upCostLine } from '../buildjob.js';
import { statText } from '../growth13.js';
import { rewardItems } from './daily.js';

const JOB_NAME = { farmhouse: '农舍', kitchen: '厨房', store: '仓库', house: '小木屋', mill: '磨坊', cheese: '奶酪坊', jam: '果酱坊', dessert: '甜品屋', coop: '鸡舍', barn: '牛棚', pigsty: '猪圈', kennel: '狗屋' };
export const jobName = (key) => JOB_NAME[String(key).replace(/^(ws|pen):/, '')] || key;
/** 农场上的建筑 key → 建造队列 key */
export function jobKeyOf(bkey) {
  if (bkey === 'kitchen' || bkey === 'store' || bkey === 'farmhouse') return bkey;
  if (/^house\d+$/.test(bkey)) return 'house';
  if (['mill', 'cheese', 'jam', 'dessert'].includes(bkey)) return 'ws:' + bkey;
  if (['coop', 'barn', 'pigsty', 'kennel'].includes(bkey)) return 'pen:' + bkey;
  return null;
}
const flyReward = (view, r, a) => rewardItems(r).forEach((it, j) => flyText(`+${fmtNum(it.n)}`, view.w / 2, view.h * 0.5 - j * 26, { icon: it.art, delay: j * 100, size: 20, ...(it.art === 'coin' && a.topPos ? { to: { x: a.topPos.gold[0], y: a.topPos.gold[1] } } : {}) }));

// ——— 建造加速 ———
registerPanel('speed', {
  dim: true, get tick() { return 1000; },
  draw(ctx, view, ui, a) {
    const s = a.state, t = a.now(), key = a.params.key, v = Cn.speedInfo(s, key, t), j = Cn.jobOf(s, key);
    const box = lowerBox(view, 0.5), inner = ui.panel(ctx, { ...box, title: `${jobName(key)}${j && j.kind === 'up' ? `升到 ${(j.toLv || 1) + 1} 级` : '建造中'}`, onClose: a.close });
    ui.back(ctx, view, a.close);
    if (!v || v.left <= 0) { text(ctx, '好了！', inner.x + inner.w / 2, inner.y + 50, { size: 24, color: '#2f9a22', stroke: null }); return; }
    const jv = Cn.jobView(j, t);
    icon(ctx, 'clock', inner.x + 18, inner.y + 20, 26); text(ctx, fmtTime(v.left), inner.x + 38, inner.y + 21, { size: 22, align: 'left', color: C.ink, stroke: null });
    bar(ctx, { x: inner.x, y: inner.y + 44, w: inner.w, h: 14, v: jv.pct, color: '#4a8ae0' });
    // 沙漏
    const hy = inner.y + 72;
    card(ctx, { x: inner.x, y: hy, w: inner.w, h: 76 });
    drawArt(ctx, 'item.hourglass', inner.x + 36, hy + 38, 48); text(ctx, `沙漏 ${v.haveHg}`, inner.x + 70, hy + 24, { size: 16, align: 'left', color: C.ink, stroke: null });
    text(ctx, `要 ${v.needHg} 个`, inner.x + 70, hy + 50, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
    const use = (n) => () => { const r = Cn.useHourglass(a.state, key, n, a.now()); if (!r.ok) { toast('沙漏不够', { color: 'red', icon: 'item.hourglass' }); return; } sfx('hourglass'); a.changed('buildSpeed'); };
    if (v.useHg > 1) ui.button(ctx, { id: 'hg1', x: inner.x + inner.w - 196, y: hy + 16, w: 88, h: 44, text: '用 1 个', color: v.haveHg ? 'blue' : 'gray', size: 15, onTap: use(1) });
    ui.button(ctx, { id: 'hgAll', x: inner.x + inner.w - 100, y: hy + 16, w: 92, h: 44, text: `用 ${Math.max(1, v.useHg)} 个`, color: v.haveHg ? 'yellow' : 'gray', size: 15, onTap: use(v.useHg || 1) });
    // 直接完成
    ui.button(ctx, { id: 'finishNow', x: inner.x + inner.w / 2 - 110, y: inner.y + inner.h - 58, w: 220, h: 54, text: '直接完成', sub: v.diamond ? `${v.useHg ? `沙漏 ${v.useHg} + ` : ''}${v.diamond} 钻石` : `沙漏 ${v.useHg}`, icon: v.diamond ? 'icon.diamond' : 'item.hourglass', color: v.can ? 'green' : 'gray', size: 18, onTap: () => {
      const r = Cn.finishNow(a.state, key, a.now()); if (!r.ok) { toast('钻石不够', { color: 'red', icon: 'icon.diamond' }); return; } a.changed('buildDone'); a.close();
    } });
  },
});

// ——— 点金 ———
registerPanel('alchemy', {
  dim: true,
  draw(ctx, view, ui, a) {
    const s = a.state, v = AL.alchemyInfo(s, a.now()), box = lowerBox(view, 0.42), inner = ui.panel(ctx, { ...box, title: '点金', onClose: a.close });
    ui.back(ctx, view, a.close);
    drawArt(ctx, 'icon.coin', inner.x + inner.w / 2, inner.y + 60, 84);
    text(ctx, `+${fmtNum(v.gold)}`, inner.x + inner.w / 2, inner.y + 122, { size: 30, color: '#e0a010', stroke: null });
    text(ctx, `今天 ${v.n}/${v.max}`, inner.x + inner.w / 2, inner.y + 156, { size: 14, color: C.inkSoft, stroke: null });
    ui.button(ctx, { id: 'alchemyGo', x: inner.x + inner.w / 2 - 100, y: inner.y + inner.h - 60, w: 200, h: 56, text: '点金', sub: v.left <= 0 ? '今天点完了' : v.cost ? `${v.cost} 钻石` : `免费 ${v.freeLeft}`, icon: v.cost ? 'icon.diamond' : 'coin', color: v.can ? 'yellow' : 'gray', size: 22, onTap: () => {
      const r = AL.alchemy(a.state, a.now()); if (!r.ok) { toast(r.reason === 'diamond' ? '钻石不够' : '今天点完了', { color: 'red', icon: 'icon.diamond' }); return; }
      sfx('coin'); // 16-02：点金用 coin
      for (let i = 0; i < 12; i++) flyText(' ', view.w / 2 + (Math.random() - 0.5) * 120, view.h * 0.5 + (Math.random() - 0.5) * 60, { icon: 'coin', to: a.topPos ? { x: a.topPos.gold[0], y: a.topPos.gold[1] } : undefined, delay: i * 40, dur: 700, size: 22 });
      a.changed('alchemy');
    } });
  },
});

// ——— 居民每日需求 ———
registerPanel('needs', {
  dim: true,
  draw(ctx, view, ui, a, ta) {
    const s = a.state, t = a.now(), v = N.needsView(s, t), box = fullBox(view), inner = ui.panel(ctx, { ...box, title: `今日需求 ${v.done}/${v.total}`, onClose: a.close });
    ui.back(ctx, view, a.close);
    // 宝箱条：3 个 / 6 个
    const by = inner.y, bw = inner.w - 100;
    bar(ctx, { x: inner.x + 4, y: by + 18, w: bw, h: 12, v: v.done / Math.max(1, v.total), color: '#ff9f1c' });
    v.boxes.forEach((b) => { const x = inner.x + 4 + bw * (b.at / Math.max(1, v.total)), ready = b.state === 'ready';
      ui.button(ctx, { id: 'nbox' + b.at, x: x - 22, y: by, w: 44, h: 44, icon: b.at >= v.total ? 'icon.chest.gold' : 'icon.chest', color: ready ? 'yellow' : 'gray', onTap: () => { const r = N.claimNeedBox(a.state, b.at, a.now()); if (!r.ok) { if (b.state === 'later') rewardItems(b.reward).slice(0, 3).forEach((it, j) => flyText(`${fmtNum(it.n)}`, x, by + 60 + j * 22, { icon: it.art, size: 16 })); return; } flyReward(view, r.reward, a); a.changed('needBox'); } });
      if (b.state === 'got') drawArt(ctx, 'icon.check', x + 14, by + 8, 18);
      text(ctx, String(b.at), x, by + 52, { size: 11, color: C.inkSoft, stroke: null }); });
    // 6 个居民
    const rh = Math.min(84, (inner.h - 70) / Math.max(1, v.list.length) - 6);
    v.list.forEach((x, i) => {
      const y = inner.y + 64 + i * (rh + 6);
      card(ctx, { x: inner.x, y, w: inner.w, h: rh, color: x.done ? '#e6e2ee' : x.can ? '#fffbe6' : undefined, line: x.can ? '#ffd23f' : undefined });
      drawArt(ctx, `face.${(x.face || 0) % 6}`, inner.x + 34, y + rh / 2, rh - 16);
      ui.slot(ctx, { id: 'need' + i, x: inner.x + 68, y: y + 8, size: rh - 16, art: artOf(x.id), t: ta });
      text(ctx, nameOf(x.id), inner.x + 68 + rh - 6, y + rh / 2 - 10, { size: 14, align: 'left', color: C.ink, stroke: null, maxW: 90 });
      text(ctx, `${Math.min(x.have, 9999)}/${x.n}`, inner.x + 68 + rh - 6, y + rh / 2 + 12, { size: 14, align: 'left', color: x.have >= x.n || x.done ? C.ink : C.red, stroke: null });
      if (x.done) { drawArt(ctx, 'icon.check', inner.x + inner.w - 40, y + rh / 2, 32); return; }
      const rx = inner.x + inner.w - 112;
      icon(ctx, 'exp', rx + 8, y + 16, 18); text(ctx, fmtNum(x.reward.exp || 0), rx + 20, y + 17, { size: 12, align: 'left', color: C.ink, stroke: null });
      if (x.reward.fhCoin) { drawArt(ctx, 'icon.fhCoin', rx + 66, y + 16, 18); text(ctx, fmtNum(x.reward.fhCoin), rx + 78, y + 17, { size: 12, align: 'left', color: C.ink, stroke: null }); }
      ui.button(ctx, { id: 'needGo' + i, x: rx + 4, y: y + rh - 40, w: 100, h: 34, text: '给', color: x.can ? 'green' : 'gray', size: 16, onTap: () => {
        const r = N.fulfillNeed(a.state, i, a.now()); if (!r.ok) { toast('还不够', { color: 'red', icon: artOf(x.id) }); return; }
        flyText(`+${fmtNum(r.reward.exp || 0)}`, rx + 50, y, { icon: 'exp', color: '#9ff3ff', to: a.topPos ? { x: a.topPos.exp[0], y: a.topPos.exp[1] } : undefined }); a.changed('needDone');
      } });
    });
  },
});

// ——— 鱼塘 / 拾荒车 ———
registerPanel('gather', {
  dim: true, get tick() { return 1000; },
  draw(ctx, view, ui, a) {
    const s = a.state, t = a.now(), pond = a.params.kind === 'pond', box = lowerBox(view, 0.5);
    const inner = ui.panel(ctx, { ...box, title: pond ? '鱼塘' : '拾荒车', onClose: a.close });
    ui.back(ctx, view, a.close);
    if (pond) {
      const v = G.pondView(s, t);
      drawArt(ctx, 'bld.pond', inner.x + 70, inner.y + 110, 120);
      text(ctx, `${v.fish}/${v.cap}`, inner.x + 210, inner.y + 40, { size: 28, color: C.ink, stroke: null });
      drawArt(ctx, 'item.fish', inner.x + 160, inner.y + 40, 36);
      if (v.next != null) { icon(ctx, 'clock', inner.x + 160, inner.y + 84, 22); text(ctx, fmtTime(v.next), inner.x + 178, inner.y + 85, { size: 15, align: 'left', color: C.inkSoft, stroke: null }); }
      else text(ctx, '满了', inner.x + 160, inner.y + 85, { size: 16, align: 'left', color: C.red, stroke: null });
      ui.button(ctx, { id: 'pondGet', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 58, w: 180, h: 52, text: '收鱼', icon: 'item.fish', color: v.fish ? 'green' : 'gray', size: 19, onTap: () => {
        const r = G.collectPond(a.state, a.now()); if (!r.ok) { toast(r.reason === 'store' ? '仓库满了' : '还没有鱼', { color: 'red', icon: 'item.fish' }); return; }
        sfx('splash'); flyText(`+${r.n}`, view.w / 2, view.h * 0.55, { icon: 'item.fish', size: 22 }); a.changed('pond');
      } });
    } else {
      const v = G.cartView(s, t);
      drawArt(ctx, 'bld.cart', inner.x + 70, inner.y + 110, 120);
      for (let i = 0; i < v.max; i++) { drawArt(ctx, 'bld.cart', inner.x + 160 + i * 40, inner.y + 36, 30, { alpha: i < v.n ? 1 : 0.25 }); }
      if (v.nextCharge != null) { icon(ctx, 'clock', inner.x + 160, inner.y + 74, 20); text(ctx, fmtTime(v.nextCharge), inner.x + 176, inner.y + 75, { size: 13, align: 'left', color: C.inkSoft, stroke: null }); }
      if (v.trip) { bar(ctx, { x: inner.x + 150, y: inner.y + 100, w: inner.w - 160, h: 14, v: v.trip.back ? 1 : 1 - v.trip.left / 3600e3, color: v.trip.back ? '#3fbf2e' : '#4a8ae0' }); text(ctx, v.trip.back ? '回来了' : fmtTime(v.trip.left), inner.x + 150 + (inner.w - 160) / 2, inner.y + 124, { size: 13, color: C.ink, stroke: null }); }
      ['item.wood', 'item.iron', 'item.blueprint'].forEach((art, i) => drawArt(ctx, art, inner.x + 166 + i * 44, inner.y + 150, 30));
      const back = v.trip && v.trip.back;
      ui.button(ctx, { id: 'cartGo', x: inner.x + inner.w / 2 - 90, y: inner.y + inner.h - 58, w: 180, h: 52, text: back ? '领东西' : v.trip ? '在外面' : '出发', icon: 'bld.cart', color: back ? 'green' : v.can ? 'blue' : 'gray', size: 19, onTap: () => {
        if (back) { const r = G.collectCart(a.state, a.now()); if (!r.ok) return; Object.entries(r.items).filter(([k, n]) => typeof n === 'number').forEach(([k, n], j) => flyText(`+${n}`, view.w / 2, view.h * 0.55 - j * 26, { icon: `item.${k}`, delay: j * 100, size: 20 })); a.changed('cart'); return; }
        const r = G.sendCart(a.state, a.now()); if (!r.ok) { toast(r.reason === 'none' ? '没次数了' : '在外面', { color: 'red' }); return; } toast('出发了，1 小时回来', { icon: 'bld.cart' }); a.changed('cart');
      } });
    }
  },
});

// ——— 13-11 农舍 + 科技（3 支：田园帮 / 自由客 / 机巧会） ———
registerPanel('farmhouse', {
  dim: true,
  draw(ctx, view, ui, a) {
    const s = a.state, t = a.now(), v = GW.techView(s), box = fullBox(view), inner = ui.panel(ctx, { ...box, title: v.lv ? `农舍 ${v.lv} 级` : '农舍', onClose: a.close });
    ui.back(ctx, view, a.close);
    const job = Cn.jobOf(s, 'farmhouse');
    drawArt(ctx, v.lv >= 5 ? 'bld.farmhouse.5' : 'bld.farmhouse.1', inner.x + 62, inner.y + 98, 112, { alpha: v.lv ? 1 : 0.55 });
    drawArt(ctx, 'icon.fhCoin', inner.x + 140, inner.y + 18, 24); text(ctx, fmtNum(v.coin), inner.x + 156, inner.y + 19, { size: 16, align: 'left', color: C.ink, stroke: null });
    if (job) ui.button(ctx, { id: 'fhSpeed', x: inner.x + 140, y: inner.y + 44, w: inner.w - 140, h: 46, text: v.lv ? '升级中' : '建造中', sub: fmtTime(Math.max(0, job.end - t)), icon: 'item.hourglass', color: 'green', size: 15, onTap: () => a.open('speed', { key: 'farmhouse' }) });
    else if (!v.lv) { const ni = Cn.newInfo(s, 'farmhouse', t); ui.button(ctx, { id: 'fhBuild', x: inner.x + 140, y: inner.y + 44, w: inner.w - 140, h: 46, text: '建造', sub: `${fmtNum(ni?.price || 0)} 金币 · ${ni?.min || 60} 分钟`, icon: 'coin', color: ni && ni.can ? 'blue' : 'gray', size: 16, onTap: () => { const r = newUI(a, 'farmhouse'); if (r.ok) a.changed('built'); else toast(r.reason === 'gold' ? '金币不够' : '建不了', { color: 'red' }); } }); }
    else if (v.lv < cfg.growth.farmhouse.maxLv) ui.button(ctx, { id: 'fhUp', x: inner.x + 140, y: inner.y + 44, w: inner.w - 140, h: 46, text: `升到 ${v.lv + 1} 级`, sub: '每支科技 +6', color: 'yellow', size: 16, onTap: () => a.confirm({ title: '农舍升级', text: `${upCostLine(a, 'farmhouse')}\n每支科技多开 6 个？`, ok: '升级', okIcon: 'coin', onOk: () => { if (upUI(a, 'farmhouse')) a.changed('farmhouse'); } }) });
    if (!v.lv) return;
    const top = inner.y + 160, cw = (inner.w - 16) / 3, chH = inner.h - 170;
    v.branches.forEach((b, i) => {
      const x = inner.x + i * (cw + 8), F = FACTION[b.id] || {};
      card(ctx, { x, y: top, w: cw, h: chH, color: '#fbf8ff' });
      drawArt(ctx, `icon.faction.${b.id}`, x + cw / 2, top + 28, 40); text(ctx, F.name || b.id, x + cw / 2, top + 58, { size: 14, color: C.ink, stroke: null });
      text(ctx, `${b.n}/${v.cap}`, x + cw / 2, top + 78, { size: 13, color: C.inkSoft, stroke: null });
      bar(ctx, { x: x + 8, y: top + 90, w: cw - 16, h: 8, v: b.n / Math.max(1, cfg.growth.farmhouse.perBranch), color: F.col || '#8a5ad8' });
      Object.entries(b.total || {}).filter(([k]) => k !== 'aura').slice(0, 3).forEach(([k, val], j) => text(ctx, statText(k, val), x + cw / 2, top + 116 + j * 18, { size: 11, color: '#2f9a22', stroke: null, maxW: cw - 6 }));
      if (b.total?.aura) text(ctx, `羁绊 +${Math.round(b.total.aura * 100)}%`, x + cw / 2, top + 170, { size: 11, color: '#c05a08', stroke: null });
      if (!b.next) { text(ctx, '满了', x + cw / 2, top + chH - 40, { size: 15, color: '#2f9a22', stroke: null }); return; }
      const nx = x + cw / 2, ny = top + chH - 112;
      ctx.save(); ctx.beginPath(); ctx.arc(nx, ny, b.next.big ? 24 : 18, 0, Math.PI * 2); fs(ctx, b.next.big ? '#ffe9a0' : '#fff', b.next.big ? '#e0a010' : '#c8b8e8', b.next.big ? 3 : 2); ctx.restore();
      drawArt(ctx, `icon.faction.${b.id}`, nx, ny, b.next.big ? 30 : 22);
      Object.entries(b.next.stats).forEach(([k, val], j) => text(ctx, statText(k, val), nx, ny + 34 + j * 15, { size: 11, color: C.ink, stroke: null, maxW: cw - 6 }));
      ui.button(ctx, { id: 'tech_' + b.id, x: x + 6, y: top + chH - 50, w: cw - 12, h: 42, text: fmtNum(b.next.cost), icon: 'icon.fhCoin', color: b.can ? 'blue' : 'gray', size: 15, onTap: () => { const r = GW.techUp(a.state, b.id); if (!r.ok) { toast(r.reason === 'cap' ? '先升农舍' : r.reason === 'coin' ? '农舍币不够' : '点不了', { color: 'red', icon: 'icon.fhCoin' }); return; } a.changed('techUp'); } });
    });
  },
});
