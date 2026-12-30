/* js/v1_cam.js — v1.1 第一人称 / 第三人称切换（右上角按钮 / 设置面板 / 键盘 P / 手柄 Y） */
(function () {
  'use strict';
  const T = window.THREE, API = window.__ling;
  if (!T || !API || !API.AV) return;
  const av = API.AV, P = window.Avatar.prototype;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LS = 'v1_person_mode';
  const ROOM_SCENES = ['official', 'street', 'ruin', 'classroom', 'playground'];
  let mode = 'third';
  try { if (localStorage.getItem(LS) === 'first') mode = 'first'; } catch (e) {}

  const css = document.createElement('style'); css.id = 'v1CamCss';
  css.textContent = `
#v1PersonBtn{position:fixed;right:calc(10px + var(--safe-r));top:calc(64px + var(--safe-t));z-index:58;display:flex;align-items:center;gap:6px;padding:7px 11px 7px 9px;border-radius:13px;background:linear-gradient(165deg,rgba(22,25,38,.92),rgba(11,13,22,.94));border:1px solid rgba(228,196,143,.30);color:#f3e7d0;font:11.5px/1 -apple-system,"PingFang SC",sans-serif;letter-spacing:.02em;box-shadow:0 6px 20px rgba(0,0,0,.35),inset 0 1px 0 rgba(255,236,200,.07);cursor:pointer;-webkit-tap-highlight-color:transparent;user-select:none}
#v1PersonBtn svg{width:15px;height:15px;display:block;stroke:#e4c48f;fill:none;stroke-width:1.7;stroke-linecap:round;stroke-linejoin:round}
#v1PersonBtn:active{transform:scale(.96)}
body.v1-firstperson #v1PersonBtn{border-color:rgba(238,204,148,.62);color:#fff6e2}
body.v1-edit #v1PersonBtn{display:none!important}
#v1PersonSec{margin:10px 0 0}
#v1PersonSec .v8q-sec-t{font-size:11px;font-weight:700;color:#f0e4cc;letter-spacing:.02em;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center}
#v1PersonSec .v8q-sec-t span{font-weight:400;font-size:10px;color:#a99a82}
#v1PersonSec .v8q-card{border:1px solid rgba(255,236,204,.09);background:rgba(255,242,216,.035);border-radius:12px;padding:8px 10px}
#v1PersonSec .v8q-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0;font-size:11.5px;color:#ddcfb6}
#v1PersonSec .v8q-row em{display:block;font-style:normal;font-size:9.5px;color:#a99a82;margin-top:1px}
#v1PersonSec .v8q-chips{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
#v1PersonSec .v8q-chip{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:8px;padding:5px 10px;font-size:10.5px;color:#e2d4bb;cursor:pointer}
#v1PersonSec .v8q-chip.on{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%)!important;border-color:transparent!important;color:#1a1408!important;font-weight:800}
`;
  document.head.appendChild(css);

  const ICON_THIRD = '<svg viewBox="0 0 24 24"><circle cx="12" cy="8" r="3.2"/><path d="M5.5 20c.5-3.6 3-5.6 6.5-5.6s6 2 6.5 5.6"/><path d="M3 8.2V4.8h3.4M21 8.2V4.8h-3.4"/></svg>';
  const ICON_FIRST = '<svg viewBox="0 0 24 24"><path d="M2.5 12s3.6-6 9.5-6 9.5 6 9.5 6-3.6 6-9.5 6-9.5-6-9.5-6z"/><circle cx="12" cy="12" r="2.8"/></svg>';

  const btn = document.createElement('button');
  btn.id = 'v1PersonBtn'; btn.type = 'button';
  btn.innerHTML = ICON_THIRD + '<span>第三人称</span>';
  document.body.appendChild(btn);

  function roomActive() {
    if (document.body.classList.contains('v1-edit')) return false;
    return ROOM_SCENES.indexOf(av.sceneId) >= 0;
  }
  const isFirst = () => mode === 'first';

  // ---------- 相机核心：第一人称 ----------
  function applyFirstPersonCamera(a) {
    if (!a || !a.groupOffset || !a.camera) return false;
    const go = a.groupOffset;
    if (a._fpPhi0 == null) a._fpPhi0 = a.phi;
    const st = window.__move21 && window.__move21.state;
    const spd = st ? Math.min(1.6, (st.speed || 0) / 1.7) : 0;
    const bob = st && st.moving ? Math.sin(performance.now() * 0.0105 * (0.8 + spd * 0.5)) * 0.024 * spd : 0;
    const sway = st && st.moving ? Math.cos(performance.now() * 0.0052) * 0.006 * spd : 0;
    const eyeY = 1.60 + (go.y || 0) + bob;
    const pitch = clamp((a.phi - a._fpPhi0) * 1.25, -1.15, 1.15);
    const cp = Math.cos(pitch);
    // 相机始终在人物头部，朝向由 theta（水平）+ pitch（俯仰）决定
    a.camera.position.set(go.x + sway, eyeY, go.z);
    a.camera.lookAt(
      go.x + sway - Math.sin(a.theta) * cp,
      eyeY + Math.sin(pitch),
      go.z - Math.cos(a.theta) * cp
    );
    if (a.camera.fov !== 70) { a.camera.fov = 70; a.camera.updateProjectionMatrix(); }
    if (a.modelRoot) a.modelRoot.visible = false;
    return true;
  }
  const origUpdateCamera = P.updateCamera;
  P.updateCamera = function () {
    if (isFirst() && roomActive() && this.groupOffset && this.camera) { applyFirstPersonCamera(this); return; }
    if (this.modelRoot && isFirst() && roomActive()) this.modelRoot.visible = false;
    return origUpdateCamera.call(this);
  };
  // 每帧兜底：相机/可见性状态可能被场景脚本重置，第一人称下强制回到头部视角
  (function fpFrameGuard() {
    try {
      if (isFirst() && roomActive() && !window.__V12CamBlend) {
        // 只有头部相机偏离时才重新写入，避免无谓抖动
        const go = av.groupOffset;
        if (go && av.camera) {
          const dx = av.camera.position.x - go.x, dz = av.camera.position.z - go.z;
          const dy = av.camera.position.y - (1.60 + (go.y || 0));
          if (Math.abs(dx) > 0.03 || Math.abs(dz) > 0.03 || Math.abs(dy) > 0.03 || av.camera.fov !== 70 || (av.modelRoot && av.modelRoot.visible)) {
            applyFirstPersonCamera(av);
          }
        }
      }
    } catch (e) {}
    requestAnimationFrame(fpFrameGuard);
  })();
  // 第一人称禁止缩放半径
  const origZoomBy = P.zoomBy;
  P.zoomBy = function (f) {
    if (isFirst() && roomActive()) return;
    return origZoomBy.call(this, f);
  };
  const origResetCamera = P.resetCamera;
  P.resetCamera = function () {
    if (isFirst() && roomActive()) { this.theta = 0; if (this._fpPhi0 != null) this.phi = this._fpPhi0; return; }
    return origResetCamera.call(this);
  };

  // ---------- 切换 ----------
  function refreshUI() {
    const first = isFirst();
    document.body.classList.toggle('v1-firstperson', first);
    btn.innerHTML = (first ? ICON_FIRST : ICON_THIRD) + '<span>' + (first ? '第一人称' : '第三人称') + '</span>';
    const sec = document.getElementById('v1PersonSec');
    if (sec) {
      sec.querySelectorAll('[data-v1pm]').forEach((b) => b.classList.toggle('on', b.dataset.v1pm === mode));
      const st = sec.querySelector('#v1PersonState'); if (st) st.textContent = first ? '当前：第一人称（沉浸视角）' : '当前：第三人称（环绕视角）';
    }
  }
  function set(next) {
    next = next === 'first' ? 'first' : 'third';
    if (next === mode) { refreshUI(); return; }
    if (next === 'first') {
      av._fpPrev = { phi: av.phi, fov: av.camera.fov, radius: av.radius };
      av._fpPhi0 = av.phi;
    } else {
      const pr = av._fpPrev;
      if (pr) { av.phi = pr.phi; av.radius = pr.radius; av.camera.fov = pr.fov; av.camera.updateProjectionMatrix(); }
      av._fpPrev = null; av._fpPhi0 = null;
      if (av.modelRoot && !document.body.classList.contains('v1-edit')) av.modelRoot.visible = true;
    }
    if (window.__move21 && next === 'first' && window.__move21.setPad) { try { window.__move21.setPad(true); } catch (e) {} }
    try { if (window.__V5Room && window.__V5Room.door && window.__V5Room.state && window.__V5Room.state.doorOpen) {} } catch (e) {}
    mode = next;
    try { localStorage.setItem(LS, mode); } catch (e) {}
    refreshUI();
    try { window.dispatchEvent(new CustomEvent('v1-person-change', { detail: { mode: mode } })); } catch (e) {}
  }
  const toggle = () => set(isFirst() ? 'third' : 'first');
  btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); toggle(); });

  // ---------- 设置面板：人称视角 ----------
  function injectPersonSec() {
    const blk = document.getElementById('v8QualityBlock');
    if (!blk) return;
    if (document.getElementById('v1PersonSec')) return;
    const host = document.getElementById('v1OpsSec') || blk;
    const sec = document.createElement('div'); sec.className = 'v8q-sec'; sec.id = 'v1PersonSec';
    sec.innerHTML = '<div class="v8q-sec-t">人称视角 <span>第一人称 / 第三人称随时切换</span></div><div class="v8q-card">' +
      '<div class="v8q-row"><span>视角模式<em id="v1PersonState">当前：第三人称（环绕视角）</em></span><div class="v8q-chips">' +
      '<button type="button" class="v8q-chip" data-v1pm="third">第三人称</button>' +
      '<button type="button" class="v8q-chip" data-v1pm="first">第一人称</button></div></div>' +
      '<div class="v1-note" style="font-size:10px;line-height:1.6;color:#a99a82;margin:4px 2px 0">快捷键 P、手柄 Y 键或右上角按钮可随时切换；第一人称下拖动屏幕转头、摇杆前后左右移动。</div></div>';
    if (host.parentNode) host.parentNode.insertBefore(sec, host.nextSibling); else blk.appendChild(sec);
    sec.querySelectorAll('[data-v1pm]').forEach((b) => { b.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); set(b.dataset.v1pm); }); });
    refreshUI();
  }
  setInterval(() => { try { injectPersonSec(); } catch (e) {} }, 600);
  injectPersonSec();

  // ---------- 键盘 P / 手柄 Y ----------
  window.addEventListener('keydown', (e) => {
    if (e.code !== 'KeyP' || e.repeat) return;
    const t = e.target;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    toggle();
  }, true);
  let padY = false;
  (function padPoll() {
    try {
      const gps = navigator.getGamepads ? navigator.getGamepads() : [];
      for (const g of gps) {
        if (!g || !g.connected) continue;
        const b = g.buttons && g.buttons[3];
        const p = !!(b && (b.pressed || b.value > .4));
        if (p && !padY) toggle();
        padY = p; break;
      }
    } catch (e) {}
    requestAnimationFrame(padPoll);
  })();

  // 进入陈设编辑强制第三人称视角（仅显示不隐藏人物），退出后恢复
  let beforeEditMode = null;
  try {
    new MutationObserver(() => {
      const editing = document.body.classList.contains('v1-edit');
      if (editing && beforeEditMode == null) { beforeEditMode = mode; if (mode === 'first' && av.camera) { av.camera.fov = 60; av.camera.updateProjectionMatrix(); } }
      else if (!editing && beforeEditMode != null) {
        const want = beforeEditMode; beforeEditMode = null;
        if (want === 'first' && mode === 'first') { if (av._fpPrev) { av.camera.fov = 70; av.camera.updateProjectionMatrix(); } if (av.modelRoot) av.modelRoot.visible = true; }
      }
    }).observe(document.body, { attributes: true, attributeFilter: ['class'] });
  } catch (e) {}

  refreshUI();
  window.__V1Cam = { get mode() { return mode; }, set: set, toggle: toggle, isFirst: isFirst };
  try { if (av.modelRoot) av.modelRoot.visible = !isFirst(); } catch (e) {}
  console.log('[v1.1] first / third person camera ready, mode=' + mode);
})();