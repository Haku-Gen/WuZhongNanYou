/* js/move21.js */
/* 屋中男友 v5 · 人物移动（虚拟摇杆 / WASD / 方向键）
   - 官方客厅 3D：按镜头方向在客厅里自由行走（带墙体/家具碰撞），镜头环绕跟随
   - 其它房间：保持旧版小范围平移，不破坏原行为 */
(function (global) {
  'use strict';
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const avOf = () => (global.__ling && global.__ling.AV) || null;
  const st = { x: 0, z: 0, y: 0, jx: 0, jz: 0, keys: {}, ext: { fwd: false, back: false, left: false, right: false, run: false }, yaw: 0, open: false, bound: false, moving: false, speed: 0 };
  const LIMIT_X = 0.62, LIMIT_Z_BACK = -0.52, LIMIT_Z_FRONT = 0.42;
  const roomCtl = () => {
    if (global.__V1School && global.__V1School.active && global.__V1School.canWalk) return global.__V1School;
    if (global.__V8Street && global.__V8Street.active && global.__V8Street.canWalk) return global.__V8Street;
    if (global.__V5Room && global.__V5Room.active && global.__V5Room.canWalk) return global.__V5Room;
    return null;
  };
  const roomOn = () => !!roomCtl();
  const LIM = { x0: -3.62, x1: 3.62, z0: -2.30, z1: 2.52 };

  function apply() {
    const av = avOf();
    if (!av || !av.groupOffset) return;
    av.groupOffset.set(st.x, st.y || 0, st.z);
    av.groupYaw = st.yaw;
    const lab = document.getElementById('movePos');
    if (lab) {
      if (roomOn()) lab.textContent = (st.x >= 0 ? '右 ' : '左 ') + Math.abs(st.x).toFixed(2) + 'm · ' + (st.z >= 0 ? '前 ' : '里 ') + Math.abs(st.z).toFixed(2) + 'm';
      else lab.textContent = (st.x >= 0 ? '右 ' : '左 ') + Math.abs(st.x).toFixed(2) + 'm · ' + (st.z >= 0 ? '前 ' : '后 ') + Math.abs(st.z).toFixed(2) + 'm';
    }
  }
  function reset() {
    st.x = 0; st.z = 0; st.y = 0; st.jx = 0; st.jz = 0; st.yaw = 0; st.moving = false; st.speed = 0;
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
    try { localStorage.setItem('v1_stick_on', st.open ? '1' : '0'); } catch (e) {}
  }
  function tick(dt) {
    let ix = st.jx, iz = st.jz;
    const k = st.keys;
    if (k.a || k.ArrowLeft || (st.ext && st.ext.left)) ix -= 1;
    if (k.d || k.ArrowRight || (st.ext && st.ext.right)) ix += 1;
    if (k.w || k.ArrowUp || (st.ext && st.ext.fwd)) iz -= 1;
    if (k.s || k.ArrowDown || (st.ext && st.ext.back)) iz += 1;
    let extRun = !!(st.ext && st.ext.run);
    const moving = !!(ix || iz);
    if (moving) {
      const avNow = avOf();
      if (avNow && avNow.overlay && !avNow.overlayFacial) { try { avNow.overlay = null; } catch (e) {} }
      const len = Math.hypot(ix, iz) || 1;
      ix /= len; iz /= len;
      const av = avOf();
      const room = roomOn();
      let dx, dz;
      if (room && av) {
        // 相机朝向决定“前 / 右”
        const ct = av.theta || 0;
        const fx = -Math.sin(ct), fz = -Math.cos(ct);
        const rx = Math.cos(ct), rz = -Math.sin(ct);
        dx = rx * ix + fx * (-iz);
        dz = rz * ix + fz * (-iz);
        const l2 = Math.hypot(dx, dz) || 1; dx /= l2; dz /= l2;
        const run = !!(k.Shift || k.shift || extRun);
        const sp = run ? 2.95 : 1.7;
        const nx = st.x + dx * sp * dt, nz = st.z + dz * sp * dt;
        const ctl = roomCtl();
        if (ctl && ctl.canWalk(nx, st.z, st.y)) st.x = nx;
        if (ctl && ctl.canWalk(st.x, nz, st.y)) st.z = nz;
        const bl = (ctl && ctl.bounds) || LIM;
        st.x = clamp(st.x, bl.minX != null ? bl.minX + .15 : LIM.x0, bl.maxX != null ? bl.maxX - .15 : LIM.x1);
        st.z = clamp(st.z, bl.minZ != null ? bl.minZ + .15 : LIM.z0, bl.maxZ != null ? bl.maxZ - .15 : LIM.z1);
        const wantY = ctl && ctl.yAt ? ctl.yAt(st.x, st.z, st.y) : 0;
        st.y += (wantY - st.y) * Math.min(1, dt * 14);
        if (Math.abs(wantY - st.y) < 0.002) st.y = wantY;
        const want = Math.atan2(dx, dz);
        let d = want - st.yaw;
        while (d > Math.PI) d -= Math.PI * 2;
        while (d < -Math.PI) d += Math.PI * 2;
        st.yaw += d * Math.min(1, dt * 11);
        st.speed += (sp - st.speed) * Math.min(1, dt * 10);
      } else {
        dx = ix; dz = iz;
        const sp = 0.78;
        st.x = clamp(st.x + ix * sp * dt, -LIMIT_X, LIMIT_X);
        st.z = clamp(st.z + iz * sp * dt, LIMIT_Z_BACK, LIMIT_Z_FRONT);
        const turn = clamp(ix * 0.55 + iz * -0.12, -0.85, 0.85);
        st.yaw += (turn - st.yaw) * Math.min(1, dt * 7);
        st.speed += (sp - st.speed) * Math.min(1, dt * 10);
      }
      st.moving = true;
      apply();
    } else {
      st.moving = false;
      st.speed += (0 - st.speed) * Math.min(1, dt * 12);
      if (st.speed < 0.02) st.speed = 0;
      if (!roomOn() && Math.abs(st.yaw) > 0.002) {
        st.yaw += (0 - st.yaw) * Math.min(1, dt * 5);
        apply();
      }
    }
    if (global.__V5Gait && global.__V5Gait.update) { try { global.__V5Gait.update(dt, st.moving ? st.speed : 0, st.yaw); } catch (e) {} }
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
      if (e.key === 'Shift') { st.keys.Shift = true; }
    });
    global.addEventListener('keyup', (e) => { delete st.keys[e.key]; if (e.key === 'Shift') st.keys.Shift = false; });
    global.addEventListener('blur', () => { st.keys = {}; st.jx = 0; st.jz = 0; });
    let last = performance.now();
    const loop = (now) => {
      const dt = Math.min(0.05, (now - last) / 1000); last = now;
      try { tick(dt); } catch (e) {}
      global.requestAnimationFrame(loop);
    };
    global.requestAnimationFrame(loop);
    apply();
    try { if (localStorage.getItem('v1_stick_on') !== '0') setPad(true); } catch (e) { try { setPad(true); } catch (e2) {} }
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bind);
  else bind();
  global.__move21 = {
    state: st, reset, setPad, toggle: () => setPad(!st.open), isRoom: roomOn,
    set: (x, z, yIn) => {
      const ctl2 = roomCtl(); const bl2 = (ctl2 && ctl2.bounds) || { minX: LIM.x0, maxX: LIM.x1, minZ: LIM.z0, maxZ: LIM.z1 };
      if (roomOn()) {
        const ax0 = bl2.minX != null ? bl2.minX : bl2.x0, ax1 = bl2.maxX != null ? bl2.maxX : bl2.x1;
        const az0 = bl2.minZ != null ? bl2.minZ : bl2.z0, az1 = bl2.maxZ != null ? bl2.maxZ : bl2.z1;
        st.x = clamp(+x || 0, ax0 + .15, ax1 - .15); st.z = clamp(+z || 0, az0 + .15, az1 - .15);
        const ctl3 = roomCtl(); st.y = (yIn != null) ? yIn : (ctl3 && ctl3.yAt ? ctl3.yAt(st.x, st.z, 0) : 0);
      }
      else { st.x = clamp(+x || 0, -LIMIT_X, LIMIT_X); st.z = clamp(+z || 0, LIMIT_Z_BACK, LIMIT_Z_FRONT); }
      apply();
    }
  };
})(window);
