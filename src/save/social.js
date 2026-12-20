/* 好友的云端那一半（5-01，设计07 第一节）。都跟存档上传排在同一个队里（cloud.wrap），出错返回 { ok: false, err }。
     nongchang/users/<uk>.json          users 文件加字段：code（邀请码）、pub（公开摘要，存档上传时写，见 friends.pubOf）
     nongchang/codes/<邀请码>.json        { uk }：按邀请码找人
     nongchang/friend/<对方uk>/<我uk>.json  { type: req|ok|del, from, name, lv, farm, t }：对方读到就处理、删掉
   名字搜：uk = 'u_' + sha256('nc|' + 名字) 前 40 位，直接读 users 文件（只能搜全名，不列出所有人）。 */
import * as CL from './cloud.js';
import { askAiFriend, removeAiFriend, aiFriendRows } from '../core/crowd.js'; // 设计15：AI 好友不走云端
import { now } from '../core/clock.js';
const isAiUk = (uk) => typeof uk === 'string' && uk.startsWith('ai_');
import { cfg } from '../core/config.js';
import { deserialize } from './save.js';
import { settleInbox, replyVisit, assistThanks } from '../core/visit.js';
import { friendsOpen as friendsOpenS, makeCode, normCode, canAsk, markSent, addFriend, removeFriend, rejectReq, applyMsg, pruneReq, sortRows } from '../core/friends.js';

const { gh } = CL;
const userPath = (uk) => `users/${uk}.json`;
export const ukOf = async (name) => 'u_' + (await CL.sha256('nc|' + String(name || '').trim())).slice(0, 40);
const card = (uk, u) => (u ? { uk, name: u.name, pub: u.pub || null, code: u.code || '' } : null);
const myInfo = (s) => ({ name: (CL.acct && CL.acct.name) || s.name || '', lv: s.lv, farm: s.farmName || '' });
async function readUser(uk) { const t = await gh.get(userPath(uk)); return t ? JSON.parse(t) : null; }
async function send(toUk, fromUk, type, s, t) { await gh.put(`friend/${toUk}/${fromUk}.json`, JSON.stringify({ type, from: fromUk, ...myInfo(s), t }), 'friend'); }

/** 我的邀请码：users 文件里没有就生成一个（撞了重来），写 codes/ 和 users 文件；记进存档 s.friends.code */
export const ensureCode = CL.wrap(async (s, rnd) => {
  const a = await CL.me();
  if (!a.u.code) {
    let code = '';
    for (let i = 0; i < 8 && !code; i++) { const c = makeCode(rnd); if (!(await gh.get(`codes/${c}.json`))) code = c; }
    if (!code) return { ok: false, err: 'net' };
    await gh.put(`codes/${code}.json`, JSON.stringify({ uk: a.uk }), 'code');
    a.u.code = code; await gh.put(a.path, JSON.stringify(a.u), 'code');
  }
  if (s) s.friends.code = a.u.code;
  return { ok: true, code: a.u.code, uk: a.uk };
});

/** 按名字搜 → { ok, user: { uk, name, pub, code } | null } */
export const findByName = CL.wrap(async (name) => { const n = String(name || '').trim(); if (!n) return { ok: true, user: null }; const uk = await ukOf(n); return { ok: true, user: card(uk, await readUser(uk)) }; });
/** 按邀请码找 → { ok, user | null }；格式不对 user = null */
export const findByCode = CL.wrap(async (code) => {
  const c = normCode(code); if (!c) return { ok: true, user: null };
  const t = await gh.get(`codes/${c}.json`); if (!t) return { ok: true, user: null };
  const uk = JSON.parse(t).uk; return { ok: true, user: card(uk, await readUser(uk)) };
});

