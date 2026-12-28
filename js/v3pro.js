/* js/v3pro.js */
/* ==========================================================================
 * 屋中男友 v3 专业捏脸增强 (v3pro)
 * 1) 全身部位 10 轴由 patch200 FINE2 扩展（cat: body）
 * 2) 涂抹选区：像画笔一样涂抹角色表面，涂到哪就影响哪；配合下方变换变形
 * 3) 几何/套索/涂抹选区外圈 Gizmo：三个十字交叉旋转环（X红/Y绿/Z蓝）
 *    + 直角坐标轴（移动/缩放）+ 中心自由拖动；无需打开面板即可手部调整
 * 4) 点击选区选中，点击空白取消选中；外圈/坐标轴默认开启，可一键关闭恢复原版
 * ========================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;
  if (!T || !global.Avatar || !global.Avatar.prototype) return;
  const AV = global.Avatar.prototype;
  const $ = (s, p) => (p || document).querySelector(s);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toast = (m) => { try { if (global.toast) global.toast(m, 1800); } catch (e) {} };
  const stateOf = () => (global.__ling && global.__ling.state ? global.__ling.state() : null);
  const saveSoon = () => { try { if (global.__ling && global.__ling.save) global.__ling.save(); } catch (e) {} };
  const V3 = (global.__v3 = global.__v3 || {});

  const RING_COLORS = { rx: 0xff5d5d, ry: 0x4fe08c, rz: 0x5b9cff };
  const AXIS_COLORS = { tx: 0xff5d5d, ty: 0x4fe08c, tz: 0x5b9cff };
  const AXIS_VECS = { tx: [1, 0, 0], ty: [0, 1, 0], tz: [0, 0, 1] };
  const ROT_AXIS = { rx: [1, 0, 0], ry: [0, 1, 0], rz: [0, 0, 1] };

  /* ---------- 开关（默认开） ---------- */
  let gizmoStored = true;
  try { gizmoStored = localStorage.getItem('wz_gizmo_on') !== '0'; } catch (e) {}
  Object.defineProperty(AV, 'gizmoOn', {
    get() { return this._gizmoOn !== false; },
    set(v) {
      this._gizmoOn = !!v;
      try { localStorage.setItem('wz_gizmo_on', this._gizmoOn ? '1' : '0'); } catch (e) {}
      try { this._updateSelMarkers(); } catch (e) {}
    },
    configurable: true
  });
  AV._gizmoOn = gizmoStored;
  AV.paintMode = false;

  /* ---------- 当前自定义变换 ---------- */
  AV.ensureCustom = function () {
    const st = stateOf();
    if (!st || !st.look) return null;
    st.look.parts = st.look.parts || {};
    if (!this.partTransforms) this.partTransforms = st.look.parts;
    const c = st.look.parts.custom || (st.look.parts.custom = {});
    const d = this.partDefaults();
    Object.keys(d).forEach((k) => { if (c[k] == null) c[k] = d[k]; });
    if (st.look.parts !== this.partTransforms) st.look.parts = this.partTransforms;
    return c;
  };

  /* ---------- 涂抹选区 ---------- */
  AV._raycastPart = function (cx, cy) {
    if (!this.body || !this.camera || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    if (cx < rect.left || cx > rect.right || cy < rect.top || cy > rect.bottom) return null;
    const ndc = new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    let meshes = (this._partMeshes && this._partMeshes.all) || [];
    // 只拾取可见网格（避免被隐藏的旧蒙皮/内层挡住）
    meshes = meshes.filter((m) => m && m.visible !== false && !(m.parent && m.parent.visible === false));
    const hits = ray.intersectObjects(meshes, false);
    if (!hits.length) return null;
    this.modelRoot.updateMatrixWorld(true);
    const p = hits[0].point.clone();
    this.modelRoot.worldToLocal(p);
    return { p: p, mesh: hits[0].object };
  };

  AV._paintTargets = function (hitMesh, box) {
    const all = [];
    const isSkin = (m) => {
      const mats = Array.isArray(m.material) ? m.material : [m.material];
      return mats.some((mm) => mm && /皮肤/.test(mm.name || ''));
    };
    const hitName = Array.isArray(hitMesh.material) ? '' : (hitMesh.material && hitMesh.material.name) || '';
    if (/毛发|头发|hair/i.test(hitName) || (this._hairMeshes && this._hairMeshes.indexOf(hitMesh) >= 0)) {
      // 涂抹头发：只影响被涂的头发网格
      return [hitMesh];
    }
    // 皮肤与眉睫（画脸/身体时）
    (this.body.meshes || []).forEach((m) => {
      if (!m || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
      const pos = m.geometry.attributes.position;
      if (pos.count < 30) return;
      if (isSkin(m)) all.push(m);
    });
    (this._browMeshes || []).forEach((m) => { if (m && m.geometry && m.geometry.attributes.position && all.indexOf(m) < 0) all.push(m); });
    (this._lashMeshes || []).forEach((m) => { if (m && m.geometry && m.geometry.attributes.position && all.indexOf(m) < 0) all.push(m); });
    // 只保留 BBox 与涂抹范围相交的网格
    return all.filter((m) => {
      try { if (!m.geometry.boundingBox) m.geometry.computeBoundingBox(); } catch (e) {}
      const b = m.geometry.boundingBox;
      if (!b) return true;
      const pad = 0.02;
      return !(b.max.x + pad < box.min[0] || b.min.x - pad > box.max[0] ||
               b.max.y + pad < box.min[1] || b.min.y - pad > box.max[1] ||
               b.max.z + pad < box.min[2] || b.min.z - pad > box.max[2]);
    });
  };

  AV._computePaintMask = function (dabs, hitMesh) {
    const min = [1e9, 1e9, 1e9], max = [-1e9, -1e9, -1e9];
    dabs.forEach((d) => {
      const r = d[3] || this.selectRadius || 0.045;
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], d[k] - r); max[k] = Math.max(max[k], d[k] + r); }
    });
    const box = { min: min, max: max };
    const targets = this._paintTargets(hitMesh, box);
    const mask = new Map();
    const bases = this._partBases || new Map();
    targets.forEach((mesh) => {
      const base = bases.get(mesh);
      const pos = mesh.geometry && mesh.geometry.attributes && mesh.geometry.attributes.position;
      if (!base || !pos) return;
      const n = pos.count;
      const arr = new Float32Array(n);
      let any = false;
      // 网格 bbox 粗筛每个点
      for (let i = 0; i < n; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (x < min[0] || x > max[0] || y < min[1] || y > max[1] || z < min[2] || z > max[2]) continue;
        let best = 0;
        for (let j = 0; j < dabs.length; j++) {
          const d = dabs[j];
          const rr = d[3] || this.selectRadius || 0.045;
          const dx = x - d[0], dy = y - d[1], dz = z - d[2];
          const dist = Math.sqrt(dx * dx + dy * dy + dz * dz);
          if (dist >= rr) continue;
          let w = 1 - dist / rr;
          w = w * w * (3 - 2 * w);
          if (w > best) best = w;
        }
        if (best > 0.002) { arr[i] = best; any = true; }
      }
      if (any) mask.set(mesh, arr);
    });
    return { mask: mask, box: box, targets: targets };
  };

  AV.paintSelectAt = function (cx, cy, erase) {
    const hit = this._raycastPart(cx, cy);
    if (!hit) return false;
    const dabs = this.regionDabs || (this.regionDabs = []);
    const R = this.selectRadius || 0.045;
    const p = hit.p;
    // 与已有涂抹点太近则合并（避免点过多）
    let merged = false;
    if (erase) {
      for (let i = dabs.length - 1; i >= 0; i--) {
        const d = dabs[i];
        if (Math.hypot(p.x - d[0], p.y - d[1], p.z - d[2]) < R * 1.25) dabs.splice(i, 1);
      }
    } else {
      for (let i = 0; i < dabs.length; i++) {
        const d = dabs[i];
        if (Math.hypot(p.x - d[0], p.y - d[1], p.z - d[2]) < R * 0.38) { merged = true; break; }
      }
      if (!merged) dabs.push([p.x, p.y, p.z, R]);
    }
    this._paintHitMesh = hit.mesh;
    this.rebuildPaintSelection(true);
    return true;
  };

  AV.rebuildPaintSelection = function (apply) {
    const dabs = this.regionDabs || [];
    if (!dabs.length) {
      this._lassoMask = new Map();
      this._paintActive = false;
      this.region = null;
      this.invalidateCustom();
      this._updateSelMarkers();
      if (apply) this.applyPartSculpt();
      return;
    }
    const res = this._computePaintMask(dabs, this._paintHitMesh || null);
    let wx = 0, wy = 0, wz = 0, ws = 0;
    dabs.forEach((d) => { const w = d[3] || this.selectRadius || 0.045; wx += d[0] * w; wy += d[1] * w; wz += d[2] * w; ws += w; });
    ws = ws || 1;
    const c = [wx / ws, wy / ws, wz / ws];
    const sz = [
      Math.max(0.012, (res.box.max[0] - res.box.min[0]) * 0.5),
      Math.max(0.012, (res.box.max[1] - res.box.min[1]) * 0.5),
      Math.max(0.012, (res.box.max[2] - res.box.min[2]) * 0.5)
    ];
    // 让球形包络完整覆盖所有涂抹点
    const ext = [
      Math.max(Math.abs(res.box.max[0] - c[0]), Math.abs(c[0] - res.box.min[0])),
      Math.max(Math.abs(res.box.max[1] - c[1]), Math.abs(c[1] - res.box.min[1])),
      Math.max(Math.abs(res.box.max[2] - c[2]), Math.abs(c[2] - res.box.min[2]))
    ];
    const old = this.region || {};
    this.region = this.sanitizeRegion({
      type: 'lasso', center: c, size: ext, rot: old.rot || [0, 0, 0], poly: []
    });
    this._lassoMask = res.mask;
    this._paintActive = true;
    this._selHidden = false;
    this.invalidateCustom();
    this._updateSelMarkers();
    if (apply) this.applyPartSculpt();
  };

  // 涂抹权重：直接使用 mask，不再乘椭球包络（保证涂过的地方完整受影响、边缘柔和）
  const origCustomWeights = AV._customWeights;
  AV._customWeights = function (mesh) {
    const r = this.region;
    if (r && r.type === 'lasso' && this._paintActive) {
      if (this._customW.has(mesh)) return this._customW.get(mesh);
      const mask = this._lassoMask && this._lassoMask.get(mesh);
      if (mask) { this._customW.set(mesh, mask); return mask; }
      const base = this._partBases && this._partBases.get(mesh);
      const arr = new Float32Array(base ? base.length / 3 : 0);
      this._customW.set(mesh, arr);
      return arr;
    }
    return origCustomWeights.call(this, mesh);
  };

  AV.setPaintMode = function (on) {
    this.paintMode = !!on;
    if (on && this.selectMode) this.setSelectMode(false);
    if (this.canvas) this.canvas.style.cursor = this.paintMode ? 'cell' : (this.selectMode ? 'crosshair' : '');
    if (this.onPaintModeChange) this.onPaintModeChange(this.paintMode);
    return this.paintMode;
  };
  const origSetSelectMode = AV.setSelectMode;
  AV.setSelectMode = function (on) {
    if (on && this.paintMode) this.setPaintMode(false);
    if (on) this._paintActive = false;
    return origSetSelectMode.call(this, on);
  };

  // 重新进入已保存的涂抹选区时恢复 mask
  const origSetLook = AV.setLook;
  AV.setLook = function () {
    const r = origSetLook.apply(this, arguments);
    try {
      const dabs = (this.regionDabs || []).slice();
      const reg = this.region;
      if (reg && reg.type === 'lasso' && !(reg.poly && reg.poly.length >= 3) && dabs.length) {
        this.regionDabs = dabs;
        const pos = this._rayHitAt ? null : null;
        const hit = this._paintHitMesh || (this._fineMeshes ? (this._fineMeshes('skin')[0] || null) : null);
        this._paintHitMesh = hit;
        this.rebuildPaintSelection(false);
        this.applyPartSculpt();
      }
    } catch (e) {}
    return r;
  };

  /* ---------- Gizmo：十字外圈 + 直角坐标轴 ---------- */
  const G = {};
  function geomOnce() {
    if (G.ready) return;
    G.ring = new T.TorusGeometry(1, 0.028, 8, 56);
    G.cyl = new T.CylinderGeometry(0.022, 0.022, 1, 8);
    G.cone = new T.ConeGeometry(0.056, 0.15, 10);
    G.box = new T.BoxGeometry(0.14, 0.14, 0.14);
    G.mat = {};
    Object.keys(RING_COLORS).forEach((k) => {
      G.mat[k] = new T.MeshBasicMaterial({ color: RING_COLORS[k], transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    });
    G.axisMat = {};
    Object.keys(AXIS_COLORS).forEach((k) => {
      G.axisMat[k] = new T.MeshBasicMaterial({ color: AXIS_COLORS[k], transparent: true, opacity: 0.98, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    });
    G.centerMat = new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.98, depthTest: false, depthWrite: false, toneMapped: false, fog: false });
    G.ready = true;
  }
  function gizmoMesh(geo, mat, userData, pos, quat, scale) {
    const m = new T.Mesh(geo, mat);
    m.renderOrder = 1006;
    m.frustumCulled = false;
    m.userData.gizmoPick = true;
    Object.assign(m.userData, userData || {});
    if (pos) m.position.set(pos[0], pos[1], pos[2]);
    if (quat) m.quaternion.copy(quat);
    if (scale) m.scale.set(scale[0], scale[1], scale[2]);
    return m;
  }
  AV._gizmoSize = function (r) {
    const s = r.size || [0.08, 0.08, 0.08];
    // 取选区最大半轴；让圈刚好包住选区
    return clamp(Math.max(s[0], s[1], s[2]) * 1.08 + 0.025, 0.055, 0.55);
  };
  const origUpdateSelMarkers = AV._updateSelMarkers;
  AV._updateSelMarkers = function () {
    origUpdateSelMarkers.call(this);
    const g = this._selGroup;
    if (!g) return;
    this._gizmoL = 0;
    if (!this.region || this._selHidden || !this.gizmoOn) return;
    geomOnce();
    const r = this.region;
    const L = this._gizmoSize(r);
    this._gizmoL = L;
    // 套索/涂抹的球壳隐藏，只保留外圈 + 坐标轴
    if (r.type === 'lasso' && g.children.length) g.children[0].visible = false;
    const c = r.center;
    // 三个十字交叉旋转环
    const qx = new T.Quaternion().setFromAxisAngle(new T.Vector3(0, 1, 0), Math.PI / 2);
    const qy = new T.Quaternion().setFromAxisAngle(new T.Vector3(1, 0, 0), Math.PI / 2);
    const qI = new T.Quaternion();
    g.add(gizmoMesh(G.ring, G.mat.rx, { gizmo: 'rot', axis: 'rx' }, c, qx, [L, L, L]));
    g.add(gizmoMesh(G.ring, G.mat.ry, { gizmo: 'rot', axis: 'ry' }, c, qy, [L, L, L]));
    g.add(gizmoMesh(G.ring, G.mat.rz, { gizmo: 'rot', axis: 'rz' }, c, qI, [L * 0.86, L * 0.86, L * 0.86]));
    // 直角坐标轴：箭头（移动）+ 末端方块（该轴缩放）
    const axes = [['tx', 'x'], ['ty', 'y'], ['tz', 'z']];
    axes.forEach(([k, ax]) => {
      const dir = new T.Vector3(AXIS_VECS[k][0], AXIS_VECS[k][1], AXIS_VECS[k][2]);
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), dir);
      const shaftLen = L * 0.98;
      const mid = [c[0] + dir.x * shaftLen * 0.5, c[1] + dir.y * shaftLen * 0.5, c[2] + dir.z * shaftLen * 0.5];
      g.add(gizmoMesh(G.cyl, G.axisMat[k], { gizmo: 'move', axis: k }, mid, q, [1, shaftLen, 1]));
      const tip = [c[0] + dir.x * shaftLen, c[1] + dir.y * shaftLen, c[2] + dir.z * shaftLen];
      g.add(gizmoMesh(G.cone, G.axisMat[k], { gizmo: 'move', axis: k }, tip, q, [1, 1, 1]));
      const sh = [c[0] + dir.x * (shaftLen + 0.10), c[1] + dir.y * (shaftLen + 0.10), c[2] + dir.z * (shaftLen + 0.10)];
      g.add(gizmoMesh(G.box, G.axisMat[k], { gizmo: 'scale', axis: k }, sh, null, [1, 1, 1]));
    });
    // 中心：自由拖动（移动所选区域），拖动中心也可直接拖动几何
    const sm = new T.MeshBasicMaterial({ color: 0xffe08a, transparent: true, opacity: 0.95, depthTest: false, depthWrite: false, toneMapped: false });
    const core = new T.Mesh(G.box, sm);
    core.position.set(c[0], c[1], c[2]);
    core.scale.set(0.11, 0.11, 0.11);
    core.renderOrder = 1007;
    core.frustumCulled = false;
    core.userData.gizmoPick = true;
    core.userData.gizmo = 'move';
    core.userData.axis = 'free';
    g.add(core);
    if (!this._gizmoCoreMat) this._gizmoCoreMat = sm;
    g.visible = true;
  };

  function project(v, av) {
    const rect = av.canvas.getBoundingClientRect();
    const p = v.clone().project(av.camera);
    return { x: (p.x * 0.5 + 0.5) * rect.width + rect.left, y: (-p.y * 0.5 + 0.5) * rect.height + rect.top, z: p.z };
  }
  function worldOf(c, av) {
    av.modelRoot.updateMatrixWorld(true);
    return av.modelRoot.localToWorld(new T.Vector3(c[0], c[1], c[2]));
  }
  function screenDistToSeg(px, py, a, b) {
    const vx = b.x - a.x, vy = b.y - a.y;
    const L2 = vx * vx + vy * vy;
    let t = L2 > 1e-6 ? ((px - a.x) * vx + (py - a.y) * vy) / L2 : 0;
    t = clamp(t, 0, 1);
    return Math.hypot(px - (a.x + vx * t), py - (a.y + vy * t));
  }

  AV.pickGizmo = function (cx, cy) {
    const r = this.region;
    if (!r || this._selHidden || !this.gizmoOn || !this.camera) return null;
    const L = this._gizmoL || this._gizmoSize(r);
    const C = worldOf(r.center, this);
    const sC = project(C, this);
    const rect = this.canvas.getBoundingClientRect();
    const rotM = this.modelRoot.quaternion;
    const W = (ax) => new T.Vector3(ax[0], ax[1], ax[2]).applyQuaternion(rotM);
    const tips = {};
    const lens = {};
    ['tx', 'ty', 'tz'].forEach((k) => {
      const w = W(AXIS_VECS[k]);
      tips[k] = project(sC0(C, w, L * 1.02, this), this);
      lens[k] = Math.hypot(tips[k].x - sC.x, tips[k].y - sC.y);
    });
    const maxLen = Math.max(lens.tx, lens.ty, lens.tz, 24);
    // 1) 中心黄心：自由拖动（优先，保证按得到）
    if (Math.hypot(cx - sC.x, cy - sC.y) < clamp(maxLen * 0.30, 13, 26)) return { type: 'move', axis: 'free', d: 0 };
    // 2) 轴末端方块（该轴缩放）
    let best = null;
    for (const k of ['tx', 'ty', 'tz']) {
      const w = W(AXIS_VECS[k]);
      const s = project(sC0(C, w, L * 1.10, this), this);
      const d = Math.hypot(cx - s.x, cy - s.y);
      const th = clamp(lens[k] * 0.26, 12, 26);
      if (d < th && (!best || d < best.d)) best = { type: 'scale', axis: k, d: d };
    }
    if (best) return best;
    // 3) 坐标轴（移动）——排除中心附近，避免和中心拖动打架
    for (const k of ['tx', 'ty', 'tz']) {
      const tip = tips[k];
      if (Math.hypot(cx - sC.x, cy - sC.y) < clamp(maxLen * 0.32, 14, 28)) continue;
      const d = screenDistToSeg(cx, cy, sC, tip);
      const th = clamp(lens[k] * 0.22, 10, 20);
      if (d < th && (!best || d < best.d)) best = { type: 'move', axis: k, d: d, screenDir: { x: tip.x - sC.x, y: tip.y - sC.y } };
    }
    if (best) return best;
    // 4) 旋转环（十字圈）
    for (const k of ['rx', 'ry', 'rz']) {
      const ax = W(ROT_AXIS[k]);
      const u = Math.abs(ax.y) < 0.9 ? new T.Vector3(0, 1, 0) : new T.Vector3(1, 0, 0);
      const b1 = new T.Vector3().crossVectors(ax, u).normalize();
      const b2 = new T.Vector3().crossVectors(ax, b1).normalize();
      const rr = (k === 'rz' ? L * 0.86 : L);
      let prev = null, minD = 1e9;
      for (let i = 0; i <= 48; i++) {
        const t = i / 48 * Math.PI * 2;
        const pt = C.clone().addScaledVector(b1, Math.cos(t) * rr).addScaledVector(b2, Math.sin(t) * rr);
        const sp = project(pt, this);
        if (prev) minD = Math.min(minD, screenDistToSeg(cx, cy, prev, sp));
        prev = sp;
      }
      const th = clamp(maxLen * 0.16, 9, 16);
      if (minD < th && (!best || minD < best.d)) best = { type: 'rot', axis: k, d: minD };
    }
    return best;
  };
  function sC0(C, w, len, av) { return C.clone().addScaledVector(w, len); }

  /* ---------- 指针抓取：gizmo / 涂抹 / 选中与空白取消 ---------- */
  AV._bindProPointer = function () {
    if (this._proBound || !this.canvas) return;
    this._proBound = true;
    const el = this.canvas;
    let drag = null;   // {type,axis,startX,startY,init,initCustom}
    let blank = null;  // {x,y}
    let painting = false;
    const active = () => !!(drag || blank);
    const stop = (e) => { e.stopImmediatePropagation(); e.preventDefault(); };

    el.addEventListener('pointerdown', (e) => {
      if (e.button != null && e.button > 0 && e.pointerType === 'mouse') return;
      if (this._proCaptured) return;
      const st = stateOf();
      const x = e.clientX, y = e.clientY;
      // 1) 涂抹模式
      if (this.paintMode) {
        const ok = this.paintSelectAt(x, y, e.shiftKey || e.altKey || e.ctrlKey);
        if (ok) {
          painting = true;
          this._proCaptured = true;
          st && (st.look.region = this.getRegion());
          if (st) st.look.regionDabs = JSON.parse(JSON.stringify(this.regionDabs || []));
          stop(e);
          el.setPointerCapture && el.setPointerCapture(e.pointerId);
        }
        return;
      }
      // 2) Gizmo
      const gp = this.pickGizmo(x, y);
      if (gp) {
        const c = this.ensureCustom();
        if (!c) return;
        drag = { type: gp.type, axis: gp.axis, startX: x, startY: y, custom: c,
          screenDir: gp.screenDir || null, init: null, pid: e.pointerId };
        this._proCaptured = true;
        stop(e);
        el.setPointerCapture && el.setPointerCapture(e.pointerId);
        return;
      }
      // 3) 点中选区线框：选中 + 开始自由拖动几何
      if (this.region && !this._selHidden && this.gizmoOn && this._hitSelShape && this._hitSelShape(x, y)) {
        const c = this.ensureCustom();
        if (c) {
          drag = { type: 'move', axis: 'free', startX: x, startY: y, custom: c, pid: e.pointerId };
          this._proCaptured = true;
          stop(e);
          el.setPointerCapture && el.setPointerCapture(e.pointerId);
          return;
        }
      }
      // 4) 点击空白取消选中（拖动仍旋转镜头；松手位移很小才算点击）
      if (this.region && !this._selHidden && this.gizmoOn) {
        blank = { x: x, y: y, pid: e.pointerId, moved: 0 };
      }
    }, true);

    const move = (e) => {
      const x = e.clientX, y = e.clientY;
      if (painting) {
        if (!this._lastPaint || performance.now() - this._lastPaint > 55) {
          this._lastPaint = performance.now();
          this.paintSelectAt(x, y, e.shiftKey || e.altKey || e.ctrlKey);
        }
        e.stopImmediatePropagation(); e.preventDefault();
        return;
      }
      if (drag) {
        const dx = x - drag.startX, dy = y - drag.startY;
        const c = drag.custom;
        if (drag.type === 'mosquit' || false) return;
        if (drag.axis === 'free') {
          const dist = this.camera.position.distanceTo(worldOf(this.region.center, this));
          const fov = (this.camera.fov || 35) * Math.PI / 180;
          const rect = el.getBoundingClientRect();
          const wpp = 2 * dist * Math.tan(fov / 2) / Math.max(1, rect.height);
          const q = this.modelRoot.quaternion.clone().invert();
          const wdx = dx * wpp, wdy = -dy * wpp;
          const v = new T.Vector3(wdx, wdy, 0).applyQuaternion(q);
          c.tx = clamp((c.tx || 0) + v.x * 1000, -600, 600);
          c.ty = clamp((c.ty || 0) + v.y * 1000, -600, 600);
          c.tz = clamp((c.tz || 0) + v.z * 1000, -600, 600);
        } else if (drag.type === 'move') {
          // 沿屏幕上的坐标轴方向拖动
          let sdx = drag.screenDir ? drag.screenDir.x : dx, sdy = drag.screenDir ? drag.screenDir.y : -dy;
          const sl = Math.hypot(sdx, sdy) || 1;
          sdx /= sl; sdy /= sl;
          const proj = dx * sdx + dy * sdy;
          const dist = this.camera.position.distanceTo(worldOf(this.region.center, this));
          const fov = (this.camera.fov || 35) * Math.PI / 180;
          const rect = el.getBoundingClientRect();
          const wpp = 2 * dist * Math.tan(fov / 2) / Math.max(1, rect.height);
          const mm = proj * wpp * 1000;
          const key = drag.axis === 'tx' ? 'tx' : (drag.axis === 'ty' ? 'ty' : 'tz');
          c[key] = clamp((c[key] || 0) + mm, -600, 600);
        } else if (drag.type === 'scale') {
          let sdx = drag.screenDir ? drag.screenDir.x : 1, sdy = drag.screenDir ? drag.screenDir.y : 0;
          const sl = Math.hypot(sdx, sdy) || 1;
          sdx /= sl; sdy /= sl;
          const proj = dx * sdx + dy * sdy;
          const pct = proj * 0.45;
          const key = drag.axis === 'tx' ? 'sx' : (drag.axis === 'ty' ? 'sy' : 'sz');
          c[key] = clamp(1 + (pct / 100), 0.3, 2.6);
        } else if (drag.type === 'rot') {
          const k = drag.axis;
          let delta = 0;
          if (k === 'rx') delta = dy * 0.5;
          else if (k === 'ry') delta = dx * 0.5;
          else delta = (dx - dy) * 0.4;
          if (!drag.init) drag.init = { rx: c.rx || 0, ry: c.ry || 0, rz: c.rz || 0 };
          c[k] = clamp(drag.init[k] + delta, -180, 180);
        }
        this.applyPartSculpt();
        this._proSyncUI();
        e.stopImmediatePropagation(); e.preventDefault();
        return;
      }
      if (blank && e.pointerId === blank.pid) {
        blank.moved = Math.max(blank.moved, Math.hypot(x - blank.x, y - blank.y));
      }
    };
    window.addEventListener('pointermove', move, true);

    const up = (e) => {
      if (painting) {
        painting = false;
        this._proCaptured = false;
        const st = stateOf();
        if (st && st.look) {
          st.look.region = this.getRegion();
          st.look.regionDabs = JSON.parse(JSON.stringify(this.regionDabs || []));
        }
        try { this.rebuildPaintSelection(true); } catch (err) {}
        this._proSyncUI(true);
        saveSoon();
        e.stopImmediatePropagation(); e.preventDefault();
        return;
      }
      if (drag && e.pointerId === drag.pid) {
        const d = drag;
        drag = null;
        this._proCaptured = false;
        const st = stateOf();
        if (st && st.look) {
          st.look.region = this.getRegion();
          st.look.parts = st.look.parts || {};
          st.look.parts.custom = d.custom || st.look.parts.custom;
        }
        this._proSyncUI(true);
        saveSoon();
        e.stopImmediatePropagation(); e.preventDefault();
        return;
      }
      if (blank && e.pointerId === blank.pid) {
        const b = blank; blank = null;
        if (b.moved < 6 && this.region) {
          // 取消选中：隐藏线框与外圈（数据保留，可在面板点「显示选区」或点击「选中」
          this._selHidden = true;
          this._updateSelMarkers();
          try { this._notifySelection(); } catch (err) {}
          saveSoon();
        }
      }
    };
    window.addEventListener('pointerup', up, true);
    window.addEventListener('pointercancel', up, true);
    // 触摸/滚轮：选中时可用双指? 保持原有相机；wheel 缩放由原逻辑处理
  };

  // 拖动时同步面板滑块显示（不重建 DOM，避免丢失拖动状态）
  AV._proSyncUI = function (rerender) {
    try {
      const st = stateOf();
      if (!st) return;
      const cur = (global.__ling && global.__ling.panelPart) || null;
      const reg = this.getRegion();
      const c = (st.look.parts && st.look.parts.custom) || {};
      // 选区状态文字
      const selSt = document.getElementById('selStatus');
      if (selSt && reg) {
        const tn = reg.type === 'lasso' ? (this._paintActive ? '涂抹' : '套索') : ({ circle: '圆形', rect: '方形', ellipse: '椭圆' }[reg.type] || '选区');
        selSt.innerHTML = '当前选区：<b>' + tn + '</b> · ' + (this._selHidden ? '未选中（点击线框/显示选区重新选中）' : '已选中（可拖动外圈/坐标轴）');
      }
      // 更新可见的滑杆数值（custom 变换）
      const panel = document.getElementById('panelBody') || document.querySelector('.panel-body');
      if (panel) {
        panel.querySelectorAll('input[data-sculpt="custom"][data-key]').forEach((inp) => {
          const k = inp.getAttribute('data-key');
          const v = c[k];
          if (v == null) return;
          if (document.activeElement !== inp) inp.value = v;
          const row = inp.parentElement;
          const val = row && row.querySelector('.sl-val');
          if (val) {
            const unit = (row.querySelector('.sl-label') && /°/.test(row.querySelector('.sl-label').textContent)) ? '°' : (k === 'tx' || k === 'ty' || k === 'tz' ? 'mm' : (k[0] === 's' ? '×' : ''));
            val.textContent = (k[0] === 's' ? Number(v).toFixed(2) : Number(v).toFixed(k === 'tx' || k === 'ty' || k === 'tz' ? 0 : 0)) + (unit === '×' ? '' : unit);
          }
        });
        panel.querySelectorAll('input[data-region]').forEach((inp) => {
          if (!reg) return;
          const k = inp.getAttribute('data-region');
          let v;
          if (k === 'cx') v = Math.round(reg.center[0] * 1000);
          else if (k === 'cy') v = Math.round(reg.center[1] * 1000);
          else if (k === 'cz') v = Math.round(reg.center[2] * 1000);
          else if (k === 'rw') v = Math.round(reg.size[0] * 1000);
          else if (k === 'rh') v = Math.round(reg.size[1] * 1000);
          else if (k === 'rd') v = Math.round(reg.size[2] * 1000);
          else if (k === 'rx') v = Math.round(reg.rot[0]);
          else if (k === 'ry') v = Math.round(reg.rot[1]);
          else if (k === 'rz') v = Math.round(reg.rot[2]);
          if (v == null) return;
          if (document.activeElement !== inp) inp.value = v;
          const row = inp.parentElement;
          const val = row && row.querySelector('.sl-val');
          if (val) {
            const lab = row.querySelector('.sl-label');
            const isDeg = lab && /°/.test(lab.textContent);
            val.textContent = Math.round(v) + (isDeg ? '°' : 'mm');
          }
        });
      }
    } catch (e) {}
  };

  /* ---------- 启动挂载（等 AV.init 完成） ---------- */
  let hooked = false;
  function hookInit() {
    if (hooked) return;
    const av = global.__ling && global.__ling.AV;
    if (!av || !av.ready || !av.canvas) return;
    hooked = true;
    av._bindProPointer();
    V3.av = av;
    V3.toast = toast;
    // 将高级开关曝光给 UI
    global.__v3GizmoOn = () => av.gizmoOn;
    global.__v3ToggleGizmo = () => {
      av.gizmoOn = !av.gizmoOn;
      if (av.region && av._selHidden) { /* 关闭时保持隐藏状态，不自动弹出 */ }
      const on = av.gizmoOn;
      toast(on ? '已开启选区外圈与坐标轴：点选区可拖动/旋转/缩放' : '已关闭外圈与坐标轴（恢复原版简单线框）');
      return on;
    };
    global.__v3TogglePaint = () => {
      const on = !av.paintMode;
      av.setPaintMode(on);
      toast(on ? '涂抹选区已开启：按住角色表面涂抹，松开后可拖动外圈/坐标轴变形' : '涂抹选区已关闭');
      return on;
    };
    global.__v3Deselect = () => {
      if (!av.region) { toast('还没有选区'); return false; }
      av._selHidden = true;
      av._updateSelMarkers();
      try { av._notifySelection(); } catch (e) {}
      saveSoon();
      toast('已取消选中（数据保留，点「显示选区」可重新选中）');
      return true;
    };
  }
  const iv = setInterval(() => { hookInit(); if (hooked) clearInterval(iv); }, 300);
  window.addEventListener('load', () => setTimeout(hookInit, 600));
})(window);

