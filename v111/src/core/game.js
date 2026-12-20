// 游戏对象：唯一的存档 state + 改了以后通知。逻辑在 core/*.js，界面只通过逻辑接口改 state，不直接改。
import { bus } from './events.js';
import { now } from './clock.js';
import { cfg } from './config.js';
import { newPlot } from './farm.js';
import { settleOrders } from './orders.js';
import './kitchen.js'; // 菜进物品表、菜谱进升级弹窗

/** 新开局的存档（设计04 第一节 / 第十一节）；要先 loadConfig */
export function newState(name = '', t = now()) {
  const L = cfg.levels;
  const s = {
    sv: 10, name, lv: 1, exp: 0, gold: L.start.gold,
    plots: Array.from({ length: L.plots.start }, (_, i) => newPlot(i)),
    store: { lv: 0, cap: L.start.storeCap, items: {} },
    orders: [],
    houses: 0,
    pop: { cap: cfg.buildings.startPop, used: 0 },
    kitchen: { built: false, builtAt: 0, lv: 0, queue: [] },
    quest: { idx: 0, progress: 0 },
    stats: {},
    offline: null,
    heroes: {},
    res: { heroexp: 0, skillbook: 0, soil: 0, diamond: 0, hourglass: 0, blueprint: 0, fhCoin: 0 },
    team: [],
    wild: { best: 0, chapterDone: 0, cleared: {}, stars: {}, idleAt: 0, bank: {}, bankH: 0, frac: {}, ms: {}, pickS: 0, quick: null }, // 12-08：best = 打通的最高关卡号
    station: { plot: [], kitchen: [], store: [], orders: [] },
    auto: { kitchen: null, replant: {} },
    shop: { day: 0, refresh: 0, items: [] }, // 12-09 折扣商店
    ordDay: null, needs: null, build: { jobs: [] }, alchemy: null, pond: null, cart: null, // 12-09 今天第几单、居民需求、建造队列、点金、鱼塘、拾荒车
    gacha: { tickets: 0, pity: 0, pulls: 0, firstDone: false, shards: 0, wish: { ids: [], cnt: 0 }, msClaimed: 0 }, // 12-06 心愿单、200 抽自选
    login: { firstDay: 0, lastDay: 0, days: 0, day2Gift: false },
    friends: { list: [], req: [], sent: [], code: '', info: {}, polledAt: 0 }, // 5-01 好友（设计07 第八节）：list / sent 是对方 uk；req = 谁想加我 [{ uk, name, t }]；info = { uk: { name, lv, farm, t } } 列表显示用
    friendPts: 0, ptsDay: { day: 0, n: 0 }, fame: 0, // 5-02：友情点、今天拿了多少（每天上限）、人气 fame（被点赞）
    visitLog: { day: 0, perUser: {} }, visitIn: { day: 0, perUser: {} }, board: [], visitors: [],
    assistHero: null, assistUsed: { day: 0, n: 0 }, // 5-04 我的助战英雄、今天借了几次
    signin: { got: [] }, frames: [], daily: { day: 0, prog: {}, act: 0, boxes: [], done: [] }, // 7-01 七日登录领了哪几天、头像框、每日任务（进度 / 活跃度 / 开了哪几个宝箱）
    exped: { slots: [] }, trial: { day: 0, used: 0, done: {} }, arena: null, cores: { next: 1, list: [] }, relics: {}, farmhouse: { lv: 0, tech: {} } /* 12-11 */, wfield: null, fest: null, season: null /* 12-12 资源地 / 野怪、开服活动、赛季 */, paid: null, mail: null, gmDone: [], gmSnaps: [] /* 12-13 商城 / 邮箱 / GM */, guide: { main: 0, step: 0, seen: {}, queue: [], fstep: 0 } /* 12-15 引导 */, // 7-02 远征（每队 { heroes, hours, start, end, power, seed }）、试炼塔（打过最高层、今天用了几次）
    gear: { next: 1, list: [] }, badges: { next: 1, list: [] }, // 7-03 装备 [{ id, slot, role, name, q, lv, affixes, hero }]、徽章 [{ id, kind, star, hero, slot }]
    farm2: { feedmill: { built: false, queue: [] } }, pens: {}, guards: {}, guardOn: null, // 7-04 饲料机、动物房子 { id: { n, ends:[每只产好的时间，0 = 没在产] } }、守护兽 { goose: { lv, q, affixes } }、带哪只打仗
    ws: {}, seeds: {}, // 7-05 加工坊 { id: { lv, queue:[{ r, end }], auto } }；12-04 铲掉退回的种子 { 作物 id: 颗 }（果园岛去掉了，果树在 plots 里）
    alliance: { coins: 0, day: 0, donateToday: 0, helpToday: 0, shopBought: {}, helps: {}, bonus: {}, cityBonus: {}, lv: 0, merit: 0, warDay: 0, warToday: 0, meritBought: {}, defTeam: [] }, // 9-03 联盟（我自己那半）：联盟币、今天捐 / 帮 / 买了几次、我发的求助 { id: { kind, ref, at, got } }、加成快照；9-05 战功、出征次数、防守阵容
    wboss: { day: 0, tries: 0, best: 0, claimed: 0 }, // 9-04 世界 BOSS：今天打了几次、最高、领到哪天的奖
    world: null, // 9-01 世界 { id, seed, openDay, joinedAt, alliance }（16 级进世界前是 null）
    neighbors: [], // 5-03 AI 邻居 [{ id, seed, lvOffset, lastVisit, nextVisit, likeMe, wet: { day, plots } }] // 5-02：我今天对谁做了几次 / 谁今天对我做了几次（结算时校验）、留言板、谁来过
    t,
  };
  settleOrders(s, t); // 开局 3 张单
  return s;
}

export const game = {
  state: null,
  /** state 变了：通知界面重画、排自动存 */
  changed(what = '') { bus.emit('changed', what); },
  /** 存档：main.js 挂上（1-05 换成本机 + 云端） */
  save() {},
};
