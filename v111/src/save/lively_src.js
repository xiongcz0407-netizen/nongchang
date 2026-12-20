// 15-02：把 16-01 画面的数据口（ui/lively.js 的 LV）换成 15-01 的真接口（core/crowd.js + 世界结算 worldNow）。
// 画面要的形状见 设计/疯狂农场主_第16-01项_结果.md「给开发1」；这里只做转换，不算东西。ui/lively.js 的假数据只留给测试 / 预览。
import { cfg } from '../core/config.js';
import * as CR from '../core/crowd.js';
import * as W from '../core/world.js';
import { teamPower } from '../core/wild.js';
import { isFriend } from '../core/friends.js';
import { setLivelySource } from '../ui/lively.js';
import { worldNow, sendWorldChat } from './world.js';
import * as CL from './cloud.js';
import { askFriend } from './social.js';

const MIN = 60e3;
let myUk = null; // CL.me() 是异步的：开机拿一次，拿到之前用名字
const meId = (s) => myUk || s.uk || s.name || 'me';
const KIND = { gacha: 'pull', farm: 'lv', stage: 'stage', city: 'city', wboss: 'wboss' };
/** 真人名单（世界名片）+ 自己（没进世界 / 名单里没有自己时补上，排行里才有「我」） */
function realWithMe(s) {
  const real = (worldNow.real || []).slice(), id = meId(s);
  if (!real.some((x) => x.uk === id)) real.push({ uk: id, name: s.name || '我', face: s.face || 0, lv: s.lv, power: s.team && s.team.length ? Math.round(teamPower(s)) : 0, pub: { best: s.wild ? s.wild.best : 0, arena: { score: s.arena?.score || cfg.midgame.arena.start || 1000 } } });
  return real;
}
const faceCache = new Map();
function aiFace(s, uid, t) { if (!faceCache.has(uid)) { const c = CR.card(s, uid, t); faceCache.set(uid, c ? c.face : 0); } return faceCache.get(uid); }
const heroCache = new Map();
function aiHero(s, uid, t) {
  if (!heroCache.has(uid)) { const w = CR.feedWorld(s), ai = W.parseAiUid(uid) ? W.aiPlayer(w, uid, Math.max(0, W.worldDay(w, t))) : null; heroCache.set(uid, (ai && ai.team && ai.team[0] && ai.team[0].hero) || 'farmer'); }
  return heroCache.get(uid);
}
const plotOf = (uid, t) => (W.strSeed(uid + '|' + Math.floor(t / 1000)) % 30);
const pendingChat = []; // 自己刚发的：世界结算还没收进来之前先显示（5 分钟）