/** 发请求。reason（ok: false）：lv / self / friend / full / sent / nouser */
export const askFriend = CL.wrap(async (s, uk, t) => {
  if (isAiUk(uk)) { const r = askAiFriend(s, uk, t); return r.ok ? { ok: true, ai: true } : { ok: false, err: r.reason }; } // 设计15：加 AI 好友（1～30 分钟后同意）
  const a = await CL.me(); const c = canAsk(s, uk, a.uk); if (!c.ok) return { ok: false, err: c.reason };
  const u = await readUser(uk); if (!u) return { ok: false, err: 'nouser' };
  await send(uk, a.uk, 'req', s, t); markSent(s, uk, { name: u.name, lv: u.pub?.lv, farm: u.pub?.farm });
  return { ok: true };
});
/** 同意「谁想加你」里的 uk。满了 → err: full */
export const acceptFriend = CL.wrap(async (s, uk, t) => {
  const a = await CL.me(); const r = s.friends.req.find((x) => x.uk === uk); if (!r) return { ok: false, err: 'noreq' };
  if (s.friends.list.length >= cfg.social.friends.max) return { ok: false, err: 'full' };
  await send(uk, a.uk, 'ok', s, t); addFriend(s, uk, { name: r.name }); return { ok: true }; // 先写云端再改存档：写不上不会只有一边是好友
});
/** 拒绝（告诉对方，对方「发过」里去掉，以后还能再发） */
export const rejectFriend = CL.wrap(async (s, uk, t) => { const a = await CL.me(); if (!s.friends.req.some((x) => x.uk === uk)) return { ok: false, err: 'noreq' }; await send(uk, a.uk, 'del', s, t); rejectReq(s, uk); return { ok: true }; });
/** 删好友（两边都删） */
export const deleteFriend = CL.wrap(async (s, uk, t) => { if (isAiUk(uk)) return removeAiFriend(s, uk); const a = await CL.me(); await send(uk, a.uk, 'del', s, t); removeFriend(s, uk); return { ok: true }; });

/** 收好友消息：上线时、在线每 2 分钟（pollMs）调。按时间顺序处理，处理完删；要回的（自动同意 / 满了回绝）顺手回。
 *  返回 { ok, n: 处理了几条 } */
export const pollFriends = CL.wrap(async (s, t) => {
  const a = await CL.me(); const dir = `friend/${a.uk}`;
  const files = await gh.list(dir), msgs = [];
  for (const f of files) {
    let m = null; try { m = JSON.parse(await gh.get(`${dir}/${f.name}`)); } catch (e) { m = null; }
    msgs.push({ f, m });
  }
  msgs.sort((x, y) => ((x.m && x.m.t) || 0) - ((y.m && y.m.t) || 0));
  for (const { f, m } of msgs) {
    if (m && m.from && `${m.from}.json` === f.name) { const reply = applyMsg(s, m); if (reply) await send(m.from, a.uk, reply, s, t); }
    await gh.del(`${dir}/${f.name}`, f.sha);
  }
  pruneReq(s, t); s.friends.polledAt = t;
  return { ok: true, n: msgs.length };
});
/** 该不该再收一次（在线每 2 分钟） */
export const pollDue = (s, t) => t - (s.friends.polledAt || 0) >= cfg.social.friends.pollMs;

/** 好友列表（读每个好友的 users 文件拿 pub）：[{ uk, name, pub }]，能帮的排前面；顺手更新 s.friends.info */
export const friendRows = CL.wrap(async (s) => {
  const rows = [];
  for (const uk of s.friends.list) {
    if (isAiUk(uk)) continue; // AI 好友下面一起加（本机算）
    const u = await readUser(uk);
    if (!u) { rows.push({ uk, name: s.friends.info[uk]?.name || '', pub: null, gone: true }); continue; }
    s.friends.info[uk] = { ...(s.friends.info[uk] || {}), name: u.name, lv: u.pub?.lv, farm: u.pub?.farm };
    rows.push({ uk, name: u.name, pub: u.pub || null });
  }
  rows.push(...aiFriendRows(s, now()));
  return { ok: true, rows: sortRows(rows) };
});

