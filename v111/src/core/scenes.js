// 场景表。开发2 的界面用 registerScene(name, scene) 挂进来，goScene(name, params) 切换。
// scene 接口（都可选，除了 draw）：
//   enter(params)          切进来时
//   exit()                 切走时
//   update(dt, t) → bool   每帧（只在要动的时候调）；返回 true = 还在动画，下一帧还要画
//   draw(ctx, view, t)     画一帧；ctx 已按像素比缩放，坐标用 CSS 像素（view.w × view.h）
//   pointer(ev)            触摸 / 鼠标：{ type:'down'|'move'|'up'|'cancel', id, x, y, pointers:[{id,x,y}] }
//   wheel(ev)              电脑滚轮：{ x, y, dy }（当缩放用）
//   tickMs                 有倒计时的界面设成 1000：没动画时也每这么久重画一次
const table = new Map();
let cur = null, curName = '';
let onChange = () => {};
let drawFn = () => {};
/** 要重画就调这个（界面、逻辑都可以）；主循环启动后才生效 */
export const requestDraw = () => drawFn();
export const _setRequestDraw = (fn) => { drawFn = fn; };

export function registerScene(name, scene) {
  if (!scene || typeof scene.draw !== 'function') throw new Error(`场景 ${name} 缺 draw()`);
  table.set(name, scene);
}
export const hasScene = (name) => table.has(name);
export const sceneNames = () => [...table.keys()];
export function goScene(name, params) {
  const s = table.get(name);
  if (!s) throw new Error(`没有场景 ${name}`);
  if (cur && cur.exit) cur.exit();
  cur = s; curName = name;
  if (s.enter) s.enter(params || {});
  onChange(name);
}
export const currentScene = () => cur;
export const currentSceneName = () => curName;
/** 主循环用：切场景时要重画 */
export const _onSceneChange = (fn) => { onChange = fn; };
/** 测试用 */
export function _resetScenes() { table.clear(); cur = null; curName = ''; onChange = () => {}; drawFn = () => {}; }
