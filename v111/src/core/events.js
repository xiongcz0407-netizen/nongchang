// 小事件总线：逻辑发事件（升级、解锁、收获…），界面订阅。on() 返回取消函数。
export function createBus() {
  const map = new Map();
  return {
    on(name, fn) { if (!map.has(name)) map.set(name, new Set()); map.get(name).add(fn); return () => map.get(name).delete(fn); },
    off(name, fn) { map.get(name)?.delete(fn); },
    emit(name, data) { for (const fn of [...(map.get(name) || [])]) { try { fn(data); } catch (e) { console.error('[事件]', name, e); } } },
    clear() { map.clear(); },
  };
}
/** 全局总线：逻辑和界面共用 */
export const bus = createBus();
