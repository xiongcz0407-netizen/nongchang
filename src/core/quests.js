// 主线任务条（1-03）：quests.json 一个接一个。s.quest = { idx, progress, done }
// 计数从任务变成当前那一刻开始（事件计数）；「升到 N 级」看当前等级。做完 done=true 等领奖，领了跳下一个。
// 任务类型：plant / water / harvest（item 可选）、order（item 可选 = 单里要有这样东西）、expand、sell、build（item=house|kitchen）、cook（item=菜）、level
//   第二批：gacha（抽几次）、heroLv（英雄升几级）、feed、heroStar、idle（领挂机）、team（上阵几人，看状态）、stage（item=关，看状态）、station（驻场几个，看状态）、auto（厨房自动，看状态）
//   第四批（7-07，主线 33～60）：dailyBox（开活跃宝箱）、exped（远征回来）、equip（穿着几件装备，看状态）、enhance（有装备强化到 +n，看状态）、
//   trial（试炼塔打到第 n 层，看状态）、visit（去串门几次）、pen（item=房子，建了，看状态）、penCollect（item=产物，收几个）、guardLv（守护兽到 n 级，看状态）、
//   wsMake（item=加工品，做几个）、tree（主农场地里种了几棵果树，看状态）、donate（联盟捐献几次，9-03）
// 奖励：gold、exp、ticket（招募令）、heroexp（英雄经验）、skillbook、washStone、iron、soil（进 s.res）
import { cfg } from './config.js';
import { bus } from './events.js';
import { addGold, addExp } from './level.js';
import { addTickets } from './gacha.js';

export const currentQuest = (s) => cfg.quests[s.quest.idx] || null;
/** 界面用：{ id, text, n, progress, done, go, reward } ；全做完返回 null */
export function questView(s) {
  const q = currentQuest(s); if (!q) return null;
  return { id: q.id, text: q.text, n: q.n, progress: Math.min(s.quest.progress, q.n), showCount: q.type !== 'level', done: !!s.quest.done, go: q.go, reward: q.reward };
}

function bump(s, n = 1) {
  const q = currentQuest(s); if (!q || s.quest.done) return;
  s.quest.progress += n;
  if (s.quest.progress >= q.n) { s.quest.progress = q.n; s.quest.done = true; bus.emit('questDone', { id: q.id }); }
  bus.emit('quest', questView(s));
}
/** 看状态的任务马上判断一下（之前已经做到了的直接算完成，不然会卡住）：
 *  升到 N 级；建小木屋（栋数 ≥ n）；建厨房（建了）；扩地（扩了 ≥ n 块） */
