// 假的左右即时战斗（开发2，13-03）：12-02（开发1 的即时模拟）出来前，画面先拿它产生的事件做、测。
// 只用来看画面，不发奖、不扣饱食；规则照设计10 第一节粗略做（12 × 6 战场、近战 1 格 / 远程 4 格、走过去打、出手间隔按速度）。
// 输出的事件格式就是给开发1 12-02 的建议格式（写在 13-03 结果文档）：
//   { t:0, type:'start', dur, units:[{ uid, key, name, side:'a'|'e', role, q, boss, lane, x, hp, maxHp, ult }] }
//   { t, type:'move', uid, x0, x1, d }            d 秒内从 x0 走到 x1（x：0～12 格，左 0 右 12；lane 不变）
//   { t, type:'attack', src, dst }                 出手动作开始（打中在 t + 0.24，那时出 hit）
//   { t, type:'hit', src, dst, dmg, crit, shield, hp }
//   { t, type:'heal', src, dst, v, hp }  { t, type:'shield', src, dst, v }
//   { t, type:'skill', src, name }  { t, type:'ult', src, name }  { t, type:'energy', uid, v }
//   { t, type:'die', uid }  { t, type:'end', win }
import { rng } from '../core/battle.js';

const RANGE = { tank: 1, warrior: 1, archer: 4, mage: 4, healer: 4 };
const SPEED = { tank: 1.2, warrior: 1.5, archer: 1, mage: 1, healer: 1 };
const HIT_DELAY = 0.24, STEP = 0.1;

