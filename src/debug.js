// ?debug 调试面板（全中文）。逻辑模块用 addDebug(组, 按钮名, fn(state)) 往里加按钮，
// addDebugInfo(() => '文字') 加信息行。默认：时间加速、加金币、加经验、直接升级、清存档。
import { setSpeed, getSpeed, skip, getOffset } from './core/clock.js';
import { game } from './core/game.js';
import { clearLocal } from './save/save.js';

export const isDebug = () => typeof location !== 'undefined' && new URLSearchParams(location.search).has('debug');
const groups = new Map();
const infos = [];
let panel = null;
/** 1-02 起把这几个换成真正的逻辑（加经验要走升级判断） */
export const debugHooks = {
  addGold: (s, n) => { s.gold += n; },
  addExp: (s, n) => { s.exp += n; },
  levelUp: (s) => { s.lv += 1; s.exp = 0; },
};

export function addDebug(group, label, fn) {
  if (!groups.has(group)) groups.set(group, []);
  groups.get(group).push([label, fn]);
  if (panel) render();
}
export function addDebugInfo(fn) { infos.push(fn); if (panel) render(); }

const fmtDur = (ms) => { const s = Math.round(ms / 1000); return s < 60 ? `${s}秒` : s < 3600 ? `${Math.floor(s / 60)}分${s % 60}秒` : `${Math.floor(s / 3600)}小时${Math.floor(s % 3600 / 60)}分`; };

function render() {
  const body = panel.querySelector('.dbg-body');
  const s = game.state;
  body.innerHTML = '';
  const line = (t) => { const d = document.createElement('div'); d.className = 'dbg-info'; d.textContent = t; body.appendChild(d); };
  line(`等级 ${s.lv}｜经验 ${s.exp}｜金币 ${s.gold}`);
  line(`时间 ×${getSpeed()}｜快进了 ${fmtDur(getOffset())}`);
  for (const fn of infos) { try { line(fn()); } catch (e) { line(String(e)); } }
  for (const [g, items] of groups) {
    const box = document.createElement('div'); box.className = 'dbg-group'; box.dataset.g = g;
    const tt = document.createElement('div'); tt.className = 'dbg-title'; tt.textContent = g; box.appendChild(tt);
    for (const [label, fn] of items) {
      const b = document.createElement('button'); b.textContent = label;
      if (g === '时间' && label === `×${getSpeed()}`) b.className = 'on';
      b.onclick = () => { fn(game.state); game.changed('debug'); game.save(); render(); };
      box.appendChild(b);
    }
    body.appendChild(box);
  }
}

export function initDebug(root, onAny) {
  if (!isDebug()) return false;
  window.__game = game; // 截图 / 自动试玩用
  for (const x of [1, 10, 100]) addDebug('时间', `×${x}`, () => setSpeed(x));
  addDebug('时间', '快进1小时', () => skip(3600e3));
  addDebug('时间', '快进8小时', () => skip(8 * 3600e3));
  for (const n of [100, 1000, 10000]) addDebug('金币', `+${n}`, (s) => debugHooks.addGold(s, n));
  for (const n of [10, 100]) addDebug('经验', `+${n}`, (s) => debugHooks.addExp(s, n));
  addDebug('经验', '直接升一级', (s) => debugHooks.levelUp(s));
  addDebug('存档', '清存档并刷新', () => { clearLocal(); game.save = () => {}; location.reload(); });

  const btn = document.createElement('button');
  btn.className = 'dbg-btn'; btn.textContent = '调';
  panel = document.createElement('div');
  panel.className = 'dbg-panel hidden';
  panel.innerHTML = '<div class="dbg-head">调试面板<span><button class="dbg-mini">收成一条</button><button class="dbg-close">关</button></span></div><div class="dbg-body"></div>';
  btn.onclick = () => { panel.classList.toggle('hidden'); render(); };
  panel.querySelector('.dbg-close').onclick = () => panel.classList.add('hidden');
  const mini = panel.querySelector('.dbg-mini'); // 收成一条：只留时间那一排，放在下面，能看着农场调时间
  mini.onclick = () => { const on = panel.classList.toggle('mini'); mini.textContent = on ? '展开' : '收成一条'; };
  panel.addEventListener('click', () => onAny && onAny());
  root.append(btn, panel);
  return true;
}
