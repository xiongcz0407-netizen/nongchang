// 英雄在地图上走来走去（开发2，13-02）：农场（上阵的英雄）、串门（对方的英雄）共用。
// 走 = 走路 4 帧循环（每帧 0.25 秒，1 秒两步），速度跟步子配上不打滑；往左走左右翻转；站着 = 第 0 帧 + 呼吸。
// 坐标是地图格子 (u, v)；画到屏幕上由调用的地方换算（等距：屏幕往右 ∝ u − v）。
import { cfg } from '../core/config.js';
import { drawArt } from '../art/index.js';
import { drawFrame, bodyScale, wantFrames } from '../art/frames.js';

export const WALK_SPEED = 0.5; // 格 / 秒（地图上一步约 0.25 格）
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

/** ids：英雄 id；home(i) → 第 i 个从哪儿出发 [u, v]；pick(w) → 下一个目的地 [u, v]（不给就在出发点附近 0.8 格内转） */
export function makeWalkers(ids, home, pick) {
  wantFrames(ids.map((id) => 'hw.' + id));
  return ids.map((id, i) => { const [u, v] = home(i); return { id, u, v, hu: u, hv: v, to: null, mode: 'idle', until: T() + 600 + i * 900, dir: i % 2 ? -1 : 1, pick, ph: i * 0.7 }; });
}
/** 同步：英雄名单变了就重建（位置尽量留着） */
export function syncWalkers(list, ids, home, pick) {
  if (list.length === ids.length && list.every((w, i) => w.id === ids[i])) return list;
  const old = new Map(list.map((w) => [w.id, w]));
  const fresh = makeWalkers(ids, home, pick);
  return fresh.map((w) => old.get(w.id) || w);
}
export function stepWalkers(list, dt) {
  const t = T();
  for (const w of list) {
    if (w.mode === 'walk') {
      const du = w.to[0] - w.u, dv = w.to[1] - w.v, d = Math.hypot(du, dv), step = (WALK_SPEED * dt) / 1000;
      if (d <= step) { w.u = w.to[0]; w.v = w.to[1]; w.mode = 'idle'; w.until = t + 1200 + Math.random() * 2600; }
      else { w.u += (du / d) * step; w.v += (dv / d) * step; const sx = du - dv; if (Math.abs(sx) > 0.01) w.dir = sx > 0 ? 1 : -1; }
    } else if (t > w.until) {
      const to = w.pick ? w.pick(w) : [w.hu + (Math.random() - 0.5) * 1.6, w.hv + (Math.random() - 0.5) * 1.6];
      if (to) { w.to = to; w.mode = 'walk'; }
    }
  }
}
/** 画一个，脚底对准 (x, y)，身体高 h */
export function drawWalker(ctx, w, x, y, h, ta = T()) {
  const key = 'hw.' + w.id, walking = w.mode === 'walk';
  const f = walking ? Math.floor((ta / 1000 + w.ph) / 0.25) : 0;
  if (drawFrame(ctx, key, f, x, y, bodyScale(key, h), { flip: w.dir < 0, sy: walking ? 1 : 1 + 0.014 * Math.sin(((ta / 1000 + w.ph) * Math.PI * 2) / 2.4) })) return;
  drawArt(ctx, cfg.hero[w.id]?.art || 'hero.farmer', x, y - (walking ? Math.abs(Math.sin(ta / 125)) * 2 : 0), h * 0.95, { flip: w.dir < 0 });
}
