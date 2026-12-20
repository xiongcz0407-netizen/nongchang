/* 入口 + 加载页 + 登录（1-05，照首富之路 boot.js）
   1. index.html 里的加载页已经显示着；这里：对时间（服务器时间）→ 读配置 → 读画面层（src/art/）→ 全部素材预渲染到离屏画布
   2. 好了 →「点一下，开始种地」；点一下：
      - 云端能用：记住了名字口令直接登录，本机和云端取新的；没记住弹「登录」卡片（名字 + 6 位口令）
      - 云端不能用（开发版、本地文件、令牌为空）：只用本机存档
      - 新开局：再弹一张「给农场起个名字」
   3. 定好的存档写进本机 → main.js startGame() 读本机 → 加载页淡出 */
import { APP_V, versionText } from './version.js';
import { computeView, isTouchDevice } from './core/view.js';
import * as CL from './save/cloud.js';
import { syncTime, setFloor, server, now } from './core/clock.js';
import { loadConfig } from './core/config.js';
import { bus } from './core/events.js';
import { prerenderAll, artIds, prerendered } from './core/sprites.js';

const $ = (s) => document.querySelector(s);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const STAGES = ['翻土', '播种', '浇水', '施肥', '开门迎客'];
const stageOf = (k) => STAGES[Math.min(STAGES.length - 1, Math.floor(k * STAGES.length))];
const T0 = Date.now();
export const FARM_MAX = 8;

/* ---------- 加载页上的字 ---------- */
let slow = false, lastDetail = '', lastK = 0;
// 验收 11-02：加载页不写小贴士（规则三-7 不写说明字），只留「点一下，开始种地」+ 版本号
function prog(k, detail = lastDetail) {
  const p = Math.max(0, Math.min(1, k)); lastK = p; lastDetail = detail;
  $('.bt-fill').style.width = (p * 100).toFixed(1) + '%';
  $('.bt-txt').innerHTML = `${p >= 1 ? STAGES[STAGES.length - 1] : stageOf(p) + '…'}${slow && p < 1 ? '　有点慢…' : ''}${detail ? `<small>${detail}</small>` : ''}`;
}
function fitPhone() {
  const apply = () => {
    const v = computeView(window.innerWidth, window.innerHeight, { touch: isTouchDevice() });
    document.body.classList.toggle('desktop', !v.phoneLike);
    const ph = $('#phone'); ph.style.width = v.w + 'px'; ph.style.height = v.h + 'px';
  };
  apply(); window.addEventListener('resize', apply);
}

/* ---------- 准备：配置 + 素材 ---------- */
async function prepare() {
  prog(0.05, '对时间');
  const tsync = syncTime();
  await loadConfig(); prog(0.2, '读配置');
  try { await import('./art/index.js'); } catch (e) { if (!/Failed to fetch|Cannot find|404|Importing a module/i.test(String(e))) console.warn('[加载页] 画面层出错', e); }
  const total = artIds().length;
  await prerenderAll(window.devicePixelRatio || 1, (d, n) => prog(0.25 + 0.7 * (n ? d / n : 1), n ? `准备画面 ${d} / ${n}` : ''));
  await tsync;
  prog(1, total ? `画好 ${prerendered()} 样东西` : '');
}

/* ---------- 点一下 ---------- */
const tapOnce = () => new Promise((ok) => {
  const b = $('#screen-loading'); b.classList.add('ready');
  const f = (e) => { if (e.target.closest('.bt-card, .bt-btns')) return; b.removeEventListener('pointerup', f); b.classList.remove('ready'); ok(); };
  b.addEventListener('pointerup', f);
});

