// 英雄（开发2，4-01）：设计06 第一节「画法」。一个 Q 版小人画法 + 每个英雄一份外观表（颜色、帽子、手里的东西、特征）。
// 登记（素材 id 照 heroes.json 的 art）：
//   hero.<id>        战斗小人站着（脚底锚点，size = 身高 48）
//   hero.<id>.atk    战斗小人出手（武器挥出去 / 举起来）
//   hero.<id>.big    大立绘（脚底锚点，size = 身高 160；列表卡片、详情、抽卡「新英雄！」用）
//   icon.faction.<field|forest|craft|star>、icon.role.<tank|warrior|archer|mage|healer>
// 现画（会动）：drawQualityFrame(ctx, x, y, w, h, q, t) 品质边框（N 灰、R 蓝、SR 紫带光、SSR 橙金 + 流光 + 星星）
import { reg, ICON, rr, star, circle, fs } from './draw.js';
import { ell, leaf } from './iso.js';

const OL = '#2a1a10';
export const FACTION = { field: { name: '田园', col: '#6fbf3a', dark: '#2f6a1c' }, forest: { name: '山林', col: '#2f9a6a', dark: '#145a3a' }, craft: { name: '工匠', col: '#e8901a', dark: '#7a4208' }, star: { name: '星辰', col: '#8a5ad8', dark: '#3a1a7a' } };
// 12-06（开发1 临时补，13-08 开发2 重做）：3 阵营 田园帮 field / 自由客 free（原山林）/ 机巧会 craft（工匠 + 星辰）
FACTION.field.name = '田园帮'; FACTION.craft.name = '机巧会'; FACTION.free = { ...FACTION.forest, name: '自由客' };
export const QUALITY = { N: { col: '#9a98a8', light: '#d8d6e0', dark: '#4a4858' }, R: { col: '#3b8cf0', light: '#9fd0ff', dark: '#123a7a' }, SR: { col: '#9a4af0', light: '#d8b0ff', dark: '#3a127a' }, SSR: { col: '#f5a316', light: '#ffe77a', dark: '#7a3a06' } };
// 12-06（开发1 临时补，13-08 开发2 重做）：五档品质 稀有 C 绿 / 史诗 B 蓝 / 传说 A 紫 / 传说+ S 橙 / 超凡 X 红；OLDQ 把新档对回老档，老画法里「SR / SSR 发光」照旧
Object.assign(QUALITY, { C: { col: '#4cb050', light: '#b6f0a8', dark: '#1d5a22' }, B: QUALITY.R, A: QUALITY.SR, S: QUALITY.SSR, X: { col: '#e8402e', light: '#ffb0a0', dark: '#7a1208' } });
export const OLDQ = { C: 'N', B: 'R', A: 'SR', S: 'SSR', X: 'SSR' };
// 13-08：品质 5 档的字（画面上不再出现 N / R / SR / SSR）；老字母也认
const QL = { C: '稀有', B: '史诗', A: '传说', S: '传说+', X: '超凡', N: '稀有', R: '史诗', SR: '传说', SSR: '传说+' };
export const qLabel = (q) => QL[q] || q;
/** 抽卡 / 动画分档：0 稀有、1 史诗、2 传说、3 传说+、4 超凡 */
export const qTier = (q) => ({ C: 0, N: 0, B: 1, R: 1, A: 2, SR: 2, S: 3, SSR: 3, X: 4 })[q] ?? 0;
// 阵营颜色（13-08 重做）：田园帮绿、自由客蓝、机巧会橙
FACTION.free = { name: '自由客', col: '#3a8ad8', dark: '#173a7a' };

// ——— 外观表 ———
// skin 肤色；shirt / pants 衣服；hat 帽子类型 + 颜色；hair；prop 手里的东西；x 特征
const L = {
  scarecrow_knight: { skin: '#e8c88a', shirt: '#b07a3a', pants: '#6a4a2a', hat: ['straw', '#f2c75a'], prop: 'pitchfork', x: ['barrel', 'eyeGlow', 'strawTufts'] },
  pumpkin_witch: { skin: '#ffd9b8', shirt: '#6a3ab0', pants: '#4a2a8a', hat: ['pumpkin', '#ff8a1a'], hair: '#3a1a5a', prop: 'starStaff', x: ['cape'] },
  panda_chef: { skin: '#ffffff', shirt: '#ffffff', pants: '#3a3a4a', hat: ['chef', '#ffffff'], prop: 'wok', x: ['panda', 'apron'] },
  hawk_hunter: { skin: '#f0c89a', shirt: '#2f7a3a', pants: '#5a4a2a', hat: ['hood', '#2f8a3a'], prop: 'longbow', x: ['hawk'] },
  spade_grandpa: { skin: '#f2c8a0', shirt: '#8a6a4a', pants: '#3a5a8a', hat: ['bald', '#e8e8e8'], prop: 'spade', x: ['beard'] },
  bee_sister: { skin: '#ffe0c0', shirt: '#ffd23f', pants: '#2a2a2a', hat: ['antenna', '#2a2a2a'], hair: '#5a3a1a', prop: 'wand', x: ['stripes', 'wings'] },
  mech_cowboy: { skin: '#f0c08a', shirt: '#c0603a', pants: '#3a4a6a', hat: ['cowboy', '#8a5a2a'], prop: 'guns', x: ['robotArm'] },
  star_seer: { skin: '#ffe0c8', shirt: '#2a3a8a', pants: '#2a3a8a', hat: ['wizard', '#2a3a8a'], hair: '#e8e8ff', prop: 'crystal', x: ['robeStars', 'robe'] },
  woodcutter_bear: { skin: '#a8703a', shirt: '#d8403a', pants: '#3a4a6a', hat: ['bear', '#a8703a'], prop: 'axe', x: ['plaid', 'bear'] },
  baker: { skin: '#ffd8b0', shirt: '#ffffff', pants: '#8a6a4a', hat: ['chefSmall', '#ffffff'], hair: '#8a5a2a', prop: 'baguette', x: ['apron'] },
  goose_boy: { skin: '#ffd8b0', shirt: '#4fa6e8', pants: '#6a4a2a', hat: ['cap', '#e8413b'], hair: '#5a3a1a', prop: 'slingshot', x: ['goose'] },
  mushroom_girl: { skin: '#ffe0c8', shirt: '#ffb0c8', pants: '#8a5a3a', hat: ['mushroom', '#e8413b'], hair: '#c07a3a', prop: 'basket' },
  mechanic: { skin: '#f0c08a', shirt: '#3a6ab0', pants: '#3a6ab0', hat: ['cap', '#f5b316'], hair: '#2a1a10', prop: 'wrench', x: ['oil'] },
  painter: { skin: '#ffe0c8', shirt: '#f2f0e8', pants: '#3a3a5a', hat: ['beret', '#c0303a'], hair: '#2a1a10', prop: 'brush', x: ['paint'] },
  shepherd: { skin: '#f0c89a', shirt: '#f2efe0', pants: '#6a5a3a', hat: ['none', '#8a5a2a'], hair: '#8a5a2a', prop: 'crook', x: ['wool'] },
  ranger: { skin: '#f0c89a', shirt: '#3a7a2a', pants: '#5a4a2a', hat: ['leaf', '#4fae32'], hair: '#5a3a1a', prop: 'shortbow' },
  farmer: { skin: '#f0c89a', shirt: '#4f8ae0', pants: '#6a4a2a', hat: ['straw', '#e8c86a'], prop: 'hoe' },
  hunter: { skin: '#e8b88a', shirt: '#8a6a3a', pants: '#4a3a2a', hat: ['none', '#3a2a1a'], hair: '#3a2a1a', prop: 'shortbow' },
  smith: { skin: '#e8b080', shirt: '#6a6a7a', pants: '#3a3a4a', hat: ['bald', '#2a1a10'], prop: 'hammer', x: ['apronLeather'] },
  apprentice: { skin: '#ffe0c8', shirt: '#8a6ad8', pants: '#4a3a7a', hat: ['none', '#4a2a1a'], hair: '#4a2a1a', prop: 'stick' },
  // 8-06 中期新英雄 6 个（设计08 第十一节；名字 / 阵营 / 职业给开发1 配置用，见第 8-06 项结果文档）
  goose_general: { skin: '#ffe0c0', shirt: '#c8d0dc', pants: '#3a4a7a', hat: ['helmet', '#d8dee8'], prop: 'gooseBanner', x: ['armor', 'gooseFlock', 'cape'], cape: '#c0303a' },
  icecream_witch: { skin: '#ffe6d8', shirt: '#ff9ac8', pants: '#8a5ad8', hat: ['icecream', '#ffd8e8'], hair: '#9ae0ff', prop: 'coneStaff', x: ['cape', 'sprinkles', 'robe'], cape: '#6ad0f0' },
  lamp_miner: { skin: '#f0c08a', shirt: '#8a6a3a', pants: '#3a4a6a', hat: ['minerHelmet', '#f5b316'], hair: '#2a1a10', prop: 'slingshot', x: ['apronLeather', 'oil'] },
  bog_herbalist: { skin: '#ffe0c8', shirt: '#5a8a4a', pants: '#4a3a2a', hat: ['bamboo', '#a8b86a'], hair: '#2a1a10', prop: 'herbs', x: ['teaBasket', 'robe'] },
  paddy_frog: { skin: '#7ac84a', shirt: '#f2e0a0', pants: '#3a6a8a', hat: ['none', '#e8c86a'], prop: 'spade', x: ['frog'] },
  cane_boy: { skin: '#ffd8b0', shirt: '#e8f0c0', pants: '#6a4a2a', hat: ['none', '#3a2a1a'], hair: '#3a2a1a', prop: 'shortbow', x: ['caneBundle'] },
};
export const HERO_LOOKS = L;

