// 游戏本体（开发1）：boot.js 准备好配置、素材、存档后调 startGame()：摆画布 → 读档 → 主循环 → 场景 → 调试面板。
// 开发2 的界面：从 core/scenes.js 拿 registerScene / goScene / requestDraw（别从 main.js 拿，会循环引用），
// 文件 export default { name, scene }，再在下面 SCENE_MODULES 里加一行 () => import('./scenes/xxx.js')；启动后进 START_SCENE。
import { registerScene, goScene, currentScene, hasScene, _onSceneChange, requestDraw, _setRequestDraw } from './core/scenes.js';
import { createLoop } from './core/loop.js';
import { drawGuideOverlay, guidePointer } from './ui/guide_ui.js';
import { drawNameCard } from './ui/lively_ui.js'; // 16-01 名片弹窗
import { installLively } from './save/lively_src.js'; // 15-02：热闹感画面换成真数据
import { lastUi } from './ui/kit.js';
import { setupView, setupInput, view } from './core/view.js';
import { now } from './core/clock.js';
import { bus } from './core/events.js';
import { game } from './core/game.js';
import { loadLocal, saveLocal, defaultState } from './save/save.js';
import { settleAll } from './core/farm.js';
import { settleOrders } from './core/orders.js';
import { attachQuests } from './core/quests.js';
import { attachGacha, touchLogin } from './core/gacha.js';
import { settleMood } from './core/herogrow.js';
import { attachAuto, autoTick } from './core/auto.js';
import { attachDaily } from './core/daily.js';
import { settleOfflineAll } from './core/offline.js';
import { settleNeighbors } from './core/neighbors.js';
import { attachCrowd, settlePassers, settleAiFriends } from './core/crowd.js'; // 设计15 热闹感
import { wsTick } from './core/workshop.js';
import { settleBuild } from './core/construct.js';
import { rollNeeds } from './core/needs.js';
import { settleArena } from './core/arena.js';
import { attachFest } from './core/festival.js';
import { attachSeason, seasonTick } from './core/season.js';
import { worldNow } from './save/world.js';
import { attachPaid, applyPriv } from './core/paid.js';
import { attachGuide, guideScan, mainDone } from './core/guide.js';
import { initGameDebug } from './debug_game.js';
import { isDebug } from './debug.js';
import skeleton from './core/skeleton_scene.js';

/** 开发2 的场景模块（每个文件 export default { name, scene } 或自己调 registerScene） */
const SCENE_MODULES = [() => import('./scenes/farm.js'), () => import('./scenes/tavern.js'), () => import('./scenes/hero.js'), () => import('./scenes/wild.js'), () => import('./scenes/battle.js'), () => import('./scenes/friends.js'), () => import('./scenes/visit.js'), () => import('./scenes/world.js'), () => import('./scenes/wboss.js'), () => import('./scenes/alliance.js'), () => import('./scenes/siege.js'), () => import('./scenes/shop.js'), () => import('./scenes/rank.js')];
const START_SCENE = 'farm'; // 没有就进骨架占位场景

let loop = null;

