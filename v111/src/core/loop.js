// 主循环（规则三-11：别让手机发烫）
// - 没动画时不重画：只在 requestDraw() 或场景 update() 返回 true 时才画。
// - 帧率最多 60：高刷屏（120Hz）隔帧跳过。
// - 切后台停：pause() 后不再排帧，resume() 画一帧再看要不要继续。
// - 有倒计时的场景设 tickMs，空闲时按这个间隔重画一次（不是每帧）。
// 外部依赖都可以注入，方便 node 测试。
export function createLoop({ raf, setT = setTimeout, clearT = clearTimeout, getScene, draw, nowGame = () => 0, maxFps = 60 }) {
  const minGap = 1000 / maxFps - 2; // 留 2ms 余量，60Hz 屏不会误跳
  let dirty = true, scheduled = false, paused = false, last = 0, tickTimer = 0, wasAnim = false;
  const stats = { draws: 0, frames: 0 };

  function schedule() { if (!scheduled && !paused) { scheduled = true; raf(frame); } }
  function frame(ts) {
    scheduled = false;
    if (paused) return;
    if (last && ts - last < minGap) { schedule(); return; }
    const dt = last ? Math.min(ts - last, 100) : 16;
    last = ts; stats.frames++;
    const sc = getScene();
    const t = nowGame();
    let anim = false;
    if (sc && sc.update) anim = !!sc.update(dt, t);
    if (dirty || anim || wasAnim) { dirty = false; stats.draws++; draw(sc, t); } // 动画结束那一帧也要画（画最终样子）
    wasAnim = anim;
    if (anim) schedule();
    else { last = 0; armTick(sc); } // 空闲：下次唤醒时 dt 从 16 算起
  }
  function armTick(sc) {
    if (tickTimer) { clearT(tickTimer); tickTimer = 0; }
    const ms = sc && sc.tickMs;
    if (ms > 0 && !paused) tickTimer = setT(() => { tickTimer = 0; requestDraw(); }, ms);
  }
  function requestDraw() { dirty = true; schedule(); }
  return {
    requestDraw,
    pause() { paused = true; if (tickTimer) { clearT(tickTimer); tickTimer = 0; } },
    resume() { if (!paused) return; paused = false; last = 0; wasAnim = true; requestDraw(); },
    get paused() { return paused; },
    stats,
  };
}
