// 调试面板里跟玩法有关的按钮和信息行（开发1）。main.js 进游戏后调 initGameDebug(loop)
import { now } from './core/clock.js';
import { game } from './core/game.js';
import { view } from './core/view.js';
import { cfg } from './core/config.js';
import { initDebug, addDebugInfo, addDebug, debugHooks, isDebug } from './debug.js';
import { addExp, addGold, debugLevelUp } from './core/level.js';
import { settleAll, waterAll, harvestAll, needsWater, expand } from './core/farm.js';
import { storeUsed, addItem } from './core/store.js';
import { settleOrders } from './core/orders.js';
import { questView, claimQuest, questJumpToLevel } from './core/quests.js';
import { makeWorld, joinWorld, worldDay, warOpen, aiList } from './core/world.js';
import { settleWorld, channel } from './core/worldsim.js';
import { donate, helpTargets, askHelp, applyWorld, allianceInfo } from './core/alliance.js';
import { wbossFight, wbossView, wbossRanks, wbossRewardView, claimWboss } from './core/wboss.js';
import { cityList, declareWar, siegeFight, setDefTeam } from './core/citywar.js';
import { members } from './core/world.js';
import { dayNo } from './core/gacha.js';
import { itemInfo } from './core/items.js';
import { build, popView } from './core/buildings.js';
import { produce, collect, queueView, recipesFor } from './core/kitchen.js';
import { requestDraw } from './core/scenes.js';
import { addTickets, pull, pityLeft } from './core/gacha.js';
import { addRes, heroLevelUp, fightStats } from './core/herogrow.js';
import { setAutoKitchen, setReplantAll } from './core/auto.js';
import { shopToday, buy } from './core/shop.js';
import { autoTeam, fight, currentStage, idleBox, claimIdle, auraOf } from './core/wild.js';
import { skip } from './core/clock.js';
import { settleOfflineAll, offlineReport, claimOffline } from './core/offline.js';
import { APP_V, versionText } from './version.js';
import { applyMsg, pubOf } from './core/friends.js';
import { settleInbox, unseenVisitors } from './core/visit.js';
import { ensureNeighbors, neighborRows, settleNeighbors } from './core/neighbors.js';
import { friendPull } from './core/gacha.js';
import { setAssistHero, assistOptions, assistLeft } from './core/assist.js';
import { signinView, claimSignin, signinChoices, dailyView, dailyTick, openBox } from './core/daily.js';
import { touchLogin } from './core/gacha.js';
import { expedView, expedPool, sendExped, claimExped, teamPowerOf } from './core/expedition.js';
import { trialView, trialFight, trialSweep } from './core/trial.js';
import { buildFeedmill, makeFeed, collectFeed, buildPen, feedPen, collectPen, penView, PENS } from './core/animals.js';
import { guardLevelUp, setGuardOn, guardPower } from './core/guard.js';
import { guideReset, guideJump, guideView, guideNext, guideSkip } from './core/guide.js'; // 12-15
import { WORKSHOPS, buildWorkshop, workshopView, wsProduce, wsCollect, wsSetAuto } from './core/workshop.js';
import { plantTree } from './core/trees.js';
import { openEquipBoxes, autoEquip, heroEquips, enhance, wash, keepWash, addBadges, mergeAll, heroBadges, badgeOn, equipMain } from './core/gear.js';

