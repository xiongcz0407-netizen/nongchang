// 热闹感（设计15）画面用的数据口（开发2，16-01）。开发1 的 15-01 交了以后用 setLivelySource({...}) 换成真的（只换给了的那几个函数）；
// 没交之前用这里的假数据：全部按「种子 + 时间」算（两台手机一样），AI 用世界 AI（world.js 的名字、头像、阵容），还没进世界的用一个假世界。
// 每个函数的形状就是给开发1 的接口约定（见 设计/疯狂农场主_第16-01项_结果.md「给开发1」）。
import { cfg } from '../core/config.js';
import * as WD from '../core/world.js';
import { worldNow } from '../save/world.js';

const MIN = 60e3, H = 3600e3;
const bjHour = (t) => Math.floor((t + 8 * H) / H) % 24;
const bjDay = (t) => Math.floor((t + 8 * H) / 86400e3);
const me = (s) => s.uk || s.name || 'me';
const fakeWorld = (s) => s.world || worldNow.world || { id: 'lively', seed: WD.strSeed('lively|' + me(s)), openDay: bjDay(Date.now()) - 6 };
const aiCache = { key: '', list: [] };
/** 世界 AI 名单（缓存一天） */
export function ais(s, t) {
  const w = fakeWorld(s), d = WD.worldDay(w, t), key = w.seed + '|' + d;
  if (aiCache.key !== key) { aiCache.key = key; aiCache.list = WD.aiList(w, d, worldNow.real || []).map((a) => ({ ...a, ai: true })); }
  return aiCache.list;
}
const pick = (r, arr) => arr[Math.floor(r() * arr.length) % arr.length];
/** 时段热度：北京时间 19～23 点最热闹，凌晨很少 */
const heat = (t) => { const h = bjHour(t); return h >= 19 && h <= 23 ? 1 : h >= 8 && h < 19 ? 0.55 : h >= 1 && h < 7 ? 0.08 : 0.3; };
const REALM_NAME = () => Object.fromEntries((cfg.world?.alliances || []).map((a) => [a.id, a.name]));
const heroName = (id) => cfg.hero[id]?.name || id;

