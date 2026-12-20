// 游戏时间（毫秒时间戳）：服务器时间 + 调试快进偏移 + 调试加速。所有逻辑只用 now()，不直接用 Date.now()。
// - 服务器时间：syncTime() 开局取一次（HEAD version.json 的 Date 头），跟手机差 1 分钟以上就按服务器的走；
//   取不到用手机时间，但不让时间倒退（setFloor(上次存档时间)）。
// - 调试：skip(ms) 一下跳过去；setSpeed(10/100) 让时间按 10 / 100 倍走。
let realNow = () => Date.now();
let srv = 0, floor = 0, offset = 0;
let speed = 1, anchorReal = 0, anchorGame = 0; // 加速：从 anchor 起按 speed 倍走
export const server = { synced: false };

const base = () => Math.max(realNow() + srv, floor);
export function now() {
  const b = base();
  return (speed === 1 ? b : anchorGame + (b - anchorReal) * speed) + offset;
}
export const skip = (ms) => { offset += ms; };
export const getOffset = () => offset;
export function setSpeed(x) {
  const g = now() - offset; // 切换瞬间时间不跳
  anchorReal = base(); anchorGame = g; speed = x > 0 ? x : 1;
  if (speed === 1) offset = g - anchorReal + offset; // 回到 1 倍：把多走的时间并进偏移
}
export const getSpeed = () => speed;
export const getServerOffset = () => srv;
/** 不让时间倒退：读档后用上次存档的时间垫底（取到服务器时间就不用） */
export const setFloor = (t) => { floor = server.synced ? 0 : Math.max(0, (t || 0) - offset); };
/** 取服务器时间。f / rn 测试时换成假的 */
export async function syncTime(f = (u, o) => fetch(u, o), rn = () => Date.now()) {
  if (typeof location !== 'undefined' && location.protocol === 'file:') return false;
  try {
    const t0 = rn();
    const r = await f((typeof location !== 'undefined' ? new URL('version.json', location.href).href : 'version.json') + '?t=' + t0, { method: 'HEAD', cache: 'no-store' }); // 17-01：根目录（不跟 <base> 走）
    const d = Date.parse((r && r.headers && r.headers.get && r.headers.get('date')) || '');
    if (!d) return false;
    const s = d + (rn() - t0) / 2;
    server.synced = true; floor = 0;
    srv = Math.abs(s - rn()) > 60000 ? s - rn() : 0; // Date 头只到秒，差 1 分钟以内当成准的
    return true;
  } catch (e) { return false; }
}
/** 测试用：换掉真实时钟、清零所有状态 */
export function _resetClock(rn = () => Date.now()) {
  realNow = rn; srv = 0; floor = 0; offset = 0; speed = 1; anchorReal = 0; anchorGame = 0; server.synced = false;
}