export function initGameDebug(loop, extraInfo = []) {
  Object.assign(debugHooks, {
    addGold: (st, n) => addGold(st, n, 'debug'),
    addExp: (st, n) => addExp(st, n, 'debug'),
    levelUp: (st) => { debugLevelUp(st); questJumpToLevel(st); }, // 验收 7-06：任务也推到这一级该在的地方
  });
  if (isDebug()) {
    addDebug('地', '全部成熟', (st) => { for (const p of st.plots) if (p.crop) { p.waterDone = p.waterNeed; p.grown = cfg.crop[p.crop].grow * 1000; p.at = now(); p.stage = 3; } });
    addDebug('地', '一键浇水', (st) => waterAll(st, now()));
    addDebug('地', '一键收菜', (st) => harvestAll(st, now()));
    addDebug('地', '扩一块', (st) => expand(st, now()));
    addDebug('订单', '空位马上补', (st) => { for (const o of st.orders) if (o.wait !== undefined) o.wait = 0; settleOrders(st, now()); });
    addDebug('订单', '凑齐第 1 张单的东西', (st) => { const o = st.orders.find((x) => x.need); if (o) for (const { id, n } of o.need) st.store.items[id] = Math.max(st.store.items[id] || 0, n); });
    addDebug('任务', '当前任务直接完成', (st) => { st.quest.done = true; });
    addDebug('任务', '领奖', (st) => claimQuest(st));
    addDebug('建造', '建小木屋', (st) => build(st, 'house', now()));
    addDebug('建造', '建厨房', (st) => build(st, 'kitchen', now()));
    addDebug('厨房', '做第一个能做的菜', (st) => { const r = recipesFor(st).find((x) => produce(st, x.id, now()).ok); return r; });
    addDebug('厨房', '一键领取', (st) => collect(st, now()));
    addDebug('地', '空地种满小白菜', (st) => { for (const p of st.plots) if (!p.crop) Object.assign(p, { crop: 'cabbage', plantedAt: now(), waterNeed: 1, waterDone: 0, stage: 0, grown: 0, at: now() }); });
  }
  if (initDebug(document.getElementById('dbg'), requestDraw)) {
    addDebugInfo(() => `重画 ${loop.stats.draws} 次 / 帧 ${loop.stats.frames}｜画布 ${view.w}×${view.h} ×${view.dpr}`);
    addDebugInfo(() => `版本 ${versionText()}（${APP_V}）`);
    addDebugInfo(() => { const st = game.state; settleAll(st, now()); return `地 ${st.plots.length} 块：` + st.plots.map((p) => (p.crop ? `${cfg.crop[p.crop].name}${'种芽高熟'[p.stage]}${needsWater(p) ? '💧' : ''}` : '空')).join(' '); });
    addDebugInfo(() => `仓库 ${storeUsed(game.state)}/${game.state.store.cap}：` + Object.entries(game.state.store.items).map(([id, n]) => `${itemInfo(id)?.name || id}×${n}`).join(' '));
    addDebugInfo(() => '订单：' + game.state.orders.map((o) => (o.need ? o.need.map((x) => `${itemInfo(x.id).name}${x.n}`).join('+') + `→${o.gold}金${o.exp}经` : `空${Math.ceil(Math.max(0, o.wait - now()) / 1000)}秒`)).join('｜'));
    addDebugInfo(() => { const st = game.state, p = popView(st); return `人口 ${p.residents}/${p.cap}（干活 ${p.used}）小木屋 ${st.houses}｜厨房 ${st.kitchen.built ? `${st.kitchen.lv + 1}级 ` + queueView(st, now()).map((q) => `${itemInfo(q.id).name}${q.done ? '✔' : Math.ceil(q.msLeft / 1000) + '秒'}`).join(' ') : '没建'}`; });
    addDebugInfo(() => { const q = questView(game.state); return q ? `任务：${q.text} ${q.progress}/${q.n}${q.done ? ' ✔可领' : ''}` : '任务：全做完了'; });
  }
  addDebug('抽卡', '招募令 +10', (st) => addTickets(st, 10, 'debug'));
  addDebug('抽卡', '十连', (st) => { if (st.lv < 3) st.lv = 3; pull(st, 10, now()); });
  addDebugInfo(() => { const st = game.state; const hs = Object.entries(st.heroes); return `抽卡：招募令 ${st.gacha.tickets}｜再 ${pityLeft(st)} 抽必出传说+｜英雄 ${hs.length} 个：` + hs.map(([id, h]) => `${cfg.hero[id].name}(${cfg.hero[id].q}${h.soul ? ' 碎片' + h.soul : ''})`).join(' '); });
  addDebug('英雄', '英雄经验 +5000', (st) => addRes(st, 'heroexp', 5000, 'debug'));
  addDebug('英雄', '技能书 +10', (st) => addRes(st, 'skillbook', 10, 'debug'));
  addDebug('英雄', '每个英雄碎片 +50', (st) => { for (const h of Object.values(st.heroes)) h.soul += 50; });
  addDebug('英雄', '全部升满级', (st) => { st.gold += 1e6; addRes(st, 'heroexp', 1e7, 'debug'); for (const id of Object.keys(st.heroes)) heroLevelUp(st, id, 'max'); });
  addDebugInfo(() => { const st = game.state; return `资源：英雄经验 ${st.res.heroexp}｜技能书 ${st.res.skillbook}｜沃土 ${st.res.soil}｜英雄 ` + Object.entries(st.heroes).map(([id, h]) => `${cfg.hero[id].name}${h.lv}级${h.star}星 饱${h.food} 心${h.mood}`).join('，'); });
  addDebug('荒野', '一键上阵', (st) => autoTeam(st));
  addDebug('荒野', '打下一关', (st) => { const c = currentStage(st); if (c) fight(st, c.id, now()); });
  addDebug('荒野', '收挂机', (st) => claimIdle(st, now()));
  addDebugInfo(() => { const st = game.state, c = currentStage(st), b = idleBox(st, now()), a = auraOf(st); return `荒野：打通 ${st.wild.best + 1} 关｜下一关 ${c ? c.id : '没有'}｜阵容 ${st.team.map((m) => cfg.hero[m.hero].name).join('、') || '没人'}${a ? '｜' + a.name : ''}｜挂机 ${b.hours.toFixed(1)} 小时 金币 ${b.items.gold}`; });
  addDebug('自动', '厨房自动做炒青菜', (st) => setAutoKitchen(st, 'stir_cabbage', now()));
  addDebug('自动', '收完自动种回（开）', (st) => setReplantAll(st, true));
  addDebug('小卖部', '买技能书', (st) => buy(st, 0, now()));
  addDebugInfo(() => { const st = game.state; return `自动：厨房 ${st.auto.kitchen || '关'}｜续种 ${Object.keys(st.auto.replant).length} 块｜小卖部：` + shopToday(st, now()).map((x) => `${x.name}${x.hero ? '(' + cfg.hero[x.hero].name + ')' : ''}×${x.n} ${x.price}金 剩${x.left}`).join('，'); });
  addDebug('离线', '模拟离开 1 小时', (st) => { st.t = now(); skip(3600e3); settleOfflineAll(st, now()); });
  addDebug('离线', '一键全收', (st) => claimOffline(st, now()));
  addDebugInfo(() => { const r = offlineReport(game.state); if (!r) return '离线汇总：没有'; const nm = (m) => Object.entries(m).map(([id, n]) => `${itemInfo(id)?.name || id}×${n}`).join(' '); return `离线汇总：离开 ${Math.round(r.away / 60000)} 分｜地 ${nm(r.plots) || '无'}｜菜 ${nm(r.dishes) || '无'}｜新单 ${r.orders}`; });
  // 5-01 好友：没云端也能看界面（假的 uk，开发2 做好友页用）
  addDebug('好友', '假装收到 2 个请求', (st) => { const t = now(); applyMsg(st, { type: 'req', from: 'u_debug_a', name: '小明', lv: 9, farm: '小明的菜园', t }); applyMsg(st, { type: 'req', from: 'u_debug_b', name: '阿花', lv: 8, farm: '花花农场', t }); });
  addDebug('好友', '加 3 个假好友', (st) => { const t = now(); for (const [i, n] of ['大壮', '小红', '老王'].entries()) { st.friends.sent.push('u_debug_f' + i); applyMsg(st, { type: 'ok', from: 'u_debug_f' + i, name: n, lv: 8 + i, farm: n + '的农场', t }); } });
  addDebugInfo(() => { const f = game.state.friends, nm = (uk) => f.info[uk]?.name || uk.slice(0, 8); return `好友：邀请码 ${f.code || '（登云端才有）'}｜好友 ${f.list.length}/${cfg.social.friends.max} ${f.list.map(nm).join('、')}｜谁想加你 ${f.req.map((r) => r.name).join('、') || '没有'}｜发过 ${f.sent.length}｜公开摘要 ${JSON.stringify(pubOf(game.state, now()))}`; });
  // 5-02 来访信箱：假装小明来过（帮浇缺水的地、喂第一个英雄、摸摸、点赞、留言），走真的结算
  addDebug('好友', '假装小明来串门', (st) => {
    const t = now(), acts = [];
    for (const p of st.plots) { settleAll(st, t); if (p.crop && needsWater(p)) acts.push({ type: 'water', t, plotId: p.id, plantedAt: p.plantedAt, waterIdx: p.waterDone }); }
    const h = Object.keys(st.heroes)[0]; if (h) acts.push({ type: 'feed', t, heroId: h, dish: cfg.hero[h].fav }, { type: 'pet', t, heroId: h });
    acts.push({ type: 'like', t }, { type: 'msg', t, msg: cfg.social.visit.presets[0] });
    settleInbox(st, [{ from: 'u_debug_a', name: '小明', t, acts }], t);
  });
  addDebugInfo(() => { const st = game.state, u = unseenVisitors(st); return `来访：友情点 ${st.friendPts}（今天 ${st.ptsDay.n}/${cfg.social.visit.ptsDayCap}）｜人气 ${st.fame}｜留言板 ${st.board.length} 条${st.board.length ? '（' + st.board.at(-1).name + '：' + st.board.at(-1).msg + '）' : ''}｜谁来过（没看）${u.map((v) => `${v.name} 浇${v.water} 喂${v.feeds.length} 摸${v.pets} 赞${v.like} 言${v.msgs.length}`).join('；') || '没有'}`; });
  // 5-03 AI 邻居 + 友情招募
  addDebug('好友', '邻居马上来一轮', (st) => { ensureNeighbors(st, now()); for (const nb of st.neighbors) nb.nextVisit = now(); settleNeighbors(st, now()); });
  addDebug('好友', '友情点 +100', (st) => { st.friendPts += 100; });
  addDebug('好友', '友情招募 1 次', (st) => friendPull(st, now()));
  addDebugInfo(() => { const st = game.state; if (!st.neighbors.length) return '邻居：8 级来 3 个'; return '邻居：' + neighborRows(st, now()).map((r) => `${r.name}（${r.lv}级 ${r.farm}｜缺水${r.pub.dry} 熟${r.pub.ripe} 饿${r.pub.hungry}｜下次来 ${Math.max(0, Math.round((st.neighbors.find((n) => n.id === r.id).nextVisit - now()) / 60000))} 分）`).join('；'); });
  // 5-04 助战（15 级开；调试时先「直接升一级」或改等级）
  let dbgAssist = '';
  addDebug('助战', '设最强的英雄当助战', (st) => { const id = Object.keys(st.heroes).sort((a, b) => st.heroes[b].lv - st.heroes[a].lv)[0]; setAssistHero(st, id); });
  addDebug('助战', '带最强的邻居打下一关', (st) => { ensureNeighbors(st, now()); const c = currentStage(st), o = assistOptions(st, [], now())[0]; const cell = cfg.battle.grid.cells.find((x) => !st.team.some((m) => m.cell[0] === x[0] && m.cell[1] === x[1])); if (c && o) { const r = fight(st, c.id, now(), now(), { assist: o, cell }); dbgAssist = r.ok ? `${c.id} ${r.result.win ? '赢' : '输'}（助战 ${o.name} 的 ${cfg.hero[o.hero].name} ${o.lv}级）` : `打不了：${r.reason} ${r.assist || ''}`; } });
  addDebugInfo(() => { const st = game.state, t = now(), o = st.neighbors.length ? assistOptions(st, [], t) : []; return `助战：我的 ${st.assistHero ? cfg.hero[st.assistHero].name : '没设'}｜今天还能借 ${assistLeft(st, t)}｜能借 ${o.map((x) => `${x.name}的${cfg.hero[x.hero].name}${x.lv}级`).join('、') || '没有'}${dbgAssist ? '｜上一场 ' + dbgAssist : ''}`; });
  // 7-01 七日登录 + 每日任务
  addDebug('每日', '过一天（登录日 +1）', (st) => { skip(24 * 3600e3); touchLogin(st, now()); });
  addDebug('每日', '领七日登录能领的', (st) => { for (const x of signinView(st)) if (x.state === 'ready') { const c = signinChoices(st, x.day); claimSignin(st, x.day, now(), c ? c[0] : undefined); } });
  addDebug('每日', '每日任务全做满', (st) => { for (const k of cfg.daily.tasks) dailyTick(st, k.ev, k.n, now()); });
  addDebug('每日', '开能开的宝箱', (st) => { for (const b of dailyView(st, now()).boxes) if (b.state === 'ready') openBox(st, b.at, now()); });
  addDebugInfo(() => { const st = game.state, mark = { got: '✓', ready: '可领', later: '·' }; return `七日登录：第 ${st.login.days} 个登录日｜` + signinView(st).map((x) => `${x.day}${mark[x.state]}`).join(' ') + (st.frames.length ? `｜头像框 ${st.frames.join(',')}` : ''); });
  addDebugInfo(() => { const st = game.state, v = dailyView(st, now()); if (!v.open) return '每日任务：11 级开'; return `每日任务：活跃度 ${v.act}｜` + v.tasks.map((k) => `${k.name}${k.prog}/${k.n}${k.done ? '✓' : ''}`).join(' ') + '｜宝箱 ' + v.boxes.map((b) => `${b.at}${b.state === 'got' ? '✓' : b.state === 'ready' ? '可开' : ''}`).join(' '); });
  // 7-02 远征 + 试炼塔
  let dbgTrial = '';
  addDebug('远征', '派最强 3 个去 4 小时', (st) => { const ids = expedPool(st).sort((a, b) => teamPowerOf(st, [b]) - teamPowerOf(st, [a])).slice(0, 3); const v = expedView(st, now()).find((x) => !x.busy); if (v) sendExped(st, v.i, ids, 4, now()); });
  addDebug('远征', '领回来的', (st) => { for (const v of expedView(st, now())) if (v.busy && v.done) claimExped(st, v.i, now()); });
  addDebug('远征', '试炼塔打一层', (st) => { const r = trialFight(st, now()); dbgTrial = r.ok ? `第 ${r.floor} 层${r.win ? '赢 +' + r.reward.heroexp + ' 英雄经验' : '输'}` : r.reason; });
  addDebug('远征', '试炼塔扫荡', (st) => { const r = trialSweep(st, now()); dbgTrial = r.ok ? `扫荡第 ${r.floor} 层 +${r.reward.heroexp}` : r.reason; });
  addDebugInfo(() => { const st = game.state, t = now(), v = expedView(st, t); if (!v.length) return '远征：12 级开'; return '远征：' + v.map((x) => x.busy ? `第${x.i + 1}队 ${x.heroes.map((h) => cfg.hero[h].name).join('、')} ${x.hours}小时 ${x.done ? '回来了' : '还要 ' + Math.ceil(x.left / 60000) + ' 分'}（约 金币${Math.round(x.preview.gold)} 英雄经验${Math.round(x.preview.heroexp)} 装备${x.preview.equip}）` : `第${x.i + 1}队 空`).join('；'); });
  addDebugInfo(() => { const st = game.state, v = trialView(st, now()); if (!v.open) return '试炼塔：14 级开'; return `试炼塔：打过 ${v.best} 层｜下一层 ${v.next}（怪 ${v.nextLv} 级 战力 ${v.nextPower}）｜今天还能 ${v.left} 次${dbgTrial ? '｜上一次 ' + dbgTrial : ''}｜资源 洗炼石${st.res.washStone || 0} 装备箱${st.res.equipBox || 0}`; });
  // 7-03 装备 + 徽章
  const firstHero = (st) => (st.team[0] && st.team[0].hero) || Object.keys(st.heroes)[0];
  addDebug('装备', '装备箱 +10 并打开', (st) => { addRes(st, 'equipBox', 10, 'debug'); openEquipBoxes(st); });
  addDebug('装备', '第一个英雄一键穿戴', (st) => { const h = firstHero(st); if (h) autoEquip(st, h); });
  addDebug('装备', '铁矿 +200 强化他的武器', (st) => { addRes(st, 'iron', 200, 'debug'); const w = heroEquips(st, firstHero(st)).find((e) => e.slot === 'weapon'); if (w) enhance(st, w.id, 'max'); });
  addDebug('装备', '洗炼饰品一次（换新）', (st) => { addRes(st, 'washStone', 2, 'debug'); const c = heroEquips(st, firstHero(st)).find((e) => e.slot === 'charm'); if (c && wash(st, c.id).ok) keepWash(st, c.id, true); });
  addDebug('装备', '徽章 +12、合成、穿 4 个', (st) => { addBadges(st, 12); mergeAll(st); const h = firstHero(st); st.badges.list.filter((b) => !b.hero).sort((a, b) => b.star - a.star).slice(0, 4).forEach((b, i) => badgeOn(st, b.id, h, i)); });
  addDebugInfo(() => { const st = game.state, h = firstHero(st); if (!h) return '装备：没英雄'; const es = heroEquips(st, h), bs = heroBadges(st, h); const f = fightStats(st, h); return `装备：背包 ${st.gear.list.length} 件（装备箱 ${st.res.equipBox || 0}、铁矿 ${st.res.iron || 0}、洗炼石 ${st.res.washStone || 0}）｜${cfg.hero[h].name} 穿着 ` + (es.map((e) => `${e.q}${e.name}+${e.lv} ${JSON.stringify(equipMain(e))}${e.affixes.map((a) => ' ' + a.stat + a.v).join('')}`).join('；') || '没有') + `｜徽章 ${bs.map((b) => b.kind + b.star + '星').join(' ') || '没有'}（共 ${st.badges.list.length}）｜属性 生命${f.hp} 攻击${f.atk} 防御${f.def} 速度${f.spd} 暴击${f.crit}`; });
  // 7-04 动物 + 守护兽
  addDebug('动物', '建饲料机和 4 个房子', (st) => { buildFeedmill(st); for (const id of PENS()) buildPen(st, id, now()); });
  addDebug('动物', '玉米 +3 做饲料', (st) => { addItem(st, 'corn', 3); for (let i = 0; i < 3; i++) makeFeed(st, 0, now()); });
  addDebug('动物', '收饲料、喂、收产出', (st) => { collectFeed(st, now()); for (const id of PENS()) { collectPen(st, id, now()); feedPen(st, id, now()); } });
  addDebug('动物', '饲料 +500 升满守护兽，带大白鹅', (st) => { addRes(st, 'feed', 500, 'debug'); for (const id of Object.keys(st.guards)) guardLevelUp(st, id, 'max'); setGuardOn(st, 'goose'); });
  addDebugInfo(() => { const st = game.state, t = now(); if (!st.farm2.feedmill.built && !Object.keys(st.pens).length) return '动物：16 级开'; const F = st.farm2.feedmill; return `动物：饲料 ${st.res.feed || 0}（饲料机排队 ${F.queue.length}${F.queue.length ? '，最早 ' + Math.ceil((F.queue[0].end - t) / 60000) + ' 分' : ''}）｜` + PENS().map((id) => { const v = penView(st, id, t); return v.built ? `${v.name} ${v.n}只 在产${v.busy} 好了${v.ready}` : `${v.name} 没建`; }).join('｜') + `｜蛋${st.store.items.egg || 0} 奶${st.store.items.milk || 0} 肉${st.store.items.meat || 0} 精华${st.res.essence || 0}｜守护兽 ` + Object.entries(st.guards).map(([id, g]) => `${cfg.animals.guard.list[id].name}${g.q}${g.lv}级 强度${guardPower(g)}`).join('、') + `｜带 ${st.guardOn ? cfg.animals.guard.list[st.guardOn].name : '没带'}`; });
  // 7-05 加工坊 + 果园岛
  addDebug('加工', '人口 +12、建 4 栋加工坊', (st) => { st.pop.cap += 12; for (const id of WORKSHOPS()) buildWorkshop(st, id); });
  addDebug('加工', '原料各 +20、每栋排满第一个配方', (st) => { for (const k of ['wheat', 'milk', 'strawberry', 'egg', 'flour', 'jam', 'apple']) addItem(st, k, 20); for (const id of WORKSHOPS()) { const r = workshopView(st, id, now()).recipes; if (r) for (let i = 0; i < 6; i++) wsProduce(st, id, r[i % r.length].id, now()); } });
  addDebug('加工', '收做好的', (st) => { for (const id of WORKSHOPS()) wsCollect(st, id, now()); });
  addDebug('加工', '空地种 2 棵苹果树', (st) => { let k = 0; for (const p of st.plots) if (k < 2 && !p.crop && !p.tree && plantTree(st, p.id, 'apple', now()).ok) k++; });
  addDebug('加工', '果园：全收', (st) => harvestAllTrees(st, now()));
  addDebugInfo(() => { const st = game.state, t = now(); const ws = WORKSHOPS().map((id) => { const v = workshopView(st, id, t); return v.built ? `${v.name}${v.lv}级 排${v.queue.length}/${v.slots}${v.queue.length ? '(好了' + v.queue.filter((q) => q.ready).length + ')' : ''}` : `${v.name}没建`; }).join(' '); const trees = st.plots.filter((p) => p.tree); const g = ['flour', 'cheese', 'jam', 'bread', 'cake', 'pie', 'apple'].map((k) => `${itemInfo(k)?.name}${st.store.items[k] || 0}`).join(' '); return `加工：${ws}｜仓库 ${g}｜果树 ${trees.length} 棵`; });
  // 9-01 世界：没云端时造一个本机世界（开服 = 今天），看 AI 玩家
  addDebug('世界', '进世界（本机，16 级起）', (st) => { if (st.lv < 16) st.lv = 16; joinWorld(st, st.world || makeWorld('local', now()), now()); });
  addDebug('世界', '开服天数 +1', (st) => { if (st.world) st.world.openDay -= 1; });
  addDebugInfo(() => { const st = game.state, w = st.world; if (!w) return '世界：16 级开（还没进）'; const d = worldDay(w, now()); const L = aiList(w, d, [{ uk: 'me', name: st.name || '' }]); const al = cfg.world.alliances.map((a) => { const m = L.filter((x) => x.alliance === a.id); return `${a.name}${a.id === w.alliance ? '（我）' : ''} AI ${m.length} 个 最强 ${Math.max(...m.map((x) => x.power))}`; }).join('｜'); const top = L.slice().sort((a, b) => b.power - a.power).slice(0, 3).map((x) => `${x.name}(${x.typeName}${x.lv}级 ${x.power})`).join('、'); return `世界 ${w.id}：开服第 ${d} 天${warOpen(w, now()) ? '' : '（发育期，不能互打）'}｜${al}｜最强：${top}`; });
  // 9-03 联盟（没云端：动作记在本机这个数组里，本机结算）
  const dbgActs = [], dbgDays = () => { const o = {}; for (const a of dbgActs) (o[dayNo(a.t)] ||= []).push(a); return o; };
  const dbgSettle = (st) => settleWorld(st.world, dbgDays(), [{ uk: 'me', name: st.name || '我' }], now()).st;
  const push = (st, r) => { if (r && r.ok) { dbgActs.push({ ...r.act, uid: 'me', t: now(), power: 0 }); applyWorld(st, dbgSettle(st), 'me', now()); } return r; };
  addDebug('联盟', '捐金币', (st) => push(st, donate(st, 'gold', null, now())));
  addDebug('联盟', '求助（第一个能求的）', (st) => { const x = helpTargets(st, now())[0]; if (x) push(st, askHelp(st, x.kind, x.ref, now())); });
  addDebug('联盟', '结算一次（AI 来帮）', (st) => applyWorld(st, dbgSettle(st), 'me', now()));
  addDebug('联盟', '联盟币 +500', (st) => { st.alliance.coins += 500; });
  addDebug('世界BOSS', '打一次（20 级起，自动上阵）', (st) => { if (!st.team.length) autoTeam(st); const r = wbossFight(st, now()); if (r.ok && r.act) dbgActs.push({ ...r.act, uid: 'me', t: now(), power: 0 }); });
  addDebug('世界BOSS', '领昨天的奖', (st) => claimWboss(st, dbgSettle(st), 'me'));
  const dbgReal = (st) => [{ uk: 'me', name: st.name || '我' }];
  addDebug('城战', '宣战（第一座能打的）', (st) => { const ws = dbgSettle(st), c = cityList(st, ws, now()).find((x) => x.canDeclare); if (c) { const r = declareWar(st, ws, c.id, now()); if (r.ok) dbgActs.push({ ...r.act, uid: 'me', t: now() }); } });
  addDebug('城战', '出征一次（打我们宣战的城）', (st) => { if (!st.team.length) autoTeam(st); const ws = dbgSettle(st), c = Object.entries(ws.war || {}).find(([, x]) => x.by.includes(st.world.alliance)); if (c) { const r = siegeFight(st, st.world, ws, dbgReal(st), 'me', c[0], now()); if (r.ok) dbgActs.push({ ...r.act, uid: 'me', t: now() }); } });
  addDebug('城战', '设防守阵容', (st) => { const r = setDefTeam(st); if (r.ok) dbgActs.push({ ...r.act, uid: 'me', t: now() }); });
  addDebugInfo(() => { const st = game.state; if (!st.world) return ''; if (st.lv < cfg.world.citywar.openLv) return '城战：22 级开'; const ws = dbgSettle(st), L = cityList(st, ws, now()); const nm = (a) => (a ? cfg.world.alliances.find((x) => x.id === a).name.slice(0, 2) : '中立'); const war = Object.entries(ws.war || {}).map(([c, x]) => `${cfg.world.cities.find((y) => y.id === c).name}←${x.by.map(nm).join('/')}${x.taken ? '（打光了）' : ' ' + JSON.stringify(x.beaten)}`).join('；') || '没有'; return `城战：${L.map((c) => `${c.name}${nm(c.owner)}${c.canDeclare ? '◎' : ''}`).join(' ')}｜今天：${war}｜我出征 ${st.alliance.warToday}/3 战功 ${st.alliance.merit}｜城加成 ${JSON.stringify(st.alliance.cityBonus)}`; });
  addDebugInfo(() => { const st = game.state; if (!st.world) return ''; const v = wbossView(st, now()); if (!v.open) return '世界 BOSS：20 级开'; const ws = dbgSettle(st), rk = wbossRanks(ws, 'me', 3), rw = wbossRewardView(st, ws, 'me'); return `世界 BOSS：今天 ${v.boss.name}（${v.boss.tip}）还能打 ${v.left}，我最高 ${v.best}｜排行 ${rk.list.map((x) => `${x.rank}.${x.uid === 'me' ? '我' : x.uid} ${x.dmg}`).join(' ')}｜我第 ${rk.mine ? rk.mine.rank : '-'} / ${rk.total}${rw ? `｜昨天第 ${rw.rank} 名可领` : ''}`; });
  addDebugInfo(() => { const st = game.state; if (!st.world) return ''; const ws = dbgSettle(st), info = allianceInfo(ws, st.world.alliance, members(st.world, st.world.alliance, worldDay(st.world, now()), [{ uk: 'me', name: st.name || '我' }])); const tech = info.tech.filter((x) => x.lv).map((x) => `${x.name}${x.lv}`).join(' ') || '没有'; const hs = Object.values(st.alliance.helps).map((h) => `${h.kind}:${h.ref} ${h.got} 人帮`).join('、') || '没有'; return `联盟：${info.name} ${info.lv} 级（${info.exp}/${info.next ?? '满'}，资金 ${info.fund}）盟主 ${info.leader ? info.leader.name : '-'}｜科技 ${tech}｜我：联盟币 ${st.alliance.coins}、今天捐 ${st.alliance.donateToday}/5、帮 ${st.alliance.helpToday}｜我的求助 ${hs}｜加成 ${JSON.stringify(st.alliance.bonus)}`; });
  addDebugInfo(() => { const st = game.state, w = st.world; if (!w) return ''; const ws = dbgSettle(st); const ch = channel(ws).slice(-4).map((m) => `${new Date(m.t + 8 * 3600e3).toISOString().slice(11, 16)} ${m.name}：${m.text}`).join('｜'); return `联盟频道（本机结算，第 ${ws.day - w.openDay} 天，${ws.chat.length} 条）：${ch || '还没人说话'}`; });
  // 12-15 引导（设计14）
  addDebug('引导', '重置引导（从第 1 段）', (st) => guideReset(st));
  for (let n = 1; n <= 8; n++) addDebug('引导', `跳到第 ${n} 段`, (st) => guideJump(st, n - 1));
  addDebug('引导', '强制段全部算走完', (st) => guideJump(st, 99));
  addDebug('引导', '说话下一句 / 跳过这个功能', (st) => guideNext(st, now()) || guideSkip(st));
  addDebugInfo(() => { const v = guideView(game.state); return v ? `引导：${v.kind === 'main' ? `第 ${v.seg + 1} 段` : '功能'}「${v.name}」第 ${v.step + 1}/${v.steps} 步 框 ${v.t || '（说话）'}${v.say ? ' · ' + v.say[0] : ''}` : `引导：${game.state.guide && game.state.guide.main >= 8 ? '强制段走完了' : '等级没到'}`; });
  for (const f of extraInfo) addDebugInfo(f);
}
