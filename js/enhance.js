/* js/enhance.js */
/* ============================================================================
 * enhance.js v2 — 屋中男友 优化补丁（加载于所有模块之后）
 *  1. 私处：恢复官方原始几何（去掉压平）、长度/均匀缩放走骨骼，粗度按根/中/端三段
 *     用顶点位置 smoothstep 渐变（曲面过渡），龟头独立大小，睾丸大小/下垂
 *  2. 阴毛：贴合阴阜皮肤的贴图毛片（直毛/卷毛/密度/毛色可调），不再是满身钉子
 *  3. 私处独立染色：阴茎 / 龟头 / 乳头 用顶点色叠加，不跟随全身肤色
 *  4. 后庭：可调洞口 / 松紧 / 褶皱贴片（穿下装自动隐藏）
 *  5. 衣物：程序化黑色细绳三角内裤（带鼓包）+ 狼耳 / 圣诞帽 / 魅魔角尾 / 黑丝
 *  6. 头发：每帧把身体骨骼姿态同步到头发骨架（彻底绑定）；新增 3 款独立发型
 *  7. 动作：完整播放长动作；表情片段自动走表情通道；不做全身强制复位
 *  8. UI：滑杆旁数字输入框统一双向同步；私处颜色/阴毛样式委托处理
 * ========================================================================== */
