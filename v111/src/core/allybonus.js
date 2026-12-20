// 联盟 / 城的加成（9-03 科技、9-05 城）：结算后快照在存档 s.alliance.bonus = { grow, orderExp, atk, hp, cook, sell, exped, idle, … }（小数，−0.05 = −5%）
// 单独一个小文件，农场 / 厨房 / 战斗这些底层模块 import 它不会绕圈。
export const ally = (s, key) => (s && s.alliance && s.alliance.bonus && s.alliance.bonus[key]) || 0;
