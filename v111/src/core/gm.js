// GM 指令执行器（12-13，设计13 第四节 5、7）：GM 页不直接改存档，写「指令」到 nongchang/gm/<gid>/<id>.json，游戏同步时按顺序执行。
// 指令：{ id, t, op, ... }
//   add  { path, v }          数字加（path 如 'res.diamond'、'gold'）
//   set  { path, v }          直接设（数字 / 字符串 / 布尔）
//   hero { hero, lv?, star?, soul? }  没有就给这个英雄，再改等级 / 星 / 碎片
//   item { item, n }          仓库东西加 n 个
//   card { card: small|big, days }  月卡加天数（负数减）
//   vip  { exp }              VIP 经验加
//   resetDaily {}             今天的次数清零（每日任务、试炼、竞技买券、点金、折扣商店刷新、野怪）
//   undo { ref }              撤回 ref 那条（用改前快照）
// 每条执行前存一份改前快照 s.gmSnaps = [{ id, t, before: { 路径: 旧值 } }]（留 7 天）；做过的 id 记 s.gmDone（最近 300 条）。
import { bus } from './events.js';
import { grantHero } from './gacha.js';
import { addItem } from './store.js';
import { pst, applyPriv } from './paid.js';

const KEEP = 7 * 86400e3;
const getP = (o, path) => path.split('.').reduce((x, k) => (x == null ? undefined : x[k]), o);
const SAFE = /^[A-Za-z0-9_.]+$/;
function setP(o, path, v) { const ks = path.split('.'); let x = o; for (const k of ks.slice(0, -1)) { if (x[k] == null || typeof x[k] !== 'object') x[k] = {}; x = x[k]; } x[ks[ks.length - 1]] = v; }
const clone = (v) => (v === undefined ? null : JSON.parse(JSON.stringify(v)));
/** 这条指令会改哪些路径（快照用） */
function touched(s, op) {
  switch (op.op) {
    case 'add': case 'set': return [op.path];
    case 'hero': return [`heroes.${op.hero}`];
    case 'item': return [`store.items.${op.item}`];
    case 'card': return [`paid.cards.${op.card}`];
    case 'vip': return ['paid.vipExp'];
    case 'resetDaily': return ['daily', 'trial', 'alchemy', 'shop', 'wfield', 'arena.buy'];
    default: return [];
  }
}
/** 执行一条 → { ok, before, after } ；reason：done / bad / path */
export function runGmOp(s, op, t) {
  s.gmDone ||= []; s.gmSnaps ||= [];
  if (!op || !op.id) return { ok: false, reason: 'bad' };
  if (s.gmDone.includes(op.id)) return { ok: false, reason: 'done' };
  const paths = touched(s, op);
  if (paths.some((p) => !SAFE.test(p) || p.split('.').some((k) => k === '__proto__' || k === 'constructor' || k === 'prototype'))) return { ok: false, reason: 'path' };
  if (op.op === 'undo') {
    const snap = s.gmSnaps.find((x) => x.id === op.ref); if (!snap) return { ok: false, reason: 'noSnap' };
    for (const [p, v] of Object.entries(snap.before)) setP(s, p, clone(v));
    snap.undone = t; done(s, op.id); bus.emit('gm', { op: 'undo', ref: op.ref }); return { ok: true, before: null, after: snap.before };
  }
  const before = Object.fromEntries(paths.map((p) => [p, clone(getP(s, p))]));
  switch (op.op) {
    case 'add': { const cur = getP(s, op.path); if (cur != null && typeof cur !== 'number') return { ok: false, reason: 'path' }; setP(s, op.path, (cur || 0) + Number(op.v || 0)); break; }
    case 'set': setP(s, op.path, op.v); break;
    case 'hero': { if (!s.heroes[op.hero]) grantHero(s, op.hero, t); const h = s.heroes[op.hero]; if (!h) return { ok: false, reason: 'bad' }; for (const k of ['lv', 'star', 'soul']) if (op[k] != null) h[k] = Number(op[k]); break; }
    case 'item': if (!addItem(s, op.item, Number(op.n || 0))) s.store.items[op.item] = (s.store.items[op.item] || 0) + Number(op.n || 0); break;
    case 'card': { const c = (pst(s).cards[op.card] ||= { until: 0, day: 0 }); c.until = Math.max(c.until, t) + Number(op.days || 0) * 86400e3; break; }
    case 'vip': pst(s).vipExp += Number(op.exp || 0); break;
    case 'resetDaily': { if (s.daily) Object.assign(s.daily, { prog: {}, act: 0, boxes: [], done: [] }); if (s.trial) s.trial.used = 0; if (s.alchemy) s.alchemy.n = 0; if (s.shop) s.shop.refresh = 0; if (s.wfield) s.wfield.used = 0; if (s.arena) s.arena.buy = { day: 0, n: 0 }; break; }
    default: return { ok: false, reason: 'bad' };
  }
  s.gmSnaps.push({ id: op.id, t, before }); s.gmSnaps = s.gmSnaps.filter((x) => t - x.t < KEEP);
  done(s, op.id); applyPriv(s, t);
  const after = Object.fromEntries(paths.map((p) => [p, clone(getP(s, p))]));
  bus.emit('gm', { op: op.op, id: op.id });
  return { ok: true, before, after };
}
function done(s, id) { s.gmDone.push(id); s.gmDone = s.gmDone.slice(-300); }
/** 按时间顺序执行一批 → [{ id, ok, reason?, before?, after? }] */
export function runGmOps(s, ops, t) { return ops.slice().sort((a, b) => (a.t || 0) - (b.t || 0) || String(a.id).localeCompare(String(b.id))).map((op) => ({ id: op.id, ...runGmOp(s, op, t) })); }
