// 游戏说明（开发2，8-06，设计08 第十三节）：头像小菜单 →「游戏说明」。按系统分页，只写玩法不写数值；没开放的系统不列。
// 每加一个系统就在 PAGES 里加一页（feature = levels.json 的功能 id，到了等级才出现）。
import { registerPanel } from './registry.js';
import { hasFeature } from '../../core/level.js';
import { text, card, C, wrapText } from '../kit.js';
import { drawArt } from '../../art/index.js';
import { requestDraw } from '../../core/scenes.js';
import { fullBox } from './common.js';

export const PAGES = [
  { id: 'farm', name: '种地', icon: 'crop.cabbage', lines: ['点空地选种子种下，长到一半会口渴，点一下浇水，缺水就停着不长。', '熟了点一下收，或者点「一键收菜」全收；收的菜进仓库。', '金币够了可以扩地，后面的地要沃土；一共 30 块。', '刚种下的地点一下有小铲子，铲掉能退种子。'] },
  { id: 'orders', name: '订单', icon: 'bld.orders', lines: ['订单板上的单子要几样东西，东西够了就能交，给金币和经验。', '不想做的单可以丢掉，过一会儿来新的。', '地图上订单板头上的数字 = 现在能交几张。', '每天交的单有上限，交满几张开一个宝箱。'] },
  { id: 'orders', key: 'needs', name: '居民需求', icon: 'icon.pop', lines: ['居民每天想要几样东西，头上冒「!」，点他或左边「需求」看。', '送够了开宝箱。'] },
  { id: 'house', key: 'build', name: '建造', icon: 'icon.build', lines: ['盖房子、升级要蓝图和金币，还要等一会儿，楼上搭着脚手架。', '等不及用沙漏加速，或者用钻石直接盖好。'] },
  { id: 'farm', key: 'diamond', name: '钻石', icon: 'icon.diamond', lines: ['钻石从闯关达标、每日、竞技场、活动里来。', '点金：金币不够时点顶栏金币，用钻石换金币，每天前几次免费。', '酒馆「折扣商店」每天换一批便宜货。'] },
  { id: 'kitchen', name: '厨房', icon: 'icon.kitchen', lines: ['用菜做菜：选菜谱、点「生产」，排队一个个做，做好点「领取」。', '菜能交订单，也能喂英雄。', '升级厨房多排几格；10 级后可以设「自动」，原料够就一直做。'] },
  { id: 'tavern', name: '酒馆', icon: 'icon.tavern', lines: ['用招募令抽英雄，十连必出史诗以上，50 抽必出传说+。', '抽满 100 次开心愿单，200 次送一个传说+ 自选。', '抽到重复的英雄变成碎片，用来升星。', '职业招募令能只抽选好的 2 个职业；友情点能友情召唤。', '小卖部每天能换几样东西，北京时间 0 点刷新。'] },
  { id: 'wild', name: '荒野', icon: 'icon.wild', lines: ['派 5 个英雄打关，前排挡、后排打；打过一关开下一关。', '布阵：拖英雄到格子上，或者「一键上阵」。', '关卡页左边的挂机篮一直攒，最多攒 9 小时，记得回来收；「快速挂机」马上领一段。', '每打通 10 关看一次「闯关达标」，有奖励领。', '英雄打仗要吃饭，饿了就打不了，回农场喂。'] },
  { id: 'tavern', key: 'hero', name: '英雄', icon: 'icon.hero', lines: ['品质：稀有（绿）、史诗（蓝）、传说（紫）、传说+（橙）、超凡（红）。', '阵营：田园帮、自由客、机巧会；同阵营上阵 3 / 4 / 5 人有羁绊，加生命和攻击，5 人再加控制命中（布阵页的圆标点开看）。', '英雄经验和金币升级，碎片升星（不够用万能碎片），3 星解锁招牌技能。', '喂菜加饱食和心情，心情好经验多；最爱的菜效果更好。', '重生：英雄回到 1 级，经验和金币全退回，星级保留，换新英雄不心疼。'] },
  { id: 'station', name: '驻场', icon: 'icon.station', lines: ['把英雄放进建筑的格子里，建筑做得更快、更多。', '每个英雄写着在这栋楼有什么用，没用的写「这里没用」。'] },
  { id: 'friends', name: '好友', icon: 'icon.friends', lines: ['用邀请码或名字加好友，也有 AI 邻居。', '去别人家串门：浇水、点赞、留言、喂他的英雄，互相都有好处。', '「谁来过」里能看到谁来帮过你，点「回访」去他家。', '友情点能在酒馆友情召唤；好友的英雄能借来助战。'] },
  { id: 'daily', name: '每日', icon: 'icon.daily', lines: ['七日登录：每天登录领一份，第 2 天传说+ 三选一。', '每日任务：做了给活跃度，活跃度够了开宝箱；北京时间 0 点刷新。'] },
  { id: 'expedition', name: '远征', icon: 'icon.expedition', lines: ['派几个英雄出去几个小时，回来带金币、经验、装备这些。', '出发要扣饱食；在外面的英雄不能打关。', '提前召回什么都不带。'] },
  { id: 'equip', name: '装备', icon: 'item.equip', lines: ['每个英雄能穿护具、远程、近战三件；开装备箱得装备。', '强化用金币和铁矿；洗炼用洗炼石，新旧词条选一个留。', '传说+ 装备强化满了，用红装材料升成红装。', '徽章 4 格，同名 3 个合成升星。'] },
  { id: 'trial', name: '试炼', icon: 'icon.trial', lines: ['三个副本：英雄经验、强化石、守护兽经验，共用每天几次。', '一场打 30 秒，打掉的血越多奖励越多；档越高给得越多。', '打过的档可以扫荡。'] },
  { id: 'arena', name: '竞技场', icon: 'icon.arena', lines: ['用竞技券挑战别的玩家，赢了加积分、输了扣。', '布阵里「设为防守」，别人来打你时用这一队。', '竞技币在竞技场商店换东西；每天按排名发奖到邮箱。'] },
  { id: 'pond', name: '鱼塘', icon: 'bld.pond', lines: ['鱼塘一直在攒鱼，满了记得收；鱼能做菜。', '拾荒车派出去，回来带木头这些东西。'] },
  { id: 'animals', name: '动物', icon: 'animal.chicken.0', lines: ['建鸡舍、牛棚、猪圈、羊圈，买动物。', '饲料机用玉米、小麦做饲料；喂了饲料动物才产蛋、奶、肉。', '每栋有一只头领，就是守护兽。'] },
  { id: 'guard', name: '守护兽', icon: 'guard.goose', lines: ['布阵右下放一只守护兽带去打仗，不占 5 人位，过几回合自己放技能。', '喂饲料升级，满级用草料精华进阶。', '三条全体加成：洗炼换新的，看中的那条能锁住。'] },
  { id: 'workshop', name: '加工坊', icon: 'bld.mill', lines: ['磨坊、奶酪坊、果酱坊、甜品屋，把作物和动物产品做成加工品。', '加工品卖得贵、订单要，也是英雄爱吃的好菜。', '每栋要工人，升级排得多、做得快，还会还人。'] },
  { id: 'alliance', key: 'world', name: '世界', icon: 'icon.world', lines: ['世界里有 4 个联盟，朋友们都在麦浪谷，其他位置是 AI 玩家。', '地图上的村、镇、城被哪个联盟占着，那个联盟的人都有加成。', '开服头两天大家都在发育，不能互相打。'] },
  { id: 'alliance', name: '联盟', icon: 'icon.allycoin', lines: ['每天能捐金币、作物或菜，联盟升级，自己拿联盟币。', '联盟等级高了科技自动研究，全员都有加成。', '做菜、远征、加工时能请求帮助，盟友点一下就快一点；你也去帮别人。', '联盟币在联盟商店换技能书、洗炼石、碎片、装备箱。'] },
  { id: 'wboss', name: '世界BOSS', icon: 'icon.wboss', lines: ['每天一个世界 BOSS，7 个轮着来，各有抗性，换换阵容打得更多。', '每天能打几次，按最高一次的伤害排名，北京时间 0 点发奖。'] },
  { id: 'citywar', name: '城战', icon: 'map.castle', lines: ['联盟每天能对一座连着的城宣战，到北京时间 21 点前大家各自出征。', '一个个打城里的守军，打掉一个城防少一格；21 点城防打光就换主。', '占着的城给全联盟加成；打赢守军有战功，换战功商店的东西。', '布阵里「设为防守」，别人来打我们的城时就打这一队。'] },
  { id: 'relic', name: '藏品', icon: 'icon.relic', lines: ['藏品从野怪、活动里拿，在英雄页「藏品馆」看。', '一套 6 件，凑齐 2 / 4 / 6 件全体英雄加属性；重复的升星。'] },
  { id: 'farmhouse', name: '农舍', icon: 'bld.farmhouse', lines: ['盖农舍以后有三条科技：田园帮、自由客、机巧会。', '用农舍币点科技，那个阵营的英雄永久变强。'] },
  { id: 'core', name: '核芯', icon: 'item.coreMat', lines: ['英雄「养成」页有核芯格，核芯材料合成核芯，装上有特效。', '同一种核芯一个英雄只算一个；用材料升级。'] },
  { id: 'sw', name: '专武', icon: 'icon.sw', lines: ['3 星的英雄能激活专武，加生命和攻击。', '升到 5 级、10 级时招牌技能更强。'] },
  { id: 'wboss', key: 'land', name: '资源地', icon: 'land.wheat', lines: ['世界地图切到「资源地」，派一队英雄去占，一直出金币、木头、铁矿、鱼。', '占着的地别人会来抢；占地的英雄不能去远征。', '荒地野怪每天能打几次，打过的等级能扫荡，有机会掉藏品。'] },
  { id: 'farm', key: 'fest', name: '活动', icon: 'icon.fest', lines: ['开服活动：几个榜一个接一个开，跟所有人比，结束后领奖。', '首周目标攒够分送一个英雄。', '一个赛季几周，赛季结束发奖到邮箱；赛季币在转盘里转。'] },
  { id: 'farm', key: 'shop', name: '商城', icon: 'icon.shop', lines: ['商城里的东西要「申请」，管理员批了以后发到邮箱。', '邮箱里的东西点「领取」，或者「一键全领」。', '月卡每天自己点领；战令跟着日常、订单、闯关升级。'] },
  { id: 'tree', name: '果树', icon: 'tree.apple.2', lines: ['果树种在田里：点空地，种子面板选「果树」。', '种一次一直结果，不用浇水；结了点树收，不收会攒着。', '想要回这块地，点树「砍掉」，不退树苗钱。'] },
];

