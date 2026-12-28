/* js/patch200.js */
/* ==========================================================================
 * 屋中男友 v2.1 单应用深度融合（patch200）
 * 1) 一个应用、一套界面：官方场景、扩展包（DLC）与说明全部并入左侧「资源」面板
 * 2) 五官精细调整：34 个独立部位 × 10 轴（位移/旋转/缩放）× 单边/对称
 * 3) 左侧「画面」独立面板：画质档位、渲染精度、SSAA、阴影分辨率、贴图质感、
 *    官方/融合光影、曝光与灯光、亮度对比度饱和度、自动降配与实时 FPS
 * 4) DLC 场景底图与音频播放、设置/关于注入、全局返回
 * ========================================================================== */
(function (global) {
  'use strict';
  const T = global.THREE;
  const AVProto = global.Avatar && global.Avatar.prototype;
  const $ = (s, p) => (p || document).querySelector(s);
  const $$ = (s, p) => Array.prototype.slice.call((p || document).querySelectorAll(s));
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const esc = (s) => String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const NB = () => global.NativeBridge || null;
  const toast = (m, t) => { try { if (global.toast) global.toast(m, t || 2200); } catch (e) {} };
  const deep = (o) => { try { return JSON.parse(JSON.stringify(o)); } catch (e) { return o; } };
  const fmtNum = (v) => { const n = Number(v) || 0; return Math.abs(n - Math.round(n)) < 1e-6 ? String(Math.round(n)) : n.toFixed(1); };
  const stateOf = () => (global.__ling && global.__ling.state ? global.__ling.state() : null);
  const avOf = () => (global.__ling && global.__ling.AV) || null;
  const saveSoon = () => { if (global.__ling && global.__ling.save) { try { global.__ling.save(); } catch (e) {} } };

  /* ======================================================================
   * 一、五官精细调整 v2（34 个部位，坐标按 body_morph.glb 真实表面重新标定）
   * ====================================================================== */
  const FINE2_AXES = [
    ['tx', '左右平移 X', '位移', -25, 25, 0.5, 'mm'],
    ['ty', '上下平移 Y', '位移', -25, 25, 0.5, 'mm'],
    ['tz', '前后平移 Z', '位移', -25, 25, 0.5, 'mm'],
    ['rx', '上下俯仰旋转 X', '旋转', -60, 60, 1, '°'],
    ['ry', '左右转向旋转 Y', '旋转', -60, 60, 1, '°'],
    ['rz', '平面顺逆旋转 Z', '旋转', -60, 60, 1, '°'],
    ['sx', '左右宽度缩放 X', '缩放', -40, 40, 1, '%'],
    ['sy', '上下高度缩放 Y', '缩放', -40, 40, 1, '%'],
    ['sz', '前后厚度缩放 Z', '缩放', -40, 40, 1, '%'],
    ['s', '整体等比缩放', '缩放', -40, 40, 1, '%']
  ];
  const FINE2_GROUPS = [
    ['all', '全部'], ['brow', '眉部'], ['eye', '眼部'], ['nose', '鼻部'], ['mouth', '唇口'], ['face', '轮廓'], ['body', '身材']
  ];
  const FINE2 = [
    // 眉部（程序化毛丝眉形：|x| 0.0126~0.0528，y 1.717~1.726，贴肤 z≈0.10~0.105）
    { id: 'brow_inner', name: '眉头', sub: '眉起点 · 毛流根', glyph: '眉', group: 'brow', cat: 'brow', paired: true, c: [0.0178, 1.7172, 0.104], r: [0.0095, 0.0080, 0.016] },
    { id: 'brow_mid', name: '眉中', sub: '眉腰主体', glyph: '眉', group: 'brow', cat: 'brow', paired: true, c: [0.0320, 1.7222, 0.101], r: [0.0105, 0.0080, 0.016] },
    { id: 'brow_peak', name: '眉峰', sub: '眉弓最高点', glyph: '峰', group: 'brow', cat: 'brow', paired: true, c: [0.0428, 1.7212, 0.096], r: [0.0090, 0.0072, 0.015] },
    { id: 'brow_tail', name: '眉尾', sub: '收尖去向', glyph: '尾', group: 'brow', cat: 'brow', paired: true, c: [0.0506, 1.7166, 0.090], r: [0.0082, 0.0062, 0.014] },

    // 眼部（真实眼洞中心 |x|=0.0330, y=1.6998, 半宽 13mm 半高 5.1mm）
    { id: 'eye_inner', name: '内眼角', sub: '眼头 / 泪阜侧', glyph: '眼', group: 'eye', cat: 'eye', paired: true, c: [0.0200, 1.6995, 0.091], r: [0.0082, 0.0058, 0.015] },
    { id: 'eye_outer', name: '外眼角', sub: '眼尾 / 外眦', glyph: '角', group: 'eye', cat: 'eye', paired: true, c: [0.0465, 1.7000, 0.085], r: [0.0085, 0.0060, 0.014] },
    { id: 'eyelid_up_in', name: '上眼睑·内', sub: '上睑内侧', glyph: '睑', group: 'eye', cat: 'eye', paired: true, c: [0.0230, 1.7030, 0.091], r: [0.0090, 0.0048, 0.014] },
    { id: 'eyelid_up_mid', name: '上眼睑·中', sub: '上睑中央弧', glyph: '睑', group: 'eye', cat: 'eye', paired: true, c: [0.0330, 1.7052, 0.090], r: [0.0100, 0.0046, 0.014] },
    { id: 'eyelid_up_out', name: '上眼睑·外', sub: '上睑外侧', glyph: '睑', group: 'eye', cat: 'eye', paired: true, c: [0.0430, 1.7030, 0.086], r: [0.0090, 0.0048, 0.013] },
    { id: 'eyelid_low', name: '下眼睑', sub: '下睑下至', glyph: '睑', group: 'eye', cat: 'skin', paired: true, c: [0.0330, 1.6952, 0.089], r: [0.0140, 0.0046, 0.014] },
    { id: 'double_lid', name: '双眼皮', sub: '重睑折痕', glyph: '双', group: 'eye', cat: 'skin', paired: true, c: [0.0330, 1.7040, 0.091], r: [0.0115, 0.0038, 0.013] },
    { id: 'aegyo', name: '卧蚕', sub: '下睑睑板前隆起', glyph: '蚕', group: 'eye', cat: 'skin', paired: true, c: [0.0330, 1.6926, 0.091], r: [0.0120, 0.0050, 0.013] },

    // 鼻部（鼻尖 y≈1.663 z≈0.112，鼻翼 |x|≈0.016, y≈1.660）
    { id: 'nose_root', name: '山根', sub: '鼻根起点', glyph: '鼻', group: 'nose', cat: 'skin', paired: false, c: [0.0000, 1.7030, 0.095], r: [0.0150, 0.0150, 0.020] },
    { id: 'nose_bridge', name: '鼻梁', sub: '鼻背 · 鼻中段', glyph: '梁', group: 'nose', cat: 'skin', paired: false, c: [0.0000, 1.6830, 0.101], r: [0.0140, 0.0180, 0.020] },
    { id: 'nose_tip', name: '鼻头', sub: '鼻尖', glyph: '鼻', group: 'nose', cat: 'skin', paired: false, c: [0.0000, 1.6630, 0.112], r: [0.0170, 0.0140, 0.022] },
    { id: 'nose_wing', name: '鼻翼', sub: '左右鼻翼', glyph: '翼', group: 'nose', cat: 'skin', paired: true, c: [0.0160, 1.6595, 0.100], r: [0.0120, 0.0110, 0.018] },
    { id: 'columella', name: '鼻小柱', sub: '鼻底中间', glyph: '柱', group: 'nose', cat: 'skin', paired: false, c: [0.0000, 1.6535, 0.105], r: [0.0080, 0.0090, 0.016] },

    // 唇口（真实口裂 y≈1.640，上唇峰 y≈1.647，下唇 y≈1.632，嘴角 |x|≈0.023）
    { id: 'philtrum', name: '人中', sub: '人中沟', glyph: '人', group: 'mouth', cat: 'skin', paired: false, c: [0.0000, 1.6508, 0.101], r: [0.0090, 0.0065, 0.016] },
    { id: 'lip_peak', name: '唇峰', sub: '上唇双峰', glyph: '唇', group: 'mouth', cat: 'skin', paired: true, c: [0.0062, 1.6465, 0.099], r: [0.0075, 0.0060, 0.017] },
    { id: 'lip_tubercle', name: '唇珠', sub: '上唇正中突点', glyph: '珠', group: 'mouth', cat: 'skin', paired: false, c: [0.0000, 1.6430, 0.100], r: [0.0072, 0.0060, 0.016] },
    { id: 'lip_upper_mid', name: '上唇中', sub: '上唇主体', glyph: '唇', group: 'mouth', cat: 'skin', paired: false, c: [0.0000, 1.6458, 0.099], r: [0.0130, 0.0062, 0.018] },
    { id: 'lip_upper_side', name: '上唇侧', sub: '上唇两侧', glyph: '唇', group: 'mouth', cat: 'skin', paired: true, c: [0.0125, 1.6438, 0.097], r: [0.0110, 0.0065, 0.017] },
    { id: 'lip_lower_mid', name: '下唇中', sub: '下唇主体', glyph: '唇', group: 'mouth', cat: 'skin', paired: false, c: [0.0000, 1.6328, 0.097], r: [0.0130, 0.0072, 0.017] },
    { id: 'lip_lower_side', name: '下唇侧', sub: '下唇两侧', glyph: '唇', group: 'mouth', cat: 'skin', paired: true, c: [0.0120, 1.6342, 0.095], r: [0.0100, 0.0065, 0.016] },
    { id: 'mouth_corner', name: '嘴角', sub: '口角上下前后', glyph: '角', group: 'mouth', cat: 'skin', paired: true, c: [0.0232, 1.6390, 0.094], r: [0.0100, 0.0075, 0.016] },

    // 面部轮廓
    { id: 'forehead_center', name: '额中', sub: '额头中央', glyph: '额', group: 'face', cat: 'skin', paired: false, c: [0.0000, 1.7500, 0.080], r: [0.0350, 0.0240, 0.040] },
    { id: 'forehead_side', name: '眉弓外侧', sub: '眉骨外段', glyph: '弓', group: 'face', cat: 'skin', paired: true, c: [0.0500, 1.7220, 0.075], r: [0.0280, 0.0200, 0.035] },
    { id: 'temple', name: '太阳穴', sub: '颞部', glyph: '颞', group: 'face', cat: 'skin', paired: true, c: [0.0680, 1.7120, 0.055], r: [0.0250, 0.0240, 0.040] },
    { id: 'cheek_front', name: '苹果肌', sub: '颧前软组织', glyph: '腮', group: 'face', cat: 'skin', paired: true, c: [0.0380, 1.6780, 0.086], r: [0.0250, 0.0220, 0.030] },
    { id: 'cheek_side', name: '脸颊外侧', sub: '颊侧轮廓', glyph: '颊', group: 'face', cat: 'skin', paired: true, c: [0.0580, 1.6700, 0.062], r: [0.0280, 0.0260, 0.040] },
    { id: 'jaw_contour', name: '下颌角', sub: '下颌折角', glyph: '颌', group: 'face', cat: 'skin', paired: true, c: [0.0600, 1.6180, 0.035], r: [0.0260, 0.0260, 0.040] },
    { id: 'chin_tip', name: '下巴尖', sub: '颏部中央', glyph: '颏', group: 'face', cat: 'skin', paired: false, c: [0.0000, 1.5980, 0.082], r: [0.0300, 0.0220, 0.032] },
    { id: 'chin_side', name: '下巴两侧', sub: '颏侧', glyph: '颏', group: 'face', cat: 'skin', paired: true, c: [0.0260, 1.6060, 0.068], r: [0.0200, 0.0200, 0.030] },
    { id: 'earlobe', name: '耳垂', sub: '左右耳垂', glyph: '耳', group: 'face', cat: 'skin', paired: true, c: [0.0900, 1.6760, 0.004], r: [0.0200, 0.0220, 0.030] },
    // v3 身材自由捏：每个部位同样是 10 轴（位置 XYZ / 旋转 XYZ / 缩放 XYZ + 等比）
    { id: 'b_neck', name: '颈部', sub: '脖子粗细与修长', glyph: '颈', group: 'body', cat: 'body', paired: false, c: [0.0, 1.525, 0.005], r: [0.105, 0.095, 0.12] },
    { id: 'b_shoulder', name: '肩部', sub: '肩宽与斜方肌', glyph: '肩', group: 'body', cat: 'body', paired: true, c: [0.195, 1.455, 0.0], r: [0.155, 0.135, 0.145] },
    { id: 'b_chest', name: '胸部', sub: '胸膛厚度与轮廓', glyph: '胸', group: 'body', cat: 'body', paired: false, c: [0.0, 1.355, 0.055], r: [0.245, 0.175, 0.20] },
    { id: 'b_waist', name: '腰腹', sub: '腰线粗细微收', glyph: '腰', group: 'body', cat: 'body', paired: false, c: [0.0, 1.16, 0.02], r: [0.235, 0.16, 0.17] },
    { id: 'b_hip', name: '胯臀', sub: '胯宽臀部饱满度', glyph: '胯', group: 'body', cat: 'body', paired: false, c: [0.0, 0.94, 0.0], r: [0.255, 0.18, 0.19] },
    { id: 'b_uarm', name: '上臂', sub: '二头肌与臂围', glyph: '臂', group: 'body', cat: 'body', paired: true, c: [0.33, 1.34, 0.0], r: [0.21, 0.25, 0.16] },
    { id: 'b_farm', name: '前臂', sub: '小臂线条', glyph: '腕', group: 'body', cat: 'body', paired: true, c: [0.50, 1.14, 0.025], r: [0.17, 0.20, 0.16] },
    { id: 'b_hand', name: '手部', sub: '手掌大小与位置', glyph: '手', group: 'body', cat: 'body', paired: true, c: [0.615, 1.055, 0.035], r: [0.13, 0.16, 0.15] },
    { id: 'b_thigh', name: '大腿', sub: '大腿围度', glyph: '腿', group: 'body', cat: 'body', paired: true, c: [0.145, 0.70, 0.0], r: [0.17, 0.26, 0.18] },
    { id: 'b_calf', name: '小腿', sub: '小腿肚与腿型', glyph: '胫', group: 'body', cat: 'body', paired: true, c: [0.145, 0.29, 0.0], r: [0.15, 0.23, 0.17] },
    { id: 'b_foot', name: '脚部', sub: '脚掌大小', glyph: '足', group: 'body', cat: 'body', paired: true, c: [0.145, 0.055, 0.045], r: [0.19, 0.13, 0.27] }
  ];
  global.__FINE_FEATURES = FINE2;      // 兼容旧补丁与历史逻辑
  global.__FINE2_AXES = FINE2_AXES;
  const _oldFineMeshes = AVProto && AVProto._fineMeshes;
  const _oldApplyFine = AVProto && AVProto.applyFineTune;
  const _oldGetFace = AVProto && (function () {
    // 通过旧 _fineMeshes('skin') 可以拿到脸部皮肤网格；保存一份引用访问器
    return function () { return _oldFineMeshes ? _oldFineMeshes.call(this, 'skin') : []; };
  })();

  function fineFaceOf(av) {
    if (!av) return null;
    try {
      const arr = _oldGetFace ? _oldGetFace.call(av) : [];
      if (arr && arr.length) return arr[0];
    } catch (e) {}
    return av._fineFace || null;
  }

  if (AVProto) {
    const _origApplyMorphsV3 = AVProto.applyMorphs;
    AVProto.applyMorphs = function () {
      _origApplyMorphsV3.apply(this, arguments);
      try { if (this.applyFaceFollowers) this.applyFaceFollowers(false); } catch (e) {}
    };
    AVProto._fineMeshes = function (cat) {
      const out = [];
      const add = (m) => { if (m && m.geometry && m.geometry.attributes && m.geometry.attributes.position && out.indexOf(m) < 0) out.push(m); };
      if (cat === 'brow') {
        (this.browMeshes || []).forEach(add);
        return out;
      }
      const face = fineFaceOf(this);
      if (cat === 'skin') { add(face); return out; }
      if (cat === 'body') {
        const ms = (this.body && this.body.meshes) || [];
        ms.forEach((m) => {
          if (!m || m === face || !m.geometry || !m.geometry.attributes || !m.geometry.attributes.position) return;
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          if (mats.some((mm) => mm && (mm.name || '') === '皮肤')) add(m);
        });
        // 衣服/鞋袜蒙皮网格一起跟随身材形变，避免皮肤动了衣服不动
        const parts = this.parts || {};
        Object.keys(parts).forEach((k) => {
          if (!/^cloth_/.test(k)) return;
          const sc = parts[k] && parts[k].scene;
          if (!sc || !sc.traverse) return;
          sc.traverse((o) => {
            if (!o || !o.isMesh || !o.geometry || !o.geometry.attributes || !o.geometry.attributes.position) return;
            const pa = o.geometry.attributes.position;
            if (pa.count > 20 && pa.array instanceof Float32Array) add(o);
          });
        });
        return out;
      }
      if (cat === 'eye' || cat === 'mouth' || cat === 'nose' || cat === 'face') {
        add(face);
        (this.lashMeshes || []).forEach(add);
        return out;
      }
      add(face);
      (this.lashMeshes || []).forEach(add);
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
      const face = fineFaceOf(this);
      if (face) strip(face);
      (this.browMeshes || []).forEach(strip);
      (this.lashMeshes || []).forEach(strip);
      ((this.body && this.body.meshes) || []).forEach((m) => { if (m !== face) strip(m); });
      try { if (this._fineMeshes) this._fineMeshes('body').forEach(strip); } catch (e) {}
    };

    AVProto.applyFineTune = function () {
      try { this._stripFineDelta(); } catch (e) {}
      const fine = this.fineTune || {};
      const allMeshes = [];
      const pushM = (m) => { if (m && allMeshes.indexOf(m) < 0) allMeshes.push(m); };
      ['brow', 'skin', 'eye', 'body'].forEach((cat) => this._fineMeshes(cat).forEach(pushM));
      if (!allMeshes.length) return;
      const acc = new Map();
      allMeshes.forEach((m) => acc.set(m, new Float32Array(m.geometry.attributes.position.array.length)));
      const tmp = new T.Vector3(), q = new T.Quaternion(), eul = new T.Euler();
      // 每种网格类别分别取网格，避免把唇部位移错误应用到眉毛上
      const meshCache = {};
      const meshesFor = (cat) => (meshCache[cat] || (meshCache[cat] = this._fineMeshes(cat)));
      FINE2.forEach((ft) => {
        const f = fine[ft.id];
        if (!f) return;
        const tx = Number(f.tx) || 0, ty = Number(f.ty) || 0, tz = Number(f.tz) || 0;
        const rx = Number(f.rx) || 0, ry = Number(f.ry) || 0, rz = Number(f.rz) || 0;
        const sx = 1 + (Number(f.sx) || 0) / 100, sy = 1 + (Number(f.sy) || 0) / 100;
        const sz = 1 + (Number(f.sz) || 0) / 100, su = 1 + (Number(f.s) || 0) / 100;
        if (!tx && !ty && !tz && !rx && !ry && !rz && !(Number(f.sx) || 0) && !(Number(f.sy) || 0) && !(Number(f.sz) || 0) && !(Number(f.s) || 0)) return;
        const side = f.side || 'both';
        const signs = ft.paired ? (side === 'left' ? [1] : side === 'right' ? [-1] : [1, -1]) : [0];
        eul.set(rx * Math.PI / 180, ry * Math.PI / 180, rz * Math.PI / 180, 'XYZ');
        q.setFromEuler(eul);
        const meshes = meshesFor(ft.cat);
        const faceRef = fineFaceOf(this);
        meshes.forEach((o) => {
          const out = acc.get(o);
          if (!out) return;
          const pos = o.geometry.attributes.position;
          const a = pos.array;
          const isFace = (o === faceRef);
          // 唇口 / 鼻部 / 轮廓只改皮肤；眼部网格同时带动皮肤与睫毛
          for (let i = 0; i < pos.count; i++) {
            const i3 = i * 3;
            const px = a[i3], py = a[i3 + 1], pz = a[i3 + 2];
            if (isFace && (pz < 0.025 || py < 1.575 || py > 1.82)) continue;
            // 网格类别为眉部时只处理眉毛顶点；脸颊等类别不再重复扫描眉毛
            let bestW = 0;
            for (let si = 0; si < signs.length; si++) {
              const sg = signs[si];
              const cx = ft.c[0] * (ft.paired ? sg : 1), cy = ft.c[1], cz = ft.c[2];
              const dx = (px - cx) / ft.r[0], dy = (py - cy) / ft.r[1], dz = (pz - cz) / ft.r[2];
              const d2 = dx * dx + dy * dy + dz * dz;
              if (d2 >= 1) continue;
              const t0 = 1 - Math.sqrt(d2);
              const w = t0 * t0 * (3 - 2 * t0);
              if (w <= 0.001) continue;
              tmp.set(px - cx, py - cy, pz - cz).applyQuaternion(q);
              tmp.x *= sx * su; tmp.y *= sy * su; tmp.z *= sz * su;
              const nx = cx + tmp.x + tx / 1000;
              const ny = cy + tmp.y + ty / 1000;
              const nz = cz + tmp.z + tz / 1000;
              out[i3] += w * (nx - px);
              out[i3 + 1] += w * (ny - py);
              out[i3 + 2] += w * (nz - pz);
              bestW = Math.max(bestW, w);
            }
            if (bestW > 0) {
              const dxv = out[i3], dyv = out[i3 + 1], dzv = out[i3 + 2];
              const mag = Math.sqrt(dxv * dxv + dyv * dyv + dzv * dzv);
              // 单点累计位移安全带：最多 5cm，防止多项叠满时顶点撕裂/变形破面
              if (mag > 0.05) { const k = 0.05 / mag; out[i3] = dxv * k; out[i3 + 1] = dyv * k; out[i3 + 2] = dzv * k; }
            }
          }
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
      try { if (this.applyFaceFollowers) this.applyFaceFollowers(false); } catch (e) {}
    };
    // 兼容旧入口：保留 patch137 的 applyPartSculpt/getLook 包装，它们会动态调用上面的 applyFineTune
  }

  function fineModified(f) {
    if (!f) return false;
    for (let i = 0; i < FINE2_AXES.length; i++) if (Math.abs(Number(f[FINE2_AXES[i][0]]) || 0) > 1e-6) return true;
    return false;
  }

  global.__fineHtml = function () {
    const av = avOf();
    const st = stateOf();
    const fine = (st && st.look && st.look.fine) || (av && av.fineTune) || {};
    const groups = ['brow', 'eye', 'nose', 'mouth', 'face', 'body'];
    const groupLabel = { brow: '眉部', eye: '眼部', nose: '鼻部', mouth: '唇口', face: '轮廓', body: '身材' };
    let h = '<div class="v2-fine-head">' +
      '<input type="text" class="v2-fine-search" id="v2FineSearch" placeholder="搜索部位：眉头 / 卧蚕 / 唇珠 / 嘴角…" autocomplete="off">' +
      '<button class="v2-btn small" data-fine2-all="open" type="button">展开</button>' +
      '<button class="v2-btn small" data-fine2-all="close" type="button">收起</button></div>';
    h += '<div class="v2-fine-bar">' + FINE2_GROUPS.map((g, i) => '<button type="button" class="v2-fg ' + (i === 0 ? 'on' : '') + '" data-fine2-group="' + g[0] + '">' + g[1] + '</button>').join('') + '</div>';
    h += '<p class="v2-fine-tip">共 <b>' + FINE2.length + '</b> 个独立部位，每项 10 轴：<b>左右 / 上下 / 前后位移（mm）</b>、<b>俯仰 / 左右 / 平面顺逆旋转（°）</b>、<b>三轴 + 等比缩放（%）</b>。成对部位可选 <b>对称 / 仅左(+X) / 仅右(-X)</b>；每个参数独立数值输入、单轴重置与整项归零，自动保存并计入撤回历史。</p>';
    groups.forEach((g) => {
      FINE2.filter((ft) => ft.group === g).forEach((ft) => {
        const f = fine[ft.id] || {};
        const mod = fineModified(f);
        const sd = f.side || 'both';
        h += '<details class="v2-fine ' + (mod ? 'mod' : '') + '" data-cat="' + ft.group + '" data-fine-card="' + ft.id + '" data-group="' + ft.group + '"' + (mod ? ' open' : '') + '>';
        h += '<summary><span class="v2-fine-ico">' + ft.glyph + '</span><span class="v2-fine-name">' + ft.name + (ft.sub ? '<em>' + ft.sub + '</em>' : '') + '</span><span class="v2-fine-dot"></span><span class="v2-fine-arrow">›</span></summary>';
        h += '<div class="v2-fine-body">';
        if (ft.paired) {
          h += '<div class="v2-side-row"><label>作用范围 · 单边 / 对称</label><select data-fine-side="' + ft.id + '">' +
            '<option value="both"' + (sd === 'both' ? ' selected' : '') + '>对称（左右一起）</option>' +
            '<option value="left"' + (sd === 'left' ? ' selected' : '') + '>仅左（+X 侧）</option>' +
            '<option value="right"' + (sd === 'right' ? ' selected' : '') + '>仅右（-X 侧）</option></select></div>';
        }
        let lastGrp = '';
        FINE2_AXES.forEach(([ax, label, grp, mn, mx, stp, unit]) => {
          if (grp !== lastGrp) { lastGrp = grp; h += '<div class="v2-fine-group">' + grp + '</div>'; }
          const v = Number(f[ax]) || 0;
          const ds = fmtNum(v);
          h += '<div class="v2-sl"><label title="' + label + '">' + (grp === '位移' ? label.replace(' 左右', ' / 左右').replace(' 上下', ' / 上下').replace(' 前后', ' / 前后') : label) + '</label>' +
            '<input type="range" data-fine="' + ft.id + ':' + ax + '" data-unit="' + unit + '" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + ds + '">' +
            '<input type="number" class="v2-num" data-fine="' + ft.id + ':' + ax + '" data-unit="' + unit + '" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + ds + '" inputmode="decimal">' +
            '<button type="button" class="v2-rst" data-fine-ax-rst="' + ft.id + ':' + ax + '" title="重置此参数">↺</button></div>';
        });
        h += '<div class="v2-fine-actions"><button type="button" class="v2-btn small" data-fine-rst="' + ft.id + '">重置「' + ft.name + '」全部参数</button></div>';
        h += '</div></details>';
      });
    });
    h += '<div class="v2-actions" style="margin-top:10px"><button type="button" class="v2-btn danger small" data-fine2-clear="1">归零全部五官精细参数</button></div>';
    return h;
  };

  function getFineObj(id, create) {
    const st = stateOf(), av = avOf();
    if (!st || !av) return null;
    st.look = st.look || {};
    st.look.fine = st.look.fine || {};
    if (create) st.look.fine[id] = Object.assign({ side: 'both' }, st.look.fine[id] || {});
    av.fineTune = st.look.fine;
    return st.look.fine[id] || null;
  }
  function refreshFineCard(id, openIfMod) {
    const card = $('[data-fine-card="' + id + '"]');
    if (!card) return;
    const st = stateOf();
    const f = st && st.look && st.look.fine ? st.look.fine[id] : null;
    const mod = fineModified(f);
    card.classList.toggle('mod', mod);
    if (openIfMod && mod) card.open = true;
  }
  function applyFineAndSave() {
    const av = avOf();
    if (av && av.applyFineTune) { try { av.applyFineTune(); } catch (e) {} }
    saveSoon();
  }
  function syncFineInputs(card, id, ax, value) {
    if (!card) return;
    const sel = '[data-fine="' + id + ':' + ax + '"]';
    $$(sel, card).forEach((el) => { if (document.activeElement !== el) el.value = fmtNum(value); else if (el.type === 'range') el.value = fmtNum(value); });
  }
  function initFine2Events() {
    if (window._v2FineBound) return;
    window._v2FineBound = true;
    const studioBody = () => $('#studioBody');
    // 输入：同步滑杆/数字框；patch137 的全局监听负责写入状态并调用 applyFineTune
    document.addEventListener('input', (e) => {
      const el = e.target;
      if (!el || !el.dataset || !el.dataset.fine) return;
      if (!el.closest || !el.closest('.v2-fine')) return;
      const parts = String(el.dataset.fine).split(':');
      if (parts.length !== 2) return;
      const id = parts[0], ax = parts[1];
      const meta = FINE2_AXES.find((a) => a[0] === ax);
      let v = parseFloat(el.value);
      if (isNaN(v)) v = 0;
      if (meta) v = clamp(v, meta[3], meta[4]);
      const card = el.closest('.v2-fine');
      syncFineInputs(card, id, ax, v);
      refreshFineCard(id, false);
      // patch137 的 document input 捕获监听可能先于本监听执行；这里再确保状态与视觉一致
      const f = getFineObj(id, true);
      if (f && Number(f[ax]) !== v) { f[ax] = v; applyFineAndSave(); }
    }, false);
    document.addEventListener('change', (e) => {
      const sel = e.target;
      if (!sel || !sel.dataset || !sel.dataset.fineSide) return;
      const id = sel.dataset.fineSide;
      const card = sel.closest('.v2-fine');
      refreshFineCard(id, false);
      const f = getFineObj(id, true);
      if (f && f.side !== sel.value) { f.side = sel.value; applyFineAndSave(); }
    }, false);
    document.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target : null;
      if (!t || !t.closest('.v2-fine, .v2-fine-head, .v2-fine-bar')) return;
      const axRst = t.closest('[data-fine-ax-rst]');
      if (axRst) {
        e.preventDefault(); e.stopPropagation();
        const parts = String(axRst.dataset.fineAxRst || '').split(':');
        if (parts.length !== 2) return;
        const f = getFineObj(parts[0], true);
        if (!f) return;
        f[parts[1]] = 0;
        const card = axRst.closest('.v2-fine');
        syncFineInputs(card, parts[0], parts[1], 0);
        refreshFineCard(parts[0], false);
        applyFineAndSave();
        return;
      }
      const rst = t.closest('[data-fine-rst]');
      if (rst) {
        e.preventDefault(); e.stopPropagation();
        const id = rst.dataset.fineRst;
        const st = stateOf();
        if (!st) return;
        const side = (st.look && st.look.fine && st.look.fine[id] && st.look.fine[id].side) || 'both';
        const card = rst.closest('.v2-fine');
        FINE2_AXES.forEach((a) => syncFineInputs(card, id, a[0], 0));
        const f = getFineObj(id, true);
        if (f) { FINE2_AXES.forEach((a) => { f[a[0]] = 0; }); f.side = side; }
        refreshFineCard(id, false);
        applyFineAndSave();
        toast('已归零');
        return;
      }
      const all = t.closest('[data-fine2-all]');
      if (all) {
        e.preventDefault();
        const open = all.dataset.fine2All === 'open';
        $$('.v2-fine', studioBody() || document).forEach((d) => { if (d.style.display !== 'none') d.open = open; });
        return;
      }
      const grp = t.closest('[data-fine2-group]');
      if (grp) {
        e.preventDefault();
        const g = grp.dataset.fine2Group;
        $$('.v2-fg', studioBody() || document).forEach((b) => b.classList.toggle('on', b === grp));
        $$('.v2-fine', studioBody() || document).forEach((d) => { d.style.display = (g === 'all' || d.dataset.group === g) ? '' : 'none'; });
        return;
      }
      const clr = t.closest('[data-fine2-clear]');
      if (clr) {
        e.preventDefault();
        const st = stateOf(), av = avOf();
        if (!st || !av) return;
        st.look = st.look || {};
        st.look.fine = {};
        av.fineTune = st.look.fine;
        applyFineAndSave();
        $$('.v2-fine', studioBody() || document).forEach((d) => {
          d.classList.remove('mod');
          d.open = false;
          const id = d.dataset.fineCard;
          FINE2_AXES.forEach((a) => syncFineInputs(d, id, a[0], 0));
          const sel = $('[data-fine-side]', d); if (sel) sel.value = 'both';
        });
        toast('五官精细参数已全部归零');
        return;
      }
    }, true);
    document.addEventListener('input', (e) => {
      if (!e.target || e.target.id !== 'v2FineSearch') return;
      const q = String(e.target.value || '').trim().toLowerCase();
      const cards = $$('.v2-fine', studioBody() || document);
      cards.forEach((d) => {
        const ft = FINE2.find((x) => x.id === d.dataset.fineCard) || {};
        const text = ((ft.name || '') + (ft.sub || '') + (ft.id || '')).toLowerCase();
        d.style.display = (!q || text.indexOf(q) >= 0) ? '' : 'none';
      });
      const activeGrp = $('.v2-fg.on', studioBody() || document);
      const g = activeGrp ? activeGrp.dataset.fine2Group : 'all';
      if (g !== 'all') cards.forEach((d) => { if (d.dataset.group !== g) d.style.display = 'none'; });
    }, false);
  }

  /* ======================================================================
   * 二、画面独立面板 v2（左侧边栏 · 画质 / 光影 / 调色）
   * ====================================================================== */
  const LIGHT_PRESETS = {
    fusion: { label: '融合', desc: '仓库版工作室光效 + 官方五灯骨架，明亮清透', hemi: 0.72, key: 1.42, fill: 0.56, rim: 0.92, warm: 0.30, warmC: '#ff9edb', keyC: '#ffe6d0', fillC: '#8fa8ff', rimC: '#c39bff', hemiSky: '#c8d4ff', hemiGround: '#1a1024', exposure: 0.99, env: 0.90 },
    official: { label: '官方', desc: '官方电脑版中性日光，肤色与场景更还原', hemi: 0.78, key: 1.54, fill: 0.54, rim: 0.42, warm: 0.12, warmC: '#ffd8b8', keyC: '#fff6ec', fillC: '#e8eeff', rimC: '#ffffff', hemiSky: '#dfe8ff', hemiGround: '#2a2622', exposure: 1.03, env: 1.00 },
    soft: { label: '柔光', desc: '柔光人像，弱化阴影，适合近景特写', hemi: 0.74, key: 1.26, fill: 0.62, rim: 0.56, warm: 0.22, warmC: '#ffb6c8', keyC: '#ffe9dc', fillC: '#b8c8ff', rimC: '#e8c8ff', hemiSky: '#d8dcff', hemiGround: '#221a24', exposure: 1.00, env: 0.94 },
    cinematic: { label: '电影', desc: '强轮廓光与低环境光，层次更深', hemi: 0.46, key: 1.48, fill: 0.28, rim: 1.28, warm: 0.34, warmC: '#ff9a62', keyC: '#ffdcc0', fillC: '#6f8cff', rimC: '#b98cff', hemiSky: '#a8b8ff', hemiGround: '#120c18', exposure: 0.94, env: 0.80 },
    scene: { label: '场景', desc: '随官方场景自动匹配氛围光', hemi: 0.72, key: 1.45, fill: 0.58, rim: 0.95, warm: 0.32, warmC: '#ff9edb', keyC: '#ffe6d0', fillC: '#8fa8ff', rimC: '#c39bff', hemiSky: '#c8d4ff', hemiGround: '#1a1024', exposure: 0.99, env: 0.90 }
  };
  const QUALITY_PRESETS = {
    low: { label: '流畅', sub: '省电优先', scale: 0.68, ssaa: false, aniso: 2, shadowRes: 1024, shadowSoft: false, shadow: true, textureBoost: false, autoQuality: true },
    mid: { label: '均衡', sub: '日常推荐', scale: 0.85, ssaa: false, aniso: 4, shadowRes: 2048, shadowSoft: true, shadow: true, textureBoost: true, autoQuality: false },
    high: { label: '高清', sub: '细节清晰', scale: 0.95, ssaa: false, aniso: 8, shadowRes: 2048, shadowSoft: true, shadow: true, textureBoost: true, autoQuality: false },
    ultra: { label: '极致', sub: '原生高精度', scale: 1.00, ssaa: false, aniso: 16, shadowRes: 4096, shadowSoft: true, shadow: true, textureBoost: true, autoQuality: false }
  };
  const VDEF = Object.assign({ ver: 2, quality: 'ultra', autoQuality: false, light: 'official', brightness: 100, contrast: 100, saturate: 102, vignette: true, grain: true },
    QUALITY_PRESETS.ultra, (function () { const l = LIGHT_PRESETS.fusion; return { exposure: l.exposure, env: l.env, key: l.key, fill: l.fill, rim: l.rim, warm: l.warm }; })());
  const V = Object.assign({}, VDEF);
  try {
    const saved = JSON.parse(localStorage.getItem('ling_visual_v2') || 'null');
    if (saved && typeof saved === 'object') Object.assign(V, saved);
  } catch (e) {}
  let autoMul = 1, fpsVal = 0, ratioCur = 0, _visRaf = 0, _heavyTimer = 0, _textureAppliedKey = '';
  function saveV() { try { localStorage.setItem('ling_visual_v2', JSON.stringify(V)); } catch (e) {} }

  function applyLightColors(av) {
    if (window.__V5Room && window.__V5Room.active) { try { window.__V5Room.relight && window.__V5Room.relight(); } catch (e) {} return; }
    const l = av.lights;
    if (!l) return;
    const p = LIGHT_PRESETS[V.light] || LIGHT_PRESETS.official;
    const set = (light, color, intensity) => {
      if (!light) return;
      try { light.color.set(color); light.intensity = intensity; } catch (e) {}
    };
    if (l.hemi) { try { l.hemi.color.set(p.hemiSky); l.hemi.groundColor.set(p.hemiGround); l.hemi.intensity = Number(V.hemi != null ? V.hemi : p.hemi); } catch (e) {} }
    set(l.key, p.keyC, Number(V.key));
    set(l.fill, p.fillC, Number(V.fill));
    set(l.rim, p.rimC, Number(V.rim));
    set(l.warm, (LIGHT_PRESETS[V.light] || LIGHT_PRESETS.official).warmC || '#ffb070', Number(V.warm));
    if (V.light === 'scene') {
      // 场景模式：精确对齐官方 avatar.setScene 的五灯配置（亮度、色温、曝光、环境光）
      const sc = (av.sceneId || 'default');
      const S = {
        default: { hemi: .72, key: 1.45, fill: .58, rim: .95, warm: .32 },
        indoor: { hemi: .55, key: 1.75, fill: .38, rim: .55, warm: .50 },
        ruin: { hemi: .62, key: 1.25, fill: .70, rim: .80, warm: .45 }
      }[sc] || { hemi: .72, key: 1.45, fill: .58, rim: .95, warm: .32 };
      try {
        l.hemi.intensity = S.hemi; l.key.intensity = S.key; l.fill.intensity = S.fill; l.rim.intensity = S.rim; l.warm.intensity = S.warm;
        if (sc === 'indoor') { l.key.color.set('#ffd4a8'); l.fill.color.set('#8f7a70'); l.hemi.color.set('#ffd9b8'); l.hemi.groundColor.set('#221410'); l.rim.color.set('#ffcf9f'); l.warm.color.set('#ff9b5e'); }
        else if (sc === 'ruin') { l.key.color.set('#ffd8b4'); l.fill.color.set('#6f9bb0'); l.rim.color.set('#82e2bc'); l.hemi.color.set('#a6cfd0'); l.hemi.groundColor.set('#0a1214'); l.warm.color.set('#ffb482'); }
        else { l.key.color.set('#ffe6d0'); l.fill.color.set('#8fa8ff'); l.hemi.color.set('#c8d4ff'); l.hemi.groundColor.set('#1a1024'); l.rim.color.set('#c39bff'); l.warm.color.set('#ff9edb'); }
      } catch (e) {}
    }
    try { av.renderer.toneMappingExposure = Number(V.exposure); } catch (e) {}
    try { if (av.scene) av.scene.environmentIntensity = Number(V.env); } catch (e) {}
  }
  function applyShadowSettings(av) {
    const r = av.renderer;
    if (!r || !r.shadowMap) return;
    r.shadowMap.enabled = !!V.shadow;
    r.shadowMap.type = V.shadowSoft ? T.PCFSoftShadowMap : T.PCFShadowMap;
    const res = clamp(Number(V.shadowRes) || 2048, 512, 4096);
    ['key', 'fill', 'rim'].forEach((k) => {
      const li = av.lights && av.lights[k];
      if (!li) return;
      try {
        li.castShadow = !!V.shadow && (k === 'key');
        if (li.shadow) {
          if (li.shadow.mapSize.x !== res || li.shadow.mapSize.y !== res) {
            li.shadow.mapSize.set(res, res);
            if (li.shadow.map) { try { li.shadow.map.dispose(); } catch (e) {} li.shadow.map = null; }
          }
          li.shadow.needsUpdate = true;
        }
      } catch (e) {}
    });
    if (r.shadowMap) r.shadowMap.needsUpdate = true;
  }
  function applyTextureSettings(av) {
    if (!av || !av.scene) return;
    let maxAniso = 16;
    try { maxAniso = av.renderer.capabilities.getMaxAnisotropy(); } catch (e) {}
    const aniso = clamp(Math.round(Number(V.aniso) || 8), 1, 16);
    const key = aniso + '|' + (V.textureBoost ? 1 : 0);
    if (key === _textureAppliedKey) return;
    _textureAppliedKey = key;
    av.scene.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        ['map', 'normalMap', 'emissiveMap', 'roughnessMap', 'metalnessMap'].forEach((k) => {
          const tx = m[k];
          if (!tx) return;
          try { tx.anisotropy = Math.min(maxAniso, aniso); } catch (e) {}
          if (V.textureBoost) {
            try { tx.magFilter = T.LinearFilter; tx.minFilter = T.LinearMipmapLinearFilter; tx.generateMipmaps = true; } catch (e) {}
          }
          try { tx.needsUpdate = true; } catch (e) {}
        });
        if (m.normalMap && m.normalScale) {
          if (!m.userData._v2BaseNs) m.userData._v2BaseNs = [m.normalScale.x, m.normalScale.y];
          const base = m.userData._v2BaseNs;
          const n = V.textureBoost ? Math.max(0.92, Math.abs(base[0])) : Math.max(0.72, Math.abs(base[0]));
          try { m.normalScale.set(n, base[1] < 0 ? -n : n); } catch (e) {}
        }
        try { m.needsUpdate = true; } catch (e) {}
      });
    });
  }
  function applyFilter(av) {
    if (!av || !av.renderer) return;
    const cv = av.renderer.domElement;
    if (cv && cv.style) cv.style.filter = 'brightness(' + (Number(V.brightness) || 100) + '%) contrast(' + (Number(V.contrast) || 100) + '%) saturate(' + (Number(V.saturate) || 100) + '%)';
    const vg = $('.vignette'); if (vg) vg.style.opacity = V.vignette ? '1' : '0';
    const gr = $('.bg-grain'); if (gr) gr.style.opacity = V.grain ? '.3' : '0';
  }
  function applyVisualNow(heavy) {
    const av = avOf();
    if (!av || !av.renderer) return;
    if (heavy !== false) {
      try {
        const dpr = Math.min(global.devicePixelRatio || 1, 2.4);
        let ratio = dpr * clamp(Number(V.scale) || 1, 0.5, 1.6) * autoMul;
        if (V.ssaa) ratio = Math.max(ratio, 1.85);
        ratio = clamp(ratio, 0.5, 3.0);
        ratioCur = ratio;
        av.renderer.setPixelRatio(ratio);
        av.autoQuality = false; /* 帧率降配由本面板统一控制，避免与 avatar 内置降配互相覆盖 */
        if (av.resize) av.resize();
        applyShadowSettings(av);
        applyTextureSettings(av);
      } catch (e) { console.warn('[v2 visual]', e); }
    }
    applyLightColors(av);
    applyFilter(av);
    updateVisLive();
  }
  function scheduleHeavy() {
    if (_heavyTimer) clearTimeout(_heavyTimer);
    _heavyTimer = setTimeout(() => { _heavyTimer = 0; applyVisualNow(true); }, 90);
  }
  function setQualityPreset(q, silent) {
    const p = QUALITY_PRESETS[q];
    if (!p) return;
    Object.assign(V, { quality: q, scale: p.scale, ssaa: p.ssaa, aniso: p.aniso, shadowRes: p.shadowRes, shadowSoft: p.shadowSoft, shadow: p.shadow, textureBoost: p.textureBoost, autoQuality: p.autoQuality });
    autoMul = 1;
    _textureAppliedKey = '';
    saveV();
    if (!silent) { applyVisualNow(true); renderVisualBody(); toast('画质 · ' + p.label); }
  }
  function setLightPreset(key, silent) {
    const p = LIGHT_PRESETS[key];
    if (!p) return;
    V.light = key;
    V.exposure = p.exposure; V.env = p.env; V.key = p.key; V.fill = p.fill; V.rim = p.rim; V.warm = p.warm;
    V.brightness = 100; V.contrast = key === 'cinematic' ? 105 : 100; V.saturate = key === 'cinematic' ? 104 : 100;
    saveV();
    if (!silent) { applyVisualNow(false); renderVisualBody(); toast('光影 · ' + p.label); }
  }
  function updateVisLive() {
    const f = $('#v2Fps'); if (f) f.textContent = fpsVal >= 1 ? Math.round(fpsVal) + ' FPS' : '-- FPS';
    const r = $('#v2Ratio'); if (r) r.textContent = (ratioCur || 0).toFixed(2) + '×';
    const res = $('#v2Res'); if (res) {
      const av = avOf();
      const cv = av && av.renderer && av.renderer.domElement;
      if (cv) res.textContent = cv.width + '×' + cv.height;
    }
    const aq = $('#v2AutoState'); if (aq) aq.textContent = V.autoQuality ? (autoMul < 0.999 ? '已降配 ' + Math.round(autoMul * 100) + '%' : '监测中') : '关闭';
  }
  // FPS 监测（仅面板打开时采样并刷新显示）
  let _fpsLast = 0, _fpsFrames = 0, _fpsT = 0;
  function fpsLoop(ts) {
    _visRaf = requestAnimationFrame(fpsLoop);
    _fpsFrames++;
    if (!_fpsT) _fpsT = ts;
    if (ts - _fpsT >= 800) {
      fpsVal = _fpsFrames * 1000 / (ts - _fpsT);
      _fpsFrames = 0; _fpsT = ts;
      if (V.autoQuality && fpsVal < 24 && autoMul > 0.66) { autoMul = Math.max(0.66, autoMul - 0.08); applyVisualNow(true); }
      if ($('#v2Visual') && $('#v2Visual').classList.contains('open')) updateVisLive();
    }
  }
  if (!_visRaf) _visRaf = requestAnimationFrame(fpsLoop);

  function visRow(key, label, sub, mn, mx, stp, unit) {
    const v = V[key];
    return '<div class="v2-row"><span class="v2-lbl">' + label + (sub ? '<em>' + sub + '</em>' : '') + '</span>' +
      '<input type="range" class="v2-slider" data-v2="' + key + '" min="' + mn + '" max="' + mx + '" step="' + stp + '" value="' + v + '">' +
      '<span class="v2-val" data-v2-val="' + key + '">' + (unit === '×' ? Number(v).toFixed(2) + '×' : (Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : Number(v).toFixed(2)) + (unit || '')) + '</span></div>';
  }
  function visSwitch(key, label, sub) {
    return '<div class="v2-row"><span class="v2-lbl">' + label + (sub ? '<em>' + sub + '</em>' : '') + '</span>' +
      '<button type="button" class="v2-switch ' + (V[key] ? 'on' : '') + '" data-v2-toggle="' + key + '" role="switch" aria-checked="' + (!!V[key]) + '"></button></div>';
  }
  function visualHtml() {
    let h = '';
    // 画质
    h += '<div class="v2-pane" data-v2-pane="quality">';
    h += '<div class="v2-live"><span>实时</span><b id="v2Fps">-- FPS</b><span>· 渲染倍率</span><b id="v2Ratio">--</b><span>· 输出</span><b id="v2Res">--</b><i id="v2AutoState">关闭</i></div>';
    h += '<div class="v2-sec"><div class="v2-sec-t">画质档位 <span>一键切换渲染配置</span></div><div class="v2-quality-grid">';
    h += Object.keys(QUALITY_PRESETS).map((k) => '<button type="button" class="v2-qbtn ' + (V.quality === k ? 'on' : '') + '" data-v2-q="' + k + '"><b>' + QUALITY_PRESETS[k].label + '</b><em>' + QUALITY_PRESETS[k].sub + '</em></button>').join('');
    h += '</div></div>';
    h += '<div class="v2-sec"><div class="v2-sec-t">渲染精度与抗锯齿</div><div class="v2-card">' +
      visRow('scale', '渲染精度倍率', '0.5× ~ 1.6× 原生分辨率（上限 3.0×）', 0.5, 1.6, 0.05, '×') +
      visSwitch('ssaa', '超采样抗锯齿 SSAA', '以 ≥1.85× 分辨率渲染后缩放，边缘更干净') +
      visRow('aniso', '纹理各向异性过滤', '斜视贴图更清晰，1× ~ 16×', 1, 16, 1, '×') +
      visSwitch('textureBoost', '模型贴图质感提升', '线性清透采样 + 法线细节增强 + 8K 级各向异性') +
      '</div></div>';
    h += '<div class="v2-sec"><div class="v2-sec-t">阴影与性能</div><div class="v2-card">' +
      visSwitch('shadow', '实时阴影', '角色投在地面与自身的接触阴影') +
      visSwitch('shadowSoft', '柔和阴影 PCF Soft', '关闭后阴影边缘更硬、更省性能') +
      visRow('shadowRes', '实时阴影分辨率', '1024 / 2048 / 4096', 1024, 4096, 1024, 'px') +
      visSwitch('autoQuality', '自动降配', '帧率连续低于 24 FPS 时自动降低渲染倍率，保底 66%') +
      '</div></div>';
    h += '<div class="v2-card"><h4>清晰度说明</h4><p>原生硬件加速 WebView + 高精度浮点渲染；画质档位、倍率、阴影、各向异性和 SSAA 会自动保存。面板打开时不锁镜头，面板外仍可单指旋转、双指缩放。</p></div>';
    h += '<div class="v2-actions"><button type="button" class="v2-btn" data-v2-reset="quality">恢复默认画质</button></div>';
    h += '</div>';
    // 光影
    h += '<div class="v2-pane" data-v2-pane="light">';
    h += '<div class="v2-sec"><div class="v2-sec-t">光影风格 <span>官方五灯骨架 × 仓库版光效</span></div><div class="v2-chips">';
    h += Object.keys(LIGHT_PRESETS).map((k) => '<button type="button" class="v2-chip ' + (V.light === k ? 'on' : '') + '" data-v2-light="' + k + '">' + LIGHT_PRESETS[k].label + '</button>').join('');
    h += '</div><p class="v2-note">' + esc((LIGHT_PRESETS[V.light] || LIGHT_PRESETS.official).desc) + '</p></div>';
    h += '<div class="v2-sec"><div class="v2-sec-t">灯光与曝光</div><div class="v2-card">' +
      visRow('exposure', '曝光 EV', '色调映射曝光强度', 0.60, 1.60, 0.01, '') +
      visRow('env', '环境反射强度', 'PBR 环境光照 / 高光反射', 0.00, 1.50, 0.02, '') +
      visRow('key', '主光 Key', '主方向光强度与暖色温', 0.00, 2.20, 0.02, '') +
      visRow('fill', '辅光 Fill', '冷色补光，减轻暗部死黑', 0.00, 1.50, 0.02, '') +
      visRow('rim', '轮廓光 Rim', '勾出发丝与肩线', 0.00, 2.00, 0.02, '') +
      visRow('warm', '暖色氛围光', '室内暖色点光', 0.00, 1.00, 0.02, '') +
      '</div></div>';
    h += '<div class="v2-actions"><button type="button" class="v2-btn" data-v2-reset="light">恢复默认光影</button></div>';
    h += '</div>';
    // 调色
    h += '<div class="v2-pane" data-v2-pane="tone">';
    h += '<div class="v2-sec"><div class="v2-sec-t">画面调色</div><div class="v2-card">' +
      visRow('brightness', '亮度', '整体明度 70% ~ 140%', 70, 140, 1, '%') +
      visRow('contrast', '对比度', '画面层次 70% ~ 140%', 70, 140, 1, '%') +
      visRow('saturate', '饱和度', '色彩浓度 0% ~ 180%', 0, 180, 1, '%') +
      visSwitch('vignette', '柔和暗角', '四周压暗，把视觉中心聚到人物') +
      visSwitch('grain', '细腻胶片颗粒', '很轻的质感颗粒，不糊画面') +
      '</div></div>';
    h += '<div class="v2-actions"><button type="button" class="v2-btn" data-v2-reset="tone">恢复默认调色</button><button type="button" class="v2-btn danger" data-v2-reset="all">全部恢复默认</button></div>';
    h += '<p class="v2-note">所有画面参数实时生效并保存在本机；顶部设置里不再堆画质选项，统一放在此左侧「画面」面板。</p>';
    h += '</div>';
    return h;
  }
  function renderVisualBody() {
    const body = $('#v2VisualBody');
    if (!body) return;
    const activePane = $('.v2-pane.on', body);
    const paneName = activePane ? activePane.dataset.v2Pane : 'quality';
    body.innerHTML = visualHtml();
    const tabs = $$('.v2-tab', $('#v2Visual'));
    tabs.forEach((t) => t.classList.toggle('on', t.dataset.v2Tab === paneName));
    const target = $('.v2-pane[data-v2-pane="' + paneName + '"]', body);
    if (target) { target.classList.add('on'); }
    updateVisLive();
  }
  function switchVisTab(name) {
    $$('#v2Visual .v2-tab').forEach((t) => t.classList.toggle('on', t.dataset.v2Tab === name));
    $$('#v2VisualBody .v2-pane').forEach((p) => p.classList.toggle('on', p.dataset.v2Pane === name));
    if (name === 'quality') updateVisLive();
  }
  function openV2Panel(which) {
    const target = which === 'official' ? $('#v2Official') : $('#v2Visual');
    const other = which === 'official' ? $('#v2Visual') : $('#v2Official');
    if (other) other.classList.remove('open');
    if (target) target.classList.toggle('open');
    const isOpen = target && target.classList.contains('open');
    const rbV = $('.rail-btn[data-visual2="1"]'); if (rbV) rbV.classList.toggle('v2-on', isOpen && which !== 'official');
    const rbO = $('.rail-btn[data-official2="1"]'); if (rbO) rbO.classList.toggle('v2-on', isOpen && which === 'official');
    if (isOpen) {
      try { if (global.__ling && global.__ling.closePanel) global.__ling.closePanel(); } catch (e) {}
      try { if (global.Studio && global.Studio.panel && global.Studio.panel.classList.contains('open')) global.Studio.closePanel(); } catch (e) {}
      if (which === 'visual') { renderVisualBody(); applyVisualNow(true); }
      if (which === 'official') renderOfficialBody();
    }
  }
  function closeV2Panels() {
    ['#v2Visual', '#v2Official'].forEach((s) => { const el = $(s); if (el) el.classList.remove('open'); });
    $$('.rail-btn[data-visual2="1"], .rail-btn[data-official2="1"]').forEach((b) => b.classList.remove('v2-on'));
  }
  function initVisualPanelV2() {
    const rail = $('#rail');
    if (!rail || $('#v2Visual')) return;
    const studioBtn = rail.querySelector('.rail-btn[data-panel="studio"]');
    const rb = document.createElement('button');
    rb.className = 'rail-btn'; rb.setAttribute('data-visual2', '1'); rb.title = '画面 · 画质与光影';
    rb.innerHTML = '<span class="v2-ico" style="font-size:15px;line-height:17px;font-family:Georgia,serif">◈</span><span>画面</span>';
    if (studioBtn && studioBtn.nextSibling) rail.insertBefore(rb, studioBtn.nextSibling); else rail.appendChild(rb);
    const panel = document.createElement('section');
    panel.className = 'v2-panel'; panel.id = 'v2Visual';
    panel.innerHTML = '<div class="v2-head"><span class="v2-head-ico">◈</span><div class="v2-head-txt"><b>画面 · 画质与光影</b><em>渲染精度 · 抗锯齿 · 光影 · 调色</em></div><button type="button" class="v2-close" data-v2-close="1">✕</button></div>' +
      '<div class="v2-tabs"><button type="button" class="v2-tab on" data-v2-tab="quality">画质</button><button type="button" class="v2-tab" data-v2-tab="light">光影</button><button type="button" class="v2-tab" data-v2-tab="tone">调色</button></div>' +
      '<div class="v2-body" id="v2VisualBody"></div>';
    document.body.appendChild(panel);
    rb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openV2Panel('visual'); });
    panel.addEventListener('click', (e) => {
      if (e.target.closest('[data-v2-close]')) { closeV2Panels(); return; }
      const tab = e.target.closest('[data-v2-tab]'); if (tab) { switchVisTab(tab.dataset.v2Tab); return; }
      const q = e.target.closest('[data-v2-q]'); if (q) { setQualityPreset(q.dataset.v2Q); return; }
      const lt = e.target.closest('[data-v2-light]'); if (lt) { setLightPreset(lt.dataset.v2Light); return; }
      const tg = e.target.closest('[data-v2-toggle]');
      if (tg) {
        const k = tg.dataset.v2Toggle; V[k] = !V[k]; tg.classList.toggle('on', !!V[k]); tg.setAttribute('aria-checked', String(!!V[k]));
        if (k === 'autoQuality' && V[k]) autoMul = 1;
        if (k === 'textureBoost') _textureAppliedKey = '';
        saveV();
        if (k === 'vignette' || k === 'grain') applyVisualNow(false);
        else if (k === 'autoQuality') { applyVisualNow(false); updateVisLive(); }
        else applyVisualNow(true);
        return;
      }
      const rst = e.target.closest('[data-v2-reset]');
      if (rst) {
        const kind = rst.dataset.v2Reset;
        if (kind === 'quality') { setQualityPreset('ultra'); }
        else if (kind === 'light') { setLightPreset('fusion'); }
        else if (kind === 'tone') { Object.assign(V, { brightness: 100, contrast: 100, saturate: 102, vignette: true, grain: true }); saveV(); applyVisualNow(false); renderVisualBody(); }
        else { Object.assign(V, VDEF); autoMul = 1; _textureAppliedKey = ''; saveV(); applyVisualNow(true); renderVisualBody(); }
        toast('画面设置已恢复');
        return;
      }
    });
    panel.addEventListener('input', (e) => {
      const el = e.target.closest('[data-v2]'); if (!el) return;
      const k = el.dataset.v2;
      let v = parseFloat(el.value) || 0;
      V[k] = v;
      if (k === 'scale' || k === 'aniso' || k === 'shadowRes') { V.quality = 'custom'; $$('[data-v2-q]', panel).forEach((b) => b.classList.remove('on')); }
      const valEl = $('[data-v2-val="' + k + '"]', panel);
      if (valEl) {
        let unit = '';
        if (k === 'scale') { unit = '×'; valEl.textContent = v.toFixed(2) + '×'; }
        else if (k === 'aniso') valEl.textContent = Math.round(v) + '×';
        else if (k === 'shadowRes') valEl.textContent = Math.round(v) + 'px';
        else if (k === 'brightness' || k === 'contrast' || k === 'saturate') valEl.textContent = Math.round(v) + '%';
        else valEl.textContent = (Math.abs(v - Math.round(v)) < 1e-6 ? Math.round(v) : v.toFixed(2));
      }
      saveV();
      if (k === 'aniso' || k === 'shadowRes' || k === 'scale') scheduleHeavy();
      else applyVisualNow(false);
    });
    panel.addEventListener('change', (e) => {
      const el = e.target.closest('[data-v2]'); if (!el) return;
      const k = el.dataset.v2;
      if (k === 'scale' || k === 'aniso' || k === 'shadowRes') applyVisualNow(true);
      else applyVisualNow(false);
    });
  }

  /* ======================================================================
   * 三、资源面板（官方三场景 / DLC 扩展包 / 说明）
   * ====================================================================== */
  const OFFICIAL_SCENES = [
    { id: 'default', name: '默认', en: 'DEFAULT', desc: '本身空无一物，可根据用户要求将其当成各种场景。', thumb: 'ui/official/scene_default_official.png' },
    { id: 'indoor', name: '客厅', en: 'INDOOR', desc: '带吧台、吊灯与暖色灯带的室内客厅，适合日常聊天与近景互动。', thumb: 'ui/official/scene_indoor.jpg' },
    { id: 'ruin', name: '废弃楼房', en: 'RUIN', desc: '破损窗框与自然光交错的废弃楼房，官方版含森林鸟鸣环境音。', thumb: 'ui/official/scene_ruin.png' }
  ];
  let dlcList = [];
  let dlcLoaded = false;
  let dlcError = '';
  let dlcAudio = null;
  let activeDlcScene = '';
  let officialTab = 'scenes';

  function nativeInfo() {
    try { const nb = NB(); if (nb && nb.info) return JSON.parse(nb.info() || '{}'); } catch (e) {}
    return {};
  }
  function isNativeFusion() { const i = nativeInfo(); return !!(i && i.fusion); }
  function dlcUrl(id, rel) {
    const parts = String(rel || '').replace(/^\/+/, '').split('/').map(encodeURIComponent).join('/');
    return 'https://appassets.local/__dlc__/' + encodeURIComponent(id) + '/' + parts;
  }
  function loadDlcList(force) {
    const nb = NB();
    dlcError = '';
    if (!nb || !nb.listDlc) { dlcList = []; dlcLoaded = true; return; }
    try {
      const raw = nb.listDlc();
      const arr = JSON.parse(raw || '[]');
      dlcList = Array.isArray(arr) ? arr : [];
    } catch (e) { dlcError = e && e.message ? e.message : String(e); dlcList = []; }
    dlcLoaded = true;
  }
  function findDlcScene(fullId) {
    // fullId = dlc:<dlcId>:<sceneId>
    const m = /^dlc:([^:]+):(.+)$/.exec(fullId || '');
    if (!m) return null;
    const dlcId = decodeURIComponent(m[1]), sceneId = m[2];
    const dlc = dlcList.find((d) => d.id === dlcId);
    if (!dlc) return null;
    const sc = (dlc.scenes || []).find((s) => s.id === sceneId);
    if (!sc) return null;
    return { dlc, scene: sc };
  }
  function stopDlcAudio() {
    if (dlcAudio) { try { dlcAudio.pause(); dlcAudio.src = ''; } catch (e) {} dlcAudio = null; }
  }
  function clearDlcSceneVisual() {
    activeDlcScene = '';
    stopDlcAudio();
    const bg = $('.bg-layer'); if (bg) { bg.style.background = ''; }
    const stage = $('#stage'); if (stage) { try { stage.classList.remove('scene-dlc'); } catch (e) {} }
  }
  function applyDlcScene(fullId, opts) {
    const hit = findDlcScene(fullId);
    if (!hit) { toast('DLC 场景不存在，扩展包可能已被移除'); loadDlcList(true); renderOfficialBody(); return; }
    const { dlc, scene } = hit;
    if (global.__ling && global.__ling.setScene) {
      try { global.__ling.setScene(fullId); } catch (e) {}
    }
    const stage = $('#stage'); if (stage) stage.classList.add('scene-dlc');
    const bg = $('.bg-layer');
    const url = dlcUrl(dlc.id, scene.bg);
    if (bg) {
      bg.style.background = 'linear-gradient(180deg, rgba(6, 8, 14, .16) 0%, rgba(6, 8, 14, .34) 45%, rgba(3, 5, 9, .74) 100%), url("' + url.replace(/"/g, '%22') + '") center 42% / cover no-repeat, #0b0d16';
    }
    const bgl = $('#sceneLabel'); if (bgl) bgl.textContent = (scene.name || 'DLC SCENE').toUpperCase();
    const stt = $('#statusText'); if (stt) stt.textContent = '扩展场景 · ' + (scene.name || dlc.name || '');
    stopDlcAudio();
    if (scene.audio) {
      try { dlcAudio = new Audio(dlcUrl(dlc.id, scene.audio)); dlcAudio.loop = true; dlcAudio.volume = clamp(Number(scene.audioVolume == null ? 0.8 : scene.audioVolume), 0, 1); dlcAudio.play().catch(() => {}); } catch (e) {}
    }
    activeDlcScene = fullId;
    if (scene.light && LIGHT_PRESETS[scene.light] && V.light !== scene.light) setLightPreset(scene.light, true);
    applyVisualNow(false);
    if (!opts || !opts.silent) {
      toast('扩展场景 · ' + (scene.name || dlc.name));
      if ($('#v2Official') && $('#v2Official').classList.contains('open')) renderOfficialBody();
      try { if (global.refreshPanels) global.refreshPanels(); } catch (e) {}
      ensureDlcSceneCards();
    }
  }
  function restoreSceneFromState() {
    const st = stateOf();
    const sc = st && st.scene;
    if (typeof sc === 'string' && sc.indexOf('dlc:') === 0) {
      loadDlcList(true);
      if (findDlcScene(sc)) applyDlcScene(sc, { silent: true });
      else { clearDlcSceneVisual(); }
    } else {
      clearDlcSceneVisual();
    }
  }
  function ensureDlcSceneCards() {
    const grid = $('#sheetBody .grid.scenes');
    if (!grid) return;
    // 清理旧 DLC 卡片再重建（内置三张卡片保持原样）
    $$('.scene-card[data-dlc-card="1"]', grid).forEach((el) => el.remove());
    if (!dlcList.length) loadDlcList(false);
    const st = stateOf();
    const cur = st && st.scene;
    dlcList.forEach((dlc) => {
      if (dlc.enabled === false) return;
      (dlc.scenes || []).forEach((sc) => {
        if (!sc || !sc.id || !sc.bg) return;
        const full = 'dlc:' + dlc.id + ':' + sc.id;
        const b = document.createElement('button');
        b.className = 'scene-card dlc ' + (cur === full ? 'active' : '');
        b.dataset.scene = full; b.dataset.dlcCard = '1';
        b.style.cssText = 'background-image:linear-gradient(180deg,rgba(0,0,0,.06),rgba(0,0,0,.58)),url("' + dlcUrl(dlc.id, sc.bg).replace(/"/g, '%22') + '");background-size:cover;background-position:center;';
        b.innerHTML = '<span>' + esc(sc.name || 'DLC 场景') + '<br><em style="font-style:normal;font-size:8px;opacity:.72">DLC · ' + esc(dlc.name || '扩展包') + '</em></span>';
        grid.appendChild(b);
      });
    });
  }
  function renderDlcListHtml() {
    if (!isNativeFusion()) {
      return '<div class="v2-empty">当前预览环境没有原生 DLC 通道。<br>安装正式版 APK 后，可从手机文件选择 ZIP 直接导入扩展包。</div>';
    }
    if (!dlcLoaded) loadDlcList(true);
    if (dlcError) return '<div class="v2-empty">读取 DLC 列表失败：' + esc(dlcError) + '</div>';
    if (!dlcList.length) return '<div class="v2-empty">还没有安装 DLC 扩展包。<br>点上方「导入 DLC 扩展包」选择 zip，或在电脑上按下方模板打包。</div>';
    let h = '';
    dlcList.forEach((dlc) => {
      const scs = dlc.scenes || [];
      const st = stateOf();
      const curScene = st && st.scene || '';
      h += '<div class="v2-dlc" data-dlc-id="' + esc(dlc.id) + '">';
      h += '<div class="v2-dlc-top"><b>' + esc(dlc.name || dlc.id) + '</b><span class="v2-badge ' + (dlc.enabled === false ? 'dim' : 'green') + '">' + (dlc.enabled === false ? '已停用' : 'v' + esc(dlc.version || '1.0')) + '</span>' +
        '<button type="button" class="v2-btn small" data-dlc-toggle="' + esc(dlc.id) + '">' + (dlc.enabled === false ? '启用' : '停用') + '</button>' +
        '<button type="button" class="v2-btn small danger" data-dlc-del="' + esc(dlc.id) + '">删除</button></div>';
      if (dlc.author || dlc.description) h += '<p class="v2-dlc-desc">' + (dlc.author ? '作者：' + esc(dlc.author) + ' · ' : '') + esc(dlc.description || '') + '</p>';
      if (scs.length) {
        h += '<div class="v2-dlc-scenes">';
        scs.forEach((sc) => {
          const full = 'dlc:' + dlc.id + ':' + sc.id;
          h += '<button type="button" class="v2-dlc-scene ' + (curScene === full ? 'on' : '') + '" data-dlc-scene="' + esc(full) + '">' + esc(sc.name || sc.id) + '</button>';
        });
        h += '</div>';
      } else {
        h += '<p class="v2-dlc-desc">此扩展包未声明 scenes，仅保留清单信息。</p>';
      }
      h += '</div>';
    });
    return h;
  }
  function officialHtml() {
    const info = nativeInfo();
    const st = stateOf();
    const cur = st && st.scene || 'default';
    let h = '';
    // 官方场景
    h += '<div class="v2-pane ' + (officialTab === 'scenes' ? 'on' : '') + '" data-v2-pane="scenes">';
    h += '<div class="v2-sec"><div class="v2-sec-t">官方场景 <span>来自官方 ChatUI / 官方底图</span></div>';
    OFFICIAL_SCENES.forEach((sc) => {
      const on = cur === sc.id || (sc.id === 'default' && ['default', 'Default', ''].indexOf(cur) >= 0) || (sc.id === 'indoor' && cur === 'Indoor') || (sc.id === 'ruin' && cur === 'Ruin');
      h += '<div class="v2-oscene ' + (on ? 'on' : '') + '" data-v2-scene="' + sc.id + '">' +
        '<span class="v2-oscene-thumb" style="background-image:url(\'' + sc.thumb + '\')"></span>' +
        '<div class="v2-oscene-info"><b>' + sc.name + ' <span class="v2-badge dim">' + sc.en + '</span></b><p>' + esc(sc.desc) + '</p></div>' +
        '<span class="v2-oscene-go">' + (on ? '当前' : '切换') + '</span></div>';
    });
    h += '</div>';
    h += '<div class="v2-card"><div class="v2-row"><span class="v2-lbl">切场景同步场景光影<em>自动切换到「场景」光影风格</em></span><button type="button" class="v2-switch ' + (localStorage.getItem('ling_scene_light') !== '0' ? 'on' : '') + '" data-v2-scene-light="1"></button></div></div>';
    h += '<p class="v2-note">官方三张场景原图与场景描述已内置在主界面；场景光影同时受左侧「画面 → 光影」控制，可自由组合。</p>';
    h += '<div class="v2-actions"><button type="button" class="v2-btn" data-v2-open-visual="1">打开画面面板</button></div>';
    h += '</div>';
    // DLC
    h += '<div class="v2-pane ' + (officialTab === 'dlc' ? 'on' : '') + '" data-v2-pane="dlc">';
    h += '<div class="v2-card hero"><h4>DLC 扩展包 <span class="v2-badge">场景包</span></h4><p>扩展包只追加内容，不覆盖官方场景、官方模型和官方设置。导入后自动出现在「场景」面板与下方列表，可离线使用。</p>' +
      '<div class="v2-actions"><button type="button" class="v2-btn primary" data-v2-dlc-pick="1">导入 DLC 扩展包（ZIP）</button>' +
      '<button type="button" class="v2-btn" data-v2-dlc-refresh="1">刷新列表</button></div></div>';
    h += '<div class="v2-sec"><div class="v2-sec-t">已安装扩展 <span>本地 /__dlc__ 离线资源</span></div>' + renderDlcListHtml() + '</div>';
    h += '<details class="v2-fine" style="margin-top:8px"><summary><span class="v2-fine-ico">＋</span><span class="v2-fine-name">扩展包格式说明<em>manifest.json + 图片 / 音频</em></span><span class="v2-fine-arrow">›</span></summary><div class="v2-fine-body"><p class="v2-note" style="padding-top:8px">ZIP 根目录放 <b>manifest.json</b>（或只套一层文件夹）：<br>' +
      '<b>id</b>（字母数字下划线短横线）· <b>name</b> · <b>version</b> · <b>author</b> · <b>description</b><br>' +
      '<b>scenes[]</b>：id / name / description / bg（包内图片路径）/ audio（可选）/ audioVolume（0~1）/ light（fusion / official / soft / cinematic / scene）。<br>' +
      '素材走应用私有目录，可离线使用，后续升级覆盖安装不清理；模板文件在 dlc-template/。</p></div></details>';
    h += '</div>';
    // 说明
    h += '<div class="v2-pane ' + (officialTab === 'about' ? 'on' : '') + '" data-v2-pane="about">';
    h += '<div class="v2-card hero"><h4>屋中男友 · 单应用深度融合版 <span class="v2-badge green">v2.1</span></h4><p>只有一个软件、一套界面：官方人物模型、骨骼、69 条动作、22 套表情、官方发型 / 衣装 / 配饰、官方三张场景与官方捏脸参数，全部直接运行在本界面内。</p></div>';
    h += '<div class="v2-card"><h4>官方资源已内化</h4><p>· 人物：官方高精度网格 + 4K 贴图 + 官方骨骼，白发与眉睫按仓库版标准重做。<br>· 动作：官方全身动作 / 表情 / 眼神动画逐条可选，播放不扭曲。<br>· 场景：默认 / 客厅 / 废弃楼房官方原图，切场景同步官方灯光。<br>· 捏脸：官方基础 18 项脸型体型 + 体型比例 + 34 部位 × 10 轴精细五官 + 妆容 / 美瞳 / 饰品。<br>· 行为：摸头 / 点击互动 / 视角环绕与缩放 / 移动，均在主界面直接操作。</p></div>';
    h += '<div class="v2-card"><h4>界面与功能</h4><p>· 左侧「画面」：画质、光影、调色。<br>· 左侧「资源」：官方三场景、DLC 扩展包。<br>· 工作室：捏脸、五官、骨骼、妆容、饰品、灯光、工坊、工具箱、存档。<br>· 设置：接口、语音、提示词预设、世界书、备份与更新。</p></div>';
    h += '<div class="v2-card"><h4>版本信息</h4><div class="v2-row"><span class="v2-lbl">应用版本<em>单应用融合版</em></span><span class="v2-val">v' + esc(info.version || '2.1.0') + '</span></div>' +
      '<div class="v2-row"><span class="v2-lbl">包名<em>沿用仓库版更新通道</em></span><span class="v2-val" style="width:auto">com.silong.wuzhongnanyou</span></div>' +
      '<div class="v2-row"><span class="v2-lbl">渲染<em>离线 WebGL</em></span><span class="v2-val" style="width:auto">官方模型 / 动作 / 场景</span></div>' +
      '<div class="v2-row"><span class="v2-lbl">数据备份<em>设置 → 导出 / 导入完整备份</em></span><span class="v2-val" style="width:auto">' + (info.persist ? '文件持久化' : '自动保存') + '</span></div></div>';
    h += '</div>';
    return h;
  }
  function renderOfficialBody() {
    const body = $('#v2OfficialBody');
    if (!body) return;
    body.innerHTML = officialHtml();
    $$('#v2Official .v2-tab').forEach((t) => t.classList.toggle('on', t.dataset.v2Tab === officialTab));
  }
  function initOfficialPanelV2() {
    const rail = $('#rail');
    if (!rail || $('#v2Official')) return;
    const visBtn = rail.querySelector('.rail-btn[data-visual2="1"]');
    const rb = document.createElement('button');
    rb.className = 'rail-btn'; rb.setAttribute('data-official2', '1'); rb.title = '资源 · 场景与扩展包';
    rb.innerHTML = '<span class="v2-ico" style="font-size:15px;line-height:17px;font-family:Georgia,serif;font-weight:700">扩</span><span>资源</span>';
    if (visBtn && visBtn.nextSibling) rail.insertBefore(rb, visBtn.nextSibling); else rail.appendChild(rb);
    const panel = document.createElement('section');
    panel.className = 'v2-panel'; panel.id = 'v2Official';
    panel.innerHTML = '<div class="v2-head"><span class="v2-head-ico" style="font-family:Georgia,serif;font-weight:700;font-size:13px">扩</span><div class="v2-head-txt"><b>资源 · 场景与扩展</b><em>官方场景 · DLC 扩展包 · 说明</em></div><button type="button" class="v2-close" data-v2-close="1">✕</button></div>' +
      '<div class="v2-tabs"><button type="button" class="v2-tab on" data-v2-tab="scenes">官方场景</button><button type="button" class="v2-tab" data-v2-tab="dlc">DLC 扩展包</button><button type="button" class="v2-tab" data-v2-tab="about">说明</button></div>' +
      '<div class="v2-body" id="v2OfficialBody"></div>';
    document.body.appendChild(panel);
    rb.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); openV2Panel('official'); });
    panel.addEventListener('click', (e) => {
      const tab = e.target.closest('[data-v2-tab]');
      if (tab) { officialTab = tab.dataset.v2Tab; if (officialTab === 'dlc') loadDlcList(true); renderOfficialBody(); return; }
      if (e.target.closest('[data-v2-close]')) { closeV2Panels(); return; }
      if (e.target.closest('[data-v2-open-visual]')) { openV2Panel('visual'); return; }
      const sc = e.target.closest('[data-v2-scene]');
      if (sc) {
        const id = sc.dataset.v2Scene;
        clearDlcSceneVisual();
        if (global.__ling && global.__ling.setScene) global.__ling.setScene(id);
        if (localStorage.getItem('ling_scene_light') !== '0' && V.light !== 'scene') { setLightPreset('scene', true); applyVisualNow(false); }
        renderOfficialBody();
        return;
      }
      const sl = e.target.closest('[data-v2-scene-light]');
      if (sl) {
        const on = sl.classList.contains('on');
        localStorage.setItem('ling_scene_light', on ? '0' : '1');
        sl.classList.toggle('on', !on);
        return;
      }
      if (e.target.closest('[data-v2-dlc-pick]')) {
        const nb = NB();
        if (!nb || !nb.pickDlc) { toast('当前环境不支持导入 DLC'); return; }
        try { nb.pickDlc(); } catch (er) { toast('打开文件选择器失败：' + (er && er.message ? er.message : er)); }
        return;
      }
      if (e.target.closest('[data-v2-dlc-refresh]')) {
        loadDlcList(true); renderOfficialBody(); try { ensureDlcSceneCards(); } catch (er) {}
        toast('DLC 列表已刷新');
        return;
      }
      const dsc = e.target.closest('[data-dlc-scene]');
      if (dsc) { applyDlcScene(dsc.dataset.dlcScene); return; }
      const dtg = e.target.closest('[data-dlc-toggle]');
      if (dtg) {
        const nb = NB(); const id = dtg.dataset.dlcToggle;
        const cur = dlcList.find((d) => d.id === id);
        const next = cur && cur.enabled === false;
        if (nb && nb.setDlcEnabled) { try { nb.setDlcEnabled(id, next ? '1' : '0'); } catch (er) {} }
        loadDlcList(true); renderOfficialBody(); ensureDlcSceneCards();
        return;
      }
      const ddel = e.target.closest('[data-dlc-del]');
      if (ddel) {
        const nb = NB(); const id = ddel.dataset.dlcDel;
        if (!nb || !nb.deleteDlc) { toast('当前环境不支持删除 DLC'); return; }
        if (!global.confirm('确定删除扩展包「' + id + '」？') ) return;
        let ok = false;
        try { ok = String(nb.deleteDlc(id)) === 'true' || nb.deleteDlc(id) === true; } catch (er) {}
        if (ok) {
          const st = stateOf();
          if (st && typeof st.scene === 'string' && st.scene.indexOf('dlc:' + id + ':') === 0) {
            clearDlcSceneVisual();
            if (global.__ling && global.__ling.setScene) global.__ling.setScene('default');
          }
          loadDlcList(true); renderOfficialBody(); ensureDlcSceneCards();
          toast('扩展包已删除');
        } else toast('删除失败');
        return;
      }
    });
  }
  // 原生回调：DLC 导入结果
  global.__dlcChanged = function (ok, msg) {
    dlcLoaded = false;
    loadDlcList(true);
    if (dlcError) toast('读取扩展包失败：' + dlcError, 3000);
    else if (ok) toast(msg || 'DLC 扩展包导入成功', 2600);
    else if (msg) toast(msg, 3000);
    if ($('#v2Official') && $('#v2Official').classList.contains('open')) renderOfficialBody();
    try { ensureDlcSceneCards(); } catch (e) {}
  };
  global.__dlcMsg = global.__dlcChanged;

  /* ======================================================================
   * 四、UI 接线：设置/关于注入、场景卡片 DLC、全局返回
   * ====================================================================== */
  function enhanceSettings() {
    const body = $('#sheetBody');
    const title = $('#sheetTitle');
    if (!body || !title) return;
    if (title.textContent === '设置' && !$('#v2SettingsCard', body)) {
      const card = document.createElement('div');
      card.id = 'v2SettingsCard';
      card.className = 'v2-card hero';
      card.style.margin = '2px 0 12px';
      card.innerHTML = '<h4>屋中男友 v2.1 · 单应用深度融合 <span class="v2-badge green">单应用</span></h4>' +
        '<p>官方人物 / 动作 / 场景 / 捏脸资源已直接并入本界面。画质与光影在左侧「画面」面板；官方三场景与 DLC 扩展包在左侧「资源」面板。大模型、语音、备份和更新仍在下方设置里。</p>' +
        '<div class="v2-actions"><button type="button" class="v2-btn small" data-v2-goto="visual">打开画面面板</button><button type="button" class="v2-btn small primary" data-v2-goto="official">打开资源面板</button></div>';
      body.insertBefore(card, body.firstChild);
    }
    if (title.textContent === '关于') {
      $$('.kv', body).forEach((row) => {
        const b = $('b', row), sp = $('span', row);
        if (!b || !sp) return;
        if (b.textContent === '应用版本') sp.textContent = 'v5.0.0 完整融合版（versionCode 500）· 官方人物/动作/场景 + 全部旧版功能面板 + 自由镜头与行走';
        if (b.textContent === '包名') sp.textContent = 'com.silong.wuzhongnanyou';
        if (b.textContent === '引擎') sp.textContent = '离线 WebGL 渲染（官方模型 / 动作 / 场景资源）';
      });
      if (!$('#v2AboutCard', body)) {
        const card = document.createElement('div');
        card.id = 'v2AboutCard'; card.className = 'v2-card';
        card.style.margin = '8px 0 12px';
        card.innerHTML = '<h4>v2.1 融合内容</h4><p>· 只有一个应用、一套界面：官方模型 / 动作 / 场景 / 捏脸全部内化到本界面，无第二入口<br>· 五官精细调整：34 部位 × 10 轴（位移 / 旋转 / 缩放），支持单边 / 对称<br>· 左侧「画面」面板：画质四档 + 五套光影 + 阴影 4096 + 16× 各向异性 + SSAA + 调色<br>· 程序化眉形贴合眉弓、毛丝加密分层，睫毛沿真实眼睑弧线加长加密<br>· 左侧「资源」面板：官方三场景、DLC 扩展包离线导入与切换</p>';
        body.appendChild(card);
      }
    }
  }
  function bindGlobalUi() {
    // 工具栏按钮与浮层面板互斥
    document.addEventListener('click', (e) => {
      const t = e.target && e.target.closest ? e.target : null;
      if (!t) return;
      const gotoTab = t.closest('[data-v2-goto]');
      if (gotoTab) {
        e.preventDefault(); e.stopPropagation();
        try { if (global.__ling && global.__ling.closePanel) global.__ling.closePanel(); } catch (er) {}
        openV2Panel(gotoTab.dataset.v2Goto);
        return;
      }
      const sceneBtn = t.closest('[data-scene]');
      if (sceneBtn) {
        const id = sceneBtn.dataset.scene || '';
        if (id.indexOf('dlc:') === 0) {
          e.preventDefault(); e.stopPropagation();
          applyDlcScene(id);
        } else {
          clearDlcSceneVisual();
          if (localStorage.getItem('ling_scene_light') !== '0' && V.light !== 'scene') { setLightPreset('scene', true); applyVisualNow(false); }
          setTimeout(() => { try { ensureDlcSceneCards(); } catch (er) {} }, 30);
        }
        return;
      }
      const railBtn = t.closest('.rail-btn');
      if (railBtn) {
        if (!railBtn.dataset.visual2 && !railBtn.dataset.official2) closeV2Panels();
        else return;
      }
      // 点开内置面板/工作室时关闭 v2 浮层
      if (t.closest('.sheet.switch-open, #sheet .icon-btn, .studio .icon-btn')) { /* noop, observer 兜底 */ }
    }, true);
    // 内置面板打开时关闭 v2 浮层；工作室打开时也关闭
    const sheet = $('#sheet'), studio = $('#studio');
    if (sheet) {
      new MutationObserver(() => { if (sheet.classList.contains('open')) { closeV2Panels(); } }).observe(sheet, { attributes: true, attributeFilter: ['class'] });
    }
    if (studio) {
      new MutationObserver(() => { if (studio.classList.contains('open')) { closeV2Panels(); } }).observe(studio, { attributes: true, attributeFilter: ['class'] });
    }
    // 场景面板 / 设置 / 关于 内容渲染后增强
    const sheetBody = $('#sheetBody');
    if (sheetBody) {
      new MutationObserver(() => {
        try { enhanceSettings(); } catch (e) {}
        try { ensureDlcSceneCards(); } catch (e) {}
      }).observe(sheetBody, { childList: true, subtree: false });
    }
    // 点空白处不关闭面板（允许一边调画质一边拖镜头）；仅关闭按钮/ESC 关闭
    window.addEventListener('keydown', (e) => { if (e.key === 'Escape') { const open = $('.v2-panel.open'); if (open) { closeV2Panels(); e.preventDefault(); } } });
    // 窗口尺寸变化后重新应用像素比与面板布局
    let rzT = 0;
    window.addEventListener('resize', () => { clearTimeout(rzT); rzT = setTimeout(() => { try { applyVisualNow(true); ensureDlcSceneCards(); } catch (e) {} }, 220); });
    window.addEventListener('orientationchange', () => { setTimeout(() => { try { applyVisualNow(true); } catch (e) {} }, 600); });
  }
  function wrapBackButton() {
    const orig = global.__androidBack;
    global.__androidBack = function () {
      if ($('.v2-panel.open')) { closeV2Panels(); return true; }
      if ($('.v2-panel')) { /* fallthrough */ }
      return orig ? orig.apply(this, arguments) : false;
    };
  }
  function syncSceneFxLoop() {
    setInterval(() => {
      const st = stateOf();
      const sc = st && st.scene || 'default';
      if (activeDlcScene && sc.indexOf('dlc:') !== 0) clearDlcSceneVisual();
      if (sc.indexOf('dlc:') === 0 && !activeDlcScene) {
        // 例如导入备份或初始化后状态里是 DLC 场景
        loadDlcList(true);
        if (findDlcScene(sc)) applyDlcScene(sc, { silent: true });
      }
      // 若内置场景切换覆盖了背景，同步清理残留内联底图
      if (activeDlcScene && sc === activeDlcScene) {
        const bgl = $('#sceneLabel'); const hit = findDlcScene(sc);
        if (hit && bgl && bgl.textContent === 'DEFAULT ROOM') bgl.textContent = (hit.scene.name || 'DLC SCENE').toUpperCase();
      }
    }, 900);
  }

  /* ======================================================================
   * 五、启动
   * ====================================================================== */
  function bootV2() {
    initFine2Events();
    initVisualPanelV2();
    initOfficialPanelV2();
    bindGlobalUi();
    renderVisualBody();
    renderOfficialBody();
    applyVisualNow(true);
    syncSceneFxLoop();
    // 等主界面 ready 后再做一次全量应用与状态恢复
    let tries = 0;
    const iv = setInterval(() => {
      tries++;
      const av = avOf();
      const ready = av && av.ready;
      if (ready) {
        clearInterval(iv);
        try { applyVisualNow(true); } catch (e) {}
        try { restoreSceneFromState(); } catch (e) {}
        try { enhanceSettings(); ensureDlcSceneCards(); } catch (e) {}
        try { wrapBackButton(); } catch (e) {}
        if (av.fineTune && av.applyFineTune) { try { av.applyFineTune(); } catch (e) {} }
        setTimeout(() => { try { toast('v5.0 已就绪 · 官方人物 / 官方客厅 · 完整功能面板', 3200); } catch (e) {} }, 900);
      } else if (tries > 260) { clearInterval(iv); }
    }, 180);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bootV2);
  else bootV2();

  // 调试 / 外部调用
  global.__v2 = {
    FINE2: FINE2, AXES: FINE2_AXES, V: V, getDlcList: () => dlcList, loadDlcList: loadDlcList,
    applyVisual: applyVisualNow, setQualityPreset: setQualityPreset, setLightPreset: setLightPreset,
    openPanel: openV2Panel, closePanels: closeV2Panels, ensureDlcCards: ensureDlcSceneCards,
    applyDlcScene: applyDlcScene, OFFICIAL_SCENES: OFFICIAL_SCENES
  };
})(window);
