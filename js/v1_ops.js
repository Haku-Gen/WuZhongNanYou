/* js/v1_ops.js — v1.0 摇杆默认左下透明固定/跟随、工具栏紧凑、键鼠/手柄映射、界面自定义 */
(function () {
  'use strict';
  const API = window.__ling, av = API && API.AV;
  const $ = (id) => document.getElementById(id);
  const LS_UI = 'v1_uicfg_v3', LS_KEY = 'v1_keymap_v2';
  const D_CFG = { stickMode: 'fixed', stickOn: true, railOpacity: 92, railScale: 94, railShiftY: -6, railShiftX: 2, stickOpacity: 78, stickSize: 124, fabOpacity: 85 };
  const D_KEY = { fwd: 'KeyW', back: 'KeyS', left: 'KeyA', right: 'KeyD', run: 'ShiftLeft', camL: 'KeyQ', camR: 'KeyE', camUp: 'KeyR', camDown: 'KeyF', zoomIn: 'Equal', zoomOut: 'Minus', resetCam: 'KeyC', toggleStick: 'KeyV' };
  const ACTS = [['fwd', '前进'], ['back', '后退'], ['left', '左移'], ['right', '右移'], ['run', '奔跑'], ['camL', '镜头左转'], ['camR', '镜头右转'], ['camUp', '镜头上仰'], ['camDown', '镜头下俯'], ['zoomIn', '镜头拉近'], ['zoomOut', '镜头拉远'], ['resetCam', '复位镜头'], ['toggleStick', '摇杆开/关']];
  let cfg = Object.assign({}, D_CFG), keymap = Object.assign({}, D_KEY);
  try { Object.assign(cfg, JSON.parse(localStorage.getItem(LS_UI) || '{}')); } catch (e) {}
  try {
    const k = JSON.parse(localStorage.getItem(LS_KEY) || '{}'); for (const a in D_KEY) if (typeof k[a] === 'string') keymap[a] = k[a];
    if (k.migrated !== 1) { const p = API && API.state && API.state(); if (p && p.look) p.look.phys = { chest: false, hip: false, penis: false, hair: false, cloth: false }; k.migrated = 1; localStorage.setItem(LS_KEY, JSON.stringify(k)); }
  } catch (e) {}
  const saveCfg = () => { try { localStorage.setItem(LS_UI, JSON.stringify(cfg)); } catch (e) {} };
  const saveKey = () => { keymap.migrated = 1; try { localStorage.setItem(LS_KEY, JSON.stringify(keymap)); } catch (e) {} };

  // ---------- CSS ----------
  const css = document.createElement('style'); css.id = 'v1OpsCss';
  css.textContent = `
:root{--v1-rail-op:.92;--v1-rail-scale:.94;--v1-rail-shift-x:2px;--v1-rail-shift-y:-6px;--v1-stick-op:.78;--v1-stick-size:124px;--v1-fab-op:.85}
body .rail{left:calc(10px + var(--safe-l) + var(--v1-rail-shift-x))!important;top:calc(72px + var(--safe-t) + var(--v1-rail-shift-y))!important;transform:scale(var(--v1-rail-scale))!important;transform-origin:left top;max-height:min(49vh,calc(100dvh - 400px))!important;max-height:min(49vh,calc(var(--vh,700px) - 400px))!important;overflow-y:auto!important;background:rgba(22,16,10,calc(var(--v1-rail-op) * .62))!important;border:1px solid rgba(226,196,142,.14)!important;padding:3px!important;gap:2px!important;bottom:auto!important;scrollbar-width:none}
body .rail .rail-btn{height:32px!important;width:43px!important;font-size:8px!important;border-radius:10px!important;gap:1px!important;flex:none}
body .rail .rail-btn svg{width:14px!important;height:14px!important}
body .rail .rail-toggle{min-height:20px!important;height:20px!important;flex:none}
@media (max-width:430px){body .rail .rail-btn{height:29px!important;width:40px!important;font-size:7.5px!important}body .rail .rail-btn svg{width:13px!important;height:13px!important}body .rail{top:calc(64px + var(--safe-t) + var(--v1-rail-shift-y))!important;max-height:min(44vh,calc(100dvh - 372px))!important}}
body .move-fab{display:none!important}
body .move-pad{left:calc(18px + var(--safe-l))!important;right:auto!important;bottom:calc(22px + var(--safe-b))!important;width:auto!important;min-width:0!important;padding:0!important;background:transparent!important;border:0!important;box-shadow:none!important;border-radius:50%!important;z-index:36!important;pointer-events:none}
body .move-pad.open{display:block!important}
body .move-pad .mp-head,body .move-pad .mp-side{display:none!important}
body .move-pad .mp-body{gap:0!important}
body .move-pad .move-joy{flex:0 0 auto;width:var(--v1-stick-size)!important;height:var(--v1-stick-size)!important;opacity:var(--v1-stick-op)!important;background:radial-gradient(circle at 50% 45%,rgba(255,238,204,.20),rgba(255,255,255,.035) 62%,rgba(40,26,10,.22))!important;border:1.5px solid rgba(242,214,164,.52)!important;box-shadow:none!important;pointer-events:auto;backdrop-filter:none}
body .move-pad .move-joy .move-arrows{display:none!important}
body .move-pad .move-ring{inset:14%!important;border-color:rgba(247,226,188,.26)!important}
body .move-pad .move-knob{width:38%!important;height:38%!important;background:radial-gradient(circle at 35% 30%,rgba(255,250,232,.96),rgba(230,196,138,.88) 68%,rgba(172,130,76,.86))!important;box-shadow:0 3px 12px rgba(30,18,6,.38)!important;opacity:.96}
body.v1-follow .move-pad.open{position:fixed!important;right:auto!important;bottom:auto!important;transform:translate(-50%,-50%);display:none!important}
body.v1-follow .move-pad.open.show{display:block!important}
#v1FollowZone{position:fixed;left:0;bottom:0;width:52vw;height:62vh;z-index:31;display:none;touch-action:none}
body.v1-follow #v1FollowZone{display:block}
#v1OpsSec input[type=range]{width:44%;accent-color:#d9b477}
#v1OpsSec .v1k-grid{display:grid;grid-template-columns:1fr 1fr;gap:5px}
#v1OpsSec .v1k-item{display:flex;align-items:center;justify-content:space-between;gap:6px;padding:4px 7px;border:1px solid rgba(255,240,214,.09);border-radius:8px;font-size:10.5px;color:#ddcfb4;background:rgba(255,244,225,.03)}
#v1OpsSec .v1k-btn{min-width:56px;padding:3px 6px;border-radius:7px;border:1px solid rgba(255,236,205,.16);background:rgba(255,244,225,.05);color:#f1e2c6;font-size:10px;cursor:pointer}
#v1OpsSec .v1k-btn.listen{background:rgba(197,154,96,.42);border-color:rgba(236,204,150,.85);color:#fff8ea}
#v1OpsSec .v1-note{font-size:10px;line-height:1.6;color:#a99a82;margin:6px 2px 0}

/* ---------- v1.1 全局 UI 统一为暖金 / 深棕（与主界面一致，不再使用紫色） ---------- */
#v8QualityBlock .v8q-live-top i,#v8QualityBlock .v8q-badge{color:#ecd2a2!important;background:rgba(197,154,96,.22)!important}
#v8QualityBlock .v8q-tier.on,#v8QualityBlock .v8q-sw.on{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%)!important;border-color:transparent!important;color:#1a1408!important;box-shadow:0 4px 14px rgba(0,0,0,.35)!important}
#v8QualityBlock .v8q-tier.on b,#v8QualityBlock .v8q-tier.on em{color:#1a1408!important}
#v8QualityBlock .v8q-row input[type=range]{accent-color:#d9b477!important}
#v8QualityBlock .v8q-row b.v{color:#e7c993!important}
#v8QualityBlock .v8q-chip.on{background:rgba(197,154,96,.34)!important;border-color:rgba(236,204,150,.7)!important;color:#fff8ea!important}
#v8QualityBlock .v8q-sec-t{color:#f0e2c8!important}
#v8QualityBlock .v8q-sec-t span{color:#a99a82!important}
#v8QualityBlock .v8q-row{color:#dccdb4!important}
#v8QualityBlock .v8q-live-top{color:#d2c2a8!important}
#v8QualityBlock .v8q-card{border-color:rgba(255,236,204,.09)!important;background:rgba(255,242,216,.035)!important}
#v8QualityBlock .v8q-tier{color:#e5d7bd!important}
#v8QualityBlock .v8q-btn{color:#eedfc6!important}
.v8q-sw.on:after{background:#fff8ea!important}
#v8EnvPanel{background:linear-gradient(165deg,rgba(22,25,38,.97),rgba(11,13,22,.98))!important;border-color:rgba(228,196,143,.24)!important;color:#f0e4cf!important}
`;
  document.head.appendChild(css);

  function applyUI() {
    const r = document.documentElement.style;
    r.setProperty('--v1-rail-op', (cfg.railOpacity / 100).toFixed(2));
    r.setProperty('--v1-rail-scale', (cfg.railScale / 100).toFixed(2));
    r.setProperty('--v1-rail-shift-y', cfg.railShiftY + 'px');
    r.setProperty('--v1-rail-shift-x', cfg.railShiftX + 'px');
    r.setProperty('--v1-stick-op', (cfg.stickOpacity / 100).toFixed(2));
    r.setProperty('--v1-stick-size', cfg.stickSize + 'px');
    r.setProperty('--v1-fab-op', (cfg.fabOpacity / 100).toFixed(2));
    document.body.classList.toggle('v1-follow', cfg.stickMode === 'follow');
    if (window.__move21) { const on = cfg.stickOn !== false; if (!!window.__move21.state.open !== on) { try { window.__move21.setPad(on); } catch (e) {} } }
    const st = $('v1StickState'); if (st) st.textContent = cfg.stickOn === false ? '已关闭' : (cfg.stickMode === 'follow' ? '跟随手指（半透明）' : '固定左下（半透明）');
  }
  applyUI();

  // 跟随模式触摸层
  const fz = document.createElement('div'); fz.id = 'v1FollowZone'; document.body.appendChild(fz);
  let fzJoyHome = null;
  fz.addEventListener('pointerdown', (e) => {
    if (cfg.stickMode !== 'follow') return;
    const pad = $('movePad'), joy = $('moveJoy'); if (!pad || !joy) return;
    fzJoyHome = { l: joy.style.left, t: joy.style.top, tr: joy.style.transform };
    pad.classList.add('open', 'show'); pad.style.left = e.clientX + 'px'; pad.style.top = e.clientY + 'px';
    try { joy.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: 'touch' })); } catch (er) {}
    try { fz.setPointerCapture(e.pointerId); } catch (er) {}
    fz._pid = e.pointerId;
  });
  fz.addEventListener('pointermove', (e) => { if (fz._pid !== e.pointerId) return; const joy = $('moveJoy'); if (joy) { try { joy.dispatchEvent(new PointerEvent('pointermove', { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: 'touch' })); } catch (er) {} } });
  const fzEnd = (e) => { if (fz._pid !== e.pointerId) return; fz._pid = null; const pad = $('movePad'), joy = $('moveJoy'); if (joy) { try { joy.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, clientX: e.clientX, clientY: e.clientY, pointerId: e.pointerId, pointerType: 'touch' })); } catch (er) {} } if (pad) { pad.classList.remove('show'); pad.style.left = ''; pad.style.top = ''; } };
  fz.addEventListener('pointerup', fzEnd); fz.addEventListener('pointercancel', fzEnd);

  // ---------- 键盘 / 手柄 ----------
  const down = {}; let listenAct = null;
  const typing = (e) => { const t = e.target; return t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable); };
  function onKeyDown(e) {
    if (listenAct) {
      e.preventDefault(); e.stopPropagation();
      if (e.code !== 'Escape') { keymap[listenAct] = e.code; saveKey(); }
      listenAct = null; renderKeyUI(); return;
    }
    if (typing(e)) return;
    const act = Object.keys(keymap).find((k) => k !== 'migrated' && keymap[k] === e.code);
    if (!act) return;
    if (act === 'toggleStick') { if (!e.repeat) { cfg.stickOn = cfg.stickOn === false; saveCfg(); applyUI(); renderOps(); } return; }
    if (act === 'resetCam') { if (!e.repeat) resetCam(); return; }
    if (['camL', 'camR', 'camUp', 'camDown', 'zoomIn', 'zoomOut'].includes(act)) { e.preventDefault(); down[act] = true; }
    else if (e.code === 'Equal') { e.preventDefault(); down.zoomIn = true; }
    else if (e.code === 'Minus') { e.preventDefault(); down.zoomOut = true; }
  }
  function onKeyUp(e) { const act = Object.keys(keymap).find((k) => k !== 'migrated' && keymap[k] === e.code); if (act) delete down[act]; if (e.code === 'Equal') delete down.zoomIn; if (e.code === 'Minus') delete down.zoomOut; }
  window.addEventListener('keydown', onKeyDown, true); window.addEventListener('keyup', onKeyUp, true);
  window.addEventListener('blur', () => { for (const k in down) delete down[k]; });
  function resetCam() { if (!av) return; av._glide = null; av.theta = 0; av.phi = 1.42; av.radius = 3.6; }
  const padPrev = {}; let padRun = false;
  function padLoop() {
    let dt = 0.016; try { dt = Math.min(0.05, (performance.now() - (padLoop._t || performance.now())) / 1000); padLoop._t = performance.now(); } catch (e) {}
    const st = window.__move21 && window.__move21.state;
    let gp = null; try { const gps = navigator.getGamepads ? navigator.getGamepads() : []; for (const g of gps) { if (g && g.connected) { gp = g; break; } } } catch (e) {}
    const ext = st && st.ext ? st.ext : null;
    // 键盘视角
    const camSp = 1.7, zmSp = 2.4;
    if (av) {
      if (down.camL) av.theta -= camSp * dt; if (down.camR) av.theta += camSp * dt;
      if (down.camUp) av.phi = Math.max(.35, av.phi - camSp * .7 * dt); if (down.camDown) av.phi = Math.min(2.35, av.phi + camSp * .7 * dt);
      if (down.zoomIn) av.radius = Math.max(1.1, av.radius - zmSp * dt); if (down.zoomOut) av.radius = Math.min(16, av.radius + zmSp * dt);
    }
    if (ext) {
      let f = 0, b = 0, l = 0, r = 0, run = false, cl = 0, cr = 0, cu = 0, cd = 0, zi = 0, zo = 0;
      if (down.camL) cl = 1; if (down.camR) cr = 1; if (down.camUp) cu = 1; if (down.camDown) cd = 1; if (down.zoomIn) zi = 1; if (down.zoomOut) zo = 1;
      if (gp) {
        const ax = gp.axes || [], bt = gp.buttons || [];
        const dz = (v) => Math.abs(v) < .18 ? 0 : v;
        const lx = dz(ax[0] || 0), ly = dz(ax[1] || 0), rx = dz(ax[2] || 0), ry = dz(ax[3] || 0);
        l = lx < 0 ? -lx : 0; r = lx > 0 ? lx : 0; f = ly < 0 ? -ly : 0; b = ly > 0 ? ly : 0;
        cl -= rx; cr += rx; cu += ry; cd -= ry;
        const pr = (i) => !!(bt[i] && (bt[i].pressed || bt[i].value > .35));
        if (pr(6)) zi += Math.max(.2, bt[6].value || 1); if (pr(7)) zo += Math.max(.2, bt[7].value || 1);
        run = pr(4) || pr(10) || pr(0);
        if (pr(2) && !padPrev[2]) resetCam(); padPrev[2] = pr(2);
        if (pr(5) && !padPrev[5]) { cfg.stickOn = cfg.stickOn === false; saveCfg(); applyUI(); renderOps(); } padPrev[5] = pr(5);
        if (pr(1) && !padPrev[1]) { try { window.__V5Room && window.__V5Room.door && window.__V5Room.setDoor && window.__V5Room.setDoor(!window.__V5Room.door.open); } catch (e) {} } padPrev[1] = pr(1);
      }
      ext.fwd = f > 0; ext.back = b > 0; ext.left = l > 0; ext.right = r > 0; ext.run = run;
      if (av) {
        av.theta += (cr - cl) * camSp * dt; av.phi = Math.max(.35, Math.min(2.35, av.phi + (cd - cu) * camSp * .7 * dt));
        av.radius = Math.max(1.1, Math.min(16, av.radius + (zo - zi) * zmSp * dt));
      }
    } else if (st) { st.ext = { fwd: false, back: false, left: false, right: false, run: false }; }
    requestAnimationFrame(padLoop);
  }
  requestAnimationFrame(padLoop);

  // ---------- 设置 UI ----------
  const MODS = { KeyW: 'W', KeyA: 'A', KeyS: 'S', KeyD: 'D', KeyQ: 'Q', KeyE: 'E', KeyR: 'R', KeyF: 'F', KeyC: 'C', KeyV: 'V', KeyX: 'X', KeyZ: 'Z', KeyG: 'G', KeyT: 'T', KeyB: 'B', KeyH: 'H', KeyJ: 'J', KeyK: 'K', KeyL: 'L', KeyU: 'U', KeyI: 'I', KeyO: 'O', KeyP: 'P', KeyM: 'M', KeyN: 'N', ShiftLeft: '左Shift', ShiftRight: '右Shift', Space: '空格', Tab: 'Tab', Enter: '回车', Equal: '=', Minus: '-', BracketLeft: '[', BracketRight: ']', Backslash: '\\', Semicolon: ';', Quote: "'", Comma: ',', Period: '.', Slash: '/', Home: 'Home', End: 'End', PageUp: 'PgUp', PageDown: 'PgDn', Insert: 'Ins', Delete: 'Del' };
  const keyName = (c) => { if (!c) return '—'; if (MODS[c]) return MODS[c]; if (c.startsWith('Arrow')) return ({ ArrowUp: '↑', ArrowDown: '↓', ArrowLeft: '←', ArrowRight: '→' })[c]; if (c.startsWith('Digit')) return c.slice(5); if (c.startsWith('Key')) return c.slice(3); if (c.startsWith('F') && /^\d+$/.test(c.slice(1))) return c; return c.replace('Control', 'Ctrl').replace('Numpad', '小键盘'); };
  let keyUI = null;
  function renderKeyUI() { if (!keyUI) return; keyUI.innerHTML = ACTS.map(([k, label]) => `<div class="v1k-item"><span>${label}</span><button type="button" class="v1k-btn ${listenAct === k ? 'listen' : ''}" data-v1k="${k}">${listenAct === k ? '按下新键…' : keyName(keymap[k])}</button></div>`).join(''); keyUI.querySelectorAll('[data-v1k]').forEach((b) => { b.onclick = () => { listenAct = b.dataset.v1k; renderKeyUI(); }; }); }

  function sliderRow(key, label, sub, min, max, step, fmt) {
    return `<div class="v8q-row"><span>${label}<em>${sub}</em></span><input type="range" data-v1r="${key}" min="${min}" max="${max}" step="${step}" value="${cfg[key]}"><b class="v" data-v1rv="${key}">${fmt(cfg[key])}</b></div>`;
  }
  function injectOps() {
    const blk = $('v8QualityBlock'); if (!blk || $('v1OpsSec')) return;
    const sec = document.createElement('div'); sec.className = 'v8q-sec'; sec.id = 'v1OpsSec';
    sec.innerHTML = `<div class="v8q-sec-t">移动摇杆 <span>默认开启 · 左下角半透明固定</span></div><div class="v8q-card">
      <div class="v8q-row"><span>移动摇杆<em id="v1StickState">固定左下（半透明）</em></span><button type="button" class="v8q-sw" id="v1StickSw" role="switch"></button></div>
      <div class="v8q-row"><span>摇杆模式<em>固定：常驻左下 · 跟随：点左下任意处浮现</em></span><div class="v8q-chips"><button type="button" class="v8q-chip" data-v1sm="fixed">固定</button><button type="button" class="v8q-chip" data-v1sm="follow">跟随</button></div></div>
      ${sliderRow('stickOpacity', '摇杆不透明度', '20% ~ 100%', 20, 100, 1, (v) => v + '%')}
      ${sliderRow('stickSize', '摇杆大小', '90 ~ 170 px', 90, 170, 2, (v) => v + 'px')}
    </div></div>
    <div class="v8q-sec"><div class="v8q-sec-t">键盘 / 手柄操作 <span>点击按键可自定义改键</span></div><div class="v8q-card">
      <div class="v1k-grid" id="v1KeyGrid"></div>
      <div class="v8q-btns"><button type="button" class="v8q-btn" id="v1KeyReset">恢复默认按键</button></div>
      <p class="v1-note">手柄：左摇杆移动 · 右摇杆转/俯仰镜头 · LT/RT 缩放镜头 · LB/A 奔跑 · X 复位镜头 · Y 开关客厅门 · RB 开关摇杆。方向键 / WASD 始终可用。</p>
    </div></div>
    <div class="v8q-sec"><div class="v8q-sec-t">界面自定义 <span>左栏位置 / 大小 / 不透明度</span></div><div class="v8q-card">
      ${sliderRow('railOpacity', '左栏不透明度', '30% ~ 100%', 30, 100, 1, (v) => v + '%')}
      ${sliderRow('railScale', '左栏大小', '75% ~ 110%', 75, 110, 1, (v) => v + '%')}
      ${sliderRow('railShiftY', '左栏纵向位置', '-80 ~ 60 px（负数上移）', -80, 60, 2, (v) => v + 'px')}
      ${sliderRow('railShiftX', '左栏横向位置', '0 ~ 48 px（向右让位）', 0, 48, 1, (v) => v + 'px')}
    </div></div>`;
    blk.appendChild(sec);
    sec.addEventListener('click', (e) => {
      const sm = e.target.closest('[data-v1sm]'); if (sm) { cfg.stickMode = sm.dataset.v1sm; saveCfg(); applyUI(); renderOps(); }
      if (e.target.closest('#v1KeyReset')) { keymap = { migrated: 1 }; Object.assign(keymap, D_KEY); saveKey(); listenAct = null; renderKeyUI(); }
    });
    sec.addEventListener('input', (e) => { const r = e.target.closest('[data-v1r]'); if (!r) return; const k = r.dataset.v1r; cfg[k] = Number(r.value); saveCfg(); applyUI(); const v = sec.querySelector('[data-v1rv="' + k + '"]'); if (v) v.textContent = k === 'railShiftY' || k === 'railShiftX' ? cfg[k] + 'px' : k === 'stickSize' ? cfg[k] + 'px' : cfg[k] + '%'; });
    $('v1StickSw').onclick = () => { cfg.stickOn = cfg.stickOn === false; saveCfg(); applyUI(); renderOps(); };
    keyUI = $('v1KeyGrid'); renderKeyUI(); renderOps();
  }
  function renderOps() {
    const sec = $('v1OpsSec'); if (!sec) return;
    const sw = $('v1StickSw'); if (sw) { const on = cfg.stickOn !== false; sw.classList.toggle('on', on); sw.setAttribute('aria-checked', String(on)); }
    sec.querySelectorAll('[data-v1sm]').forEach((b) => b.classList.toggle('on', b.dataset.v1sm === cfg.stickMode));
    for (const k of ['stickOpacity', 'stickSize', 'railOpacity', 'railScale', 'railShiftY', 'railShiftX']) { const r = sec.querySelector('[data-v1r="' + k + '"]'); const v = sec.querySelector('[data-v1rv="' + k + '"]'); if (r) r.value = cfg[k]; if (v) v.textContent = k === 'railShiftY' || k === 'railShiftX' || k === 'stickSize' ? cfg[k] + 'px' : cfg[k] + '%'; }
    const st = $('v1StickState'); if (st) st.textContent = cfg.stickOn === false ? '已关闭' : (cfg.stickMode === 'follow' ? '跟随手指（半透明）' : '固定左下（半透明）');
    renderKeyUI();
  }
  setInterval(() => { try { injectOps(); } catch (e) {} }, 700);
  window.addEventListener('DOMContentLoaded', () => { try { injectOps(); } catch (e) {} });
  window.__v1Ops = { cfg, keymap, applyUI, resetCam, get listening() { return listenAct; } };
})();
