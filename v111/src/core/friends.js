// 好友（5-01，设计07 第一节）：只管存档里的好友状态，纯算、不碰网络。
// 云端那一半（查名字 / 邀请码、发消息、收消息）在 src/save/social.js，收到的消息交给这里的 applyMsg。
// 存档 s.friends = { list: [uk], req: [{ uk, name, t }], sent: [uk], code, info: { uk: { name, lv, farm, t } }, polledAt }
import { arenaSnap } from './arena.js'; // 12-10 竞技防守阵容进公开摘要
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, featureLv } from './level.js';
import { settlePlot, needsWater, isMature } from './farm.js';
import { assistSnap } from './assist.js';

const C = () => cfg.social.friends;
export const friendsOpen = (s) => hasFeature(s, 'friends');
export const friendsLv = () => featureLv('friends');
export const isFriend = (s, uk) => s.friends.list.includes(uk);
export const isFull = (s) => s.friends.list.length >= C().max;

/** 随机邀请码（rnd 可换成固定的，测试用） */
export function makeCode(rnd = Math.random) { const ch = C().codeChars; let c = ''; for (let i = 0; i < C().codeLen; i++) c += ch[Math.floor(rnd() * ch.length)]; return c; }
/** 用户输入的邀请码整理一下：去空格、转大写；格式不对返回 '' */
export function normCode(x) { const c = String(x || '').replace(/\s+/g, '').toUpperCase(); return c.length === C().codeLen && [...c].every((k) => C().codeChars.includes(k)) ? c : ''; }

function setInfo(s, uk, o) { if (o) s.friends.info[uk] = { ...(s.friends.info[uk] || {}), ...o }; }
function dropInfo(s, uk) { if (!s.friends.list.includes(uk) && !s.friends.req.some((r) => r.uk === uk) && !s.friends.sent.includes(uk)) delete s.friends.info[uk]; }
const rm = (a, x) => { const i = a.indexOf(x); if (i >= 0) a.splice(i, 1); };

/** 能不能给 uk 发请求：{ ok, reason }；reason：lv 没到 8 级 / self 自己 / friend 已经是好友 / full 满 20 / sent 已经发过 */
export function canAsk(s, uk, myUk) {
  if (!friendsOpen(s)) return { ok: false, reason: 'lv' };
  if (uk === myUk) return { ok: false, reason: 'self' };
  if (isFriend(s, uk)) return { ok: false, reason: 'friend' };
  if (isFull(s)) return { ok: false, reason: 'full' };
  if (s.friends.sent.includes(uk)) return { ok: false, reason: 'sent' };
  return { ok: true };
}
/** 记下「我发过请求」（云端写成功以后调） */
export function markSent(s, uk, info) { if (!s.friends.sent.includes(uk)) s.friends.sent.push(uk); setInfo(s, uk, info); }
/** 加成好友（同意 / 对方同意了我） */
export function addFriend(s, uk, info) {
  if (isFriend(s, uk)) return false;
  if (isFull(s)) return false;
  s.friends.list.push(uk); rm(s.friends.sent, uk);
  s.friends.req = s.friends.req.filter((r) => r.uk !== uk);
  setInfo(s, uk, info); bus.emit('friend', { type: 'add', uk }); return true;
}
/** 删好友（我删的或对方删的），两边都不再是好友 */
export function removeFriend(s, uk) { const had = isFriend(s, uk); rm(s.friends.list, uk); rm(s.friends.sent, uk); dropInfo(s, uk); if (had) bus.emit('friend', { type: 'del', uk }); return had; }
/** 拒绝请求 */
export function rejectReq(s, uk) { const n = s.friends.req.length; s.friends.req = s.friends.req.filter((r) => r.uk !== uk); dropInfo(s, uk); return s.friends.req.length < n; }

/** 收到一条好友消息 { type, from, name, lv, farm, t } → 返回要回什么：'ok'（自动同意，回一条 ok）/ 'del'（满了回绝）/ null
 *  - req：已经是好友 → 回 ok（对方可能丢了状态）；我也给他发过 → 直接成好友并回 ok；否则进「谁想加你」
 *  - ok：我发过请求（或已经是好友）→ 成好友；满了 → 回 del
 *  - del：对方删了我 / 拒绝 → 从好友和「发过」里去掉 */
export function applyMsg(s, m) {
  const uk = m.from, info = { name: m.name, lv: m.lv, farm: m.farm };
  if (!uk) return null;
  if (m.type === 'req') {
    if (isFriend(s, uk)) return 'ok';
    if (s.friends.sent.includes(uk)) return addFriend(s, uk, info) ? 'ok' : 'del';
    if (!s.friends.req.some((r) => r.uk === uk)) { s.friends.req.push({ uk, name: m.name || '', t: m.t || 0 }); bus.emit('friend', { type: 'req', uk }); }
    setInfo(s, uk, info); return null;
  }
  if (m.type === 'ok') {
    if (isFriend(s, uk)) return null;
    if (!s.friends.sent.includes(uk)) return null; // 我没发过：不认
    return addFriend(s, uk, info) ? null : 'del';
  }
  if (m.type === 'del') { removeFriend(s, uk); rm(s.friends.sent, uk); s.friends.req = s.friends.req.filter((r) => r.uk !== uk); dropInfo(s, uk); return null; }
  return null;
}
/** 太久没处理的请求去掉（reqKeepDays 天） */
export function pruneReq(s, t) { const keep = C().reqKeepDays * 86400000; s.friends.req = s.friends.req.filter((r) => !r.t || t - r.t < keep); }

/** 存档上传时附在 users 文件里的公开摘要：好友列表每行显示用（设计07 第一节：缺水 N 块、有菜熟了、英雄饿了） */
export function pubOf(s, t = s.t) {
  let dry = 0, ripe = 0;
  for (const p of s.plots || []) { settlePlot(p, t); if (!p.crop) continue; if (isMature(p)) ripe++; else if (needsWater(p)) dry++; }
  const low = cfg.battle?.food?.lowAt ?? 30;
  const hungry = Object.values(s.heroes || {}).filter((h) => h.food < low).length;
  return { lv: s.lv, farm: s.farmName || '', owner: s.name || '', dry, ripe, hungry, code: s.friends?.code || '', assist: assistSnap(s), arena: arenaSnap(s) }; // assist：5-04 我的助战英雄
}
/** 好友列表排序：能帮的（缺水 / 饿了）排前面，再按等级。rows = [{ uk, pub }] */
export function sortRows(rows) {
  const help = (r) => (r.pub ? (r.pub.dry || 0) + (r.pub.hungry || 0) : 0);
  return rows.slice().sort((a, b) => (help(b) > 0) - (help(a) > 0) || (b.pub?.lv || 0) - (a.pub?.lv || 0));
}