const fake = {
  /** 跑马灯 / 世界频道的大事，最近 n 分钟，新的在前：[{ id, t, text, uid, name, kind }] */
  feed(s, t, mins = 90) {
    const w = fakeWorld(s), list = ais(s, t), out = [], lastSeen = new Map();
    const tops = cfg.heroes.filter((h) => h.q === 'X' || h.q === 'S'), cities = cfg.world?.cities || [], RN = REALM_NAME();
    const slot = 2 * MIN, s0 = Math.floor((t - mins * MIN) / slot), s1 = Math.floor(t / slot);
    for (let k = s0; k <= s1; k++) {
      const st = k * slot, r = WD.R(w.seed, 77, k);
      if (r() > 0.85 * heat(st)) continue;
      const at = st + Math.floor(r() * slot); if (at > t) continue;
      const a = pick(r, list); if (!a) continue;
      if (lastSeen.has(a.uid) && at - lastSeen.get(a.uid) < 10 * MIN) continue; // 同一个名字 10 分钟内不重复
      lastSeen.set(a.uid, at);
      const kind = pick(r, ['pull', 'pull', 'stage', 'stage', 'lv', 'city', 'wboss']);
      let text;
      if (kind === 'pull') { const x = r() < 0.25 ? tops.filter((h) => h.q === 'X') : tops.filter((h) => h.q === 'S'); const h = pick(r, x.length ? x : tops); text = `${a.name} 抽到了${h.q === 'X' ? '超凡' : '传说+'} ${heroName(h.id)}！`; }
      else if (kind === 'stage') text = `${a.name} 打到了第 ${Math.max(1, Math.round((a.lv * 9 + r() * 60) / 100)) * 100} 关`;
      else if (kind === 'lv') text = `${a.name} 的农场升到了 ${a.lv} 级`;
      else if (kind === 'city') { const c = pick(r, cities); text = `${RN[a.alliance] || a.alliance} 拿下了 ${c?.name || '石桥村'}`; }
      else text = `${RN[a.alliance] || ''} 的 ${a.name} 世界 BOSS 打出 ${Math.round(40 + r() * 160)} 万`;
      out.push({ id: `f${k}`, t: at, text, uid: a.uid, name: a.name, kind });
    }
    return out.concat(localFeed).sort((x, y) => y.t - x.t);
  },
  /** 农场上的路过访客（这一刻在场的 + 今天来过的）：[{ uid, name, face, hero, act: water|like|msg, msg, plot, at, dur }] */
  visitors(s, t, from = t - 26 * H) {
    const w = fakeWorld(s), list = ais(s, t), out = [], msgs = cfg.social?.msgs || cfg.world?.chat || ['来浇水啦'];
    for (let h = Math.floor(from / H); h <= Math.floor(t / H); h++) {
      const r = WD.R(w.seed, 91, WD.strSeed(me(s)), h), n = 2 + Math.floor(r() * 4 * Math.max(0.3, heat(h * H)));
      for (let i = 0; i < n; i++) {
        const at = h * H + Math.floor(r() * H), a = pick(r, list), act = pick(r, ['water', 'water', 'like', 'msg']), msg = pick(r, msgs), plot = Math.floor(r() * 12); // 先把随机数都取完（不然 t 不同时后面的人对不上）
        if (at > t || at < from || !a) continue;
        out.push({ uid: a.uid, name: a.name, face: a.face, hero: (a.team && a.team[0] && a.team[0].hero) || 'farmer', act, msg, plot, at, dur: 18e3 });
      }
    }
    return out.sort((x, y) => x.at - y.at);
  },
  /** 今天（北京时间）来过几个人 */
  todayCount(s, t) { const d0 = (bjDay(t) * 86400e3) - 8 * H; return fake.visitors(s, t, d0).length + ((s.visitors || []).filter((v) => v.t >= d0).length || 0); },
  /** 世界频道：[{ t, uid, name, face, text, sys }]，旧到新 */
  worldChat(s, t, mins = 180) {
    const w = fakeWorld(s), list = ais(s, t), L = [...(cfg.world?.chat || []), ...WORLD_LINES], out = [];
    const slot = 3 * MIN;
    for (let k = Math.floor((t - mins * MIN) / slot); k <= Math.floor(t / slot); k++) {
      const r = WD.R(w.seed, 53, k), n = r() < 0.8 * heat(k * slot) ? 1 + (r() < 0.3 ? 1 : 0) : 0;
      for (let i = 0; i < n; i++) { const at = k * slot + Math.floor(r() * slot); if (at > t) continue; const a = pick(r, list); if (a) out.push({ t: at, uid: a.uid, name: a.name, face: a.face, ai: true, text: pick(r, L) }); }
    }
    for (const f of fake.feed(s, t, mins).filter((x) => x.kind !== 'lv' && x.kind !== 'stage').slice(0, 3)) out.push({ t: f.t, sys: true, text: f.text, uid: f.uid });
    return out.concat(localChat).sort((a, b) => a.t - b.t).slice(-80);
  },
  /** 世界频道说一句 → Promise<{ ok }> */
  async sayWorld(s, text, t) { localChat.push({ t, uid: me(s), name: s.name, text: String(text).slice(0, cfg.world?.chatMax || 20) }); return { ok: true }; },
  /** 全服排行：board = stage | power | farm | arena → { rows: [{ rank, uid, name, face, ai, value, alliance }]（前 100）, me: { rank, value } } */
  rank(s, t, board) {
    const list = ais(s, t), myVal = { stage: s.wild?.best || 0, power: Math.round(s._power || 0), farm: s.lv, arena: s.arena?.score || 1000 }[board];
    const val = (a) => board === 'stage' ? Math.round(a.lv * 9.5 + (WD.strSeed(a.uid) % 40)) : board === 'power' ? a.power : board === 'farm' ? a.lv : 1000 + Math.round((a.power / 1000) % 600) + (WD.strSeed(a.uid) % 200);
    const all = list.map((a) => ({ uid: a.uid, name: a.name, face: a.face, ai: true, alliance: a.alliance, value: val(a) }));
    all.push({ uid: me(s), name: s.name || '我', me: true, value: myVal });
    all.sort((a, b) => b.value - a.value);
    all.forEach((x, i) => { x.rank = i + 1; });
    const mine = all.find((x) => x.me);
    return { rows: all.slice(0, 100), me: { rank: mine.rank, value: mine.value }, at: bjDay(t) };
  },
  /** 推荐好友：[{ uid, name, face, lv, ai, ago（ms）, state: none|sent|friend }] */
  recommend(s, t) {
    const w = fakeWorld(s), list = ais(s, t), r = WD.R(w.seed, 33, bjDay(t)), have = new Set((s.friends?.list || []).map((f) => f.uk));
    const pool = list.filter((a) => !have.has(a.uid)).slice(); for (let i = pool.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [pool[i], pool[j]] = [pool[j], pool[i]]; }
    return pool.slice(0, 24).map((a) => { const q = reqs.get(a.uid); return { uid: a.uid, name: a.name, face: a.face, lv: a.lv, ai: true, ago: activeAgo(a.uid, t), state: q ? (t >= q.at ? (q.ignore ? 'sent' : 'friend') : 'sent') : 'none' }; });
  },
  /** 加好友（AI 1～30 分钟后同意，10% 不理） → { ok } */
  addFriend(s, uid, t) { if (reqs.has(uid)) return { ok: false, reason: 'sent' }; const r = WD.R(WD.strSeed(uid), 7, Math.floor(t / MIN)); reqs.set(uid, { at: t + (1 + Math.floor(r() * 30)) * MIN, ignore: r() < 0.1 }); return { ok: true }; },
  /** 名片：{ uid, name, face, lv, power, alliance, farm, ai } */
  card(s, uid, t) { const a = ais(s, t).find((x) => x.uid === uid); if (a) return { uid, name: a.name, face: a.face, lv: a.lv, power: a.power, alliance: a.alliance, farm: a.farm, ai: true, ago: activeAgo(uid, t) }; return uid === me(s) ? { uid, name: s.name, lv: s.lv, power: Math.round(s._power || 0), alliance: s.world?.alliance, me: true } : null; },
  /** 去他家串门的参数（给 goScene('visit', …)） */
  visitParams(s, uid, t) { const w = fakeWorld(s), fs = WD.aiFarm(s, w, uid, t); return fs ? { fs, npc: uid, name: fs.name } : null; },
};
const localFeed = [], localChat = [], reqs = new Map();
/** 「最近活跃」：AI 按作息（白天 / 晚上活跃，凌晨几个小时前） */
function activeAgo(uid, t) { const h = bjHour(t), k = WD.strSeed(uid) % 97; if (h >= 1 && h < 7) return ((h - 0.5) * 60 + k) * MIN; return ((k % 25) + 1) * MIN; }
const WORLD_LINES = ['有人第 200 关过了吗', '北境牛王好帅', '今天又是十连保底', '求一个靠谱的联盟', '世界 BOSS 打法术还是物理？', '城战晚上几点开', '我的玉米卖爆了', '谁家甜品屋几级了', '新人报到！', '竞技场又被打下来了', '守护兽洗出两条攻击', '传说+ 碎片好难攒', '晚上一起打城', '大家都种什么最赚', '挂机一晚上 9 小时满了', '藏品又重复了…', '专武升到 5 级了', '核芯合成出锋芒，开心', '农舍科技先点哪条', '石桥村守军太硬了', '今天活跃宝箱领完', '有没有加好友的', '我去你家浇水啦', '鱼塘满了忘记收', '拾荒车带回好多木头', '第 300 关的 BOSS 怎么打', '蜜蜂姐姐好用吗', '刚升 30 级，专武开了', '稻草人骑士 3 星了', '冲冲冲'];

let src = fake;
/** 开发1 15-01 交了以后调：setLivelySource({ feed, visitors, todayCount, worldChat, sayWorld, rank, recommend, addFriend, card, visitParams }) */
export function setLivelySource(o) { src = { ...fake, ...(o || {}) }; }
export const LV = new Proxy({}, { get: (_, k) => src[k] });
export const _livelyFake = { fake, reset: () => { localFeed.length = 0; localChat.length = 0; reqs.clear(); aiCache.key = ''; } };
