// 存档（1-05）：只有一个存档，自动存；带存档版本号 sv，新版本必须能读旧存档。
// 存档字段（sv = 1）见 设计/疯狂农场主_第05项_结果.md「存档字段表」。
import { APP_V } from '../version.js';
import { newState } from '../core/game.js';
import { storage } from './storage.js';
import { migrate1to2 } from './migrate2.js';
import { migrate2to3 } from './migrate3.js';
import { migrate3to4 } from './migrate4.js';
import { migrate4to5 } from './migrate5.js';
import { migrate5to6 } from './migrate6.js';
import { migrate6to7 } from './migrate7.js';
import { migrate7to8 } from './migrate8.js';
import { migrate8to9 } from './migrate9.js';
import { migrate9to10 } from './migrate10.js';
import { migrate10to11 } from './migrate11.js';

export const SAVE_KEY = 'nongchang_save';
export const SAVE_VERSION = 11; // V1.2 sv = 11（设计15 热闹感 s.crowd）；12-15 sv = 10（引导）；12-13 sv = 9（商城、邮箱、GM）；12-12 sv = 8（资源地、开服活动、赛季）；12-11 sv = 7（装备 3 格改名 + 品质、守护兽 3 条、核芯 / 藏品 / 农舍）；12-10 sv = 6（试炼 3 副本、竞技场）；12-09 sv = 5（订单每天 40 单、居民需求、建造队列、折扣商店）；第一次上线 sv = 1；12-04 sv = 2（30 块地、去果园岛、s.seeds）；12-06 sv = 3（品质 5 档、碎片、心愿单）；12-08 sv = 4（关卡号制）；以后改结构：+1 并在 MIGRATIONS 加一条
/** 局号：每开一局一个（云端用来判断是不是换了一局） */
export const newGid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8);

/** 新开局：游戏状态 + 存档信息。以后加字段在 core/game.js newState 里加默认值即可（读旧档自动补上） */
export function defaultState(t = Date.now(), name = '') {
  const s = newState(name, t);
  Object.assign(s, { sv: SAVE_VERSION, appV: APP_V, gid: newGid(), createdAt: t, farmName: '', crowd: { out: [], pass: { at: t }, today: { day: 0, n: 0 }, ask: {} } }); // 设计15 s.crowd
  return s;
}
// MIGRATIONS[n]：把 sv = n 的档升到 n + 1
export const MIGRATIONS = { 1: migrate1to2, 2: migrate2to3, 3: migrate3to4, 4: migrate4to5, 5: migrate5to6, 6: migrate6to7, 7: migrate7to8, 8: migrate8to9, 9: migrate9to10, 10: migrate10to11 };

const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);
/** 默认值里有、旧档里没有的字段补上（不覆盖已有的） */
export function fillDefaults(s, d) {
  for (const k of Object.keys(d)) {
    if (!(k in s)) s[k] = structuredClone(d[k]);
    else if (isObj(d[k]) && isObj(s[k])) fillDefaults(s[k], d[k]);
  }
  return s;
}
/** 读到的 JSON → 当前版本存档 */
export function upgrade(raw, t = Date.now()) {
  if (!isObj(raw)) return defaultState(t);
  let s = raw, v = s.sv || 0;
  if (v > SAVE_VERSION) throw new Error(`存档版本 ${v} 比游戏新（${SAVE_VERSION}），请更新游戏`);
  while (v < SAVE_VERSION) { const m = MIGRATIONS[v]; if (m) s = m(s); v += 1; s.sv = v; }
  const d = defaultState(t, s.name || '');
  delete d.orders; // 订单是随机的：旧档没有才补（下面单独补），不拿默认那几张覆盖
  fillDefaults(s, d);
  if (!Array.isArray(s.orders)) s.orders = [];
  s.appV = APP_V;
  return s;
}
export const serialize = (s) => JSON.stringify(s);
export function deserialize(str, t = Date.now()) { if (!str) return null; return upgrade(JSON.parse(str), t); }

/** 读本机存档；没有返回 null；坏档备份一份再返回 null */
export function loadLocal(t = Date.now(), st = storage) {
  const str = st.get(SAVE_KEY);
  if (!str) return null;
  try { return deserialize(str, t); } catch (e) { st.set(SAVE_KEY + '_bad_' + t, str); console.warn('存档读取失败，已备份', e); return null; }
}
export function saveLocal(s, st = storage) { return st.set(SAVE_KEY, serialize(s)); }
export function clearLocal(st = storage) { st.remove(SAVE_KEY); }
