// 设计15 热闹感（V1.2，15-01）：全服跑马灯、路过的访客、今天来访人数、世界频道、4 个全服排行、推荐好友、AI 好友。
// 规矩：AI 玩家用第 9 批的世界 AI（world.js 的名字 / 头像 / 等级 / 阵容 / 农场），跟真人一样、不加标记；
//       全部按「世界种子 + 时间」算（两台手机看到的一样），不碰网络。真人的事从世界动作文件来（type: 'feed' / 'wchat'，worldsim 的钩子收进 st.feed / st.wchat）。
//       还没进世界（16 级前）的人看「大厅」：固定的 lobby 世界（种子固定、开服日 crowd.lobbyDay），AI 一样。
// 存档 s.crowd = { out: [待发的大事], pass: { at（路过访客算到哪）}, today: { day, n }, ask: { uid: 发请求的时间 } }
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo } from './gacha.js';
import { R, strSeed, makeWorld, worldDay, aiNames, aiLv, aiList, aiPlayer, allianceIds, allianceOf, parseAiUid, aiType } from './world.js';
import { inPool, curSeason } from './gacha.js';
import { onAction } from './worldsim.js';
import { settleInbox } from './visit.js';
import { settlePlot, needsWater } from './farm.js';
import { isFriend, isFull, addFriend, markSent } from './friends.js';
import { hasFeature } from './level.js';
import { neighborRow } from './neighbors.js';

const C = () => cfg.crowd;
const H = 3600e3, MIN = 60e3;
const pick = (r, a) => a[Math.floor(r() * a.length)];
const ib = (r, [a, b]) => a + Math.floor(r() * (b - a + 1));
export const cst = (s) => { const x = s.crowd || (s.crowd = {}); x.out ||= []; x.pass ||= { at: 0 }; x.today ||= { day: 0, n: 0 }; x.ask ||= {}; return x; };

// ---------- 用哪个世界 ----------
let lobby = null;
/** 有世界用自己的世界，没有用大厅（大家一样） */
export function feedWorld(s) {
  if (s && s.world && s.world.id) return s.world;
  if (!lobby || lobby._cfg !== C()) { const [y, m, d] = C().lobbyDay.split('-').map(Number); lobby = { ...makeWorld('lobby', Date.UTC(y, m - 1, d, 4)), _cfg: C() }; }
  return lobby;
}
/** 北京时间这个小时有多热闹（0～1） */
export const heat = (t) => C().heat[Math.floor(((t / H) + cfg.gacha.dayOffsetH) % 24 + 24) % 24];
const wd = (w, t) => Math.max(0, worldDay(w, t));
const ALL = () => allianceIds().flatMap((a) => Array.from({ length: cfg.world.allianceSize }, (_, i) => [a, i]));
const aiName = (w, a, i) => aiNames(w)[`${a}:${i}`];
/** AI 按等级大概打到第几关（照 econsim25 曲线插值） */
export function stageOfLv(lv) {
  const T = C().rank.stageByLv; if (lv <= T[0][0]) return T[0][1];
  for (let k = 1; k < T.length; k++) if (lv <= T[k][0]) { const [a, x] = T[k - 1], [b, y] = T[k]; return Math.round(x + (y - x) * (lv - a) / (b - a)); }
  return T.at(-1)[1];
}
/** 验收 15-02：AI 打到第几关 = 照真人曲线（开服第 d 天 → 玩家第 d + dayOffset 天）× 勤快 / 一般 / 佛系 × ±3%（关卡榜、跑马灯「整百关」都用这个） */
export function aiStage(w, a, i, d) {
  const RK = C().rank, T = RK.stageByDay, x = Math.max(0, d) + RK.dayOffset; let v = T.at(-1)[1];
  if (x <= T[0][0]) v = T[0][1]; else for (let k = 1; k < T.length; k++) if (x <= T[k][0]) { const [a0, y0] = T[k - 1], [a1, y1] = T[k]; v = y0 + (y1 - y0) * (x - a0) / (a1 - a0); break; }
  const r = R(w.seed, 94, strSeed(a), i, Math.max(0, d)); return Math.max(1, Math.round(v * (RK.typeMul[aiType(w, a, i)] || 1) * (1 + (r() * 2 - 1) * RK.jitter)));
}
/** 本赛季普通卡池里的传说+（AI 抽卡只出这些） */
const poolS = () => cfg.heroes.filter((h) => h.q === 'S' && inPool(h));
/** 这一天（北京时间）哪几格是「特别的」（超凡 / 首充）：最多 perDay[1] 格 → Map(格号 → 种类) */
const specialCache = new Map();
function specialSlots(w, day) {
  const key = w.seed + '|' + day; if (specialCache.has(key)) return specialCache.get(key);
  const SP = C().marquee.special, slot = C().marquee.slotS * 1000, r = R(w.seed, 99, day), n = ib(r, SP.perDay), out = new Map();
  const d0 = day * 86400e3 - cfg.gacha.dayOffsetH * H;
  for (let j = 0; j < n; j++) {
    const t = d0 + (SP.hours[0] + r() * (SP.hours[1] - SP.hours[0])) * H; let x = r() * SP.kinds.reduce((q, z) => q + z.w, 0), kind = SP.kinds[0].k; for (const z of SP.kinds) { x -= z.w; if (x < 0) { kind = z.k; break; } }
    out.set(Math.floor(t / slot), kind);
  }
  if (specialCache.size > 50) specialCache.clear(); specialCache.set(key, out); return out;
}
const alName = (a) => allianceOf(a)?.name || '';
const cityName = (id) => cfg.world.cities.find((c) => c.id === id)?.name || '';

