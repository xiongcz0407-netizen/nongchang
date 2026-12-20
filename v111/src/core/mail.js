// 邮箱（12-13，设计13 第三节）：GM 批准的购买、补偿、活动 / 排名奖都走邮件。邮件 30 天过期，一键全领。
// s.mail = { list: [{ id, t, title, text, items?: {奖励}, buy?: 商品id, got, read }], seen: [收过的 id（最近 200）] }
// 云端那半（save/paid.js）：nongchang/mail/<gid>/<id>.json → addMail；这里不管网络。
import { cfg } from './config.js';
import { bus } from './events.js';
import { grant } from './grant.js';
import { grantBuy } from './paid.js';

const MS = () => cfg.shop_paid.mail;
const mst = (s) => s.mail || (s.mail = { list: [], seen: [] });
/** 收一封（同一个 id 只收一次）→ true = 新的 */
export function addMail(s, m, t = m.t) {
  const x = mst(s); if (!m || !m.id || x.seen.includes(m.id)) return false;
  x.seen.push(m.id); x.seen = x.seen.slice(-200);
  x.list.push({ id: m.id, t: m.t || t, title: String(m.title || '').slice(0, 30), text: String(m.text || '').slice(0, 300), items: m.items || null, buy: m.buy || null, req: m.req || null, got: false, read: false });
  bus.emit('mailNew', { id: m.id }); return true;
}
/** 邮箱页：没过期的，新的在前 → [{ id, t, title, text, items, buy, got, read, left（还剩几天） }] */
export function mailView(s, t) {
  const keep = MS().keepDays * 86400e3, x = mst(s);
  x.list = x.list.filter((m) => t - m.t < keep);
  return x.list.slice().sort((a, b) => b.t - a.t).map((m) => ({ ...m, left: Math.ceil((m.t + keep - t) / 86400e3) }));
}
export const mailRedDot = (s, t) => mailView(s, t).some((m) => !m.read || (!m.got && (m.items || m.buy)));
export function readMail(s, id) { const m = mst(s).list.find((x) => x.id === id); if (m) m.read = true; return !!m; }
/** 领一封的附件（买的东西走 grantBuy）→ { ok, items, buy } */
export function claimMail(s, id, t) {
  const m = mst(s).list.find((x) => x.id === id); if (!m) return { ok: false, reason: 'bad' };
  if (m.got) return { ok: false, reason: 'got' };
  if (!m.items && !m.buy) { m.read = true; return { ok: false, reason: 'none' }; }
  m.got = true; m.read = true;
  if (m.items) grant(s, m.items, 'mail');
  const b = m.buy ? grantBuy(s, m.buy, t) : null;
  bus.emit('mailClaim', { id, items: m.items, buy: m.buy });
  return { ok: true, items: m.items, buy: b };
}
export function claimAllMail(s, t) { let n = 0; for (const m of mailView(s, t)) if (!m.got && (m.items || m.buy)) { if (claimMail(s, m.id, t).ok) n++; } return { ok: n > 0, n }; }