let page = 0;
export const helpPages = (s) => PAGES.filter((p) => hasFeature(s, p.id));
const wrap = (ctx, str, w, size) => wrapText(ctx, str, w, size); // 折行挪进 kit（11-02 更新说明也用）
registerPanel('help', {
  enter() { page = 0; },
  draw(ctx, view, ui, a) {
    const s = a.state, list = helpPages(s), box = fullBox(view);
    const inner = ui.panel(ctx, { ...box, title: '游戏说明', onClose: a.close });
    ui.back(ctx, view, a.close);
    if (page >= list.length) page = 0;
    // 页签：一行 4 个，小图标 + 名字
    const per = 5, gap = 5, cw = (inner.w - gap * (per - 1)) / per, ch = 34; // 13-14：页多了，一行 5 个
    list.forEach((p, i) => {
      const x = inner.x + (i % per) * (cw + gap), y = inner.y + Math.floor(i / per) * (ch + gap), on = i === page;
      ui.button(ctx, { id: 'help_' + (p.key || p.id), x, y, w: cw, h: ch, text: p.name, color: on ? 'yellow' : 'blue', size: p.name.length > 4 ? 11 : 13, onTap: () => { page = i; requestDraw(); } });
    });
    const p = list[page]; if (!p) return;
    const cy = inner.y + Math.ceil(list.length / per) * (ch + gap) + 6, chh = inner.y + inner.h - cy;
    card(ctx, { x: inner.x, y: cy, w: inner.w, h: chh });
    drawArt(ctx, p.icon, inner.x + 36, cy + 46, 50);
    text(ctx, p.name, inner.x + 72, cy + 34, { size: 22, align: 'left', color: C.ink, stroke: null });
    let ly = cy + 90; const size = 15, lh = 24;
    for (const para of p.lines) {
      text(ctx, '●', inner.x + 16, ly, { size: 9, color: '#8a6ad8', stroke: null });
      for (const l of wrap(ctx, para, inner.w - 44, size)) { text(ctx, l, inner.x + 28, ly, { size, align: 'left', color: C.ink, stroke: null }); ly += lh; }
      ly += 8;
    }
  },
});