// ---------- 一、跑马灯 ----------
/** 第 k 格（slotS 秒一格）的 AI 大事，没有就 null。名字按格号分组：同组每 nameGapMin 分钟才轮到一次 → 同一个名字 10 分钟内不重复 */
export function aiEvent(w, k) {
  const M = C().marquee, t0 = k * M.slotS * 1000, r = R(w.seed, 91, k);
  if (r() >= M.p * heat(t0)) return null;
  const t = t0 + Math.floor(r() * M.jitterS * 1000), groups = Math.round(M.nameGapMin * 60 / M.slotS) + 1, all = ALL(); // +1 格：抖动最多 jitterS 秒也不会不到 10 分钟
  const mine = all.filter((_, j) => j % groups === ((k % groups) + groups) % groups); if (!mine.length) return null;
  const [a, i] = pick(r, mine), name = aiName(w, a, i), lv = aiLv(w, a, i, wd(w, t)), uid = `ai_${a}_${i}`;
  let x = r() * M.kinds.reduce((q, z) => q + z.w, 0), kind = M.kinds[0].k; for (const z of M.kinds) { x -= z.w; if (x < 0) { kind = z.k; break; } }
  const ev = { t, k, uid, name, ai: true, kind, alliance: a };
  const sp = specialSlots(w, dayNo(t0)).get(k);
  if (sp) { // 验收 15-02：特别的（每天全服最多 2 条），只出拿得到的
    const SP = M.special, xs = cfg.heroes.filter((h) => h.q === 'X' && !h.noPool && (h.season || 1) === curSeason());
    const h = sp === 'week' ? cfg.hero[cfg.season.fest.week.hero] : sp === 'wheel' ? (xs.length ? pick(r, xs) : null) : cfg.hero[SP.firstPayHero];
    if (h) return { ...ev, kind: 'gacha', hero: h.id, q: h.q, special: sp, text: sp === 'week' ? `${name} 7 日目标拿到了超凡 ${h.name}！` : sp === 'wheel' ? `${name} 赛季转盘换到了超凡 ${h.name}！` : `${name} 首充拿到了 ${h.name}！` };
  }
  if (kind === 'gacha') {
    const pool = poolS(); if (!pool.length) return null; const h = pick(r, pool); Object.assign(ev, { hero: h.id, q: h.q, text: `${name} 抽到了传说+ ${h.name}！` });
  } else if (kind === 'stage') {
    const n = Math.floor(aiStage(w, a, i, wd(w, t)) / 100) * 100; if (n < 100) return null; Object.assign(ev, { n, text: `${name} 打到了第 ${n} 关` });
  } else if (kind === 'farm') {
    if (lv < 10) return null; Object.assign(ev, { lv, text: `${name} 的农场升到了 ${lv} 级` });
  } else if (kind === 'wboss') {
    const dmg = Math.round(lv ** 2.2 * (100 + r() * 120) / 1000) * 1000; Object.assign(ev, { dmg, text: `${alName(a)} 的 ${name} 世界 BOSS 打出 ${fmtWan(dmg)}` });
  } else if (kind === 'city') {
    const g = ((k % groups) + groups) % groups, als = allianceIds(); if (wd(w, t) < cfg.world.peaceDays || g >= als.length) return null; // 联盟名也算名字：每个联盟只在自己那一组格子里出
    const aa = als[g], c = pick(r, cfg.world.cities.filter((z) => z.kind !== 'castle')); Object.assign(ev, { uid: 'al_' + aa, name: alName(aa), alliance: aa, city: c.id, text: `${alName(aa)} 拿下了 ${c.name}` });
  }
  return ev;
}
const fmtWan = (n) => (n >= 1e4 ? `${Math.round(n / 1e4)} 万` : String(n));
/** 真人的大事（世界结算收进 st.feed 的）→ 跑马灯的样子 */
export function realEvent(a) {
  const name = a.name || '', base = { t: a.t, uid: a.uid, name, ai: false, kind: a.kind };
  if (a.kind === 'gacha' && cfg.hero[a.hero]) return { ...base, hero: a.hero, q: a.q, text: `${name} 抽到了${a.q === 'X' ? '超凡' : '传说+'} ${cfg.hero[a.hero].name}！` };
  if (a.kind === 'stage') return { ...base, n: a.n, text: `${name} 打到了第 ${a.n} 关` };
  if (a.kind === 'farm') return { ...base, lv: a.lv, text: `${name} 的农场升到了 ${a.lv} 级` };
  if (a.kind === 'city') return { ...base, uid: 'al_' + a.alliance, name: alName(a.alliance), city: a.city, text: `${alName(a.alliance)} 拿下了 ${cityName(a.city)}` };
  if (a.kind === 'wboss') return { ...base, dmg: a.dmg, text: `${name} 世界 BOSS 打出 ${fmtWan(a.dmg)}` };
  return null;
}
/** 跑马灯：t 往前 minutes 分钟里的大事（AI + 真人），新的在前，最多 n 条；同一个名字 10 分钟内只留最新那条。
 *  st = 世界结算结果（worldNow.st，没有传 null）。画面每 20～40 秒拿第一条没播过的 */
