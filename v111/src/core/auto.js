// 自动生产 + 自动续种（3-06，设计06 第六节，10 级）
// s.auto = { kitchen: 菜 id | null, replant: { 地块 id: 作物 id } }
// 厨房：排队格空了、原料够就自己加；原料不够停（autoView 的 stalled）。田地：收完自动种回同一种，钱不够就停。
import { cfg } from './config.js';
import { bus } from './events.js';
import { hasFeature } from './level.js';
import { produce, queueSlots, recipeView, recipeUnlocked } from './kitchen.js';
import { plant, getPlot } from './farm.js';

export const autoOpen = (s) => hasFeature(s, 'auto');
/** 厨房自动做哪道菜（null = 关） */
export function setAutoKitchen(s, recipeId, t) {
  if (!autoOpen(s)) return { ok: false, reason: 'locked' };
  if (recipeId && (!cfg.recipe[recipeId] || !recipeUnlocked(s, cfg.recipe[recipeId]))) return { ok: false, reason: 'bad' };
  s.auto.kitchen = recipeId || null;
  bus.emit('auto', { kitchen: s.auto.kitchen });
  if (recipeId) autoTick(s, t);
  return { ok: true };
}
/** 每秒调（main.js）：厨房自动补排队 */
export function autoTick(s, t) {
  const id = s.auto.kitchen; if (!id || !s.kitchen.built) return 0;
  let n = 0;
  while (s.kitchen.queue.length < queueSlots(s) && recipeView(s, id).ok && produce(s, id, t).ok) n++;
  return n;
}
/** { kitchen, stalled(开着但原料不够、排队又空着) } */
export function autoView(s) {
  const id = s.auto.kitchen;
  return { kitchen: id, stalled: !!id && s.kitchen.built && s.kitchen.queue.length < queueSlots(s) && !recipeView(s, id).ok };
}
/** 某块地收完自动种回：crop = null 关掉 */
export function setReplant(s, plotId, crop) {
  if (!hasFeature(s, 'replant')) return { ok: false, reason: 'locked' };
  if (!getPlot(s, plotId)) return { ok: false, reason: 'noPlot' };
  if (crop) s.auto.replant[plotId] = crop; else delete s.auto.replant[plotId];
  return { ok: true };
}
/** 「收完自动种回」开关：开 = 现在种的这些地都记住 */
export function setReplantAll(s, on) {
  if (!hasFeature(s, 'replant')) return { ok: false, reason: 'locked' };
  s.auto.replant = {};
  if (on) for (const p of s.plots) if (p.crop) s.auto.replant[p.id] = p.crop;
  return { ok: true };
}
/** 接到事件总线：收获后自动种回（钱不够就不种） */
export function attachAuto(getState) {
  return bus.on('harvested', (d) => {
    const s = getState(); if (!s || !hasFeature(s, 'replant')) return;
    const crop = s.auto.replant[d.plotId]; if (!crop) return;
    const r = plant(s, d.plotId, crop, d.t || s.t);
    if (r.ok) bus.emit('replanted', { plotId: d.plotId, crop });
  });
}