export function checkQuestState(s) {
  const q = currentQuest(s); if (!q || s.quest.done) return;
  let have = -1;
  if (q.type === 'level') have = s.lv >= q.n ? q.n : 0;
  else if (q.type === 'build' && q.item === 'house') have = s.houses || 0;
  else if (q.type === 'build' && q.item === 'kitchen') have = s.kitchen && s.kitchen.built ? 1 : 0;
  else if (q.type === 'expand') have = s.plots.length - cfg.levels.plots.start;
  else if (q.type === 'team') have = (s.team || []).length;
  else if (q.type === 'stage') have = s.wild && s.wild.best >= +q.item ? 1 : 0; // 12-08：item = 关卡号
  else if (q.type === 'station') have = Object.values(s.station || {}).flat().filter(Boolean).length;
  else if (q.type === 'auto') have = s.auto && s.auto.kitchen ? 1 : 0;
  else if (q.type === 'equip') have = (s.gear?.list || []).filter((e) => e.hero).length;
  else if (q.type === 'enhance') have = Math.max(0, ...(s.gear?.list || []).map((e) => e.lv)) >= q.n ? q.n : 0;
  else if (q.type === 'trial') have = s.trial?.best || 0;
  else if (q.type === 'pen') have = s.pens && s.pens[q.item] ? 1 : 0;
  else if (q.type === 'guardLv') have = Math.max(0, ...Object.values(s.guards || {}).map((g) => g.lv));
  else if (q.type === 'tree') have = (s.plots || []).filter((p) => p.tree).length; // 12-04 果树种在主农场地里
  if (have >= q.n) { s.quest.progress = q.n - 1; bump(s, 1); }
}
/** 事件 → 进度。名字和 bus 事件一样 */
export function questOnEvent(s, name, d = {}) {
  const q = currentQuest(s); if (!q || s.quest.done) return;
  const itemOk = (id) => !q.item || q.item === id;
  switch (q.type) {
    case 'plant': if (name === 'planted' && itemOk(d.crop)) bump(s); break;
    case 'water': if (name === 'watered' && itemOk(d.crop)) bump(s); break;
    case 'harvest': if (name === 'harvested' && itemOk(d.crop)) bump(s, d.n || 1); break;
    case 'order': if (name === 'orderDone' && (!q.item || d.need.some((x) => x.id === q.item))) bump(s); break;
    case 'expand': if (name === 'plotAdded') checkQuestState(s); break;
    case 'sell': if (name === 'sold') bump(s, d.n); break;
    case 'build': if (name === 'built' && itemOk(d.kind)) checkQuestState(s); break;
    case 'cook': if (name === 'cooked' && itemOk(d.id)) bump(s, d.n || 1); break;
    case 'level': if (name === 'levelUp') checkQuestState(s); break;
    case 'gacha': if (name === 'gacha') bump(s, d.n); break;
    case 'heroLv': if (name === 'heroLv') bump(s, d.to - d.from); break;
    case 'feed': if (name === 'heroFeed') bump(s); break;
    case 'heroStar': if (name === 'heroStar') bump(s); break;
    case 'idle': if (name === 'idleClaim') bump(s); break;
    case 'team': case 'stage': case 'station': case 'auto':
      if (['team', 'battle', 'station', 'auto'].includes(name)) checkQuestState(s); break;
    case 'dailyBox': if (name === 'dailyBox') bump(s); break;
    case 'exped': if (name === 'expedBack') bump(s); break;
    case 'visit': if (name === 'visitStart') bump(s); break;
    case 'donate': if (name === 'allianceDonate') bump(s); break; // 9-03
    case 'penCollect': if (name === 'penCollect' && (!q.item || d.product?.item === q.item || d.product?.res === q.item)) bump(s, d.n || 1); break;
    case 'wsMake': if (name === 'wsDone' && d.items && d.items[q.item]) bump(s, d.items[q.item]); break;
    case 'equip': case 'enhance': case 'trial': case 'pen': case 'guardLv': case 'tree':
      if (['equipOn', 'enhance', 'trial', 'built', 'guardLv', 'treePlanted'].includes(name)) checkQuestState(s); break;
  }
}
/** 领奖 → 下一个任务 */
export function claimQuest(s) {
  const q = currentQuest(s);
  if (!q || !s.quest.done) return { ok: false, reason: 'notDone' };
  s.quest = { idx: s.quest.idx + 1, progress: 0, done: false };
  bus.emit('questClaim', { id: q.id, reward: q.reward });
  if (q.reward.gold) addGold(s, q.reward.gold, 'quest');
  if (q.reward.exp) addExp(s, q.reward.exp, 'quest');
  if (q.reward.ticket) addTickets(s, q.reward.ticket, 'quest');
  for (const k of ['heroexp', 'skillbook', 'washStone', 'iron', 'soil']) if (q.reward[k]) { s.res[k] = (s.res[k] || 0) + q.reward[k]; bus.emit('res', { key: k, n: q.reward[k], why: 'quest' }); }
  checkQuestState(s);
  bus.emit('quest', questView(s));
  return { ok: true, reward: q.reward };
}

const EVENTS = ['planted', 'watered', 'harvested', 'orderDone', 'plotAdded', 'sold', 'built', 'cooked', 'levelUp', 'gacha', 'heroLv', 'heroFeed', 'heroStar', 'idleClaim', 'team', 'battle', 'station', 'auto',
  'dailyBox', 'expedBack', 'visitStart', 'penCollect', 'wsDone', 'equipOn', 'enhance', 'trial', 'guardLv', 'treePlanted', 'allianceDonate'];
/** 把任务接到事件总线上（main.js、econsim、测试各调一次）。返回取消函数 */
export function attachQuests(getState) {
  const offs = EVENTS.map((n) => bus.on(n, (d) => { const s = getState(); if (s) questOnEvent(s, n, d); }));
  return () => offs.forEach((f) => f());
}

/** 调试「直接升级」用（验收 7-06）：任务进度推到这个等级该在的地方 —— 跳到最后一个「升到 N 级（N ≤ 现在等级）」之后，不给奖励 */
export function questJumpToLevel(s) {
  let idx = s.quest.idx;
  cfg.quests.forEach((q, i) => { if (q.type === 'level' && q.n <= s.lv && i + 1 > idx) idx = i + 1; });
  if (idx !== s.quest.idx) { s.quest = { idx, progress: 0, done: false }; checkQuestState(s); bus.emit('quest', questView(s)); }
  return s.quest.idx;
}
