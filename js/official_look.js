/* 官方 v4 人物外观接入（加载于 patch137 之后、app.js 之前）
   保留完整旧版 UI / 捏脸 / 动作 / 工作室 / 世界 / AI / 音乐，只把人物本体、皮肤、眉眼、头发
   换成官方 v4 验收版本（body.glb + skin_clean + 官方眉眼甲片 + 官方发片）。 */
(function () {
  'use strict';
  const T = window.THREE;
  const Avatar = window.Avatar;
  if (!T || !Avatar) return;
  const P = Avatar.prototype;
  const TL = new T.TextureLoader();
  const V5 = window.__V5 = window.__V5 || {};
  V5.textures = {};

  function loadTex(url, cfg) {
    return new Promise((resolve) => {
      TL.load(url, (t) => {
        try {
          if (cfg) cfg(t);
        } catch (e) {}
        resolve(t);
      }, undefined, () => { console.warn('[v5] texture missing', url); resolve(null); });
    });
  }
  function loadImg(url) {
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => { console.warn('[v5] image missing', url); resolve(null); };
      img.src = url;
    });
  }

  /* ---------- 官方调色：v4 完全一致的头发 / 眼睛贴图 ---------- */
  function v4TintHair(srcCanvas) {
    const S = 2048;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    x.drawImage(srcCanvas, 0, 0, S, S);
    const id = x.getImageData(0, 0, S, S); const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = Math.max(d[i], d[i + 3]);
      const l = d[i] / 255;
      const hi = 2 + Math.pow(l, 2.4) * 36;
      d[i] = Math.min(255, 12 + hi * 0.82);
      d[i + 1] = Math.min(255, 12 + hi * 0.84);
      d[i + 2] = Math.min(255, 13 + hi * 0.9);
      d[i + 3] = a;
    }
    x.putImageData(id, 0, 0);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.flipY = false; t.needsUpdate = true;
    return t;
  }
  function recolorHair(srcCanvas, hex) {
    const col = new T.Color(hex);
    const S = 2048;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    x.drawImage(srcCanvas, 0, 0, S, S);
    const id = x.getImageData(0, 0, S, S); const d = id.data;
    for (let i = 0; i < d.length; i += 4) {
      const a = Math.max(d[i], d[i + 3]);
      const l = d[i] / 255;
      const hi = 2 + Math.pow(l, 2.4) * 36;
      d[i] = Math.min(255, 10 + hi * (0.8 + col.r * 6.5));
      d[i + 1] = Math.min(255, 10 + hi * (0.8 + col.g * 6.5));
      d[i + 2] = Math.min(255, 10 + hi * (0.8 + col.b * 6.5));
      d[i + 3] = a;
    }
    x.putImageData(id, 0, 0);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.flipY = false; t.needsUpdate = true;
    return t;
  }
  function makeEyeTex(srcCanvas, hex) {
    const S = 1024;
    const c = document.createElement('canvas'); c.width = c.height = S;
    const x = c.getContext('2d');
    x.drawImage(srcCanvas, 0, 0, S, S);
    const id = x.getImageData(0, 0, S, S); const d = id.data;
    const isDefault = !hex || /^#4d78ad$/i.test(hex);
    const col = new T.Color(hex || '#4d78ad');
    const R = Math.round(col.r * 255), G = Math.round(col.g * 255), Bl = Math.round(col.b * 255);
    for (let i = 0; i < d.length; i += 4) {
      if (d[i] > 120) {
        const l = (0.3 * d[i] + 0.6 * d[i + 1] + 0.1 * d[i + 2]) / 255;
        const t = Math.pow(l, 1.15);
        if (isDefault) {
          d[i] = Math.round(40 + 58 * t);
          d[i + 1] = Math.round(74 + 92 * t);
          d[i + 2] = Math.round(134 + 96 * t);
        } else {
          d[i] = Math.min(255, Math.round(R * (0.52 + 0.86 * t)));
          d[i + 1] = Math.min(255, Math.round(G * (0.52 + 0.86 * t)));
          d[i + 2] = Math.min(255, Math.round(Bl * (0.52 + 0.86 * t)));
        }
      }
    }
    x.putImageData(id, 0, 0);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.flipY = false; t.anisotropy = 8; t.needsUpdate = true;
    return t;
  }

  V5.ready = (async () => {
    const tex = V5.textures;
    const cfgSkin = (t) => {
      if (!t) return;
      t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.flipY = false;
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 3, 1); t.offset.set(0, 0);
      t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
      t.needsUpdate = true;
    };
    const cfgNormal = (t) => {
      if (!t) return;
      t.encoding = T.LinearEncoding; t.anisotropy = 8; t.flipY = false;
      t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(1 / 3, 1); t.offset.set(0, 0);
      t.generateMipmaps = true; t.minFilter = T.LinearMipmapLinearFilter; t.magFilter = T.LinearFilter;
      t.needsUpdate = true;
    };
    const [skinClean, skinNormal, toupi, hairImg, hair2Img, eyeA, eyeB] = await Promise.all([
      loadTex('models/official/tex/skin_clean.png', cfgSkin),
      loadTex('models/official/tex/morph/11_皮肤_N.png', cfgNormal),
      loadTex('models/official/tex/toupi_albedometal.png', (t) => { if (t) { t.encoding = T.sRGBEncoding; t.anisotropy = 8; } }),
      loadImg('models/official/tex/hair_bake_opacity.png'),
      loadImg('models/official/tex/hair2_hair_bake_opacity.png'),
      loadImg('models/official/tex/Eye_D1.png'),
      loadImg('models/official/tex/Eye_Mask_Map.png')
    ]);
    tex.skinClean = skinClean;
    tex.skinNormal = skinNormal;
    tex.toupi = toupi;
    // 官方 v4 发色贴图
    if (hairImg) {
      const c = document.createElement('canvas'); c.width = c.height = 2048; c.getContext('2d').drawImage(hairImg, 0, 0, 2048, 2048);
      tex.hairSrcCanvas = c; tex.hairV4 = v4TintHair(c);
    }
    if (hair2Img) {
      const c = document.createElement('canvas'); c.width = c.height = 2048; c.getContext('2d').drawImage(hair2Img, 0, 0, 2048, 2048);
      tex.hair2SrcCanvas = c; tex.hair2V4 = v4TintHair(c);
    }
    // 官方 v4 眼睛合成贴图
    if (eyeA && eyeB) {
      const S = 1024; const c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d');
      x.drawImage(eyeA, 0, 0, S, S); x.drawImage(eyeB, 0, 0, S, S);
      tex.eyeSrcCanvas = c; tex.eyeV4 = makeEyeTex(c, '#4d78ad');
    }
    window.__skinN = skinNormal;
    window.__skinTex = skinClean;
    window.__v5TexReady = true;
    return true;
  })();
  window.__v5TexReady = V5.ready;

  function normSkinColor(c) {
    if (!c) return '#d2a480';
    const s = String(c).trim().toLowerCase();
    if (s === '#ffffff' || s === '#fff' || s === 'white') return '#d2a480';
    return c;
  }

  /* ---------- 材质：官方眉眼 / 皮肤 / 头发 ---------- */
  function applyOfficialBodyMaterials(av, scene) {
    if (!scene) return;
    const tex = V5.textures;
    scene.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      const next = mats.map((m) => {
        if (!m) return m;
        const nm = m.name || '';
        if (nm === '皮肤') {
          if (window.__skinTex) m.map = window.__skinTex; else if (tex.skinClean) m.map = tex.skinClean;
          m.normalMap = tex.skinNormal || null;
          m.normalScale = new T.Vector2(0.42, 0.42);
          m.roughnessMap = null; m.metalnessMap = null; m.aoMap = null; m.alphaMap = null;
          m.roughness = 0.88; m.metalness = 0; m.clearcoat = 0; m.sheen = 0; m.envMapIntensity = 0;
          m.color.set(normSkinColor(av.colors && av.colors.skin));
          m.transparent = false; m.opacity = 1; m.depthWrite = true; m.alphaTest = 0;
          m.side = T.DoubleSide;
          m.needsUpdate = true;
          return m;
        }
        if (/^eyes$/i.test(nm)) {
          const em = new T.MeshStandardMaterial({
            name: 'eyes',
            map: (window.__eyeTex || tex.eyeV4 || m.map || null),
            color: 0xffffff, roughness: 0.22, metalness: 0, envMapIntensity: 0.9,
            side: T.DoubleSide, transparent: false, depthWrite: true
          });
          em.fog = false;
          if (em.map) { em.map.encoding = T.sRGBEncoding; em.map.anisotropy = 8; }
          return em;
        }
        if (/eyebrow|brow/i.test(nm)) {
          const bm = new T.MeshStandardMaterial({
            name: nm,
            map: prepAtlas(m.map),
            color: new T.Color((av.colors && av.colors.brow) || '#17120f'),
            alphaTest: 0.28, transparent: false, depthWrite: true, depthTest: true,
            roughness: 0.72, metalness: 0, side: T.DoubleSide
          });
          bm.fog = false;
          return bm;
        }
        if (/^jiemao$|lash/i.test(nm)) {
          const lm = new T.MeshStandardMaterial({
            name: nm,
            map: prepAtlas(m.map),
            color: new T.Color((av.colors && av.colors.lash) || '#1a1614'),
            alphaTest: 0.25, transparent: false, depthWrite: true, depthTest: true,
            roughness: 0.82, metalness: 0, side: T.DoubleSide
          });
          lm.fog = false;
          return lm;
        }
        if (nm === '透明') {
          m.transparent = true; m.opacity = 0.04; m.depthWrite = false; m.side = T.DoubleSide;
          m.needsUpdate = true;
        }
        if (m.map) { m.map.encoding = T.sRGBEncoding; m.map.anisotropy = 8; }
        return m;
      });
      o.material = Array.isArray(o.material) ? next : next[0];
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = true;
      if (o.renderOrder < 0) o.renderOrder = 0;
    });
  }
  function prepAtlas(map) {
    if (!map) return null;
    map.generateMipmaps = true;
    map.minFilter = T.LinearMipmapLinearFilter;
    map.magFilter = T.LinearFilter;
    map.wrapS = map.wrapT = T.ClampToEdgeWrapping;
    map.anisotropy = 8;
    map.encoding = T.sRGBEncoding;
    map.needsUpdate = true;
    return map;
  }

  /* fitFaceCards：不再重建程序化眉毛/睫毛（旧版丑眉根因），直接沿用官方甲片 */
  P.fitFaceCards = function () {
    const skins = this._prepSkin || [];
    let best = null, bestN = -1;
    skins.forEach((m) => {
      if (!m || !m.geometry || !m.geometry.attributes.position) return;
      const n = m.geometry.attributes.position.count;
      if (n > bestN) { bestN = n; best = m; }
    });
    this._faceSkinMesh = best;
    if (!this.browMeshes) this.browMeshes = (this._prepBrows || []).slice();
    if (!this.lashMeshes) this.lashMeshes = (this._prepLashes || []).slice();
  };

  // 在原始 prepare 之后套用官方材质（保留 skinU 肤色滤镜 / 所有骨骼与捏脸基础数据）
  const origPrepare = P.prepare;
  P.prepare = function (scene, kind) {
    if (kind === 'body') {
      this._prepSkin = []; this._prepBrows = []; this._prepLashes = []; this.browMeshes = []; this.lashMeshes = [];
      this.morphMeshes = []; this.morphNames = new Set();
    }
    const packed = origPrepare.call(this, scene, kind);
    try {
      if (kind === 'body') applyOfficialBodyMaterials(this, scene);
      if (kind === 'hair') this.applyHairColor();
    } catch (e) { console.warn('[v5] prepare post', e); }
    return packed;
  };

  /* ---------- 官方 v4 头发 ---------- */
  function hairMatsFor(av) {
    const tex = V5.textures;
    const c = (av.colors && av.colors.hair) || '#14100e';
    const col = new T.Color(c);
    const dark = (col.r + col.g + col.b) < 0.10;
    const key = String(c).toLowerCase();
    let strandMap, strandColor, hair2Map, hair2Color = 0xffffff;
    if (dark && tex.hairV4) { strandMap = tex.hairV4; strandColor = 0xb4b4b4; }
    else if (tex.hairSrcCanvas) { strandMap = getRecolored(c, false); strandColor = 0xffffff; }
    else { strandMap = tex.hairV4; strandColor = 0xb4b4b4; }
    if (dark && tex.hair2V4) hair2Map = tex.hair2V4;
    else if (tex.hair2SrcCanvas) hair2Map = getRecolored(c, true);
    else hair2Map = tex.hair2V4;
    return {
      strand: new T.MeshStandardMaterial({ name: '毛发', map: strandMap, color: strandColor, transparent: false, alphaTest: 0.035, side: T.DoubleSide, roughness: 0.92, metalness: 0, envMapIntensity: 0, fog: false }),
      toupi: new T.MeshStandardMaterial({ name: 'Material_001', map: tex.toupi || null, color: 0x1a1715, roughness: 0.85, metalness: 0, side: T.DoubleSide, fog: false }),
      underlay: new T.MeshStandardMaterial({ name: '头皮_2', map: null, color: 0x1f1b18, roughness: 0.92, metalness: 0, transparent: false, side: T.DoubleSide, fog: false }),
      hair2: new T.MeshStandardMaterial({ name: '偏分刺猬头', map: hair2Map, color: hair2Color, transparent: false, alphaTest: 0.10, side: T.DoubleSide, roughness: 0.55, metalness: 0.05, envMapIntensity: 0, fog: false }),
      cap: new T.MeshStandardMaterial({ name: 'v5_cap', color: 0x241b15, roughness: 0.95, metalness: 0, side: T.DoubleSide, fog: false })
    };
  }
  function getRecolored(hex, is2) {
    const tex = V5.textures;
    const cache = tex._recolor || (tex._recolor = {});
    const k = (is2 ? '2_' : '1_') + hex;
    if (!cache[k]) {
      const src = is2 ? tex.hair2SrcCanvas : tex.hairSrcCanvas;
      cache[k] = recolorHair(src, hex);
    }
    return cache[k];
  }
  function styleOfficialHair(av) {
    const key = av.currentHair || 'hair1';
    const p = av.parts && av.parts[key];
    if (!p || !p.scene) return;
    const mats = hairMatsFor(av);
    const isHair2 = key !== 'hair1';
    // 密度滑杆：只改官方发片 alpha 阈值（越密阈值越低）
    const d = Math.max(0.4, Math.min(2.6, Number((av.hairFx && av.hairFx.density) != null ? av.hairFx.density : 1)));
    mats.strand.alphaTest = Math.max(0.012, Math.min(0.14, 0.05 / Math.sqrt(d)));
    if (isHair2) mats.hair2.alphaTest = Math.max(0.04, Math.min(0.2, 0.12 / Math.sqrt(d)));
    p.scene.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      if (o.userData && o.userData.__v5Cap) return;
      const ms = Array.isArray(o.material) ? o.material : [o.material];
      const out = ms.map((m) => {
        const nm = (m && m.name) || '';
        if (isHair2) {
          if (nm === '偏分刺猬头' || (m && m.userData && m.userData.hairFx) || nm === '毛发') { o.visible = true; return mats.hair2; }
          if (/头皮|scalp|underlay/i.test(nm) || nm === 'Material_001' || nm === 'hair_underlay_dark') { o.visible = true; return mats.underlay; }
          return m;
        }
        if (nm === 'Material_001') { o.visible = true; return mats.toupi; }
        if (/头皮|scalp|underlay/i.test(nm)) { o.visible = true; return mats.underlay; }
        if (nm === '毛发' || (m && m.userData && m.userData.hairFx)) { o.visible = true; return mats.strand; }
        return m;
      });
      o.material = Array.isArray(o.material) ? out : out[0];
      o.frustumCulled = false;
      o.castShadow = true;
      o.receiveShadow = false;
      if (o.renderOrder < 1) o.renderOrder = 1;
    });
    if (!isHair2) {
      if (!p.scene.userData.__v5HairAdj) {
        p.scene.position.y += 0.006;
        p.scene.scale.set(1.035, 1.0, 1.035);
        p.scene.userData.__v5HairAdj = true;
      }
      if (!p.scene.userData.__v5CapAdded) {
        p.scene.userData.__v5CapAdded = true;
        const cap = new T.Mesh(new T.SphereGeometry(0.090, 32, 20, 0, Math.PI * 2, 0, Math.PI / 2), mats.cap);
        cap.scale.set(0.92, 0.86, 0.94);
        cap.position.set(0, 1.738, -0.006);
        cap.userData.__v5Cap = true;
        cap.castShadow = true;
        cap.frustumCulled = false;
        cap.renderOrder = 0;
        p.scene.add(cap);
      }
    }
  }

  P.applyHairColor = function () {
    depthFind(this, 'hairMeshes');
    const k = this.currentHair || 'hair1';
    const p = this.parts && this.parts[k];
    if (!p || !p.scene) return;
    // 让官方发片先回到原始顶点，再由现有 applyHairVariant 做造型
    try { styleOfficialHair(this); } catch (e) { console.warn('[v5] hair', e); }
    // 眉睫颜色（保留旧版颜色面板）
    const browCol = new T.Color((this.colors && this.colors.brow) || '#17120f');
    const lashCol = new T.Color((this.colors && this.colors.lash) || '#1a1614');
    (this.browMeshes || []).forEach((m) => { const mat = m.material; if (mat) { mat.color.copy(browCol); mat.needsUpdate = true; } });
    (this.lashMeshes || []).forEach((m) => { const mat = m.material; if (mat) { mat.color.copy(lashCol); mat.needsUpdate = true; } });
  };
  P.applyHairFx = function () { depthFind(this, 'hairFxm'); const k = this.currentHair || 'hair1'; const p = this.parts && this.parts[k]; if (p) { try { styleOfficialHair(this); } catch (e) {} } };
  function depthFind(av, tag) {
    // 兼容占位
    if (tag === 'hairMeshes') av._v5HairStyled = true;
  }

  /* ---------- 肤色 / 眼色 ---------- */
  P.applySkinColor = function () {
    const c = normSkinColor(this.colors && this.colors.skin);
    const col = new T.Color(c);
    this.eachMaterial(this.body, (m) => {
      const n = (m.name || '').toLowerCase();
      if (n.indexOf('皮肤') >= 0 || n.indexOf('skin') >= 0) {
        m.color.copy(col);
        m.needsUpdate = true;
      }
    });
    try { this.applySkinGrade(); } catch (e) {}
  };
  P.buildIris = function () { this.irisNodes = []; this._irisBase = []; };
  P.paintIris = function () {};
  P.applyEyeColor = function () {
    if (!V5.textures.eyeSrcCanvas) return;
    const c = (this.colors && this.colors.eye) || '#4d78ad';
    const cache = V5.textures._eyeCache || (V5.textures._eyeCache = {});
    const key = String(c).toLowerCase();
    if (!cache[key]) cache[key] = makeEyeTex(V5.textures.eyeSrcCanvas, key);
    const t = cache[key];
    window.__eyeTex = t;
    this.eachMaterial(this.body, (m) => {
      if (/^eyes$/i.test(m.name || '')) {
        m.map = t; m.color.set(0xffffff); m.roughness = 0.22; m.metalness = 0; m.needsUpdate = true;
      }
    });
  };
  P.applyHairFx = P.applyHairFx;
  P.applySkinSettings = function (sss, gloss) {
    const on = !!sss;
    const g = Math.max(0, Math.min(1, Number(gloss) || 0));
    this.eachMaterial(this.body, (m) => {
      const n = (m.name || '').toLowerCase();
      if (n.indexOf('皮肤') >= 0 || n.indexOf('skin') >= 0) {
        if (m.isMeshPhysicalMaterial) {
          m.clearcoat = on ? g : 0;
          m.clearcoatRoughness = on ? 0.22 : 0.5;
          m.sheen = on ? Math.min(0.35, g * 0.3) : 0;
          m.roughness = on ? Math.max(0.36, 0.86 - g * 0.42) : 0.88;
        }
        m.needsUpdate = true;
      }
    });
    this.sssEnabled = on; this.skinGloss = g;
  };

  /* ---------- 加载主体：body.glb（官方 v4 验收文件） ---------- */
  P.loadBody = async function () {
    try { await window.__v5TexReady; } catch (e) {}
    this.progress(0.05, '读取官方 body.glb…');
    const body = await this.ensurePart('body', 'models/orig/body.glb', 'body', true);
    if (!body) throw new Error('官方 body.glb 未打包或读取失败');
    this.body = body;
    window.__body = body; window.__bodyLegacy = body;
    // 官方 body 的腹股沟皮肤会穿出官方裤装（v4 用固定机位遮住，旧版自由镜头会露馅）：把裤内区域压回裤内
    try {
      body.scene.traverse((o) => {
        if (!o.isMesh || !o.material || o.material.name !== '皮肤' || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        const pos = o.geometry.attributes.position;
        for (let i = 0; i < pos.count; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          if (!isFinite(x) || !isFinite(y) || !isFinite(z) || Math.abs(x) > 5 || Math.abs(y) > 5 || Math.abs(z) > 5) continue;
          if (Math.abs(x) < 0.085 && y > 0.80 && y < 1.10 && z > 0.045) pos.setZ(i, 0.035 + (z - 0.035) * 0.10);
          // 裤内臀部/后腰皮肤：下蹲、坐姿等大角度动作时裤皮蒙皮差异会穿出，向内收 35%
          if (Math.abs(x) < 0.20 && y > 0.82 && y < 1.10 && z < -0.05) {
            const k = Math.min(1, (0.20 - Math.abs(x)) / 0.05) * Math.min(1, (y - 0.82) / 0.04) * Math.min(1, (1.10 - y) / 0.04);
            pos.setZ(i, z + (z + 0.04) * 0.40 * k);
          }
          // 裤内大腿皮肤：深坐/抬腿时同样收回一点
          if (y > 0.44 && y < 0.86 && Math.abs(x) > 0.02 && Math.abs(x) < 0.22) {
            const cx = x >= 0 ? 0.105 : -0.105;
            const w = Math.min(1, (Math.abs(x) - 0.02) / 0.03) * Math.min(1, (0.22 - Math.abs(x)) / 0.03) * Math.min(1, (y - 0.44) / 0.05) * Math.min(1, (0.86 - y) / 0.05);
            pos.setX(i, x + (x - cx) * 0.16 * w);
            pos.setZ(i, z * (1 - 0.16 * w));
          }
        }
        pos.needsUpdate = true;
        if (o.geometry.computeBoundingBox) o.geometry.computeBoundingBox();
        if (o.geometry.computeBoundingSphere) o.geometry.computeBoundingSphere();
      });
    } catch (e) { console.warn('[v5] tame region', e); }
    this.progress(0.35, '校准身高与脚底…');
    this.modelRoot.updateMatrixWorld(true);
    let box = this.skinnedBox(body.scene);
    let size = box.getSize(new T.Vector3());
    this.log('官方 body.glb 身高 ' + size.y.toFixed(4) + 'm');
    if (size.y > 0 && (size.y < 1.15 || size.y > 2.35)) {
      const scale = 1.72 / size.y;
      this.modelRoot.scale.multiplyScalar(scale);
      this.modelRoot.updateMatrixWorld(true);
      box = this.skinnedBox(body.scene);
    }
    this.modelRoot.position.y -= box.min.y;
    this.modelRoot.updateMatrixWorld(true);
    this._rootBaseScale = this.modelRoot.scale.clone();
    this._rootBasePos = this.modelRoot.position.clone();
    this.morphNames = new Set();

    this.progress(0.5, '装载官方发型与衣装…');
    await this.setHair(this.currentHair, true);
    await this.setOutfit(this.currentOutfit, true);
    window.__shirt = this.parts['cloth_shirt']; window.__pants = this.parts['cloth_pants'];
    window.__shoes = this.parts['cloth_sneakers_socks'] || this.parts['cloth_boots'];
    window.__hair = this.parts[this.currentHair];
    this.progress(0.82, '读取官方待机动画…');
    await this.playBase('idle');
    this.progress(0.95, '初始化捏脸…');
    try { this.initPartSculpt(); this.applyPartSculpt(); } catch (e) { console.warn('[v5] sculpt init', e); }
    try { if (this._captureRawBases) this._captureRawBases(); } catch (e) {}
    this.modelRoot.traverse((o) => {
      if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; }
    });
    this.applyEyeColor();
    this.applySkinColor();
    this.ready = true;
    this.progress(1, '就绪');
    this.log('奈岐 就绪（官方 v4 人物）· 骨骼 ' + Object.keys(body.bones).length);
    return true;
  };

  // 换装后同步官方包别名
  const origSetOutfit = P.setOutfit;
  P.setOutfit = async function (ids, force) {
    const r = await origSetOutfit.apply(this, arguments);
    try {
      window.__shirt = this.parts['cloth_shirt']; window.__pants = this.parts['cloth_pants'];
      const sh = this.currentOutfit || [];
      window.__shoes = this.parts['cloth_' + sh[sh.length - 1]] || this.parts['cloth_sneakers_socks'] || this.parts['cloth_boots'];
      this.outfitIds().forEach((id) => {
        const p = this.parts['cloth_' + id];
        if (p && p.scene) p.scene.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
      });
    } catch (e) {}
    return r;
  };

  // 官方 body.glb 没有自带 morph target：旧版「面容」18 组滑杆用区域权重几何变形兜底（皮肤 + 衣装同步）
  const origApplyMorphs = P.applyMorphs;
  function fallbackMorphs(av) {
    const pairs = (window.AVATAR_CATALOG && window.AVATAR_CATALOG.MORPH_PAIRS) || [];
    const vals = {};
    let active = false;
    pairs.forEach((pair) => {
      let v = (Number(av.morphValues && av.morphValues[pair.key]) || 0) + (Number(av.morphBias && av.morphBias[pair.key]) || 0);
      v = Math.max(-1.6, Math.min(1.6, v));
      vals[pair.key] = v;
      if (Math.abs(v) > 0.0005 && pair.key !== 'pupil') active = true;
    });
    const skinMeshes = [], clothMeshes = [];
    if (av.body && av.body.scene) av.body.scene.traverse((o) => {
      if (!o.isMesh || !o.material || o.material.name !== '皮肤' || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
      skinMeshes.push(o);
    });
    Object.keys(av.parts || {}).forEach((k) => {
      if (!/^cloth_/.test(k)) return;
      const sc = av.parts[k] && av.parts[k].scene;
      if (!sc || !sc.traverse) return;
      sc.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position && o.geometry.attributes.position.count > 24) clothMeshes.push(o); });
    });
    const all = skinMeshes.concat(clothMeshes);
    // 缓存：参数未变则跳过，避免每帧重写数万顶点/重传缓冲
    const key = pairs.map((pair) => vals[pair.key].toFixed(4)).join('|') + ':' + all.length + ':' + (av.body && av.body.scene ? av.body.scene.uuid : '');
    if (window.__v5MorphKey === key) return;
    window.__v5MorphKey = key;
    const sstep = (t) => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
    const band = (v, a, b, f) => { const e = Math.max(1e-5, (b - a) * f); return sstep((v - a) / e) * sstep((b - v) / e); };
    all.forEach((mesh) => {
      const pos = mesh.geometry.attributes.position, n = pos.count;
      // 必须通过 getX/setXYZ 访问：官方 GLB 的 position 是交错 BufferAttribute，直接改 .array 会破坏法线/权重
      const old = mesh.userData._v5MorphDelta;
      if (old && old.length === n * 3) {
        for (let i = 0; i < n; i++) {
          const i3 = i * 3;
          if (old[i3] || old[i3 + 1] || old[i3 + 2]) pos.setXYZ(i, pos.getX(i) - old[i3], pos.getY(i) - old[i3 + 1], pos.getZ(i) - old[i3 + 2]);
        }
      }
      mesh.userData._v5MorphDelta = null;
      if (!active) { pos.needsUpdate = true; return; }
      const isSkin = skinMeshes.indexOf(mesh) >= 0;
      const delta = new Float32Array(n * 3);
      let touched = false;
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        if (!isFinite(x) || !isFinite(y) || !isFinite(z) || Math.abs(x) > 5 || Math.abs(y) > 5 || Math.abs(z) > 5) continue;
        const ax = Math.abs(x), sx = x >= 0 ? 1 : -1;
        let dx = 0, dy = 0, dz = 0;
        if (isSkin && y > 1.55 && y < 1.84) {
          const front = sstep((z + 0.02) / 0.055);
          if (front > 0.001) {
            let v, w;
            v = vals.faceW; if (v) { w = band(y, 1.57, 1.79, 0.16) * front * sstep((ax - 0.01) / 0.025); dx += x * 0.070 * v * w; }
            v = vals.jaw; if (v) { w = band(y, 1.582, 1.658, 0.28) * front * sstep((ax - 0.012) / 0.022); dy += 0.007 * v * w; dx += sx * 0.003 * v * w; }
            v = vals.chin; if (v) { w = band(y, 1.568, 1.622, 0.32) * sstep((z - 0.012) / 0.03) * sstep((0.042 - ax) / 0.022); dy -= 0.010 * v * w; dz += 0.004 * v * w; }
            v = vals.cheek; if (v) { w = band(y, 1.615, 1.686, 0.32) * sstep((z - 0.008) / 0.04) * sstep((ax - 0.014) / 0.022) * sstep((0.076 - ax) / 0.02); dx += x * 0.085 * v * w; dz += 0.003 * v * w; }
            v = vals.forehead; if (v) { w = band(y, 1.725, 1.805, 0.22) * sstep((z + 0.008) / 0.03); dy += 0.008 * v * w; }
            v = vals.bridge; if (v) { w = band(y, 1.655, 1.728, 0.25) * sstep((z - 0.055) / 0.022) * sstep((0.024 - ax) / 0.014); dz += 0.010 * v * w; }
            v = vals.noseWing; if (v) { w = band(y, 1.628, 1.672, 0.3) * sstep((z - 0.05) / 0.022) * sstep((ax - 0.007) / 0.008) * sstep((0.039 - ax) / 0.014); dx += sx * 0.008 * v * w; dz += 0.002 * v * w; }
            v = vals.nosePos; if (v) { w = band(y, 1.622, 1.738, 0.16) * sstep((z - 0.05) / 0.022) * sstep((0.038 - ax) / 0.016); dy += 0.010 * v * w; }
            v = vals.lipUp; if (v) { w = band(y, 1.602, 1.632, 0.35) * sstep((z - 0.05) / 0.022) * sstep((0.038 - ax) / 0.014); dy += 0.004 * v * w; dz += 0.006 * v * w; }
            v = vals.lipLow; if (v) { w = band(y, 1.58, 1.614, 0.35) * sstep((z - 0.045) / 0.022) * sstep((0.036 - ax) / 0.014); dy -= 0.004 * v * w; dz += 0.006 * v * w; }
          }
        }
        if (y > 0.42 && y < 1.56) {
          let v, w;
          v = vals.chest; if (v && z > 0.0 && ax < 0.24) { w = band(y, 1.22, 1.47, 0.22) * sstep((0.24 - ax) / 0.08) * sstep(z / 0.06); dz += 0.012 * v * w; }
          v = vals.chestW; if (v && ax < 0.34) { w = band(y, 1.24, 1.50, 0.22) * sstep((0.34 - ax) / 0.08); dx += x * 0.055 * v * w; }
          v = vals.back; if (v && z < 0.03 && ax < 0.26) { w = band(y, 1.12, 1.47, 0.22) * sstep((0.26 - ax) / 0.08) * sstep(-z / 0.06); dz -= 0.012 * v * w; }
          v = vals.waist; if (v && ax < 0.25) { w = band(y, 0.99, 1.23, 0.24) * sstep((0.25 - ax) / 0.05); dx += x * 0.060 * v * w; dz += z * 0.045 * v * w; }
          v = vals.hip; if (v && ax < 0.26) { w = band(y, 0.85, 1.07, 0.22) * sstep((0.26 - ax) / 0.05); dx += x * 0.065 * v * w; dz += z * 0.045 * v * w; }
          v = vals.arm; if (v && ax > 0.17 && y > 0.92) { const cx = sx * 0.275; w = band(y, 0.92, 1.50, 0.12) * sstep((ax - 0.17) / 0.04); dx += (x - cx) * 0.45 * v * w; dz += (z - 0.015) * 0.30 * v * w; }
          v = vals.thigh; if (v && y < 0.93 && ax > 0.012) { const cx = sx * 0.105; w = band(y, 0.46, 0.93, 0.14) * sstep((ax - 0.012) / 0.03); dx += (x - cx) * 0.42 * v * w; dz += z * 0.28 * v * w; }
        }
        const mag = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (mag > 1e-6) {
          if (mag > 0.055) { const k = 0.055 / mag; dx *= k; dy *= k; dz *= k; }
          delta[i3] = dx; delta[i3 + 1] = dy; delta[i3 + 2] = dz;
          pos.setXYZ(i, x + dx, y + dy, z + dz);
          touched = true;
        }
      }
      mesh.userData._v5MorphDelta = touched ? delta : null;
      pos.needsUpdate = true;
      if (mesh.geometry.computeBoundingBox) mesh.geometry.computeBoundingBox();
    });
  }
  P.applyMorphs = function () {
    if (this.morphNames && this.morphNames.size) {
      try { origApplyMorphs.apply(this, arguments); } catch (e) {}
      return;
    }
    try { fallbackMorphs(this); } catch (e) { console.warn('[v5] morph fallback', e); }
  };

  V5.applyOfficialBodyMaterials = applyOfficialBodyMaterials;
  V5.normSkinColor = normSkinColor;
  V5.styleOfficialHair = styleOfficialHair;
  console.log('[v5] official look layer ready');
})();