export function marquee(s, t, st = null, n = C().marquee.keep, minutes = 15) {
  const w = feedWorld(s), M = C().marquee, k1 = Math.floor(t / (M.slotS * 1000)), k0 = Math.floor((t - minutes * MIN) / (M.slotS * 1000));
  const evs = [];
  for (let k = k1; k >= k0; k--) { const e = aiEvent(w, k); if (e && e.t <= t) evs.push(e); }
  for (const a of (st && st.feed) || []) if (a.t <= t && a.t > t - minutes * MIN) { const e = realEvent(a); if (e) evs.push(e); }
  evs.sort((x, y) => y.t - x.t);
  const last = new Map(), out = []; // 同名 10 分钟内只留最新那条（真人的大事一定上，不去重）
  for (const e of evs) { if (e.ai) { const p = last.get(e.name); if (p != null && p - e.t < M.nameGapMin * MIN) continue; last.set(e.name, e.t); } out.push(e); if (out.length >= n) break; }
  return out;
}
/** 名片（点跑马灯 / 排行 / 推荐）：AI 算出来；真人传 real 名单 */
export function card(s, uid, t, real = []) {
  const w = feedWorld(s);
  if (String(uid).startsWith('ai_') && parseAiUid(uid)) { const ai = aiPlayer(w, uid, wd(w, t), { realNames: real.map((x) => x.name) }); return ai && { uid, ai: true, name: ai.name, face: ai.face, lv: ai.lv, power: ai.power, alliance: ai.alliance, allianceName: alName(ai.alliance), farm: ai.farm }; }
  const r = real.find((x) => x.uk === uid); return r ? { uid, ai: false, name: r.name, face: r.face || 0, lv: r.lv, power: r.power, alliance: cfg.world.realAlliance, allianceName: alName(cfg.world.realAlliance) } : null;
}

