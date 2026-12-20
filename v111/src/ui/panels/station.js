// 驻场格子（开发2，4-05）：设计06 第五节。建筑面板标题条左边一排圆格子（7 级起；田地 10 级 2 个）；
// 空格子：虚线圈 + 小锄头；有人：英雄头像。点了弹「驻场」选英雄：这栋楼有用的排前面、下面写加成（这里没用的灰字）；
// 上阵的 / 驻在别处的有小标，选了自动从阵容 / 别处撤下；有人的格子多一个红「撤下」。
// 逻辑只调开发1 的 core/station.js。
import * as ST from '../../core/station.js';
import { cfg } from '../../core/config.js';
import { text, toast, C, dim } from '../kit.js';
import { drawArt, drawQualityFrame } from '../../art/index.js';
import { rr, fs } from '../../art/draw.js';
import { requestDraw } from '../../core/scenes.js';
import { sfx } from '../sound.js';

const BLD_NAME = { plot: '田地', kitchen: '厨房', store: '仓库', orders: '订单板' };
const EFF = { plot: '长得快', kitchen: '做菜快', store: '卖价 +', orders: '订单经验 +' };
const pct = (v) => `${Math.round(Math.abs(v) * 100)}%`;
/** 这个英雄驻在这栋楼的加成文字；没用返回 null */
export function farmText(heroId, bld) {
  const f = cfg.hero[heroId].farm;
  if (f.type === 'efficiency') return EFF[bld].endsWith('+') ? `${EFF[bld]}${pct(f.value)}` : `${EFF[bld]} ${pct(f.value)}`;
  if (f.bld !== bld) return null;
  return {
    waterDouble: '浇水算 2 次', cookTime: `做菜快 ${pct(f.value)}`, cookDouble: `${pct(f.value)} 出双份`, growLong: `长作物快 ${pct(f.value)}`,
    growShort: `短作物快 ${pct(f.value)}`, harvestExtra: `${pct(f.value)} 多收 1 个`, sellBonus: `卖价 +${pct(f.value)}`, orderExp: `订单经验 +${pct(f.value)}`,
    growAfterWater: `浇水后 ${f.sec || 60} 秒快 ${pct(f.value)}`, queuePlus: `排队 +${f.value} 格`,
  }[f.type] || null;
}

const isOnTeam = (s, id) => (s.team || []).some((m) => m.hero === id);
let pick = null; // { bld, slot }
export const stationPicking = () => !!pick;
export function closeStationPicker() { pick = null; }

/** 标题条左边的驻场格子。panelBox = 面板外框 {x,y,w}（ui.panel 的参数）；返回画了几个 */
export function drawStationSlots(ctx, ui, a, bld, panelBox) {
  const s = a.state, n = ST.stationSlots(s, bld); if (!n) return 0;
  const r = 17, cy = panelBox.y + 7 + 22, list = (s.station && s.station[bld]) || [];
  for (let i = 0; i < n; i++) {
    const cx = panelBox.x + 30 + i * (r * 2 + 8), id = list[i];
    ctx.save(); ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2);
    if (id) { fs(ctx, '#3a2a6a', '#ffe25a', 2.5); ctx.clip(); drawArt(ctx, cfg.hero[id].art, cx, cy + 16, 34); }
    else { ctx.setLineDash([4, 3]); fs(ctx, 'rgba(255,255,255,.18)', '#fff', 2); }
    ctx.restore();
    if (!id) drawArt(ctx, 'icon.station', cx, cy, 22);
    ui.hit(`st_${bld}_${i}`, { x: cx - r - 3, y: cy - r - 3, w: r * 2 + 6, h: r * 2 + 6 }, () => { pick = { bld, slot: i }; requestDraw(); });
  }
  return n;
}

/** 选英雄弹窗（面板最后调，画在最上面） */
export function drawStationPicker(ctx, view, ui, a) {
  if (!pick) return;
  const s = a.state, { bld, slot } = pick, cur = ((s.station && s.station[bld]) || [])[slot] || null;
  const close = () => { pick = null; requestDraw(); };
  dim(ctx, view, 0.5); ui.block({ x: 0, y: 0, w: view.w, h: view.h }, close);
  const x = 12, w = view.w - 24, y = view.safe.top + 90, h = view.h - y - view.safe.bottom - 30;
  const inner = ui.panel(ctx, { x, y, w, h, title: `驻场 · ${BLD_NAME[bld]}`, onClose: close });
  const ids = Object.keys(s.heroes).sort((p, q) => (farmText(q, bld) && cfg.hero[q].farm.bld === bld ? 2 : farmText(q, bld) ? 1 : 0) - (farmText(p, bld) && cfg.hero[p].farm.bld === bld ? 2 : farmText(p, bld) ? 1 : 0) || 'XSABC'.indexOf(cfg.hero[p].q) - 'XSABC'.indexOf(cfg.hero[q].q));
  const cols = 4, gap = 8, cw = Math.floor((inner.w - gap * (cols - 1)) / cols), ch = cw + 34;
  const bottom = cur ? 56 : 0, maxRows = Math.floor((inner.h - bottom + gap) / (ch + gap));
  ids.slice(0, maxRows * cols).forEach((id, i) => {
    const d = cfg.hero[id], cx = inner.x + (i % cols) * (cw + gap), cy = inner.y + Math.floor(i / cols) * (ch + gap);
    const ft = farmText(id, bld), where = ST.stationOf(s, id), team = isOnTeam(s, id);
    ui.hit('pick_' + id, { x: cx, y: cy, w: cw, h: ch }, () => {
      if (id === cur) { close(); return; }
      const r = ST.setStation(s, bld, slot, id);
      if (!r.ok) { toast('放不了', { color: 'red' }); return; }
      if (team) toast(`${d.name} 下阵了`, { icon: 'icon.formation' });
      sfx('pop', 5); a.changed('station'); close();
    });
    drawQualityFrame(ctx, cx, cy, cw, cw, d.q, 0);
    drawArt(ctx, d.art, cx + cw / 2, cy + cw - 6, cw * 0.72);
    text(ctx, `${s.heroes[id].lv}级`, cx + cw - 6, cy + cw - 12, { size: 12, align: 'right', lw: 3 });
    if (id === cur) { ctx.save(); rr(ctx, cx - 2, cy - 2, cw + 4, cw + 4, 10); ctx.strokeStyle = '#3fdc2e'; ctx.lineWidth = 4; ctx.stroke(); ctx.restore(); }
    else if (where) drawArt(ctx, 'icon.station', cx + 14, cy + 14, 22);
    else if (team) { ctx.save(); rr(ctx, cx + 3, cy + 3, 34, 18, 9); fs(ctx, 'rgba(200,40,40,.9)'); ctx.restore(); text(ctx, '上阵', cx + 20, cy + 12.5, { size: 11, lw: 2 }); }
    text(ctx, ft || '这里没用', cx + cw / 2, cy + cw + 14, { size: 12, color: ft ? (d.farm.bld === bld ? '#1f8a12' : C.ink) : C.inkSoft, stroke: null, maxW: cw });
  });
  if (cur) ui.button(ctx, { id: 'unstation', x: inner.x + inner.w / 2 - 70, y: inner.y + inner.h - 48, w: 140, h: 46, text: '撤下', color: 'red', size: 18, onTap: () => { ST.setStation(s, bld, slot, null); a.changed('station'); close(); } });
}
