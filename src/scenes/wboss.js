// 世界 BOSS 页（开发2，10-03，设计09 第四节）：今天的 BOSS 大图 + 名字 + 抗性标签、我今天最高一次、还能打几次、「挑战」；下面个人排行 / 联盟排行两个页签。
// 接开发1 9-04（core/wboss.js）：wbossView 今天的 BOSS / 剩几次 / 最高；wbossRanks(st, 我) 全世界排行（名字从各联盟 members 查、联盟排行按 uid 前缀合计）；
//   挑战进 battle 场景 { wboss: true }（battle.js 里调 wbossFight、发动作、播 30 秒、结算页伤害 / 新纪录）；昨天的奖 wbossRewardView / claimWboss 进页就弹。
import { requestDraw, goScene, hasScene } from '../core/scenes.js';
import * as WB0 from '../core/wboss.js';
import * as WD from '../core/world.js';
import { worldNow } from '../save/world.js';
import { cfg } from '../core/config.js';
import { sfx } from '../ui/sound.js';
import { game } from '../core/game.js';
import { now } from '../core/clock.js';
import { createUI, text, pill, card, C, fmtNum, fmtTime, toast, dim, flyText } from '../ui/kit.js';
import { drawArt, WBOSS, REALM } from '../art/index.js';
import { faceOf } from '../ui/face.js';
import { drawFrame, bodyScale, wantFrames, drawBg } from '../art/frames.js';
import { sideXY } from './wild.js';

const ui = createUI();
const S = () => game.state;
let WB = WB0, tab = 0, rewardSeen = false, nameCache = { st: null, map: {} };
const T = () => (typeof performance !== 'undefined' ? performance.now() : Date.now());

const RES = { phys: '物理', magic: '法术', ranged: '远程', heal: '治疗', crit: '暴击', all: '全部' };
const resistText = (r) => (Array.isArray(r) ? r : Object.entries(r || {}).map(([k, v]) => `${RES[k] || k} −${Math.round((1 - v) * 100)}%`));
const meUk = () => S().uk || S().name;
const allianceOfUid = (uid) => (String(uid).startsWith('ai_') ? String(uid).split('_')[1] : (S().world?.alliance || cfg.world?.realAlliance || 'wheat'));
/** uid → { name, face, ai }（全世界成员，世界结算变了才重算） */
function names() {
  const st = worldNow.st, w = worldNow.world || S().world; if (nameCache.st === st && nameCache.w === w) return nameCache.map;
  const map = {}; if (w && WD.members) { const d = WD.worldDay(w, now()); for (const a of (cfg.world?.alliances || []).map((x) => x.id)) for (const m of WD.members(w, a, d, worldNow.real || [], st ? st.ref : 0)) map[m.uid] = m; }
  nameCache = { st, w, map }; return map;
}
/** 页面数据：开发1 的接口 → 我这页要的样子；接口没有时按日期轮换显示 */
export function bossView(s, t) {
  if (WB && WB.wbossView) {
    try {
      const v = WB.wbossView(s, t);
      if (v && v.open && v.boss) {
        const R = WB.wbossRanks ? WB.wbossRanks(worldNow.st, meUk(), 30) : { list: [] }, N = names();
        const rank = R.list.map((x) => ({ uid: x.uid, name: N[x.uid]?.name || (x.uid === meUk() ? s.name : x.uid), ai: String(x.uid).startsWith('ai_'), face: N[x.uid]?.face, realm: allianceOfUid(x.uid), dmg: x.dmg, me: x.uid === meUk() }));
        const sum = {}; for (const x of WB.wbossRanks ? WB.wbossRanks(worldNow.st, meUk(), 1e4).list : []) { const a = allianceOfUid(x.uid); sum[a] = (sum[a] || 0) + x.dmg; }
        const dayEnd = (Math.floor((t + 8 * 3600e3) / 86400e3) + 1) * 86400e3 - 8 * 3600e3;
        return { id: v.boss.id, name: v.boss.name, tip: v.boss.tip, resist: resistText(v.boss.resist), tries: (cfg.world?.wboss?.tries || 3) - v.left, maxTries: cfg.world?.wboss?.tries || 3, left: v.left, best: v.best, myRank: R.mine ? R.mine.rank : null, endsAt: dayEnd, rank, allianceRank: Object.entries(sum).map(([realm, dmg]) => ({ realm, dmg })).sort((x, y) => y.dmg - x.dmg), live: true };
      }
    } catch (e) { /* 接口还在改：照没有处理 */ }
  }
  const day = Math.floor((t + 8 * 3600e3) / 86400e3), [id, name] = WBOSS[day % WBOSS.length]; // 北京时间按天轮换
  return { id, name, resist: [], tries: 0, maxTries: 0, best: 0, rank: [], allianceRank: [] };
}
function drawReward(ctx, v, rw) {
  dim(ctx, v, 0.6); ui.block({ x: 0, y: 0, w: v.w, h: v.h }, null);
  const w = v.w - 40, h = 330, x = 20, y = (v.h - h) / 2;
  const inner = ui.panel(ctx, { x, y, w, h, title: '昨天的世界 BOSS' });
  text(ctx, `第 ${rw.rank} 名`, inner.x + inner.w / 2, inner.y + 26, { size: 30, color: '#e8701a', stroke: null });
  text(ctx, `共 ${rw.of} 人 · 联盟第 ${rw.allianceRank}`, inner.x + inner.w / 2, inner.y + 58, { size: 14, color: C.inkSoft, stroke: null });
  const items = [...Object.entries(rw.reward || {}).map(([k, n]) => [k === 'ticket' ? 'icon.ticket' : `icon.${k}`, n]), ...(rw.coins ? [['icon.allycoin', rw.coins]] : [])];
  items.forEach(([art, n], i) => ui.slot(ctx, { id: 'rwi' + i, x: inner.x + inner.w / 2 - (items.length * 72) / 2 + i * 72 + 4, y: inner.y + 84, size: 64, art, n: fmtNum(n) }));
  ui.button(ctx, { id: 'wbClaim', x: inner.x + inner.w / 2 - 80, y: inner.y + inner.h - 54, w: 160, h: 50, text: '领取', color: 'green', size: 19, onTap: () => {
    const r = WB.claimWboss(S(), worldNow.st, meUk()); if (r && r.ok) { sfx('claim'); flyText('领到了', v.w / 2, y, { color: '#9cf06a', size: 22 }); game.changed('wbossReward'); }
  } });
}