// 自己的大事 → 待发（save/world.js 发成世界动作 type: 'feed'）
export function attachCrowd(getS, now) {
  bus.on('gacha', (e) => { const s = getS(); if (!s) return; for (const r of e.results || []) { const q = r.q || cfg.hero[r.hero]?.q; if (q === 'X' || q === 'S') pushOut(s, { kind: 'gacha', hero: r.hero, q }, now()); } });
  bus.on('battle', (e) => { const s = getS(); if (s && e.win && e.first && typeof e.n === 'number' && e.n % 100 === 0) pushOut(s, { kind: 'stage', n: e.n }, now()); });
  bus.on('wboss', (e) => { const s = getS(); if (s && e.newBest && e.dmg >= 1e5) pushOut(s, { kind: 'wboss', dmg: Math.round(e.dmg) }, now()); });
  bus.on('levelUp', (e) => { const s = getS(); if (s && e.lv >= 10 && e.lv % 5 === 0) pushOut(s, { kind: 'farm', lv: e.lv }, now()); });
}
export function pushOut(s, x, t) { const o = cst(s).out; o.push({ type: 'feed', ...x, t }); if (o.length > 20) o.splice(0, o.length - 20); }
/** 要发的（发成功一条 markFeedPosted 一条） */
export const feedActs = (s) => cst(s).out.slice();
export function markFeedPosted(s, a) { const o = cst(s).out, i = o.findIndex((x) => x.t === a.t && x.kind === a.kind); if (i >= 0) o.splice(i, 1); }

// 世界结算：真人的大事、世界频道发言收进 st.feed / st.wchat（谁算都一样）
const KEEP_FEED = 200;
onAction('feed', (st, a, ctx) => {
  if (!['gacha', 'stage', 'farm', 'wboss'].includes(a.kind)) return;
  const who = ctx.who(a.uid); st.feed ||= [];
  st.feed.push({ t: a.t, uid: a.uid, name: (who && who.name) || '', kind: a.kind, hero: a.hero, q: a.q, n: a.n, lv: a.lv, dmg: a.dmg });
  if (st.feed.length > KEEP_FEED) st.feed.splice(0, st.feed.length - KEEP_FEED);
});
onAction('wchat', (st, a, ctx) => {
  const text = [...String(a.text || '')].slice(0, C().wchat.max).join('').trim(); if (!text) return;
  const who = ctx.who(a.uid); st.wchat ||= [];
  st.wchat.push({ t: a.t, uid: a.uid, name: (who && who.name) || a.name || '', text });
  if (st.wchat.length > C().wchat.keep) st.wchat.splice(0, st.wchat.length - C().wchat.keep);
});

