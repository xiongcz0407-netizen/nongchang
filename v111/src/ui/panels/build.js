// 建造（开发2，2-04）：设计04 第七、八节。小木屋（+人口）、厨房（要工人）一张一张卡片；等级没到的不列（逻辑 buildList 已经筛）。
// 不能建时按钮灰，写清楚差什么（几级 / 缺几个人 / 建满了）。
import { upUI, newUI } from '../buildjob.js'; // 12-09 建造队列
import { registerPanel } from './registry.js';
import * as B from '../../core/buildings.js';
import { text, icon, card, bar, fmtNum, fmtTime, C, toast } from '../kit.js';
import * as Cn from '../../core/construct.js';
import { jobName } from './home13.js';
import { drawArt } from '../../art/index.js';
import { fullBox } from './common.js';
import { cfg } from '../../core/config.js';

const BTN_TEXT = { level: (b) => `${b.needLv}级`, workers: (b) => `缺 ${b.lackWorkers} 人` };
registerPanel('build', {
  dim: true,
  draw(ctx, view, ui, a, ta) {
    const s = a.state, list = B.buildList(s).filter((b) => b.reason !== 'built' && b.reason !== 'max'); // 验收 2-04：建好 / 建满的不列
    const jobs = Cn.jobsView(s, a.now()), jh = jobs.length ? 30 + jobs.length * 58 : 0; // 13-10：上面先列建造中的（队列 n/格、倒计时、加速）
    const box = fullBox(view), ch = 128, h = Math.min(box.h, 51 + 30 + jh + list.length * (ch + 10));
    const inner = ui.panel(ctx, { x: box.x, y: box.y, w: box.w, h, title: '建造', onClose: a.close });
    ui.back(ctx, view, a.close);
    if (jobs.length) {
      text(ctx, `建造中 · 升级队列 ${Cn.upJobs(s).length}/${Cn.upQueueSize(s)}`, inner.x + 4, inner.y + 12, { size: 15, align: 'left', color: C.ink, stroke: null });
      jobs.forEach((j, i) => { const y = inner.y + 28 + i * 58; card(ctx, { x: inner.x, y, w: inner.w, h: 52, color: '#fff4c8' });
        text(ctx, `${jobName(j.key)}${j.kind === 'up' ? ` → ${(j.toLv || 1) + 1} 级` : ''}`, inner.x + 10, y + 16, { size: 15, align: 'left', color: C.ink, stroke: null, maxW: inner.w - 140 });
        bar(ctx, { x: inner.x + 10, y: y + 32, w: inner.w - 150, h: 10, v: j.pct, color: '#4a8ae0' }); text(ctx, fmtTime(j.left), inner.x + inner.w - 134, y + 37, { size: 12, align: 'left', color: C.inkSoft, stroke: null });
        ui.button(ctx, { id: 'speed_' + j.key, x: inner.x + inner.w - 70, y: y + 6, w: 62, h: 40, text: '加速', icon: 'item.hourglass', color: 'green', size: 14, onTap: () => a.open('speed', { key: j.key }) }); });
    }
    list.forEach((b, i) => {
      const x = inner.x, y = inner.y + jh + i * (ch + 10), w = inner.w;
      card(ctx, { x, y, w, h: ch });
      drawArt(ctx, b.art, x + 62, y + ch - 26, b.kind === 'kitchen' ? 104 : 80);
      text(ctx, b.name, x + 132, y + 24, { size: 19, align: 'left', color: C.ink, stroke: null });
      if (b.kind === 'house') { icon(ctx, 'pop', x + 142, y + 54, 22); text(ctx, `+${cfg.buildings.house.pop} 人口`, x + 158, y + 55, { size: 15, align: 'left', color: C.ink, stroke: null }); text(ctx, `${b.count}/${b.max}`, x + w - 16, y + 24, { size: 15, align: 'right', color: C.inkSoft, stroke: null }); }
      else { icon(ctx, 'pop', x + 142, y + 54, 22); text(ctx, `要 ${b.needWorkers} 个人干活`, x + 158, y + 55, { size: 15, align: 'left', color: b.reason === 'workers' ? C.red : C.ink, stroke: null }); }
      const by = y + ch - 50;
      icon(ctx, 'coin', x + 142, by + 21, 22); text(ctx, fmtNum(b.price), x + 158, by + 22, { size: 17, align: 'left', color: s.gold >= b.price ? C.ink : C.red, stroke: null });
      const label = b.can || b.reason === 'gold' ? '建造' : BTN_TEXT[b.reason](b);
      ui.button(ctx, { id: 'build_' + b.kind, x: x + w - 120, y: by, w: 110, h: 42, text: label, color: b.can ? 'blue' : 'gray', size: 18, onTap: () => {
        if (b.reason === 'gold') { toast('金币不够', { color: 'red', icon: 'coin' }); return; }
        if (!b.can) return;
        const r = b.kind === 'house' ? newUI(a, 'house') : B.build(a.state, b.kind, a.now()); // 12-09：小木屋走建造时间（1 分钟），厨房马上好
        if (r.ok) { a.changed('built'); a.close(); }
      } });
    });
  },
});