export const realSource = {
  feed(s, t, mins = 90) {
    return CR.marquee(s, t, worldNow.st, 50, mins).map((e) => ({ id: `${e.uid}|${e.t}|${e.kind}`, t: e.t, text: e.text, uid: e.uid, name: e.name, kind: KIND[e.kind] || e.kind }));
  },
  visitors(s, t, from = t - 26 * 3600e3) {
    return (s.visitors || []).filter((v) => v.t >= from && v.t <= t).map((v) => ({
      uid: v.uk, name: v.name, face: String(v.uk).startsWith('ai_') ? aiFace(s, v.uk, t) : undefined, hero: String(v.uk).startsWith('ai_') ? aiHero(s, v.uk, t) : 'farmer',
      act: v.water ? 'water' : v.msgs && v.msgs.length ? 'msg' : 'like', msg: (v.msgs && v.msgs[0]) || '', plot: plotOf(v.uk, v.t), at: v.t, dur: 18e3,
    })).sort((a, b) => a.at - b.at);
  },
  todayCount: (s, t) => CR.todayVisitors(s, t),
  worldChat(s, t, mins = 180) {
    const rows = CR.worldChat(s, t, worldNow.st, 80, Math.max(1, Math.ceil(mins / 60))).map((m) => ({ ...m, ai: String(m.uid).startsWith('ai_') }));
    const have = new Set(rows.filter((m) => !m.ai && !m.sys).map((m) => m.text + '|' + m.uid));
    for (let i = pendingChat.length - 1; i >= 0; i--) { const p = pendingChat[i]; if (have.has(p.text + '|' + p.uid) || t - p.t > 5 * MIN) pendingChat.splice(i, 1); }
    return [...rows, ...pendingChat].sort((a, b) => a.t - b.t).slice(-80);
  },
  async sayWorld(s, text, t) {
    const a = CR.wchatAct(text, t); if (!a) return { ok: false, reason: 'empty' };
    const r = await sendWorldChat(s, text, t); if (!r || !r.ok) return { ok: false, reason: (r && r.err) || 'fail' };
    pendingChat.push({ t, uid: meId(s), name: s.name || '我', ai: false, text: a.text }); return { ok: true };
  },
  rank(s, t, board) {
    const r = CR.boards(s, t, realWithMe(s), meId(s)), rows = r.boards[board] || [];
    const mineRow = rows.find((x) => x.me), real = realWithMe(s).find((x) => x.uk === meId(s));
    const myVal = mineRow ? mineRow.v : { stage: real.pub.best, power: real.power, farm: real.lv, arena: real.pub.arena.score }[board];
    return { rows: rows.map((x) => ({ rank: x.rank, uid: x.uid, name: x.name, face: x.face, ai: x.ai, value: x.v, me: x.me })), me: { rank: r.mine[board], value: myVal }, at: r.day };
  },
  recommend(s, t) {
    return CR.recommend(s, t, worldNow.real || [], meId(s)).map((x) => ({ uid: x.uid, name: x.name, face: x.face, lv: x.lv, ai: x.ai, ago: x.ago * MIN, state: isFriend(s, x.uid) ? 'friend' : s.friends.sent.includes(x.uid) ? 'sent' : 'none' }));
  },
  addFriend(s, uid, t) { // 画面要同步结果：AI 本机马上记；真人发云端（不等），先按发出去算
    if (isFriend(s, uid) || s.friends.sent.includes(uid)) return { ok: false, reason: 'sent' };
    if (String(uid).startsWith('ai_')) { const r = CR.askAiFriend(s, uid, t); return { ok: r.ok, reason: r.reason }; }
    askFriend(s, uid, t).catch(() => {}); return { ok: true };
  },
  card(s, uid, t) {
    if (uid === meId(s) || uid === s.name) return { uid, name: s.name || '我', face: s.face || 0, lv: s.lv, power: s.team && s.team.length ? Math.round(teamPower(s)) : 0, alliance: s.world?.alliance || cfg.world.realAlliance, ai: false, me: true };
    if (String(uid).startsWith('al_')) return null;
    const nb = (s.neighbors || []).find((n) => n.id === uid);
    if (nb && !W.parseAiUid(uid)) return { uid, name: nb.name || cfg.social.neighbors.names[nb.ni], face: nb.face, lv: Math.max(1, s.lv + nb.lvOffset), power: 0, alliance: null, ai: true };
    const c = CR.card(s, uid, t, worldNow.real || []); if (!c) return null;
    return { ...c, ago: c.ai ? CR.activeAgo(uid, t) * MIN : undefined, me: false };
  },
  visitParams(s, uid, t) {
    if ((s.neighbors || []).some((n) => n.id === uid)) return { npc: uid, name: realSource.card(s, uid, t)?.name || '' }; // 邻居 / AI 好友：走邻居那套（帮了忙记下来）
    if (W.parseAiUid(uid)) { const fs = W.aiFarm(s, CR.feedWorld(s), uid, t); return fs ? { fs, npc: uid, name: fs.name } : null; }
    const r = (worldNow.real || []).find((x) => x.uk === uid); return r ? { uk: uid, name: r.name } : null;
  },
};
/** main.js 开机调：换成真接口，顺手拿一次自己的 uk */
export function installLively() { setLivelySource(realSource); CL.me().then((a) => { if (a && a.uk) myUk = a.uk; }).catch(() => {}); }
export const _setMyUk = (u) => { myUk = u; };
