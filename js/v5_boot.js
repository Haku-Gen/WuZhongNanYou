/* js/v5_boot.js */
/* v5 完整版整合层：官方客厅接入 + 旧版自由镜头 + 行走跟随 + 妆容/纹身嵌入 */
(function () {
  'use strict';
  const T = window.THREE;
  const API = window.__ling;
  if (!T || !API) return;
  const av = API.AV;
  const P = window.Avatar.prototype;
  const V5 = window.__V5 = window.__V5 || {};

  // 给 makeup_studio.js / 旧代码用的全局别名
  window.scene = av.scene; window.cam = av.camera; window.renderer = av.renderer;
  window.__v5 = V5;

  /* ---------- 官方客厅 ---------- */
  try { if (window.__V5RoomBuild) window.__V5RoomBuild(av); } catch (e) { console.warn('[v5] room build', e); }
  const ROOM_BOX = { minX: -4.0, maxX: 4.0, minZ: -3.1, maxZ: 3.32, maxY: 2.88 };
  const RUIN_BOX = { minX: -4.45, maxX: 4.45, minZ: -2.85, maxZ: 3.15, maxY: 4.1 };
  const STREET_BOX = { minX: -17.2, maxX: 17.2, minZ: 4.15, maxZ: 24.2, maxY: 4.1 };

  function roomActive() { return !!((window.__V5Room && window.__V5Room.active) || (window.__V8Street && window.__V8Street.active) || (window.__V7Ruin && window.__V7Ruin.active) || (window.__V1School && window.__V1School.active)); }
  function applyRoomLightsForOld() { /* 旧场景由 original setScene 重置 */ }

  const origSetScene = P.setScene;
  P.setScene = function (id) {
    const next = id || 'default';
    // 先按旧逻辑清空场景/灯光（传 default 会重置成紫调，随后官方客厅接管）
    if (next === 'official') {
      try { if (window.__V7Ruin && window.__V7Ruin.active) window.__V7Ruin.deactivate(); } catch (e) {}
      try { if (window.__V8Street && window.__V8Street.active) window.__V8Street.deactivate(); } catch (e) {}
      const keepMove = this.groupOffset ? this.groupOffset.clone() : null;
      origSetScene.call(this, 'default');
      this.sceneId = 'official';
      if (window.__V5Room && window.__V5Room.ready) window.__V5Room.activate();
      this.clampBox = ROOM_BOX;
      // 官方客厅默认机位：全身入画 + 可自由旋转
      this._v5YOff = 0;
      this.target.set(0, 1.08, 0);
      this.pan.set(0, 0, 0);
      this.theta = 0;
      this.phi = 1.43;
      this.radius = 3.6;
      this.camera.fov = 36;
      this.camera.updateProjectionMatrix();
      this.mode = 'orbit';
      this.ground();
      if (window.__move21) window.__move21.reset();
      if (window.__V54 && window.__V54.tv && window.__V54.tv.on) { try { setTimeout(() => window.__V54.tvShowFrame(true), 80); } catch (e) {} }
      if (window.__V8Env) setTimeout(() => { try { window.__V8Env.apply(true); } catch (e) {} }, 60);
      this.log('场景 → 自建客厅 3D（可旋转镜头 / 可走动）');
    } else if (next === 'street') {
      try { if (window.__V7Ruin && window.__V7Ruin.active) window.__V7Ruin.deactivate(); } catch (e) {}
      try { if (window.__V5Room && window.__V5Room.active) window.__V5Room.deactivate(); } catch (e) {}
      origSetScene.call(this, 'default');
      this.sceneId = 'street';
      if (window.__V8Street) window.__V8Street.activate();
      this.clampBox = STREET_BOX;
      this._v5YOff = 0; this._v5FreeCam = false;
      const sx = (this.groupOffset && this.groupOffset.x) || -2.6, sz = (this.groupOffset && this.groupOffset.z) || 4.95;
      this.target.set(sx, 1.35, sz); this.pan.set(0, 0, 0);
      this.theta = 0.0; this.phi = 1.40; this.radius = 4.9;
      this.camera.fov = 46; this.camera.updateProjectionMatrix();
      this.mode = 'orbit';
      this.ground();
      if (window.__V54 && window.__V54.tv && window.__V54.tvHideFrame) { try { window.__V54.tvHideFrame(); } catch (e) {} }
      if (window.__V8Env) setTimeout(() => { try { window.__V8Env.apply(true); } catch (e) {} }, 60);
      this.log('场景 → 日式街道 3D（樱花神社 + 自建别墅外观）');
    } else if (next === 'ruin') {
      try { if (window.__V5Room && window.__V5Room.ready) window.__V5Room.deactivate(); } catch (e) {}
      origSetScene.call(this, 'default');
      this.sceneId = 'ruin';
      try { if (window.__V7Ruin && window.__V7Ruin.activate) window.__V7Ruin.activate(); } catch (e) { console.warn('[v7] ruin activate', e); }
      this.clampBox = RUIN_BOX;
      this._v5YOff = 0; this._v5FreeCam = false;
      this.target.set(0, 1.08, 0); this.pan.set(0, 0, 0);
      this.theta = 0.18; this.phi = 1.38; this.radius = 4.1;
      this.camera.fov = 48; this.camera.updateProjectionMatrix();
      this.mode = 'orbit';
      this.ground();
      if (window.__move21) window.__move21.reset();
      this.log('场景 → 废弃楼房 3D（官方场景重建 · 可旋转镜头 / 可走动）');
    } else {
      if (window.__V5Room && window.__V5Room.ready) window.__V5Room.deactivate();
      try { if (window.__V7Ruin && window.__V7Ruin.active) window.__V7Ruin.deactivate(); } catch (e) {}
      try { if (window.__V8Street && window.__V8Street.active) window.__V8Street.deactivate(); } catch (e) {}
      if (window.__V8Street && window.__V8Street.setHouseVisible) window.__V8Street.setHouseVisible(false);
      this.clampBox = null;
      this.sceneId = next;
      origSetScene.call(this, next);
      this.camera.fov = 38;
      this.camera.updateProjectionMatrix();
      if (window.__move21) window.__move21.reset();
    }
  };

  // 官方客厅内：镜头目标跟随人物（仍然可以自由拖动旋转 / 缩放 / 平移）
  const origApplyPose = P.applyPose;
  P.applyPose = function (pose) {
    origApplyPose.call(this, pose);
    if (roomActive() && this.groupOffset && !this._v5FreeCam) {
      if (!this._glide) {
        this.target.x = this.groupOffset.x;
        this.target.z = this.groupOffset.z;
        this.target.y = 1.08 + (this.groupOffset.y || 0) + (this._v5YOff || 0);
      } else {
        this._v5YOff = (this.target.y || 1.08) - 1.08 - (this.groupOffset.y || 0);
      }
    }
    if (window.__V5Gait && window.__V5Gait.apply) { try { window.__V5Gait.apply(this); } catch (e) {} }
  };

  // 方便验收的镜头预设（仍走旧版相机控制，不改死镜头）
  window.__v5RoomView = function (name) {
    if (!roomActive()) {
      try { API.setScene(name && String(name).indexOf('ruin') === 0 ? 'ruin' : 'official'); } catch (e) {}
    }
    const tx = av.groupOffset ? av.groupOffset.x : 0, tz = av.groupOffset ? av.groupOffset.z : 0;
    let cfg = null;
    if (window.__V7Ruin && window.__V7Ruin.active) cfg = (window.__V7Ruin.views || {})[name] || null;
    if (!cfg) cfg = ({
      full:  { target: [tx, 1.05, tz], theta: 0, phi: 1.43, radius: 3.6, fov: 36 },
      near:  { target: [tx, 1.28, tz], theta: 0, phi: 1.46, radius: 2.0, fov: 36 },
      bust:  { target: [tx, 1.46, tz], theta: 0, phi: 1.52, radius: 1.35, fov: 32 },
      face:  { target: [tx, 1.67, tz], theta: 0, phi: 1.57, radius: 0.78, fov: 22 },
      pano:  { target: [0.35, 1.08, 1.15], theta: -2.42, phi: 1.41, radius: 5.4, fov: 62 },
      pano2: { target: [0.15, 1.15, -0.85], theta: -0.74, phi: 1.38, radius: 4.8, fov: 58 },
      sofa:  { target: [0.55, 0.86, -2.35], theta: 0.55, phi: 1.36, radius: 2.7, fov: 44 },
      coffee:{ target: [0.50, 0.48, -1.55], theta: 0.45, phi: 1.05, radius: 1.9, fov: 38 },
      tv:    { target: [0.55, 1.52, 3.42], theta: 3.10, phi: 1.42, radius: 3.0, fov: 42 },
      window:{ target: [-4.05, 1.55, -0.55], theta: 1.50, phi: 1.54, radius: 3.8, fov: 48 },
      lamp:  { target: [-1.65, 1.1, -2.65], theta: 0.55, phi: 1.42, radius: 2.5, fov: 40 },
      door:  { target: [-2.25, 1.25, 3.25], theta: 2.34, phi: 1.42, radius: 3.4, fov: 52 }
    }[name] || (window.__V7Ruin && window.__V7Ruin.active ? null : {}));
    if (!cfg.target) return false;
    av._glide = null;
    av.target.set(cfg.target[0], cfg.target[1], cfg.target[2]);
    av.pan.set(0, 0, 0);
    av.theta = cfg.theta; av.phi = cfg.phi; av.radius = cfg.radius;
    av.camera.fov = cfg.fov; av.camera.updateProjectionMatrix();
    // 场景展示机位不跟随人物；人物机位只记录镜头高度偏移，xy 仍跟随角色
    av._v5FreeCam = (Math.abs(cfg.target[0] - tx) > 0.35 || Math.abs(cfg.target[2] - tz) > 0.35);
    av._v5YOff = av._v5FreeCam ? 0 : (cfg.target[1] - 1.08 - (av.groupOffset ? av.groupOffset.y : 0));
    return true;
  };
  // 用户点「移动」/摇杆/复位镜头时解除场景展示机位，恢复人物跟随
  document.addEventListener('click', (e) => {
    const t = e.target && e.target.closest ? e.target.closest('#moveFab,#moveJoy,#moveReset,[data-cam="reset"],#camModes button') : null;
    if (t && av) { av._v5FreeCam = false; av._v5YOff = 0; }
  }, true);

  // 官方客厅时隐藏旧版 CSS 背景，其它场景恢复
  const origApplyStage = window.applyStage;

  /* ---------- 行走步态 v7：跟随角色朝向的本地轴 + 摆臂/屈膝/重心起伏 ---------- */
  const gait = {
    phase: 0, amount: 0, moving: false, speed: 0, yaw: 0,
    update(dt, speed, yaw) {
      this.speed = speed || 0; this.yaw = yaw || 0;
      this.moving = this.speed > 0.06;
      const target = this.moving ? Math.min(1, this.speed / 1.0) : 0;
      this.amount += (target - this.amount) * Math.min(1, dt * 9);
      if (this.moving) this.phase += dt * (3.35 + this.speed * 2.35);
      else if (this.amount < 0.01) { this.amount = 0; this.phase = 0; }
    },
    apply(avatar) {
      if (!roomActive()) return;
      if (this.amount < 0.01) return;
      const a = this.amount;
      const sw = Math.sin(this.phase), cw = Math.cos(this.phase);
      // v1.2 Motion Studio 数值校准：按步频反推步幅，让支撑脚位移与移动速度对齐，减少脚底滑步。
      // 步频 rate 与 update 同步；hip→foot 骨长约 0.951m；每一步所需步幅 = speed*π/rate；摆腿幅度 θ = asin(step/(2L))。
      const rate = Math.max(1, 3.35 + this.speed * 2.35);
      const stepLen = this.speed * Math.PI / rate;
      const thAmp = Math.asin(Math.min(0.85, stepLen / (2 * 0.951)));
      const amp = Math.max(0.6, Math.min(1.35, thAmp / 0.36));
      // 腿：负 X = 向前抬腿；膝盖只向后弯（正 X）
      const thL = -sw * thAmp * a, thR = sw * thAmp * a;
      const knL = Math.max(0, cw) * 0.78 * a * amp, knR = Math.max(0, -cw) * 0.78 * a * amp;
      const ftL = (-0.14 * Math.max(0, cw) + 0.10 * Math.max(0, -sw)) * a;
      const ftR = (-0.14 * Math.max(0, -cw) + 0.10 * Math.max(0, sw)) * a;
      // 手臂：与同侧腿反向自然摆动，肘部微屈
      const armAmp = 0.36 * a * amp;
      const uaL = sw * armAmp, uaR = -sw * armAmp;
      const laL = -(0.16 + 0.14 * Math.max(0, sw)) * a, laR = -(0.16 + 0.14 * Math.max(0, -sw)) * a;
      const clL = -sw * 0.025 * a, clR = sw * 0.025 * a;
      const targets = [
        ['thigh_l', thL], ['thigh_r', thR],
        ['calf_l', knL], ['calf_r', knR],
        ['foot_l', ftL], ['foot_r', ftR],
        ['upperarm_l', uaL], ['upperarm_r', uaR],
        ['lowerarm_l', laL], ['lowerarm_r', laR],
        ['clavicle_l', clL], ['clavicle_r', clR]
      ];
      const twistsY = [['spine_02', -sw * 0.060 * a], ['spine_01', -sw * 0.028 * a], ['spine_03', -sw * 0.030 * a], ['neck_01', sw * 0.038 * a]];
      const parts = [];
      if (avatar.body) parts.push(avatar.body);
      Object.keys(avatar.parts || {}).forEach((k) => { if (k !== 'body' && avatar.parts[k]) parts.push(avatar.parts[k]); });
      // 角色右方向（世界坐标）：绕角色右轴摆腿，转身后也不会变成横向劈腿
      const gq = new T.Quaternion();
      if (avatar.group) avatar.group.getWorldQuaternion(gq); else gq.identity();
      const worldRight = new T.Vector3(1, 0, 0).applyQuaternion(gq).normalize();
      const worldUp = new T.Vector3(0, 1, 0);
      const pq = new T.Quaternion(), axis = new T.Vector3(), dq = new T.Quaternion();
      const rot = (bones, bn, ang, worldAxis) => {
        if (Math.abs(ang) < 1e-4) return;
        const b = bones[bn]; if (!b) return;
        // v1.0：绕“骨骼自身局部坐标里的世界轴”旋转（右乘），旧写法用父骨骼坐标系右乘，结果变成左右侧摆
        b.getWorldQuaternion(pq); axis.copy(worldAxis).applyQuaternion(pq.invert()).normalize();
        dq.setFromAxisAngle(axis, ang);
        b.quaternion.multiply(dq);
        b.updateMatrix();
      };
      parts.forEach((part) => {
        const bones = part && part.bones; if (!bones) return;
        targets.forEach(([bn, ang]) => rot(bones, bn, ang, worldRight));
        twistsY.forEach(([bn, ang]) => rot(bones, bn, ang, worldUp));
      });
      // 重心：每步一次轻微上下+左右（modelRoot 本地坐标，随角色朝向自动旋转）
      const bob = (0.5 - 0.5 * Math.cos(this.phase * 2)) * 0.016 * a;
      const sway = Math.sin(this.phase) * 0.004 * a;
      if (avatar.modelRoot && avatar._rootBasePos) {
        avatar.modelRoot.position.y = avatar._rootBasePos.y + bob;
        avatar.modelRoot.position.x = avatar._rootBasePos.x + sway;
      }
    }
  };
  window.__V5Gait = gait;

  /* ---------- 妆容 / 纹身 嵌入面板 ---------- */
  window.__v5Beauty = {
    mount() {
      const host = document.getElementById('v5BeautyHost');
      const panel = document.getElementById('studioPanel');
      if (!host || !panel) { setTimeout(() => this.mount(), 300); return; }
      panel.classList.remove('hidden');
      panel.classList.add('embedded');
      host.appendChild(panel);
    },
    unmount() {
      const panel = document.getElementById('studioPanel');
      if (panel) { panel.classList.remove('embedded'); panel.classList.add('hidden'); document.body.appendChild(panel); }
    }
  };
  function hideBeautyPanel() {
    const panel = document.getElementById('studioPanel');
    if (panel && !panel.classList.contains('embedded')) panel.classList.add('hidden');
    if (panel && !document.body.contains(panel)) { panel.classList.add('hidden'); document.body.appendChild(panel); }
  }
  setTimeout(hideBeautyPanel, 600);
  setTimeout(hideBeautyPanel, 1800);

  // 关闭面板 / 切换 tab 时收起嵌入面板（面板本身无状态，重新 append 即可）
  const sheetMask = document.querySelector('#sheet .sheet-mask');
  if (sheetMask) sheetMask.addEventListener('click', () => { setTimeout(hideBeautyPanel, 50); });
  const sheetTabs = document.getElementById('sheetTabs');
  if (sheetTabs) sheetTabs.addEventListener('click', () => { setTimeout(hideBeautyPanel, 50); });

  console.log('[v5] boot ready, room ready =', !!(window.__V5Room && window.__V5Room.ready));
})();
