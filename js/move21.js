/* 屋中男友 v2.1 · 人物移动（虚拟摇杆 / WASD / 方向键） */
(function (global) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const avOf = () => (global.__ling && global.__ling.AV) || null;
  const st = { x: 0, z: 0, jx: 0, jz: 0, keys: {}, yaw: 0, open: false, bound: false };
  const LIMIT_X = 0.62, LIMIT_Z_BACK = -0.52, LIMIT_Z_FRONT = 0.42;

  function apply() {
    const av = avOf();
    if (!av || !av.groupOffset) return;
    av.groupOffset.set(st.x, 0, st.z);
    av.groupYaw = st.yaw;
    const lab = document.getElementById('movePos');
    if (lab) lab.textContent = (st.x >= 0 ? '右 ' : '左 ') + Math.abs(st.x).toFixed(2) + 'm · ' + (st.z >= 0 ? '前 ' : '后 ') + Math.abs(st.z).toFixed(2) + 'm';
  }
  function reset() {
    st.x = 0; st.z = 0; st.jx = 0; st.jz = 0; st.yaw = 0;
    const knob = document.getElementById('moveKnob');
    if (knob) knob.style.transform = 'translate(-50%,-50%)';
    apply();
  }
  function setPad(open) {
    st.open = !!open;
    const pad = document.getElementById('movePad');
    const fab = document.getElementById('moveFab');
    if (pad) pad.classList.toggle('open', st.open);
    if (fab) fab.classList.toggle('on', st.open);
    document.body.classList.toggle('move-open', st.open);
  }
  function tick(dt) {
    let ix = st.jx, iz = st.jz;
    const k = st.keys;
    if (k.a || k.ArrowLeft) ix -= 1;
    if (k.d || k.ArrowRight) ix += 1;
    if (k.w || k.ArrowUp) iz -= 1;
    if (k.s || k.ArrowDown) iz += 1;
    if (ix || iz) {
      const len = Math.hypot(ix, iz) || 1;
      ix /= len; iz /= len;
      const sp = 0.78;
      st.x = clamp(st.x + ix * sp * dt, -LIMIT_X, LIMIT_X);
      st.z = clamp(st.z + iz * sp * dt, LIMIT_Z_BACK, LIMIT_Z_FRONT);
      const turn = clamp(ix * 0.55 + iz * -0.12, -0.85, 0.85);
      st.yaw += (turn - st.yaw) * Math.min(1, dt * 7);
      apply();
    } else if (Math.abs(st.yaw) > 0.002) {
      st.yaw += (0 - st.yaw) * Math.min(1, dt * 5);
      apply();
    }
  }
  function bind() {
    if (st.bound || !document.body) return;
    st.bound = true;
    const fab = document.getElementById('moveFab');
    const pad = document.getElementById('movePad');
    const joy = document.getElementById('moveJoy');
    const knob = document.getElementById('moveKnob');
    if (fab) fab.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); setPad(!st.open); });
    const close = document.getElementById('moveClose'); if (close) close.addEventListener('click', (e) => { e.preventDefault(); setPad(false); });
    const rst = document.getElementById('moveReset'); if (rst) rst.addEventListener('click', (e) => { e.preventDefault(); reset(); });
    if (joy && knob) {
      let pid = null;
      const move = (e) => {
        const r = joy.getBoundingClientRect();
        const cx = r.left + r.width / 2, cy = r.top + r.height / 2;
        const maxR = r.width * 0.32;
        let dx = e.clientX - cx, dy = e.clientY - cy;
        const len = Math.hypot(dx, dy);
        if (len > maxR) { dx = dx / len * maxR; dy = dy / len * maxR; }
        knob.style.transform = 'translate(calc(-50% + ' + dx.toFixed(1) + 'px), calc(-50% + ' + dy.toFixed(1) + 'px))';
        st.jx = dx / maxR; st.jz = dy / maxR;
      };
      const end = (e) => {
        if (pid != null && e.pointerId !== pid) return;
        pid = null; st.jx = 0; st.jz = 0;
        knob.style.transform = 'translate(-50%,-50%)';
      };
      joy.addEventListener('pointerdown', (e) => {
        e.preventDefault(); e.stopPropagation();
        pid = e.pointerId;
        try { joy.setPointerCapture(pid); } catch (er) {}
        move(e);
      });
      joy.addEventListener('pointermove', (e) => { if (pid === e.pointerId) { e.preventDefault(); move(e); } });
      joy.addEventListener('pointerup', end);
      joy.addEventListener('pointercancel', end);
    }
    global.addEventListener('keydown', (e) => {
      const t = e.target;
      if (t && (/INPUT|TEXTAREA/.test(t.tagName || '') || t.isContentEditable)) return;
      if (['w','a','s','d','W','A','S','D','ArrowLeft','ArrowRight','ArrowUp','ArrowDown'].indexOf(e.key) >= 0) {
        st.keys[e.key] = true;
        if (!st.open && /^[wasdWASD]$/.test(e.key)) setPad(true);
      }
    });
    global.addEventListener('keyup', (e) => { delete st.keys[e.key]; });
    global.addEventListener('blur', () => { st.keys = {}; st.jx = 0; st.jz = 0; });
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      try { tick(dt); } catch (e) {}
      global.requestAnimationFrame(loop);
    };
    global.requestAnimationFrame(loop);
    apply();
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  global.__move21 = { state: st, reset, setPad, toggle: () => setPad(!st.open), set: (x, z) => { st.x = clamp(+x || 0, -LIMIT_X, LIMIT_X); st.z = clamp(+z || 0, LIMIT_Z_BACK, LIMIT_Z_FRONT); apply(); } };
})(window);
