// 头像（开发2）：好友 / 来访的人按 uk 固定一个居民头像 face.0～5；AI 邻居（uk 'ai_' 开头）用它自己的 face.ai.0～7
import { game } from '../core/game.js';
import { isAI, getNeighbor } from '../core/neighbors.js';
export function faceOf(uk) {
  if (isAI(uk)) { const nb = game.state && game.state.neighbors ? getNeighbor(game.state, uk) : null; return `face.ai.${nb ? nb.face % 8 : 0}`; }
  return `face.${[...String(uk)].reduce((a, c) => a + c.charCodeAt(0), 0) % 6}`;
}
