// 骨架占位场景（开发1，1-01）：开发2 的农场界面挂上后就不用了。
// 用来看：安全区、微信胶囊留空、主循环（点一下出一个波纹，动完就停画）、游戏时钟（每秒重画一次）。
import { versionText } from '../version.js';
import { game } from './game.js';
import { requestDraw } from './scenes.js';

const ripples = [];
const pad = (n) => String(n).padStart(2, '0');
const hms = (t) => { const d = new Date(t); return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`; };

export default {
  tickMs: 1000,
  pointer(ev) { if (ev.type === 'down') { ripples.push({ x: ev.x, y: ev.y, age: 0 }); requestDraw(); } },
  update(dt) {
    for (const r of ripples) r.age += dt;
    while (ripples.length && ripples[0].age > 800) ripples.shift();
    return ripples.length > 0;
  },
  draw(ctx, v, t) {
    const g = ctx.createLinearGradient(0, 0, 0, v.h);
    g.addColorStop(0, '#7cc6e8'); g.addColorStop(1, '#5aa83c');
    ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h);
    // 安全区和胶囊（?debug 时画出来，方便检查）
    if (globalThis.location && location.search.includes('debug')) {
    ctx.save();
    ctx.setLineDash([6, 4]); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,.8)';
    ctx.strokeRect(v.safe.left + .5, v.safe.top + .5, v.w - v.safe.left - v.safe.right - 1, v.h - v.safe.top - v.safe.bottom - 1);
    ctx.setLineDash([]);
    const c = v.capsule;
    ctx.fillStyle = 'rgba(0,0,0,.25)'; ctx.strokeStyle = '#fff';
    ctx.beginPath(); ctx.roundRect(c.x, c.y, c.w, c.h, c.h / 2); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#fff'; ctx.font = '11px sans-serif'; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText('微信胶囊位', c.x + c.w / 2, c.y + c.h / 2);
    ctx.restore();
    }
    // 标题
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = '#fff'; ctx.strokeStyle = '#3b2a6b'; ctx.lineWidth = 6; ctx.lineJoin = 'round';
    ctx.font = 'bold 40px "PingFang SC", "Microsoft YaHei", sans-serif';
    ctx.strokeText('疯狂农场主', v.w / 2, v.h * 0.36); ctx.fillText('疯狂农场主', v.w / 2, v.h * 0.36);
    ctx.font = '16px "PingFang SC", sans-serif'; ctx.lineWidth = 4;
    const lines = [`骨架 ${versionText()}`, `游戏时间 ${hms(t)}`, `等级 ${game.state.lv}  金币 ${game.state.gold}`, '点一下屏幕：波纹'];
    lines.forEach((s, i) => { const y = v.h * 0.46 + i * 28; ctx.strokeText(s, v.w / 2, y); ctx.fillText(s, v.w / 2, y); });
    // 波纹
    for (const r of ripples) {
      const k = r.age / 800;
      ctx.strokeStyle = `rgba(255,255,255,${1 - k})`; ctx.lineWidth = 3;
      ctx.beginPath(); ctx.arc(r.x, r.y, 10 + k * 50, 0, Math.PI * 2); ctx.stroke();
    }
  },
};
