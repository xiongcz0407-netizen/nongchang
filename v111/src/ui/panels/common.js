// 面板公用（开发2）：靠下摆的面板框、物品名字 / 图
import { backRect } from '../kit.js';
import { itemInfo } from '../../core/items.js';
/** 整屏面板（顶栏下面到返回键上面） */
export function fullBox(view) { const y = view.safe.top + 74, b = backRect(view); return { x: 8, y, w: view.w - 16, h: b.y - 10 - y }; }
/** 下半屏面板：top = 占屏幕高度几成开始 */
export function lowerBox(view, top = 0.46) { const y = Math.round(view.h * top), b = backRect(view); return { x: 8, y, w: view.w - 16, h: b.y - 8 - y }; }
export const artOf = (id) => itemInfo(id)?.art || `crop.${id}`;
export const nameOf = (id) => itemInfo(id)?.name || id;
