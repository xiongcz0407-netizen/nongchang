// 屏幕：手机上铺满；电脑上（窗口偏宽）居中一个 9:19.5 的手机框。画布像素比最多 2。
// view（给场景用，单位 CSS 像素）：
//   w, h          画面宽高
//   dpr           实际用的像素比（≤ 2）
//   safe          { top, bottom, left, right } 安全区（上至少 24、下至少 12）
//   capsule       { x, y, w, h } 右上角微信胶囊按钮的位置：这块不要放东西
export const PHONE_RATIO = 9 / 19.5;
export const MAX_DPR = 2;
export const view = { w: 390, h: 844, dpr: 1, safe: { top: 24, bottom: 12, left: 0, right: 0 }, capsule: { x: 296, y: 28, w: 87, h: 32 } };

/** 纯计算（node 测试用）：给窗口大小、系统安全区、设备像素比 → 手机框大小和 view */
/** 触屏设备（手机 / 平板）：17-04 一律铺满。pointer: coarse 或有 ontouchstart */
export const isTouchDevice = () => typeof window !== 'undefined' && ((window.matchMedia && window.matchMedia('(pointer: coarse)').matches) || 'ontouchstart' in window || (navigator.maxTouchPoints || 0) > 0);
export function computeView(winW, winH, env = {}, devDpr = 1) {
  // 17-04：触屏一律铺满（iPhone Safari 有地址栏时可见区域 390×664 比 9:16 宽，以前被当成电脑画成小手机框）；横屏手机也铺满。
  // 只有鼠标设备、而且窗口比 9:16 宽，才画居中的手机框
  const phoneLike = !!env.touch || winW / winH <= 9 / 16 + 0.001;
  let w, h;
  if (phoneLike) { w = winW; h = winH; }
  else { h = Math.min(winH - 24, 900); w = Math.round(h * PHONE_RATIO); }
  const safe = {
    top: Math.max(env.top || 0, 24), bottom: Math.max(env.bottom || 0, 12),
    left: env.left || 0, right: env.right || 0,
  };
  const cw = 87, ch = 32;
  const capsule = { x: w - safe.right - 7 - cw, y: safe.top + 4, w: cw, h: ch };
  return { phoneLike, w, h, dpr: Math.min(devDpr || 1, MAX_DPR), safe, capsule };
}

function readEnvSafe() {
  const d = document.createElement('div');
  d.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:env(safe-area-inset-top) env(safe-area-inset-right) env(safe-area-inset-bottom) env(safe-area-inset-left)';
  document.body.appendChild(d);
  const cs = getComputedStyle(d);
  const r = { top: parseFloat(cs.paddingTop) || 0, right: parseFloat(cs.paddingRight) || 0, bottom: parseFloat(cs.paddingBottom) || 0, left: parseFloat(cs.paddingLeft) || 0 };
  d.remove();
  return r;
}

/** 把 #phone 和画布摆好；窗口变化时重算并调 onResize */
export function setupView(phone, canvas, onResize) {
  const ctx = canvas.getContext('2d');
  const apply = () => {
    const v = computeView(window.innerWidth, window.innerHeight, { ...readEnvSafe(), touch: isTouchDevice() }, window.devicePixelRatio);
    document.body.classList.toggle('desktop', !v.phoneLike);
    phone.style.width = v.w + 'px'; phone.style.height = v.h + 'px';
    canvas.style.width = v.w + 'px'; canvas.style.height = v.h + 'px';
    canvas.width = Math.round(v.w * v.dpr); canvas.height = Math.round(v.h * v.dpr);
    Object.assign(view, { w: v.w, h: v.h, dpr: v.dpr, safe: v.safe, capsule: v.capsule });
    onResize && onResize(view);
  };
  apply();
  window.addEventListener('resize', apply);
  return { ctx, apply };
}

/** 触摸 / 鼠标 → 场景的 pointer(ev) / wheel(ev)，坐标是画面内的 CSS 像素 */
export function setupInput(canvas, getScene, after) {
  const act = new Map();
  const pos = (e) => { const r = canvas.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };
  const send = (type, e) => {
    const p = pos(e);
    if (type === 'down' || type === 'move') act.set(e.pointerId, p);
    const ev = { type, id: e.pointerId, x: p.x, y: p.y, pointers: [...act].map(([id, q]) => ({ id, x: q.x, y: q.y })) };
    if (type === 'up' || type === 'cancel') act.delete(e.pointerId);
    const sc = getScene();
    if (sc && sc.pointer) sc.pointer(ev);
    after && after();
  };
  canvas.style.touchAction = 'none';
  canvas.addEventListener('pointerdown', (e) => { canvas.setPointerCapture?.(e.pointerId); send('down', e); });
  canvas.addEventListener('pointermove', (e) => { if (act.has(e.pointerId)) send('move', e); });
  canvas.addEventListener('pointerup', (e) => send('up', e));
  canvas.addEventListener('pointercancel', (e) => send('cancel', e));
  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    const sc = getScene(); const p = pos(e);
    if (sc && sc.wheel) sc.wheel({ x: p.x, y: p.y, dy: e.deltaY });
    after && after();
  }, { passive: false });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
}