(function () {
  'use strict';
  const T = window.THREE;
  const Avatar = window.Avatar;
  const CAT = window.AVATAR_CATALOG;
  if (!T || !Avatar || !CAT) return;
  const P = Avatar.prototype;

  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const num = (v, d) => { v = Number(v); return isFinite(v) ? v : d; };
  const smoothstep = (a, b, x) => { const t = clamp((x - a) / (b - a || 1e-6), 0, 1); return t * t * (3 - 2 * t); };
  const mulberry32 = (a) => function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };

  const SHAFT = ['c_root_x_001', 'c_root_x_002', 'c_root_x_003'];
  const TUCK_PANTS = 0.18;
  const TUCK_BRIEFS = 0.40;
  const colorOf = (hex) => { try { return new T.Color(hex || '#ffffff'); } catch (e) { return new T.Color(0xffffff); } };

  /* ========================================================================
   * 0. 绑定姿态工具
   * ====================================================================== */
  function withRestPose(av, fn) {
    if (!av.body) return;
    const restore = [];
    Object.keys(av.body.bones).forEach((n) => {
      const b = av.body.bones[n], base = av.body.base[n];
      if (!b || !base) return;
      restore.push([b, b.quaternion.clone(), b.position.clone(), b.scale.clone()]);
      b.quaternion.copy(base.q); b.position.copy(base.p); b.scale.set(base.s.x, base.s.y, base.s.z);
    });
    av.modelRoot.updateMatrixWorld(true);
    try { fn(); } finally {
      restore.forEach(([b, q, p, s]) => { b.quaternion.copy(q); b.position.copy(p); b.scale.copy(s); });
      av.modelRoot.updateMatrixWorld(true);
    }
  }
  function attachRestWorld(av, boneName, obj) {
    const bone = av.body && av.body.bones[boneName];
    if (!bone) return false;
    withRestPose(av, () => {
      const inv = new T.Matrix4().copy(bone.matrixWorld).invert();
      obj.applyMatrix4(inv);
      bone.add(obj);
    });
    return true;
  }
  function attachRestWorldToPelvis(av, obj) { return attachRestWorld(av, 'pelvis', obj); }

  /* ========================================================================
   * 1. 私处顶点区域 / 长度与粗度
   * ====================================================================== */
  function findSkinMesh(av) {
    let best = null;
    if (!av.body || !av.body.scene) return null;
    av.body.scene.traverse((o) => {
      if (best) return;
      if ((o.isSkinnedMesh || o.isMesh) && o.material && o.material.name === '皮肤' && o.geometry && o.geometry.attributes && o.geometry.attributes.position) best = o;
    });
    return best;
  }
  function cyAt(z) {
    // 阴茎中心线（由官方 body.glb 顶点统计得到）：z -> y
    const pts = [[0.06, 0.982], [0.10, 0.983], [0.14, 0.992], [0.18, 1.015], [0.21, 1.041], [0.26, 1.052]];
    if (z <= pts[0][0]) return pts[0][1];
    for (let i = 1; i < pts.length; i++) {
      if (z <= pts[i][0]) { const a = pts[i - 1], b = pts[i]; const t = (z - a[0]) / (b[0] - a[0]); return a[1] + (b[1] - a[1]) * t; }
    }
    return pts[pts.length - 1][1];
  }
  const uOfZ = (z) => clamp((z - 0.112) / (0.245 - 0.112), 0, 1);

  function initPrivate(av) {
    const mesh = findSkinMesh(av);
    if (!mesh) return;
    if (av.__priv && av.__priv.mesh === mesh) return;
    const g = mesh.geometry, pos = g.attributes.position, nor = g.attributes.normal;
    if (!pos) return;
    const n = pos.count;
    // position 也可能是交错缓冲，必须逐顶点取值（pos.array.slice() 会把整个交错缓冲拷进来）
    const basePos = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { basePos[i * 3] = pos.getX(i); basePos[i * 3 + 1] = pos.getY(i); basePos[i * 3 + 2] = pos.getZ(i); }
    const sk = mesh.skeleton;
    const names = sk && sk.bones ? sk.bones.map((b) => b.name) : [];
    const idx = SHAFT.map((nm) => names.indexOf(nm));
    const skinIndex = g.attributes.skinIndex, skinWeight = g.attributes.skinWeight;
    const penis = [], glans = [], balls = [], nipples = [];
    const NL = [0.053, 1.437, 0.128], NR = [-0.053, 1.437, 0.128];
    for (let i = 0; i < n; i++) {
      const x = basePos[i * 3], y = basePos[i * 3 + 1], z = basePos[i * 3 + 2];
      let ws = 0, w3 = 0;
      if (skinIndex && skinWeight && idx[0] >= 0) {
        // 注意：body.glb 的 skinIndex/skinWeight 是交错缓冲（InterleavedBufferAttribute），
        // 必须用 getX/getY/getZ/getW 读取，直接取 .array[i*4+k] 会读到别的属性字节。
        const si = [skinIndex.getX(i), skinIndex.getY(i), skinIndex.getZ(i), skinIndex.getW(i)];
        const sw = [skinWeight.getX(i), skinWeight.getY(i), skinWeight.getZ(i), skinWeight.getW(i)];
        for (let k = 0; k < 4; k++) {
          const bi = si[k], w = sw[k];
          if (bi === idx[0]) ws += w;
          else if (bi === idx[1]) ws += w;
          else if (bi === idx[2]) { ws += w; w3 += w; }
        }
      }
      if (ws > 0.2 && Math.abs(x) < 0.04 && z > 0.06 && z < 0.26 && y > 0.93 && y < 1.09) {
        penis.push(i);
        if (w3 > 0.2 || z > 0.2) glans.push(i);
        if (z < 0.122) balls.push(i);
      }
      const dl = Math.hypot(x - NL[0], (y - NL[1]) * 0.9, z - NL[2]);
      const dr = Math.hypot(x - NR[0], (y - NR[1]) * 0.9, z - NR[2]);
      if (dl < 0.021 || dr < 0.021) nipples.push(i);
    }
    let col = g.attributes.color;
    if (!col) { col = new T.BufferAttribute(new Float32Array(n * 3).fill(1), 3); g.setAttribute('color', col); }
    const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
    mats.forEach((m) => { if (m && !m.vertexColors) { m.vertexColors = true; m.needsUpdate = true; } });
    av.__priv = { mesh, geom: g, basePos, penis, glans, balls, nipples, col, skinIndex, skinWeight };
    // 记下官方身材/私处需要回写的 mesh 材质
    if (av.__pubicMat) av.__pubicMat.color.copy(colorOf((av.colors && av.colors.pubic) || '#14100e'));
  }

  function applyPrivate(av) {
    const D = av.__priv;
    if (!D || !av.body) return;
    const v = av.shapeValues || {};
    const gG = 1 + 0.33 * clamp(num(v.penisGirth, 0), -1, 1);
    const gg = 1 + 0.42 * clamp(num(v.glans, 0), -1, 1);
    const gR = 1 + 0.45 * clamp(num(v.girthRoot, 0), -1, 1);
    const gM = 1 + 0.45 * clamp(num(v.girthMid, 0), -1, 1);
    const gT = 1 + 0.45 * clamp(num(v.girthTip, 0), -1, 1);
    const bS = 1 + 0.42 * clamp(num(v.ballsSize, 0), -1, 1);
    const bSag = 0.024 * clamp(num(v.ballsSag, 0), -1, 1);
    const posAttr = D.geom.attributes.position, base = D.basePos;
    // 非私处顶点保持原样（仅在初始化后第一次或颜色变化时不动它们）
    for (let k = 0; k < D.penis.length; k++) {
      const i = D.penis[k];
      const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
      let x = bx, y = by, z = bz;
      const u = uOfZ(bz);
      // 龟头沿轴缩放（围绕 z=0.186）
      if (Math.abs(gg - 1) > 1e-4) {
        const w = smoothstep(0.52, 0.68, u);
        z = 0.186 + (z - 0.186) * (1 + (gg - 1) * w);
      }
      const cy = cyAt(bz);
      const a = smoothstep(0.15, 0.45, u);   // 根 -> 中
      const b = smoothstep(0.62, 0.88, u);   // 中 -> 端
      const segF = gR * (1 - a) + gM * (a * (1 - b)) + gT * (a * b);
      let f = gG * segF;
      if (Math.abs(gg - 1) > 1e-4) f *= 1 + (gg - 1) * smoothstep(0.52, 0.68, u);
      x *= f; y = cy + (y - cy) * f;
      // 根部 / 阴囊区
      if (bz < 0.122) {
        x *= bS;
        y = 0.986 + (y - 0.986) * bS - bSag * smoothstep(0.122, 0.096, bz);
      }
      posAttr.setXYZ(i, x, y, z);
    }
    posAttr.needsUpdate = true;
    // 顶点色：阴茎柱身 / 龟头 / 乳头
    const ca = D.col.array;
    const cs = colorOf((av.colors && av.colors.skin) || '#e8c4b8');
    const ratio = (hex) => {
      const c = colorOf(hex || (av.colors && av.colors.skin) || '#e8c4b8');
      return [clamp(c.r / Math.max(0.05, cs.r), 0, 3), clamp(c.g / Math.max(0.05, cs.g), 0, 3), clamp(c.b / Math.max(0.05, cs.b), 0, 3)];
    };
    const cP = ratio(av.colors && av.colors.penis), cGl = ratio(av.colors && av.colors.glans), cN = ratio(av.colors && av.colors.nipple);
    for (let k = 0; k < D.penis.length; k++) {
      const i = D.penis[k], u = uOfZ(base[i * 3 + 2]);
      const w = smoothstep(0.56, 0.70, u);
      ca[i * 3] = cP[0] * (1 - w) + cGl[0] * w;
      ca[i * 3 + 1] = cP[1] * (1 - w) + cGl[1] * w;
      ca[i * 3 + 2] = cP[2] * (1 - w) + cGl[2] * w;
    }
    for (let k = 0; k < D.nipples.length; k++) {
      const i = D.nipples[k];
      ca[i * 3] = cN[0]; ca[i * 3 + 1] = cN[1]; ca[i * 3 + 2] = cN[2];
    }
    D.col.needsUpdate = true;
    if (D.geom.computeBoundingSphere) D.geom.computeBoundingSphere();
  }

  function applyPenisBoneShape(av) {
    const v = av.shapeValues || {};
    const gS = 1 + 0.30 * clamp(num(v.penisScale, 0), -1, 1);
    const len = 1 + 0.45 * clamp(num(v.penisLen, 0), -1, 1);
    const mul = av.shapeMul || (av.shapeMul = {});
    SHAFT.forEach((name) => { mul[name] = new T.Vector3(gS, gS, gS * len); });
  }

  /* ========================================================================
   * 2. 阴毛贴图毛片（贴合阴阜）
   * ====================================================================== */
  function buildPubic(av) {
    if (!av.body || !av.__priv) return;
    if (av.__pubicGroup && av.__pubicGroup.parent) av.__pubicGroup.parent.remove(av.__pubicGroup);
    const D = av.__priv;
    const g = D.geom, pos = g.attributes.position, nor = g.attributes.normal, idx = g.index;
    if (!idx) return;
    const inPenis = new Set(D.penis);
    const okV = (i) => {
      if (inPenis.has(i)) return false;
      const x = D.basePos[i * 3], y = D.basePos[i * 3 + 1], z = D.basePos[i * 3 + 2];
      return y > 0.92 && y < 1.05 && Math.abs(x) < 0.088 && z > 0.045 && z < 0.145;
    };
    const ia = idx.array;
    const vmap = new Map(), positions = [], uvs = [];
    for (let t = 0; t < ia.length; t += 3) {
      const a = ia[t], b = ia[t + 1], c = ia[t + 2];
      if (!okV(a) || !okV(b) || !okV(c)) continue;
      [a, b, c].forEach((i) => {
        let vi = vmap.get(i);
        if (vi === undefined) {
          vi = positions.length / 3;
          vmap.set(i, vi);
          const bx = D.basePos[i * 3], by = D.basePos[i * 3 + 1], bz = D.basePos[i * 3 + 2];
          const nx = nor.getX(i), ny = nor.getY(i), nz = nor.getZ(i);
          positions.push(bx + nx * 0.0042, by + ny * 0.0042, bz + nz * 0.0042);
          uvs.push((bx + 0.088) / 0.176, (by - 0.92) / 0.13);
        }
        // 注意：这里需要对索引做去重后的三角形重建，见下方 triVerts
      });
    }
    // 重新按三角形写入（上面只建了顶点，还需要三角形索引）
    const tri = [];
    for (let t = 0; t < ia.length; t += 3) {
      const a = ia[t], b = ia[t + 1], c = ia[t + 2];
      if (!okV(a) || !okV(b) || !okV(c)) continue;
      tri.push(vmap.get(a), vmap.get(b), vmap.get(c));
    }
    if (!positions.length) return;
    const geo = new T.BufferGeometry();
    geo.setAttribute('position', new T.Float32BufferAttribute(positions, 3));
    geo.setAttribute('uv', new T.Float32BufferAttribute(uvs, 2));
    geo.setIndex(tri);
    geo.computeVertexNormals();
    const canvas = document.createElement('canvas'); canvas.width = canvas.height = 256;
    const tex = new T.CanvasTexture(canvas);
    tex.encoding = T.sRGBEncoding; tex.anisotropy = 4; tex.generateMipmaps = true; tex.needsUpdate = true;
    const mat = new T.MeshStandardMaterial({
      name: 'v5_pubic_mat', map: tex, color: colorOf((av.colors && av.colors.pubic) || '#14100e'),
      alphaTest: 0.28, transparent: false, depthWrite: true, roughness: 0.95, metalness: 0, side: T.DoubleSide,
      polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2
    });
    const mesh = new T.Mesh(geo, mat);
    mesh.frustumCulled = false; mesh.castShadow = false; mesh.receiveShadow = false; mesh.renderOrder = 3;
    const grp = new T.Group(); grp.name = 'v5_pubic_group'; grp.add(mesh);
    attachRestWorldToPelvis(av, grp);
    av.__pubicGroup = grp; av.__pubicMat = mat; av.__pubicTex = tex; av.__pubicCanvas = canvas; av.__pubicKey = '';
    drawPubicTexture(av);
  }

  function drawPubicTexture(av) {
    const v = av.shapeValues || {};
    let density = clamp(num(v.pubicDensity, 0), 0, 1);
    // 兼容旧字段 pubic：-1 无毛 / 0 少毛 / 1 多毛（仅当新密度为 0 时参考）
    if (density === 0) {
      const legacy = num(v.pubic, -1);
      if (legacy >= 0) density = legacy >= 0.5 ? 0.8 : 0.35;
    }
    const style = num(v.pubicStyle, 0) >= 0.5 ? 1 : 0;
    const key = density.toFixed(3) + '|' + style;
    if (av.__pubicKey === key || !av.__pubicCanvas) return;
    av.__pubicKey = key;
    const S = 256, c = av.__pubicCanvas, x = c.getContext('2d');
    x.clearRect(0, 0, S, S);
    x.lineCap = 'round'; x.strokeStyle = '#ffffff';
    const rnd = mulberry32(20261228 + style * 131);
    const n = Math.round(density * 640);
    for (let i = 0; i < n; i++) {
      // v: 0=下（靠近阴茎根部） 1=上（靠近小腹） → canvas y = (1-v)*S
      const vv = 0.12 + rnd() * 0.74;
      const half = 0.34 * (0.30 + 0.70 * Math.min(1, vv / 0.85));
      const uu = 0.5 + (rnd() * 2 - 1) * half;
      const px = uu * S, py = (1 - vv) * S;
      const len = (0.035 + rnd() * 0.065) * S * (0.7 + 0.5 * vv);
      x.lineWidth = 0.9 + rnd() * 1.1;
      x.beginPath();
      if (style === 0) {
        const ang = -Math.PI / 2 + (uu - 0.5) * 0.55 + (rnd() - 0.5) * 0.22;
        x.moveTo(px, py);
        x.quadraticCurveTo(px + Math.cos(ang) * len * 0.5 + (rnd() - 0.5) * 5, py + Math.sin(ang) * len * 0.5, px + Math.cos(ang) * len, py + Math.sin(ang) * len);
      } else {
        const r = 2 + rnd() * 3.2;
        x.arc(px, py, r * 1.3, rnd() * Math.PI * 2, rnd() * Math.PI * 2 + Math.PI * 1.1, rnd() < 0.5);
        x.moveTo(px, py);
        x.quadraticCurveTo(px + (rnd() - 0.5) * 12, py - 4 - rnd() * 6, px + (rnd() - 0.5) * 16, py - 8 - rnd() * 9);
      }
      x.stroke();
    }
    const tex = av.__pubicTex;
    if (tex) { tex.generateMipmaps = true; tex.needsUpdate = true; }
  }

  /* ========================================================================
   * 4. 程序化内衣 / 配饰
   * ====================================================================== */
  function matBlack(rough, clear) {
    if (clear) return new T.MeshPhysicalMaterial({ color: 0x0a0a0c, roughness: rough || 0.45, metalness: 0.08, clearcoat: 0.4, clearcoatRoughness: 0.35, side: T.DoubleSide });
    return new T.MeshStandardMaterial({ color: 0x0b0b0d, roughness: rough || 0.55, metalness: 0.05, side: T.DoubleSide });
  }
  function buildBriefs(av) {
    const grp = new T.Group(); grp.name = 'v5_briefs';
    const mat = matBlack(0.42, true);
    function panel(front) {
      const nu = 28, nv = 18, pos = [], idx = [];
      for (let iv = 0; iv <= nv; iv++) {
        const v = iv / nv;
        for (let iu = 0; iu <= nu; iu++) {
          const u = (iu / nu) * 2 - 1;
          const halfW = 0.140 * (1 - v * 0.93) + 0.011;
          const x = u * halfW;
          const y = 1.036 - v * 0.160;
          const baseZ = front ? (0.092 - v * 0.035) : (-0.086 + v * 0.030);
          const bulge = front
            ? 0.082 * Math.exp(-(u * u * 2.0 + Math.pow((v - 0.40) / 0.30, 2)))
            : -0.048 * Math.exp(-(u * u * 1.8 + Math.pow((v - 0.45) / 0.34, 2)));
          pos.push(x, y, baseZ + bulge);
        }
      }
      for (let iv = 0; iv < nv; iv++) for (let iu = 0; iu < nu; iu++) {
        const a = iv * (nu + 1) + iu, b = a + 1, c = a + nu + 1, d = c + 1;
        if (front) idx.push(a, c, b, b, c, d); else idx.push(a, b, c, b, d, c);
      }
      const g = new T.BufferGeometry();
      g.setAttribute('position', new T.Float32BufferAttribute(pos, 3));
      g.setIndex(idx); g.computeVertexNormals();
      return new T.Mesh(g, mat);
    }
    grp.add(panel(true)); grp.add(panel(false));
    // 细绳腰带 + 两侧细绳
    const bandPts = [];
    for (let i = 0; i < 48; i++) {
      const a = (i / 48) * Math.PI * 2;
      bandPts.push(new T.Vector3(Math.cos(a) * 0.139, 1.036 + Math.sin(a * 2) * 0.004, Math.sin(a) * 0.094));
    }
    const bandCurve = new T.CatmullRomCurve3(bandPts, true);
    grp.add(new T.Mesh(new T.TubeGeometry(bandCurve, 96, 0.0038, 8, true), mat));
    [-1, 1].forEach((s) => {
      const pts = [new T.Vector3(s * 0.139, 1.030, 0.090), new T.Vector3(s * 0.170, 0.985, 0.010), new T.Vector3(s * 0.150, 0.965, -0.040), new T.Vector3(s * 0.130, 1.028, -0.082)];
      grp.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 40, 0.0032, 6, false), mat));
    });
    attachRestWorldToPelvis(av, grp);
    return grp;
  }

  function buildWolfEars(av) {
    const grp = new T.Group();
    const head = av.body.bones['head']; if (!head) return grp;
    withRestPose(av, () => {
      const hp = new T.Vector3().setFromMatrixPosition(head.matrixWorld);
      const fur = new T.MeshStandardMaterial({ color: 0x2a2622, roughness: 0.9, metalness: 0, side: T.DoubleSide });
      const inner = new T.MeshStandardMaterial({ color: 0xc98f8f, roughness: 0.9, side: T.DoubleSide });
      [-1, 1].forEach((s) => {
        const ear = new T.Mesh(new T.ConeGeometry(0.026, 0.075, 12, 1), fur);
        ear.position.set(hp.x + s * 0.052, hp.y + 0.118, hp.z - 0.004);
        ear.rotation.z = -s * 0.22; ear.rotation.x = -0.06;
        grp.add(ear);
        const inn = new T.Mesh(new T.ConeGeometry(0.014, 0.05, 10, 1), inner);
        inn.position.copy(ear.position); inn.position.z += 0.008; inn.position.y -= 0.006;
        inn.rotation.z = -s * 0.22; inn.rotation.x = -0.06;
        grp.add(inn);
      });
    });
    return grp;
  }
  function buildSantaHat(av) {
    const grp = new T.Group();
    const head = av.body.bones['head']; if (!head) return grp;
    withRestPose(av, () => {
      const hp = new T.Vector3().setFromMatrixPosition(head.matrixWorld);
      const red = new T.MeshStandardMaterial({ color: 0xb01818, roughness: 0.75, side: T.DoubleSide });
      const white = new T.MeshStandardMaterial({ color: 0xf2f2f2, roughness: 0.9, side: T.DoubleSide });
      const cone = new T.Mesh(new T.ConeGeometry(0.072, 0.17, 24, 1, true), red);
      cone.position.set(hp.x, hp.y + 0.155, hp.z - 0.006); cone.rotation.x = 0.16;
      grp.add(cone);
      const brim = new T.Mesh(new T.TorusGeometry(0.072, 0.015, 12, 32), white);
      brim.position.set(hp.x, hp.y + 0.104, hp.z - 0.004); brim.rotation.x = Math.PI / 2; brim.rotation.z = 0.03;
      grp.add(brim);
      const pom = new T.Mesh(new T.SphereGeometry(0.021, 16, 12), white);
      pom.position.set(hp.x + 0.005, hp.y + 0.232, hp.z - 0.038);
      grp.add(pom);
    });
    return grp;
  }
  function buildSuccubus(av) {
    const grp = new T.Group();
    const head = av.body.bones['head'], pelvis = av.body.bones['pelvis'], spine = av.body.bones['spine_03'] || av.body.bones['spine_02'];
    const dark = new T.MeshStandardMaterial({ color: 0x1b0f18, roughness: 0.45, metalness: 0.25, side: T.DoubleSide });
    const horn = new T.MeshStandardMaterial({ color: 0x2a0f14, roughness: 0.4, metalness: 0.3 });
    const leather = new T.MeshStandardMaterial({ color: 0x101014, roughness: 0.42, metalness: 0.15, side: T.DoubleSide });
    withRestPose(av, () => {
      if (head) {
        const hp = new T.Vector3().setFromMatrixPosition(head.matrixWorld);
        [-1, 1].forEach((s) => {
          const h = new T.Mesh(new T.ConeGeometry(0.013, 0.075, 12, 1), horn);
          h.position.set(hp.x + s * 0.05, hp.y + 0.098, hp.z + 0.022);
          h.rotation.z = -s * 0.42; h.rotation.x = 0.18;
          grp.add(h);
          const h2 = new T.Mesh(new T.ConeGeometry(0.008, 0.035, 10, 1), horn);
          h2.position.set(hp.x + s * 0.068, hp.y + 0.125, hp.z + 0.026);
          h2.rotation.z = -s * 0.2; h2.rotation.x = 0.2;
          grp.add(h2);
        });
      }
      if (pelvis) {
        const pts = [
          new T.Vector3(0, 1.005, -0.085), new T.Vector3(0.075, 0.985, -0.16), new T.Vector3(0.125, 0.86, -0.225),
          new T.Vector3(0.09, 0.70, -0.20), new T.Vector3(0.02, 0.60, -0.135), new T.Vector3(-0.03, 0.62, -0.10)
        ];
        const tube = new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(pts), 64, 0.0075, 10, false), dark);
        grp.add(tube);
        const tip = new T.Mesh(new T.ConeGeometry(0.018, 0.05, 4, 1), dark);
        tip.position.set(-0.036, 0.612, -0.094); tip.rotation.set(Math.PI * 0.55, 0.3, 0.3);
        grp.add(tip);
      }
      if (spine) {
        const sp = new T.Vector3().setFromMatrixPosition(spine.matrixWorld);
        const ring = new T.Mesh(new T.TorusGeometry(0.128, 0.006, 8, 48), leather);
        ring.position.set(sp.x, sp.y + 0.14, sp.z + 0.005); ring.rotation.x = Math.PI / 2 + 0.08;
        grp.add(ring);
        const ring2 = new T.Mesh(new T.TorusGeometry(0.118, 0.006, 8, 48), leather);
        ring2.position.set(sp.x, sp.y - 0.14, sp.z); ring2.rotation.x = Math.PI / 2;
        grp.add(ring2);
      }
    });
    return grp;
  }
  function buildStockings(av) {
    const grp = new T.Group(); grp.name = 'v5_stockings_holder';
    const mat = new T.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.55, metalness: 0.02, transparent: true, opacity: 0.62, side: T.DoubleSide, depthWrite: false });
    const calfL = av.body.bones['calf_l'], calfR = av.body.bones['calf_r'];
    const footL = av.body.bones['foot_l'], footR = av.body.bones['foot_r'];
    if (!calfL || !calfR || !footL || !footR) return grp;
    const mk = (calf, foot) => {
      const c = new T.Vector3().setFromMatrixPosition(calf.matrixWorld);
      const f = new T.Vector3().setFromMatrixPosition(foot.matrixWorld);
      const dir = new T.Vector3().subVectors(f, c); const len = Math.max(0.3, dir.length() * 1.55);
      const axis = dir.clone().normalize();
      const q = new T.Quaternion().setFromUnitVectors(new T.Vector3(0, 1, 0), axis.clone().negate());
      const mesh = new T.Mesh(new T.CylinderGeometry(0.064, 0.036, len, 20, 1, true), mat);
      mesh.position.copy(c).addScaledVector(axis, -len * 0.25);
      mesh.quaternion.copy(q);
      mesh.frustumCulled = false;
      mesh.userData.v5Sock = true;
      return mesh;
    };
    let l = null, r = null;
    withRestPose(av, () => {
      l = mk(calfL, footL); r = mk(calfR, footR);
      const invL = new T.Matrix4().copy(calfL.matrixWorld).invert();
      const invR = new T.Matrix4().copy(calfR.matrixWorld).invert();
      l.applyMatrix4(invL); r.applyMatrix4(invR);
      calfL.add(l); calfR.add(r);
    });
    av.__sockMeshes = [l, r];
    if (l) l.visible = false;
    if (r) r.visible = false;
    return grp;
  }

  const EXTRA_PARTS = {
    briefs: { build: buildBriefs },
    wolf_ears: { build: buildWolfEars },
    santa: { build: buildSantaHat },
    succubus: { build: buildSuccubus },
    stockings: { build: buildStockings }
  };
  function registerCatalog() {
    const add = {
      briefs: { name: '黑色细绳三角内裤', file: 'briefs.glb', slot: 'bottom' },
      wolf_ears: { name: '狼耳朵', file: 'acc_wolf.glb', slot: 'accessory' },
      santa: { name: '圣诞帽', file: 'acc_santa.glb', slot: 'accessory' },
      succubus: { name: '魅魔角 + 尾巴 + 束带', file: 'acc_succubus.glb', slot: 'accessory' },
      stockings: { name: '黑丝长筒袜', file: 'acc_stockings.glb', slot: 'socks' }
    };
    Object.keys(add).forEach((k) => { if (!CAT.CLOTHES[k]) CAT.CLOTHES[k] = add[k]; });
  }

  registerCatalog();
  const origEnsurePart = P.ensurePart;
  P.ensurePart = async function (key, url, kind, visible) {
    if (this.__imported && this.__imported[key]) {
      const part = this.__imported[key];
      if (visible != null && part.scene) part.scene.visible = visible;
      return part;
    }
    const extraKey = String(key || '').replace(/^cloth_/, '');
    if (EXTRA_PARTS[extraKey]) {
      let part = this.parts[key];
      if (!part) {
        try {
          const scene = EXTRA_PARTS[extraKey].build(this);
          part = { scene, bones: {}, base: {}, kind: 'cloth', extra: true };
          this.parts[key] = part;
        } catch (e) { console.warn('[enhance] extra part', key, e); return null; }
      }
      if (visible != null) {
        if (part.scene) part.scene.visible = visible;
        if (extraKey === 'stockings' && this.__sockMeshes) this.__sockMeshes.forEach((m) => { if (m) m.visible = visible; });
      }
      return part;
    }
    return origEnsurePart.apply(this, arguments);
  };

  /* ========================================================================
   * 5. 新发型
   * ====================================================================== */
  const EXTRA_HAIR = {
    hair7: { src: 'hair2', name: '披肩长直发' },
    hair8: { src: 'hair2', name: '古风长发' },
    hair9: { src: 'hair1', name: '背头霸总' }
  };
  function hairExtraMatrix(style) {
    const c = new T.Vector3(0, 1.70, 0);
    const m = new T.Matrix4();
    if (style === 'hair4') m.makeTranslation(0, -0.02, 0).multiply(new T.Matrix4().makeScale(1.06, 1.12, 1.06));
    else if (style === 'hair5') m.makeRotationY(0.14);
    else if (style === 'hair6') m.makeRotationX(-0.12).multiply(new T.Matrix4().makeScale(1, 1.04, 1));
    else if (style === 'hair7') m.makeTranslation(0, -0.035, -0.006).multiply(new T.Matrix4().makeScale(1.02, 1.22, 1.03));
    else if (style === 'hair8') m.makeTranslation(0, -0.055, -0.010).multiply(new T.Matrix4().makeScale(1.0, 1.34, 1.05));
    else if (style === 'hair9') m.makeRotationX(-0.22).multiply(new T.Matrix4().makeScale(1, 1.02, 1.06));
    return { m, c };
  }
  function applyExtraHair(av, style) {
    const p = av.parts && av.parts[av.currentHair];
    if (!p || !p.scene) return;
    if (!['hair4', 'hair5', 'hair6', 'hair7', 'hair8', 'hair9'].includes(style)) return;
    const { m, c } = hairExtraMatrix(style);
    const m4 = new T.Matrix4().makeTranslation(c.x, c.y, c.z).multiply(m).multiply(new T.Matrix4().makeTranslation(-c.x, -c.y, -c.z));
    const v = new T.Vector3();
    p.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.userData.__v5Cap) return;
      const pos = o.geometry.attributes.position;
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m4);
        pos.setXYZ(i, v.x, v.y, v.z);
      }
      pos.needsUpdate = true;
      if (o.geometry.computeVertexNormals) o.geometry.computeVertexNormals();
      o.geometry.computeBoundingSphere();
    });
  }
  // 披肩发 / 古风发：在 head 骨上补一张长直发片（alpha 纹理）
  let longHairTex = null;
  function getLongHairTex() {
    if (longHairTex) return longHairTex;
    const S = 512, c = document.createElement('canvas'); c.width = S; c.height = S;
    const x = c.getContext('2d'); x.clearRect(0, 0, S, S);
    const rnd = mulberry32(4242);
    x.lineCap = 'round';
    for (let i = 0; i < 2600; i++) {
      const px = Math.pow(rnd(), 0.9) * S;
      const py = rnd() * S * 0.25;
      const len = S * (0.35 + rnd() * 0.6);
      const light = 30 + Math.floor(rnd() * 34);
      x.strokeStyle = 'rgba(' + light + ',' + (light - 4) + ',' + (light - 8) + ',0.85)';
      x.lineWidth = 1 + rnd() * 1.4;
      x.beginPath(); x.moveTo(px, py);
      x.quadraticCurveTo(px + (rnd() - 0.5) * 10, py + len * 0.5, px + (rnd() - 0.5) * 16, py + len);
      x.stroke();
    }
    longHairTex = new T.CanvasTexture(c); longHairTex.encoding = T.sRGBEncoding; longHairTex.anisotropy = 4;
    return longHairTex;
  }
  function addLongHairSheet(av, part, length, width) {
    try {
      if (!part || !part.bones || !part.bones['head']) return;
      const head = part.bones['head'];
      if (part.scene.userData.__v5LongAdded) return;
      part.scene.userData.__v5LongAdded = true;
      withRestPose(av, () => {
        const hp = new T.Vector3().setFromMatrixPosition(head.matrixWorld);
        // 用头发骨架自己的 head 骨世界位姿换算
        part.scene.updateMatrixWorld(true);
        const inv = new T.Matrix4().copy(head.matrixWorld).invert();
        const grp = new T.Group();
        const mat = new T.MeshStandardMaterial({ map: getLongHairTex(), alphaTest: 0.25, transparent: false, side: T.DoubleSide, roughness: 0.82, metalness: 0, color: 0x2a2320, depthWrite: true });
        for (let s = -1; s <= 1; s += 2) {
          const geo = new T.PlaneGeometry(width, length, 8, 10);
          const pos = geo.attributes.position;
          for (let i = 0; i < pos.count; i++) {
            const px = pos.getX(i), py = pos.getY(i);
            const t = (length / 2 - py) / length; // 0 顶 1 底
            pos.setZ(i, -0.012 - t * 0.035 + Math.cos(px * 18) * 0.004);
            pos.setX(i, px * (0.86 + t * 0.20));
          }
          geo.computeVertexNormals();
          const mesh = new T.Mesh(geo, mat);
          mesh.position.set(hp.x + s * 0.052, hp.y - length / 2 + 0.085, hp.z - 0.030);
          mesh.rotation.y = s * 0.12;
          mesh.frustumCulled = false;
          grp.add(mesh);
        }
        grp.applyMatrix4(inv);
        head.add(grp);
      });
    } catch (e) { console.warn('[enhance] long hair', e); }
  }
  const origSetHair = P.setHair;
  P.setHair = async function (style, force) {
    if (EXTRA_HAIR[style]) {
      this.currentHair = style;
      Object.keys(this.parts || {}).forEach((k) => { if (this.parts[k] && /^hair/.test(k)) this.parts[k].scene.visible = false; });
      const p = await origEnsurePart.call(this, style, 'models/orig/' + EXTRA_HAIR[style].src + '.glb', 'hair', true);
      if (p) {
        p.scene.visible = !this.customActive;
        try { this.applyHairVariant(); this.applyHairColor(); this.applyHairFx(); } catch (e) {}
        this.__hairVer = (this.__hairVer || 0) + 1;
        applyExtraHair(this, style);
        if (style === 'hair7') addLongHairSheet(this, p, 0.30, 0.145);
        if (style === 'hair8') addLongHairSheet(this, p, 0.52, 0.165);
      }
      return p;
    }
    const r = await origSetHair.apply(this, arguments);
    try { this.__hairVer = (this.__hairVer || 0) + 1; applyExtraHair(this, style); } catch (e) {}
    return r;
  };

  /* ========================================================================
   * 5b. 官方 2D 场景背景：同时用 CSS + WebGL 贴图背景，任何设备都不黑屏
   * ====================================================================== */
  const BG_2D = {
    default: 'ui/official/scene_default_official.png',
    indoor: 'ui/official/scene_indoor.jpg',
    ruin: 'ui/official/scene_ruin.png'
  };
  const bg2dCache = {};
  function fitBg2d(av) {
    const rec = av.scene && av.scene._v5Bg2d;
    if (!rec || av.scene.background !== rec.tex) return;
    const img = rec.tex.image;
    const w = img && img.width, h = img && img.height;
    if (!w || !h) return;
    const ia = w / h, va = (av.camera && av.camera.aspect) || 1;
    const tex = rec.tex;
    tex.center.set(0.5, 0.5);
    if (va > ia) { const s = ia / va; tex.repeat.set(1, s); tex.offset.set(0, (1 - s) / 2); }
    else { const s = va / ia; tex.repeat.set(s, 1); tex.offset.set((1 - s) / 2, 0); }
    tex.matrixAutoUpdate = true;
  }
  function apply2DBackground(av) {
    try {
      const id = av.sceneId || 'default';
      if (id === 'official' || id === 'ruin' || !av.scene) return;
      const url = BG_2D[id]; if (!url) return;
      let rec = bg2dCache[url];
      if (!rec) {
        const tex = new T.TextureLoader().load(url, () => fitBg2d(av));
        tex.encoding = T.sRGBEncoding; tex.wrapS = tex.wrapT = T.ClampToEdgeWrapping;
        tex.minFilter = T.LinearFilter; tex.magFilter = T.LinearFilter;
        rec = bg2dCache[url] = { tex };
      }
      av.scene.background = rec.tex;
      av.scene.fog = null;
      av.scene._v5Bg2d = rec;
      if (av.renderer && av.renderer.setClearColor) av.renderer.setClearColor(0x000000, 0);
      fitBg2d(av);
    } catch (e) { console.warn('[enhance] 2d bg', e); }
  }
  const origSetSceneE = P.setScene;
  P.setScene = function () {
    const r = origSetSceneE.apply(this, arguments);
    try { apply2DBackground(this); } catch (e) {}
    return r;
  };

  /* ========================================================================
   * 6. 每帧同步：头发骨随身体骨 + 私处遮挡 + 参数
   * ====================================================================== */
  function bottomState(av) {
    const o = av.currentOutfit || [];
    return { pans: o.indexOf('pants') >= 0 || o.indexOf('sportpants') >= 0, briefs: o.indexOf('briefs') >= 0 };
  }
  function syncHairBones(av) {
    const body = av.body; if (!body) return;
    const keys = ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6', 'hair7', 'hair8', 'hair9'];
    for (let i = 0; i < keys.length; i++) {
      const p = av.parts && av.parts[keys[i]];
      if (!p || !p.scene || !p.bones) continue;
      if (!p.scene.visible) continue;
      const names = Object.keys(p.bones);
      for (let j = 0; j < names.length; j++) {
        const n = names[j], hb = p.bones[n], bb = body.bones[n];
        if (!bb) continue;
        hb.quaternion.copy(bb.quaternion);
        hb.position.copy(bb.position);
        hb.scale.copy(bb.scale);
      }
      p.scene.updateMatrixWorld(true);
    }
  }
  function syncPrivateVisibility(av) {
    const st = bottomState(av);
    const covered = st.pans || st.briefs;
    const v = av.shapeValues || {};
    let dens = clamp(num(v.pubicDensity, 0), 0, 1);
    const legacy = num(v.pubic, -1);
    if (dens === 0 && legacy >= 0) dens = legacy >= 0.5 ? 0.8 : 0.35;
    const pubicOn = dens > 0.001 && !covered;
    // 分层：穿长裤时内裤隐藏；脱掉长裤才露出内裤
    const bp = av.parts && av.parts['cloth_briefs'];
    if (bp && bp.scene) {
      const inOutfit = (av.currentOutfit || []).indexOf('briefs') >= 0;
      bp.scene.visible = inOutfit && !st.pans && !av.__editorKeepBriefs;
    }
    if (av.__pubicGroup) av.__pubicGroup.visible = pubicOn;
    if (av.__pubicMat) av.__pubicMat.color.copy(colorOf((av.colors && av.colors.pubic) || '#14100e'));
  }

  const origApplyPose = P.applyPose;
  P.applyPose = function (pose) {
    const r = origApplyPose.apply(this, arguments);
    try {
      if (this.body && this.body.bones) {
        const st = bottomState(this);
        const tuck = st.pans ? TUCK_PANTS : (st.briefs ? TUCK_BRIEFS : 1);
        if (tuck !== 1) SHAFT.forEach((n) => { const b = this.body.bones[n]; if (b) b.scale.multiplyScalar(tuck); });
      }
      syncHairBones(this);
      syncPrivateVisibility(this);
      fitBg2d(this);
    } catch (e) {}
    return r;
  };

  /* ========================================================================
   * 7. 参数应用（shape / colors / outfit）
   * ====================================================================== */
  const origApplyShape = P.applyShape;
  P.applyShape = function () {
    const r = origApplyShape.apply(this, arguments);
    try {
      if (this.body) {
        applyPenisBoneShape(this);
        // 把新的 shapeMul 立刻乘回骨骼（保留当前旋转）
        Object.keys(this.body.base).forEach((n) => {
          const bone = this.body.bones[n], base = this.body.base[n];
          if (!bone || !base) return;
          const m = this.shapeMul[n] || { x: 1, y: 1, z: 1 };
          bone.scale.set(base.s.x * m.x, base.s.y * m.y, base.s.z * m.z);
        });
        if (this.__priv) {
          applyPrivate(this);
          if (this.__priv.mesh && this.__priv.mesh.geometry.computeVertexNormals) this.__priv.mesh.geometry.computeVertexNormals();
        }
        drawPubicTexture(this);
        syncPrivateVisibility(this);
      }
    } catch (e) { console.warn('[enhance] applyShape', e); }
    return r;
  };

  const origSetColors = P.setColors;
  P.setColors = function (colors) {
    const r = origSetColors.apply(this, arguments);
    try {
      // 单向量绑定：改发色 → 阴毛色跟随；改阴毛色 → 不影响发色；关闭则互不影响
      if (colors && typeof colors === 'object' && ('hair' in colors) && !('pubic' in colors)) {
        const st = window.__ling && window.__ling.state ? window.__ling.state() : null;
        if (!st || st.look.linkPubic !== false) {
          if (this.colors) this.colors.pubic = this.colors.hair;
          try { if (st) st.look.colors.pubic = this.colors.hair; } catch (e) {}
          const inp = document.querySelector('input[data-pcolor="pubic"]');
          if (inp) inp.value = this.colors.hair;
        }
      }
      if (this.__priv) applyPrivate(this);
      if (this.__pubicMat) this.__pubicMat.color.copy(colorOf((this.colors && this.colors.pubic) || '#14100e'));
      syncPrivateVisibility(this);
      applyItemTransforms(this);
    } catch (e) {}
    return r;
  };

  const origSetOutfit = P.setOutfit;
  P.setOutfit = async function () {
    const r = await origSetOutfit.apply(this, arguments);
    try {
      this.__tieMeshes = null; this.__tieOutfitKey = '';
      this.applyShape();
      applyItemTransforms(this);
      ensureTieData(this);
    } catch (e) {}
    return r;
  };

  const origLoadBody = P.loadBody;
  P.loadBody = async function () {
    const r = await origLoadBody.apply(this, arguments);
    try { this.__attachExtras && this.__attachExtras(true); } catch (e) { console.warn('[enhance] loadBody', e); }
    return r;
  };
  P.__attachExtras = function (force) {
    if (!this.body || !this.body.bones) return;
    if (this.__priv && this.__priv.mesh && !force) {
      // 仍然确保贴片存在
    } else {
      this.__priv = null;
      initPrivate(this);
    }
    if (!this.__priv) return;
    if (!this.__pubicGroup) buildPubic(this);
    applyPenisBoneShape(this);
    applyPrivate(this);
    this.applyShape();
  };
  // 延迟挂载：app.js 在 enhance.js 之前就启动了 boot
  let tries = 0;
  function late() {
    try {
      const av = window.__ling && window.__ling.AV;
      if (!av || !av.body || !av.body.scene || !av.body.bones) return;
      if (av.__enh2Bound === av.body) return;
      av.__priv = null; av.__pubicGroup = null; av.__pubicMat = null;
      P.__attachExtras.call(av, true);
      if (av.__priv) av.__enh2Bound = av.body;
      registerCatalog();
      ensureSoftPose(av);
      ensureTieData(av);
      applyItemTransforms(av);
      if (!av.__privClickBound) { av.__privClickBound = true; setupPrivateClick(av); }
      try {
        const st = window.__ling.state();
        if (st.look.linkPubic !== false && (!st.look.colors.pubic || st.look.colors.pubic === '#e8c4b8')) { /* keep */ }
        av.__erect = { cur: st.look.penisHard ? 1 : 0, target: st.look.penisHard ? 1 : 0, speed: 0.42 };
      } catch (e) {}
    } catch (e) { console.warn('[enhance] late', e); }
  }
  const timer = setInterval(() => { late(); if (++tries > 160) clearInterval(timer); }, 500);
  setTimeout(late, 0);

  /* ========================================================================
   * 8. UI 委托：数字输入框同步 / 私处颜色 / 阴毛样式
   * ====================================================================== */
  document.addEventListener('input', function (e) {
    const t = e.target; if (!t || !t.dataset) return;
    const key = t.dataset.pcolor; if (!key) return;
    try {
      const L = window.__ling; if (!L) return;
      const st = L.state(); st.look.colors[key] = t.value;
      const row = t.closest('.color-row');
      if (row) { const dot = row.querySelector('.color-dot'); if (dot) dot.style.background = t.value; const sp = row.querySelector('span'); if (sp) sp.textContent = t.value; }
      L.AV.colors[key] = t.value;
      if (L.AV.__priv) { /* 通过 setColors 触发 */ }
      L.AV.setColors({ [key]: t.value });
      if (L.AV.__pubicMat) L.AV.__pubicMat.color.set(key === 'pubic' ? t.value : ((st.look.colors.pubic) || '#14100e'));
      L.AV.applyShape && L.AV.applyShape();
      if (L.save) L.save();
    } catch (err) {}
  });
  document.addEventListener('click', function (e) {
    const t = e.target && e.target.closest ? e.target.closest('[data-pubstyle]') : null;
    if (!t) return;
    try {
      const v = Number(t.dataset.pubstyle) || 0;
      const L = window.__ling; const st = L.state();
      st.look.shape.pubicStyle = v;
      L.AV.setShape('pubicStyle', v);
      if (L.save) L.save();
      if (L.rerender) L.rerender();
    } catch (err) {}
  });

  /* ========================================================================
   * 9. 动作：表情路由 + 完整时长
   * ====================================================================== */
  const FACIAL_FILES = new Set((window.__ANIMS || [])
    .filter((a) => a.frames <= 10 && a.file !== 'gil_soft.json' && a.file !== 'gil_hard.json')
    .map((a) => a.file));
  function isGilKey(key) {
    const f = String(key || '').split(/[\\/]/).pop();
    return f === 'gil_hard.json' || f === 'gil_soft.json' || f === 'gil_hard' || f === 'gil_soft';
  }
  // 官方 gil_hard / gil_soft 除阴茎骨链外，还带了 spine_02 / fuzhurig / 手臂 / 颈 等
  // 与官方 body 不一致的“参考姿态”常值（实测 spine_02 偏离 94°、上臂偏离 49°），
  // 整段套用会把上半身扭成畸形。正确做法：只取 c_root_x_* 骨链，叠加在待机上。
  function makeGilChainClip(clip) {
    const tracks = {};
    ['c_root_x_001', 'c_root_x_002', 'c_root_x_003'].forEach((n) => { if (clip && clip.tracks && clip.tracks[n]) tracks[n] = clip.tracks[n]; });
    let dur = 0.001;
    Object.keys(tracks).forEach((n) => {
      const tr = tracks[n];
      ['q', 'p', 's'].forEach((ch) => { if (tr[ch] && tr[ch].t && tr[ch].t.length) dur = Math.max(dur, tr[ch].t[tr[ch].t.length - 1]); });
    });
    return { tracks, duration: dur };
  }
  const origPlayAction = P.playAction;
  P.playAction = async function (key) {
    const fname = String(key || '').split(/[\\/]/).pop();
    if (FACIAL_FILES.has(fname) && this.playExpression) return this.playExpression(key);
    if (isGilKey(key)) {
      const clip = await this.loadClip(key);
      if (!clip) return false;
      const chain = makeGilChainClip(clip);
      // 先清掉其他全身动作 overlay，避免两套姿态叠加
      if (this.overlay && !this.overlayFacial) this.overlay = null;
      const loop = this.playMode === 'loop';
      const hold = (loop || this.playMode === 'hold') ? Infinity : chain.duration + 1.2;
      this.__gil = { tracks: chain.tracks, dur: chain.duration, time: 0, fadeIn: 0.3, fadeOut: 0.45, hold, loop, key: key };
      this.lastOverlay = key;
      try { this.log('动作 → ' + ((CAT.ANIM_LABELS && CAT.ANIM_LABELS[String(key).split('/').pop().replace('.json', '')]) || key) + '（仅私处骨链叠加，上半身保持待机）'); } catch (e) {}
      return true;
    }
    this.__gil = null;
    const ok = await origPlayAction.apply(this, arguments);
    try {
      if (ok && this.overlay) {
        const d = Number(this.overlay.duration) || 0;
        if (this.playMode === 'hold') this.overlayHold = 1e9;
        else if (this.playMode === 'loop') { this.overlayHold = 1e9; this.overlayLoop = true; }
        else this.overlayHold = Math.max(2.4, d + 0.2);
        this.lastOverlayDuration = d;
      }
    } catch (e) {}
    return ok;
  };

  const origUpdateAnimE = P.updateAnim;
  P.updateAnim = function (dt) {
    const r = origUpdateAnimE.apply(this, arguments);
    try {
      const g = this.__gil;
      if (g && this.body && this.body.bones) {
        g.time += (dt || 0);
        let a = 1;
        if (g.time < g.fadeIn) a = g.time / g.fadeIn;
        if (g.time > g.hold) a = Math.max(0, 1 - (g.time - g.hold) / g.fadeOut);
        if (a <= 0) this.__gil = null;
        else {
          const t = g.loop ? (g.time % g.dur) : Math.min(g.time, g.dur);
          const q = new T.Quaternion();
          Object.keys(g.tracks).forEach((n) => {
            const b = this.body.bones[n], tr = g.tracks[n];
            if (!b || !tr || !tr.q) return;
            this.sampleQuat(tr.q, t, q);
            b.quaternion.slerp(q, a);
            if (b.updateMatrix) b.updateMatrix();
          });
        }
      }
      if (!this.__gil) { applySoftState(this, dt || 0); }
      applyPhysics(this, dt || 0);
    } catch (e) {}
    return r;
  };

  /* ========================================================================
   * 10. 疲软/勃起（默认疲软，点击私处渐进勃起） + 物理效果
   * ====================================================================== */
  function ensureSoftPose(av) {
    if (av.__softPose || av.__softLoading) return;
    av.__softLoading = true;
    Promise.resolve(av.loadClip('models/orig/anims/gil_soft.json')).then((clip) => {
      if (!clip) { av.__softLoading = false; return; }
      const tmp = new T.Quaternion(), map = {};
      SHAFT.forEach((n) => {
        const tr = clip.tracks[n];
        if (tr && tr.q) { av.sampleQuat(tr.q, clip.duration, tmp); map[n] = tmp.clone(); }
      });
      av.__softPose = map; av.__softLoading = false;
      if (!av.__erect) av.__erect = { cur: 0, target: 0, speed: 0.42 };
    }).catch(() => { av.__softLoading = false; });
  }
  function applySoftState(av, dt) {
    if (!av.body || !av.body.bones) return;
    if (!av.__softPose) { ensureSoftPose(av); return; }
    const e = av.__erect || (av.__erect = { cur: 0, target: 0, speed: 0.42 });
    const step = e.speed * (dt || 0);
    e.cur = clamp(e.cur + clamp(e.target - e.cur, -step, step), 0, 1);
    const hard = e.cur;
    const fs = 1 + 0.38 * clamp(num((av.shapeValues || {}).flaccidSize, 0), -1, 1);
    const sm = 1 + (fs - 1) * (1 - hard); // 疲软越大/越小；硬起来时恢复原尺寸
    SHAFT.forEach((n) => {
      const b = av.body.bones[n], base = av.body.base[n], soft = av.__softPose[n];
      if (!b || !base || !soft) return;
      b.quaternion.copy(base.q).slerp(soft, 1 - hard);
      b.scale.multiplyScalar(sm);
      if (b.updateMatrix) b.updateMatrix();
    });
  }
  function setErectTarget(av, target) {
    if (!av) return;
    if (!av.__erect) av.__erect = { cur: 0, target: 0, speed: 0.42 };
    av.__erect.target = target ? 1 : 0;
    av.__erect.speed = 0.42; // 约 2.4 秒从软到硬 / 从硬到软
  }

  function ensureTieData(av) {
    const key = (av.currentOutfit || []).join(',');
    if (av.__tieMeshes && av.__tieOutfitKey === key) return;
    av.__tieOutfitKey = key;
    const list = [];
    const parts = av.parts || {};
    Object.keys(parts).forEach((k) => {
      if (k.indexOf('cloth_') !== 0) return;
      const p = parts[k];
      if (!p || !p.scene || !p.scene.traverse) return;
      p.scene.traverse((o) => {
        if (!o.isMesh && !o.isSkinnedMesh) return;
        const m = o.material;
        if (m && /领带/.test(m.name || '') && o.geometry && o.geometry.attributes && o.geometry.attributes.position) list.push(o);
      });
    });
    list.forEach((m) => {
      if (m.userData.__tieBase) return;
      const pos = m.geometry.attributes.position, n = pos.count, base = new Float32Array(n * 3);
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        base[i * 3] = x; base[i * 3 + 1] = y; base[i * 3 + 2] = z;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      m.userData.__tieBase = { pos: base, minY, maxY, pivotY: maxY };
    });
    av.__tieMeshes = list;
  }
  function physSpring(st, target, k, c, dt, lim) {
    if (!st) return 0;
    st.v += (-k * (st.x - target) - c * st.v) * dt;
    st.x += st.v * dt;
    if (lim && Math.abs(st.x) > lim) { st.x = st.x > 0 ? lim : -lim; st.v *= -0.32; }
    return st.x;
  }
  function ensureClothPhys(av) {
    const key = (av.currentOutfit || []).join(',');
    if (av.__clothPhys && av.__clothPhysKey === key) return av.__clothPhys;
    const list = [];
    const parts = av.parts || {};
    Object.keys(parts).forEach((k) => {
      if (k.indexOf('cloth_') !== 0) return;
      const p = parts[k]; if (!p || !p.scene || !p.scene.traverse) return;
      p.scene.traverse((o) => {
        if (!(o.isMesh || o.isSkinnedMesh) || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
        if (o.userData.__tieBase) return;
        const m = o.material; if (m && /领带|tie/i.test(m.name || '')) return;
        if (o.userData.__v7Cloth) { list.push(o.userData.__v7Cloth); return; }
        const pos = o.geometry.attributes.position, n = pos.count, base = new Float32Array(n * 3);
        let minY = Infinity, maxY = -Infinity;
        for (let i = 0; i < n; i++) {
          const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
          base[i * 3] = x; base[i * 3 + 1] = y; base[i * 3 + 2] = z;
          if (y < minY) minY = y; if (y > maxY) maxY = y;
        }
        if (!(maxY - minY > 0.08) || n < 24) return;
        const D = { mesh: o, pos, base, minY, maxY, span: maxY - minY };
        o.userData.__v7Cloth = D; list.push(D);
      });
    });
    av.__clothPhys = list; av.__clothPhysKey = key;
    return list;
  }
  function applyClothPhysics(av, sp, t, w, dt) {
    return; // v8：衣服不再改顶点（只保留骨骼刚性绑定 + 领带轻量摆动），彻底避免人物与衣服穿模
    const list = ensureClothPhys(av);
    if (!list || !list.length) return;
    av.__cpFrame = (av.__cpFrame || 0) + 1;
    if (av.__cpFrame % 2) return;
    const lateral = sp.hairL.x + Math.sin(t * 2.6) * 0.004 * (0.3 + w) + Math.sin(t * 7.1) * 0.006 * w;
    const fwd = sp.hairF.x + Math.cos(t * 2.1) * 0.004 * (0.3 + w) + Math.sin(t * 8.3) * 0.007 * w;
    for (let k = 0; k < list.length; k++) {
      const D = list[k], pos = D.pos, base = D.base;
      const hemTop = D.maxY - D.span * 0.24;
      for (let i = 0; i < pos.count; i++) {
        const by = base[i * 3 + 1];
        if (by > hemTop) continue;
        const u = clamp((D.maxY - by) / D.span, 0, 1);
        const s = u * u;
        pos.setXYZ(i,
          base[i * 3] + clamp(lateral, -0.05, 0.05) * s * 1.6,
          by,
          base[i * 3 + 2] + clamp(fwd, -0.05, 0.05) * s * 1.6);
      }
      pos.needsUpdate = true;
    }
  }
  function applyTiePhysics(av, t, w, dt, sp) {
    const list = av.__tieMeshes;
    if (!list || !list.length) return;
    const s = sp.tieL, sf = sp.tieF;
    for (let k = 0; k < list.length; k++) {
      const m = list[k], D = m.userData.__tieBase;
      if (!D) continue;
      const pos = m.geometry.attributes.position, base = D.pos;
      const h = Math.max(0.02, D.maxY - D.minY);
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
        const u = clamp((D.maxY - by) / h, 0, 1);
        // 领带是柔性链：越往下摆幅越大（u^1.35），双轴弹簧摆动 + 行走时的微风颤动
        if (u < 0.30) continue; // 只带动领带下半段，上半段死贴领口避免穿模
        const uu = Math.pow(u, 1.35) * 0.45; // v8：振幅收敛到 45%，自然微摆不飞起
        const flutterX = Math.sin(t * 7.2 + u * 4.2) * 0.006 * (0.25 + w) * uu;
        const flutterZ = Math.sin(t * 8.6 + u * 5.0) * 0.007 * (0.25 + w) * uu;
        const dx = Math.sin(s.x) * uu * h * 0.92 + flutterX;
        const dz = Math.sin(sf.x) * uu * h * 0.92 + flutterZ;
        const dy = -(1 - Math.cos(Math.min(1.2, Math.abs(s.x) + Math.abs(sf.x)))) * u * h * 0.16;
        pos.setXYZ(i, bx + dx, by + dy, bz + dz);
      }
      pos.needsUpdate = true;
    }
  }
  function buildHairPhys(av, p, key) {
    const meshes = [];
    p.scene.traverse((o) => {
      if (!o.isMesh || !o.geometry || !o.geometry.attributes.position || o.userData.__v5Cap) return;
      const pos = o.geometry.attributes.position, n = pos.count, base = new Float32Array(n * 3);
      let minY = Infinity, maxY = -Infinity;
      for (let i = 0; i < n; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        base[i * 3] = x; base[i * 3 + 1] = y; base[i * 3 + 2] = z;
        if (y < minY) minY = y; if (y > maxY) maxY = y;
      }
      meshes.push({ mesh: o, pos, base, minY, maxY });
    });
    av.__hairPhys = { key, meshes };
    av.__hairPhysVer = av.__hairVer || 0;
  }
  function applyHairPhysics(av, t, w, dt, sp) {
    const key = av.currentHair || 'hair1';
    const p = av.parts && av.parts[key];
    if (!p || !p.scene) return;
    if (!av.__hairPhys || av.__hairPhys.key !== key || av.__hairPhysVer !== (av.__hairVer || 0)) buildHairPhys(av, p, key);
    const list = av.__hairPhys.meshes;
    for (let k = 0; k < list.length; k++) {
      const D = list[k], pos = D.pos, base = D.base;
      const span = Math.max(0.03, D.maxY - D.minY);
      const tipStart = D.maxY - span * 0.55;
      for (let i = 0; i < pos.count; i++) {
        const bx = base[i * 3], by = base[i * 3 + 1], bz = base[i * 3 + 2];
        if (by > tipStart) continue;
        const f = clamp((tipStart - by) / (tipStart - D.minY || 1), 0, 1);
        const ff = f * f;
        const swayX = sp.hairL.x * 0.55 + Math.sin(t * 1.8 + by * 17) * 0.0007 + Math.sin(t * 6.2 + by * 21) * 0.0006 * w;
        const swayZ = sp.hairF.x * 0.5 + Math.cos(t * 1.5 + bx * 16) * 0.0006 + Math.sin(t * 7.0 + bx * 19) * 0.0006 * w;
        pos.setXYZ(i, bx + swayX * ff, by, bz + swayZ * ff);
      }
      pos.needsUpdate = true;
    }
  }
  function restoreHairPhys(av) {
    const dat = av.__hairPhys;
    if (!dat) return;
    dat.meshes.forEach((D) => { const pos = D.pos, base = D.base; for (let i = 0; i < pos.count; i++) pos.setXYZ(i, base[i * 3], base[i * 3 + 1], base[i * 3 + 2]); pos.needsUpdate = true; });
    av.__hairPhys = null;
  }
  function applyPhysics(av, dt) {
    if (!av.body || !av.body.bones) return;
    dt = Math.min(0.05, Math.max(0.004, dt || 0.016));
    let phys = { chest: false, hip: false, penis: false, hair: false, cloth: false };
    try { const st = window.__ling && window.__ling.state(); if (st && st.look && st.look.phys) phys = st.look.phys; } catch (e) {}
    const on = (k) => phys[k] === true;
    const mv = window.__move21 && window.__move21.state;
    const ph = av.__phys || (av.__phys = { t: 0, walk: 0 });
    ph.t += dt;
    const moving = mv && mv.moving ? 1 : 0;
    ph.walk += (moving - ph.walk) * Math.min(1, dt * 4);
    const t = ph.t, w = ph.walk;

    // --- 真实运动驱动：从 groupOffset / groupYaw / 身体起伏求速度、加速度、转身角速度 ---
    const go = av.groupOffset || { x: 0, z: 0 };
    const yaw = av.groupYaw || 0;
    const rootY = av.modelRoot ? av.modelRoot.position.y : 0;
    let prev = ph.prev;
    if (!prev) prev = ph.prev = { x: go.x, z: go.z, yaw: yaw, rootY: rootY, vx: 0, vz: 0, vyaw: 0, vy: 0, ax: 0, az: 0, ayaw: 0, ay: 0 };
    const vx = (go.x - prev.x) / dt, vz = (go.z - prev.z) / dt, vyaw = (yaw - prev.yaw) / dt, vy = (rootY - prev.rootY) / dt;
    const sm = Math.min(1, dt * 14);
    const vxs = prev.vx + (vx - prev.vx) * sm, vzs = prev.vz + (vz - prev.vz) * sm;
    const vyaws = prev.vyaw + (vyaw - prev.vyaw) * sm, vys = prev.vy + (vy - prev.vy) * sm;
    const ax = clamp((vxs - prev.vx) / dt, -14, 14), az = clamp((vzs - prev.vz) / dt, -14, 14);
    const ayaw = clamp((vyaws - prev.vyaw) / dt, -12, 12), ay = clamp((vys - prev.vy) / dt, -16, 16);
    prev.x = go.x; prev.z = go.z; prev.yaw = yaw; prev.rootY = rootY;
    prev.vx = vxs; prev.vz = vzs; prev.vyaw = vyaws; prev.vy = vys;
    // 转为角色本地坐标：右 = (cos, -sin)，前 = (sin, cos)
    const cy = Math.cos(yaw), sy = Math.sin(yaw);
    const axLocal = ax * cy - az * sy;
    const azLocal = ax * sy + az * cy;
    // 角速度带来的离心加速度
    const cYaw = clamp(vyaws * 0.22 + ayaw * 0.02, -0.9, 0.9);
    const sp = av.__physSpring || (av.__physSpring = {
      tieL: { x: 0, v: 0 }, tieF: { x: 0, v: 0 }, hairL: { x: 0, v: 0 }, hairF: { x: 0, v: 0 },
      chest: { x: 0, v: 0 }, hip: { x: 0, v: 0 }
    });
    const isMoving = w > 0.05;
    // 领带：加速度反向滞后 + 转身离心 + 微风；阻尼弹簧（约 2Hz 固有频率）
    const tieTargetL = clamp(-axLocal * 0.040 - cYaw * 0.09 + (isMoving ? Math.sin(t * 6.4) * 0.055 * w : 0), -0.42, 0.42);
    const tieTargetF = clamp(-azLocal * 0.038 + (isMoving ? Math.sin(t * 5.3 + 0.7) * 0.040 * w : Math.sin(t * 1.35) * 0.018), -0.36, 0.36);
    physSpring(sp.tieL, tieTargetL, 145, 7.2, dt, 0.62);
    physSpring(sp.tieF, tieTargetF, 130, 7.0, dt, 0.55);
    // 头发：转身甩动 + 走动重心变化
    physSpring(sp.hairL, clamp(-axLocal * 0.020 - cYaw * 0.11, -0.16, 0.16), 46, 4.2, dt, 0.30);
    physSpring(sp.hairF, clamp(-azLocal * 0.018 + Math.sin(t * 1.6) * 0.006, -0.14, 0.14), 40, 4.0, dt, 0.26);
    // 胸臀抖动：由垂直加速度/落步冲击驱动弹簧
    const bounce = clamp(-ay * 0.55 + Math.sin(t * 5.2) * 0.05 * w, -0.12, 0.12);
    physSpring(sp.chest, bounce, 82, 5.6, dt, 0.22);
    physSpring(sp.hip, bounce * 0.9 + clamp(-cYaw * 0.08, -0.08, 0.08), 66, 5.0, dt, 0.20);

    const gq = new T.Quaternion();
    if (av.group) av.group.getWorldQuaternion(gq); else gq.identity();
    const rightAxis = new T.Vector3(1, 0, 0).applyQuaternion(gq).normalize();
    const add = (name, worldAxis, ang) => {
      if (Math.abs(ang) < 1e-5) return;
      const b = av.body.bones[name]; if (!b) return;
      const ax2 = worldAxis.clone();
      if (b.parent) { b.parent.updateWorldMatrix(true, false); const pq = new T.Quaternion(); b.parent.getWorldQuaternion(pq); ax2.applyQuaternion(pq.invert()).normalize(); }
      b.quaternion.multiply(new T.Quaternion().setFromAxisAngle(ax2, ang));
      if (b.updateMatrix) b.updateMatrix();
    };
    const X = rightAxis, Z = new T.Vector3(0, 0, 1);
    const sj = av.shapeValues || {};
    const kHip = 1.6 * clamp(num(sj.hipJiggle, 0.6), 0, 1);
    const kChest = 1.6 * clamp(num(sj.chestJiggle, 0.6), 0, 1);
    const kPenis = 1.6 * clamp(num(sj.penisJiggle, 0.6), 0, 1);
    if (on('hip')) {
      add('pigu_l', X, sp.hip.x * kHip);
      add('pigu_r', X, sp.hip.x * kHip * 0.85 + sp.hairL.x * 0.08 * kHip);
    }
    if (on('chest')) {
      const a = sp.chest.x * kChest;
      add('c_breast_01_l', X, a); add('c_breast_01_r', X, a);
      add('c_breast_02_l', X, a * 0.72); add('c_breast_02_r', X, a * 0.72);
    }
    if (on('penis')) {
      const hardv = av.__erect ? av.__erect.cur : 0;
      const kw = (0.55 + 0.45 * (1 - hardv)) * kPenis;
      const a = (sp.chest.x * 0.5 + sp.hairF.x * 0.4 + w * 0.05 * Math.sin(t * 6.5)) * kw;
      add('c_root_x_001', X, a);
      add('c_root_x_001', Z, sp.hairL.x * 0.25 * kw + Math.sin(t * 1.5) * 0.010 * kw);
      add('c_root_x_002', X, sp.hip.x * 0.5 * kw);
    }
    if (on('cloth')) {
      if (!av.__tieMeshes || av.__tieOutfitKey !== (av.currentOutfit || []).join(',')) ensureTieData(av);
      applyTiePhysics(av, t, w, dt, sp);
      try { applyClothPhysics(av, sp, t, w, dt); } catch (e) {}
    }
    // v8：短发不做顶点物理，完全跟随骨骼绑定（不悬空/不飞起）；仅长发保留轻微物理
    const hairLong = /long|hair7|hair8|hair9|长发/i.test(av.currentHair || '');
    if (on('hair') && hairLong) applyHairPhysics(av, t, w, dt, sp);
    else if (av.__hairPhys) restoreHairPhys(av);
    syncHairBones(av);
  }

  /* ========================================================================
   * 11. 物品编辑器（人台 + 单件 6DOF/缩放/透明度/染色） + 外部模型 / DLC 导入
   * ====================================================================== */
  function applyItemTransforms(av) {
    let st = null;
    try { st = window.__ling && window.__ling.state ? window.__ling.state() : null; } catch (e) {}
    if (!st) return;
    const edits = st.look.itemEdit || {};
    const parts = av.parts || {};
    Object.keys(parts).forEach((k) => {
      if (k.indexOf('cloth_') !== 0) return;
      const id = k.slice(6), p = parts[k];
      if (!p || !p.scene) return;
      const rec = edits[id] || {};
      const applyTo = (scene) => {
        if (!scene) return;
        if (!scene.userData) scene.userData = {};
        if (!scene.userData.__edBase) scene.userData.__edBase = { p: scene.position.clone(), q: scene.quaternion.clone(), s: scene.scale.clone() };
        const B = scene.userData.__edBase;
        scene.position.set(B.p.x + (rec.x || 0), B.p.y + (rec.y || 0), B.p.z + (rec.z || 0));
        const q = new T.Quaternion().setFromEuler(new T.Euler((rec.rx || 0) * Math.PI / 180, (rec.ry || 0) * Math.PI / 180, (rec.rz || 0) * Math.PI / 180, 'XYZ'));
        scene.quaternion.copy(B.q).multiply(q);
        const sc = rec.s == null ? 1 : rec.s;
        scene.scale.set(B.s.x * sc, B.s.y * sc, B.s.z * sc);
      };
      if (p.extra) {
        if (id === 'stockings' && av.__sockMeshes) av.__sockMeshes.forEach(applyTo);
        else applyTo(p.scene);
      } else applyTo(p.scene);
      try {
        if (av.eachMaterial) av.eachMaterial(p, (m) => {
          if (!m) return;
          if (!m.userData) m.userData = {};
          if (!m.userData.__edBaseColor) m.userData.__edBaseColor = m.color.clone();
          if (rec.color) m.color.copy(m.userData.__edBaseColor).multiply(new T.Color(rec.color));
          else m.color.copy(m.userData.__edBaseColor);
          if (m.userData.__edBaseOpacity === undefined) m.userData.__edBaseOpacity = m.opacity == null ? 1 : m.opacity;
          if (m.userData.__edBaseTransparent === undefined) m.userData.__edBaseTransparent = !!m.transparent;
          const op = rec.op == null ? 1 : rec.op;
          m.opacity = m.userData.__edBaseOpacity * op;
          m.transparent = m.userData.__edBaseTransparent || m.opacity < 0.999;
          m.needsUpdate = true;
        });
      } catch (e) {}
    });
  }
  function editorPrevOutfit(av, items) {
    av.__editorState = av.__editorState || { items: items.slice(), prev: (av.currentOutfit || []).slice(), active: false };
    return av.__editorState;
  }
  function enterItemEditor(av, id) {
    const L = window.__ling, st = L.state();
    let ed = av.__editorState;
    if (!ed || !ed.active) {
      ed = { active: true, items: [id], prev: (st.look.outfit || []).slice() };
      av.__editorState = ed;
    } else {
      if (ed.items.indexOf(id) < 0) ed.items.push(id);
    }
    st.ui.editingItem = id; st.ui.editItem = id;
    av.setOutfit(ed.items.slice());
    try { if (window.__v54 && window.__v54.onEditorEnter) window.__v54.onEditorEnter(av); } catch (e) {}
    L.save(); L.rerender();
  }
  function exitItemEditor(av) {
    const L = window.__ling, st = L.state();
    const ed = av.__editorState;
    if (ed && ed.active) {
      av.__editorState = { active: false, items: [], prev: (st.look.outfit || []).slice() };
      av.setOutfit(st.look.outfit.slice());
    }
    st.ui.editingItem = '';
    try { if (window.__v54 && window.__v54.onEditorExit) window.__v54.onEditorExit(av); } catch (e) {}
    L.save(); L.rerender();
  }
  function setupModelImport(av) {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.glb,.gltf,model/gltf-binary,model/gltf+json'; inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const url = URL.createObjectURL(f);
      const loader = new T.GLTFLoader();
      loader.load(url, (gltf) => {
        try {
          const id = 'custom_' + Date.now().toString(36);
          const nm = f.name.replace(/\.[^.]+$/, '');
          CAT.CLOTHES[id] = { name: nm, file: null, slot: 'accessory' };
          const scene = gltf.scene || (gltf.scenes && gltf.scenes[0]);
          if (!scene) throw new Error('空模型');
          scene.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; } });
          av.modelRoot.add(scene);
          av.__imported = av.__imported || {};
          av.__imported['cloth_' + id] = { scene, bones: {}, base: {}, kind: 'cloth', extra: true };
          av.parts['cloth_' + id] = av.__imported['cloth_' + id];
          if (window.toast) window.toast('已导入模型：' + nm + '（在物品编辑器里调整位置）');
          enterItemEditor(av, id);
        } catch (e) { if (window.toast) window.toast('导入失败：' + (e && e.message ? e.message : e)); }
        URL.revokeObjectURL(url);
      }, undefined, (err) => {
        URL.revokeObjectURL(url);
        if (window.toast) window.toast('导入失败：模型无法解析（仅支持 .glb/.gltf）');
      });
      inp.value = '';
    };
    return inp;
  }
  function setupPakImport() {
    const inp = document.createElement('input');
    inp.type = 'file'; inp.accept = '.pak,.zip,.utoc,.ucas'; inp.style.display = 'none';
    document.body.appendChild(inp);
    inp.onchange = () => {
      const f = inp.files && inp.files[0]; if (!f) return;
      const rd = new FileReader();
      rd.onload = () => {
        let info = '已登记 ' + f.name;
        try {
          const buf = new Uint8Array(rd.result);
          const dv = new DataView(rd.result);
          // 在末尾附近找 UE pak magic 0x5A6F12E1
          let magic = -1;
          for (let i = Math.max(0, buf.length - 512); i < buf.length - 4; i++) {
            if (dv.getUint32(i, true) === 0x5A6F12E1) { magic = i; break; }
          }
          if (magic >= 0) {
            const ver = dv.getInt32(magic + 4, true);
            const idxOff = Number(dv.getBigUint64(magic + 8, true));
            const idxSize = Number(dv.getBigUint64(magic + 16, true));
            info = 'UE Pak v' + ver + ' 索引 ' + idxOff + ' / ' + idxSize + ' 字节 · 已登记（PAK 内 UE 资源转换器未内置，入口保留）';
          } else info = '已登记（未识别为 UE4/UE5 PAK；ZIP/其他格式暂不解析）';
        } catch (e) {}
        try {
          const reg = JSON.parse(localStorage.getItem('wz_dlc_registry') || '[]');
          reg.push({ name: f.name, size: f.size, time: Date.now(), info });
          localStorage.setItem('wz_dlc_registry', JSON.stringify(reg));
        } catch (e) {}
        if (window.toast) window.toast(info);
      };
      rd.readAsArrayBuffer(f);
      inp.value = '';
    };
    return inp;
  }
  function setupPrivateClick(av) {
    const canvas = av.canvas || document.getElementById('view');
    if (!canvas) return;
    let down = null;
    canvas.addEventListener('pointerdown', (e) => { down = { x: e.clientX, y: e.clientY, t: Date.now() }; }, true);
    canvas.addEventListener('pointerup', (e) => {
      try {
        if (!down) return;
        const dx = e.clientX - down.x, dy = e.clientY - down.y;
        const isClick = Math.abs(dx) + Math.abs(dy) < 8 && (Date.now() - down.t) < 450;
        down = null;
        if (!isClick || !av.camera || !av.body) return;
        const rect = canvas.getBoundingClientRect();
        const px = e.clientX - rect.left, py = e.clientY - rect.top;
        const proj = (boneName) => {
          const b = av.body.bones[boneName]; if (!b) return null;
          const v = new T.Vector3().setFromMatrixPosition(b.matrixWorld).project(av.camera);
          return { x: (v.x * 0.5 + 0.5) * rect.width, y: (-v.y * 0.5 + 0.5) * rect.height, z: v.z };
        };
        const priv = SHAFT.map(proj).filter(Boolean);
        let hitPriv = false;
        priv.forEach((p) => { if (Math.hypot(p.x - px, p.y - py) < Math.max(26, rect.width * 0.06)) hitPriv = true; });
        if (hitPriv) {
          const st = window.__ling.state();
          st.look.penisHard = true;
          setErectTarget(av, 1);
          try { av.playAction('touch1'); } catch (e) {}
          try { av.playExpression && av.playExpression('shy'); } catch (e) {}
          if (window.toast) window.toast('触摸私处…慢慢勃起了');
          if (window.refreshPanels) window.refreshPanels();
          return;
        }
        const head = proj('head');
        if (head && Math.hypot(head.x - px, head.y - py) < Math.max(34, rect.width * 0.09)) {
          try { av.playExpression && av.playExpression('happy'); } catch (e) {}
          if (window.toast) window.toast('摸摸头…');
        }
      } catch (err) {}
    }, true);
  }
  let modelImportInput = null, pakImportInput = null;
  function getImportInput(av, kind) {
    if (kind === 'model') { if (!modelImportInput) modelImportInput = setupModelImport(av); return modelImportInput; }
    if (!pakImportInput) pakImportInput = setupPakImport();
    return pakImportInput;
  }

  /* ---------------- UI 委托（颜色/样式/开关/物品编辑/导入） ---------------- */
  document.addEventListener('click', function (e) {
    const t = e.target && e.target.closest ? e.target.closest('[data-penishard],[data-linkpubic],[data-phys],[data-edit-item],[data-editor-enter],[data-editor-exit],[data-editor-remove],[data-editor-import],[data-editor-pak],[data-item-reset],[data-item-color-clear]') : null;
    if (!t) return;
    const L = window.__ling; if (!L) return;
    const av = L.AV, st = L.state();
    try {
      if (t.hasAttribute('data-penishard')) {
        st.look.penisHard = !st.look.penisHard;
        setErectTarget(av, st.look.penisHard ? 1 : 0);
        L.save(); L.rerender(); return;
      }
      if (t.hasAttribute('data-linkpubic')) {
        st.look.linkPubic = !(st.look.linkPubic !== false);
        if (st.look.linkPubic) { st.look.colors.pubic = st.look.colors.hair || av.colors.hair; av.setColors({ pubic: st.look.colors.pubic }); }
        L.save(); L.rerender(); return;
      }
      if (t.hasAttribute('data-phys')) {
        const k = t.dataset.phys;
        st.look.phys = Object.assign({ chest: true, hip: true, penis: true, hair: true, cloth: true }, st.look.phys || {});
        st.look.phys[k] = st.look.phys[k] !== true;
        if (k === 'hair' && st.look.phys[k] !== true) restoreHairPhys(av);
        L.save(); L.rerender(); return;
      }
      if (t.hasAttribute('data-edit-item')) {
        const id = t.dataset.editItem;
        st.ui.editItem = id;
        if (av.__editorState && av.__editorState.active) enterItemEditor(av, id);
        else { L.save(); L.rerender(); }
        return;
      }
      if (t.hasAttribute('data-editor-enter')) {
        enterItemEditor(av, t.dataset.itemId || st.ui.editItem || st.ui.editingItem || Object.keys(CAT.CLOTHES)[0]);
        return;
      }
      if (t.hasAttribute('data-editor-exit')) { exitItemEditor(av); return; }
      if (t.hasAttribute('data-editor-remove')) {
        const ed = av.__editorState;
        if (ed && ed.active) {
          const id = st.ui.editItem;
          ed.items = ed.items.filter((x) => x !== id);
          av.setOutfit(ed.items.slice());
          L.rerender();
        }
        return;
      }
      if (t.hasAttribute('data-editor-import')) { getImportInput(av, 'model').click(); return; }
      if (t.hasAttribute('data-editor-pak')) { getImportInput(av, 'pak').click(); return; }
      if (t.hasAttribute('data-item-color-clear')) {
        const id = t.dataset.itemColorClear;
        st.look.itemEdit = st.look.itemEdit || {};
        const rec = st.look.itemEdit[id] || (st.look.itemEdit[id] = {});
        rec.color = '';
        applyItemTransforms(av); L.save(); L.rerender(); return;
      }
      if (t.hasAttribute('data-item-reset')) {
        const id = t.dataset.itemId, f = t.dataset.itemReset;
        st.look.itemEdit = st.look.itemEdit || {};
        const rec = st.look.itemEdit[id] || (st.look.itemEdit[id] = {});
        rec[f] = f === 's' || f === 'op' ? 1 : 0;
        applyItemTransforms(av); L.save(); L.rerender(); return;
      }
    } catch (err) { console.warn('[enhance] ui', err); }
  });
  document.addEventListener('input', function (e) {
    const t = e.target; if (!t || !t.dataset) return;
    const L = window.__ling; if (!L) return;
    const st = L.state(), av = L.AV;
    try {
      if (t.dataset.itemTf) {
        const id = t.dataset.itemId, f = t.dataset.itemTf;
        st.look.itemEdit = st.look.itemEdit || {};
        const rec = st.look.itemEdit[id] || (st.look.itemEdit[id] = {});
        const v = parseFloat(t.value) || 0;
        rec[f] = (f === 'x' || f === 'y' || f === 'z') ? v / 1000 : v;
        const sv = t.closest('.slider') && t.closest('.slider').querySelector('.sl-val');
        if (sv) sv.textContent = (f === 'x' || f === 'y' || f === 'z') ? String(Math.round(v)) : Number(v).toFixed(f === 's' || f === 'op' ? 2 : 0);
        applyItemTransforms(av); L.save();
      } else if (t.dataset.itemColor !== undefined) {
        const id = t.dataset.itemColor;
        st.look.itemEdit = st.look.itemEdit || {};
        const rec = st.look.itemEdit[id] || (st.look.itemEdit[id] = {});
        rec.color = t.value;
        const row = t.closest('.color-row'); if (row) { const dot = row.querySelector('.color-dot'); if (dot) dot.style.background = t.value; const sp = row.querySelector('span'); if (sp) sp.textContent = t.value; }
        applyItemTransforms(av); L.save();
      }
    } catch (err) {}
  });

  window.__enhance = {
    version: '2.0',
    SHAFT,
    enterEditor(av, id) { return enterItemEditor(av, id); },
    exitEditor(av) { return exitItemEditor(av); },
    get av() { return window.__ling && window.__ling.AV; },
    async checkAnims() { const out = []; const a = this.av; for (const f of (window.__ANIMS || []).map((x) => x.file)) { const c = await a.loadClip('models/orig/anims/' + f); out.push({ file: f, ok: !!c, duration: c ? c.duration : 0 }); } return out; }
  };
})();