/** 进游戏后（登了云端才调）：拿邀请码；8 级起上线收一次好友消息，之后每 2 分钟一次（切后台不收）。now 传时钟 */
export function startSocial(game, now, hidden = () => typeof document !== 'undefined' && document.hidden) {
  const run = async () => {
    const s = game.state; if (!s) return;
    if (!s.friends.code) { const r = await ensureCode(s); if (r.ok) game.changed('friends'); }
    if (!friendsOpenS(s) || hidden()) return;
    const t = now(); if (!pollDue(s, t)) return;
    const r = await pollFriends(s, t); if (r.ok && r.n) { game.changed('friends'); game.save(); }
    const ib = await pollInbox(s, now()); if (ib.ok && ib.n) { game.changed('visitors'); game.save(); } // 5-02
  };
  run();
  return typeof setInterval !== 'undefined' ? setInterval(run, 30000) : null;
}

/* ---------- 5-02 串门：读对方存档、写对方信箱、读自己信箱 ----------
     nongchang/inbox/<对方uk>/<时间>_<我uk>.json   { from, name, t, acts }（visit.js）；对方结算完删 */

/** 读好友的存档（真人：最近一次上传的那份）→ { ok, fs: 存档 | null, name, pub }。只读，拿来画对方农场 */
export const loadFarm = CL.wrap(async (uk, t) => {
  const u = await readUser(uk); if (!u) return { ok: false, err: 'nouser' };
  if (!u.save) return { ok: true, fs: null, name: u.name, pub: u.pub || null };
  const text = await gh.get(`saves/${u.id}.json`);
  let fs = null; try { fs = text ? deserialize(text, t) : null; } catch (e) { fs = null; }
  return { ok: true, fs, name: u.name, pub: u.pub || null };
});
/** 把这次串门攒的动作写进对方信箱（离开时、或每攒 5 条调一次）；没动作不写。写成功清空 v.acts */
export const sendVisit = CL.wrap(async (s, v, t) => {
  if (!v.acts.length) return { ok: true, n: 0 };
  if (v.ai || String(v.uk).startsWith('ai_')) { const n = v.acts.length; v.acts.length = 0; return { ok: true, n }; } // AI 邻居：只记本机（5-03）
  const a = await CL.me(); const acts = v.acts.slice();
  await gh.put(`inbox/${v.uk}/${t}_${a.uk}.json`, JSON.stringify({ from: a.uk, name: (CL.acct && CL.acct.name) || s.name || '', t, acts }), 'visit');
  v.acts.splice(0, acts.length); return { ok: true, n: acts.length };
});
/** 读自己的信箱、按时间结算、删掉 → { ok, visitors: [...] }（上线和在线每 2 分钟，跟 pollFriends 一起） */
export const pollInbox = CL.wrap(async (s, t) => {
  const a = await CL.me(); const dir = `inbox/${a.uk}`;
  const files = await gh.list(dir), msgs = [];
  for (const f of files) {
    let m = null; try { m = JSON.parse(await gh.get(`${dir}/${f.name}`)); } catch (e) { m = null; }
    if (m && m.from && f.name.endsWith(`_${m.from}.json`)) msgs.push(m); // 文件名里的人和内容对得上才算
  }
  const visitors = settleInbox(s, msgs, t);
  for (const f of files) await gh.del(`${dir}/${f.name}`, f.sha);
  return { ok: true, visitors, n: files.length };
});

/** 5-04：打完一场带了好友助战的 → 往他信箱写「借了你的英雄」（他拿 10 友情点）。邻居（ai_）不写 */
export const thankAssist = async (s, fightRes, t) => {
  const a = fightRes && fightRes.assist; if (!a || a.ai || String(a.from).startsWith('ai_')) return { ok: true, n: 0 };
  const v = replyVisit(a.from, '', t); assistThanks(v, a.hero, t); return sendVisit(s, v, t);
};
