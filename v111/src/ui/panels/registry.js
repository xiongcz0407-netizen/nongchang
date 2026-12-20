// 面板登记（开发2）：农场场景里弹出的面板都登记在这里，farm.js 按名字打开。
// panel = {
//   draw(ctx, view, ui, api, t)        画（api 见 farm.js：state、now、close、open、confirm、changed、params、toScreen、topPos）
//   focus?(api, params) → { u, v, z, sy }  镜头拉近哪里（sy = 放在屏幕高度的几成处）；不给就不动镜头
//   dim?: true                          地图变暗
//   enter?(params, api) / exit?()
// }
export const panels = new Map();
export function registerPanel(name, panel) { panels.set(name, panel); }
