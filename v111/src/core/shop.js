// 折扣商店（12-09，设计12A 第五节 6；原酒馆小卖部）：6 格，每天北京时间 0 点换一批；每天免费刷新 3 次，之后 20 钻石一次（最多 10 次）。
// 第 1 格固定招募令（原小卖部「招募令每天 1」），其余按权重从池子里抽（不重复）；每格打 2～8 折、只能买 1 次；价格是金币或钻石。
// s.shop = { day, refresh（今天刷了几次）, items: [{ key, off, cur: 'gold' | 'diamond', bought, hero? }] }
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature, spendGold } from './level.js';
import { dayNo } from './gacha.js';
import { grant, spendDiamond } from './grant.js';
import { inPool } from './gacha.js';

const D = () => cfg.home.dshop;
export const shopOpen = (s) => hasFeature(s, 'tavern');
const slotDef = (key) => D().pool.find((x) => x.key === key);
const pickOff = () => { const [a, b] = D().off, k = Math.round((a + Math.random() * (b - a)) * 10) / 10; return Math.min(b, Math.max(a, k)); };

function roll(s) {
  const lv = s.lv, items = [];
  const fx = slotDef(D().fixed);
  if (fx) items.push(mk(fx));
  const pool = D().pool.filter((x) => x.key !== D().fixed && x.w > 0 && lv >= (x.lv || 0));
  while (items.length < D().slots && pool.length) {
    let r = Math.random() * pool.reduce((a, x) => a + x.w, 0), i = 0;
    for (; i < pool.length - 1; i++) { r -= pool[i].w; if (r < 0) break; }
    items.push(mk(pool.splice(i, 1)[0]));
  }
  return items;
}
function mk(d) {
  const cur = d.gold && d.diamond ? (Math.random() < 0.5 ? 'gold' : 'diamond') : d.gold ? 'gold' : 'diamond';
  const it = { key: d.key, off: pickOff(), cur, bought: 0 };
  if (d.shardOf) { const pool = cfg.heroes.filter((h) => h.q === d.shardOf && inPool(h)); if (pool.length) it.hero = pool[Math.floor(Math.random() * pool.length)].id; }
  return it;
}
function today(s, t) {
  const d = dayNo(t);
  if (!s.shop || s.shop.day !== d || !s.shop.items?.length || !s.shop.items[0].cur) s.shop = { day: d, refresh: 0, items: roll(s) };
  const IS = D().ironSlot; // 验收 14-03：铁矿不限次那格（老档 / 当天升到 12 级补上）
  if (IS && s.lv >= IS.lv && !s.shop.items.some((x) => x.unlimited)) s.shop.items.push({ key: IS.key, off: 1, cur: 'gold', bought: 0, unlimited: true });
  return s.shop;
}
/** 今天的货：[{ i, key, name, art, n, price, orig, cur, off（0.2～0.8）, hero, left, can }] */
export function shopToday(s, t) {
  return today(s, t).items.map((it, i) => {
    const d = slotDef(it.key); if (!d) return null;
    const orig = d[it.cur], price = it.unlimited ? Math.round(orig * (1 + D().ironSlot.up) ** it.bought) : Math.max(1, Math.round(orig * it.off));
    const have = it.cur === 'gold' ? s.gold : s.res.diamond || 0, left = it.unlimited ? 99 : it.bought ? 0 : 1; // 不限次那格 left 写 99、unlimited: true（画面别写「剩几次」）
    return { i, key: it.key, name: d.name, art: d.art, n: d.n, price, orig, cur: it.cur, off: it.off, hero: it.hero || null, left, unlimited: !!it.unlimited, bought: it.bought || 0, lv: d.lv || 0, can: shopOpen(s) && left > 0 && have >= price };
  }).filter(Boolean);
}
/** 刷新：{ free（今天还剩几次免费）, cost（这次几钻石，0 = 免费）, left（今天还能刷几次）, can, reason } */
export function refreshInfo(s, t) {
  const n = today(s, t).refresh, free = D().freeRefresh, max = free + D().maxPaidRefresh;
  const cost = n < free ? 0 : D().refreshCost;
  const reason = n >= max ? 'max' : (s.res.diamond || 0) < cost ? 'diamond' : null;
  return { free: Math.max(0, free - n), cost, left: Math.max(0, max - n), can: !reason, reason };
}
export function refreshShop(s, t) {
  const v = refreshInfo(s, t); if (!v.can) return { ok: false, reason: v.reason };
  if (v.cost) spendDiamond(s, v.cost, 'shopRefresh');
  s.shop.refresh += 1; const keep = s.shop.items.filter((x) => x.unlimited); s.shop.items = [...roll(s), ...keep]; // 刷新不动铁矿那格（不重置涨价）
  bus.emit('shopRefresh', { cost: v.cost });
  return { ok: true, cost: v.cost };
}
export function buy(s, i, t) {
  if (!shopOpen(s)) return { ok: false, reason: 'locked' };
  const v = shopToday(s, t).find((x) => x.i === i); if (!v) return { ok: false, reason: 'bad' };
  if (v.left <= 0) return { ok: false, reason: 'limit' };
  if (v.cur === 'gold' ? !spendGold(s, v.price, 'shop') : !spendDiamond(s, v.price, 'shop')) return { ok: false, reason: v.cur };
  const d = slotDef(v.key);
  if (d.ticket) grant(s, { ticket: d.n }, 'shop');
  else if (d.shardOf) grant(s, { heroShard: { [v.hero]: d.n } }, 'shop');
  else grant(s, { [d.res]: d.n }, 'shop');
  s.shop.items[i].bought = (s.shop.items[i].unlimited ? s.shop.items[i].bought : 0) + 1;
  bus.emit('shopBuy', { key: d.key, n: d.n, hero: v.hero, cur: v.cur, price: v.price });
  return { ok: true, key: d.key, n: d.n, hero: v.hero };
}