// ——— 手里的东西：在右手 (0,0)，朝上，k = 缩放；a = 转角 ———
function prop(c, kind, k) {
  const wood = (x0, y0, x1, y1, w = 2.4) => { c.strokeStyle = OL; c.lineWidth = (w + 1.6) * k; c.lineCap = 'round'; c.beginPath(); c.moveTo(x0 * k, y0 * k); c.lineTo(x1 * k, y1 * k); c.stroke(); c.strokeStyle = '#b07a42'; c.lineWidth = w * k; c.stroke(); };
  const metal = (path) => { c.beginPath(); path(); fs(c, '#c8d0dc', OL, 1.2 * k); };
  switch (kind) {
    case 'pitchfork': wood(0, 10, 0, -26); metal(() => { c.moveTo(-6 * k, -24 * k); c.lineTo(6 * k, -24 * k); c.lineTo(6 * k, -22 * k); c.lineTo(-6 * k, -22 * k); }); for (const dx of [-6, 0, 6]) { c.strokeStyle = OL; c.lineWidth = 2.6 * k; c.beginPath(); c.moveTo(dx * k, -23 * k); c.lineTo(dx * k, -33 * k); c.stroke(); c.strokeStyle = '#d8e0ea'; c.lineWidth = 1.2 * k; c.stroke(); } break;
    case 'starStaff': wood(0, 10, 0, -24, 2.2); star(c, 0, -30 * k, 8 * k, 3.6 * k); fs(c, '#ffe25a', '#8a5a08', 1.2 * k); circle(c, 0, -30 * k, 2 * k); fs(c, '#fff'); break;
    case 'wok': ell(c, 2 * k, -4 * k, 11 * k, 9 * k); fs(c, '#3a3a44', OL, 1.4 * k); ell(c, 2 * k, -4 * k, 7 * k, 5.5 * k); fs(c, '#55556a'); c.strokeStyle = '#8a5a2a'; c.lineWidth = 2.4 * k; c.beginPath(); c.moveTo(12 * k, -4 * k); c.lineTo(18 * k, -4 * k); c.stroke(); break;
    case 'longbow': c.strokeStyle = OL; c.lineWidth = 4 * k; c.beginPath(); c.arc(-6 * k, -6 * k, 20 * k, -1.2, 1.2); c.stroke(); c.strokeStyle = '#a8703a'; c.lineWidth = 2.4 * k; c.stroke(); c.strokeStyle = '#eee'; c.lineWidth = 0.8 * k; c.beginPath(); c.moveTo(-6 * k + Math.cos(-1.2) * 20 * k, -6 * k + Math.sin(-1.2) * 20 * k); c.lineTo(-6 * k + Math.cos(1.2) * 20 * k, -6 * k + Math.sin(1.2) * 20 * k); c.stroke(); break;
    case 'shortbow': c.strokeStyle = OL; c.lineWidth = 3.6 * k; c.beginPath(); c.arc(-4 * k, -4 * k, 13 * k, -1.1, 1.1); c.stroke(); c.strokeStyle = '#c08a50'; c.lineWidth = 2 * k; c.stroke(); c.strokeStyle = '#eee'; c.lineWidth = 0.8 * k; c.beginPath(); c.moveTo(-4 * k + Math.cos(-1.1) * 13 * k, -4 * k + Math.sin(-1.1) * 13 * k); c.lineTo(-4 * k + Math.cos(1.1) * 13 * k, -4 * k + Math.sin(1.1) * 13 * k); c.stroke(); break;
    case 'spade': wood(0, 8, 0, -16); metal(() => { c.moveTo(-5 * k, -16 * k); c.lineTo(5 * k, -16 * k); c.lineTo(4 * k, -26 * k); c.quadraticCurveTo(0, -30 * k, -4 * k, -26 * k); c.closePath(); }); break;
    case 'wand': wood(0, 6, 0, -14, 1.8); circle(c, 0, -17 * k, 3.4 * k); fs(c, '#ffe25a', '#8a5a08', 1 * k); for (const a of [0, 2.1, 4.2]) { circle(c, Math.cos(a) * 6 * k, -17 * k + Math.sin(a) * 6 * k, 1.1 * k); fs(c, '#fff8a0'); } break;
    case 'guns': for (const dx of [0, -14]) { rr(c, dx * k - 2 * k, -4 * k, 4 * k, 7 * k, 1 * k); fs(c, '#6a3a1a', OL, 1 * k); rr(c, dx * k - 2 * k, -14 * k, 4 * k, 11 * k, 1 * k); fs(c, '#a8b0c0', OL, 1 * k); } break;
    case 'crystal': circle(c, 0, -8 * k, 8 * k); { const g = c.createRadialGradient(-3 * k, -11 * k, 1, 0, -8 * k, 8 * k); g.addColorStop(0, '#ffffff'); g.addColorStop(1, '#7ab8ff'); fs(c, g, '#1a3a8a', 1.2 * k); } rr(c, -6 * k, -1 * k, 12 * k, 4 * k, 1 * k); fs(c, '#c08a3a', OL, 1 * k); star(c, 2 * k, -10 * k, 2.4 * k, 1 * k); fs(c, '#fff'); break;
    case 'axe': wood(0, 10, 0, -22, 2.8); metal(() => { c.moveTo(0, -24 * k); c.lineTo(12 * k, -26 * k); c.quadraticCurveTo(15 * k, -18 * k, 12 * k, -12 * k); c.lineTo(0, -14 * k); c.closePath(); }); break;
    case 'baguette': c.save(); c.rotate(0.05); rr(c, -3.5 * k, -30 * k, 7 * k, 36 * k, 3.5 * k); fs(c, '#e8a850', '#7a4a10', 1.2 * k); c.strokeStyle = '#c0802a'; c.lineWidth = 1.2 * k; for (const yy of [-24, -16, -8]) { c.beginPath(); c.moveTo(-2.5 * k, yy * k); c.lineTo(2.5 * k, (yy - 4) * k); c.stroke(); } c.restore(); break;
    case 'slingshot': wood(0, 6, 0, -6, 2); c.strokeStyle = OL; c.lineWidth = 3.6 * k; c.beginPath(); c.moveTo(0, -6 * k); c.lineTo(-5 * k, -14 * k); c.moveTo(0, -6 * k); c.lineTo(5 * k, -14 * k); c.stroke(); c.strokeStyle = '#b07a42'; c.lineWidth = 2 * k; c.stroke(); c.strokeStyle = '#e8413b'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(-5 * k, -14 * k); c.lineTo(0, -9 * k); c.lineTo(5 * k, -14 * k); c.stroke(); break;
    case 'basket': c.beginPath(); c.arc(0, -2 * k, 7 * k, Math.PI, 0); c.strokeStyle = OL; c.lineWidth = 2.6 * k; c.stroke(); c.strokeStyle = '#c08a50'; c.lineWidth = 1.4 * k; c.stroke(); rr(c, -8 * k, -2 * k, 16 * k, 9 * k, 3 * k); fs(c, '#c08a50', OL, 1.2 * k); circle(c, -3 * k, -3 * k, 3 * k); fs(c, '#e8413b', OL, 0.8 * k); circle(c, 3 * k, -3 * k, 2.6 * k); fs(c, '#f2e0c8', OL, 0.8 * k); break;
    case 'wrench': c.save(); c.rotate(-0.2); rr(c, -2 * k, -20 * k, 4 * k, 26 * k, 1.5 * k); fs(c, '#b8c0cc', OL, 1.2 * k); c.beginPath(); c.arc(0, -22 * k, 5.5 * k, 0.6, Math.PI * 2 - 0.6 + Math.PI); fs(c, '#b8c0cc', OL, 1.2 * k); c.restore(); break;
    case 'brush': wood(0, 6, 0, -18, 2); c.beginPath(); c.moveTo(-2.5 * k, -18 * k); c.quadraticCurveTo(0, -28 * k, 2.5 * k, -18 * k); c.closePath(); fs(c, '#e8413b', OL, 1 * k); break;
    case 'crook': wood(0, 10, 0, -22, 2.4); c.strokeStyle = OL; c.lineWidth = 4 * k; c.beginPath(); c.arc(-5 * k, -22 * k, 5 * k, 0, Math.PI, true); c.stroke(); c.strokeStyle = '#b07a42'; c.lineWidth = 2.4 * k; c.stroke(); break;
    case 'hoe': wood(0, 10, 0, -22); metal(() => { c.moveTo(0, -24 * k); c.lineTo(-10 * k, -22 * k); c.lineTo(-10 * k, -17 * k); c.lineTo(0, -20 * k); c.closePath(); }); break;
    case 'hammer': wood(0, 8, 0, -14, 2.6); rr(c, -7 * k, -22 * k, 14 * k, 8 * k, 1.5 * k); fs(c, '#7a7a8a', OL, 1.2 * k); break;
    case 'gooseBanner': wood(0, 10, 0, -34, 2.4); c.beginPath(); c.moveTo(0, -34 * k); c.lineTo(18 * k, -31 * k); c.lineTo(14 * k, -26 * k); c.lineTo(18 * k, -21 * k); c.lineTo(0, -21 * k); c.closePath(); fs(c, '#e8413b', OL, 1.2 * k); ell(c, 8 * k, -27 * k, 3.6 * k, 2.6 * k); fs(c, '#fff', OL, 0.7 * k); circle(c, 10.5 * k, -29.5 * k, 1.5 * k); fs(c, '#fff', OL, 0.6 * k); circle(c, 0, -35 * k, 2.2 * k); fs(c, '#ffd23f', OL, 0.8 * k); break;
    case 'coneStaff': wood(0, 10, 0, -18, 2); c.beginPath(); c.moveTo(-5 * k, -18 * k); c.lineTo(5 * k, -18 * k); c.lineTo(0, -6 * k); c.closePath(); fs(c, '#e8a84a', OL, 1.1 * k); for (const [dy, col, r] of [[-21, '#ff9ac8', 5.4], [-27, '#9ae0ff', 4.6], [-32, '#fff2b0', 3.8]]) { circle(c, 0, dy * k, r * k); fs(c, col, OL, 1 * k); } circle(c, 0, -36 * k, 1.8 * k); fs(c, '#e8413b'); star(c, 6 * k, -32 * k, 2.6 * k, 1 * k); fs(c, '#fff'); break;
    case 'teapot': ell(c, 2 * k, -4 * k, 8 * k, 7 * k); fs(c, '#3a8a6a', OL, 1.3 * k); rr(c, -1 * k, -13 * k, 6 * k, 3 * k, 1 * k); fs(c, '#3a8a6a', OL, 1 * k); circle(c, 2 * k, -14 * k, 1.6 * k); fs(c, '#e8c86a', OL, 0.7 * k); c.strokeStyle = OL; c.lineWidth = 2.6 * k; c.beginPath(); c.moveTo(9 * k, -6 * k); c.lineTo(14 * k, -11 * k); c.stroke(); c.strokeStyle = '#3a8a6a'; c.lineWidth = 1.4 * k; c.stroke(); for (const dx of [12, 15]) { c.strokeStyle = 'rgba(255,255,255,.7)'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(dx * k, -14 * k); c.quadraticCurveTo((dx + 2) * k, -17 * k, dx * k, -20 * k); c.stroke(); } break;
    case 'lantern': wood(0, 6, 0, -12, 2); c.strokeStyle = OL; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(0, -12 * k); c.lineTo(0, -14 * k); c.stroke(); { c.save(); c.shadowColor = '#ffb030'; c.shadowBlur = 8 * k; ell(c, 0, -21 * k, 7 * k, 7.5 * k); fs(c, '#e8302a', OL, 1.2 * k); c.restore(); } c.strokeStyle = 'rgba(120,10,10,.6)'; c.lineWidth = 0.9 * k; for (const dx of [-3.5, 0, 3.5]) { c.beginPath(); c.ellipse(0, -21 * k, Math.abs(dx) * k + 0.1, 7.3 * k, 0, 0, Math.PI * 2); c.stroke(); } rr(c, -3.5 * k, -30 * k, 7 * k, 2.4 * k, 0.8 * k); fs(c, '#ffd23f', OL, 0.8 * k); rr(c, -3.5 * k, -14.5 * k, 7 * k, 2.4 * k, 0.8 * k); fs(c, '#ffd23f', OL, 0.8 * k); c.strokeStyle = '#ffd23f'; c.lineWidth = 1 * k; c.beginPath(); c.moveTo(0, -12 * k); c.lineTo(0, -8 * k); c.stroke(); break;
    case 'rod': c.strokeStyle = OL; c.lineWidth = 3 * k; c.beginPath(); c.moveTo(0, 8 * k); c.quadraticCurveTo(4 * k, -16 * k, 14 * k, -34 * k); c.stroke(); c.strokeStyle = '#c08a50'; c.lineWidth = 1.6 * k; c.stroke(); c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 0.7 * k; c.beginPath(); c.moveTo(14 * k, -34 * k); c.lineTo(17 * k, -12 * k); c.stroke(); circle(c, 17 * k, -11 * k, 1.8 * k); fs(c, '#e8413b', OL, 0.6 * k); break;
    case 'pail': c.beginPath(); c.arc(0, -6 * k, 6 * k, Math.PI, 0); c.strokeStyle = OL; c.lineWidth = 1.8 * k; c.stroke(); c.beginPath(); c.moveTo(-6 * k, -5 * k); c.lineTo(6 * k, -5 * k); c.lineTo(5 * k, 6 * k); c.lineTo(-5 * k, 6 * k); c.closePath(); fs(c, '#b8c0cc', OL, 1.2 * k); ell(c, 0, -5 * k, 6 * k, 1.8 * k); fs(c, '#ffffff', OL, 0.8 * k); c.fillStyle = '#8a92a0'; c.fillRect(-5.5 * k, 0, 11 * k, 1.2 * k); break;
    case 'herbs': wood(0, 6, 0, -8, 1.6); for (const [a, l, col] of [[-0.5, 12, '#4fae32'], [0, 15, '#6fbf3a'], [0.5, 12, '#3f8f28'], [-0.2, 10, '#8ad05a']]) leaf(c, Math.sin(a) * 4 * k, -10 * k, l * k, 3 * k, -Math.PI / 2 + a, col, OL, 0.6 * k); circle(c, -3 * k, -20 * k, 2 * k); fs(c, '#ff8ac8', OL, 0.6 * k); circle(c, 4 * k, -18 * k, 1.8 * k); fs(c, '#fff', OL, 0.6 * k); c.strokeStyle = '#c0303a'; c.lineWidth = 1.6 * k; c.beginPath(); c.moveTo(-3 * k, -6 * k); c.lineTo(3 * k, -6 * k); c.stroke(); break;
    case 'stick': wood(0, 8, 1, -20, 2); circle(c, 1 * k, -21 * k, 2.6 * k); fs(c, '#9fe0ff', '#1a5a8a', 0.8 * k); break;
    default: break;
  }
}