/** opts：{ name, farmName（开新局时用）, onSave（每次存本机后调：云端）, debugInfo:[fn] } */
export async function startGame(opts = {}) {
  const phone = document.getElementById('phone');
  const canvas = document.getElementById('cv');
  const { ctx } = setupView(phone, canvas, () => requestDraw());

  loop = createLoop({
    raf: (f) => requestAnimationFrame(f),
    getScene: currentScene,
    nowGame: now,
    draw: (sc, t) => {
      ctx.setTransform(view.dpr, 0, 0, view.dpr, 0, 0);
      ctx.clearRect(0, 0, view.w, view.h);
      if (sc) sc.draw(ctx, view, t);
      if (sc) drawNameCard(ctx, view, lastUi()); // 16-01：名片盖在场景上（点击走场景自己的 ui）
      if (sc) drawGuideOverlay(ctx, view); // 13-15 新手引导盖在最上面
    },
  });
  _setRequestDraw(() => loop.requestDraw());
  _onSceneChange(() => requestDraw());
  bus.on('changed', () => requestDraw());
  setupInput(canvas, () => { const sc = currentScene(); return sc && { ...sc, pointer: (ev) => { if (!guidePointer(ev) && sc.pointer) sc.pointer.call(sc, ev); requestDraw(); } }; }, () => {}); // 13-15：点击先过引导层 // 场景自己决定要不要 requestDraw

  // 切后台停
  document.addEventListener('visibilitychange', () => (document.hidden ? loop.pause() : loop.resume()));

  // 存档：boot.js 已经把要用的那份（本机 / 云端取新的）写进本机；没有就开新局
  const t0 = now();
  game.state = loadLocal(t0) || Object.assign(defaultState(t0, opts.name || ''), { farmName: opts.farmName || '' });
  game.save = () => { settleAll(game.state, now()); game.state.t = now(); saveLocal(game.state); opts.onSave && opts.onSave(); };
  settleOfflineAll(game.state, now());
  settleNeighbors(game.state, now()); // 5-03：AI 邻居离线时来过的（进「谁来过」）
  settleAiFriends(game.state, now()); settlePassers(game.state, now()); attachCrowd(() => game.state, now); installLively(); // 设计15：AI 好友同意、路过的访客、自己的大事上跑马灯；15-02 画面接真数据
  attachQuests(() => game.state);
  attachGacha(() => game.state);
  attachAuto(() => game.state);
  attachDaily(() => game.state, now); // 7-01 每日任务
  touchLogin(game.state, now()); settleMood(game.state, now());
  attachFest(() => game.state, now); attachSeason(() => game.state); seasonTick(game.state, now(), worldNow.st); attachPaid(() => game.state, now); applyPriv(game.state, now()); attachGuide(() => game.state, now); if (mainDone(game.state)) guideScan(game.state); // 12-15 引导 // 12-13 战令经验、弹窗礼包、月卡 / VIP 特权 // 12-12 开服活动记分、赛季币、赛季
  setInterval(() => { if (settleArena(game.state, now())) game.changed('arena'); if (seasonTick(game.state, now(), worldNow.st).changed) game.changed('season'); applyPriv(game.state, now()); }, 60000); // 12-10 竞技场北京时间 21 点记排名奖（真人排名界面那头传进来再算）
  setInterval(() => { const d = game.state.login.lastDay; touchLogin(game.state, now()); if (game.state.login.lastDay !== d) { settleMood(game.state, now()); game.changed('login'); } }, 60000); // 过了 0 点
  settleOrders(game.state, now());
  autoTick(game.state, now());
  setInterval(() => { if (document.hidden) return; const a = settleOrders(game.state, now()), b = autoTick(game.state, now()), c = settleNeighbors(game.state, now()).length + settleAiFriends(game.state, now()).length + settlePassers(game.state, now()).length, d = wsTick(game.state, now()), e = settleBuild(game.state, now()), f = rollNeeds(game.state, now()); if (a || b || c || d || e || f) game.changed('tick'); }, 1000); // 补单、厨房自动生产；12-09 建造到点、居民需求过 0 点
  let saveTimer = 0; // 改了 2 秒后存一次
  bus.on('changed', () => { if (!saveTimer) saveTimer = setTimeout(() => { saveTimer = 0; game.save(); }, 2000); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) game.save(); });

  registerScene('_skeleton', skeleton);
  for (const m of SCENE_MODULES) { const mod = await m(); if (mod.default && mod.default.scene) registerScene(mod.default.name, mod.default.scene); }
  goScene(hasScene(START_SCENE) ? START_SCENE : '_skeleton');

  initGameDebug(loop, opts.debugInfo || []);
  game.save();
  window.__nc = { loop, view, game, goScene, debug: isDebug() };
  return game;
}