// ---------- 二、路过的访客 + 今天来访人数 ----------
/** 第 h 个小时（t/1 小时）里来的路过访客：[{ t, uid, name, acts:['water'|'like'|'msg'] }] */
export function passersInHour(s, w, h) {
  const V = C().visitors, base = strSeed(String(s.gid || s.name || 'nc')), r = R(w.seed, 92, base, h);
  const n = Math.max(1, Math.round(ib(r, V.perH) * heat(h * H))), all = ALL(), out = [];
  for (let k = 0; k < n; k++) {
    const [a, i] = pick(r, all), t = h * H + Math.floor(r() * H), acts = [];
    for (const [act, p] of Object.entries(V.acts)) if (r() < p) acts.push(act);
    if (!acts.length) acts.push('like');
    out.push({ t, uid: `ai_${a}_${i}`, name: aiName(w, a, i), acts, mi: Math.floor(r() * 1e6) });
  }
  return out.sort((x, y) => x.t - y.t);
}
/** 从上次算到 t：路过的访客来过（离线回来最多补 catchUp 个），走 settleInbox 进「谁来过」。好友开放（8 级）才有 */
export function settlePassers(s, t) {
  const x = cst(s); if (!hasFeature(s, 'friends')) { x.pass.at = t; return []; }
  if (!x.pass.at) { x.pass.at = t; return []; }
  const w = feedWorld(s), V = C().visitors, list = [];
  for (let h = Math.floor(x.pass.at / H); h <= Math.floor(t / H); h++) for (const p of passersInHour(s, w, h)) if (p.t > x.pass.at && p.t <= t) list.push(p);
  x.pass.at = t;
  const use = list.slice(-V.catchUp); if (!use.length) return [];
  const msgs = use.map((p) => {
    const acts = [];
    for (const a of p.acts) {
      if (a === 'water') { const q = s.plots.find((pl) => { if (!pl.crop) return false; const c = { ...pl }; if (c.at <= p.t) settlePlot(c, p.t); return needsWater(c) && c.plantedAt <= p.t; }); if (q) acts.push({ type: 'water', t: p.t, plotId: q.id, plantedAt: q.plantedAt, waterIdx: q.waterDone }); }
      else if (a === 'like') acts.push({ type: 'like', t: p.t });
      else if (a === 'msg') acts.push({ type: 'msg', t: p.t, msg: cfg.social.visit.presets[p.mi % cfg.social.visit.presets.length] });
    }
    if (!acts.length) acts.push({ type: 'like', t: p.t });
    return { from: p.uid, name: p.name, t: p.t, acts };
  });
  return settleInbox(s, msgs, t);
}
/** 「今天 N 人来过」：今天（北京时间）「谁来过」里的人数（同一个人算一次） */
export function todayVisitors(s, t) {
  const d = dayNo(t); return new Set((s.visitors || []).filter((v) => dayNo(v.t) === d).map((v) => v.uk)).size;
}

// ---------- 三、世界频道 + 全服排行 ----------
/** 世界频道：AI 每小时 10～30 句 + 真人（st.wchat）+ 大事（系统消息），按时间，最近 n 条 */
export function worldChat(s, t, st = null, n = 60, hours = 3) {
  const w = feedWorld(s), WC = C().wchat, all = ALL(), out = [];
  for (let h = Math.floor(t / H) - hours; h <= Math.floor(t / H); h++) {
    const r = R(w.seed, 93, h), k = Math.max(1, Math.round(ib(r, WC.perH) * heat(h * H)));
    for (let j = 0; j < k; j++) { const [a, i] = pick(r, all), tt = h * H + Math.floor(r() * H), line = WC.lines[Math.floor(r() * WC.lines.length)]; if (tt <= t) out.push({ t: tt, uid: `ai_${a}_${i}`, name: aiName(w, a, i), face: R(w.seed, 16, strSeed(a), i)() * cfg.world.ai.faces | 0, text: line }); }
  }
  for (const m of (st && st.wchat) || []) if (m.t <= t) out.push({ ...m });
  for (const e of marquee(s, t, st, 40, hours * 60)) if (!e.ai || e.q === 'X' || e.kind === 'city' || (e.kind === 'stage' && e.n % 500 === 0)) out.push({ t: e.t, uid: 'sys', sys: true, name: '', text: e.text }); // 系统消息只放真人的大事和 AI 里最大的（超凡、拿城、每 500 关）
  return out.sort((x, y) => x.t - y.t).slice(-n);
}
/** 发一句世界频道（20 字）→ 世界动作（save/world.js postAction） */
export function wchatAct(text, t) { const x = [...String(text || '').replace(/[\r\n\t]+/g, ' ').trim()].slice(0, C().wchat.max).join(''); return x ? { type: 'wchat', text: x, t } : null; }

const rankCache = new Map();
/** 全服排行（北京时间每天 0 点更新：按「今天」算，一天里不变）：
 *  boards = { stage, power, farm, arena }，每个 [{ rank, uid, name, face, lv, v, ai, me }] 前 top 名；mine = { stage: 名次 | null … }
 *  real = 真人名片 [{ uk, name, face, lv, power, pub: { best, arena } }]（世界名单，带自己）；myUk = 自己 */
