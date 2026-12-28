/* js/patch135.js */
/* 1.35 选区系统（套索 / 圆 / 方 / 椭圆）、单指旋转恢复、头发底衬、镜头近距、发丝加密 */
(function (global) {
  'use strict';
  const AV = global.Avatar && global.Avatar.prototype;
  if (!AV) return;
  const T = global.THREE;
  if (!T) return;
  const V = new T.Vector3(), Q = new T.Quaternion();

  function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

  /* ---------------- 镜头：允许贴脸近看纹理 ---------------- */
  AV.zoomBy = function (f) {
    this.radius = clamp(this.radius * f, 0.035, 9);
    try { localStorage.setItem('ling_radius', String(this.radius)); } catch (e) {}
  };
  AV.focusOn = function (v3, dist) {
    this.target.copy(v3);
    if (dist) this.radius = clamp(dist, 0.035, 9);
  };

  /* ---------------- 指针：恢复单指旋转；套索绘制 / 选区线框拖动不转镜头 ---------------- */
  AV.bindPointer = function () {
    if (this.pointerBound) return;
    this.pointerBound = true;
    const el = this.canvas;
    const pts = new Map();
    let mid = null, pinch = 0;
    const brushOn = () => !!((global.Studio && global.Studio.brush && global.Studio.brush.on) ||
      (global.Toolbox && (global.Toolbox.active || global.Toolbox.rigPick)));
    const hideHint = () => {
      const hint = document.getElementById('stageHint');
      if (hint) hint.classList.add('hide');
    };
    el.addEventListener('pointerdown', (e) => {
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size === 1) {
        if (this.selectMode) {
          this._beginLasso(e.clientX, e.clientY, e.pointerId);
          this.dragging = false;
        } else if (brushOn()) {
          this.dragging = false;
        } else if (this.region && !this._selHidden && this._hitSelShape(e.clientX, e.clientY)) {
          this._beginSelDrag(e.clientX, e.clientY, e.pointerId);
          this.dragging = false;
        } else {
          this.dragging = true;
          this.lastX = e.clientX;
          this.lastY = e.clientY;
          this.lastInteract = performance.now();
        }
      } else {
        this.dragging = false;
        if (this._lassoActive) this._cancelLasso();
        if (this._selDrag) this._selDrag = null;
      }
      el.setPointerCapture && el.setPointerCapture(e.pointerId);
    });
    el.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      const prevPt = pts.get(e.pointerId);
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (this._lassoActive && e.pointerId === this._lassoPid && pts.size === 1) {
        this._addLasso(e.clientX, e.clientY);
        return;
      }
      if (this._selDrag && e.pointerId === this._selDrag.pid && pts.size === 1) {
        this._moveSelDrag(e.clientX, e.clientY);
        return;
      }
      if (pts.size >= 2) {
        const arr = Array.from(pts.values());
        const d = Math.hypot(arr[0].x - arr[1].x, arr[0].y - arr[1].y);
        const cx = (arr[0].x + arr[1].x) / 2;
        const cy = (arr[0].y + arr[1].y) / 2;
        if (pinch) {
          this.zoomBy(pinch / Math.max(1, d));
          const cdx = (cx - mid.x) * 0.85, cdy = (cy - mid.y) * 0.85;
          if (this.camMode === 'all') this.panBy(cdx, cdy);
          else if (this.camMode === 'ud') this.panBy(0, cdy);
          else if (this.camMode === 'lr') this.panBy(cdx, 0);
        }
        pinch = d; mid = { x: cx, y: cy };
        this.lastInteract = performance.now();
        hideHint();
        return;
      }
      if (brushOn() && pts.size === 1) return;
      if (!this.dragging || !e.isPrimary) return;
      const dx = e.clientX - this.lastX;
      const dy = e.clientY - this.lastY;
      this.lastX = e.clientX;
      this.lastY = e.clientY;
      if (this.camMode === 'ud') {
        this.panBy(0, dy * 1.1);
      } else if (this.camMode === 'lr') {
        this.panBy(dx * 1.1, 0);
      } else if (this.camMode === 'zoom') {
        this.zoomBy(1 + dy * 0.007);
      } else {
        this.theta -= dx * 0.006;
        this.phi = clamp(this.phi - dy * 0.005, -Math.PI * 2, Math.PI * 2);
      }
      this.lastInteract = performance.now();
      hideHint();
    });
    const end = (e) => {
      pts.delete(e.pointerId);
      if (this._lassoActive && e.pointerId === this._lassoPid) this._endLasso();
      if (this._selDrag && e.pointerId === this._selDrag.pid) this._endSelDrag();
      if (pts.size < 2) { pinch = 0; mid = null; }
      if (!pts.size) { this.dragging = false; }
    };
    el.addEventListener('pointerup', end);
    el.addEventListener('pointercancel', (e) => {
      if (this._lassoActive) this._cancelLasso();
      if (this._selDrag) this._selDrag = null;
      end(e);
    });
    el.addEventListener('pointerleave', end);
    el.addEventListener('wheel', (e) => {
      e.preventDefault();
      this.zoomBy(1 + e.deltaY * 0.0022);
    }, { passive: false });
    el.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
  };

  /* ---------------- 选区数据 ---------------- */
  AV.sanitizeRegion = function (r) {
    if (!r || typeof r !== 'object') return null;
    const types = ['lasso', 'circle', 'rect', 'ellipse'];
    const type = types.indexOf(r.type) >= 0 ? r.type : 'ellipse';
    const cl = (v, a, b, d) => { const n = Number(v); return isFinite(n) ? Math.max(a, Math.min(b, n)) : d; };
    const c = Array.isArray(r.center) ? r.center : [0, 1.2, 0.03];
    const center = [cl(c[0], -2.6, 2.6, 0), cl(c[1], -0.5, 3.2, 1.2), cl(c[2], -2.6, 2.6, 0.03)];
    const sz = Array.isArray(r.size) ? r.size : (Array.isArray(r.radii) ? r.radii : [0.07, 0.10, 0.06]);
    let size = [cl(sz[0], 0.008, 2.5, 0.07), cl(sz[1], 0.008, 2.5, 0.10), cl(sz[2], 0.008, 2.5, 0.06)];
    if (type === 'circle') {
      const rr = cl(r.radius != null ? r.radius : size[0], 0.008, 2.5, 0.055);
      size = [rr, rr, rr];
    }
    const rt = Array.isArray(r.rot) ? r.rot : [0, 0, 0];
    const rot = [cl(rt[0], -180, 180, 0), cl(rt[1], -180, 180, 0), cl(rt[2], -180, 180, 0)];
    const out = { type: type, center: center, size: size, rot: rot };
    if (type === 'lasso' && Array.isArray(r.poly) && r.poly.length >= 3) {
      out.poly = r.poly.slice(0, 320).map((pt) => [
        cl(Array.isArray(pt) ? pt[0] : 0, -0.2, 1.2, 0),
        cl(Array.isArray(pt) ? pt[1] : 0, -0.2, 1.2, 0)
      ]);
    }
    if (r.hidden != null) out.hidden = !!r.hidden;
    return out;
  };

  AV.setRegion = function (reg, opt) {
    const r = this.sanitizeRegion(reg);
    this.region = r;
    this.regionDabs = [];
    this._selHidden = r ? !!r.hidden : false;
    if (r) delete r.hidden;
    if (!opt || opt.keepMask !== true) this._lassoMask = new Map();
    this.invalidateCustom();
    this._updateSelMarkers();
    this.applyPartSculpt();
    this._notifySelection();
    return r;
  };

  AV.getRegion = function () {
    if (!this.region) return null;
    const r = JSON.parse(JSON.stringify(this.region));
    r.hidden = !!this._selHidden;
    return r;
  };

  AV.setRegionHidden = function (h) {
    this._selHidden = !!h;
    this._updateSelMarkers();
    this._notifySelection();
  };

  AV.saveRegion = function () {
    if (!this.region) return false;
    this._selHidden = true;
    this._updateSelMarkers();
    this._notifySelection();
    if (this.onLog) this.onLog('选区已保存，线框已隐藏（局部参数继续生效）');
    return true;
  };

  AV.showRegion = function () {
    if (!this.region) return false;
    this._selHidden = false;
    this._updateSelMarkers();
    this._notifySelection();
    return true;
  };

  AV._notifySelection = function () {
    if (this.onSelectionChange) this.onSelectionChange(this.getRegion());
  };

  AV.invalidateCustom = function () { this._customW = new Map(); };

  AV.setRegionDabs = function (dabs) {
    if (!Array.isArray(dabs) || !dabs.length) {
      this.region = null; this.invalidateCustom(); this._updateSelMarkers(); return;
    }
    let cx = 0, cy = 0, cz = 0;
    dabs.forEach((d) => { cx += Number(d.x) || 0; cy += Number(d.y) || 0; cz += Number(d.z) || 0; });
    const n = dabs.length; cx /= n; cy /= n; cz /= n;
    this.region = this.sanitizeRegion({ type: 'ellipse', center: [cx, cy, cz], size: [0.085, 0.085, 0.085], rot: [0, 0, 0] });
    this.regionDabs = [];
    this._lassoMask = new Map();
    this.invalidateCustom(); this._updateSelMarkers(); this.applyPartSculpt();
  };

  AV._regionEuler = function (r) {
    const rt = r.rot || [0, 0, 0];
    return new T.Euler(rt[0] * Math.PI / 180, rt[1] * Math.PI / 180, rt[2] * Math.PI / 180, 'XYZ');
  };

  AV._regionWeightAt = function (r, x, y, z) {
    const c = r.center, sz = r.size;
    V.set(x - c[0], y - c[1], z - c[2]);
    if (r.rot && (r.rot[0] || r.rot[1] || r.rot[2])) {
      Q.setFromEuler(this._regionEuler(r)).invert();
      V.applyQuaternion(Q);
    }
    const dx = V.x / sz[0], dy = V.y / sz[1], dz = V.z / sz[2];
    let d;
    if (r.type === 'rect') d = Math.max(Math.abs(dx), Math.abs(dy), Math.abs(dz));
    else d = Math.sqrt(dx * dx + dy * dy + dz * dz);
    if (d >= 1) return 0;
    let t = (1 - d) / 0.32;
    t = t > 1 ? 1 : t;
    return t * t * (3 - 2 * t);
  };

  AV._customWeights = function (mesh) {
    const r = this.region;
    if (!r) return null;
    if (this._customW.has(mesh)) return this._customW.get(mesh);
    const base = this._partBases && this._partBases.get(mesh);
    if (!base) return null;
    const n = base.length / 3;
    const arr = new Float32Array(n);
    const mask = r.type === 'lasso' ? this._lassoMask.get(mesh) : null;
    if (r.type === 'lasso' && !mask) { this._customW.set(mesh, arr); return arr; }
    for (let i = 0; i < n; i++) {
      const i3 = i * 3;
      let w = this._regionWeightAt(r, base[i3], base[i3 + 1], base[i3 + 2]);
      if (w > 0 && mask) w *= mask[i];
      arr[i] = w;
    }
    this._customW.set(mesh, arr);
    return arr;
  };

  AV._rayHitAt = function (cx, cy) {
    if (!this.body || !this.camera || !this.canvas) return null;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return null;
    const ndc = new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const meshes = (this._partMeshes && this._partMeshes.all) || this.body.meshes || [];
    const hits = ray.intersectObjects(meshes, false);
    if (!hits.length) return null;
    this.modelRoot.updateMatrixWorld(true);
    const p = hits[0].point.clone();
    this.modelRoot.worldToLocal(p);
    return p;
  };

  AV.createRegionShape = function (type) {
    if (!this.body) return null;
    const rect = this.canvas ? this.canvas.getBoundingClientRect() : null;
    let c = { x: 0, y: 1.2, z: 0.03 };
    if (rect && rect.width) {
      const hit = this._rayHitAt(rect.left + rect.width / 2, rect.top + rect.height / 2);
      if (hit) c = hit;
    }
    const sizes = {
      circle: { type: 'circle', size: [0.055, 0.055, 0.055], radius: 0.055 },
      ellipse: { type: 'ellipse', size: [0.075, 0.105, 0.065] },
      rect: { type: 'rect', size: [0.070, 0.095, 0.055] }
    };
    const def = sizes[type] || sizes.ellipse;
    const r = this.sanitizeRegion({
      type: def.type, center: [+c.x.toFixed(4), +c.y.toFixed(4), +c.z.toFixed(4)],
      size: def.size.slice(), rot: [0, 0, 0], radius: def.radius
    });
    this.region = r;
    this._selHidden = false;
    this._lassoMask = new Map();
    this.invalidateCustom();
    this._updateSelMarkers();
    this.applyPartSculpt();
    this._notifySelection();
    if (this.onLog) this.onLog('已创建' + ({ circle: '圆形', rect: '方形', ellipse: '椭圆' }[r.type] || '') + '选区，可拖动线框或调滑块');
    return r;
  };

  AV.clearRegionSelection = function () {
    this.region = null;
    this.regionDabs = [];
    this._lassoMask = new Map();
    this._selHidden = false;
    this._cancelLasso();
    this.invalidateCustom();
    this._updateSelMarkers();
    if (this.partTransforms && this.partTransforms.custom) delete this.partTransforms.custom;
    this.applyPartSculpt();
    this._notifySelection();
  };

  AV._updateSelMarkers = function () {
    if (!this.modelRoot) return;
    if (!this._selGroup) {
      this._selGroup = new T.Group();
      this._selGroup.name = 'region-selection';
      this.modelRoot.add(this._selGroup);
      this._selSphereGeo = new T.SphereGeometry(1, 24, 14);
      this._selBoxGeo = new T.BoxGeometry(2, 2, 2);
      this._selMat = new T.MeshBasicMaterial({
        color: 0x6df0b0, transparent: true, opacity: 0.62, depthWrite: false, depthTest: false,
        wireframe: true, side: T.DoubleSide
      });
    }
    const g = this._selGroup;
    while (g.children.length) g.remove(g.children[0]);
    const r = this.region;
    if (!r || this._selHidden) { g.visible = false; return; }
    const mesh = new T.Mesh(r.type === 'rect' ? this._selBoxGeo : this._selSphereGeo, this._selMat);
    mesh.position.set(r.center[0], r.center[1], r.center[2]);
    if (r.type === 'rect') mesh.scale.set(r.size[0], r.size[1], r.size[2]);
    else if (r.type === 'circle') { const rr = Math.max(r.size[0], r.size[1], r.size[2]); mesh.scale.set(rr, rr, rr); }
    else mesh.scale.set(r.size[0], r.size[1], r.size[2]);
    mesh.rotation.set(r.rot[0] * Math.PI / 180, r.rot[1] * Math.PI / 180, r.rot[2] * Math.PI / 180);
    mesh.renderOrder = 999;
    mesh.frustumCulled = false;
    mesh.userData.selPick = true;
    g.add(mesh);
    g.visible = true;
  };

  AV.setSelectMode = function (on) {
    this.selectMode = !!on;
    if (this.canvas) this.canvas.style.cursor = this.selectMode ? 'crosshair' : '';
    if (!this.selectMode) this._cancelLasso();
    if (this.onSelectModeChange) this.onSelectModeChange(this.selectMode);
    return this.selectMode;
  };

  AV._ensureLassoCanvas = function () {
    if (this._lassoCanvas) return this._lassoCanvas;
    const cv = document.createElement('canvas');
    cv.id = 'lassoOverlayCanvas';
    cv.style.cssText = 'position:fixed;pointer-events:none;z-index:6;display:none;';
    document.body.appendChild(cv);
    this._lassoCanvas = cv;
    return cv;
  };

  AV._drawLassoOverlay = function () {
    const cv = this._ensureLassoCanvas();
    const rect = this.canvas.getBoundingClientRect();
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    cv.style.left = rect.left + 'px'; cv.style.top = rect.top + 'px';
    cv.style.width = rect.width + 'px'; cv.style.height = rect.height + 'px';
    cv.width = Math.round(rect.width * dpr); cv.height = Math.round(rect.height * dpr);
    cv.style.display = 'block';
    const ctx = cv.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, rect.width, rect.height);
    const pts = this._lassoPts;
    if (!pts.length) return;
    ctx.lineWidth = 2.5; ctx.strokeStyle = 'rgba(110,240,180,.95)';
    ctx.fillStyle = 'rgba(110,240,180,.16)';
    ctx.beginPath();
    pts.forEach((p, i) => {
      const x = p[0] * rect.width, y = p[1] * rect.height;
      if (i) ctx.lineTo(x, y); else ctx.moveTo(x, y);
    });
    if (pts.length > 2) { ctx.closePath(); ctx.fill(); }
    ctx.stroke();
  };

  AV._hideLassoOverlay = function () {
    if (!this._lassoCanvas) return;
    this._lassoCanvas.style.display = 'none';
    const c = this._lassoCanvas.getContext('2d');
    if (c) c.clearRect(0, 0, this._lassoCanvas.width, this._lassoCanvas.height);
  };

  AV._beginLasso = function (cx, cy, pid) {
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    this._lassoActive = true;
    this._lassoPid = pid == null ? -1 : pid;
    this._lassoPts = [[(cx - rect.left) / rect.width, (cy - rect.top) / rect.height]];
    this._drawLassoOverlay();
  };

  AV._addLasso = function (cx, cy) {
    if (!this._lassoActive) return;
    const rect = this.canvas.getBoundingClientRect();
    const u = (cx - rect.left) / rect.width, v = (cy - rect.top) / rect.height;
    const last = this._lassoPts[this._lassoPts.length - 1];
    if (last && Math.hypot((u - last[0]) * rect.width, (v - last[1]) * rect.height) < 5) return;
    if (this._lassoPts.length > 300) return;
    this._lassoPts.push([u, v]);
    this._drawLassoOverlay();
  };

  AV._cancelLasso = function () {
    this._lassoActive = false;
    this._lassoPts = [];
    this._lassoPid = -1;
    this._hideLassoOverlay();
  };

  AV._endLasso = function () {
    if (!this._lassoActive) return;
    const pts = this._lassoPts.slice();
    this._lassoActive = false;
    this._hideLassoOverlay();
    if (pts.length < 3) { this._lassoPts = []; return; }
    this._lassoSelect(pts);
    this._lassoPts = [];
    if (this.selectMode) {
      this.selectMode = false;
      if (this.canvas) this.canvas.style.cursor = '';
      if (this.onSelectModeChange) this.onSelectModeChange(false);
    }
  };

  AV._polyInfo = function (px, py, poly, w, h) {
    let inside = false;
    let md = Infinity;
    const n = poly.length;
    for (let i = 0, j = n - 1; i < n; j = i++) {
      const xi = poly[i][0] * w, yi = poly[i][1] * h;
      const xj = poly[j][0] * w, yj = poly[j][1] * h;
      if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-6) + xi)) inside = !inside;
      const dx = xj - xi, dy = yj - yi;
      const l2 = dx * dx + dy * dy;
      let t = l2 > 0 ? ((px - xi) * dx + (py - yi) * dy) / l2 : 0;
      t = Math.max(0, Math.min(1, t));
      const ex = px - (xi + dx * t), ey = py - (yi + dy * t);
      const d2 = ex * ex + ey * ey;
      if (d2 < md) md = d2;
    }
    return { inside: inside, dist: Math.sqrt(md) };
  };

  AV._lassoSelect = function (pts) {
    if (!this._partMeshes || !this._partMeshes.all || !this.camera || !this.canvas) return;
    const rect = this.canvas.getBoundingClientRect();
    const W = rect.width, H = rect.height;
    if (!W || !H) return;
    this.modelRoot.updateMatrixWorld(true);
    this.camera.updateMatrixWorld(true);
    const masks = new Map();
    let sw = 0, sx = 0, sy = 0, sz = 0;
    let minx = Infinity, maxx = -Infinity, miny = Infinity, maxy = -Infinity, minz = Infinity, maxz = -Infinity;
    const v = new T.Vector3();
    const feather = Math.max(6, Math.min(16, Math.min(W, H) * 0.018));
    let picked = 0;
    this._partMeshes.all.forEach((mesh) => {
      const base = this._partBases.get(mesh);
      if (!base) return;
      const n = base.length / 3;
      const arr = new Float32Array(n);
      let any = false;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        v.set(base[i3], base[i3 + 1], base[i3 + 2]).applyMatrix4(mesh.matrixWorld).project(this.camera);
        if (v.z < -1 || v.z > 1) continue;
        const px = (v.x + 1) * 0.5 * W, py = (1 - v.y) * 0.5 * H;
        if (px < -feather || px > W + feather || py < -feather || py > H + feather) continue;
        const info = this._polyInfo(px, py, pts, W, H);
        if (!info.inside) continue;
        let w = Math.min(1, info.dist / feather);
        w = w * w * (3 - 2 * w);
        if (w <= 0) continue;
        arr[i] = w; any = true; picked++;
        if (w > 0.08) {
          sw += w;
          sx += base[i3] * w; sy += base[i3 + 1] * w; sz += base[i3 + 2] * w;
          if (base[i3] < minx) minx = base[i3]; if (base[i3] > maxx) maxx = base[i3];
          if (base[i3 + 1] < miny) miny = base[i3 + 1]; if (base[i3 + 1] > maxy) maxy = base[i3 + 1];
          if (base[i3 + 2] < minz) minz = base[i3 + 2]; if (base[i3 + 2] > maxz) maxz = base[i3 + 2];
        }
      }
      if (any) masks.set(mesh, arr);
    });
    if (!masks.size || !sw) {
      if (this.onLog) this.onLog('套索没有圈到角色顶点，请圈住模型后再松手', 'error');
      return;
    }
    const c = [sx / sw, sy / sw, sz / sw];
    const size = [
      Math.max(0.012, Math.min(1.6, (maxx - minx) * 0.62 + 0.012)),
      Math.max(0.012, Math.min(1.6, (maxy - miny) * 0.62 + 0.012)),
      Math.max(0.012, Math.min(1.6, (maxz - minz) * 0.62 + 0.012))
    ];
    this._lassoMask = masks;
    this.region = this.sanitizeRegion({
      type: 'lasso', center: [+c[0].toFixed(4), +c[1].toFixed(4), +c[2].toFixed(4)],
      size: size.map((x) => +x.toFixed(4)), rot: [0, 0, 0],
      poly: pts.map((p) => [+p[0].toFixed(4), +p[1].toFixed(4)])
    });
    this._selHidden = false;
    this.invalidateCustom();
    this._updateSelMarkers();
    this.applyPartSculpt();
    this._notifySelection();
    if (this.onLog) this.onLog('套索已圈选 ' + picked + ' 个顶点，可拖动线框 / 调宽高厚 / 旋转后做局部调整');
  };

  AV._hitSelShape = function (cx, cy) {
    if (!this.region || this._selHidden || !this._selGroup || !this._selGroup.visible) return false;
    const rect = this.canvas.getBoundingClientRect();
    if (!rect.width || !rect.height) return false;
    const ndc = new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
    const ray = new T.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    this._selGroup.updateMatrixWorld(true);
    if (ray.intersectObjects(this._selGroup.children, false).length) return true;
    this.modelRoot.updateMatrixWorld(true);
    const p = new T.Vector3(this.region.center[0], this.region.center[1], this.region.center[2]);
    this.modelRoot.localToWorld(p); p.project(this.camera);
    const px = (p.x + 1) * 0.5 * rect.width + rect.left, py = (1 - p.y) * 0.5 * rect.height + rect.top;
    return Math.hypot(cx - px, cy - py) < 26;
  };

  AV._beginSelDrag = function (cx, cy, pid) {
    if (!this.region) return;
    const q = new T.Quaternion();
    this.modelRoot.getWorldQuaternion(q); q.invert();
    const sc = this.modelRoot.getWorldScale(new T.Vector3());
    const right = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 0).applyQuaternion(q);
    const up = new T.Vector3().setFromMatrixColumn(this.camera.matrixWorld, 1).applyQuaternion(q);
    if (sc.x) { right.divideScalar(sc.x); }
    if (sc.y) { up.divideScalar(sc.y); }
    this._selDrag = { pid: pid == null ? -1 : pid, x: cx, y: cy, center: this.region.center.slice(), right: right, up: up };
  };

  AV._moveSelDrag = function (cx, cy) {
    const d = this._selDrag;
    if (!d || !this.region) return;
    const rect = this.canvas.getBoundingClientRect();
    const fov = (this.camera.fov || 38) * Math.PI / 180;
    const k = (2 * Math.tan(fov * 0.5) * Math.max(0.2, this.radius)) / Math.max(1, rect.height);
    const dx = (cx - d.x) * k, dy = -(cy - d.y) * k;
    const c = d.center;
    this.region.center = [
      Math.max(-2.6, Math.min(2.6, +(c[0] + d.right.x * dx + d.up.x * dy).toFixed(4))),
      Math.max(-0.5, Math.min(3.2, +(c[1] + d.right.y * dx + d.up.y * dy).toFixed(4))),
      Math.max(-2.6, Math.min(2.6, +(c[2] + d.right.z * dx + d.up.z * dy).toFixed(4)))
    ];
    this.invalidateCustom();
    this._updateSelMarkers();
    this.applyPartSculpt();
  };

  AV._endSelDrag = function () {
    if (!this._selDrag) return;
    this._selDrag = null;
    this._notifySelection();
  };

  /* ---------------- 头发底衬 + 加密发丝 ---------------- */
  AV._buildHairCap = function () {
    try {
      if (!this.body || !this.body.meshes) return;
      if (this._hairCaps) this._hairCaps.forEach((m) => { if (m.parent) m.parent.remove(m); });
      this._hairCaps = [];
      const color = new T.Color(this.colors && this.colors.hair || '#202129');
      if (color.r + color.g + color.b < 0.02) color.set('#202129');
      color.multiplyScalar(0.72);
      const covered = (x, y, z) => {
        if (y > 1.748 && y < 1.83) return true;
        if (z < 0.018 && y > 1.61 && y < 1.82) return true;
        if (Math.abs(x) > 0.058 && y > 1.655 && y < 1.81 && z < 0.055) return true;
        return false;
      };
      this.body.meshes.forEach((mesh) => {
        if (!mesh || !mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        if (!mats.some((mm) => mm && /皮肤/.test(mm.name || ''))) return;
        const g = mesh.geometry;
        const pos = g.attributes.position;
        if (!g.boundingBox) g.computeBoundingBox();
        const bb = g.boundingBox;
        if (!bb || bb.max.y < 1.60) return;
        if (!g.attributes.normal) g.computeVertexNormals();
        const nor = g.attributes.normal;
        const index = g.index ? g.index.array : null;
        const triCount = index ? index.count / 3 : pos.count / 3;
        const map = new Map();
        const newPos = [], newNor = [], newSI = [], newSW = [], newIdx = [];
        let vCount = 0;
        const getV = (i) => {
          if (map.has(i)) return map.get(i);
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          const nx = nor ? nor.getX(i) : 0, ny = nor ? nor.getY(i) : 1, nz = nor ? nor.getZ(i) : 0;
          newPos.push(x + nx * 0.0032, y + ny * 0.0032, z + nz * 0.0032);
          newNor.push(nx, ny, nz);
          if (g.attributes.skinIndex) {
            newSI.push(g.attributes.skinIndex.getX(i), g.attributes.skinIndex.getY(i), g.attributes.skinIndex.getZ(i), g.attributes.skinIndex.getW(i));
            newSW.push(g.attributes.skinWeight.getX(i), g.attributes.skinWeight.getY(i), g.attributes.skinWeight.getZ(i), g.attributes.skinWeight.getW(i));
          }
          map.set(i, vCount);
          return vCount++;
        };
        for (let t = 0; t < triCount; t++) {
          const ia = index ? index[t * 3] : t * 3;
          const ib = index ? index[t * 3 + 1] : t * 3 + 1;
          const ic = index ? index[t * 3 + 2] : t * 3 + 2;
          const cx = (pos.getX(ia) + pos.getX(ib) + pos.getX(ic)) / 3;
          const cy = (pos.getY(ia) + pos.getY(ib) + pos.getY(ic)) / 3;
          const cz = (pos.getZ(ia) + pos.getZ(ib) + pos.getZ(ic)) / 3;
          if (!covered(cx, cy, cz)) continue;
          newIdx.push(getV(ia), getV(ib), getV(ic));
        }
        if (newIdx.length < 3) return;
        const ng = new T.BufferGeometry();
        ng.setAttribute('position', new T.Float32BufferAttribute(newPos, 3));
        ng.setAttribute('normal', new T.Float32BufferAttribute(newNor, 3));
        if (newSI.length) {
          ng.setAttribute('skinIndex', new T.Uint16BufferAttribute(newSI, 4));
          ng.setAttribute('skinWeight', new T.Float32BufferAttribute(newSW, 4));
        }
        ng.setIndex(newIdx);
        const mat = new T.MeshStandardMaterial({
          color: color, roughness: 0.96, metalness: 0, side: T.DoubleSide,
          polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
        });
        mat.name = '头发底衬';
        let cap;
        if (mesh.isSkinnedMesh && mesh.skeleton) {
          cap = new T.SkinnedMesh(ng, mat);
          cap.bindMode = mesh.bindMode;
          cap.bindMatrix.copy(mesh.bindMatrix);
          cap.bindMatrixInverse.copy(mesh.bindMatrixInverse);
          cap.bind(mesh.skeleton, mesh.bindMatrix);
        } else {
          cap = new T.Mesh(ng, mat);
        }
        cap.name = 'hair_cap_underlay';
        cap.position.copy(mesh.position);
        cap.rotation.copy(mesh.rotation);
        cap.scale.copy(mesh.scale);
        cap.frustumCulled = false;
        cap.renderOrder = 1;
        cap.castShadow = false;
        cap.receiveShadow = false;
        if (mesh.parent) mesh.parent.add(cap);
        this._hairCaps.push(cap);
      });
    } catch (e) { console.warn('hair cap', e); }
  };

  const _origLoadBody = AV.loadBody;
  AV.loadBody = async function () {
    const r = await _origLoadBody.apply(this, arguments);
    this._buildHairCap();
    return r;
  };

  const _origHairColor = AV.applyHairColor;
  AV.applyHairColor = function () {
    _origHairColor.apply(this, arguments);
    try {
      const c = new T.Color(this.colors.hair || '#1b1b22');
      if (c.r + c.g + c.b < 0.02) c.set('#202129');
      c.multiplyScalar(0.72);
      (this._hairCaps || []).forEach((m) => { if (m.material) { m.material.color.copy(c); m.material.needsUpdate = true; } });
    } catch (e) {}
  };

  AV.setHairFx = function (fx) {
    if (!fx) return;
    if (fx.density != null) this.hairFx.density = clamp(Number(fx.density) || 1, 0.4, 2.6);
    if (fx.thickness != null) this.hairFx.thickness = clamp(Number(fx.thickness), 0, 1);
    this.applyHairFx();
  };

  // 发丝更密、更细：更高 U 平铺 + 更柔和的 alphaTest，刘海不再是一块块粗片
  AV.applyHairFx = function () {
    const d = clamp(this.hairFx.density == null ? 1 : Number(this.hairFx.density), 0.4, 2.6);
    const th = clamp(this.hairFx.thickness == null ? 0.55 : Number(this.hairFx.thickness), 0, 1);
    const at = Math.max(0.035, Math.min(0.28, 0.28 - th * 0.25));
    const TILE = 4.8;
    const cu0 = 0.4824, cuw = 0.9795 - 0.4824;
    const cv0 = 0.0650, cvh = 0.9375 - 0.0650;
    const styles = ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6'];
    styles.forEach((k) => {
      const part = this.parts && this.parts[k];
      if (!part) return;
      part.scene.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m || !m.userData || !m.userData.hairFx) return;
          m.alphaTest = at;
          m.transparent = false;
          m.depthWrite = true;
          m.needsUpdate = true;
          if (m.map) {
            if (m.map === this._clumpTex) {
              m.map.wrapS = T.RepeatWrapping;
              m.map.wrapT = T.RepeatWrapping;
              m.map.repeat.set(d * TILE / cuw, 1 / cvh);
              m.map.offset.set(-cu0 * d * TILE / cuw, -cv0 / cvh);
            } else {
              m.map.repeat.set(d, 1);
              m.map.offset.set(0, 0);
            }
            m.map.needsUpdate = true;
          }
        });
      });
    });
    if (this._strandTex) { this._strandTex.repeat.set(d, 1); this._strandTex.offset.set(0, 0); this._strandTex.needsUpdate = true; }
    if (this._clumpTex) {
      this._clumpTex.repeat.set(d * TILE / cuw, 1 / cvh);
      this._clumpTex.offset.set(-cu0 * d * TILE / cuw, -cv0 / cvh);
      this._clumpTex.needsUpdate = true;
    }
  };
