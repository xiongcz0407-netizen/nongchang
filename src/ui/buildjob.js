// 12-09（开发1 先接上，画面开发2 13-09 再做）：升级 / 新建走建造队列（蓝图 + 时间），不能开工时飘一句为什么。
import * as C from '../core/construct.js';
import { toast } from './kit.js';

const MSG = { busy: '正在建', queue: '建造队列满了', blueprint: '蓝图不够', gold: '金币不够', workers: '工人不够', max: '已经满级', built: '已经建好了', locked: '还没开放' };
/** 开工升级 → true / false */
export function upUI(a, key) {
  const r = C.startUp(a.state, key, a.now());
  if (!r.ok) { toast(MSG[r.reason] || '升不了', { color: 'red', icon: r.reason === 'gold' ? 'coin' : null }); return false; }
  toast(`开始升级，${Math.round((r.end - a.now()) / 60000)} 分钟后好`, { icon: 'icon.build' });
  return true;
}
/** 开工新建 → 结果（reason 同 construct.startNew） */
export function newUI(a, key) {
  const r = C.startNew(a.state, key, a.now());
  if (r.ok) toast(`开始建造，${Math.round((r.end - a.now()) / 60000)} 分钟后好`, { icon: 'icon.build' });
  return r;
}

/** 13-10：升级确认框第一行：「花 N 金币 · 蓝图 N · 要 2 小时」（蓝图 0 不写） */
export function upCostLine(a, key) {
  const u = C.upInfo(a.state, key, a.now()); if (!u) return '';
  const m = u.min || 0, tm = m >= 60 ? `${Math.round(m / 6) / 10} 小时`.replace('.0 ', ' ') : `${m} 分钟`;
  return `花 ${fmtN(u.price)} 金币${u.bp ? ` · 蓝图 ${u.bp}` : ''} · 要 ${tm}`;
}
const fmtN = (n) => (n >= 1e4 ? `${Math.round(n / 1e3) / 10}万` : String(n));
