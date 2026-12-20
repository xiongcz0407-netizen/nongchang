// 农场地图布局（开发2）：等距格（u 往右下、v 往左下；一格 = 地块宽 64）+ 建筑位置。面板拉镜头也用这里。
export const TW = 64;
export const iso = (u, v) => [(u - v) * (TW / 2), (u + v) * (TW / 4)];
export const unIso = (wx, wy) => { const a = wx / (TW / 2), b = wy / (TW / 4); return [(a + b) / 2, (b - a) / 2]; };
export const ISLAND = { u0: -3.1, u1: 8.5, v0: -3.9, v1: 9.2 };
/** 18 级加工坊开了，绿岛往右上长一块（设计08「地图边上再绿一圈」）；13-05 地块 5 × 6 以后岛整体大一圈 */
export function setIslandTop(wide, ring = 0) {
  // 设计08 第十节：第 3 章起每打通一章，绿岛往外再绿一圈（ring = 0～3 圈，每圈 0.5 格）
  const r = ring * 0.5;
  ISLAND.v0 = (wide ? -6.4 : -3.9) - r * 0.6; ISLAND.u0 = -3.1 - r; ISLAND.v1 = 9.2 + r; ISLAND.u1 = 8.5 + r;
}
/** 建筑位置（格中心）；houses 按建好的顺序放。13-05（设计11 第四节 5）：地块 5 列 × 6 行占 u 0～5、v 0～6，建筑围在四周，谁也不压地 */
export const LAYOUT = {
  // 上边一排：厨房、仓库
  kitchen: { u: 1.0, v: -2.3, size: 128, art: 'bld.kitchen' },
  store: { u: 4.3, v: -2.4, size: 128, art: 'bld.store' },
  // 右边一列：订单板、留言板、饲料机
  orders: { u: 7.1, v: 0.9, size: 78, art: 'bld.orders' }, // 验收 2-02：比格子大 20%，一眼找得到
  board: { u: 7.3, v: 2.6, size: 50, art: 'bld.board' },
  feedmill: { u: 7.4, v: 4.5, size: 70 },
  // 下边一排：4 个动物房子
  pens: { coop: { u: 0.3, v: 8.0 }, barn: { u: 2.0, v: 8.0 }, pigsty: { u: 3.7, v: 8.0 }, kennel: { u: 5.4, v: 7.9 } },
  penSize: 96,
  // 加工坊 4 栋：绿岛右上新长出来那一排（18 级）
  workshops: { mill: { u: -1.4, v: -5.1 }, cheese: { u: 1.4, v: -5.3 }, jam: { u: 4.2, v: -5.3 }, dessert: { u: 6.9, v: -4.5 } },
  wsSize: 100, // 6-02 留言板（8 级出现）
  // 左边一列：小木屋 4 栋
  houses: [[-1.8, 0.4], [-1.8, 2.1], [-1.8, 3.8], [-1.8, 5.5]],
  // 13-10：鱼塘（14 级）右下角、拾荒车（17 级）左下角
  pond: { u: 7.3, v: 7.3, size: 96 },
  cart: { u: -1.7, v: 7.5, size: 80 },
  farmhouse: { u: 8.4, v: -0.3, size: 92 }, // 13-11 农舍（23 级）右角，仓库和订单板中间
};
