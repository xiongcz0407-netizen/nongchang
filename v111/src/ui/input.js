// 输入框（开发2，6-01）：Canvas 里没法打字，要输入时在画面上盖一个网页输入框（样子照面板：深紫框 + 浅紫底 + 蓝按钮）。
// askText({ title, placeholder, max, value }) → Promise<string | null>（取消 = null）。没有 document（测试）时走 _setAsk 换进来的函数。
let fake = null;
export function _setAsk(fn) { fake = fn; }
export function askText({ title = '', placeholder = '', max = 20, value = '' } = {}) {
  if (fake) return Promise.resolve(fake({ title, placeholder, max, value }));
  if (typeof document === 'undefined') return Promise.resolve(null);
  return new Promise((done) => {
    const wrap = document.createElement('div');
    wrap.style.cssText = 'position:fixed;inset:0;z-index:50;background:rgba(10,6,30,.55);display:flex;align-items:flex-start;justify-content:center;padding-top:22vh;font-family:-apple-system,"PingFang SC",sans-serif';
    wrap.innerHTML = `<div style="width:min(330px,86vw);background:#2e2a6e;border:3px solid #120e33;border-radius:18px;padding:8px;box-shadow:0 5px 0 rgba(8,4,24,.45)">
      <div style="background:linear-gradient(#9a7cf0,#6a4ad0);border:2px solid #120e33;border-radius:12px;color:#fff;font-weight:900;font-size:20px;text-align:center;padding:8px;-webkit-text-stroke:1px #2a1a5a">${title}</div>
      <div style="background:#efe9ff;border:2px solid #120e33;border-radius:12px;margin-top:6px;padding:14px">
        <input maxlength="${max}" style="width:100%;box-sizing:border-box;font-size:18px;font-weight:700;padding:10px 12px;border:2px solid #8a7ad8;border-radius:10px;outline:none;color:#2a2350">
        <div style="display:flex;gap:10px;margin-top:14px">
          <button data-k="no" style="flex:1;font-size:18px;font-weight:900;color:#fff;background:linear-gradient(#ffd25a,#f2a516);border:2px solid #120e33;border-radius:22px;padding:9px;-webkit-text-stroke:1px #6a3a06">取消</button>
          <button data-k="ok" style="flex:1;font-size:18px;font-weight:900;color:#fff;background:linear-gradient(#5ab8ff,#2a7ae8);border:2px solid #120e33;border-radius:22px;padding:9px;-webkit-text-stroke:1px #123a7a">确定</button>
        </div></div></div>`;
    const inp = wrap.querySelector('input'); inp.placeholder = placeholder; inp.value = value;
    const end = (v) => { wrap.remove(); done(v); };
    wrap.querySelector('[data-k=ok]').onclick = () => end(inp.value.trim() || null);
    wrap.querySelector('[data-k=no]').onclick = () => end(null);
    wrap.addEventListener('pointerdown', (e) => { if (e.target === wrap) end(null); });
    inp.onkeydown = (e) => { if (e.key === 'Enter') end(inp.value.trim() || null); if (e.key === 'Escape') end(null); };
    document.body.appendChild(wrap); setTimeout(() => inp.focus(), 30);
  });
}
/** 复制到剪贴板（成功 true） */
export async function copyText(s) {
  try { if (typeof navigator !== 'undefined' && navigator.clipboard) { await navigator.clipboard.writeText(s); return true; } } catch { /* 不让复制 */ }
  return false;
}