/* ---------------- 工作室：关键帧包含骨骼 + 表情 + 选区/部位变换；可保存自建动作/表情 ---------------- */
  const ST = global.Studio;
  if (ST && ST.recordAnimFrame) {
    ST._snapAnimPose = function () {
      const bones = this.activeBonesMap();
      const q = {};
      Object.keys(bones).forEach((n) => { q[n] = bones[n].quaternion.toArray(); });
      const av = this.av || {};
      const morph = {};
      if (av.morphValues) Object.keys(av.morphValues).forEach((k) => { morph[k] = Number(av.morphValues[k]) || 0; });
      const parts = av.partTransforms ? JSON.parse(JSON.stringify(av.partTransforms)) : {};
      return { q: q, morph: morph, parts: parts };
    };
    ST.recordAnimFrame = function () {
      const snap = this._snapAnimPose();
      const hasAny = Object.keys(snap.q).length || Object.keys(snap.morph).length || Object.keys(snap.parts).length;
      if (!hasAny) { if (global.toast) global.toast('当前没有骨骼/表情可记录，先绑定骨骼或摆好表情'); return; }
      const fnEl = this.panel.querySelector('#animFrameNo');
      const nameEl = this.panel.querySelector('#animName');
      const frame = Math.max(0, Math.round(Number(fnEl && fnEl.value) || 0));
      this.animFrameNo = frame + 1;
      if (nameEl && nameEl.value) this.animName = nameEl.value;
      if (!this.animKeys) this.animKeys = [];
      const old = this.animKeys.findIndex((k) => k.frame === frame);
      const item = { frame: frame, snap: snap.q, morph: snap.morph, parts: snap.parts };
      if (old >= 0) this.animKeys[old] = item; else this.animKeys.push(item);
      this.animKeys.sort((a, b) => a.frame - b.frame);
      if (global.toast) global.toast('已记录第 ' + frame + ' 帧（骨骼/表情/选区变形）');
      this.render();
    };
    ST.playAnimFrames = function () {
      const keys = (this.animKeys || []).slice().sort((a, b) => a.frame - b.frame);
      if (!keys.length) { if (global.toast) global.toast('还没有关键帧'); return; }
      const bones = this.activeBonesMap();
      const av = this.av || {};
      const ms = Math.max(40, this.animFrameMs || 180);
      const applySnap = (k, frac, other) => {
        const snap = k.snap || {};
        Object.keys(snap).forEach((n) => {
          const b = bones[n]; if (!b) return;
          if (!other) { b.quaternion.fromArray(snap[n]); return; }
          const qa = new T.Quaternion().fromArray(snap[n]);
          const qb = new T.Quaternion().fromArray((other.snap || {})[n] || snap[n]);
          b.quaternion.copy(qa).slerp(qb, frac);
        });
        const m0 = k.morph || {}, m1 = (other && other.morph) || m0;
        if (av.morphValues) {
          Object.keys(m0).forEach((name) => {
            const va = Number(m0[name]) || 0, vb = Number(m1[name] == null ? va : m1[name]) || 0;
            av.morphValues[name] = va + (vb - va) * (other ? frac : 0);
          });
          if (av.applyMorphs) av.applyMorphs();
        }
        const p0 = k.parts || {}, p1 = (other && other.parts) || p0;
        if (av.partTransforms) {
          const out = {};
          const ids = {};
          Object.keys(p0).forEach((id) => { ids[id] = 1; });
          Object.keys(p1).forEach((id) => { ids[id] = 1; });
          Object.keys(ids).forEach((id) => {
            const a = p0[id] || {}, b = p1[id] || a, o = {};
            const ks = {};
            Object.keys(a).forEach((x) => { ks[x] = 1; }); Object.keys(b).forEach((x) => { ks[x] = 1; });
            Object.keys(ks).forEach((x) => {
              const va = Number(a[x]), vb = Number(b[x]);
              if (isFinite(va) || isFinite(vb)) {
                const na = isFinite(va) ? va : 1, nb = isFinite(vb) ? vb : na;
                o[x] = na + (nb - na) * (other ? frac : 0);
              }
            });
            out[id] = o;
          });
          av.setPartTransforms ? av.setPartTransforms(out) : (av.partTransforms = out);
        }
      };
      if (this._animTimer) { clearInterval(this._animTimer); this._animTimer = null; }
      if (keys.length === 1) { applySnap(keys[0], 0, null); return; }
      const f0 = keys[0].frame, f1 = keys[keys.length - 1].frame;
      const span = Math.max(1, f1 - f0);
      const start = performance.now();
      this._animTimer = setInterval(() => {
        const el = (performance.now() - start) / (span * ms);
        if (el >= 1) {
          applySnap(keys[keys.length - 1], 0, null);
          clearInterval(this._animTimer); this._animTimer = null;
          return;
        }
        const cf = f0 + el * span;
        for (let i = 0; i < keys.length - 1; i++) {
          if (cf >= keys[i].frame && cf <= keys[i + 1].frame) {
            const frac = (cf - keys[i].frame) / Math.max(1e-6, keys[i + 1].frame - keys[i].frame);
            applySnap(keys[i], frac, keys[i + 1]);
            break;
          }
        }
      }, 24);
    };
    ST._clips = function () {
      try { return JSON.parse(localStorage.getItem('ling_custom_clips') || '[]'); } catch (e) { return []; }
    };
    ST.saveCustomClip = function () {
      const keys = (this.animKeys || []).slice().sort((a, b) => a.frame - b.frame);
      if (!keys.length) { if (global.toast) global.toast('先记录关键帧再保存'); return; }
      const nameEl = this.panel.querySelector('#animName');
      const kindEl = this.panel.querySelector('#animKind');
      const name = (nameEl && nameEl.value.trim()) || this.animName || '自制动动作';
      const kind = (kindEl && kindEl.value) || 'action';
      const list = this._clips();
      list.push({ id: 'c' + Date.now(), name: name, kind: kind, frameMs: this.animFrameMs || 180,
        keys: JSON.parse(JSON.stringify(keys)), date: Date.now() });
      try { localStorage.setItem('ling_custom_clips', JSON.stringify(list.slice(-60))); } catch (e) {}
      if (global.toast) global.toast('已保存自建' + (kind === 'expression' ? '表情' : '动作') + '「' + name + '」');
      this.render();
    };
    ST.playCustomClip = function (id) {
      const c = this._clips().find((x) => x.id === id);
      if (!c) return;
      this.animName = c.name; this.animFrameMs = c.frameMs || 180;
      this.animKeys = JSON.parse(JSON.stringify(c.keys || []));
      this.animFrameNo = (this.animKeys[this.animKeys.length - 1] || { frame: 0 }).frame + 1;
      this.playAnimFrames();
      if (global.toast) global.toast('正在播放「' + c.name + '」');
    };
    ST.deleteCustomClip = function (id) {
      const list = this._clips().filter((x) => x.id !== id);
      try { localStorage.setItem('ling_custom_clips', JSON.stringify(list)); } catch (e) {}
      this.render();
    };
    ST.clipListHtml = function () {
      const list = this._clips();
      if (!list.length) return '<div class="kf">还没有保存的自建动作/表情。摆好姿势或表情 → 记录关键帧 → 保存。</div>';
      return list.slice().reverse().map((c) =>
        '<div class="tb-rig-item"><span>' + (c.kind === 'expression' ? '😶 ' : '🎞 ') + c.name + ' · ' + (c.keys || []).length + '帧</span>' +
        '<button class="chip" data-sb="ws-clip-play" data-id="' + c.id + '">播放</button>' +
        '<button class="chip" data-sb="ws-clip-del" data-id="' + c.id + '">删</button></div>').join('');
    };
    const _origOnClick = ST.onClick;
    if (_origOnClick) {
      ST.onClick = function (e) {
        const b = e.target && e.target.closest ? e.target.closest('[data-sb]') : null;
        if (b) {
          const a = b.dataset.sb;
          if (a === 'ws-anim-save') { this.saveCustomClip(); return; }
          if (a === 'ws-clip-play') { this.playCustomClip(b.dataset.id); return; }
          if (a === 'ws-clip-del') { this.deleteCustomClip(b.dataset.id); return; }
        }
        return _origOnClick.apply(this, arguments);
      };
    }
  }
