// 世界结算（9-02，设计09 第六节）：世界的「当天结果」= 世界种子 + 每个真人的动作记录 一起算出来，每台手机算的一样。
//   - 一天 = 北京时间 0 点到 0 点（gacha.dayNo）。从开服那天起一天一天算；前一天的结果是下一天的起点（st）。
//   - 每天：开头钩子（onDayStart）→ 这天所有动作（真人的 + AI 按种子生成的）按 (时间, 谁, 种类, 内容) 排好一个个交给处理函数（onAction）→ 结尾钩子（onDayEnd，城战 21:00 结算之类）。
//   - 「今天」只算到现在（t 之前的动作），还没到的 AI 动作不算；今天的结尾钩子要到 dayEnd 时间才跑（钩子自己判断 ctx.final）。
//   - 联盟 / 世界 BOSS / 城战（9-03～9-05）都往这里挂处理函数；这一项只放框架 + 频道 + 每天最强真人战力（给 AI 缩放用）。
// st = { day, ref, chat:[{ t, uid, name, ai, text, sys }], log:{}, …各系统自己的字段 }
import { cfg } from './config.js';
import { rng } from './battle.js';
import { dayNo } from './gacha.js';
import { aiList, worldDay } from './world.js';

const DAY = 86400e3;
const R = (...k) => { let h = 2166136261; for (const x of k) { h ^= x >>> 0; h = Math.imul(h, 16777619); h ^= h >>> 13; } return rng(h >>> 0); };
/** 北京时间这一天的开始（毫秒） */
export const dayStart = (d) => d * DAY - cfg.gacha.dayOffsetH * 3600e3;
/** 这一天北京时间 h 点 */
export const dayAt = (d, h) => dayStart(d) + h * 3600e3;

const hooks = { start: [], end: [], act: {}, ai: [] };
/** 挂处理函数（各系统 import 时挂一次；同名替换，测试重复 import 不会挂两次） */
export function onDayStart(name, fn) { put(hooks.start, name, fn); }
export function onDayEnd(name, fn) { put(hooks.end, name, fn); }
export function onAction(type, fn) { hooks.act[type] = fn; }
/** AI 计划：fn(ctx) → [{ t, uid, type, … }]（按种子 + 日期算） */
export function addAiPlanner(name, fn) { put(hooks.ai, name, fn); }
function put(arr, name, fn) { const i = arr.findIndex((x) => x.name === name); if (i >= 0) arr[i] = { name, fn }; else arr.push({ name, fn }); }

/** 动作排序：时间、谁、种类、内容 —— 读到的文件顺序不一样也算出一样的结果 */
const key = (a) => `${String(a.t).padStart(15, '0')}|${a.uid}|${a.type}|${JSON.stringify(a)}`;
export const sortActs = (acts) => acts.slice().sort((a, b) => (key(a) < key(b) ? -1 : key(a) > key(b) ? 1 : 0));

/** 检查一个真人动作（文件名里的人 = 内容里的人、时间在这一天里、种类认识）；不合格的丢掉 */
export function validAct(a, d, uk) {
  if (!a || typeof a !== 'object' || typeof a.type !== 'string' || typeof a.t !== 'number') return false;
  if (uk && a.uid !== uk) return false;
  if (dayNo(a.t) !== d) return false;
  return a.type === 'hello' || a.type === 'chat' || !!hooks.act[a.type];
}

export function newWorldState(w) { return { day: w.openDay - 1, ref: 0, chat: [], log: {} }; }

