// 发一包奖励（12-09 起经营、商店、宝箱共用）：gold / exp / ticket / heroShard 特殊处理，其余 key 都进 s.res。
import { addGold, addExp } from './level.js';
import { addRes } from './herogrow.js';
import { addTickets } from './gacha.js';

export function grant(s, r, why = '') {
  for (const [k, n] of Object.entries(r || {})) {
    if (!n) continue;
    if (k === 'gold') addGold(s, n, why);
    else if (k === 'exp') addExp(s, n, why);
    else if (k === 'ticket') addTickets(s, n, why);
    else if (k === 'heroShard') { for (const [id, x] of Object.entries(n)) { if (s.heroes[id]) s.heroes[id].soul += x; else { s.pendingSoul = s.pendingSoul || {}; s.pendingSoul[id] = (s.pendingSoul[id] || 0) + x; } } }
    else addRes(s, k, n, why);
  }
}
/** 花钻石；不够返回 false 不扣 */
export function spendDiamond(s, n, why = '') {
  if ((s.res.diamond || 0) < n) return false;
  if (n > 0) addRes(s, 'diamond', -n, why);
  return true;
}
