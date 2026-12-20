// 赛季（12-12，设计12A 第八节 3）：一个赛季 28 天（世界开服第 1 天起）。赛季内世界地图归属、城战、资源地、竞技积分、世界 BOSS 排行按赛季算。
// 赛季结束：世界重开（城和资源地归属清空、联盟留着），竞技积分压一半；英雄 / 装备 / 农场 / 农舍科技 / 藏品 / 钻石都不清；
//   按赛季联盟排名（占城数）+ 个人战功发赛季奖励（赛季币、超凡碎片、头像框、称号），先待领（12-13 邮箱接）。
// 赛季转盘：赛季币抽，每 10 抽保底一次超凡碎片 ×10；超凡碎片 60 片换一个当季的超凡英雄。卡池按赛季开英雄（第 2 赛季开 S2…）。
// s.season = { n, pity, spins, reward: 待领 | null }；超凡碎片 = s.res.xShard，赛季币 = s.res.seasonCoin
import { addMail } from './mail.js';
import { cfg } from './config.js';
import { bus } from './events.js';
import { dayNo, setSeason, curSeason, grantHero } from './gacha.js';
import { grant } from './grant.js';
import { arenaSeasonReset } from './arena.js';
import { onDayStart, sysMsg, dayStart } from './worldsim.js';

const S = () => cfg.season.season;
const sst = (s) => s.season || (s.season = { n: 0, pity: 0, spins: 0, reward: null });
/** 开服第 wd 天（0 起）是第几赛季 */
export const seasonOf = (wd) => Math.floor(Math.max(0, wd) / S().days) + 1;
export const seasonNow = (s, t) => (s.world ? seasonOf(dayNo(t) - s.world.openDay) : 1);
/** 赛季还剩几天 */
export const seasonLeftDays = (s, t) => (s.world ? S().days - ((dayNo(t) - s.world.openDay) % S().days) : null);
/** 每分钟 / 进游戏调：赛季变了 → 上个赛季结算（待领）、竞技积分压一半；卡池按赛季 → { changed, reward } */
export function seasonTick(s, t, st = null) {
  const x = sst(s), n = seasonNow(s, t); setSeason(n);
  if (x.n === n) return { changed: false };
  const prev = x.n; x.n = n;
  if (!prev) return { changed: false }; // 第一次：只记下来
  arenaSeasonReset(s);
  const reward = seasonReward(s, st), r = { season: prev, ...reward };
  if (r.frame && !(s.frames || []).includes(r.frame)) (s.frames ||= []).push(r.frame); // 头像框、称号马上给
  if (r.title) (s.titles ||= []).includes(r.title) || s.titles.push(r.title);
  addMail(s, { id: `season_${prev}`, t, title: `第 ${prev} 赛季奖励`, text: `联盟第 ${r.rank} 名，赛季战功也算进去了。`, items: r.give }); // 12-13：发邮件
  bus.emit('seasonEnd', r);
  return { changed: true, reward: r };
}
/** 赛季奖励：联盟按占城数排名 + 个人战功 × 10 赛季币 + 头像框 + 称号 */
export function seasonReward(s, st) {
  const owners = st?.owners || {}, cnt = {};
  for (const a of cfg.world.alliances) cnt[a.id] = 0;
  for (const a of Object.values(owners)) cnt[a] = (cnt[a] || 0) + 1;
  const mine = cfg.world.realAlliance, rank = 1 + Object.entries(cnt).filter(([a, n]) => a !== mine && n > cnt[mine]).length;
  const give = { ...(S().end.alliance.find(([upto]) => rank <= upto)?.[1] || {}) };
  give.seasonCoin = (give.seasonCoin || 0) + (s.alliance?.merit || 0) * S().end.meritPer;
  return { rank, give, frame: S().end.frame, title: S().end.title };
}
export function claimSeason(s) {
  const x = sst(s); if (!x.reward) return { ok: false, reason: 'none' };
  const r = x.reward; grant(s, r.give, 'season');
  if (r.frame && !(s.frames || []).includes(r.frame)) (s.frames ||= []).push(r.frame);
  if (r.title) (s.titles ||= []).includes(r.title) || s.titles.push(r.title);
  x.reward = null; return { ok: true, ...r };
}
// ---------- 赛季转盘 ----------
const WH = () => S().wheel;
/** 抽 n 次（每次赛季币 10；每 10 抽保底超凡碎片 ×10）→ { ok, got: [奖励] } ；reason：coin */
export function spinWheel(s, n = 1, rnd = Math.random) {
  const x = sst(s); if ((s.res.seasonCoin || 0) < WH().cost * n) return { ok: false, reason: 'coin' };
  grant(s, { seasonCoin: -WH().cost * n }, 'wheel');
  const tot = WH().prizes.reduce((a, p) => a + p.w, 0), got = [];
  for (let k = 0; k < n; k++) {
    x.spins += 1; x.pity += 1;
    let give;
    if (x.pity >= WH().pity) { give = WH().pityGive; x.pity = 0; }
    else { let r = rnd() * tot; give = WH().prizes.find((p) => (r -= p.w) < 0)?.give || WH().prizes[0].give; if (give.xShard) x.pity = 0; }
    grant(s, give, 'wheel'); got.push(give);
  }
  bus.emit('wheel', { n, got });
  return { ok: true, got };
}
/** 超凡碎片 60 片换一个当季的超凡（只出当季） */
export const xChoices = () => cfg.heroes.filter((h) => h.q === 'X' && (h.season || 1) === curSeason()).map((h) => h.id);
export function claimXHero(s, heroId, t) {
  if (!xChoices().includes(heroId)) return { ok: false, reason: 'bad' };
  if ((s.res.xShard || 0) < WH().xHero) return { ok: false, reason: 'shard' };
  grant(s, { xShard: -WH().xHero }, 'xHero');
  if (s.heroes[heroId]) s.heroes[heroId].soul += WH().xHero; else grantHero(s, heroId, t); // 有了就变碎片
  return { ok: true };
}
// ---------- 世界那半：赛季第一天清归属 ----------
onDayStart('season', (ctx) => {
  if (ctx.wd > 0 && ctx.wd % S().days === 0 && ctx.st.seasonDay !== ctx.d) {
    ctx.st.seasonDay = ctx.d; ctx.st.owners = {}; ctx.st.lands = {}; ctx.st.season = seasonOf(ctx.wd);
    sysMsg(ctx.st, dayStart(ctx.d), `第 ${seasonOf(ctx.wd)} 赛季开始了，所有城和资源地重新争夺！`);
  }
});
/** 赛季币来源：城战打赢、打世界 BOSS（main / 测试 attach 一次） */
export function attachSeason(getState) {
  bus.on('siege', (d) => { const s = getState(); if (s && d && d.win) grant(s, { seasonCoin: S().coin.siegeWin }, 'siege'); });
  bus.on('wboss', () => { const s = getState(); if (s) grant(s, { seasonCoin: S().coin.wbossTry }, 'wboss'); });
}
