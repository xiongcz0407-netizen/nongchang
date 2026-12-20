/* 商城 / 邮箱 / GM 的云端那一半（12-13，设计13）。都在 cloud.wrap 队里。
     nongchang/requests/<gid>/<申请id>.json   { id, gid, name, farm, item, price, at, status: pending / ok / no }（玩家写，GM 改状态）
     nongchang/mail/<gid>/<id>.json           { id, t, title, text, items?, buy?, req? }（GM 写；玩家收进存档后删掉）
     nongchang/mail/all/<id>.json             发给所有人的（不删，按 id 只收一次）
     nongchang/gm/<gid>/<id>.json             GM 指令 { id, t, op, …, done? }（玩家执行完写回 done: true + 结果）
     nongchang/gm/log/<日期>.json              GM 页写的操作日志 */
import * as CL from './cloud.js';
import { addMail } from '../core/mail.js';
import { setReqStatus, applyPriv } from '../core/paid.js';
import { runGmOp } from '../core/gm.js';

const { gh } = CL;
const readJ = async (p) => { const t = await gh.get(p); try { return t ? JSON.parse(t) : null; } catch (e) { return null; } };
/** 写一条申请（core/paid.requestBuy 的 req） */
export const postRequest = CL.wrap(async (s, req) => { await gh.put(`requests/${s.gid}/${req.id}.json`, JSON.stringify(req), 'request'); return { ok: true }; });
/** 同步：收邮件、看申请状态、执行 GM 指令 → { ok, mails, status, gm } */
export const syncPaid = CL.wrap(async (s, t) => {
  if (!s.gid) return { ok: false, err: 'gid' };
  let mails = 0, status = 0; const gm = [];
  for (const f of await gh.list(`mail/${s.gid}`)) { const m = await readJ(`mail/${s.gid}/${f.name}`); if (m && addMail(s, m, t)) mails++; await gh.del(`mail/${s.gid}/${f.name}`, f.sha); }
  for (const f of await gh.list('mail/all')) { const m = await readJ(`mail/all/${f.name}`); if (m && addMail(s, m, t)) mails++; }
  const pend = Object.values(s.paid?.req || {}).filter((r) => r.status === 'pending');
  for (const r of pend) { const c = await readJ(`requests/${s.gid}/${r.id}.json`); if (c && c.status !== 'pending' && setReqStatus(s, r.id, c.status)) status++; }
  for (const f of await gh.list(`gm/${s.gid}`)) {
    const op = await readJ(`gm/${s.gid}/${f.name}`); if (!op || op.done) continue;
    const res = runGmOp(s, op, t); gm.push({ id: op.id, ...res });
    await gh.put(`gm/${s.gid}/${f.name}`, JSON.stringify({ ...op, done: true, doneAt: t, ok: res.ok, reason: res.reason || null, before: res.before || null, after: res.after || null }), 'gm done');
  }
  applyPriv(s, t);
  return { ok: true, mails, status, gm };
});
/** 开机起：每 2 分钟同步一次（有改动就存档） */
export function startPaid(game, now, hidden = () => typeof document !== 'undefined' && document.hidden) {
  const run = async () => { if (!CL.onCloud() || hidden()) return; const r = await syncPaid(game.state, now()); if (r.ok && (r.mails || r.status || r.gm.length)) { game.changed('paid'); game.save(); } };
  run();
  return typeof setInterval !== 'undefined' ? setInterval(run, 120000) : null;
}