function draw(ctx, v, ta) {
  ui.begin();
  const s = S(), t = now(), b = bossView(s, t);
  // 背景：暗紫天 + 地面
  if (!drawBg(ctx, 'battle_wboss', v)) { const g = ctx.createLinearGradient(0, 0, 0, v.h); g.addColorStop(0, '#2a1648'); g.addColorStop(0.55, '#4a2a5a'); g.addColorStop(0.56, '#5a4a3a'); g.addColorStop(1, '#3a2e24'); ctx.fillStyle = g; ctx.fillRect(0, 0, v.w, v.h); }
  ctx.save(); ctx.fillStyle = 'rgba(20,10,40,.35)'; ctx.fillRect(0, 0, v.w, v.h); ctx.restore();
  const top = v.safe.top;
  text(ctx, '世界 BOSS', v.w / 2, top + 26, { size: 22 });
  // 今天的 BOSS
  // 13-04：站位改左右——我方上阵的人在左朝右，BOSS 在右朝左
  const by = v.h * 0.44, bob = Math.sin(ta / 500) * 4, bx = v.w * 0.7;
  const glow = ctx.createRadialGradient(bx, by - 80, 10, bx, by - 80, 170); glow.addColorStop(0, 'rgba(255,120,200,.35)'); glow.addColorStop(1, 'rgba(255,120,200,0)'); ctx.fillStyle = glow; ctx.fillRect(0, by - 280, v.w, 360);
  const bk = 'bo.wboss_' + b.id; wantFrames([bk, ...(s.team || []).map((m) => 'hw.' + m.hero)]);
  if (!drawFrame(ctx, bk, Math.floor(ta / 500) % 2, bx, by, bodyScale(bk, 180))) drawArt(ctx, `wboss.${b.id}`, bx, by + bob, 190);
  const tf = { x: 4, y: by - 130, w: v.w * 0.95, h: 140 };
  for (const m of [...(s.team || [])].sort((p, q) => p.cell[0] - q.cell[0])) {
    const [x, y] = sideXY(tf, m.cell[0], m.cell[1], false), hk = 'hw.' + m.hero;
    if (!drawFrame(ctx, hk, 0, x, y, bodyScale(hk, 56), { sy: 1 + 0.014 * Math.sin(ta / 380 + m.cell[0]) })) drawArt(ctx, cfg.hero[m.hero]?.art, x, y, 50);
  }
  text(ctx, b.name, v.w / 2, top + 66, { size: 26, color: '#ffe25a', lw: 6 });
  // 抗性标签
  (b.resist || []).forEach((r, i, a) => pill(ctx, { x: v.w / 2 - (a.length * 116) / 2 + i * 116, y: top + 86, h: 26, w: 110, icon: 'badge.guard', text: r }));
  if (b.tip) text(ctx, b.tip, v.w / 2, top + 126, { size: 13, color: '#e8dcff', lw: 3, maxW: v.w - 40 });
  // 我今天
  const cy = by + 18;
  card(ctx, { x: 16, y: cy, w: v.w - 32, h: 70 });
  text(ctx, '今天最高', 32, cy + 20, { size: 13, align: 'left', color: C.inkSoft, stroke: null });
  text(ctx, fmtNum(b.best || 0), 32, cy + 46, { size: 22, align: 'left', color: C.ink, stroke: null });
  if (b.myRank) text(ctx, `第 ${b.myRank} 名`, v.w / 2 - 10, cy + 46, { size: 17, color: '#e8701a', stroke: null });
  if (b.live && b.maxTries) {
    const left = b.left;
    ui.button(ctx, { id: 'wbFight', x: v.w - 150, y: cy + 10, w: 126, h: 50, text: '挑战', sub: `${left}/${b.maxTries}`, color: left > 0 ? 'red' : 'gray', size: 19, onTap: () => {
      if (left <= 0) { toast('今天打完了', { color: 'red' }); return; }
      if (hasScene('battle')) goScene('battle', { wboss: true });
    } });
  }
  if (b.endsAt) pill(ctx, { x: 10, y: top + 14, h: 26, icon: 'clock', text: fmtTime(b.endsAt - t) }); // 右上是微信胶囊，放左边
  // 排行
  const ry = cy + 82, rh = v.h - v.safe.bottom - 76 - ry;
  if (!(b.rank || []).length && !(b.allianceRank || []).length) { ui.back(ctx, v, () => goScene(hasScene('world') ? 'world' : 'farm')); ui.fx(ctx, v); return; } // 没排行就不摆空框
  ui.tabs(ctx, { id: 'wbTab', x: 16, y: ry, w: v.w - 32, h: 36, items: [{ text: '个人' }, { text: '联盟' }], sel: tab, onTap: (i) => { tab = i; requestDraw(); } });
  card(ctx, { x: 16, y: ry + 40, w: v.w - 32, h: rh - 40 });
  const rows = tab === 0 ? (b.rank || []) : (b.allianceRank || []), lh = 40, n = Math.min(rows.length, Math.floor((rh - 48) / lh));
  for (let i = 0; i < n; i++) {
    const r = rows[i], y = ry + 48 + i * lh, medal = ['#ffc21a', '#c8d0dc', '#d8904a'][i];
    if (medal) { ctx.beginPath(); ctx.arc(40, y + 16, 12, 0, Math.PI * 2); ctx.fillStyle = medal; ctx.fill(); }
    text(ctx, String(i + 1), 40, y + 17, { size: 14, color: medal ? '#fff' : C.ink, stroke: medal ? '#7a4a10' : null, lw: 2.5 });
    if (tab === 0) { drawArt(ctx, r.ai ? `face.ai.${(r.face || 0) % 8}` : faceOf(r.uid || r.uk || r.name), 72, y + 16, 28); text(ctx, r.name, 92, y + 17, { size: 15, align: 'left', color: r.me ? '#e8701a' : C.ink, stroke: null, maxW: 150 }); if (r.realm) drawArt(ctx, `map.flag.${r.realm}`, 252, y + 30, 22); }
    else { drawArt(ctx, `map.flag.${r.realm}`, 66, y + 30, 26); text(ctx, REALM[r.realm]?.name || r.realm, 92, y + 17, { size: 15, align: 'left', color: C.ink, stroke: null }); }
    text(ctx, fmtNum(r.dmg), v.w - 32, y + 17, { size: 15, align: 'right', color: C.ink, stroke: null });
  }
  ui.back(ctx, v, () => goScene(hasScene('world') ? 'world' : 'farm'));
  const rw = WB && WB.wbossRewardView && worldNow.st ? WB.wbossRewardView(s, worldNow.st, meUk()) : null; if (rw) drawReward(ctx, v, rw);
  ui.fx(ctx, v);
}

const scene = {
  tickMs: 200,
  enter() { requestDraw(); },
  update() { return true; },
  draw(ctx, v) { draw(ctx, v, T()); },
  pointer(ev) { ui.pointer(ev); requestDraw(); },
};
export const _wboss = { ui, bossView, setWB: (w) => { WB = w || WB0; }, setTab: (i) => { tab = i; } };
export default { name: 'wboss', scene };