/** allies / enemies：core/battle.js 的 teamUnits / stageUnits 结果。opt：{ dur（秒，默认 90）, wboss（敌方 BOSS 站着不动、不死） } */
export function fakeRealtime(allies, enemies, seed = 1, opt = {}) {
  const R = rng(seed), dur = opt.dur || 90, ev = [];
  const mk = (u, side, i) => {
    const row = u.cell ? u.cell[1] : 4, lane = u.cell ? u.cell[0] : i % 6;
    const st = u.stats || { hp: 1000, atk: 100, def: 20, spd: 100, crit: 0.05 };
    const ult = side === 'a' && u.q === 'SSR' ? (u.skills || []).map((x) => x.id).filter(Boolean).find((id) => /_4$|_ult/.test(id)) || 'ult' : null;
    return { uid: side + i, key: u.key, name: u.name, side, role: u.role, q: u.q, boss: !!u.boss, lane: opt.wboss && side === 'e' ? 2.5 : lane,
      x: opt.wboss && side === 'e' ? 9.5 : side === 'a' ? row : 11 - row, hp: st.hp, maxHp: st.hp, atk: st.atk, def: st.def, spd: st.spd || 100, crit: st.crit || 0.05,
      ult, en: 0, next: 0.3 + R() * 0.6, alive: true, moveFrom: null, moveAt: 0, skillAt: 4 + R() * 3 };
  };
  const us = [...allies.map((u, i) => mk(u, 'a', i)), ...enemies.map((u, i) => mk(u, 'e', i))];
  ev.push({ t: 0, type: 'start', dur, units: us.map((u) => ({ uid: u.uid, key: u.key, name: u.name, side: u.side, role: u.role, q: u.q, boss: u.boss, lane: u.lane, x: u.x, hp: u.hp, maxHp: u.maxHp, ult: !!u.ult })) });
  const pending = []; // 打中要晚 0.24 秒
  const foes = (u) => us.filter((v) => v.alive && v.side !== u.side);
  const dist = (a, b) => Math.abs(a.x - b.x) + Math.abs(a.lane - b.lane) * 0.35;
  const flushMove = (u, t) => { if (u.moveFrom != null && Math.abs(u.x - u.moveFrom) > 0.01) ev.push({ t: +u.moveAt.toFixed(2), type: 'move', uid: u.uid, x0: +u.moveFrom.toFixed(2), x1: +u.x.toFixed(2), d: +(t - u.moveAt).toFixed(2) }); u.moveFrom = null; };
  const damage = (src, dst, mul, t) => {
    if (!dst.alive) return;
    const crit = R() < src.crit, dmg = Math.max(1, Math.round(src.atk * mul * (100 / (100 + dst.def)) * (0.9 + R() * 0.2) * (crit ? 1.6 : 1)));
    if (!(opt.wboss && dst.side === 'e')) dst.hp = Math.max(0, dst.hp - dmg);
    ev.push({ t: +t.toFixed(2), type: 'hit', src: src.uid, dst: dst.uid, dmg, crit, shield: 0, hp: dst.hp });
    if (dst.ult) { dst.en = Math.min(100, dst.en + 6); ev.push({ t: +t.toFixed(2), type: 'energy', uid: dst.uid, v: dst.en }); }
    if (dst.hp <= 0) { dst.alive = false; flushMove(dst, t); ev.push({ t: +t.toFixed(2), type: 'die', uid: dst.uid }); }
  };
  let t = 0, win = false;
  for (; t <= dur; t = +(t + STEP).toFixed(2)) {
    for (let i = pending.length - 1; i >= 0; i--) if (pending[i].at <= t + 1e-6) { const p = pending.splice(i, 1)[0]; p.fn(p.at); }
    const A = us.filter((u) => u.alive && u.side === 'a'), E = us.filter((u) => u.alive && u.side === 'e');
    if (!E.length) { win = true; break; }
    if (!A.length) break;
    for (const u of us) {
      if (!u.alive) continue;
      // 治疗：有队友掉到 70% 以下先加血
      if (u.role === 'healer' && t >= u.next) {
        const hurt = us.filter((v) => v.alive && v.side === u.side && v.hp < v.maxHp * 0.7).sort((p, q) => p.hp / p.maxHp - q.hp / q.maxHp)[0];
        if (hurt) { flushMove(u, t); const v = Math.round(u.atk * 2.2); hurt.hp = Math.min(hurt.maxHp, hurt.hp + v); ev.push({ t, type: 'heal', src: u.uid, dst: hurt.uid, v, hp: hurt.hp }); u.next = t + 1.2 * 100 / u.spd; continue; }
      }
      const fs = foes(u); if (!fs.length) continue;
      const tgt = u.role === 'archer' ? fs.sort((p, q) => p.hp - q.hp)[0] : fs.sort((p, q) => dist(u, p) - dist(u, q))[0];
      const d = Math.abs(tgt.x - u.x);
      if (opt.wboss && u.side === 'e') { // 世界 BOSS 不走，隔一会儿砸一下最近的
        if (t >= u.next) { ev.push({ t, type: 'attack', src: u.uid, dst: tgt.uid }); pending.push({ at: t + 0.3, fn: (at) => damage(u, tgt, 0.6, at) }); u.next = t + 2.4; }
        continue;
      }
      if (d > RANGE[u.role] + 0.05) {
        if (u.moveFrom == null) { u.moveFrom = u.x; u.moveAt = t; }
        const dir = tgt.x > u.x ? 1 : -1, step = Math.min(SPEED[u.role] * STEP, d - RANGE[u.role]);
        u.x += dir * step;
        if (t - u.moveAt >= 0.5) flushMove(u, t + STEP);
        continue;
      }
      flushMove(u, t);
      // 大招：能量满了放（打全体）
      if (u.ult && u.en >= 100) {
        u.en = 0; ev.push({ t, type: 'ult', src: u.uid, name: u.name + '·大招' }); ev.push({ t, type: 'energy', uid: u.uid, v: 0 });
        for (const f of fs) pending.push({ at: t + 0.5, fn: (at) => damage(u, f, 2.4, at) });
        u.next = t + 1.6; continue;
      }
      if (t >= u.skillAt && u.side === 'a' && (u.q === 'SR' || u.q === 'SSR')) {
        ev.push({ t, type: 'skill', src: u.uid, name: '技能' }); ev.push({ t, type: 'attack', src: u.uid, dst: tgt.uid });
        pending.push({ at: t + HIT_DELAY, fn: (at) => damage(u, tgt, 1.8, at) }); u.skillAt = t + 6 + R() * 2; u.next = t + 1.2 * 100 / u.spd; continue;
      }
      if (t >= u.next) {
        ev.push({ t, type: 'attack', src: u.uid, dst: tgt.uid });
        pending.push({ at: t + HIT_DELAY, fn: (at) => damage(u, tgt, 1, at) });
        if (u.ult) { u.en = Math.min(100, u.en + 14); ev.push({ t, type: 'energy', uid: u.uid, v: u.en }); }
        u.next = t + 1.2 * 100 / u.spd;
      }
    }
  }
  for (const u of us) if (u.alive) flushMove(u, t);
  if (opt.wboss) win = true;
  ev.push({ t: Math.min(t, dur), type: 'end', win });
  ev.sort((p, q) => p.t - q.t || (p.type === 'start' ? -1 : q.type === 'start' ? 1 : p.type === 'end' ? 1 : q.type === 'end' ? -1 : 0));
  return { win, dur: Math.min(t, dur), events: ev };
}