/* 工作室自定义滑块（骨骼/灯光/表情/笔刷等）右侧重置 */
  document.addEventListener('click', (e) => {
    const btn = e.target && e.target.closest ? e.target.closest('.srow.sl-row .sl-rst') : null;
    if (!btn) return;
    const sl = btn.closest('.sl-row');
    const inp = sl && sl.querySelector('input[type=range]');
    if (!inp) return;
    e.preventDefault(); e.stopPropagation();
    const k = inp.dataset.sk || '';
    let def = 0;
    if (k === 'brush:radius') def = 0.06;
    else if (k === 'eye:strength') def = 0.55;
    else if (k === 'light:exposure') def = 1;
    else if (k === 'light:hemi') def = 0.55;
    else if (k === 'light:key') def = 1.4;
    else if (k === 'light:fill') def = 0.5;
    else if (k === 'light:rim') def = 0.6;
    else if (k === 'prop:w') def = 0.2;
    else if (k === 'prop:h') def = 0.2;
    else if (k === 'prop:d') def = 0.06;
    else if (k === 'anim:ms') def = 180;
    else if (k === 'topo:grid') def = 0.005;
    else if (k === 'tex:scale') def = 4;
    else if (k === 'tb:radius') def = 0.06;
    else if (k === 'tb:strength') def = 0.5;
    else if (k === 'tb:hardness') def = 0.4;
    else if (k === 'tb:iterations') def = 1;
    else if (k.indexOf('m:') === 0 || k.indexOf('bone:') === 0) def = 0;
    inp.value = def;
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
  }, true);

  // 启动时恢复左工具栏折叠状态
  setTimeout(() => {
    try {
      const st = JSON.parse(localStorage.getItem('ling_wuzhong_state') || '{}');
      if (st && st.ui && st.ui.railCollapsed) {
        const rail = document.getElementById('rail'), rt = document.getElementById('railToggle');
        if (rail) rail.classList.add('collapsed');
        if (rt) { const tx = rt.querySelector('.rt-txt'); if (tx) tx.textContent = '展开'; }
      }
    } catch (e) {}
  }, 600);
})(window);
