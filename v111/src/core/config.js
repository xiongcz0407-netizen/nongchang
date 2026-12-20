// 配置：src/config/*.json。加载页一次读完（loadConfig），之后同步用 cfg。
// node 测试用 tests/helpers.mjs 的 loadConfigFs()。
export const CFG_FILES = ['crops', 'levels', 'orders', 'store', 'quests', 'recipes', 'buildings', 'heroes', 'skills', 'monsters', 'stages', 'battle', 'gacha', 'items', 'shop', 'social', 'daily', 'midgame', 'gear', 'animals', 'workshops', 'world', 'changelog', 'trees', 'home', 'growth', 'season', 'shop_paid', 'guides', 'crowd'];
export const cfg = { crops: [], levels: {}, crop: {}, orders: {}, store: {}, quests: [], recipes: [], recipe: {}, buildings: {}, heroes: [], hero: {}, skills: {}, skill: {}, monsters: {}, monster: {}, stages: {}, stage: {}, battle: {}, gacha: {}, items: [], shop: {}, social: {}, daily: {}, midgame: {}, gear: {}, animals: {}, workshops: {}, world: {}, changelog: {}, trees: { trees: {} }, home: {}, growth: {}, season: {}, shop_paid: {}, guides: { main: [], features: [] } };

/** read(name) → 解析好的 JSON。浏览器默认用 fetch */
export async function loadConfig(read = async (n) => (await fetch(`src/config/${n}.json`, { cache: 'no-cache' })).json()) {
  const out = {};
  for (const n of CFG_FILES) out[n] = await read(n);
  setConfig(out);
  return cfg;
}
export function setConfig(o) {
  Object.assign(cfg, o);
  cfg.crop = Object.fromEntries((cfg.crops || []).map((c) => [c.id, c]));
  cfg.recipe = Object.fromEntries((cfg.recipes || []).map((r) => [r.id, r]));
  cfg.hero = Object.fromEntries((cfg.heroes || []).map((h) => [h.id, h]));
  cfg.skill = Object.fromEntries(Object.entries(cfg.skills || {}).filter(([k]) => !k.startsWith('_')));
  cfg.monster = Object.fromEntries(((cfg.monsters && cfg.monsters.list) || []).map((m) => [m.id, m]));
  cfg.stage = Object.fromEntries(((cfg.stages && cfg.stages.stages) || []).map((st) => [st.id, st]));
}
/** 新文件加进 CFG_FILES（1-03 订单任务、1-04 菜谱） */
export function addConfigFiles(...names) { for (const n of names) if (!CFG_FILES.includes(n)) CFG_FILES.push(n); }
