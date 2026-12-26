// 城战开打前 10 分钟给 iPhone 发一条通知。在发布仓库的 GitHub Actions 里跑（.github/workflows/war_push.yml），不进游戏包。
// 订阅：私有仓库 Saves 的 shuizhongdao/try/push/<设备>.json（游戏里打开开关时写，src/sea/save/notify.js）。
// 发通知的私钥只在 Secrets 的 PUSH_KEY 里（tools/push/key.sh 生成），公钥在发布仓库根目录 push.json。日志是公开的：不打印订阅地址、钥匙、名字。
import crypto from 'node:crypto'; import fs from 'node:fs'; import { pathToFileURL } from 'node:url';
const DAY = 86400000, OFF = 7 * 3600000, MIN = 60000, b64u = (b) => Buffer.from(b).toString('base64url'), un = (s) => Buffer.from(s, 'base64url');
const WAR = { openDay: 3, from: 20, to: 21, ahead: 10 }; // 和 src/sea/config/war.json 一样，测试会查
export const dayNo = (t) => Math.floor((t - OFF) / DAY);
/** 赛季第几天：server.json 里最近一次开季算起 */
export const warDay = (srv, d) => d - Math.max(srv.openDay, ...Object.values(srv.starts || {}).filter((x) => x <= d)) + 1;
/** 现在该干什么 → { wait 毫秒, body } 或 null（今晚不发） */
export function plan(t) {
  const s = dayNo(t) * DAY + OFF, at = s + WAR.from * 3600000 - WAR.ahead * MIN, start = s + WAR.from * 3600000, end = s + WAR.to * 3600000;
  if (t < at - 100 * MIN || t > end - 15 * MIN) return null;
  return { wait: Math.max(0, at - t), body: t < start ? '城战 20:00 开打，准备派舰队吧！' : '城战打起来了，21:00 结束！' };
}
/** RFC 8291 aes128gcm 加密 */
export function encrypt(sub, text, eph = crypto.createECDH('prime256v1'), salt = crypto.randomBytes(16)) {
  const ua = un(sub.keys.p256dh), as = eph.getPublicKey(), hk = (ikm, s, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
  const ikm = hk(eph.computeSecret(ua), un(sub.keys.auth), Buffer.concat([Buffer.from('WebPush: info\0'), ua, as]), 32), c = crypto.createCipheriv('aes-128-gcm', hk(ikm, salt, 'Content-Encoding: aes128gcm\0', 16), hk(ikm, salt, 'Content-Encoding: nonce\0', 12));
  const head = Buffer.alloc(21); salt.copy(head); head.writeUInt32BE(4096, 16); head[20] = as.length;
  return Buffer.concat([head, as, c.update(Buffer.concat([Buffer.from(text), Buffer.from([2])])), c.final(), c.getAuthTag()]);
}
/** VAPID 签名（RFC 8292） */
export function vapid(endpoint, pem, now = Date.now()) {
  const k = crypto.createPrivateKey(pem), j = crypto.createPublicKey(k).export({ format: 'jwk' }), pub = Buffer.concat([Buffer.from([4]), un(j.x), un(j.y)]);
  const h = b64u('{"typ":"JWT","alg":"ES256"}') + '.' + b64u(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(now / 1000) + 12 * 3600, sub: 'https://xiongcz0407-netizen.github.io/nongchang/' }));
  return { pub: b64u(pub), auth: `vapid t=${h}.${b64u(crypto.sign('sha256', Buffer.from(h), { key: k, dsaEncoding: 'ieee-p1363' }))}, k=${b64u(pub)}` };
}
/** 只发给苹果的推送服务，别的地址不碰 */
export const okSub = (x) => { try { const u = new URL(x.sub.endpoint); return u.protocol === 'https:' && u.hostname.endsWith('.push.apple.com') && !!x.sub.keys.p256dh && !!x.sub.keys.auth; } catch { return false; } };
export async function sendOne(x, msg, pem, f = fetch) {
  const eph = crypto.createECDH('prime256v1'); eph.generateKeys();
  const r = await f(x.sub.endpoint, { method: 'POST', headers: { Authorization: vapid(x.sub.endpoint, pem).auth, 'Content-Encoding': 'aes128gcm', 'Content-Type': 'application/octet-stream', TTL: '2400', Urgency: 'high' }, body: encrypt(x.sub, JSON.stringify(msg), eph) });
  return r.status;
}
/** 云端存档的读写：用游戏包里已经有的那把（和游戏自己读写存档一样） */
export function cloud(root, f = fetch) {
  const { dir } = JSON.parse(fs.readFileSync(`${root}/version.json`, 'utf8')), js = fs.readFileSync(`${root}/${dir}/src/boot.js`, 'utf8'), k = /\bk:\s*"([^"]{100,})"/.exec(js)?.[1]; if (!k) throw new Error('包里没有云端存档的钥匙');
  const tok = Buffer.from([...k].reverse().join(''), 'base64').toString(), base = 'https://api.github.com/repos/xiongcz0407-netizen/Saves/contents/shuizhongdao/try/';
  const req = async (method, p, body) => { const r = await f(base + p, { method, headers: { Authorization: 'Bearer ' + tok, Accept: 'application/vnd.github+json', 'User-Agent': 'war-push' }, body: body && JSON.stringify(body) }); if (r.status === 404) return null; if (!r.ok) throw new Error(`云端 ${method} ${r.status}`); return r.json(); };
  const get = async (p) => { const j = await req('GET', p); return j && { j: JSON.parse(Buffer.from(j.content, 'base64').toString()), sha: j.sha }; };
  return { get, list: async (p) => (await req('GET', p)) || [], put: (p, o, sha) => req('PUT', p, { message: 'push', content: Buffer.from(JSON.stringify(o)).toString('base64'), ...(sha ? { sha } : {}) }), del: (p, sha) => req('DELETE', p, { message: 'push', sha }) };
}
export async function run({ root, pem, test = false, now = Date.now, sleep = (n) => new Promise((r) => setTimeout(r, n)), f = fetch, log = console.log }) {
  if (!pem || !fs.existsSync(`${root}/push.json`)) { if (test) throw new Error('还没弄钥匙：先跑一次 key.sh，再把钥匙贴进 Secrets 的 PUSH_KEY'); log('钥匙还没弄好，不发'); return 0; }
  const want = JSON.parse(fs.readFileSync(`${root}/push.json`, 'utf8')).key; if (vapid('https://web.push.apple.com/', pem).pub !== want) throw new Error('PUSH_KEY 和 push.json 不是同一对，重新跑一次「key.sh」');
  const C = cloud(root, f); let body = '测试通知，看到就是好了。';
  if (!test) {
    const p = plan(now()); if (!p) { log('不在时间里，不发'); return 0; }
    const d = dayNo(now()), srv = (await C.get('server.json'))?.j; if (!srv || warDay(srv, d) < WAR.openDay) { log('今晚没有城战'); return 0; }
    const done = await C.get('push_sent.json'); if (done?.j.day === d) { log('今晚发过了'); return 0; }
    log(`等 ${Math.round(p.wait / MIN)} 分钟`); await sleep(p.wait); await C.put('push_sent.json', { day: d }, done?.sha); body = plan(now())?.body || p.body; // 先记下来再发，免得发两遍
  }
  const n = { ok: 0, gone: 0, bad: 0 };
  for (const e of (await C.list('push')).filter((x) => x.type === 'file')) {
    try { const x = await C.get(`push/${e.name}`); if (!x || !okSub(x.j)) { n.bad++; continue; } const st = await sendOne(x.j, { title: '疯了水中岛', body }, pem, f); if (st >= 200 && st < 300) n.ok++; else if (st === 404 || st === 410) { n.gone++; await C.del(`push/${e.name}`, x.sha); } else { n.bad++; log(`苹果回了 ${st}`); } } catch (err) { n.bad++; log('有一台没发成'); }
  }
  log(`发到 ${n.ok} 台，关掉的 ${n.gone} 台，没发成 ${n.bad} 台`); return n;
}
if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) run({ root: process.cwd(), pem: process.env.PUSH_KEY, test: process.env.TEST === 'true' }).catch((e) => { console.error(e.message); process.exit(1); });
