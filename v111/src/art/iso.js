// 等距画法小工具（开发2）：2:1 菱形；(x, y) = 地面菱形中心。
export const ISO = 0.5; // 菱形高 / 宽

/** 地面菱形路径：w = 宽 */
export function diamond(c, x, y, w, h = w * ISO) {
  c.beginPath(); c.moveTo(x, y - h / 2); c.lineTo(x + w / 2, y); c.lineTo(x, y + h / 2); c.lineTo(x - w / 2, y); c.closePath();
}
/** 等距盒子：底面菱形宽 w（深 = w/2），高 H；col = { top, left, right, line } */
export function box(c, x, y, w, H, col, lw = 1.5) {
  const hw = w / 2, hh = w / 4;
  c.lineJoin = 'round'; c.strokeStyle = col.line || 'rgba(40,20,10,.85)'; c.lineWidth = lw;
  poly(c, [[x - hw, y], [x, y + hh], [x, y + hh - H], [x - hw, y - H]]); c.fillStyle = col.left; c.fill(); c.stroke();
  poly(c, [[x, y + hh], [x + hw, y], [x + hw, y - H], [x, y + hh - H]]); c.fillStyle = col.right; c.fill(); c.stroke();
  poly(c, [[x, y - hh - H], [x + hw, y - H], [x, y + hh - H], [x - hw, y - H]]); c.fillStyle = col.top; c.fill(); c.stroke();
}
/** 人字顶：底面菱形宽 w，屋檐高 H，屋脊再高 R，ov = 出檐比例；col = { front, back, gable, line } */
export function gableRoof(c, x, y, w, H, R, col, ov = 0.12, lw = 1.5) {
  const hw = (w / 2) * (1 + ov), hh = (w / 4) * (1 + ov);
  const T = [x, y - hh - H], Rt = [x + hw, y - H], B = [x, y + hh - H], L = [x - hw, y - H];
  const A = [x - hw / 2, y - hh / 2 - H - R], Z = [x + hw / 2, y + hh / 2 - H - R];
  c.lineJoin = 'round'; c.strokeStyle = col.line || 'rgba(40,20,10,.9)'; c.lineWidth = lw;
  poly(c, [T, Rt, Z, A]); c.fillStyle = col.back; c.fill(); c.stroke();
  poly(c, [Rt, B, Z]); c.fillStyle = col.gable; c.fill(); c.stroke();
  poly(c, [L, B, Z, A]); c.fillStyle = col.front; c.fill(); c.stroke();
  return { A, Z, L, B };
}
/** 左面上的一个点：u = 0（左角）～1（前角），h = 离地高 */
export const onLeft = (x, y, w, u, h) => [x - w / 2 + (w / 2) * u, y + (w / 4) * u - h];
/** 右面上的一个点：u = 0（前角）～1（右角） */
export const onRight = (x, y, w, u, h) => [x + (w / 2) * u, y + w / 4 - (w / 4) * u - h];
/** 在左面 / 右面上贴一块平行四边形（门、窗）：face = 'L' | 'R'，u0..u1 横向，h0..h1 高 */
export function facePatch(c, x, y, w, face, u0, u1, h0, h1) {
  const f = face === 'L' ? onLeft : onRight;
  poly(c, [f(x, y, w, u0, h0), f(x, y, w, u1, h0), f(x, y, w, u1, h1), f(x, y, w, u0, h1)]);
}
export function poly(c, pts) { c.beginPath(); pts.forEach(([px, py], i) => (i ? c.lineTo(px, py) : c.moveTo(px, py))); c.closePath(); }
/** 固定种子的随机数（每次画都一样） */
export function rng(seed) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }
/** 叶子：基点 (x,y)，长 len，宽 wid，角度 a（0 = 朝上） */
export function leaf(c, x, y, len, wid, a, fill, line, lw = 1) {
  c.save(); c.translate(x, y); c.rotate(a);
  c.beginPath(); c.moveTo(0, 0);
  c.quadraticCurveTo(wid, -len * 0.45, 0, -len);
  c.quadraticCurveTo(-wid, -len * 0.45, 0, 0);
  c.closePath();
  c.fillStyle = fill; c.fill();
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); c.beginPath(); c.moveTo(0, -len * 0.1); c.lineTo(0, -len * 0.8); c.lineWidth = lw * 0.6; c.stroke(); }
  c.restore();
}
export function ell(c, x, y, rx, ry, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, Math.PI * 2); }