// ——— 小人：脚底 (x,y)，k = 身高/48；pose 'idle' | 'atk' ———
function chibi(c, x, y, k, lk, pose) {
  const X = lk.x || [], has = (n) => X.includes(n), atk = pose === 'atk';
  c.save(); c.translate(x, y);
  if (atk) c.rotate(0.06);
  ell(c, 0, 0, 12 * k, 3.4 * k); fs(c, 'rgba(0,0,0,.25)');
  // 披风（身后）
  if (has('cape')) { c.beginPath(); c.moveTo(-8 * k, -26 * k); c.quadraticCurveTo(-14 * k, -10 * k, -11 * k, -2 * k); c.lineTo(11 * k, -2 * k); c.quadraticCurveTo(14 * k, -10 * k, 8 * k, -26 * k); c.closePath(); fs(c, lk.cape || '#4a1a7a', OL, 1.3 * k); }
  if (has('wings')) { for (const sx of [-1, 1]) { ell(c, sx * 12 * k, -25 * k, 7 * k, 4.5 * k, sx * -0.6); fs(c, 'rgba(220,240,255,.85)', '#5a7a9a', 1 * k); } }
  // 腿
  const robe = has('robe');
  if (!robe) for (const lx of [-4, 4]) { rr(c, lx * k - 3 * k, -12 * k, 6 * k, 11 * k, 2 * k); fs(c, lk.pants, OL, 1.3 * k); rr(c, lx * k - 3.6 * k, -3 * k, 7.2 * k, 3.6 * k, 1.5 * k); fs(c, '#4a2a1a', OL, 1 * k); }
  // 身体
  c.beginPath();
  if (robe) { c.moveTo(-8 * k, -26 * k); c.lineTo(8 * k, -26 * k); c.lineTo(11 * k, 0); c.lineTo(-11 * k, 0); }
  else if (has('barrel')) { ell(c, 0, -18 * k, 11 * k, 9 * k); }
  else { c.moveTo(-8.5 * k, -11 * k); c.lineTo(8.5 * k, -11 * k); c.lineTo(7 * k, -27 * k); c.lineTo(-7 * k, -27 * k); }
  c.closePath(); fs(c, lk.shirt, OL, 1.4 * k);
  if (has('barrel')) { c.strokeStyle = '#5a3a1a'; c.lineWidth = 1.6 * k; for (const yy of [-23, -13]) { c.beginPath(); c.moveTo(-10 * k, yy * k); c.quadraticCurveTo(0, (yy + 2) * k, 10 * k, yy * k); c.stroke(); } c.strokeStyle = 'rgba(90,58,26,.5)'; for (const xx of [-5, 0, 5]) { c.beginPath(); c.moveTo(xx * k, -26 * k); c.lineTo(xx * k, -10 * k); c.stroke(); } }
  if (has('strawTufts')) { c.strokeStyle = '#f2c75a'; c.lineWidth = 1.4 * k; for (const [sx, sy] of [[-10, -12], [10, -12], [-9, -24], [9, -24]]) { c.beginPath(); c.moveTo(sx * k, sy * k); c.lineTo((sx + Math.sign(sx) * 4) * k, (sy + 2) * k); c.moveTo(sx * k, sy * k); c.lineTo((sx + Math.sign(sx) * 3) * k, (sy - 2) * k); c.stroke(); } }
  if (has('apron') || has('apronLeather')) { rr(c, -6 * k, -22 * k, 12 * k, 14 * k, 2 * k); fs(c, has('apronLeather') ? '#7a4a2a' : '#f8f8f8', OL, 1 * k); }
  if (has('stripes')) { c.save(); c.beginPath(); c.moveTo(-8.5 * k, -11 * k); c.lineTo(8.5 * k, -11 * k); c.lineTo(7 * k, -27 * k); c.lineTo(-7 * k, -27 * k); c.closePath(); c.clip(); c.fillStyle = '#2a2a2a'; for (const yy of [-24, -18, -13]) c.fillRect(-10 * k, yy * k, 20 * k, 2.6 * k); c.restore(); }
  if (has('plaid')) { c.save(); c.beginPath(); c.moveTo(-8.5 * k, -11 * k); c.lineTo(8.5 * k, -11 * k); c.lineTo(7 * k, -27 * k); c.lineTo(-7 * k, -27 * k); c.closePath(); c.clip(); c.strokeStyle = 'rgba(40,10,10,.5)'; c.lineWidth = 1.4 * k; for (let i = -8; i <= 8; i += 4) { c.beginPath(); c.moveTo(i * k, -28 * k); c.lineTo(i * k, -10 * k); c.stroke(); } for (let j = -26; j <= -12; j += 4) { c.beginPath(); c.moveTo(-9 * k, j * k); c.lineTo(9 * k, j * k); c.stroke(); } c.restore(); }
  if (has('robeStars')) { for (const [sx, sy] of [[-4, -18], [5, -10], [-6, -6], [3, -22]]) { star(c, sx * k, sy * k, 1.8 * k, 0.8 * k); fs(c, '#ffe25a'); } }
  if (has('wool')) { for (const [sx, sy] of [[-5, -22], [0, -24], [5, -22], [-4, -16], [4, -16]]) { circle(c, sx * k, sy * k, 2.6 * k); fs(c, '#fffaf0', '#b8b0a0', 0.8 * k); } }
  if (has('armor')) { rr(c, -8 * k, -26 * k, 16 * k, 6 * k, 2 * k); fs(c, '#e8eef6', OL, 1 * k); circle(c, 0, -17 * k, 3.4 * k); fs(c, '#ffd23f', OL, 1 * k); ell(c, 0, -17.6 * k, 1.6 * k, 1.2 * k); fs(c, '#fff'); for (const sx of [-1, 1]) { ell(c, sx * 9 * k, -25 * k, 4 * k, 3 * k); fs(c, '#d8dee8', OL, 1 * k); } }
  if (has('sprinkles')) { const cols = ['#ffe25a', '#6ad0f0', '#ff6a8a', '#8ae06a']; [[-5, -22], [4, -19], [-2, -14], [6, -8], [-6, -6], [1, -4]].forEach(([sx, sy], i) => { c.save(); c.translate(sx * k, sy * k); c.rotate(i * 1.1); c.fillStyle = cols[i % 4]; c.fillRect(-1.4 * k, -0.5 * k, 2.8 * k, 1 * k); c.restore(); }); }
  if (has('teaBasket')) { rr(c, -12 * k, -24 * k, 6 * k, 10 * k, 2 * k); fs(c, '#c08a50', OL, 1 * k); for (const dy of [-26, -25]) leaf(c, -9 * k, dy * k, 5 * k, 2 * k, -0.6, '#4fae32', OL, 0.5 * k); }
  // 左手（后面那只）
  c.strokeStyle = OL; c.lineWidth = 4.6 * k; c.lineCap = 'round';
  c.beginPath(); c.moveTo(-7 * k, -24 * k); c.lineTo(-11 * k, -15 * k); c.stroke(); c.strokeStyle = lk.shirt; c.lineWidth = 3 * k; c.stroke();
  circle(c, -11 * k, -14 * k, 2.4 * k); fs(c, has('robotArm') ? '#c8d0dc' : lk.skin, OL, 1 * k);
  // 头
  const hx = 0, hy = -36 * k, R = 11 * k;
  if (has('panda') || has('bear')) {
    const ear = has('panda') ? '#2a2a2a' : lk.skin;
    for (const sx of [-1, 1]) { circle(c, hx + sx * 8 * k, hy - 8 * k, 4 * k); fs(c, ear, OL, 1.3 * k); }
  }
  circle(c, hx, hy, R); fs(c, lk.skin, OL, 1.5 * k);
  if (lk.hair && !['hood', 'wizard', 'pumpkin', 'helmet'].includes(lk.hat[0]) && !(lk.x || []).includes('frog')) { c.beginPath(); c.arc(hx, hy - 1 * k, R, Math.PI * 1.05, Math.PI * 1.95); c.quadraticCurveTo(hx, hy - 4 * k, hx - R * 0.98, hy - 3 * k); fs(c, lk.hair, OL, 1.2 * k); }
  // 脸
  if (has('panda')) { for (const sx of [-1, 1]) { ell(c, hx + sx * 4.5 * k, hy + 0.5 * k, 3 * k, 3.6 * k, sx * 0.4); fs(c, '#2a2a2a'); } }
  const eyeCol = has('eyeGlow') ? '#ffe25a' : has('panda') ? '#ffffff' : OL;
  for (const sx of [-1, 1]) { circle(c, hx + sx * 4 * k, hy + 1 * k, 1.7 * k); fs(c, eyeCol); if (has('eyeGlow')) { c.save(); c.shadowColor = '#ffe25a'; c.shadowBlur = 6 * k; circle(c, hx + sx * 4 * k, hy + 1 * k, 1.4 * k); fs(c, '#fff8c0'); c.restore(); } }
  if (has('bear') || has('panda')) { ell(c, hx, hy + 5 * k, 4.5 * k, 3.2 * k); fs(c, has('panda') ? '#f2f2f2' : '#e0b88a', OL, 0.8 * k); circle(c, hx, hy + 4 * k, 1.4 * k); fs(c, '#2a2a2a'); }
  else { ell(c, hx - 6.5 * k, hy + 4.5 * k, 2.2 * k, 1.3 * k); fs(c, 'rgba(255,110,110,.45)'); ell(c, hx + 6.5 * k, hy + 4.5 * k, 2.2 * k, 1.3 * k); fs(c, 'rgba(255,110,110,.45)'); c.beginPath(); c.arc(hx, hy + 4.5 * k, atk ? 2.4 * k : 2 * k, 0.15, Math.PI - 0.15); if (atk) fs(c, '#8a2a2a', OL, 1 * k); else { c.strokeStyle = OL; c.lineWidth = 1.1 * k; c.stroke(); } }
  if (has('beard')) { c.beginPath(); c.moveTo(hx - 8 * k, hy + 2 * k); c.quadraticCurveTo(hx - 7 * k, hy + 14 * k, hx, hy + 15 * k); c.quadraticCurveTo(hx + 7 * k, hy + 14 * k, hx + 8 * k, hy + 2 * k); c.quadraticCurveTo(hx, hy + 7 * k, hx - 8 * k, hy + 2 * k); fs(c, '#f2f2f2', '#8a8a8a', 1 * k); }
  if (has('oil')) { ell(c, hx + 5 * k, hy + 6 * k, 2.6 * k, 1.6 * k, 0.4); fs(c, 'rgba(40,40,40,.6)'); }
  if (has('paint')) { circle(c, hx - 6 * k, hy + 7 * k, 1.4 * k); fs(c, '#3b8cf0'); circle(c, hx + 2 * k, hy + 9 * k, 1.1 * k); fs(c, '#f5b316'); }
  if (has('frog')) { for (const sx of [-1, 1]) { circle(c, hx + sx * 6 * k, hy - 8 * k, 4.6 * k); fs(c, lk.skin, OL, 1.2 * k); circle(c, hx + sx * 6 * k, hy - 8 * k, 2.2 * k); fs(c, OL); circle(c, hx + sx * 6.6 * k, hy - 8.8 * k, 0.8 * k); fs(c, '#fff'); } c.beginPath(); c.arc(hx, hy + 2 * k, 7 * k, 0.25, Math.PI - 0.25); c.strokeStyle = OL; c.lineWidth = 1.2 * k; c.stroke(); }
  if (has('caneBundle')) { c.save(); c.translate(-9 * k, -22 * k); c.rotate(-0.35); for (const dx of [-2, 1, 4]) { rr(c, (dx - 1.4) * k, -14 * k, 2.8 * k, 26 * k, 1 * k); fs(c, '#a8c84a', OL, 0.8 * k); c.strokeStyle = '#6a8a2a'; c.lineWidth = 0.8 * k; for (const yy of [-8, 0, 8]) { c.beginPath(); c.moveTo((dx - 1.4) * k, yy * k); c.lineTo((dx + 1.4) * k, yy * k); c.stroke(); } } leaf(c, 1 * k, -16 * k, 9 * k, 2.6 * k, -1.2, '#6fbf3a', OL, 0.6 * k); c.restore(); }
  // 帽子
  const [ht, hc] = lk.hat;
  const brim = (w, h, yy) => { ell(c, hx, hy + yy * k, w * k, h * k); fs(c, hc, OL, 1.3 * k); };
  switch (ht) {
    case 'straw': brim(17, 4.6, -6); c.beginPath(); c.arc(hx, hy - 6 * k, 9 * k, Math.PI, 0); fs(c, hc, OL, 1.3 * k); c.fillStyle = '#e8413b'; c.fillRect(hx - 9 * k, hy - 9 * k, 18 * k, 2.6 * k); break;
    case 'pumpkin': ell(c, hx, hy - 8 * k, 13 * k, 8 * k); fs(c, hc, '#7a3a08', 1.4 * k); c.strokeStyle = '#c05a08'; c.lineWidth = 1.2 * k; for (const dx of [-5, 0, 5]) { c.beginPath(); c.moveTo(hx + dx * k, hy - 15 * k); c.quadraticCurveTo(hx + dx * 1.4 * k, hy - 8 * k, hx + dx * k, hy - 1 * k); c.stroke(); } rr(c, hx - 1.5 * k, hy - 20 * k, 3 * k, 6 * k, 1 * k); fs(c, '#3a7a22', OL, 0.8 * k); leaf(c, hx + 1 * k, hy - 18 * k, 6 * k, 2.6 * k, 1.2, '#4fae32', OL, 0.6 * k); break;
    case 'chef': rr(c, hx - 8 * k, hy - 14 * k, 16 * k, 6 * k, 1 * k); fs(c, hc, OL, 1.2 * k); for (const [dx, r] of [[-5, 5], [0, 6], [5, 5]]) { circle(c, hx + dx * k, hy - 18 * k, r * k); fs(c, hc, OL, 1.2 * k); } rr(c, hx - 8 * k, hy - 14 * k, 16 * k, 5 * k, 1 * k); fs(c, hc); break;
    case 'chefSmall': rr(c, hx - 7 * k, hy - 13 * k, 14 * k, 5 * k, 1 * k); fs(c, hc, OL, 1.1 * k); circle(c, hx, hy - 16 * k, 5 * k); fs(c, hc, OL, 1.1 * k); rr(c, hx - 7 * k, hy - 13 * k, 14 * k, 4 * k, 1 * k); fs(c, hc); break;
    case 'hood': c.beginPath(); c.moveTo(hx - 13 * k, hy + 6 * k); c.quadraticCurveTo(hx - 14 * k, hy - 14 * k, hx, hy - 16 * k); c.quadraticCurveTo(hx + 10 * k, hy - 16 * k, hx + 13 * k, hy + 6 * k); c.quadraticCurveTo(hx + 8 * k, hy - 8 * k, hx, hy - 9 * k); c.quadraticCurveTo(hx - 8 * k, hy - 8 * k, hx - 13 * k, hy + 6 * k); fs(c, hc, OL, 1.3 * k); break;
    case 'antenna': c.strokeStyle = OL; c.lineWidth = 1.2 * k; for (const sx of [-1, 1]) { c.beginPath(); c.moveTo(hx + sx * 3 * k, hy - 10 * k); c.quadraticCurveTo(hx + sx * 6 * k, hy - 18 * k, hx + sx * 8 * k, hy - 18 * k); c.stroke(); circle(c, hx + sx * 8 * k, hy - 18 * k, 1.8 * k); fs(c, hc); } break;
    case 'cowboy': brim(17, 4, -7); c.beginPath(); c.moveTo(hx - 8 * k, hy - 7 * k); c.lineTo(hx - 7 * k, hy - 17 * k); c.quadraticCurveTo(hx, hy - 14 * k, hx + 7 * k, hy - 17 * k); c.lineTo(hx + 8 * k, hy - 7 * k); c.closePath(); fs(c, hc, OL, 1.3 * k); c.fillStyle = '#3a2a1a'; c.fillRect(hx - 8 * k, hy - 10 * k, 16 * k, 2 * k); break;
    case 'wizard': c.beginPath(); c.moveTo(hx - 12 * k, hy - 5 * k); c.lineTo(hx + 3 * k, hy - 30 * k); c.lineTo(hx + 12 * k, hy - 5 * k); c.closePath(); fs(c, hc, OL, 1.3 * k); brim(14, 3.4, -5); star(c, hx + 1 * k, hy - 16 * k, 3 * k, 1.3 * k); fs(c, '#ffe25a'); break;
    case 'bear': break;
    case 'minerHelmet': c.beginPath(); c.arc(hx, hy - 2 * k, 11.5 * k, Math.PI, 0); fs(c, hc, OL, 1.3 * k); ell(c, hx, hy - 2 * k, 14 * k, 3 * k); fs(c, hc, OL, 1.2 * k); rr(c, hx - 4 * k, hy - 12 * k, 8 * k, 6 * k, 2 * k); fs(c, '#5a5a6a', OL, 1 * k); c.save(); c.shadowColor = '#fff8a0'; c.shadowBlur = 10 * k; circle(c, hx, hy - 9 * k, 2.6 * k); fs(c, '#fff8c0'); c.restore(); c.beginPath(); c.moveTo(hx + 2 * k, hy - 10 * k); c.lineTo(hx + 22 * k, hy - 18 * k); c.lineTo(hx + 22 * k, hy - 2 * k); c.closePath(); fs(c, 'rgba(255,248,160,.25)'); break;
    case 'helmet': c.beginPath(); c.arc(hx, hy - 2 * k, 11.5 * k, Math.PI, 0); c.lineTo(hx + 11.5 * k, hy + 1 * k); c.lineTo(hx - 11.5 * k, hy + 1 * k); c.closePath(); fs(c, hc, OL, 1.3 * k); c.fillStyle = '#ffd23f'; c.fillRect(hx - 11 * k, hy - 3 * k, 22 * k, 2 * k); rr(c, hx - 1.2 * k, hy - 13.5 * k, 2.4 * k, 11 * k, 1 * k); fs(c, '#ffd23f', OL, 0.8 * k); c.beginPath(); c.moveTo(hx, hy - 13 * k); c.quadraticCurveTo(hx - 10 * k, hy - 24 * k, hx - 14 * k, hy - 12 * k); c.quadraticCurveTo(hx - 6 * k, hy - 16 * k, hx, hy - 13 * k); fs(c, '#ffffff', OL, 1 * k); ell(c, hx - 4 * k, hy - 8 * k, 3 * k, 1.5 * k, -0.4); fs(c, 'rgba(255,255,255,.7)'); break;
    case 'icecream': c.beginPath(); c.moveTo(hx - 10 * k, hy - 6 * k); c.lineTo(hx + 10 * k, hy - 6 * k); c.lineTo(hx + 2 * k, hy + 0.5 * k); c.closePath(); for (const [dx, dy, r, col] of [[-6, -10, 6, '#ff9ac8'], [6, -10, 6, '#9ae0ff'], [0, -16, 6.5, hc]]) { circle(c, hx + dx * k, hy + dy * k, r * k); fs(c, col, OL, 1.2 * k); } for (const [dx, dy, col] of [[-6, -12, '#ffe25a'], [5, -9, '#ff6a8a'], [1, -19, '#8ae06a'], [-2, -14, '#6ad0f0']]) { c.fillStyle = col; c.fillRect(hx + dx * k, hy + dy * k, 2.4 * k, 0.9 * k); } circle(c, hx + 1 * k, hy - 23 * k, 2.6 * k); fs(c, '#e8302a', OL, 0.9 * k); c.strokeStyle = '#2a7a1a'; c.lineWidth = 0.9 * k; c.beginPath(); c.moveTo(hx + 1 * k, hy - 25 * k); c.quadraticCurveTo(hx + 3 * k, hy - 28 * k, hx + 5 * k, hy - 28 * k); c.stroke(); break;
    case 'bamboo': c.beginPath(); c.moveTo(hx - 17 * k, hy - 4 * k); c.lineTo(hx, hy - 16 * k); c.lineTo(hx + 17 * k, hy - 4 * k); c.quadraticCurveTo(hx, hy - 1 * k, hx - 17 * k, hy - 4 * k); fs(c, hc, OL, 1.3 * k); c.strokeStyle = 'rgba(120,80,20,.5)'; c.lineWidth = 0.8 * k; for (const dx of [-10, -5, 5, 10]) { c.beginPath(); c.moveTo(hx, hy - 15 * k); c.lineTo(hx + dx * k, hy - 4 * k + Math.abs(dx) * 0.05 * k); c.stroke(); } circle(c, hx, hy - 16 * k, 1.6 * k); fs(c, '#a87a2a', OL, 0.6 * k); break;
    case 'kerchief': c.beginPath(); c.arc(hx, hy - 2 * k, 11 * k, Math.PI * 1.02, Math.PI * 1.98); c.quadraticCurveTo(hx, hy - 6 * k, hx - 11 * k, hy - 2.5 * k); fs(c, hc, OL, 1.2 * k); for (const [dx, dy] of [[-5, -8], [2, -10], [6, -6], [-1, -5]]) { circle(c, hx + dx * k, hy + dy * k, 1 * k); fs(c, '#fff'); } c.beginPath(); c.moveTo(hx + 9 * k, hy - 4 * k); c.lineTo(hx + 15 * k, hy - 1 * k); c.lineTo(hx + 12 * k, hy - 6 * k); c.closePath(); fs(c, hc, OL, 1 * k); break;
    case 'cap': c.beginPath(); c.arc(hx, hy - 3 * k, 10.5 * k, Math.PI, 0); fs(c, hc, OL, 1.3 * k); ell(c, hx + 9 * k, hy - 3 * k, 7 * k, 2.2 * k); fs(c, hc, OL, 1.2 * k); break;
    case 'mushroom': ell(c, hx, hy - 7 * k, 16 * k, 9 * k); c.save(); c.beginPath(); c.rect(hx - 20 * k, hy - 20 * k, 40 * k, 14 * k); c.clip(); ell(c, hx, hy - 6 * k, 16 * k, 10 * k); fs(c, hc, OL, 1.3 * k); c.restore(); for (const [dx, dy, r] of [[-8, -9, 2.4], [2, -12, 2.8], [9, -8, 2]]) { circle(c, hx + dx * k, hy + dy * k, r * k); fs(c, '#fff'); } break;
    case 'beret': ell(c, hx - 1 * k, hy - 9 * k, 11 * k, 5 * k, -0.15); fs(c, hc, OL, 1.3 * k); rr(c, hx - 1 * k, hy - 16 * k, 2 * k, 3 * k, 1 * k); fs(c, hc, OL, 0.8 * k); break;
    case 'leaf': for (const a of [-0.9, -0.3, 0.3, 0.9]) leaf(c, hx + a * 6 * k, hy - 8 * k, 10 * k, 4 * k, a, hc, '#1f5a12', 0.8 * k); break;
    case 'bald': if (lk.hat[1] !== '#2a1a10') { c.beginPath(); c.arc(hx, hy, R, Math.PI * 0.85, Math.PI * 1.15); c.strokeStyle = hc; c.lineWidth = 3 * k; c.stroke(); c.beginPath(); c.arc(hx, hy, R, -0.15, 0.15); c.stroke(); } ell(c, hx - 4 * k, hy - 7 * k, 3 * k, 1.6 * k, -0.4); fs(c, 'rgba(255,255,255,.6)'); break;
    default: break;
  }
  // 右手 + 拿的东西
  const ang = atk ? (['longbow', 'shortbow', 'guns', 'slingshot', 'crystal', 'wok'].includes(lk.prop) ? -0.2 : 1.2) : 0.15;
  c.save(); c.translate(10 * k, -16 * k); c.rotate(ang); prop(c, lk.prop, k); c.restore();
  c.strokeStyle = OL; c.lineWidth = 4.6 * k; c.beginPath(); c.moveTo(7 * k, -24 * k); c.lineTo(10 * k, -16 * k); c.stroke(); c.strokeStyle = has('robotArm') ? '#a8b0c0' : lk.shirt; c.lineWidth = 3 * k; c.stroke();
  circle(c, 10 * k, -16 * k, 2.4 * k); fs(c, has('robotArm') ? '#c8d0dc' : lk.skin, OL, 1 * k);
  // 跟着的小动物
  if (has('hawk')) { const bx = -9 * k, by = -29 * k; ell(c, bx, by, 4 * k, 3.2 * k); fs(c, '#8a5a2a', OL, 1 * k); circle(c, bx - 2 * k, by - 3 * k, 2.4 * k); fs(c, '#f2f2f2', OL, 0.9 * k); c.beginPath(); c.moveTo(bx - 4 * k, by - 3 * k); c.lineTo(bx - 6 * k, by - 2 * k); c.lineTo(bx - 4 * k, by - 2 * k); fs(c, '#f5b316'); }
  if (has('goose')) { const gx = -15 * k, gy = -1 * k; ell(c, gx, gy - 4 * k, 5 * k, 4 * k); fs(c, '#ffffff', OL, 1 * k); c.strokeStyle = OL; c.lineWidth = 3.4 * k; c.beginPath(); c.moveTo(gx + 2 * k, gy - 6 * k); c.quadraticCurveTo(gx + 3 * k, gy - 12 * k, gx, gy - 13 * k); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2 * k; c.stroke(); circle(c, gx, gy - 13 * k, 2.2 * k); fs(c, '#fff', OL, 0.8 * k); c.beginPath(); c.moveTo(gx - 2 * k, gy - 13 * k); c.lineTo(gx - 5 * k, gy - 12 * k); c.lineTo(gx - 2 * k, gy - 11.5 * k); fs(c, '#ff9a1a'); }
  if (has('gooseFlock')) for (const [gx, gy, sc] of [[-17, 0, 1], [16, 1, 0.8]]) { const q = k * sc; ell(c, gx * k, gy * k - 4 * q, 5 * q, 4 * q); fs(c, '#ffffff', OL, 1 * q); c.strokeStyle = OL; c.lineWidth = 3.4 * q; c.beginPath(); c.moveTo(gx * k + 2 * q * Math.sign(gx) * -1, gy * k - 6 * q); c.quadraticCurveTo(gx * k, gy * k - 12 * q, gx * k - 2 * q * Math.sign(gx), gy * k - 13 * q); c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 2 * q; c.stroke(); circle(c, gx * k - 2 * q * Math.sign(gx), gy * k - 13 * q, 2.2 * q); fs(c, '#fff', OL, 0.8 * q); c.beginPath(); const bx = gx * k - 4 * q * Math.sign(gx); c.moveTo(bx, gy * k - 13.5 * q); c.lineTo(bx - 3 * q * Math.sign(gx), gy * k - 12.5 * q); c.lineTo(bx, gy * k - 12 * q); fs(c, '#ff9a1a'); rr(c, gx * k - 3 * q, gy * k - 14.5 * q, 4 * q, 1.6 * q, 0.6 * q); fs(c, '#c0303a'); }
  if (has('fish')) { const fx = -14 * k, fy = -12 * k; ell(c, fx, fy, 5 * k, 2.4 * k, 0.3); fs(c, '#6ab0e8', OL, 0.9 * k); c.beginPath(); c.moveTo(fx - 4 * k, fy - 1 * k); c.lineTo(fx - 8 * k, fy - 4 * k); c.lineTo(fx - 8 * k, fy + 2 * k); c.closePath(); fs(c, '#4a90d0', OL, 0.8 * k); circle(c, fx + 2.6 * k, fy - 0.6 * k, 0.7 * k); fs(c, OL); }
  c.restore();
}

