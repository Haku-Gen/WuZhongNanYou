/* js/patch137.js */
/* 1.37 修复与增强补丁：官方场景纯净 / 头像与发丝 / 皮肤色环 / 镜头与面板穿透 /
 * 滑杆灵敏度与数值输入 / 保存归零累加 / 全局撤回与节点删除重算 / 骨骼pose冻结 */
(function (global) {
  'use strict';
  const T = global.THREE;
  if (!T) return;
  const AVProto = global.Avatar && global.Avatar.prototype;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const toast = (m, t) => { try { if (global.toast) global.toast(m, t); } catch (e) {} };
  const deep = (o) => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return o; } };

  /* ================= 1. 官方场景纯净：禁用自建房间/小镇/摇杆/家具叠加 ================= */
  const W = global.World || (global.World = {});
  W.init = function (av) {
    this.av = av;
    this.inited = true;
    this.mode = 'official';
    this.roomScene = av && av.sceneId || 'default';
    const stage = document.getElementById('stage');
    if (stage) stage.classList.remove('world');
    ['worldHud', 'joy'].forEach((id) => { const el = document.getElementById(id); if (el) el.style.display = 'none'; });
    document.querySelectorAll('.bg-room,.world-btns,.qbar,.qpanel').forEach((el) => { el.style.display = 'none'; });
    if (av) { av.clampBox = null; if (av.mode) av.mode = 'orbit'; }
    return this;
  };
  W.enter = function () { return true; };
  W.exit = function () {};
  W.setRoomScene = function (id) { this.roomScene = id; };
  W.spotsFor = function () { return []; };
  W.update = function () {};
  W.tick = function () {};
  W.tapMove = function () {};
  W.teleport = function () { return false; };
  W.setTime = function (t) { this.time = t; };
  W.toggle = function () {};
  if (global.QuickBar) {
    global.QuickBar.init = function () {};
    global.QuickBar.open = function () {};
  }

  /* ================= 2. 发丝贴图重做 + 头皮深色底衬 + 眉睫可见性兜底 ================= */
  const HAIR_U_TILE = 1;
  function makeHairTex(size, count, seed0) {
    const Wp = size, Hp = size;
    const data = new Uint8Array(Wp * Hp * 4);
    let seed = seed0 || 7712026;
    const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
    // 用最大覆盖写 alpha，但每根发丝自身带柔边；整体盖住率约 28%，放大后根根分明、不会糊成整块黑。
    const put = (x, y, a, lum) => {
      if (y < 0 || y >= Hp) return;
      x = ((Math.round(x) % Wp) + Wp) % Wp;
      const o = (y * Wp + x) * 4;
      const al = Math.round(Math.max(0, Math.min(1, a)) * 255);
      if (al <= 8) return;
      if (al <= data[o + 3]) return;
      const v = Math.round(Math.max(0, Math.min(1, lum)) * 255);
      data[o] = v; data[o + 1] = v; data[o + 2] = v; data[o + 3] = al;
    };
    const strand = (x0, hwRoot, hwTip, len, wave, cycles, phase, tone, tipPow) => {
      const rows = Math.max(2, Math.floor(len * Hp));
      for (let y = 0; y < rows; y++) {
        const t = y / rows;
        const cx = x0 + wave * Math.sin(6.2832 * cycles * t + phase) + Math.sin(phase * 1.7) * 2.2 * t;
        const w = hwRoot + (hwTip - hwRoot) * Math.pow(t, 0.85);
        const taper = t > 0.76 ? Math.pow(Math.max(0, (1 - t) / 0.24), tipPow) : 1;
        const hw = w * taper;
        if (hw < 0.3) continue;
        const shade = tone * (0.58 + 0.38 * Math.sqrt(t));
        const xa = Math.floor(cx - hw - 1), xb = Math.ceil(cx + hw + 1);
        for (let x = xa; x <= xb; x++) {
          const edge = (hw - Math.abs(x - cx)) + 0.5; // 1px 柔边
          if (edge <= 0) continue;
          const a = Math.min(1, edge);
          const fib = 0.82 + 0.18 * Math.sin((x - cx) * 1.4 + phase * 2.7);
          put(x, y, a, shade * fib + (rnd() - 0.5) * 0.04);
        }
      }
    };
    const slot = Wp / count;
    for (let i = 0; i < count; i++) {
      const x0 = slot * (i + 0.5) + (rnd() - 0.5) * slot * 0.35;
      const hwR = (slot * 0.145) + rnd() * (slot * 0.095);
      strand(x0, hwR, Math.max(0.8, slot * 0.035), 0.90 + rnd() * 0.10,
        (rnd() - 0.5) * slot * 0.5, 0.35 + rnd() * 0.8, rnd() * 6.2832, 0.62 + rnd() * 0.36, 0.72);
    }
    const fly = Math.round(count * 0.3);
    for (let i = 0; i < fly; i++) {
      const x0 = 4 + rnd() * (Wp - 8);
      strand(x0, 1.2 + rnd() * 1.5, 0.7 + rnd() * 0.8, 0.22 + rnd() * 0.55,
        (rnd() - 0.5) * 5, 0.35 + rnd() * 0.9, rnd() * 6.2832, 0.52 + rnd() * 0.42, 0.72);
    }
    const tex = new T.DataTexture(data, Wp, Hp, T.RGBAFormat);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.magFilter = T.LinearFilter;
    tex.minFilter = T.LinearMipmapLinearFilter;
    tex.generateMipmaps = true;
    tex.anisotropy = 4;
    tex.encoding = T.sRGBEncoding;
    tex.needsUpdate = true;
    return tex;
  }
  if (AVProto) {
    AVProto.strandTexture = function () {
      if (this._strandTex) return this._strandTex;
      const tex = makeHairTex(512, 16, 88220261);
      tex.repeat.set(1, 1); tex.offset.set(0, 0);
      this._strandTex = tex;
      return tex;
    };
    AVProto.clumpTexture = function () {
      if (this._clumpTex) return this._clumpTex;
      const tex = makeHairTex(1024, 22, 7712026);
      const cw = 0.9795 - 0.4824, ch = 0.9375 - 0.0650;
      tex.repeat.set(HAIR_U_TILE / cw, 1 / ch);
      tex.offset.set(-0.4824 * HAIR_U_TILE / cw, -0.0650 / ch);
      this._clumpTex = tex;
      return tex;
    };
  }

  function hairColorOf(av) {
    const c = new T.Color((av.colors && av.colors.hair) || '#1b1b22');
    if (c.r + c.g + c.b < 0.02) c.set('#202129');
    return c;
  }
  function hairLum(c) { return 0.299 * c.r + 0.587 * c.g + 0.114 * c.b; }
  function hairSmooth(c) { return clamp((hairLum(c) - 0.05) / 0.5, 0, 1); }
  function hairAlbedo(c) { return c.clone().multiplyScalar(0.16 + 0.78 * hairSmooth(c)); }
  function hairUnderCol(c) { return c.clone().multiplyScalar(0.07 + 0.74 * hairSmooth(c)); }
  function fixHairPart(av, part) {
    if (!av || !part || !part.scene) return;
    const hc = hairColorOf(av);
    part.scene.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const names = mats.map((m) => (m && m.name) || '');
      const joined = names.join(' ');
      if (/头皮|scalp/i.test(joined)) {
        // 官方头皮盖片不再隐藏：改成深色不透明底衬，堵住发丝缝隙，避免露肤色像秃顶
        if (!o.userData._underlayFixed) {
          o.userData._underlayFixed = true;
          const dark = new T.MeshBasicMaterial({
            name: 'hair_underlay_dark', color: hairUnderCol(hc),
            side: T.DoubleSide, depthWrite: true, fog: false,
            polygonOffset: true, polygonOffsetFactor: 1, polygonOffsetUnits: 1
          });
          o.material = dark;
          o.castShadow = false;
          o.receiveShadow = false;
          o.renderOrder = 0;
        }
        o.visible = true;
        return;
      }
      if (names.indexOf('Material_001') >= 0) {
        o.visible = false;
        return;
      }
      // 刘海缩短：官方前额发束最低垂到 y=1.695（盖住眉毛/糊满额头像一片黑面具），
      // 把正面 |x|<0.085、z>0.04 且低于 y=1.765 的刘海段压缩到眉弓上方，露出额头与眉毛。
      if (false && mats.some((m) => m && m.userData && m.userData.hairFx) && o.geometry && o.geometry.attributes && o.geometry.attributes.position && !o.userData._fringeV137) {
        o.userData._fringeV137 = true;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (z > 0.04 && Math.abs(x) < 0.085 && y < 1.765) {
            pos.setY(i, 1.765 - (1.765 - y) * 0.35);
          }
        }
        pos.needsUpdate = true;
        if (o.geometry.computeVertexNormals) o.geometry.computeVertexNormals();
        if (o.geometry.computeBoundingBox) o.geometry.computeBoundingBox();
        if (o.geometry.computeBoundingSphere) o.geometry.computeBoundingSphere();
        const snap = pos.array.slice(0);
        if (av._partBases && av._partBases.get(o)) av._partBases.set(o, snap.slice(0));
        if (av._rawPartBases && av._rawPartBases.get(o)) av._rawPartBases.set(o, snap.slice(0));
        if (o.userData.hairRaw) o.userData.hairRaw = snap.slice(0);
      }
      // 发束网格：确保使用新的无 mipmap 发丝贴图与较干净的 alphaTest
      const toHair = (m) => {
        if (!m) return m;
        if (m.userData && m.userData.hairFx) {
          m.alphaTest = 0.08;
          m.transparent = false;
          m.depthWrite = true;
          m.side = T.DoubleSide;
          if (m.map) {
            m.map.minFilter = T.LinearMipmapLinearFilter;
            m.map.magFilter = T.LinearFilter;
            m.map.generateMipmaps = true;
            try { m.map.anisotropy = Math.min(8, av.renderer ? av.renderer.capabilities.getMaxAnisotropy() : 8); } catch (e) {}
            m.map.needsUpdate = true;
          }
          m.needsUpdate = true;
        }
        return m;
      };
      if (Array.isArray(o.material)) o.material = o.material.map(toHair); else o.material = toHair(o.material);
    });
  }
  if (AVProto) {
    const _origApplyHairColor = AVProto.applyHairColor;
    AVProto.applyHairColor = function () {
      _origApplyHairColor.apply(this, arguments);
      try {
        const base = hairColorOf(this);
        const capCol = hairUnderCol(base);
        const hairCol = hairAlbedo(base);
        ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6'].forEach((k) => {
          const p = this.parts && this.parts[k];
          if (!p) return;
          p.scene.traverse((o) => {
            if (!o || (!o.isMesh && !o.isSkinnedMesh)) return;
            if (o.userData && o.userData._underlayFixed) {
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach((m) => { if (m) { m.color.copy(capCol); m.needsUpdate = true; } });
            } else {
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              mats.forEach((m) => {
                if (m && m.userData && m.userData.hairFx) {
                  // 颜色随用户选择变化：深色仍压低反照率防灰紫，浅色/白色不再被乘死成黑色
                  if (m.isMeshBasicMaterial) m.color.copy(base).multiplyScalar(0.92); else m.color.copy(hairCol);
                  if ('emissive' in m) { m.emissive.setRGB(0,0,0); m.emissiveIntensity = 0; }
                  m.roughness = 1.0;
                  m.metalness = 0;
                  m.alphaTest = 0.08;
                  m.transparent = false;
                  m.depthWrite = true;
                  m.side = T.DoubleSide;
                  if ('envMapIntensity' in m) m.envMapIntensity = 0.0;
                  m.needsUpdate = true;
                }
              });
            }
          });
        });
      } catch (e) {}
    };
    const _origApplyHairFx = AVProto.applyHairFx;
    AVProto.applyHairFx = function () {
      _origApplyHairFx.apply(this, arguments);
      try {
        const d = clamp(this.hairFx && this.hairFx.density != null ? Number(this.hairFx.density) : 1, 0.4, 2.6);
        const cu0 = 0.4824, cuw = 0.9795 - 0.4824, cv0 = 0.0650, cvh = 0.9375 - 0.0650;
        ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6'].forEach((k) => {
          const p = this.parts && this.parts[k];
          if (!p) return;
          p.scene.traverse((o) => {
            if (!o || (!o.isMesh && !o.isSkinnedMesh)) return;
            const mats = Array.isArray(o.material) ? o.material : [o.material];
            mats.forEach((m) => {
              if (!m || !m.userData || !m.userData.hairFx) return;
              m.alphaTest = 0.08;
              m.transparent = false;
              m.depthWrite = true;
              m.side = T.DoubleSide;
              if (m.map) {
                if (m.map === this._clumpTex || m.name === '毛发') {
                  m.map.wrapS = T.RepeatWrapping; m.map.wrapT = T.RepeatWrapping;
                  const dd = clamp(d * 1.9, 2.05, 3.3);
                  m.map.repeat.set(dd / cuw, 1 / cvh);
                  m.map.offset.set(-cu0 * dd / cuw, -cv0 / cvh);
                } else {
                  m.map.repeat.set(Math.max(1, d), 1); m.map.offset.set(0, 0);
                }
                m.map.minFilter = T.LinearMipmapLinearFilter;
                m.map.magFilter = T.LinearFilter;
                m.map.generateMipmaps = true;
                try { m.map.anisotropy = Math.min(8, this.renderer ? this.renderer.capabilities.getMaxAnisotropy() : 8); } catch (e) {}
                m.map.needsUpdate = true;
              }
              m.needsUpdate = true;
            });
          });
        });
      } catch (e) {}
    };
    const _origSetHair = AVProto.setHair;
    AVProto.setHair = async function (style, force) {
      const r = await _origSetHair.apply(this, arguments);
      try {
        const p = this.parts && this.parts[this.currentHair];
        if (p) { fixHairPart(this, p); this.applyHairColor(); this.applyHairFx(); if (this.applyFaceFollowers) this.applyFaceFollowers(true); }
      } catch (e) {}
      return r;
    };
    const _origLoadBody = AVProto.loadBody;
    AVProto.loadBody = async function () {
      const r = await _origLoadBody.apply(this, arguments);
      try {
        this._prepSkin = null; // 释放临时深度数组
        // 第一时间记录原始基准，之后任何异常/重绘都不会漏掉
        this._captureRawBases();
        Object.keys(this.parts || {}).forEach((k) => {
          if (k.indexOf('hair') === 0) fixHairPart(this, this.parts[k]);
        });
        // 眉睫可见性兜底：不透明、深度测试开启、高 renderOrder、强制可见
        (this.browMeshes || []).forEach((m) => {
          m.visible = true; m.frustumCulled = false; m.renderOrder = 6;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((x) => { if (x) { x.depthTest = true; x.depthWrite = true; x.transparent = false; x.opacity = 1; x.alphaTest = 0.07; x.needsUpdate = true; } });
        });
        (this.lashMeshes || []).forEach((m) => {
          m.visible = true; m.frustumCulled = false; m.renderOrder = 5;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          mats.forEach((x) => { if (x) { x.depthTest = true; x.depthWrite = true; x.transparent = false; x.opacity = 1; x.alphaTest = 0.07; x.needsUpdate = true; } });
        });
        this.applyHairColor();
        this.applyHairFx();
        this._captureRawBases();
        if (this.applyFaceFollowers) this.applyFaceFollowers(true);
      } catch (e) { console.warn('v137 fixup', e); }
      return r;
    };
    // 记录未经任何捏脸/烘焙修改的原始顶点，供历史回放时从原始基准重放 bakes，避免二次烘焙叠加
    AVProto._captureRawBases = function () {
      if (!this._rawPartBases && this._partBases) {
        const m = new Map();
        this._partBases.forEach((arr, mesh) => m.set(mesh, arr.slice(0)));
        this._rawPartBases = m;
        this._rawRootScale = this._rootBaseScale ? this._rootBaseScale.clone() : null;
        this._rawRootPos = this._rootBasePos ? this._rootBasePos.clone() : null;
      }
      const hp = this.parts && this.parts[this.currentHair];
      if (hp && hp.scene) hp.scene.traverse((o) => {
        if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position && !o.userData.hairRaw) {
          o.userData.hairRaw = o.geometry.attributes.position.array.slice(0);
        }
      });
    };
    AVProto._resetBasesToRaw = function () {
      if (this._rawPartBases) {
        const bases = new Map();
        this._rawPartBases.forEach((raw, mesh) => {
          if (!mesh || !mesh.geometry || !mesh.geometry.attributes || !mesh.geometry.attributes.position) return;
          const g = mesh.geometry, p = g.attributes.position;
          if (p.array.length === raw.length) {
            p.array.set(raw); p.needsUpdate = true;
            if (g.computeBoundingBox) g.computeBoundingBox();
            if (g.computeBoundingSphere) g.computeBoundingSphere();
          }
          bases.set(mesh, raw.slice(0));
        });
        this._partBases = bases;
      }
      if (this._rawRootScale && this._rootBaseScale) this._rootBaseScale.copy(this._rawRootScale);
      if (this._rawRootPos && this._rootBasePos) this._rootBasePos.copy(this._rawRootPos);
      const hp = this.parts && this.parts[this.currentHair];
      if (hp && hp.scene) hp.scene.traverse((o) => {
        if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position) {
          const pos = o.geometry.attributes.position;
          if (!o.userData.hairRaw) o.userData.hairRaw = pos.array.slice(0);
          if (pos.array.length === o.userData.hairRaw.length) {
            pos.array.set(o.userData.hairRaw); pos.needsUpdate = true;
            if (o.geometry.computeVertexNormals) o.geometry.computeVertexNormals();
            if (o.geometry.computeBoundingBox) o.geometry.computeBoundingBox();
            if (o.geometry.computeBoundingSphere) o.geometry.computeBoundingSphere();
          }
          o.userData.hairBase = o.userData.hairRaw.slice(0);
        }
      });
      this._nodeW = new Map(); this._customW = new Map();
    };

    /* ================= 3. 保存并归零：把当前全部滑杆变形烘焙进基准，滑块回中可继续累加 ================= */
    AVProto._commitBakeInPlace = function () {
      if (!this._partBases) this.initPartSculpt();
      // 当前几何已经包含所有部位/自定义选区/九轴节点变形 -> 直接作为新基准
      this.initPartSculpt();
      // 头发：当前显示中的发型几何也包含 face/hair/skull 变形 -> 写入 hairBase
      const hp = this.parts && this.parts[this.currentHair];
      if (hp && hp.scene) {
        hp.scene.traverse((o) => {
          if (!o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
          const pos = o.geometry.attributes.position;
          if (!o.userData.hairBase) o.userData.hairBase = pos.array.slice(0);
          else o.userData.hairBase = pos.array.slice(0);
        });
      }
      // 整体身材：当前 root 变换记为新的基础变换
      if (this.modelRoot) {
        this._rootBaseScale = this.modelRoot.scale.clone();
        this._rootBasePos = this.modelRoot.position.clone();
      }
      // 清空所有滑杆偏移
      this.partTransforms = {};
      this.sculptNodes = {};
      this._nodeW = new Map();
      this._customW = new Map();
      if (this.region && this.region.rot) {
        // 选区本身保留，仅把局部变换参数归零（partTransforms.custom 已清空）
      }
      this.applyPartSculpt();
      this.applyHairVariant();
      if (this.applyBodyTransform) this.applyBodyTransform();
    };
    AVProto._applyBakeSnapshot = function (snap) {
      if (!snap || !snap.parts) return;
      const savedRegion = this.region;
      if (snap.region) this.region = this.sanitizeRegion ? this.sanitizeRegion(snap.region) : snap.region;
      this.partTransforms = deep(snap.parts || {});
      this.sculptNodes = deep(snap.nodes || {});
      this.applyPartSculpt();
      this.applyHairVariant();
      this._commitBakeInPlace();
      this.region = savedRegion;
      if (this.region) this.invalidateCustom();
      this._updateSelMarkers && this._updateSelMarkers();
    };
    // 官方 morph 累加层：保存归零后仍能继续往同一方向加，突破单次 -1..1 的滑块上限
    AVProto.applyMorphs = function () {
      if (!this.morphMeshes || !this.morphMeshes.length) return;
      const pairs = (global.AVATAR_CATALOG && global.AVATAR_CATALOG.MORPH_PAIRS) || [];
      const bias = this.morphBias || {};
      const values = {};
      pairs.forEach((pair) => {
        const v = clamp((Number(this.morphValues && this.morphValues[pair.key]) || 0) + (Number(bias[pair.key]) || 0), -3, 3);
        if (v > 0) values[pair.plus] = v;
        else if (v < 0) values[pair.minus] = -v;
      });
      this.morphMeshes.forEach(({ mesh, dict }) => {
        Object.keys(dict).forEach((name) => {
          const idx = dict[name];
          if (idx != null) mesh.morphTargetInfluences[idx] = values[name] || 0;
        });
      });
    };
    const _origGetLook = AVProto.getLook;
    AVProto.getLook = function () {
      const l = _origGetLook.apply(this, arguments) || {};
      l.morphBias = deep(this.morphBias || {});
      return l;
    };
    const _origSetLook = AVProto.setLook;
    AVProto.setLook = function (look) {
      if (!look) return;
      const raw = deep(look);
      const nextBias = (raw.morphBias && typeof raw.morphBias === 'object') ? deep(raw.morphBias) : {};
      const bakes = Array.isArray(raw.bakes) ? raw.bakes : [];
      const finalParts = raw.parts || {};
      const finalNodes = raw.nodes || {};
      const finalRegion = raw.region || null;
      const cleaned = {};
      Object.keys(raw).forEach((k) => { if (k !== 'bakes') cleaned[k] = raw[k]; });
      cleaned.parts = {};
      cleaned.nodes = {};
      // 先回到未烘焙的原始基准，再重放全部 bakes；否则历史撤回/重做会把已烘焙的变形再叠一次
      try { this._resetBasesToRaw(); } catch (e) {}
      // 先套颜色/morph/发型/衣装
      _origSetLook.call(this, cleaned);
      this.morphBias = nextBias;
      this.fineTune = (raw.fine && typeof raw.fine === 'object') ? deep(raw.fine) : {};
      this.applyMorphs();
      // 依时间顺序重放保存记录
      if (bakes.length) {
        bakes.forEach((b) => { try { this._applyBakeSnapshot(b); } catch (e) {} });
        this.setPartTransforms(finalParts);
        this.setSculptNodes(finalNodes);
        if (finalRegion) this.setRegion(finalRegion);
        else if (raw.regionDabs && raw.regionDabs.length) this.setRegionDabs(raw.regionDabs);
      } else {
        // 没 bakes 时按原始顺序恢复 parts/nodes/region（不要丢）
        this.setPartTransforms(finalParts);
        this.setSculptNodes(finalNodes);
        if (finalRegion) this.setRegion(finalRegion);
      }
      try { this.applyFineTune(); } catch (e) {}
    };

    /* ================= 4. 骨骼摆姿/关键帧：冻结官方待机覆盖，消除折叠与扭曲 ================= */
    const _origUpdateAnim = AVProto.updateAnim;
    AVProto.updateAnim = function (dt) {
      if (this._studioFreeze) return; // 工作室摆姿/关键帧播放期间保留手调骨骼
      _origUpdateAnim.call(this, dt);
      // 独立面部表情槽：与身体动作同时叠加，解决“微笑 + 坐下”互相覆盖
      try {
        const fo = this._v137Face;
        if (!fo || !this.body || !this.body.bones) return;
        fo.time += dt;
        let a = 1;
        const fin = Math.min(0.22, Math.max(0.03, fo.hold * 0.4));
        if (fo.time < fin) a = fo.time / fin;
        const fadeOut = Math.min(0.45, Math.max(0.12, fo.hold * 0.6));
        if (fo.loop && fo.clip.duration > 0) fo.time = fo.time % fo.clip.duration;
        if (!fo.loop && fo.time > fo.hold) a = Math.max(0, 1 - (fo.time - fo.hold) / fadeOut);
        if (a <= 0) { this._v137Face = null; return; }
        const tt = fo.clip.duration > 0 ? Math.min(fo.time, fo.clip.duration) : 0;
        const fp = new Map();
        this.fillPose(fo.clip, tt, fp);
        const tmpQ = new T.Quaternion();
        fp.forEach((v, name) => {
          if (!this.isFacial(name)) return;
          const bone = this.body.bones[name];
          if (!bone) return;
          if (v.hq !== false && v.q) {
            tmpQ.copy(bone.quaternion).slerp(v.q, a);
            bone.quaternion.copy(tmpQ);
          }
          if (v.hp !== false && v.p) bone.position.lerp(v.p, a);
          if (v.hs !== false && v.s) bone.scale.lerp(v.s, a);
          bone.updateMatrix();
        });
      } catch (e) {}
    };
    const _origPlayAction = AVProto.playAction;
    AVProto.playAction = async function (key) {
      this._studioFreeze = false;
      const r = await _origPlayAction.apply(this, arguments);
      // 动作只占身体槽；面部槽若在播会继续叠加，不再被坐下/抬手顶掉
      return r;
    };
    AVProto.playExpression = async function (key, holdOverride) {
      const clip = await this.loadClip(key);
      if (!clip) return false;
      if (this.customActive) {
        if (!this.customCompat) return false;
        this.stopCustomMixer();
      }
      let hold;
      if (this.playMode === 'hold') hold = 1e9;
      else if (this.playMode === 'loop') hold = 1e9;
      else hold = holdOverride || Math.max(1.8, Math.min(2.8, clip.duration < 0.2 ? 2.2 : clip.duration + 0.4));
      this._v137Face = { clip: clip, key: key, time: 0, hold: hold, loop: this.playMode === 'loop' };
      this.faceKey = key;
      this.faceTime = 0;
      this.faceHold = hold;
      this.lastOverlay = key;
      // 兼容：若之前旧逻辑把表情放进 overlay，清掉它但保留身体动作 overlay
      if (this.overlay && this.overlayFacial) this.overlay = null;
      if (this.log) this.log('表情 → ' + ((global.AVATAR_CATALOG && global.AVATAR_CATALOG.ANIM_LABELS && global.AVATAR_CATALOG.ANIM_LABELS[key]) || key));
      return true;
    };
    AVProto._v137StopFace = function () { this._v137Face = null; this.faceKey = null; };
    AVProto._v137StopAction = function () { if (this.overlay && !this.overlayFacial) this.overlay = null; };
  }

  /* ================= 5. 工作室：不锁背景、切页停笔刷、冻结/解冻骨骼 ================= */
  const ST = global.Studio;
  if (ST) {
    const _origOpen = ST.openPanel;
    ST.openPanel = function (tab) {
      try {
        if (global.__ling && global.__ling.closePanel) global.__ling.closePanel();
      } catch (e) {}
      _origOpen.apply(this, arguments);
      try {
        const tb = global.Toolbox;
        if (tb) { tb.active = false; tb.rigPick = false; }
        if (this.tab !== 'face') this.brush.on = false;
        if (this.tab !== 'bone' && !(this.tab === 'craft' && this.ctab === 'anim')) this.av._studioFreeze = false;
        if (this.panel) { this.panel.style.pointerEvents = ''; }
        this.render();
      } catch (e) {}
    };
    const _origClose = ST.closePanel;
    ST.closePanel = function () {
      _origClose.apply(this, arguments);
      try {
        const tb = global.Toolbox; if (tb) { tb.active = false; tb.rigPick = false; }
        if (this.brush) this.brush.on = false;
        if (this.av) {
          this.av._studioFreeze = false;
          if (this.av.setSelectMode) this.av.setSelectMode(false);
        }
        if (this._animTimer) { clearInterval(this._animTimer); this._animTimer = null; }
      } catch (e) {}
    };
    const _origRender = ST.render;
    ST.render = function () {
      try {
        const tb = global.Toolbox;
        if (this.tab === 'toolbox') {
          if (tb) { /* 保留用户开关，但默认关闭由打开页处理 */ }
        } else if (tb) { tb.active = false; tb.rigPick = false; }
        if (this.tab === 'bone' || (this.tab === 'craft' && this.ctab === 'anim')) {
          if (this.av) this.av._studioFreeze = true;
        } else if (this.av) {
          this.av._studioFreeze = false;
        }
      } catch (e) {}
      _origRender.apply(this, arguments);
      try { decorateAll(); } catch (e) {}
    };
    const _origOnClick = ST.onClick;
    ST.onClick = function (e) {
      const b = e.target && e.target.closest ? e.target.closest('[data-st]') : null;
      if (b) { setTimeout(() => { try { ST.render(); } catch (er) {} }, 30); }
      const tbBtn = e.target && e.target.closest ? e.target.closest('[data-tb-toggle],[data-tb-act]') : null;
      if (tbBtn) {
        setTimeout(() => {
          const tb = global.Toolbox;
          if (tb && tb.active && this.av) this.av._studioFreeze = false;
        }, 40);
      }
      return _origOnClick.apply(this, arguments);
    };
    // 关键帧播放/自建动作播放期间冻结待机，结束也保持当前姿势（仍在骨骼页可调）
    const _origPlayAnimFrames = ST.playAnimFrames;
    if (_origPlayAnimFrames) {
      ST.playAnimFrames = function () {
        if (this.av) this.av._studioFreeze = true;
        return _origPlayAnimFrames.apply(this, arguments);
      };
    }
    const _origPlayCustom = ST.playCustomClip;
    if (_origPlayCustom) {
      ST.playCustomClip = function () {
        if (this.av) this.av._studioFreeze = true;
        return _origPlayCustom.apply(this, arguments);
      };
    }
    const _origPoseBone = ST.poseBone;
    ST.poseBone = function () {
      if (this.av) this.av._studioFreeze = true;
      return _origPoseBone.apply(this, arguments);
    };
    // 左工具栏切换到普通面板时收起工作室，防止两个面板叠着或抢触摸
    document.addEventListener('click', (e) => {
      const rb = e.target && e.target.closest ? e.target.closest('.rail-btn') : null;
      if (!rb || !ST.panel || !ST.panel.classList.contains('open')) return;
      if (rb.dataset.panel !== 'studio') { try { ST.closePanel(); } catch (er) {} }
    }, true);
    document.addEventListener('click', (e) => {
      const rb = e.target && e.target.closest ? e.target.closest('.rail-btn') : null;
      if (rb && rb.dataset.panel === 'studio' && global.__ling && global.__ling.openPanel) {
        // 打开工作室前把旧普通面板收起，避免 sheet-card 在下面拦截触摸
        try { const sh = document.getElementById('sheet'); if (sh) sh.classList.remove('open'); } catch (er) {}
      }
    }, true);
  }

  /* ================= 6. 滑杆：灵敏度总开关 + 数值输入 + 独立重置 + 自定义拖动 ================= */
  const SENS = {
    get(key) {
      try {
        const o = JSON.parse(localStorage.getItem('ling_slider_sens') || '{}');
        const v = Number(o[key == null ? 'all' : key]);
        return isFinite(v) && v >= 0.1 && v <= 3 ? v : 1;
      } catch (e) { return 1; }
    },
    set(key, v) {
      try {
        const o = JSON.parse(localStorage.getItem('ling_slider_sens') || '{}');
        o[key == null ? 'all' : key] = v;
        localStorage.setItem('ling_slider_sens', JSON.stringify(o));
      } catch (e) {}
    }
  };
  let panelKey = 'all';
  function sensBarHtml() {
    return '<div class="sens-bar" data-sens-bar="1"><b>滑杆灵敏度</b>' +
      '<input type="range" data-global-sens min="0.1" max="2.5" step="0.05" value="' + SENS.get(panelKey) + '">' +
      '<em data-sens-val>' + SENS.get(panelKey).toFixed(2) + '×</em>' +
      '<button type="button" class="chip" data-sens-reset>1×</button></div>';
  }
  function defaultOfInput(inp) {
    if (!inp) return 0;
    if (inp.dataset.def != null && inp.dataset.def !== '') return Number(inp.dataset.def);
    if (inp.dataset.pf) {
      const k = inp.dataset.pf;
      return (k === 's' || k === 'sx' || k === 'sy' || k === 'sz') ? 1 : 0;
    }
    if (inp.dataset.node || inp.dataset.nodeAxis) return 50;
    if (inp.dataset.skinadj) return ({ hue: 0, sat: 1, contrast: 1, brightness: 1, warm: 0 })[inp.dataset.skinadj] || 0;
    if (inp.dataset.hairfx) return inp.dataset.hairfx === 'density' ? 1 : 0.55;
    if (inp.id === 'setGloss') return 0.55;
    if (inp.id === 'musicVol') return 0.55;
    if (inp.dataset.region) {
      const k = inp.dataset.region;
      if (k === 'rw' || k === 'rh' || k === 'rd') return 70;
      if (k === 'rx' || k === 'ry' || k === 'rz' || k === 'cx' || k === 'cy' || k === 'cz') return 0;
    }
    if (inp.dataset.sk) {
      const k = inp.dataset.sk;
      if (k.indexOf('m:') === 0 || k.indexOf('bone:') === 0) return 0;
      if (k === 'brush:radius' || k === 'tb:radius') return 0.06;
      if (k === 'eye:strength') return 0.55;
      if (k === 'light:exposure') return 1;
      if (k === 'light:hemi') return 0.55;
      if (k === 'light:key') return 1.4;
      if (k === 'light:fill') return 0.5;
      if (k === 'light:rim') return 0.6;
      if (k === 'anim:ms') return 180;
      if (k === 'topo:grid') return 0.005;
      if (k === 'tex:scale') return 4;
      if (k === 'tb:strength') return 0.5;
      if (k === 'tb:hardness') return 0.4;
      if (k === 'tb:iterations') return 1;
      if (inp.dataset.skdef != null && inp.dataset.skdef !== '') return Number(inp.dataset.skdef);
    }
    if (inp.dataset.tb) return ({ radius: 0.06, strength: 0.5, hardness: 0.4, iterations: 1 })[inp.dataset.tb];
    if (inp.dataset.tbo) return ({ rx: 1, ry: 1, rot: 0, ox: 0, oy: 0, rough: 0.7, metal: 0 })[inp.dataset.tbo];
    const mn = Number(inp.min), mx = Number(inp.max);
    if (isFinite(mn) && isFinite(mx) && mx < 0) return mx;
    if (mn === 0 && mx === 1 && inp.id !== 'camDpr') return 0;
    if (mn === 0 && mx === 1 && inp.id === 'camDpr') return 1;
    if (isFinite(mn) && mn < 0 && mx > 0) return 0;
    return isFinite(mn) ? mn : 0;
  }
  function rangeRowOf(el) {
    return el && el.closest ? el.closest('.slider, .srow, .lc-row, .tb-row') : null;
  }
  function ensureNumeric(row, inp) {
    if (!row || !inp) return;
    if (row.querySelector('.sl-num')) { syncNum(row, inp); return; }
    const old = row.querySelector('.sl-val, em');
    const num = document.createElement('input');
    num.type = 'number'; num.className = 'sl-num'; num.step = 'any';
    num.min = inp.min; num.max = inp.max;
    num.value = formatNum(Number(inp.value), inp);
    if (old) {
      if (old.classList.contains('sl-val')) { old.replaceWith(num); }
      else { old.style.display = 'none'; row.appendChild(num); }
    } else {
      row.appendChild(num);
    }
    row.classList.add('sl-ready');
    num.addEventListener('change', () => commitNumeric(row, inp, num));
    num.addEventListener('keydown', (e) => { if (e.key === 'Enter') { commitNumeric(row, inp, num); num.blur(); } });
    num.addEventListener('click', (e) => e.stopPropagation());
    // 防止与自定义拖动/外层点击冲突
    num.addEventListener('pointerdown', (e) => e.stopPropagation());
  }
  function formatNum(v, inp) {
    const st = Number(inp.step) || 0.01;
    if (st >= 1) return String(Math.round(v));
    const dec = st < 0.01 ? 3 : st < 0.1 ? 2 : 2;
    return Number(v).toFixed(dec).replace(/\.?0+$/, '') || '0';
  }
  function syncNum(row, inp) {
    if (!row || !inp) return;
    const num = row.querySelector('.sl-num');
    if (!num) return;
    if (document.activeElement === num) return;
    num.value = formatNum(Number(inp.value), inp);
  }
  function commitNumeric(row, inp, num) {
    let v = parseFloat(num.value);
    if (!isFinite(v)) v = defaultOfInput(inp);
    v = clamp(v, Number(inp.min), Number(inp.max));
    inp.value = String(v);
    inp.dispatchEvent(new Event('input', { bubbles: true }));
    inp.dispatchEvent(new Event('change', { bubbles: true }));
    num.value = formatNum(v, inp);
    if (!inp.dataset.defLocked) inp.dataset.defLocked = String(v);
  }
  function ensureReset(row, inp) {
    if (!row || !inp) return;
    let btn = row.querySelector('.sl-rst');
    if (!btn) {
      btn = document.createElement('button');
      btn.type = 'button'; btn.className = 'sl-rst'; btn.textContent = '↺'; btn.title = '重置此参数';
      row.appendChild(btn);
    }
    if (!btn.dataset.v137) {
      btn.dataset.v137 = '1';
      btn.addEventListener('click', (e) => {
        e.preventDefault(); e.stopPropagation();
        const def = defaultOfInput(inp);
        inp.value = String(def);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        inp.dispatchEvent(new Event('change', { bubbles: true }));
        syncNum(row, inp);
        toast('已重置此参数');
      }, true);
    }
  }
  function keyOfRow(row) {
    if (row && row.closest && row.closest('#studioBody')) return 'studio';
    if (row && row.closest && row.closest('#sheetBody')) return 'panel';
    return 'all';
  }
  function ensureLcNumeric(row, inp) {
    if (!row || !inp) return;
    row.classList.add('sl-ready');
    if (row.querySelector('.sl-num')) return;
    const old = row.querySelector('b');
    const num = document.createElement('input');
    num.type = 'number'; num.className = 'sl-num'; num.step = 'any';
    num.min = inp.min; num.max = inp.max;
    num.value = formatNum(Number(inp.value), inp);
    if (old) old.insertAdjacentElement('afterend', num); else row.appendChild(num);
    num.addEventListener('change', () => commitNumeric(row, inp, num));
    num.addEventListener('keydown', (e) => { if (e.key === 'Enter') { commitNumeric(row, inp, num); num.blur(); } });
    num.addEventListener('click', (e) => e.stopPropagation());
    num.addEventListener('pointerdown', (e) => e.stopPropagation());
    if (old && global.MutationObserver) {
      try {
        new MutationObserver(() => { if (document.activeElement !== num) num.value = formatNum(Number(inp.value), inp); }).observe(old, { childList: true, characterData: true, subtree: true });
      } catch (e) {}
    }
  }
  function decorateRow(row) {
    if (!row) return;
    const inp = row.querySelector('input[type="range"]');
    if (!inp) return;
    if (inp.id && /^(setUrl|setKey|setModel)/.test(inp.id)) return;
    if (row.classList.contains('lc-row')) {
      ensureLcNumeric(row, inp);
      const btn = row.querySelector('.sl-rst'); if (btn) { btn.dataset.v137 = '1'; }
      return;
    }
    ensureNumeric(row, inp);
    ensureReset(row, inp);
  }
  function bindCustomRangeDrag() {
    if (document._v137RangeBound) return;
    document._v137RangeBound = true;
    let drag = null;
    document.addEventListener('pointerdown', (e) => {
      const inp = e.target && e.target.closest ? e.target.closest('input[type="range"]') : null;
      if (!inp || inp.hasAttribute('data-global-sens') || inp.id === 'camYaw' || inp.id === 'camPitch') return;
      if (inp.dataset.native == '1') return;
      // 数值输入/重置按钮自然放行
      if (!inp.closest('.slider,.srow,.lc-row')) return;
      e.preventDefault();
      const rect = inp.getBoundingClientRect();
      if (!rect.width) return;
      const min = Number(inp.min), max = Number(inp.max), step = Number(inp.step) || 0.01;
      const startVal = Number(inp.value) || 0;
      drag = { inp, id: e.pointerId, startX: e.clientX, startVal, min, max, step, width: rect.width, moved: false };
      try { inp.setPointerCapture(e.pointerId); } catch (er) {}
    }, { passive: false, capture: true });
    document.addEventListener('pointermove', (e) => {
      if (!drag || e.pointerId !== drag.id) return;
      const inp = drag.inp;
      const sens = SENS.get(keyOfRow(inp.closest('.slider,.srow,.tb-row')));
      const dx = e.clientX - drag.startX;
      if (Math.abs(dx) > 1) drag.moved = true;
      let v = drag.startVal + (dx / drag.width) * (drag.max - drag.min) * sens;
      v = Math.round(v / drag.step) * drag.step;
      v = clamp(v, drag.min, drag.max);
      // 避免浮点噪声
      v = Number(v.toFixed(6));
      if (String(v) !== inp.value) {
        inp.value = String(v);
        inp.dispatchEvent(new Event('input', { bubbles: true }));
        const row = rangeRowOf(inp); if (row) syncNum(row, inp);
      }
      e.preventDefault();
    }, { passive: false, capture: true });
    const up = (e) => {
      if (!drag || (e && e.pointerId !== drag.id)) return;
      const inp = drag.inp; drag = null;
      inp.dispatchEvent(new Event('change', { bubbles: true }));
    };
    document.addEventListener('pointerup', up, true);
    document.addEventListener('pointercancel', up, true);
    // 原生 input 变化同步数值框
    document.addEventListener('input', (e) => {
      const inp = e.target;
      if (!inp || inp.type !== 'range') return;
      const row = rangeRowOf(inp); if (row) syncNum(row, inp);
      if (inp.hasAttribute('data-global-sens')) {
        const v = Number(inp.value) || 1;
        const k = (row && row.closest('#studioBody')) ? 'studio' : ((row && row.closest('#sheetBody')) ? 'panel' : panelKey);
        SENS.set(k, v);
        const em = row && row.querySelector('[data-sens-val]');
        if (em) em.textContent = v.toFixed(2) + '×';
      }
    }, true);
    document.addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-sens-reset]') : null;
      if (!b) return;
      const bar0 = b.closest('.sens-bar');
      const k0 = (bar0 && bar0.closest('#studioBody')) ? 'studio' : ((bar0 && bar0.closest('#sheetBody')) ? 'panel' : panelKey);
      SENS.set(k0, 1);
      const bar = bar0;
      const inp = bar && bar.querySelector('[data-global-sens]');
      const em = bar && bar.querySelector('[data-sens-val]');
      if (inp) inp.value = '1';
      if (em) em.textContent = '1.00×';
      toast('滑杆灵敏度已恢复 1×');
    }, true);
  }
  function decorateAll() {
    const stOpen = document.querySelector('.studio.open');
    const shOpen = document.querySelector('.sheet.open');
    if (stOpen) panelKey = 'studio'; else if (shOpen) panelKey = 'panel';
    const sheetBody = document.getElementById('sheetBody');
    if (sheetBody) {
      const k = 'panel';
      if (!sheetBody.querySelector('[data-sens-bar]')) { panelKey = k; sheetBody.insertAdjacentHTML('afterbegin', sensBarHtml()); }
      panelKey = stOpen ? 'studio' : (shOpen ? 'panel' : panelKey);
      panelKey = stOpen ? 'studio' : 'panel';
      sheetBody.querySelectorAll('.slider, .srow').forEach(decorateRow);
    }
    const studioBody = document.getElementById('studioBody');
    if (studioBody) {
      if (!studioBody.querySelector('[data-sens-bar]')) { panelKey = 'studio'; studioBody.insertAdjacentHTML('afterbegin', sensBarHtml()); }
      panelKey = stOpen ? 'studio' : (shOpen ? 'panel' : panelKey);
      studioBody.querySelectorAll('.slider, .srow, .tb-row').forEach(decorateRow);
      // 身体/捏脸部位面板注入“保存并归零”按钮
      if (!studioBody.querySelector('#bakeBtn') && (ST && (ST.tab === 'face' || ST.tab === 'toolbox'))) {
        const btn = document.createElement('button');
        btn.id = 'bakeBtn'; btn.type = 'button'; btn.className = 'btn primary';
        btn.textContent = '💾 保存当前调整并归零滑块（可继续累加）';
        studioBody.insertBefore(btn, studioBody.querySelector('.sens-bar') ? studioBody.querySelector('.sens-bar').nextSibling : studioBody.firstChild);
        btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); saveAndZero(); };
      }
    }
    if (sheetBody && !sheetBody.querySelector('#bakeBtnSheet')) {
      const rbtn = document.querySelector('.rail-btn.active');
      if (rbtn && rbtn.dataset.panel === 'look') {
        const btn = document.createElement('button');
        btn.id = 'bakeBtnSheet'; btn.type = 'button'; btn.className = 'btn primary';
        btn.textContent = '💾 保存当前调整并归零滑块（可继续累加）';
        sheetBody.insertBefore(btn, sheetBody.querySelector('.sens-bar') ? sheetBody.querySelector('.sens-bar').nextSibling : sheetBody.firstChild);
        btn.onclick = (e) => { e.preventDefault(); e.stopPropagation(); saveAndZero(); };
      }
    }
    const lookCam = document.getElementById('lookCam');
    if (lookCam) { lookCam.querySelectorAll('.lc-row').forEach(decorateRow); }
  }
  function bindObserver() {
    if (window._v137Obs) return;
    window._v137Obs = new MutationObserver(() => { clearTimeout(window._v137OT); window._v137OT = setTimeout(() => { try { decorateAll(); } catch (e) {} }, 30); });
    const sb = document.getElementById('sheetBody'); if (sb) window._v137Obs.observe(sb, { childList: true });
    const st = document.getElementById('studioBody'); if (st) window._v137Obs.observe(st, { childList: true });
    const lc = document.getElementById('lookCam'); if (lc) window._v137Obs.observe(lc, { childList: true });
    // 捕获按钮点击后重绘（renderPanel 动态替换 innerHTML）
    document.addEventListener('click', () => { clearTimeout(window._v137DT); window._v137DT = setTimeout(() => { try { decorateAll(); } catch (e) {} }, 60); }, true);
  }

  /* ================= 7. 保存并归零（持久化烘焙记录） ================= */
  function currentLookForSave(av) {
    let l = av && av.getLook ? av.getLook() : {};
    if (!l.region && av && av.getRegion) l.region = av.getRegion();
    return l;
  }
  function syncLookToState(av) {
    try {
      const L = window.__ling;
      const st = L && L.state ? L.state() : null;
      if (!st) return;
      const cur = currentLookForSave(av);
      st.look = Object.assign({}, st.look || {}, cur);
      if (L.save) L.save();
    } catch (e) {}
  }
  function saveAndZero() {
    const av = window.__ling && window.__ling.AV;
    if (!av || !av.partTransforms) { toast('模型还没准备好'); return; }
    const st = window.__ling.state();
    const look = currentLookForSave(av);
    const snapshot = { parts: deep(av.partTransforms || {}), nodes: deep(av.sculptNodes || {}), region: av.getRegion ? deep(av.getRegion()) : null };
    const hasPart = Object.keys(snapshot.parts).length > 0 || Object.keys(snapshot.nodes).length > 0;
    const mv = av.morphValues || {};
    const morphKeys = Object.keys(mv).filter((k) => Math.abs(Number(mv[k]) || 0) > 1e-6);
    if (!hasPart && !morphKeys.length) { toast('当前没有可保存的滑杆调整'); return; }
    try {
      if (morphKeys.length) {
        const bias = av.morphBias || (av.morphBias = {});
        morphKeys.forEach((k) => { bias[k] = clamp((Number(bias[k]) || 0) + Number(mv[k]), -3, 3); });
        morphKeys.forEach((k) => { mv[k] = 0; });
        av.applyMorphs();
      }
      if (hasPart) {
        av.applyPartSculpt();
        av.applyHairVariant();
        av._commitBakeInPlace();
        if (av.partTransforms && av.partTransforms.custom) delete av.partTransforms.custom;
      }
      // 同步状态
      st.look = Object.assign({}, st.look || {}, currentLookForSave(av));
      st.look.parts = {};
      st.look.nodes = {};
      if (hasPart) st.look.bakes = (st.look.bakes || []).concat([snapshot]);
      // 防止历史重演时把 bakes 截断
      if (window.__ling && window.__ling.save) window.__ling.save();
      if (global.refreshPanels) global.refreshPanels();
      if (ST && ST.panel && ST.panel.classList.contains('open')) ST.render();
      toast('已保存当前全部调整并归零滑块，可继续二次累加');
    } catch (e) {
      console.warn(e); toast('保存失败：' + (e && e.message ? e.message : e), true);
    }
  }

  /* ================= 8. 全局历史：撤回/恢复 + 任意节点删除后按剩余因果重算 ================= */
  const HIST = {
    base: null,
    entries: [],
    redo: [],
    last: null,
    suppress: 0,
    seq: 0,
    effects: { expr: null, action: null },
    init() {
      const av = window.__ling && window.__ling.AV;
      if (!av || !av.ready) return;
      this.base = this.snapshot();
      this.last = deep(this.base);
      this.render();
    },
    snapshot() {
      const av = window.__ling && window.__ling.AV;
      const st = window.__ling && window.__ling.state ? window.__ling.state() : {};
      let look = {};
      try { look = av && av.getLook ? av.getLook() : deep(st.look || {}); } catch (e) { look = deep(st.look || {}); }
      if (st.look && st.look.bakes && st.look.bakes.length) look.bakes = deep(st.look.bakes);
      return { look: deep(look), scene: st.scene || 'default', effects: deep(this.effects || { expr: null, action: null }) };
    },
    diff(a, b, path, out) {
      path = path || []; out = out || [];
      if (a === b) return out;
      if (typeof a !== typeof b || a === null || b === null || typeof a !== 'object') {
        out.push({ path: path.slice(), value: deep(b) });
        return out;
      }
      if (Array.isArray(a) || Array.isArray(b)) {
        if (JSON.stringify(a) !== JSON.stringify(b)) out.push({ path: path.slice(), value: deep(b) });
        return out;
      }
      const keys = {};
      Object.keys(a || {}).forEach((k) => { keys[k] = 1; });
      Object.keys(b || {}).forEach((k) => { keys[k] = 1; });
      Object.keys(keys).forEach((k) => {
        if (k === 'features') return;
        this.diff(a[k], b[k], path.concat(k), out);
      });
      return out;
    },
    setPath(obj, path, value) {
      if (!path.length) return;
      let o = obj;
      for (let i = 0; i < path.length - 1; i++) {
        const k = path[i];
        if (o[k] == null || typeof o[k] !== 'object') o[k] = typeof path[i + 1] === 'number' ? [] : {};
        o = o[k];
      }
      if (value === undefined) delete o[path[path.length - 1]];
      else o[path[path.length - 1]] = deep(value);
    },
    labelFor(changes, hint) {
      if (hint) return hint;
      const first = changes && changes[0];
      if (!first) return '参数调整';
      const p = first.path;
      if (p[0] === 'scene') return '切换场景 · ' + first.value;
      if (p[0] === 'effects' && p[1] === 'expr') return first.value ? '表情 · ' + first.value : '恢复自然表情';
      if (p[0] === 'effects' && p[1] === 'action') return first.value ? '动作 · ' + first.value : '停止动作';
      if (p[0] === 'look' && p[1] === 'parts' && p[2]) {
        const names = { face: '整脸', brow: '眉毛', lash: '睫毛', eye: '眼睛', nose: '鼻子', mouth: '嘴巴', ear: '耳朵', jaw: '下颌', cheek: '脸颊', forehead: '额头', hair: '头发', body: '身材', custom: '自定义选区' };
        return '调整 ' + (names[p[2]] || p[2]) + (p[3] ? ' · ' + p[3] : '');
      }
      if (p[0] === 'look' && p[1] === 'morph') return '表情参数 · ' + (p[2] || '');
      if (p[0] === 'look' && p[1] === 'colors') return '颜色调整';
      if (p[0] === 'look' && p[1] === 'skinAdj') return '肤色调整';
      if (p[0] === 'look' && p[1] === 'region') return '选区调整';
      if (p[0] === 'look' && p[1] === 'bakes') return '保存并归零';
      return '参数调整';
    },
    capture(hint, delay) {
      if (this.suppress || !this.base) return;
      clearTimeout(this._t);
      this._t = setTimeout(() => {
        if (this.suppress) return;
        const snap = this.snapshot();
        const changes = this.diff(this.last || this.base, snap, [], []);
        if (!changes.length) return;
        const entry = { id: 'h' + (++this.seq), time: Date.now(), label: this.labelFor(changes, hint), changes, before: deep(this.last), after: deep(snap) };
        this.entries.push(entry);
        this.redo = [];
        this.last = deep(snap);
        // 避免历史过长时拖慢：保留最近 120 步
        if (this.entries.length > 120) this.entries.splice(0, this.entries.length - 120);
        this.render();
      }, delay == null ? 80 : delay);
    },
    replay() {
      if (!this.base) return;
      const av = window.__ling && window.__ling.AV;
      const st = window.__ling && window.__ling.state ? window.__ling.state() : null;
      const target = deep(this.base);
      this.entries.forEach((en) => en.changes.forEach((ch) => this.setPath(target, ch.path, ch.value)));
      this.suppress = 1;
      const prevScene = st && st.scene;
      const prevRegion = av && av.region ? deep(av.region) : null;
      try {
        if (st) {
          st.look = Object.assign({}, st.look || {}, target.look);
          if (st.look.bakes !== undefined && (!target.look.bakes)) delete st.look.bakes;
        }
        if (av) {
          av.setLook(deep(target.look));
          av.applySkinSettings && av.applySkinSettings(st && st.ui ? st.ui.sss : false, st && st.ui ? st.ui.skinGloss : 0.55);
        }
        if (st && window.__ling && window.__ling.setScene && target.scene && target.scene !== prevScene) {
          window.__ling.setScene(target.scene);
        }
        if (window.__ling && window.__ling.save) window.__ling.save();
        // 同步面板 UI
        if (global.refreshPanels) { try { global.refreshPanels(); } catch (e) {} }
        if (ST && ST.panel && ST.panel.classList.contains('open')) { try { ST.render(); } catch (e) {} }
      } catch (e) { console.warn('history replay', e); }
      const prevLast = deep(this.last || this.base);
      const prevEff = deep(this.effects || { expr: null, action: null });
      const tEff = deep(target.effects || { expr: null, action: null });
      this.effects = tEff;
      this.last = deep(target);
      // 表情/动作效果同步：删除中间节点后恢复剩余因果链里最后一次有效表情/动作
      try {
        if (av) {
          if (tEff.expr !== prevEff.expr) {
            if (tEff.expr && av.playExpression) av.playExpression(tEff.expr);
            else {
              if (av._v137StopFace) av._v137StopFace();
              else { av.faceKey = null; }
              if (av.overlay && av.overlayFacial) av.overlay = null;
            }
          }
          if (tEff.action !== prevEff.action) {
            if (tEff.action && av.playAction) av.playAction(tEff.action);
            else if (av._v137StopAction) av._v137StopAction();
            else if (av.overlay && !av.overlayFacial) av.overlay = null;
          }
        }
      } catch (e) {}
      setTimeout(() => { this.suppress = 0; this.render(); }, 260);
    },
    undo() {
      if (!this.entries.length) { toast('没有可撤回的操作'); return; }
      const e = this.entries.pop();
      this.redo.push(e);
      this.replay();
      toast('已撤回：' + e.label);
    },
    redoOne() {
      if (!this.redo.length) { toast('没有可恢复的操作'); return; }
      const e = this.redo.pop();
      this.entries.push(e);
      this.replay();
      toast('已恢复：' + e.label);
    },
    remove(id) {
      const idx = this.entries.findIndex((e) => e.id === id);
      if (idx < 0) return;
      const [e] = this.entries.splice(idx, 1);
      this.redo = [];
      this.replay();
      toast('已删除节点「' + e.label + '」，其余操作已按顺序重算');
    },
    clear() {
      if (!this.entries.length) return;
      this.entries = []; this.redo = [];
      this.replay();
      toast('已清空全部操作记录并还原');
    },
    render() {
      const list = document.getElementById('hpList');
      const cnt = document.getElementById('hpCount');
      if (cnt) cnt.textContent = this.entries.length + ' 条';
      if (!list) return;
      if (!this.entries.length) { list.innerHTML = '<div class="kf">还没有操作记录。调滑杆、切场景、做表情或动作都会按顺序记录，可撤回、恢复或删除任意一条重算。</div>'; return; }
      list.innerHTML = this.entries.slice().reverse().map((e) => {
        const d = new Date(e.time);
        const tm = String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0') + ':' + String(d.getSeconds()).padStart(2, '0');
        return '<div class="hp-item"><span title="' + (e.label || '').replace(/"/g, '') + '">' + (e.label || '操作') + '</span><em>' + tm + '</em>' +
          '<button class="chip danger" data-hdel="' + e.id + '">删除</button></div>';
      }).join('');
    }
  };
  global.LingHistory = HIST;

  function bindHistoryUi() {
    if (document.getElementById('histFab')) return;
    const top = document.querySelector('.top-actions');
    if (top) {
      const b = document.createElement('button');
      b.className = 'icon-btn'; b.id = 'histTop'; b.title = '操作记录'; b.setAttribute('aria-label', '操作记录');
      b.innerHTML = '↶';
      b.style.fontSize = '18px';
      b.onclick = (e) => { e.preventDefault(); toggleHistPanel(); };
      top.insertBefore(b, top.firstChild);
    }
    const fab = document.createElement('button');
    fab.className = 'hist-fab'; fab.id = 'histFab'; fab.title = '操作记录（撤回/恢复/删除节点）'; fab.textContent = '↶';
    fab.onclick = (e) => { e.preventDefault(); toggleHistPanel(); };
    document.body.appendChild(fab);
    const p = document.createElement('div');
    p.id = 'histPanel';
    p.innerHTML = '<div class="hp-head"><b>操作记录</b><span id="hpCount">0 条</span><button class="chip" id="hpClose">✕</button></div>' +
      '<div class="hp-actions"><button class="btn" id="hpUndo">撤回上一步</button><button class="btn" id="hpRedo">恢复</button><button class="btn danger" id="hpClear">清空</button></div>' +
      '<div class="hp-list" id="hpList"></div>';
    document.body.appendChild(p);
    p.querySelector('#hpClose').onclick = (e) => { e.stopPropagation(); p.classList.remove('open'); };
    p.querySelector('#hpUndo').onclick = (e) => { e.stopPropagation(); HIST.undo(); };
    p.querySelector('#hpRedo').onclick = (e) => { e.stopPropagation(); HIST.redoOne(); };
    p.querySelector('#hpClear').onclick = (e) => { e.stopPropagation(); HIST.clear(); };
    p.querySelector('#hpList').addEventListener('click', (e) => {
      const b = e.target && e.target.closest ? e.target.closest('[data-hdel]') : null;
      if (!b) return;
      e.preventDefault(); e.stopPropagation();
      HIST.remove(b.dataset.hdel);
    });
    function toggleHistPanel() {
      p.classList.toggle('open');
      if (p.classList.contains('open')) HIST.render();
    }
    global.toggleHistPanel = toggleHistPanel;
  }

  function labelFromTarget(t) {
    if (!t) return '';
    if (t.id === 'bakeBtn' || t.id === 'bakeBtnSheet') return '保存当前调整并归零（可累加）';
    if (t.dataset && t.dataset.expr) return '表情 · ' + (t.textContent || t.dataset.expr).replace(/表情|眼神/g, '').trim();
    if (t.dataset && t.dataset.action) return '动作 · ' + (t.textContent || t.dataset.action).replace(/动作/g, '').trim();
    if (t.dataset && t.dataset.scene) { const lb = t.querySelector('span') || t; return '切换场景 · ' + (lb.textContent || t.dataset.scene).trim().slice(0, 10); }
    if (t.dataset && t.dataset.outfit) return '更换衣装';
    const row = t.closest ? t.closest('.slider,.srow,.lc-row,.tb-row') : null;
    const lb = row && row.querySelector('.sl-label,label');
    const lt = lb ? lb.textContent.trim() : '';
    if (t.dataset && t.dataset.part) return '部位微调 · ' + (lt || t.dataset.part);
    if (t.dataset && t.dataset.region) return '选区调整 · ' + (lt || t.dataset.region);
    if (t.dataset && t.dataset.morph) return '面容 · ' + (lt || t.dataset.morph);
    if (t.dataset && t.dataset.fine) { const id = t.dataset.fine.split(':')[0]; const ft = (global.__FINE_FEATURES || []).find((x) => x.id === id); return '五官 · ' + (ft ? ft.name : id) + ' · ' + (lt || t.dataset.fine); }
    if (t.dataset && t.dataset.sk) return '调整 · ' + (lt || t.dataset.sk);
    if (t.dataset && t.dataset.hairfx) return '发丝 · ' + (lt || t.dataset.hairfx);
    if (t.dataset && t.dataset.tb) return '工具箱 · ' + (lt || t.dataset.tb);
    if (t.dataset && t.dataset.tbo) return ' toolbox · ' + (lt || t.dataset.tbo);
    return lt ? '调整 · ' + lt : '';
  }
  function bindHistoryCapture() {
    if (window._v137HistBound) return;
    window._v137HistBound = true;
    let lastHint = '';
    document.addEventListener('change', (e) => {
      const el = e.target;
      if (!el || !/^(range|number|color|checkbox)$/.test(el.type || '') && el.tagName !== 'SELECT') return;
      if (el.hasAttribute && el.hasAttribute('data-global-sens')) return;
      const hint = labelFromTarget(el);
      if (hint) lastHint = hint;
      HIST.capture(hint, 90);
    }, true);
    document.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target.closest('button,[data-expr],[data-action],[data-scene],[data-outfit],[data-region],[data-pb]') : null;
      if (!t) return;
      if (t.id === 'histFab' || t.id === 'histTop' || t.closest('#histPanel') || t.closest('.sens-bar') || t.closest('.sl-rst')) return;
      // 打开/关闭/切换面板本身不产生历史节点
      if (t.closest('.rail, #railToggle, #sheetTabs, .sheet-tabs, .studio-tabs, .sheet-head, .studio-head')) return;
      if (t.hasAttribute('data-close') || t.hasAttribute('data-act="closeSheet"')) return;
      if (t.dataset && t.dataset.expr && HIST.effects) { HIST.effects.expr = t.dataset.expr; }
      if (t.dataset && t.dataset.action && HIST.effects) { HIST.effects.action = t.dataset.action; }
      if (t.dataset && t.dataset.act === 'expr-neutral' && HIST.effects) { HIST.effects.expr = null; }
      let hint = labelFromTarget(t);
      if (!hint && t.dataset && t.dataset.act) {
        const a = t.dataset.act;
        if (/sel-save|sel-show|sel-clear|sel-lasso|sel-shape/.test(a)) hint = '选区和套索操作';
        else if (a === 'expr-neutral') hint = '恢复自然表情';
        else if (a === 'sel-save') hint = '保存选区';
      }
      if (!hint && ST && ST.panel && ST.panel.contains(t)) {
        const sb = t.dataset && (t.dataset.sb || t.dataset.st || t.dataset.wc);
        if (sb === 'ws-anim-key') hint = '记录关键帧';
        else if (sb === 'ws-anim-play') hint = '播放关键帧';
        else if (sb === 'toggle') hint = '上色模式';
        else if (sb === 'ws-uv' || sb === 'ws-uvall' || sb === 'ws-uv-fit' || sb === 'ws-uv-restore') hint = 'UV 调整';
        else if (sb === 'ws-topo' || sb === 'ws-topo-restore' || sb === 'ws-split' || sb === 'ws-split-merge') hint = '网格编辑';
        else if (sb === 'ws-rig' || sb === 'ws-rig-clear' || sb === 'ws-rig-helper') hint = '骨骼绑定';
        else if (sb === 'ws-tex' || sb === 'ws-tex-clear') hint = '应用纹理';
      }
      if (!hint && t.closest('.toolbox, #studioBody')) {
        if (t.dataset && (t.dataset.tbAct || t.dataset.tbTool || t.dataset.tbToggle)) hint = '工具箱操作';
      }
      if (!hint) hint = t.textContent ? t.textContent.trim().slice(0, 18) : '';
      // 对会异步生效的操作多等一点
      HIST.capture(hint, 180);
    }, true);
  }

  /* ================= 9. 设备旋转跟随（未锁屏旋转时跟随，锁屏时保持） ================= */
  function initOrientationFollow() {
    let lastAngle = (screen.orientation && screen.orientation.angle) || window.orientation || 0;
    let baseAngle = lastAngle;
    const apply = () => {
      const av = window.__ling && window.__ling.AV;
      if (!av) return;
      const a = (screen.orientation && screen.orientation.angle != null) ? screen.orientation.angle : (window.orientation || 0);
      if (a === lastAngle) return;
      const d = ((a - lastAngle) * Math.PI / 180);
      lastAngle = a;
      // 仅当设备确实触发方向变化（未锁定屏幕方向）才跟随；不强制改变布局，只转镜头水平角
      av.theta = clamp((av.theta || 0) - d, -Math.PI * 4, Math.PI * 4);
      if (window.syncCamPanel) { try { window.syncCamPanel(); } catch (e) {} }
    };
    window.addEventListener('orientationchange', () => setTimeout(apply, 120));
    if (screen.orientation && screen.orientation.addEventListener) screen.orientation.addEventListener('change', () => setTimeout(apply, 120));
    window.addEventListener('resize', () => setTimeout(apply, 160));
  }

  /* ================= 10. 面板解锁：studio/sheet 打开时背景可旋转缩放 ================= */
  function bindPanelPassThrough() {
    document.addEventListener('pointerdown', (e) => {
      // 在面板外（空白 stage）交互时不要让任何残留 overlay 拦截
      const t = e.target;
      if (!t) return;
      if (t.id === 'view' || t.classList && (t.classList.contains('bg-layer') || t.id === 'stage')) {
        const av = window.__ling && window.__ling.AV;
        if (av) {
          if (av.setSelectMode && av.selectMode && !e.target.closest('canvas')) { /* keep */ }
        }
      }
    }, true);
  }


  function forceModelFixups(av) {
    if (!av) return;
    try {
      // 若启动时 patch137 晚于初次发丝贴图生成，强制换成新的无 mipmap 发丝贴图
      const oldClump = av._clumpTex, oldStrand = av._strandTex;
      if (oldClump && oldClump.image && oldClump.image.width === 1024 && !oldClump.userData_v137) { /* may be our new one */ }
      if (!oldClump || oldClump.image && oldClump.image.height === 1024 && !oldClump._isV137) {
        try { if (oldClump && oldClump.dispose) oldClump.dispose(); } catch (e) {}
        av._clumpTex = null;
      }
      if (!oldStrand || (oldStrand.image && oldStrand.image.height === 512 && !oldStrand._isV137)) {
        try { if (oldStrand && oldStrand.dispose) oldStrand.dispose(); } catch (e) {}
        av._strandTex = null;
      }
      const newClump = av.clumpTexture ? av.clumpTexture() : null;
      const newStrand = av.strandTexture ? av.strandTexture() : null;
      if (newClump) newClump._isV137 = true;
      if (newStrand) newStrand._isV137 = true;
      Object.keys(av.parts || {}).forEach((k) => {
        if (k.indexOf('hair') !== 0) return;
        const part = av.parts[k];
        if (!part || !part.scene) return;
        part.scene.traverse((o) => {
          if (!o || (!o.isMesh && !o.isSkinnedMesh)) return;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((m) => {
            if (!m || !m.userData || !m.userData.hairFx) return;
            if (!m.map) m.map = (m.name === '毛发') ? newClump : newStrand;
            if (m.map && newClump && m.map === oldClump) m.map = newClump;
            if (m.map && newStrand && m.map === oldStrand) m.map = newStrand;
            m.alphaTest = 0.08;
            m.transparent = false;
            m.depthWrite = true;
            if (m.map) { m.map.minFilter = T.LinearMipmapLinearFilter; m.map.magFilter = T.LinearFilter; m.map.generateMipmaps = true; try { m.map.anisotropy = 8; } catch (e) {} m.map.needsUpdate = true; }
            m.needsUpdate = true;
          });
        });
        fixHairPart(av, part);
      });
      // 眉睫兜底
      (av.browMeshes || []).forEach((m) => { m.visible = true; m.frustumCulled = false; m.renderOrder = 6; });
      (av.lashMeshes || []).forEach((m) => { m.visible = true; m.frustumCulled = false; m.renderOrder = 5; });
      if (av.applyHairColor) av.applyHairColor();
      if (av.applyHairFx) av.applyHairFx();
    } catch (e) { console.warn('forceModelFixups', e); }
  }

  /* ================= 10. 五官精细独立调整（眉头/眉中/眉尾、嘴角/唇峰/唇珠、内外眼角/双眼皮/卧蚕） ================= */
  global.__FINE_FEATURES = [
    { id: 'brow_inner', name: '眉头', cat: 'brow', paired: true, c: [0.0185, 1.7180, 0.098], r: [0.011, 0.008, 0.020] },
    { id: 'brow_mid', name: '眉中', cat: 'brow', paired: true, c: [0.0315, 1.7215, 0.095], r: [0.012, 0.009, 0.020] },
    { id: 'brow_tail', name: '眉尾', cat: 'brow', paired: true, c: [0.0455, 1.7175, 0.090], r: [0.011, 0.008, 0.020] },
    { id: 'mouth_corner', name: '嘴角', cat: 'mouth', paired: true, c: [0.0235, 1.6480, 0.103], r: [0.013, 0.010, 0.022] },
    { id: 'lip_peak', name: '唇峰', cat: 'mouth', paired: true, c: [0.0055, 1.6540, 0.106], r: [0.009, 0.007, 0.020] },
    { id: 'lip_tubercle', name: '唇珠', cat: 'mouth', paired: false, c: [0.0000, 1.6485, 0.109], r: [0.008, 0.007, 0.020] },
    { id: 'eye_inner', name: '内眼角', cat: 'eye', paired: true, c: [0.0205, 1.6995, 0.096], r: [0.010, 0.008, 0.020] },
    { id: 'eye_outer', name: '外眼角', cat: 'eye', paired: true, c: [0.0455, 1.7000, 0.091], r: [0.010, 0.008, 0.020] },
    { id: 'eyelid', name: '双眼皮', cat: 'eye', paired: true, c: [0.0330, 1.7065, 0.098], r: [0.014, 0.007, 0.020] },
    { id: 'aegyo_sal', name: '卧蚕', cat: 'eye', paired: true, c: [0.0330, 1.6925, 0.099], r: [0.014, 0.006, 0.020] }
  ];
  const FINE_AXES = [
    ['tx', '左右 X（mm）', -25, 25, 0.5], ['ty', '上下 Y（mm）', -25, 25, 0.5], ['tz', '前后 Z（mm）', -25, 25, 0.5],
    ['rx', '俯仰旋转 X（°）', -45, 45, 1], ['ry', '左右旋转 Y（°）', -45, 45, 1], ['rz', '平面顺逆旋转（°）', -45, 45, 1]
  ];
  if (AVProto) {
    AVProto._fineMeshes = function (cat) {
      const out = [];
      if (cat === 'brow') {
        (this.browMeshes || []).forEach((m) => { if (m && m.geometry && m.geometry.attributes && m.geometry.attributes.position) out.push(m); });
      } else {
        if (!this._fineFace || !this._fineFace.geometry || !this._fineFace.parent) {
          let found = null;
          try { found = this.modelRoot && this.modelRoot.getObjectByName('LING_头发改_001_8'); } catch (e) {}
          if (!found && this.parts && this.parts.body && this.parts.body.scene) {
            this.parts.body.scene.traverse((o) => {
              if (found || (!o.isMesh && !o.isSkinnedMesh)) return;
              const mats = Array.isArray(o.material) ? o.material : [o.material];
              if (mats.some((m) => m && m.name === '皮肤') && o.geometry && o.visible) found = o;
            });
          }
          this._fineFace = found;
        }
        if (this._fineFace && this._fineFace.geometry && this._fineFace.geometry.attributes && this._fineFace.geometry.attributes.position) out.push(this._fineFace);
        if (cat === 'eye') (this.lashMeshes || []).forEach((m) => { if (m && m.geometry && m.geometry.attributes && m.geometry.attributes.position) out.push(m); });
      }
      return out;
    };
    AVProto._stripFineDelta = function () {
      const seen = new Set();
      const strip = (o) => {
        if (!o || seen.has(o) || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        seen.add(o);
        const d = o.userData && o.userData._fineDelta;
        if (!d) return;
        const pos = o.geometry.attributes.position;
        if (d.length === pos.array.length) {
          for (let i = 0; i < d.length; i++) pos.array[i] -= d[i];
          pos.needsUpdate = true;
        }
        o.userData._fineDelta = null;
      };
      if (this._fineFace) strip(this._fineFace);
      (this.browMeshes || []).forEach(strip);
      (this.lashMeshes || []).forEach(strip);
    };
    AVProto.applyFineTune = function () {
      try { this._stripFineDelta(); } catch (e) {}
      const fine = this.fineTune || {};
      const allMeshes = [];
      const pushM = (m) => { if (m && allMeshes.indexOf(m) < 0) allMeshes.push(m); };
      ['brow', 'mouth', 'eye'].forEach((cat) => this._fineMeshes(cat).forEach(pushM));
      if (!allMeshes.length) return;
      const acc = new Map();
      allMeshes.forEach((m) => acc.set(m, new Float32Array(m.geometry.attributes.position.array.length)));
      const tmp = new T.Vector3(), q = new T.Quaternion(), eul = new T.Euler();
      global.__FINE_FEATURES.forEach((ft) => {
        const f = fine[ft.id];
        if (!f) return;
        const tx = Number(f.tx) || 0, ty = Number(f.ty) || 0, tz = Number(f.tz) || 0;
        const rx = Number(f.rx) || 0, ry = Number(f.ry) || 0, rz = Number(f.rz) || 0;
        if (!tx && !ty && !tz && !rx && !ry && !rz) return;
        const side = f.side || 'both';
        const signs = ft.paired ? (side === 'left' ? [1] : side === 'right' ? [-1] : [1, -1]) : [0];
        eul.set(rx * Math.PI / 180, ry * Math.PI / 180, rz * Math.PI / 180, 'XYZ');
        q.setFromEuler(eul);
        const meshes = this._fineMeshes(ft.cat);
        signs.forEach((sg) => {
          const cx = ft.c[0] * (ft.paired ? sg : 1), cy = ft.c[1], cz = ft.c[2];
          const rxw = ft.r[0], ryw = ft.r[1], rzw = ft.r[2];
          meshes.forEach((o) => {
            const pos = o.geometry.attributes.position;
            const a = pos.array, out = acc.get(o);
            if (!out) return;
            const isFace = (o === this._fineFace);
            for (let i = 0; i < pos.count; i++) {
              const i3 = i * 3;
              const px = a[i3], py = a[i3 + 1], pz = a[i3 + 2];
              if (isFace && pz < 0.025) continue;
              if (isFace && py < 1.585) continue;
              const dx = (px - cx) / rxw, dy = (py - cy) / ryw, dz = (pz - cz) / rzw;
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= 1) continue;
              const t0 = 1 - Math.sqrt(d2);
              const w = t0 * t0 * (3 - 2 * t0);
              if (w <= 0.001) continue;
              tmp.set(px - cx, py - cy, pz - cz).applyQuaternion(q);
              const nx = cx + tmp.x + tx / 1000;
              const ny = cy + tmp.y + ty / 1000;
              const nz = cz + tmp.z + tz / 1000;
              out[i3] += w * (nx - px);
              out[i3 + 1] += w * (ny - py);
              out[i3 + 2] += w * (nz - pz);
            }
          });
        });
      });
      allMeshes.forEach((o) => {
        const d = acc.get(o), pos = o.geometry.attributes.position;
        let max = 0;
        for (let i = 0; i < d.length; i++) { if (d[i] !== 0) { pos.array[i] += d[i]; if (Math.abs(d[i]) > max) max = Math.abs(d[i]); } }
        if (max > 0) {
          pos.needsUpdate = true;
          o.userData._fineDelta = d;
          if (o.geometry.computeBoundingBox) o.geometry.computeBoundingBox();
        } else {
          o.userData._fineDelta = null;
        }
      });
    };
    const _origApplyPartSculpt2 = AVProto.applyPartSculpt;
    AVProto.applyPartSculpt = function () {
      try { this._stripFineDelta(); } catch (e) {}
      const r = _origApplyPartSculpt2.apply(this, arguments);
      try { if (this.fineTune) this.applyFineTune(); } catch (e) {}
      return r;
    };
    const _origGetLook2 = AVProto.getLook;
    AVProto.getLook = function () {
      const l = _origGetLook2.apply(this, arguments) || {};
      l.fine = deep(this.fineTune || {});
      return l;
    };
    // 重置基准时清掉 fine 差分缓存（顶点已回到原始基准）
    const _origResetRaw2 = AVProto._resetBasesToRaw;
    if (_origResetRaw2) {
      AVProto._resetBasesToRaw = function () {
        try { if (this._fineFace) this._fineFace.userData._fineDelta = null; (this.browMeshes || []).forEach((m) => { m.userData._fineDelta = null; }); (this.lashMeshes || []).forEach((m) => { m.userData._fineDelta = null; }); } catch (e) {}
        return _origResetRaw2.apply(this, arguments);
      };
    }
  }
  global.__fineHtml = function () {
    const av = global.__ling && global.__ling.AV;
    const st = global.__ling && global.__ling.state ? global.__ling.state() : {};
    const fine = (st.look && st.look.fine) || (av && av.fineTune) || {};
    let h = '<div class="sec-title">五官精细调整 <span>每项独立 6 轴 · 可选单边/对称 · 支持独立重置与数值输入</span></div>';
    h += '<p class="hint">左右 X / 上下 Y / 前后 Z 为毫米位移；X/Y/Z 旋转与平面顺逆旋转为角度。修改后可直接在右侧/背景旋转镜头观察，自动保存到人物参数。</p>';
    global.__FINE_FEATURES.forEach((ft) => {
      const f = fine[ft.id] || {};
      h += '<div class="sec" style="margin-bottom:10px;padding:8px;border:1px solid rgba(228,196,143,.16);border-radius:12px">';
      h += '<div class="sec-title" style="margin-bottom:4px">' + ft.name + '</div>';
      if (ft.paired) {
        const sd = f.side || 'both';
        h += '<div class="srow"><label>单边 / 对称</label><select data-fine-side="' + ft.id + '">' +
          '<option value="both"' + (sd === 'both' ? ' selected' : '') + '>对称（左右一起）</option>' +
          '<option value="left"' + (sd === 'left' ? ' selected' : '') + '>仅左（+X 侧）</option>' +
          '<option value="right"' + (sd === 'right' ? ' selected' : '') + '>仅右（-X 侧）</option></select></div>';
      }
      FINE_AXES.forEach(([ax, label, mn, mx, stp]) => {
        const v = Number(f[ax]) || 0;
        h += '<div class="srow sl-row"><label>' + ft.name + ' · ' + label + '</label>' +
          '<input type="range" data-fine="' + ft.id + ':' + ax + '" data-def="0" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + v + '">' +
          '<em>' + v + '</em><button class="sl-rst" type="button" title="重置此参数">↺</button></div>';
      });
      h += '</div>';
    });
    return h;
  };
  function initFineInputs() {
    if (window._v137FineBound) return;
    window._v137FineBound = true;
    const getState = () => (global.__ling && global.__ling.state ? global.__ling.state() : null);
    document.addEventListener('input', (e) => {
      const inp = e.target && e.target.closest ? e.target.closest('[data-fine]') : null;
      if (!inp) return;
      const parts = String(inp.dataset.fine || '').split(':');
      if (parts.length !== 2) return;
      const id = parts[0], ax = parts[1];
      const st = getState(), av = global.__ling && global.__ling.AV;
      if (!st || !av) return;
      st.look = st.look || {};
      st.look.fine = st.look.fine || {};
      const f = st.look.fine[id] = Object.assign({ side: 'both' }, st.look.fine[id] || {});
      f[ax] = parseFloat(inp.value) || 0;
      av.fineTune = st.look.fine;
      av.applyFineTune();
      if (global.__ling && global.__ling.save) global.__ling.save();
    }, true);
    document.addEventListener('change', (e) => {
      const sel = e.target && e.target.closest ? e.target.closest('[data-fine-side]') : null;
      if (!sel) return;
      const id = sel.dataset.fineSide;
      const st = getState(), av = global.__ling && global.__ling.AV;
      if (!st || !av) return;
      st.look = st.look || {};
      st.look.fine = st.look.fine || {};
      const f = st.look.fine[id] = Object.assign({ side: 'both' }, st.look.fine[id] || {});
      f.side = sel.value || 'both';
      av.fineTune = st.look.fine;
      av.applyFineTune();
      if (global.__ling && global.__ling.save) global.__ling.save();
    }, true);
  }

  /* ================= 11. 画面独立面板（从设置搬到左侧边栏） ================= */
  const VIS_DEFAULT = { scale: 1, ssaa: false, aniso: 8, shadow: true, textureBoost: true, autoQuality: false, brightness: 100, contrast: 100, saturate: 100 };
  const VIS = Object.assign({}, VIS_DEFAULT);
  try { Object.assign(VIS, JSON.parse(localStorage.getItem('ling_visual_v1') || '{}')); } catch (e) {}
  function saveVis() { try { localStorage.setItem('ling_visual_v1', JSON.stringify(VIS)); } catch (e) {} }
  function applyVisualPanel() {
    const av = global.__ling && global.__ling.AV;
    if (!av || !av.renderer) return;
    try {
      const dpr = Math.min(global.devicePixelRatio || 1, 2);
      let ratio = dpr * clamp(Number(VIS.scale) || 1, 0.5, 1.6);
      if (VIS.ssaa) ratio = Math.max(ratio, 1.7);
      ratio = clamp(ratio, 0.5, 3.0);
      av.renderer.setPixelRatio(ratio);
      av.renderer.shadowMap.enabled = !!VIS.shadow;
      av.autoQuality = !!VIS.autoQuality;
      let maxAniso = 8;
      try { maxAniso = av.renderer.capabilities.getMaxAnisotropy(); } catch (e) {}
      const aniso = clamp(Math.round(Number(VIS.aniso) || 8), 1, 16);
      if (av.scene) av.scene.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        mats.forEach((m) => {
          if (!m) return;
          ['map', 'normalMap', 'emissiveMap', 'roughnessMap'].forEach((k) => {
            const tx = m[k];
            if (!tx) return;
            tx.anisotropy = Math.min(maxAniso, aniso);
            if (VIS.textureBoost) {
              tx.magFilter = T.LinearFilter;
              tx.minFilter = T.LinearMipmapLinearFilter;
              tx.generateMipmaps = true;
            }
            tx.needsUpdate = true;
          });
          if (VIS.textureBoost && m.normalMap && m.normalScale) {
            const n = 0.72;
            m.normalScale.set(n, m.normalScale.y < 0 ? -n : n);
          }
          m.needsUpdate = true;
        });
      });
      if (av.resize) av.resize();
      const cv = av.renderer.domElement;
      if (cv && cv.style) cv.style.filter = 'brightness(' + (Number(VIS.brightness) || 100) + '%) contrast(' + (Number(VIS.contrast) || 100) + '%) saturate(' + (Number(VIS.saturate) || 100) + '%)';
    } catch (e) {}
  }
  function visualPanelHtml() {
    const row = (k, label, mn, mx, st, unit) => '<div class="srow sl-row"><label>' + label + '</label>' +
      '<input type="range" data-vis="' + k + '" min="' + mn + '" max="' + mx + '" step="' + st + '" value="' + VIS[k] + '">' +
      '<em>' + VIS[k] + (unit || '') + '</em></div>';
    const sw = (k, label) => '<div class="srow"><label>' + label + '</label><div class="switch ' + (VIS[k] ? 'on' : '') + '" data-vis-toggle="' + k + '"></div></div>';
    return '<div class="vp-head"><b>画面 · 画质与渲染</b><button class="icon-btn" data-vis-close>✕</button></div>' +
      '<div class="vp-body">' +
      '<div class="sec-title">画质档位</div><div class="chips">' +
      '<button class="chip" data-vis-q="low">流畅</button><button class="chip" data-vis-q="mid">均衡</button>' +
      '<button class="chip" data-vis-q="high">高清</button><button class="chip" data-vis-q="ultra">极致</button></div>' +
      '<div class="sec-title">渲染精度与抗锯齿</div>' +
      row('scale', '渲染精度倍率', 0.5, 1.6, 0.05, '×') +
      sw('ssaa', '超采样抗锯齿（SSAA）') +
      row('aniso', '纹理各向异性', 1, 16, 1, 'x') +
      sw('shadow', '实时阴影') +
      sw('textureBoost', '模型贴图质感提升') +
      sw('autoQuality', '自动降配（帧率低时）') +
      '<div class="sec-title">画面调色</div>' +
      row('brightness', '亮度', 60, 150, 1, '%') +
      row('contrast', '对比度', 60, 150, 1, '%') +
      row('saturate', '饱和度', 0, 200, 1, '%') +
      '<div class="look-actions"><button class="btn" data-vis-reset>恢复默认画面</button></div>' +
      '<p class="hint">面板打开时不锁镜头：在面板外仍可单指旋转、双指/滚轮缩放。</p></div>';
  }
  function initVisualPanel() {
    const rail = document.getElementById('rail');
    if (!rail || document.getElementById('visualPanel')) return;
    const studioBtn = rail.querySelector('.rail-btn[data-panel="studio"]');
    const rb = document.createElement('button');
    rb.className = 'rail-btn'; rb.setAttribute('data-visual', '1'); rb.title = '画面';
    rb.innerHTML = '<span style="font-size:15px;line-height:17px">◈</span><span>画面</span>';
    if (studioBtn && studioBtn.nextSibling) rail.insertBefore(rb, studioBtn.nextSibling); else rail.appendChild(rb);
    const vp = document.createElement('div');
    vp.className = 'visual-panel'; vp.id = 'visualPanel';
    vp.innerHTML = visualPanelHtml();
    document.body.appendChild(vp);
    const rerender = () => { vp.innerHTML = visualPanelHtml(); };
    rb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); vp.classList.toggle('open'); });
    vp.addEventListener('click', (e) => {
      if (e.target.closest('[data-vis-close]')) { vp.classList.remove('open'); return; }
      if (e.target.closest('[data-vis-reset]')) { Object.assign(VIS, VIS_DEFAULT); saveVis(); rerender(); applyVisualPanel(); toast('画面已恢复默认'); return; }
      const q = e.target.closest('[data-vis-q]');
      if (q) { const av = global.__ling && global.__ling.AV; if (av && av.setQuality) av.setQuality(q.dataset.visQ); applyVisualPanel(); toast('画质 · ' + q.textContent); return; }
      const tg = e.target.closest('[data-vis-toggle]');
      if (tg) { const k = tg.dataset.visToggle; VIS[k] = !VIS[k]; tg.classList.toggle('on', VIS[k]); saveVis(); applyVisualPanel(); return; }
    });
    vp.addEventListener('input', (e) => {
      const inp = e.target.closest('[data-vis]');
      if (!inp) return;
      const k = inp.dataset.vis;
      VIS[k] = parseFloat(inp.value) || 0;
      const em = inp.closest('.srow') && inp.closest('.srow').querySelector('em');
      if (em) em.textContent = VIS[k] + (k === 'brightness' || k === 'contrast' || k === 'saturate' ? '%' : k === 'aniso' ? 'x' : '×');
      saveVis(); applyVisualPanel();
    });
    applyVisualPanel();
  }


  /* ================= 启动接线 ================= */
  function start() {
    bindCustomRangeDrag();
    bindObserver();
    bindHistoryUi();
    bindHistoryCapture();
    initOrientationFollow();
    bindPanelPassThrough();
    initFineInputs();
    // 启动完成后初始化历史基线（等待 boot 完成：轮询 ready）
    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      const av = window.__ling && window.__ling.AV;
      const bootEl = document.getElementById('boot');
      const booted = av && av.ready && (!bootEl || bootEl.classList.contains('off'));
      if (booted) {
        clearInterval(iv);
        try { forceModelFixups(av); } catch (e) {}
        /* v2.0：画面统一由 patch200 的左侧「画面」面板接管，不再初始化旧面板，避免渲染倍率/调色被二次覆盖 */
        try { if (av.fineTune) av.applyFineTune(); } catch (e) {}
        try { decorateAll(); } catch (e) {}
        try { HIST.init(); } catch (e) { console.warn('history init', e); }
        // 强制解锁任何残留世界/选区状态
        av.clampBox = null;
        if (av.setSelectMode) av.setSelectMode(false);
        const stage = document.getElementById('stage'); if (stage) stage.classList.remove('world');
        document.querySelectorAll('.bg-room,#worldHud,#joy,.joy,.qbar,.qpanel').forEach((el) => { el.style.display = 'none'; });
      } else if (tries > 300) clearInterval(iv);
    }, 200);
    // 首次加载后立即尝试一次
    setTimeout(() => { try { decorateAll(); } catch (e) {} }, 800);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', start);
  else start();
})(window);
