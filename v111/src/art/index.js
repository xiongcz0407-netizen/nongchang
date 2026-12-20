// 画面层入口（开发2）：import 各画法文件（各自 registerArt 登记到 src/core/sprites.js），boot.js 读这个文件后统一预渲染。
// 界面贴图用这里的 drawArt（按想要的大小换算 scale，再调 drawSprite）；漏登记的 id 画洋红「?」。
import { drawSprite, artInfo } from '../core/sprites.js';
import './icons.js';
import './land.js';
import './crops.js';
import './dishes.js';
import './buildings.js';
import './workshops.js';
import './gear.js';
import './monsters2.js';
import './wboss.js';
import './animals.js';
import './home12.js'; // 12-09 开发1 占位
export { PEN_ANIMAL, GUARD_IDS } from './animals.js';
export { CHAPTER_MONS } from './monsters2.js';
export { WBOSS, REALM } from './wboss.js';
export { EQUIP_ART } from './gear.js';
import './people.js';
import './heroes.js';
import './monsters.js';
import './newicons.js'; // 13-08：新货币图标（H08）
import './world12.js'; // 13-12：世界和活动小图
import './shop13.js'; // 13-13：商城 / 邮箱小图
import './lively.js'; // 16-01：热闹感小图
export { hasArt, artIds, artInfo } from '../core/sprites.js';
export { drawIsland, drawWaste, drawMist, plotNeedBob, drawBridge } from './land.js';
export { drawSmoke } from './buildings.js';
export { CROP_IDS, cropSway, cropSparkle } from './crops.js';
export { drawQualityFrame, FACTION, QUALITY, HERO_LOOKS, qLabel, qTier } from './heroes.js';
export { MON_IDS, ITEM_IDS } from './monsters.js';
export { drawSlash, drawArrow, drawOrb, drawHeal, drawHit, drawUltimate } from './battlefx.js';

/** 贴一个素材，size = 想要的大小（和登记时的 size 同一个量：图标直径、地块宽、建筑占地宽、人身高）
 *  opt { flip: 左右翻（人朝左）, rot: 绕锚点转（作物晃）, alpha } */
export function drawArt(ctx, id, x, y, size, opt) {
  const a = artInfo(id);
  if (!a) {
    ctx.save(); ctx.fillStyle = '#ff00ff'; ctx.font = `bold ${Math.round(size * 0.8)}px sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('?', x, y); ctx.restore();
    return false;
  }
  const sc = size / (a.size || a.w);
  if (!opt || (!opt.flip && !opt.rot && opt.alpha === undefined)) return drawSprite(ctx, id, x, y, sc);
  ctx.save();
  if (opt.alpha !== undefined) ctx.globalAlpha *= opt.alpha;
  ctx.translate(x, y);
  if (opt.rot) ctx.rotate(opt.rot);
  if (opt.flip) ctx.scale(-1, 1);
  const r = drawSprite(ctx, id, 0, 0, sc);
  ctx.restore();
  return r;
}
/** 登记时的参考大小 */
export const artSize = (id) => { const a = artInfo(id); return a ? a.size || a.w : 0; };
/** 建筑按等级的 id：0 级就是配置里的 id，往上 `${id}.${lv}`（没画那么多级就用最高的） */
export function bldId(id, lv = 0) { for (let l = lv; l > 0; l--) if (artInfo(`${id}.${l}`)) return `${id}.${l}`; return id; }
/** 居民帧：npc.<衣服 0～2>.<idle|walk0|walk1|hoe0|hoe1> */
export const npcId = (c, act = 'idle', frame = 0) => `npc.${c % 3}.${act === 'idle' ? 'idle' : act + (frame ? 1 : 0)}`;

// 13-06：出图的静态图在后台下好，一张张盖掉代码画（src/art/imgart.js）
import { loadImgArt } from './imgart.js';
if (typeof window !== 'undefined' && typeof document !== 'undefined') setTimeout(() => loadImgArt(), 0);