// 大立绘：脚下光圈 + 同一个小人放大（更多细节靠放大自然出来）
function big(c, x, y, s, lk) {
  const k = s / 48;
  const g = c.createRadialGradient(x, y, 2, x, y, 30 * k); g.addColorStop(0, 'rgba(255,255,220,.75)'); g.addColorStop(1, 'rgba(255,255,220,0)');
  c.fillStyle = g; c.fillRect(x - 30 * k, y - 12 * k, 60 * k, 24 * k);
  chibi(c, x, y, k, lk, 'idle');
}

for (const [id, lk] of Object.entries(L)) {
  reg(`hero.${id}`, { size: 48, w: 84, h: 78, ax: 42, ay: 70 }, (c, x, y, s) => chibi(c, x, y, s / 48, lk, 'idle'));
  reg(`hero.${id}.atk`, { size: 48, w: 84, h: 78, ax: 42, ay: 70 }, (c, x, y, s) => chibi(c, x, y, s / 48, lk, 'atk'));
  reg(`hero.${id}.big`, { size: 160, w: 270, h: 240, ax: 135, ay: 222 }, (c, x, y, s) => big(c, x, y, s, lk));
}

// ——— 阵营 / 职业图标 ———
const FI = {
  field: (c, x, y, r) => { leaf(c, x - r * 0.15, y + r * 0.6, r * 1.2, r * 0.45, -0.4, '#8fdc5c', '#1f5a12', r * 0.08); leaf(c, x + r * 0.1, y + r * 0.6, r * 1.1, r * 0.4, 0.5, '#6fbf3a', '#1f5a12', r * 0.08); },
  forest: (c, x, y, r) => { c.beginPath(); c.moveTo(x, y - r * 0.8); c.lineTo(x + r * 0.6, y + r * 0.2); c.lineTo(x - r * 0.6, y + r * 0.2); c.closePath(); fs(c, '#3fbf6a', '#145a3a', r * 0.08); c.beginPath(); c.moveTo(x, y - r * 0.4); c.lineTo(x + r * 0.75, y + r * 0.6); c.lineTo(x - r * 0.75, y + r * 0.6); c.closePath(); fs(c, '#2f9a5a', '#145a3a', r * 0.08); },
  craft: (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, d = i % 2 ? r * 0.55 : r * 0.8; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); fs(c, '#ffb03a', '#7a4208', r * 0.08); circle(c, x, y, r * 0.22); fs(c, '#fff', '#7a4208', r * 0.06); },
  free: (c, x, y, r) => { c.beginPath(); c.ellipse(x, y + r * 0.25, r * 0.85, r * 0.28, 0, 0, Math.PI * 2); fs(c, '#f0c860', '#5a3a08', r * 0.08); c.beginPath(); c.ellipse(x, y - r * 0.05, r * 0.42, r * 0.42, 0, Math.PI, 0); c.closePath(); fs(c, '#f0c860', '#5a3a08', r * 0.08); c.fillStyle = '#c83a2a'; c.fillRect(x - r * 0.42, y + r * 0.02, r * 0.84, r * 0.12); c.beginPath(); c.moveTo(x + r * 0.25, y - r * 0.1); c.quadraticCurveTo(x + r * 0.75, y - r * 0.75, x + r * 0.55, y - r * 0.85); c.quadraticCurveTo(x + r * 0.35, y - r * 0.5, x + r * 0.25, y - r * 0.1); fs(c, '#ffffff', '#3a3a5a', r * 0.06); }, // 自由客：草帽 + 羽毛
  star: (c, x, y, r) => { star(c, x, y, r * 0.85, r * 0.38); fs(c, '#c8a0ff', '#3a1a7a', r * 0.08); star(c, x + r * 0.5, y - r * 0.5, r * 0.25, r * 0.1); fs(c, '#fff'); },
};
for (const [f, fn] of Object.entries(FI)) reg(`icon.faction.${f}`, ICON, (c, x, y, s) => { const r = s / 2; circle(c, x, y, r * 0.95); fs(c, FACTION[f].dark, '#fff', s * 0.05); fn(c, x, y, r * 0.75); });
const RI = {
  tank: (c, x, y, r) => { c.beginPath(); c.moveTo(x - r * 0.6, y - r * 0.6); c.lineTo(x + r * 0.6, y - r * 0.6); c.lineTo(x + r * 0.6, y); c.quadraticCurveTo(x + r * 0.5, y + r * 0.6, x, y + r * 0.8); c.quadraticCurveTo(x - r * 0.5, y + r * 0.6, x - r * 0.6, y); c.closePath(); fs(c, '#9fb8d8', OL, r * 0.1); },
  warrior: (c, x, y, r) => { c.save(); c.translate(x, y); c.rotate(-0.78); rr(c, -r * 0.1, -r * 0.85, r * 0.2, r * 1.2, r * 0.05); fs(c, '#e8eef6', OL, r * 0.08); rr(c, -r * 0.35, r * 0.3, r * 0.7, r * 0.14, r * 0.05); fs(c, '#f5b316', OL, r * 0.08); c.restore(); },
  archer: (c, x, y, r) => { c.beginPath(); c.arc(x - r * 0.3, y, r * 0.75, -1.2, 1.2); c.strokeStyle = OL; c.lineWidth = r * 0.22; c.stroke(); c.strokeStyle = '#c08a50'; c.lineWidth = r * 0.12; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = r * 0.08; c.beginPath(); c.moveTo(x - r * 0.4, y); c.lineTo(x + r * 0.8, y); c.stroke(); },
  mage: (c, x, y, r) => { c.strokeStyle = '#8a5a2a'; c.lineWidth = r * 0.16; c.beginPath(); c.moveTo(x - r * 0.4, y + r * 0.8); c.lineTo(x + r * 0.2, y - r * 0.3); c.stroke(); circle(c, x + r * 0.3, y - r * 0.45, r * 0.32); fs(c, '#9fe0ff', '#1a5a8a', r * 0.08); },
  healer: (c, x, y, r) => { rr(c, x - r * 0.22, y - r * 0.7, r * 0.44, r * 1.4, r * 0.1); fs(c, '#ff6a6a', OL, r * 0.08); rr(c, x - r * 0.7, y - r * 0.22, r * 1.4, r * 0.44, r * 0.1); fs(c, '#ff6a6a', OL, r * 0.08); rr(c, x - r * 0.2, y - r * 0.2, r * 0.4, r * 0.4, 0); fs(c, '#ff6a6a'); },
};
for (const [ro, fn] of Object.entries(RI)) reg(`icon.role.${ro}`, ICON, (c, x, y, s) => { const r = s / 2; circle(c, x, y, r * 0.95); fs(c, '#3a2f72', '#fff', s * 0.05); fn(c, x, y, r * 0.7); });

