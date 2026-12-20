// 13-08（开发2）：设计出的新图标（美术/已出图/H08 切图）先登记代码画兜底，图下好了 imgart 盖掉。
//   icon.shard 碎片（= item.soul）、icon.shard_s / shard_x 万能碎片（= item.shard.S / .X）、icon.classticket 职业招募令（= item.classTicket）
//   以及 arenacoin / arenaticket / battlepass / blueprint / core / diamond / enhstone / farmcoin / hourglass / mail / monthpack / relic（后面几项用）
import { reg, ICON, circle, fs, star } from './draw.js';
import { artInfo } from '../core/sprites.js';
import { drawArt } from './index.js'; // 只在画的时候用
const COL = { shard: '#b88aff', shard_s: '#ffb03a', shard_x: '#ff5a4a', classticket: '#5ab4ff', arenacoin: '#ffd84a', arenaticket: '#ff8a5a', battlepass: '#ffd84a', blueprint: '#4a9ae8', core: '#6ae0ff', diamond: '#7ae8ff', enhstone: '#9ab0c8', farmcoin: '#8fdc5c', hourglass: '#e8c08a', mail: '#ffffff', monthpack: '#ff8ac8', relic: '#c8a070' };
function gem(c, x, y, s, col) { const r = s / 2; c.beginPath(); c.moveTo(x, y - r * 0.85); c.lineTo(x + r * 0.7, y - r * 0.15); c.lineTo(x, y + r * 0.85); c.lineTo(x - r * 0.7, y - r * 0.15); c.closePath(); fs(c, col, '#2a1a4a', r * 0.07); star(c, x, y - r * 0.1, r * 0.25, r * 0.1); fs(c, '#fff'); }
for (const [k, col] of Object.entries(COL)) if (!artInfo('icon.' + k)) reg('icon.' + k, ICON, (c, x, y, s) => gem(c, x, y, s, col));
for (const [id, k] of [['item.arenaCoin', 'arenacoin'], ['item.arenaTicket', 'arenaticket'], ['item.diamond', 'diamond']]) if (!artInfo(id)) reg(id, ICON, (c, x, y, s) => gem(c, x, y, s, COL[k]));
// 13-10：H07 鱼塘 / 拾荒车的出图 id 先跟着占位图的大小登记（imgart 盖掉）
for (const [id, from] of [['bld.fishpond', 'bld.pond'], ['bld.scavenger', 'bld.cart']]) { const a = artInfo(from); if (a && !artInfo(id)) reg(id, { size: a.size, w: a.w, h: a.h, ax: a.ax, ay: a.ay }, (c) => a.draw(c, a.w, a.h)); }
if (!artInfo('item.shard.X')) reg('item.shard.X', ICON, (c, x, y, s) => gem(c, x, y, s, COL.shard_x));
if (!artInfo('item.classTicket')) reg('item.classTicket', ICON, (c, x, y, s) => { circle(c, x, y, s * 0.4); fs(c, COL.classticket, '#1a3a6a', s * 0.04); star(c, x, y, s * 0.2, s * 0.08); fs(c, '#fff'); });
/** 出图 id → 游戏里用的 id（imgart 的 ALIAS 读这个） */
export const NEW_ICON_ALIAS = {
  'icon.shard': ['icon.shard', 'item.soul'], 'icon.shard_s': ['icon.shard_s', 'item.shard.S'], 'icon.shard_x': ['icon.shard_x', 'item.shard.X'],
  'icon.classticket': ['icon.classticket', 'item.classTicket'], 'icon.hourglass': ['icon.hourglass', 'item.hourglass'], 'icon.blueprint': ['icon.blueprint', 'item.blueprint'],
  'icon.enhstone': ['icon.enhstone', 'item.enhStone'], 'icon.farmcoin': ['icon.farmcoin', 'icon.fhCoin'],
  'bld.fishpond': ['bld.fishpond', 'bld.pond'], 'bld.scavenger': ['bld.scavenger', 'bld.cart'],
  'icon.arenacoin': ['icon.arenacoin', 'icon.arenaCoin', 'item.arenaCoin'], 'icon.core': ['icon.core', 'item.coreMat'], 'icon.arenaticket': ['icon.arenaticket', 'item.arenaTicket'], 'icon.diamond': ['icon.diamond', 'item.diamond'],
};
// 13-09：闯关达标奖杯（没出图，代码画）
if (!artInfo('icon.trophy')) reg('icon.trophy', ICON, (c, x, y, s) => {
  const r = s / 2; c.beginPath(); c.moveTo(x - r * 0.5, y - r * 0.6); c.lineTo(x + r * 0.5, y - r * 0.6); c.quadraticCurveTo(x + r * 0.5, y + r * 0.15, x, y + r * 0.2); c.quadraticCurveTo(x - r * 0.5, y + r * 0.15, x - r * 0.5, y - r * 0.6); fs(c, '#ffcf3a', '#7a4a08', r * 0.07);
  c.lineWidth = r * 0.1; c.strokeStyle = '#ffcf3a'; c.beginPath(); c.arc(x - r * 0.52, y - r * 0.32, r * 0.22, Math.PI * 0.5, Math.PI * 1.5); c.stroke(); c.beginPath(); c.arc(x + r * 0.52, y - r * 0.32, r * 0.22, -Math.PI * 0.5, Math.PI * 0.5); c.stroke();
  c.fillStyle = '#c88a10'; c.fillRect(x - r * 0.1, y + r * 0.18, r * 0.2, r * 0.3); c.beginPath(); c.rect(x - r * 0.38, y + r * 0.46, r * 0.76, r * 0.2); fs(c, '#a0602a', '#5a3008', r * 0.05); star(c, x, y - r * 0.25, r * 0.18, r * 0.08); fs(c, '#fff');
});