export function boards(s, t, real = [], myUk = null) {
  const w = feedWorld(s), d = dayNo(t), key = `${w.seed}|${d}|${real.map((x) => x.uk + ':' + x.lv + ':' + x.power).join(',')}`;
  let rows = rankCache.get(key);
  if (!rows) {
    const day0 = d * 86400e3 - cfg.gacha.dayOffsetH * H, RK = C().rank, ais = [];
    const worlds = [w, ...Array.from({ length: RK.extraWorlds }, (_, k) => ({ id: 'srv' + k, seed: strSeed('world|srv' + k + '|' + w.seed), openDay: w.openDay }))]; // 别的服：同一天开的（验收 15-02：关卡榜要跟真人曲线对上）
    const ref = Math.max(0, ...real.map((x) => x.power || 0));
    for (const ww of worlds) for (const ai of aiList(ww, wd(ww, day0), ww === w ? real : [], ref)) {
      const r = R(ww.seed, 94, strSeed(ai.uid));
      ais.push({ uid: ww === w ? ai.uid : `${ai.uid}_${ww.id}`, ai: true, name: ai.name, face: ai.face, lv: ai.lv, power: ai.power, stage: aiStage(ww, ai.alliance, ai.i, wd(ww, day0)), arena: Math.round(RK.arenaBase + RK.arenaPerLv * ai.lv + (r() * 2 - 1) * RK.arenaJitter) });
    }
    const hum = real.map((x) => ({ uid: x.uk, ai: false, name: x.name, face: x.face || 0, lv: x.lv || 1, power: x.power || 0, stage: x.pub?.best || 0, arena: x.pub?.arena?.score || RK.arenaBase }));
    rows = [...ais, ...hum]; rankCache.clear(); rankCache.set(key, rows);
  }
  const by = { stage: 'stage', power: 'power', farm: 'lv', arena: 'arena' }, out = {}, mine = {};
  for (const [b, f] of Object.entries(by)) {
    const sorted = rows.slice().sort((x, y) => y[f] - x[f] || (x.ai - y.ai) || (x.uid < y.uid ? -1 : 1)); // 一样的真人排前面
    const i = myUk ? sorted.findIndex((x) => x.uid === myUk) : -1; mine[b] = i >= 0 ? i + 1 : null;
    out[b] = sorted.slice(0, C().rank.top).map((x, k) => ({ rank: k + 1, uid: x.uid, name: x.name, face: x.face, lv: x.lv, v: x[f], ai: x.ai, me: x.uid === myUk }));
  }
  return { day: d, boards: out, mine, total: rows.length };
}