/** 品质边框（会动，现画）：(x,y,w,h) 卡片框，q = N/R/SR/SSR，t = 毫秒 */
export function drawQualityFrame(c, x, y, w, h, q, t = 0) {
  const Q = QUALITY[q] || QUALITY.N, r = Math.min(14, w * 0.12), tier = qTier(q); q = tier >= 3 ? 'SSR' : tier === 2 ? 'SR' : OLDQ[q] || q; // 传说+ / 超凡 流光，传说发光
  c.save();
  if (q === 'SR' || q === 'SSR') { c.shadowColor = Q.light; c.shadowBlur = q === 'SSR' ? (tier === 4 ? 20 : 14) + 6 * Math.sin(t / 300) : 10; }
  rr(c, x, y, w, h, r); c.lineWidth = q === 'SSR' ? (tier === 4 ? 6 : 5) : 4; c.strokeStyle = Q.col; c.stroke();
  c.restore();
  c.save(); rr(c, x + 2, y + 2, w - 4, h - 4, r - 2); c.lineWidth = 1.5; c.strokeStyle = Q.light; c.stroke(); c.restore();
  if (q === 'SSR') {
    // 流光：一道亮光沿边框转
    const per = 2 * (w + h), p = ((t / 1400) % 1) * per;
    const pt = (d) => { d = ((d % per) + per) % per; if (d < w) return [x + d, y]; d -= w; if (d < h) return [x + w, y + d]; d -= h; if (d < w) return [x + w - d, y + h]; d -= w; return [x, y + h - d]; };
    c.save(); c.lineCap = 'round';
    for (let i = 0; i < 14; i++) { const [a, b] = pt(p - i * 4), [a2, b2] = pt(p - i * 4 - 4); c.strokeStyle = tier === 4 ? `rgba(255,200,170,${(1 - i / 14) * 0.95})` : `rgba(255,255,220,${(1 - i / 14) * 0.95})`; c.lineWidth = 5; c.beginPath(); c.moveTo(a, b); c.lineTo(a2, b2); c.stroke(); }
    c.restore();
    // 星星粒子
    for (let i = 0; i < 5; i++) {
      const ph = ((t / 1000 + i * 0.37) % 1), sx = x + ((i * 0.31 + 0.12) % 1) * w, sy = y + h - ph * h * 0.9;
      c.globalAlpha = Math.sin(ph * Math.PI); star(c, sx, sy, 4, 1.6, 4, 0); fs(c, '#fff8c0'); c.globalAlpha = 1;
    }
  }
}