/** 算一天：st 是前一天结束时的（会被复制，不改原来的）；acts = 这一天真人的动作；real = 真人名单；t = 现在（今天只算到现在） */
export function settleDay(w, st0, d, acts, real, t) {
  const st = JSON.parse(JSON.stringify(st0)); st.day = d; st.log = {};
  const final = t >= dayStart(d + 1), cut = final ? Infinity : t;
  const humans = sortActs(acts.filter((a) => validAct(a, d) && a.t <= cut));
  // 最强真人战力（AI 缩放用）：这天动作里带的 power 和以前的取大
  for (const a of humans) if (a.power > st.ref) st.ref = a.power;
  const ctx = { w, d, wd: d - w.openDay, real, t, final, st, humans, ais: null, R: (...k) => R(w.seed, d, ...k) };
  Object.defineProperty(ctx, 'ais', { get() { return this._ais || (this._ais = aiList(w, this.wd, real, st.ref)); } });
  ctx.who = (uid) => (String(uid).startsWith('ai_') ? ctx.ais.find((x) => x.uid === uid) : ctx.real.find((x) => x.uk === uid)) || null;
  ctx.allianceOf = (uid) => { const x = ctx.who(uid); return x && x.alliance ? x.alliance : cfg.world.realAlliance; };
  for (const h of hooks.start) h.fn(ctx);
  const aiActs = hooks.ai.flatMap((h) => h.fn(ctx) || []).filter((a) => a.t <= cut);
  for (const a of sortActs([...humans, ...aiActs])) {
    if (a.type === 'chat') chat(st, a, ctx);
    else if (hooks.act[a.type]) hooks.act[a.type](st, a, ctx);
  }
  for (const h of hooks.end) h.fn(ctx);
  st.chat = st.chat.slice(-cfg.world.chatKeep);
  return st;
}
function chat(st, a, ctx) {
  const who = a.ai ? ctx.ais.find((x) => x.uid === a.uid) : ctx.real.find((x) => x.uk === a.uid);
  const text = a.ai ? cfg.world.chat[a.i % cfg.world.chat.length] : String(a.text || '').slice(0, cfg.world.chatMax);
  if (!text) return;
  st.chat.push({ t: a.t, uid: a.uid, name: (who && who.name) || a.name || '', ai: !!a.ai, text, alliance: who ? who.alliance || cfg.world.realAlliance : cfg.world.realAlliance });
}
/** 系统消息进频道（谁捐了、打下哪座城…） */
export function sysMsg(st, t, text, alliance = cfg.world.realAlliance) { st.chat.push({ t, uid: 'sys', name: '', sys: true, text, alliance }); }

/** 从缓存的那天（cache = { st }，没有就开服前一天）一直算到今天。days = { 日号: [动作] }（缺的天当没人动）。
 *  返回 { st: 今天到现在的结果, done: 已经结束的最后一天的结果（可以存缓存） } */
export function settleWorld(w, days, real, t, cache = null) {
  const today = dayNo(t);
  let st = cache && cache.st && cache.st.day < today ? cache.st : newWorldState(w), done = st;
  for (let d = st.day + 1; d <= today; d++) {
    st = settleDay(w, st, d, days[d] || [], real, t);
    if (d < today) done = st;
  }
  return { st, done };
}

// ---------- 内置：AI 在联盟频道说话 ----------
addAiPlanner('chat', (ctx) => {
  const out = [], W = cfg.world;
  for (const a of W.alliances) {
    const r = ctx.R(21, a.id.length * 131 + a.id.charCodeAt(0)), ais = ctx.ais.filter((x) => x.alliance === a.id); if (!ais.length) continue;
    const n = W.aiChat.perDay[0] + Math.floor(r() * (W.aiChat.perDay[1] - W.aiChat.perDay[0] + 1));
    for (let k = 0; k < n; k++) {
      const ai = ais[Math.floor(r() * ais.length)], h = W.aiChat.hours[0] + r() * (W.aiChat.hours[1] - W.aiChat.hours[0]);
      out.push({ t: Math.round(dayAt(ctx.d, h)), uid: ai.uid, ai: true, type: 'chat', i: Math.floor(r() * W.chat.length) });
    }
  }
  return out;
});

/** 联盟频道（联盟页用）：只看自己联盟的，按时间 */
export const channel = (st, alliance = cfg.world.realAlliance) => st.chat.filter((m) => m.alliance === alliance);
export { worldDay };