// 13-11：红装材料、藏品 24 件（H10 切图 relic.<套>.<件>）、农舍 1 / 5 级（H07）
// 验收 13-11：红装材料别画成钻石——强化石 + 红边红光
reg('item.redMat', ICON, (c, x, y, s) => { c.save(); c.shadowColor = '#ff3a2a'; c.shadowBlur = s * 0.18; drawArt(c, 'item.enhStone', x, y, s); c.restore(); c.save(); c.beginPath(); c.arc(x, y, s * 0.42, 0, Math.PI * 2); c.strokeStyle = '#e8312a'; c.lineWidth = Math.max(2, s * 0.07); c.stroke(); c.restore(); });
const RELIC_IMG = { tools: ['tool', ['plough', 'pitchfork', 'wateringcan', 'sickle', 'seeddrill', 'cowbell']], kitchen: ['kitchen', ['pot', 'churn', 'waffle', 'jug', 'grinder', 'basket']], barn: ['barn', ['lantern', 'vane', 'horseshoe', 'haybale', 'milkcan', 'door']], market: ['market', ['scale', 'abacus', 'awning', 'crate', 'bell', 'cashbox']] };
const RELIC_COL = { tools: '#b07038', kitchen: '#e8a040', barn: '#c85a3a', market: '#4a9ae8' };
/** 藏品 id（growth.json：tools_1 …）→ 图 id（relic.tool.plough …）。按套里第几件对 */
export function relicArt(id) { const m = /^([a-z]+)_(\d+)$/.exec(String(id)); const t = m && RELIC_IMG[m[1]]; return t ? `relic.${t[0]}.${t[1][+m[2] - 1]}` : 'icon.relic'; }
for (const [set, [pre, items]] of Object.entries(RELIC_IMG)) for (const it of items) { const id = `relic.${pre}.${it}`; if (!artInfo(id)) reg(id, ICON, (c, x, y, s) => { circle(c, x, y, s * 0.4); fs(c, RELIC_COL[set], '#3a2a1a', s * 0.04); star(c, x, y, s * 0.16, s * 0.07); fs(c, '#fff'); }); }
{ const a = artInfo('bld.farmhouse'); if (a) for (const id of ['bld.farmhouse.1', 'bld.farmhouse.5']) if (!artInfo(id)) reg(id, { size: a.size, w: a.w, h: a.h, ax: a.ax, ay: a.ay }, (c) => a.draw(c, a.w, a.h)); }
Object.assign(NEW_ICON_ALIAS, { 'bld.farmhouse.1': ['bld.farmhouse.1', 'bld.farmhouse'] });