/* ---------- 登录 ---------- */
const esc = (t) => String(t == null ? '' : t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const form = { step: 'login', msg: '', busy: false };
function showCard(on) { $('.bt-card').classList.toggle('on', on); $('.bt-low').style.visibility = on ? 'hidden' : ''; }
function drawLogin() {
  const L = $('.bt-card'), n0 = $('#bt-name'), a = n0 && form.step === 'login' ? { name: n0.value } : CL.acct || {};
  const msg = `<p class="bt-msg">${form.busy ? '正在连接云端……' : esc(form.msg)}</p>`;
  L.innerHTML = form.step === 'create'
    ? `<h4>新来的农场主</h4><p>还没有人叫「<b>${esc(a.name)}</b>」，就用这个名字吧？</p><label><span>再输一次</span><input id="bt-pin2" type="password" inputmode="numeric" maxlength="6" placeholder="6 位数字口令" autocomplete="new-password"></label>${msg}
       <div class="row"><button data-b="create" ${form.busy ? 'disabled' : ''}>开始种地</button><button class="g" data-b="back">换个名字</button></div>`
    : `<h4>登录</h4><label><span>名字</span><input id="bt-name" maxlength="${CL.NAME_MAX}" value="${esc(a.name || '')}" placeholder="最多 ${CL.NAME_MAX} 个字" autocomplete="username" autocapitalize="off" spellcheck="false"></label>
       <label><span>口令</span><input id="bt-pin" type="password" inputmode="numeric" maxlength="6" placeholder="6 位数字" autocomplete="current-password"></label>${msg}
       <div class="row"><button data-b="login" ${form.busy ? 'disabled' : ''}>进农场</button></div>`;
  showCard(true);
}
/** → 进游戏用的存档 { text, from } */
export async function login() {
  if (!CL.cloudCan()) return CL.pickSave(null, null);
  if (CL.acct && CL.acct.name) {
    $('.bt-txt').textContent = '正在进农场…';
    const j = await CL.cloudLogin(false);
    if (j.ok) return done(j);
    if (j.err === 'net' || j.err === 'token') { Object.assign(CL.cloudState, { ok: false, err: j.err }); const own = CL.localOwner(); return own == null || own === CL.acct.name ? CL.pickSave(null, CL.acct.name) : { text: null, from: 'new' }; }
    form.msg = CL.errTxt(j.err); CL.setAcct({ name: CL.acct.name, pin: '' });
  }
  drawLogin();
  return new Promise((resolve) => {
    const L = $('.bt-card');
    const go = async (create) => {
      form.busy = true; drawLogin(); const j = await CL.cloudLogin(create); form.busy = false;
      if (j.ok) { showCard(false); resolve(done(j)); return; }
      if (j.err === 'nouser') { form.step = 'create'; form.msg = ''; drawLogin(); const p = $('#bt-pin2'); if (p) p.focus(); return; }
      form.msg = CL.errTxt(j.err); if (j.err === 'pin') CL.setAcct({ name: CL.acct.name, pin: '' }); drawLogin();
    };
    L.onclick = (e) => {
      const b = e.target.closest('[data-b]'); if (!b || form.busy) return;
      if (b.dataset.b === 'login') { const n = ($('#bt-name').value || '').trim(), p = $('#bt-pin').value || '', bad = CL.validAcct(n, p); if (bad) { form.msg = bad; drawLogin(); return; } CL.setAcct({ name: n, pin: p }); go(false); }
      else if (b.dataset.b === 'create') { if (($('#bt-pin2').value || '') !== CL.acct.pin) { form.msg = '两次输入的口令不一样。'; drawLogin(); return; } go(true); }
      else if (b.dataset.b === 'back') { form.step = 'login'; form.msg = ''; drawLogin(); }
    };
    L.onkeydown = (e) => { if (e.key !== 'Enter') return; e.preventDefault(); if (e.target.id === 'bt-name') $('#bt-pin').focus(); else { const b = L.querySelector('[data-b="login"],[data-b="create"]'); if (b) b.click(); } };
  });
}
function done(j) {
  Object.assign(CL.cloudState, { ok: true, err: '' });
  const r = CL.pickSave(j.data, CL.acct.name);
  if (r.from === 'cloud') CL.markPushed(r.text);
  return r;
}
/** 新开局：给农场起个名字（最多 8 字）；只用本机时顺便起农场主名字 */
export function askFarmName(needOwner) {
  return new Promise((resolve) => {
    const L = $('.bt-card');
    let msg = '';
    const draw = () => {
      L.innerHTML = `<h4>开一块新农场</h4>${needOwner ? `<label><span>农场主</span><input id="bt-owner" maxlength="${FARM_MAX}" placeholder="你的名字，最多 ${FARM_MAX} 个字"></label>` : ''}
        <label><span>农场名</span><input id="bt-farm" maxlength="${FARM_MAX}" placeholder="最多 ${FARM_MAX} 个字"></label><p class="bt-msg">${esc(msg)}</p>
        <div class="row"><button data-b="ok">开始种地</button></div>`;
      showCard(true);
      const f = $(needOwner ? '#bt-owner' : '#bt-farm'); if (f) f.focus();
    };
    draw();
    L.onclick = (e) => {
      const b = e.target.closest('[data-b]'); if (!b) return;
      const farm = ($('#bt-farm').value || '').trim(), owner = needOwner ? ($('#bt-owner').value || '').trim() : '';
      const bad = needOwner && !owner ? '农场主名字不能是空的。' : !farm ? '给农场起个名字吧。' : [...farm].length > FARM_MAX || [...owner].length > FARM_MAX ? `名字最多 ${FARM_MAX} 个字。` : '';
      if (bad) { msg = bad; draw(); return; }
      showCard(false); resolve({ farmName: farm, owner });
    };
    L.onkeydown = (e) => { if (e.key === 'Enter') { e.preventDefault(); L.querySelector('[data-b="ok"]').click(); } };
  });
}

/* ---------- 顶部小字：云端没连上 ---------- */
export function cloudNote() {
  let el = document.getElementById('nc-cloud');
  const show = CL.onCloud() && CL.cloudState.ok === false;
  if (!show) { if (el) el.remove(); return; }
  if (!el) { el = document.createElement('div'); el.id = 'nc-cloud'; $('#phone').appendChild(el); }
  el.textContent = CL.stateTxt();
}

/* ---------- 入口 ---------- */
async function main() {
  fitPhone();
  $('.load-ver').textContent = versionText(APP_V);
  prog(0, '');
  const slowT = setTimeout(() => { slow = true; prog(lastK); }, 10000);
  await prepare();
  clearTimeout(slowT);
  if (Date.now() - T0 < 500) await sleep(500 - (Date.now() - T0));
  await tapOnce();
  const r = await login();
  const onCloud = CL.onCloud();
  let newGame = null;
  if (!r.text) newGame = await askFarmName(!onCloud);
  CL.putLocal(r.text, onCloud ? CL.acct.name : undefined);
  if (!server.synced && r.text) { try { setFloor(JSON.parse(r.text).t || 0); } catch (e) { /* */ } }
  $('.bt-txt').textContent = '开门迎客…';
  const { startGame } = await import('./main.js');
  await startGame({
    name: onCloud ? CL.acct.name : (newGame && newGame.owner) || '',
    farmName: newGame ? newGame.farmName : '',
    onSave: () => { if (!CL.lock.on) CL.onSave(); },
    debugInfo: [() => `云端：${onCloud ? CL.acct.name + '　' + (CL.cloudState.ok === false ? '没连上 ' + CL.cloudState.err : CL.cloudState.at ? '已传' : '待传') : '只用本机'}　服务器时间 ${server.synced ? '已对' : '没取到'}　素材 ${prerendered()} 个`],
  });
  const { game } = await import('./core/game.js');
  const { pubOf } = await import('./core/friends.js');
  CL.bind(() => game.state, (s) => `${s.farmName || ''}　${s.lv} 级　金币 ${s.gold}`, (s) => pubOf(s, now()));
  if (onCloud) import('./save/social.js').then((SO) => SO.startSocial(game, now)).catch((e) => console.warn('[好友]', e)); // 5-01
  if (onCloud) import('./save/world.js').then((WS) => WS.startWorld(game, now, bus)).catch((e) => console.warn('[世界]', e)); // 9-01
  if (onCloud) import('./save/paid.js').then((PS) => PS.startPaid(game, now)).catch((e) => console.warn('[商城]', e)); // 12-13 邮箱 / 申请状态 / GM 指令
  CL.onState(cloudNote); CL.startRetry(); cloudNote();
  import('./save/update.js').then((U) => U.installUpdateCheck(game, CL)).catch((e) => console.warn('[更新]', e)); // 17-01
  $('#screen-loading').classList.add('out');
  setTimeout(() => { $('#screen-loading').style.display = 'none'; }, 700);
}
main().catch((e) => { console.error(e); const t = $('.bt-txt'); if (t) { t.textContent = '出错了，点这里再试一次'; t.onclick = () => location.reload(); } });