// ---------- 四、推荐好友 + AI 好友 ----------
/** 「最近活跃 N 分钟前」：AI 按作息（白天晚上活跃；凌晨 1～7 点显示从 0:30 左右起算的小时数） */
export function activeAgo(uid, t) {
  const bj = Math.floor(((t / H) + cfg.gacha.dayOffsetH) % 24 + 24) % 24, r = R(strSeed(uid), 95, Math.floor(t / H));
  if (bj >= 1 && bj < 7) return Math.round((bj - 0.5 + r() * 0.5) * 60);
  return 1 + Math.floor(r() * 50);
}
/** 推荐列表：世界 AI（不是好友、没发过请求）+ 还不是好友的真人，20～30 个；每行 { uid, ai, name, face, lv, ago（分钟） } */
export function recommend(s, t, real = [], myUk = null) {
  const w = feedWorld(s), d = dayNo(t), r = R(w.seed, 96, strSeed(String(s.gid || s.name || '')), d), n = ib(r, C().recommend.n), names = aiNames(w, real.map((x) => x.name));
  const skip = (uk) => uk === myUk || isFriend(s, uk) || s.friends.sent.includes(uk);
  const hum = real.filter((x) => !skip(x.uk)).map((x) => ({ uid: x.uk, ai: false, name: x.name, face: x.face || 0, lv: x.lv || 1, ago: Math.max(1, Math.round((t - (x.t || t)) / MIN)) }));
  const pool = ALL().map(([a, i]) => `ai_${a}_${i}`).filter((u) => !skip(u));
  const ais = []; while (ais.length + hum.length < n && pool.length) { const u = pool.splice(Math.floor(r() * pool.length), 1)[0], p = parseAiUid(u); ais.push({ uid: u, ai: true, name: names[`${p.a}:${p.i}`], face: R(w.seed, 16, strSeed(p.a), p.i)() * cfg.world.ai.faces | 0, lv: aiLv(w, p.a, p.i, wd(w, t)), ago: activeAgo(u, t) }); }
  return [...hum, ...ais].slice(0, n);
}
/** 加 AI 好友（不走云端）：记下发请求的时间；1～30 分钟后 settleAiFriends 同意（10% 不理） → { ok } ；reason：lv / friend / full / sent / bad */
export function askAiFriend(s, uid, t) {
  if (!parseAiUid(uid)) return { ok: false, reason: 'bad' };
  if (s.lv < 8) return { ok: false, reason: 'lv' };
  if (isFriend(s, uid)) return { ok: false, reason: 'friend' };
  if (isFull(s)) return { ok: false, reason: 'full' };
  if (s.friends.sent.includes(uid)) return { ok: false, reason: 'sent' };
  const c = card(s, uid, t); if (!c) return { ok: false, reason: 'bad' };
  markSent(s, uid, { name: c.name, lv: c.lv, farm: c.farm }); cst(s).ask[uid] = t;
  return { ok: true };
}
/** AI 回不回、什么时候回（按种子）→ 同意的时间，或 null（不理） */
export function aiAcceptAt(uid, askT) {
  const A = C().aiFriend, r = R(strSeed(uid), 97, Math.floor(askT / MIN));
  if (r() < A.ignore) return null; return askT + Math.round((A.acceptMin[0] + r() * (A.acceptMin[1] - A.acceptMin[0])) * MIN);
}
/** 到点的 AI 请求变好友；好友也加进 s.neighbors（fr: true）——跟邻居一样来串门、喂饭、借英雄、能去它家。返回新加的 uid */
export function settleAiFriends(s, t) {
  const x = cst(s), out = [];
  for (const [uid, at] of Object.entries(x.ask)) {
    const ok = aiAcceptAt(uid, at); if (ok == null) { if (t - at > 3 * H) delete x.ask[uid]; continue; } // 不理：过 3 小时可以再发
    if (ok > t) continue;
    delete x.ask[uid];
    if (isFriend(s, uid) || isFull(s) || !s.friends.sent.includes(uid)) continue;
    const c = card(s, uid, ok); if (!c) continue;
    addFriend(s, uid, { name: c.name, lv: c.lv, farm: c.farm });
    const w = feedWorld(s), ai = aiPlayer(w, uid, wd(w, ok));
    if (!s.neighbors.some((n) => n.id === uid)) s.neighbors.push({ id: uid, fr: true, seed: ai.seed >>> 0, name: c.name, farm: c.farm, face: c.face, lvOffset: Math.max(-3, Math.min(5, c.lv - s.lv)), ni: 0, fi: 0, lastVisit: ok, nextVisit: ok + 2 * H, likeMe: 0, wet: { day: 0, plots: [] } });
    bus.emit('aiFriend', { uid, name: c.name }); out.push(uid);
  }
  for (const uid of [...s.friends.sent]) if (uid.startsWith('ai_') && parseAiUid(uid) && !(uid in x.ask) && !isFriend(s, uid)) { const i = s.friends.sent.indexOf(uid); s.friends.sent.splice(i, 1); } // 不理的从「发过」里拿掉
  return out;
}
/** 删 AI 好友（本机）：好友和串门的那条一起删 */
export function removeAiFriend(s, uid) {
  s.friends.list = s.friends.list.filter((x) => x !== uid); s.friends.sent = s.friends.sent.filter((x) => x !== uid);
  if (s.friends.info) delete s.friends.info[uid]; s.neighbors = s.neighbors.filter((n) => !(n.fr && n.id === uid)); return { ok: true };
}
/** 好友页里 AI 好友那几行（跟真人好友 pub 一样的格子）：[{ uk, name, ai: true, pub: { lv, farm, dry, ripe, hungry } }] */
export function aiFriendRows(s, t) {
  return s.neighbors.filter((n) => n.fr && isFriend(s, n.id)).map((n) => { const r = neighborRow(s, n, t); return { uk: n.id, name: n.name, ai: true, face: n.face, pub: { ...r.pub, farm: n.farm } }; });
}
