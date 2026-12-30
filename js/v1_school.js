/* js/v1_school.js — v1.1 教室 + 操场关卡（全面贴图化 / ACES 光影 + 实时阴影 / 半写实 CG 明亮箱庭） */
(function () {
  'use strict';
  const T = window.THREE, API = window.__ling;
  if (!T || !API) return;
  const K = window.__V11Art;
  const av = API.AV, scene = av.scene, renderer = av.renderer;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const rnd = K ? K.rnd : (a, b) => a + Math.random() * (b - a);
  const pick = K ? K.pick : (arr) => arr[(Math.random() * arr.length) | 0];
  const ctex = K ? K.ctex : (w, h, draw) => { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; return t; };
  const M = (c, r, m, e) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r == null ? .82 : r, metalness: m || 0 }, e || {}));
  const KTX = K ? K.tex : {}, KMAT = K ? K.mat : {};
  const B = (g, w, h, d, mat, x, y, z, cast) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = cast !== false; o.receiveShadow = true; g.add(o); return o; };
  const C = (g, rt, rb, h, mat, x, y, z, seg) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 14), mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  const P = (g, w, h, mat, x, y, z, rx, ry) => { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; m.receiveShadow = true; g.add(m); return m; };
  const blob = (g, w, x, z, op, d) => { if (K) return K.blobShadow(g, w, d || w, x, .016, z, op == null ? .34 : op); };

  // =====================================================================
  // 一、专属高清贴图
  // =====================================================================
  const woodFloorT = (K ? K.tex.woodFloorLight : ctex(256, 256, (x) => { x.fillStyle = '#c99963'; x.fillRect(0, 0, 256, 256); })).clone(); woodFloorT.needsUpdate = true; woodFloorT.wrapS = woodFloorT.wrapT = T.RepeatWrapping; woodFloorT.repeat.set(5.2, 6.4);
  const wallT = (K ? K.tex.plasterCream : ctex(256, 256, (x) => { x.fillStyle = '#ece2cf'; x.fillRect(0, 0, 256, 256); })).clone(); wallT.needsUpdate = true; wallT.wrapS = wallT.wrapT = T.RepeatWrapping; wallT.repeat.set(2.6, 1);
  const wainsT = (K ? K.tex.woodFloor : KTX.woodFloor || woodFloorT).clone(); wainsT.needsUpdate = true; wainsT.wrapS = wainsT.wrapT = T.RepeatWrapping; wainsT.repeat.set(5, .7); wainsT.rotation = Math.PI / 2; wainsT.center.set(.5, .5);
  const matFloor = KMAT.woodFloorLight ? KMAT.woodFloorLight() : M(0xffffff, .4, .02, { map: woodFloorT });
  matFloor.map = woodFloorT;
  const matWall = M(0xdfd2bd, .94, 0, { map: wallT });
  const matWains = M(0xdcc6a4, .68, .02, { map: wainsT });
  const matTrim = M(0xe8decc, .72, .01);
  const matWood = KMAT.woodFloorLight ? KMAT.woodFloorLight() : M(0xffffff, .55, .02, { map: woodFloorT });
  matWood.map = (KTX.woodFloorLight || woodFloorT).clone(); matWood.map.needsUpdate = true; matWood.map.repeat.set(1.1, 1.1);
  const matWoodDark = KMAT.woodDark ? KMAT.woodDark() : M(0x7c5638, .62, .02, { map: woodFloorT });
  const matWoodWarm = KMAT.wood ? KMAT.wood() : M(0xb9895a, .55, .02);
  const matMetal = M(0x4b4640, .42, .55);
  const matMetalLight = M(0xd4d0c7, .38, .45);
  const matWhitePaint = M(0xf5efe2, .55, .02);
  const matCream = M(0xeadfcc, .9, 0);
  const matBlackBoardFrame = M(0x5a3c26, .55, .04, { map: KTX.woodDark });
  const matRoof = M(0x6a6360, .8, .05);
  const matBrass = M(0xc6a060, .32, .76);
  const matGlass = new T.MeshStandardMaterial({ color: 0xcfe7f3, transparent: true, opacity: .14, roughness: .04, metalness: .15, side: T.DoubleSide, depthWrite: false });

  const boardT = ctex(1536, 640, (x, w, h) => {
    // 深绿黑板 + 擦拭痕迹
    const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#2d463a'); g.addColorStop(.5, '#33503f'); g.addColorStop(1, '#2a4135'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 60; i++) { const cx = rnd(0, w), cy = rnd(0, h), r = rnd(30, 130); const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, `rgba(225,235,225,${rnd(.015, .05)})`); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
    // 淡网格
    x.strokeStyle = 'rgba(230,240,230,.045)'; x.lineWidth = 2; for (let i = 0; i < 20; i++) { x.beginPath(); x.moveTo(i * w / 20, 0); x.lineTo(i * w / 20 + 30, h); x.stroke(); }
    // 粉笔字
    x.textAlign = 'center'; x.fillStyle = 'rgba(246,244,230,.94)';
    x.font = 'bold 96px "KaiTi","STKaiti","Songti SC",serif'; x.fillText('欢迎来到巳泷学园', w / 2, 140);
    x.font = '54px "KaiTi","STKaiti","Songti SC",serif'; x.fillStyle = 'rgba(255,236,176,.94)'; x.fillText('二年 A 班 · 新学期主题班会', w / 2, 232);
    x.fillStyle = 'rgba(240,240,228,.9)'; x.font = '44px "KaiTi",serif'; x.fillText('今日值日：樱花清扫组　　放学时间 17:30', w / 2, 318);
    x.strokeStyle = 'rgba(250,246,230,.72)'; x.lineWidth = 4; x.beginPath(); x.moveTo(120, 356); x.lineTo(w - 120, 356); x.stroke();
    x.font = '46px "KaiTi",serif'; x.fillStyle = 'rgba(250,248,236,.92)'; x.fillText('今日目标  ① 认真听讲　② 操场慢跑　③ 参观校园神社', w / 2, 432);
    // 右下：教室值日表 / 涂鸦
    x.textAlign = 'left'; x.font = '38px "KaiTi",serif'; x.fillStyle = 'rgba(255,244,200,.88)';
    x.fillText('值日生', w - 400, 505); x.fillStyle = 'rgba(240,244,236,.85)'; x.fillText('黑板：奈岐', w - 400, 556); x.fillText('窗台：小凛', w - 190, 556);
    // 左下：樱花简笔画 + 公式
    x.strokeStyle = 'rgba(255,210,224,.88)'; x.lineWidth = 5; for (let i = 0; i < 5; i++) { const a = i * Math.PI * 2 / 5 - Math.PI / 2; x.beginPath(); x.ellipse(150 + Math.cos(a) * 34, 505 + Math.sin(a) * 34, 28, 18, a, 0, 7); x.stroke(); }
    x.fillStyle = 'rgba(255,244,200,.9)'; x.font = '40px "KaiTi",serif'; x.fillText('a² + b² = c²', 232, 520);
    x.fillStyle = 'rgba(255,255,255,.04)'; x.fillRect(0, 0, w, h);
  }, 1, 1, { clamp: true });
  const boardMat = new T.MeshStandardMaterial({ map: boardT, roughness: .88, metalness: 0 });

  // ---------- 公告 / 挂图 / 时钟贴图 ----------
  function posterTex(kind) {
    return ctex(512, 640, (x, w, h) => {
      if (kind === 'schedule') {
        x.fillStyle = '#fbf5e6'; x.fillRect(0, 0, w, h); x.fillStyle = '#a67c52'; x.fillRect(0, 0, w, 92);
        x.fillStyle = '#fff8e8'; x.font = 'bold 46px sans-serif'; x.textAlign = 'center'; x.fillText('课 程 表', w / 2, 62);
        const rows = [['周一', '国文', '数学', '英语', '体育'], ['周二', '数学', '物理', '国文', '美术'], ['周三', '英语', '化学', '历史', '音乐'], ['周四', '物理', '国文', '数学', '社团'], ['周五', '历史', '生物', '体育', '班会']];
        x.font = '26px sans-serif'; rows.forEach((r, i) => { const y = 126 + i * 92; if (i % 2) { x.fillStyle = '#f3e8d4'; x.fillRect(22, y - 36, w - 44, 78); } x.fillStyle = '#6d4f33'; x.fillText(r[0], 70, y + 14); x.fillStyle = '#4b443b'; for (let k = 1; k < 5; k++) x.fillText(r[k], 70 + k * 96, y + 14); x.strokeStyle = 'rgba(140,112,78,.25)'; x.lineWidth = 2; x.beginPath(); x.moveTo(22, y + 44); x.lineTo(w - 22, y + 44); x.stroke(); });
      } else if (kind === 'map') {
        x.fillStyle = '#d8e8ee'; x.fillRect(0, 0, w, h); x.fillStyle = '#c9dcb8'; x.fillRect(26, 26, w - 52, h - 52);
        x.fillStyle = '#a9c992'; x.beginPath(); x.moveTo(50, 110); x.bezierCurveTo(150, 40, 240, 160, 330, 100); x.bezierCurveTo(400, 60, 460, 150, 480, 130); x.lineTo(480, 420); x.lineTo(50, 420); x.fill();
        x.fillStyle = '#8fb7d4'; x.beginPath(); x.moveTo(370, 120); x.bezierCurveTo(430, 170, 450, 300, 390, 380); x.lineTo(480, 380); x.lineTo(480, 120); x.fill();
        x.fillStyle = '#7a9a67'; x.beginPath(); x.arc(190, 300, 40, 0, 7); x.arc(260, 250, 30, 0, 7); x.fill();
        x.fillStyle = '#b38952'; x.fillRect(80, 480, 350, 46); x.fillStyle = '#5a4630'; x.font = 'bold 32px sans-serif'; x.textAlign = 'center'; x.fillText('世界地图 · 地理教室', w / 2, 560);
        x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(26, 26, w - 52, 38);
      } else if (kind === 'slogan') {
        x.fillStyle = '#f6eedb'; x.fillRect(0, 0, w, h); x.strokeStyle = '#9a7a52'; x.lineWidth = 14; x.strokeRect(12, 12, w - 24, h - 24);
        x.fillStyle = '#5a4028'; x.textAlign = 'center'; x.font = 'bold 92px "KaiTi",serif'; x.fillText('静', w / 2, 180); x.fillText('学', w / 2, 305); x.fillText('笃', w / 2, 430); x.fillText('行', w / 2, 555);
        x.fillStyle = '#b7453a'; x.fillRect(w - 96, 560, 52, 52);
      } else if (kind === 'art' || kind === 'science') {
        x.fillStyle = kind === 'art' ? '#f7ecd9' : '#e4eef2'; x.fillRect(0, 0, w, h);
        x.fillStyle = kind === 'art' ? '#a5673f' : '#3d6f85'; x.fillRect(0, 0, w, 86); x.fillStyle = '#fff'; x.font = 'bold 42px sans-serif'; x.textAlign = 'center'; x.fillText(kind === 'art' ? '美术 · 色彩' : '科学 · 天体', w / 2, 58);
        if (kind === 'art') { ['#d8574a', '#e7a33e', '#e8d06a', '#6ba36c', '#4f8fb5', '#7d66a8'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc(86 + (i % 3) * 140, 200 + Math.floor(i / 3) * 150, 58, 0, 7); x.fill(); }); x.fillStyle = '#5a4028'; x.font = '30px sans-serif'; x.fillText('三原色与调色练习', w / 2, 560); }
        else { x.fillStyle = '#26384d'; x.beginPath(); x.arc(w / 2, 280, 130, 0, 7); x.fill(); x.fillStyle = '#e9c36a'; x.beginPath(); x.arc(w / 2 - 44, 240, 24, 0, 7); x.fill(); x.strokeStyle = '#e9c36a'; x.lineWidth = 10; x.beginPath(); x.ellipse(w / 2, 280, 190, 56, -.3, 0, 7); x.stroke(); x.fillStyle = '#fff9e0'; for (let i = 0; i < 26; i++) x.fillRect(Math.random() * w, 120 + Math.random() * 300, 2, 2); x.fillStyle = '#3d6f85'; x.font = '30px sans-serif'; x.fillText('太阳系与四季星空', w / 2, 560); }
      }
    }, 1, 1, { clamp: true });
  }
  const clockT = ctex(256, 256, (x, w, h) => {
    x.clearRect(0, 0, w, h); x.fillStyle = '#f8f2e4'; x.beginPath(); x.arc(128, 128, 118, 0, 7); x.fill(); x.strokeStyle = '#5a4630'; x.lineWidth = 12; x.stroke();
    x.fillStyle = '#5a4630'; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; x.save(); x.translate(128 + Math.cos(a) * 92, 128 + Math.sin(a) * 92); x.rotate(a); x.fillRect(-4, -14, 8, i % 3 === 0 ? 30 : 18); x.restore(); }
    x.strokeStyle = '#3b2f24'; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 + 52, 128 - 26); x.stroke(); x.lineWidth = 6; x.beginPath(); x.moveTo(128, 128); x.lineTo(128 - 20, 128 - 78); x.stroke(); x.fillStyle = '#b7453a'; x.beginPath(); x.arc(128, 128, 10, 0, 7); x.fill();
  }, 1, 1, { clamp: true });

  // ---------- 教室/操场远景全景点缀（2048x512，半写实 CG 天空与校园） ----------
  function drawWorldPano(x, w, h, opts) {
    const o = opts || {};
    const g = x.createLinearGradient(0, 0, 0, h);
    g.addColorStop(0, '#5f9fe0'); g.addColorStop(.28, '#93c6ee'); g.addColorStop(.44, '#d2e9f6'); g.addColorStop(.50, '#f2ecd9'); g.addColorStop(.505, '#a8c98a'); g.addColorStop(1, '#7ea465');
    x.fillStyle = g; x.fillRect(0, 0, w, h);
    // 柔和云团（多层椭圆 + 阴影）
    function cloud(cx, cy, s, alpha) {
      for (let layer = 0; layer < 2; layer++) {
        x.fillStyle = layer === 0 ? `rgba(170,195,220,${alpha * .45})` : `rgba(255,255,255,${alpha})`;
        const off = layer === 0 ? 8 : 0;
        for (let j = 0; j < 7; j++) { const px = cx + (j - 3) * 34 * s, py = cy + Math.sin(j * 1.7) * 11 * s + off; x.beginPath(); x.ellipse(px, py, 44 * s, 22 * s + (j % 2) * 6 * s, 0, 0, 7); x.fill(); }
        x.beginPath(); x.ellipse(cx, cy + 12 * s + off, 120 * s, 24 * s, 0, 0, 7); x.fill();
      }
    }
    for (let i = 0; i < 10; i++) cloud(rnd(0, w), 40 + rnd(0, 120), rnd(.8, 1.6), rnd(.55, .9));
    // 远山 3 层
    function ridge(baseY, amp, color, seed, step) { x.fillStyle = color; x.beginPath(); x.moveTo(0, h); x.lineTo(0, baseY); for (let i = 0; i <= 64; i++) { const xx = i * w / 64; const yy = baseY - Math.sin(i * .33 + seed) * amp - Math.sin(i * .81 + seed * 2) * amp * .45; x.lineTo(xx, yy); } x.lineTo(w, h); x.fill(); }
    ridge(250, 34, 'rgba(130,164,195,.62)', 1.2); ridge(268, 26, 'rgba(118,155,172,.58)', 3.1); ridge(286, 18, 'rgba(108,146,124,.62)', 5.2);
    // 远处城镇屋顶线
    for (let i = 0; i < 26; i++) { const bx = i * 82 + rnd(-18, 18), by = 286 + (i % 3) * 5, bw = rnd(40, 76), bh = rnd(16, 30); x.fillStyle = i % 4 === 0 ? '#e6d6bd' : (i % 4 === 1 ? '#d9c9b2' : '#cbbba4'); x.fillRect(bx, by, bw, bh); x.fillStyle = i % 2 ? '#8a705d' : '#74605a'; x.beginPath(); x.moveTo(bx - 5, by); x.lineTo(bx + bw / 2, by - bh * .55); x.lineTo(bx + bw + 5, by); x.fill(); x.fillStyle = 'rgba(255,232,176,.55)'; for (let k = 0; k < 3; k++) x.fillRect(bx + 8 + k * bw * .28, by + 8, 8, 8); }
    // 樱花林带（密集花团 + 枝干）
    for (let i = 0; i < 120; i++) {
      const cx = (i / 120) * w + rnd(-10, 10), cy = 292 + (i % 5) * 6 + rnd(-4, 4), r = rnd(16, 30);
      const pal = i % 5 === 0 ? ['#f7d3df', '#f2b7cc'] : (i % 5 === 1 ? ['#fbe3ea', '#f4c3d4'] : ['#f5bfd3', '#eb9fbb']);
      x.fillStyle = pal[1]; x.beginPath(); x.arc(cx + 4, cy + 5, r, 0, 7); x.fill();
      x.fillStyle = pal[0]; x.beginPath(); x.arc(cx - 2, cy - 2, r * .82, 0, 7); x.fill();
      x.fillStyle = 'rgba(255,238,244,.55)'; x.beginPath(); x.arc(cx - r * .3, cy - r * .35, r * .4, 0, 7); x.fill();
    }
    // 前景草坡与树影
    ridge(318, 10, 'rgba(110,148,92,.95)', 8.2); x.fillStyle = 'rgba(92,130,80,.45)'; x.fillRect(0, 340, w, h - 340);
    for (let i = 0; i < 40; i++) { const cx = rnd(0, w), cy = 350 + rnd(0, 110); x.fillStyle = `rgba(70,110,60,${rnd(.1, .24)})`; x.beginPath(); x.ellipse(cx, cy, rnd(20, 50), rnd(6, 14), 0, 0, 7); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, 0, w, 180);
    // soften the distant band edge + film grain dither: kills 8-bit gradient banding in the sky dome
    try { const cw = x.canvas.width, ch = x.canvas.height; const tmp = document.createElement('canvas'); tmp.width = cw; tmp.height = ch; const tx = tmp.getContext('2d'); tx.filter = 'blur(2.6px)'; tx.drawImage(x.canvas, 0, 0); x.save(); x.globalCompositeOperation = 'copy'; x.drawImage(tmp, 0, 0); x.restore(); } catch (e) {}
    try { const id = x.getImageData(0, 0, w, h), d = id.data; let sd = 0x9e3779b9; for (let i = 0; i < d.length; i += 4) { sd = (sd * 1664525 + 1013904223) >>> 0; const n = (((sd >>> 24) / 255) - 0.5) * 4.2; d[i] = Math.max(0, Math.min(255, d[i] + n)); d[i + 1] = Math.max(0, Math.min(255, d[i + 1] + n)); d[i + 2] = Math.max(0, Math.min(255, d[i + 2] + n)); } x.putImageData(id, 0, 0); } catch (e) {}
  }
  const panoTex = ctex(2048, 512, (x, w, h) => drawWorldPano(x, w, h), 1, 1, { clamp: true });
  function addPano(group, radius, y, cx, cz) {
    const mat = new T.MeshBasicMaterial({ map: panoTex, side: T.BackSide, fog: false, toneMapped: true, depthWrite: false });
    const m = new T.Mesh(new T.CylinderGeometry(radius, radius, 20, 56, 1, true), mat); m.position.set(cx || 0, y, cz || 0); m.renderOrder = -5; group.add(m); return m;
  }

  // ---------- 樱花树（贴图树干 + 多向透明花冠，半写实 CG） ----------
  const sakuraMatA = KMAT.leafSakura ? KMAT.leafSakura() : new T.MeshStandardMaterial({ color: 0xffc2d8, side: T.DoubleSide });
  const sakuraMatB = KMAT.leafSakura ? KMAT.leafSakura({ color: 0xffe1ea }) : sakuraMatA;
  const sakuraMatC = KMAT.leafSakura ? KMAT.leafSakura({ color: 0xf6b2ca }) : sakuraMatA;
  const pineMat = KMAT.leafPine ? KMAT.leafPine() : new T.MeshStandardMaterial({ color: 0x4f8050, side: T.DoubleSide });
  const bushMat = KMAT.leafBush ? KMAT.leafBush() : new T.MeshStandardMaterial({ color: 0x6f9a5a, side: T.DoubleSide });
  const barkMat = KMAT.bark ? KMAT.bark() : M(0x7b5a41, .92);
  const cardGeo = new T.PlaneGeometry(1, 1);
  function makeSakura(h, scale, opts) {
    const o = opts || {}; const g = new T.Group();
    const tr = .095 * scale;
    // 主干（分段，略弯）+ 根部
    C(g, tr * .62, tr * 1.05, h * .56, barkMat, 0, h * .28, 0, 14);
    C(g, tr * .9, tr * 1.5, h * .1, barkMat, 0, h * .05, 0, 14);
    const b1 = C(g, tr * .34, tr * .58, h * .30, barkMat, tr * 1.05, h * .60, .08, 10); b1.rotation.z = -.50;
    const b2 = C(g, tr * .32, tr * .56, h * .29, barkMat, -tr * 1.05, h * .61, -.1, 10); b2.rotation.z = .48;
    const b3 = C(g, tr * .28, tr * .48, h * .25, barkMat, .08, h * .62, tr * .95, 10); b3.rotation.x = .52;
    const b4 = C(g, tr * .28, tr * .48, h * .25, barkMat, -.08, h * .62, -tr * .95, 10); b4.rotation.x = -.52;
    // 花冠多方向贴图卡片（三档颜色）
    const cards = [
      [0, h * .92, 0, 2.7 * scale, 2.25 * scale, 0, 0, sakuraMatA], [.7 * scale, h * .82, .18 * scale, 2.2 * scale, 1.9 * scale, .08, 1.05, sakuraMatB], [-.68 * scale, h * .84, -.15 * scale, 2.25 * scale, 1.92 * scale, -.05, 2.1, sakuraMatC],
      [.28 * scale, h * .8, .7 * scale, 2.1 * scale, 1.8 * scale, .12, 2.9, sakuraMatA], [-.25 * scale, h * .82, -.68 * scale, 2.1 * scale, 1.85 * scale, -.1, 3.9, sakuraMatB],
      [.15 * scale, h * 1.02, -.2 * scale, 1.95 * scale, 1.65 * scale, 0, 4.9, sakuraMatC], [-.55 * scale, h * .95, .45 * scale, 1.75 * scale, 1.5 * scale, .16, 5.8, sakuraMatA],
      [.62 * scale, h * .92, -.45 * scale, 1.65 * scale, 1.45 * scale, -.14, 1.6, sakuraMatB]
    ];
    cards.forEach((c) => { const m = new T.Mesh(cardGeo, c[7]); m.position.set(c[0], c[1], c[2]); m.scale.set(c[3], c[4], 1); m.rotation.set(c[5], c[6], rnd(-.12, .12)); m.castShadow = !o.noShadow; m.receiveShadow = false; g.add(m); });
    // 树冠体积暗部（不透明淡粉低模核心，增加立体感）
    const coreM = M(0xde93b2, .96, 0, { transparent: true, opacity: .72 });
    const core = new T.Mesh(new T.IcosahedronGeometry(1, 1), coreM); core.position.set(0, h * .92, 0); core.scale.set(.95 * scale, .62 * scale, .9 * scale); core.castShadow = true; g.add(core);
    return g;
  }
  function makePine(h, scale) {
    const g = new T.Group(); C(g, .1 * scale, .16 * scale, h * .8, barkMat, 0, h * .4, 0, 10);
    [[.5, .96], [.72, .84], [.9, .66]].forEach((t, i) => { for (let k = 0; k < 2; k++) { const m = new T.Mesh(cardGeo, pineMat); m.position.set(0, h * t[0], 0); m.scale.set(1.9 * scale * t[1], 1.7 * scale * t[1], 1); m.rotation.y = k * Math.PI / 2 + i * .6; m.castShadow = true; g.add(m); } });
    return g;
  }
  function makeBush(scale) { const g = new T.Group(); for (let k = 0; k < 3; k++) { const m = new T.Mesh(cardGeo, bushMat); m.position.set(0, .42 * scale, 0); m.scale.set(1.15 * scale, 1.0 * scale, 1); m.rotation.y = k * Math.PI / 3 + .25; m.castShadow = true; g.add(m); } return g; }
  function pottedPlant(g, x, y, z, scale) {
    const pg = new T.Group(); pg.position.set(x, y, z); g.add(pg);
    C(pg, .17 * scale, .13 * scale, .3 * scale, M(0xd9c7ae, .8, 0, { map: KTX.stone }), 0, .15 * scale, 0, 14);
    C(pg, .15 * scale, .15 * scale, .04 * scale, M(0x6a4a35, .95), 0, .31 * scale, 0, 14);
    for (let k = 0; k < 3; k++) { const m = new T.Mesh(cardGeo, bushMat); m.position.set(0, .62 * scale, 0); m.scale.set(.62 * scale, .62 * scale, 1); m.rotation.y = k * Math.PI / 3; m.castShadow = true; pg.add(m); }
    return pg;
  }

  // ---------- 课桌 / 椅子 / 长椅 ----------
  const bookColors = [0xc25b4e, 0x4f7fa0, 0xd9a441, 0x6b9a6e, 0x8a6fa8, 0xd7c9a7];
  function bookStack(g, x, y, z, n) {
    for (let i = 0; i < n; i++) {
      const c = bookColors[(i * 3 + Math.floor(x * 7)) % bookColors.length];
      const b = B(g, .24, .035, .17, M(c, .72, 0, { map: KTX.fabricCream }), x + (i % 2) * .01, y + .018 + i * .037, z, false); b.rotation.y = rnd(-.18, .18);
      B(g, .235, .026, .165, M(0xf5eedc, .9), b.position.x, b.position.y, b.position.z, false).rotation.y = b.rotation.y;
    }
  }
  function makeDesk(idx) {
    const g = new T.Group();
    const top = B(g, .86, .055, .58, matWood, 0, .755, 0); top.geometry.translate(0, 0, 0);
    B(g, .82, .035, .54, matWoodDark, 0, .715, 0, false);
    // 桌斗 + 书
    B(g, .74, .16, .42, matWoodDark, 0, .62, 0, false);
    B(g, .76, .022, .44, matWood, 0, .548, 0, false);
    // 桌腿（深色金属）
    [[-.36, -.23], [.36, -.23], [-.36, .23], [.36, .23]].forEach((p) => { B(g, .045, .72, .045, matMetal, p[0], .36, p[1]); B(g, .06, .035, .06, matMetal, p[0], .02, p[1], false); });
    B(g, .74, .035, .035, matMetal, 0, .3, -.23, false); B(g, .74, .035, .035, matMetal, 0, .3, .23, false);
    // 桌角防撞贴
    [[-.39, -.255], [.39, -.255], [-.39, .255], [.39, .255]].forEach((p) => B(g, .045, .058, .045, M(0xe8d6b8, .6), p[0], .755, p[1], false));
    // 椅子
    const ch = new T.Group(); ch.position.set(0, 0, .54); g.add(ch);
    const seat = new T.Mesh(new T.BoxGeometry(.45, .05, .43), matWood); seat.position.set(0, .455, 0); seat.castShadow = true; seat.receiveShadow = true; ch.add(seat);
    B(ch, .43, .04, .39, M(0xffffff, .94, 0, { map: KTX.fabricCream }), 0, .485, -.005, false);
    const back = new T.Mesh(new T.BoxGeometry(.43, .36, .045), matWood); back.position.set(0, .72, .2); back.castShadow = true; back.receiveShadow = true; ch.add(back);
    B(ch, .39, .3, .028, M(0xffffff, .94, 0, { map: KTX.fabricCream }), 0, .72, .17, false);
    [[-.19, -.17], [.19, -.17], [-.19, .18], [.19, .18]].forEach((p) => { B(ch, .035, .455, .035, matMetal, p[0], .2275, p[1]); B(ch, .042, .03, .042, matMetal, p[0], .015, p[1], false); });
    B(ch, .4, .03, .03, matMetal, 0, .22, -.17, false); B(ch, .4, .03, .03, matMetal, 0, .22, .18, false);
    // 课桌上的文具 / 书本
    if (idx % 2 === 0) bookStack(g, idx % 4 === 0 ? -.16 : .14, .783, -.02, 1 + (idx % 3));
    if (idx % 3 === 0) { const pc = B(g, .2, .028, .07, M(bookColors[idx % bookColors.length], .7), .12, .795, .18, false); pc.rotation.y = .2; }
    if (idx % 4 === 1) { const nb = B(g, .26, .012, .19, M(0xf7f1e2, .9), -.04, .79, .05, false); nb.rotation.y = -.12; const pn = C(g, .008, .008, .16, M(0xe2b23e, .5), .08, .8, .1, 8); pn.rotation.z = Math.PI / 2; pn.rotation.y = -.5; }
    return g;
  }
  function makeBench(w) {
    const g = new T.Group(); const W = w || 1.75;
    for (let i = 0; i < 3; i++) B(g, W, .05, .125, matWood, 0, .45, -.15 + i * .145);
    for (let i = 0; i < 2; i++) B(g, W, .11, .045, matWood, 0, .68 + i * .15, -.24);
    [[-W * .42], [W * .42]].forEach((p) => { B(g, .07, .44, .44, matMetal, p[0], .22, -.02); B(g, .085, .05, .5, matMetal, p[0], .025, -.02, false); });
    return g;
  }

  // =====================================================================
  // 二、教室
  // =====================================================================
  const classG = new T.Group(); classG.name = 'v1_classroom'; classG.visible = false; scene.add(classG);
  const CR = { x0: -5.2, x1: 5.2, z0: -4.4, z1: 8.4, h: 3.2 };
  const zMid = (CR.z0 + CR.z1) / 2, roomD = CR.z1 - CR.z0, roomW = CR.x1 - CR.x0;
  // 地板（贴图木地板，略高光）
  const cfloor = P(classG, roomW, roomD, matFloor, 0, 0, zMid, -Math.PI / 2);
  // 天花 + 木梁
  const ceilMat = M(0xf3eee4, .96, 0, { map: KTX.plasterWhite });
  const cceil = P(classG, roomW, roomD, ceilMat, 0, CR.h, zMid, Math.PI / 2);
  [-2.4, 0.8, 4.0, 7.0].forEach((z) => B(classG, roomW - .2, .14, .16, matWoodDark, 0, CR.h - .07, z, false));
  // 后墙（黑板墙 z=-4.4）
  P(classG, roomW, CR.h, matWall, 0, CR.h / 2, CR.z0);
  B(classG, roomW, .96, .06, matWains, 0, .51, CR.z0 + .035, false);
  B(classG, roomW, .07, .1, matTrim, 0, 1.03, CR.z0 + .05, false);
  B(classG, roomW, .12, .08, matTrim, 0, .07, CR.z0 + .045, false);
  // 前墙（相机背后 z=8.4，教室后门/走廊窗）
  P(classG, roomW, CR.h, matWall, 0, CR.h / 2, CR.z1, 0, Math.PI);
  B(classG, roomW, .96, .06, matWains, 0, .51, CR.z1 - .035, false);
  B(classG, roomW, .07, .1, matTrim, 0, 1.03, CR.z1 - .05, false);
  // 前墙装饰：后门 + 走廊窗 + 公告栏
  (function frontWall() {
    const g = new T.Group(); classG.add(g);
    B(g, 1.12, 2.16, .08, matWoodDark, 3.5, 1.09, CR.z1 - .1); B(g, 1.24, .09, .12, matTrim, 3.5, 2.2, CR.z1 - .11);
    B(g, .86, 1.86, .03, matWoodWarm, 3.5, 1.12, CR.z1 - .145, false); B(g, .03, .28, .05, matBrass, 3.1, 1.05, CR.z1 - .17, false);
    // 走廊窗（柔光景窗，贴图）
    const cwT = ctex(512, 256, (x, w, h) => { const gg = x.createLinearGradient(0, 0, 0, h); gg.addColorStop(0, '#bcd9ee'); gg.addColorStop(.55, '#eaf3f2'); gg.addColorStop(.6, '#d9d2c0'); gg.addColorStop(1, '#cbbfa8'); x.fillStyle = gg; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(255,255,255,.5)'; for (let i = 0; i < 5; i++) x.fillRect(i * 110 + 24, 40, 60, 120); x.fillStyle = 'rgba(135,100,66,.55)'; for (let i = 0; i < 6; i++) x.fillRect(i * 96, 160, 84, 22); x.fillStyle = 'rgba(255,255,255,.18)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(160, 0); x.lineTo(60, h); x.lineTo(0, h); x.fill(); }, 1, 1, { clamp: true });
    [[-3.4, 1.7], [-.7, 1.7]].forEach((p) => {
      P(g, p[1], 1.15, new T.MeshStandardMaterial({ map: cwT, roughness: .3, emissive: 0xffffff, emissiveMap: cwT, emissiveIntensity: .22 }), p[0], 1.92, CR.z1 - .07, 0, Math.PI);
      B(g, p[1] + .12, .07, .09, matTrim, p[0], 2.52, CR.z1 - .1, false); B(g, p[1] + .12, .07, .1, matTrim, p[0], 1.32, CR.z1 - .1, false);
      B(g, .06, 1.2, .09, matTrim, p[0], 1.92, CR.z1 - .1, false);
    });
    // 教室后墙板报/光荣榜（带贴图）
    const backT = ctex(640, 400, (x, w, h) => { x.fillStyle = '#f4e7cd'; x.fillRect(0, 0, w, h); x.strokeStyle = '#a67c52'; x.lineWidth = 14; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#c25b4e'; x.font = 'bold 54px "KaiTi",serif'; x.textAlign = 'center'; x.fillText('班级文化栏', w / 2, 84); x.fillStyle = '#4d4438'; x.font = '30px "KaiTi",serif'; x.fillText('每日一善 · 互帮互助', w / 2, 140); for (let i = 0; i < 5; i++) { x.fillStyle = ['#fbf5e6', '#e8f0e2', '#f6e6e8', '#e8eef5', '#fbf0d8'][i]; x.fillRect(36 + i * 114, 170, 100, 150); x.fillStyle = '#8a7258'; x.fillRect(46 + i * 114, 186, 80, 8); x.fillRect(46 + i * 114, 210, 62, 5); x.fillRect(46 + i * 114, 226, 70, 5); x.fillStyle = '#c9a05c'; x.beginPath(); x.arc(86 + i * 114, 182, 5, 0, 7); x.fill(); } x.fillStyle = '#7d9a6e'; x.fillRect(0, 350, w, 50); x.fillStyle = 'rgba(255,255,255,.8)'; x.font = '26px "KaiTi",serif'; x.fillText('樱花班 · 二年 A 班', w / 2, 384); }, 1, 1, { clamp: true });
    P(g, 2.5, 1.55, new T.MeshStandardMaterial({ map: backT, roughness: .86 }), 0.3, 1.72, CR.z1 - .085, 0, Math.PI);
  })();
  // 左墙（真实窗洞 x=-5.2；3 扇大窗）
  const WIN_Z = [-2.55, 0.1, 2.75], WIN_W = 2.15, WIN_Y0 = .86, WIN_Y1 = 2.58;
  (function leftWall() {
    const g = new T.Group(); g.name = 'v1_class_wall_l'; classG.add(g);
    const TH = .16, xw = CR.x0 - TH / 2;
    // 砖墙竖段（窗间墙 + 两端）
    const spans = [[CR.z0, WIN_Z[0] - WIN_W / 2], [WIN_Z[0] + WIN_W / 2, WIN_Z[1] - WIN_W / 2], [WIN_Z[1] + WIN_W / 2, WIN_Z[2] - WIN_W / 2], [WIN_Z[2] + WIN_W / 2, CR.z1]];
    spans.forEach((s) => { const len = s[1] - s[0], zc = (s[0] + s[1]) / 2; const m = B(g, TH, CR.h, len, M(0xd9cdb8, .94, 0, { map: KTX.plasterCream }), xw, CR.h / 2, zc); m.receiveShadow = true; m.castShadow = true; });
    // 窗下墙（带木护墙板）和窗上墙
    WIN_Z.forEach((z) => {
      B(g, TH, WIN_Y0, WIN_W, M(0xd9cdb8, .94, 0, { map: KTX.plasterCream }), xw, WIN_Y0 / 2, z);
      B(g, TH + .03, .62, WIN_W - .06, matWains, xw + .015, .58, z, false);
      B(g, TH, CR.h - WIN_Y1, WIN_W, M(0xd9cdb8, .94, 0, { map: KTX.plasterCream }), xw, (WIN_Y1 + CR.h) / 2, z);
      // 窗台
      B(g, .38, .07, WIN_W + .2, matTrim, CR.x0 + .12, WIN_Y0 - .025, z);
      // 窗框 + 玻璃 + 中梃
      const xf = CR.x0 + .02, cy = (WIN_Y0 + WIN_Y1) / 2, gh = WIN_Y1 - WIN_Y0;
      B(g, .1, .09, WIN_W + .08, matWhitePaint, xf, WIN_Y1, z); B(g, .1, .09, WIN_W + .08, matWhitePaint, xf, WIN_Y0 + .04, z);
      B(g, .1, gh, .09, matWhitePaint, xf, cy, z - WIN_W / 2); B(g, .1, gh, .09, matWhitePaint, xf, cy, z + WIN_W / 2);
      B(g, .08, gh, .05, matWhitePaint, xf, cy, z - WIN_W / 6); B(g, .08, gh, .05, matWhitePaint, xf, cy, z + WIN_W / 6);
      B(g, .08, .05, WIN_W, matWhitePaint, xf, cy + .02, z);
      const gl = P(g, WIN_W - .08, gh - .05, matGlass, xf + .01, cy, z, 0, Math.PI / 2); gl.castShadow = false;
      // 窗帘杆 + 两侧窗帘（布纹贴图）
      const rod = C(g, .025, .025, WIN_W + .62, matBrass, CR.x0 + .17, WIN_Y1 + .14, z, 8); rod.rotation.x = Math.PI / 2;
      B(g, .04, .04, .05, matBrass, CR.x0 + .12, WIN_Y1 + .14, z - WIN_W / 2 - .33); B(g, .04, .04, .05, matBrass, CR.x0 + .12, WIN_Y1 + .14, z + WIN_W / 2 + .33);
      const curtT = ctex(128, 256, (x, w, h) => { x.fillStyle = '#efe3cd'; x.fillRect(0, 0, w, h); for (let i = 0; i < 14; i++) { const gx = i * w / 14; const gg = x.createLinearGradient(gx, 0, gx + w / 14, 0); gg.addColorStop(0, 'rgba(120,98,70,.24)'); gg.addColorStop(.45, 'rgba(255,250,236,.28)'); gg.addColorStop(.55, 'rgba(255,248,232,.12)'); gg.addColorStop(1, 'rgba(110,88,62,.22)'); x.fillStyle = gg; x.fillRect(gx, 0, w / 14, h); } }, 1, 1, { clamp: true });
      const cMat = new T.MeshStandardMaterial({ map: curtT, roughness: .95, side: T.DoubleSide });
      const cl = P(g, .55, WIN_Y1 - WIN_Y0 + .2, cMat, CR.x0 + .14, cy - .05, z - WIN_W / 2 - .2, 0, Math.PI / 2); cl.castShadow = false;
      const cr = P(g, .55, WIN_Y1 - WIN_Y0 + .2, cMat, CR.x0 + .14, cy - .05, z + WIN_W / 2 + .2, 0, Math.PI / 2); cr.castShadow = false;
      B(g, .05, .26, .34, M(0xe4d4ba, .92, 0, { map: cMat.map }), CR.x0 + .17, cy - .18, z - WIN_W / 2 - .2, false);
      B(g, .05, .26, .34, M(0xe4d4ba, .92, 0, { map: cMat.map }), CR.x0 + .17, cy - .18, z + WIN_W / 2 + .2, false);
    });
    // 窗台小盆栽
    pottedPlant(g, CR.x0 + .2, WIN_Y0 + .01, WIN_Z[0] - .55, .62);
    pottedPlant(g, CR.x0 + .2, WIN_Y0 + .01, WIN_Z[1] + .58, .55);
    pottedPlant(g, CR.x0 + .2, WIN_Y0 + .01, WIN_Z[2] - .6, .6);
  })();
  // 右墙（完整墙 + 护墙板 + 挂图/布告栏 + 储物柜）
  (function rightWall() {
    const g = new T.Group(); classG.add(g);
    P(g, roomD, CR.h, matWall, CR.x1, CR.h / 2, zMid, 0, -Math.PI / 2);
    B(g, roomD, .96, .06, matWains, CR.x1 - .035, .51, zMid, false);
    B(g, roomD, .07, .1, matTrim, CR.x1 - .05, 1.03, zMid, false);
    // 挂图：课程表、美术、科学、世界地图
    [['schedule', -3.35, 1.95, .86, 1.08], ['art', -2.1, 1.95, .78, .98], ['science', 1.0, 1.95, .78, .98], ['map', 3.3, 1.85, 1.15, 1.42]].forEach((p) => {
      B(g, .045, p[4] + .1, p[3] + .1, matWoodDark, CR.x1 - .04, p[2], p[1], false);
      P(g, p[3], p[4], new T.MeshStandardMaterial({ map: posterTex(p[0]), roughness: .86 }), CR.x1 - .07, p[2], p[1], 0, -Math.PI / 2);
    });
    // 靠墙书架（前右，出镜丰富）
    const shelf = new T.Group(); shelf.position.set(CR.x1 - .26, 0, 6.65); g.add(shelf);
    B(shelf, .42, 1.75, 1.15, matWoodDark, 0, .875, 0);
    for (let r = 0; r < 4; r++) {
      B(shelf, .38, .04, 1.06, matWood, .01, .22 + r * .42, 0, false);
      for (let c = 0; c < 7; c++) { if ((r * 7 + c) % 5 === 3) continue; const bh = rnd(.22, .33); const bk = B(shelf, .24, bh, rnd(.05, .085), M(bookColors[(r * 3 + c) % bookColors.length], .78), .02, .24 + r * .42 + bh / 2, -.44 + c * .145, false); }
    }
    // 公告栏（软木板）
    const corkT = ctex(512, 320, (x, w, h) => { x.fillStyle = '#c9a172'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(110,75,40,.16)' : 'rgba(245,220,180,.14)'; x.fillRect(Math.random() * w, Math.random() * h, 2, 2); } x.strokeStyle = '#7c5b3c'; x.lineWidth = 16; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = '#fbf4e4'; x.fillRect(42, 44, 150, 190); x.fillRect(210, 60, 120, 150); x.fillRect(350, 40, 120, 130); x.fillStyle = '#4d4438'; x.font = 'bold 22px sans-serif'; x.fillText('班级通知', 66, 84); x.fillStyle = '#8a7258'; for (let i = 0; i < 5; i++) { x.fillRect(60, 106 + i * 22, 110, 5); x.fillRect(226, 104 + i * 16, 86, 4); x.fillRect(362, 72 + i * 14, 94, 4); } ['#d9574b', '#e4b348', '#5e8fb5'].forEach((c, i) => { x.fillStyle = c; x.beginPath(); x.arc([117, 270, 410][i], [44, 60, 40][i], 7, 0, 7); x.fill(); }); }, 1, 1, { clamp: true });
    P(g, 1.85, 1.15, new T.MeshStandardMaterial({ map: corkT, roughness: .9 }), CR.x1 - .075, 1.82, 5.25, 0, -Math.PI / 2);
  })();

  // 黑板 + 边框 + 粉笔槽
  (function blackboard() {
    const g = new T.Group(); classG.add(g);
    B(g, 4.96, 2.16, .08, matBlackBoardFrame, -.3, 1.82, CR.z0 + .06);
    P(g, 4.7, 1.92, boardMat, -.3, 1.82, CR.z0 + .105);
    B(g, 4.72, .07, .16, matBlackBoardFrame, -.3, .82, CR.z0 + .14);
    // 粉笔 + 黑板擦
    B(g, .09, .025, .025, matWhitePaint, -1.45, .865, CR.z0 + .17, false);
    B(g, .09, .025, .025, M(0xf0d7a0, .8), -1.28, .865, CR.z0 + .17, false);
    B(g, .09, .025, .025, M(0xf0b8c4, .8), -1.11, .865, CR.z0 + .17, false);
    B(g, .18, .055, .075, matWood, -.75, .885, CR.z0 + .17, false); B(g, .18, .028, .075, M(0x4c4c50, .9), -.75, .855, CR.z0 + .17, false);
    // 黑板上方：时钟 + 校训 + 广播喇叭
    const clock = new T.Mesh(new T.CircleGeometry(.23, 40), new T.MeshStandardMaterial({ map: clockT, transparent: true, roughness: .6 })); clock.position.set(-.3, 2.92, CR.z0 + .06); g.add(clock);
    const spT = ctex(256, 192, (x, w, h) => { x.fillStyle = '#e8dfcc'; x.fillRect(0, 0, w, h); x.strokeStyle = '#8a6a48'; x.lineWidth = 10; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = '#5a4028'; x.font = 'bold 62px "KaiTi",serif'; x.textAlign = 'center'; x.fillText('勤 奋 · 友 爱', w / 2, 116); }, 1, 1, { clamp: true });
    P(g, 1.65, 1.24, new T.MeshStandardMaterial({ map: spT, roughness: .85 }), -.3, 2.94, CR.z0 + .05, 0, 0).scale.set(1, .3, 1);
    // 广播音箱
    [[-3.6, 2.92], [2.9, 2.92]].forEach((p) => { const sp = B(g, .32, .24, .12, M(0xe6ddcc, .8), p[0], p[1], CR.z0 + .11, false); sp.rotation.x = -.18; B(g, .26, .18, .02, matMetal, p[0], p[1], CR.z0 + .18, false); });
  })();

  // 讲台 + 教具
  const podium = new T.Group(); podium.position.set(-.1, 0, -2.55); classG.add(podium);
  (function buildPodium() {
    B(podium, 1.75, .92, .74, matWood, 0, .46, 0); B(podium, 1.86, .065, .83, matWoodDark, 0, .955, 0);
    B(podium, .5, .66, .04, matWoodDark, -.55, .48, .385, false); B(podium, .98, .66, .04, matWoodDark, .3, .48, .385, false);
    B(podium, .38, .05, .05, matBrass, -.55, .52, .41, false); B(podium, .38, .05, .05, matBrass, .3, .52, .41, false);
    // 粉笔盒、教案、保温杯、小铃铛
    B(podium, .34, .045, .25, M(0x4e7398, .74), -.42, 1.012, .05, false);
    B(podium, .31, .036, .22, M(0xf4ecd8, .9), -.42, 1.054, .05, false).rotation.y = .12;
    C(podium, .045, .045, .2, M(0xbf6b55, .34, .5), .58, 1.09, .12, 14);
    C(podium, .038, .038, .045, matMetal, .58, 1.21, .12, 14);
    // 地球仪
    const gl = new T.Group(); gl.position.set(.68, .99, -.16); podium.add(gl);
    C(gl, .09, .11, .03, matWoodDark, 0, .015, 0, 14); C(gl, .015, .015, .16, matBrass, 0, .1, 0, 8);
    const globeT = ctex(256, 128, (x, w, h) => { x.fillStyle = '#6ea4c9'; x.fillRect(0, 0, w, h); x.fillStyle = '#8fbc76'; [[30, 35, 26, 18], [64, 54, 20, 26], [118, 40, 34, 20], [162, 58, 22, 28], [205, 44, 26, 16], [96, 92, 22, 12]].forEach((a) => { x.beginPath(); x.ellipse(a[0], a[1], a[2], a[3], .2, 0, 7); x.fill(); }); x.strokeStyle = 'rgba(255,255,255,.22)'; x.lineWidth = 1; for (let i = 0; i < 8; i++) { x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } }, 1, 1, { clamp: true });
    const ball = new T.Mesh(new T.SphereGeometry(.12, 24, 18), M(0xffffff, .5, 0, { map: globeT })); ball.position.y = .25; ball.castShadow = true; gl.add(ball);
    const arc = new T.Mesh(new T.TorusGeometry(.135, .008, 8, 24, Math.PI), matBrass); arc.position.y = .25; arc.rotation.z = -.3; gl.add(arc);
  })();

  // 课桌 4 列 × 3 排
  const classEdit = [];
  const deskX = [-3.35, -1.85, 1.85, 3.35], deskZ = [-.95, .45, 1.85];
  deskX.forEach((x, ci) => { deskZ.forEach((z, ri) => {
    const d = makeDesk(ci * 3 + ri); d.position.set(x, 0, z); classG.add(d); d.userData.v1Edit = true;
    classEdit.push({ key: 'desk_' + ci + '_' + ri, label: '课桌 ' + (ci + 1) + '-' + (ri + 1), obj: d, r: .48, halfX: .46, halfZ: .7, sceneId: 'classroom' });
    blob(classG, .95, x, z + .12, .26);
  }); });
  classEdit.push({ key: 'podium', label: '讲台', obj: podium, r: .72, halfX: .95, halfZ: .5, sceneId: 'classroom' });

  // 教室角落布置：垃圾桶、扫帚、灭火器、立式盆栽、书包
  (function cornerProps() {
    const g = new T.Group(); classG.add(g);
    const bin = new T.Mesh(new T.CylinderGeometry(.17, .13, .38, 16, 1, true), M(0x4a6a58, .5, .3)); bin.position.set(4.72, .19, 7.55); bin.castShadow = true; bin.receiveShadow = true; g.add(bin);
    const binBottom = new T.Mesh(new T.CircleGeometry(.13, 16), M(0x3c5848, .6, .3)); binBottom.rotation.x = -Math.PI / 2; binBottom.position.set(4.72, .015, 7.55); g.add(binBottom);
    pottedPlant(g, -4.6, 0, 4.1, 1.45); pottedPlant(g, 4.55, 0, -3.75, 1.15);
    blob(g, 1.2, -4.6, 4.1, .32); blob(g, 1, 4.55, -3.75, .3);
    // 墙上开关 / 课程表旁边的电铃
    B(g, .13, .17, .04, matWhitePaint, 4.95, 1.35, 2.55, false); B(g, .08, .08, .05, M(0xd85a4a, .5), 4.95, 1.9, 2.55, false);
    // 靠墙清洁柜
    B(g, .42, 1.45, .58, matWoodDark, 4.98, .725, -2.4);
    B(g, .03, 1.3, .48, matWood, 4.76, .73, -2.4, false);
  })();

  // ---------- 教室窗外：真实 3D 操场（从左侧三扇窗望出去） ----------
  const outdoorG = new T.Group(); outdoorG.name = 'v1_class_window_outdoor'; classG.add(outdoorG);
  (function outsideWindow() {
    // 草地
    const gt = (K ? K.tex.grass : woodFloorT).clone(); gt.needsUpdate = true; gt.wrapS = gt.wrapT = T.RepeatWrapping; gt.repeat.set(12, 16);
    const gr = P(outdoorG, 30, 44, M(0xffffff, .96, 0, { map: gt }), -20, -.3, 1.5, -Math.PI / 2);
    // 操场跑道贴图（带 6 条分道线的椭圆）
    const trT = ctex(1024, 768, (x, w, h) => {
      x.clearRect(0, 0, w, h); const cx = w * .5, cy = h * .52, RX = w * .42, RY = h * .36, T = 0.2 * RY;
      // 红色跑道环（逐道绘制）
      for (let i = 6; i >= 1; i--) {
        const t0 = T * (i / 6), t1 = T * ((i - 1) / 6);
        x.beginPath(); x.ellipse(cx, cy, RX - t1, RY - t1, 0, 0, Math.PI * 2); x.ellipse(cx, cy, RX - t0, RY - t0, 0, 0, Math.PI * 2, true);
        x.fillStyle = i % 2 ? '#b65f49' : '#bd6851'; x.fill('evenodd');
      }
      // 跑道噪点
      for (let i = 0; i < 5000; i++) { const a = Math.random() * 6.283, rr = rnd(.78, 1); const px = cx + Math.cos(a) * RX * rr, py = cy + Math.sin(a) * RY * rr; x.fillStyle = Math.random() < .5 ? 'rgba(80,35,25,.2)' : 'rgba(255,200,170,.15)'; x.fillRect(px, py, 2, 2); }
      x.strokeStyle = 'rgba(255,250,240,.9)'; x.lineWidth = 3;
      for (let i = 0; i <= 6; i++) { const t = T * (i / 6) + 2; x.beginPath(); x.ellipse(cx, cy, RX - t, RY - t, 0, 0, Math.PI * 2); x.stroke(); }
      // 内场草地
      x.beginPath(); x.ellipse(cx, cy, RX - T - 2, RY - T - 2, 0, 0, Math.PI * 2); x.fillStyle = '#7fae63'; x.fill();
      x.fillStyle = 'rgba(255,255,255,.75)'; x.font = 'bold 20px sans-serif'; x.textAlign = 'center'; for (let i = 1; i <= 6; i++) { x.fillText(String(i), cx + 24, cy + RY - T * (i - .5) / 6); }
      x.fillStyle = 'rgba(255,255,255,.9)'; x.fillRect(cx - 3, cy + RY - T - 1, 6, T);
    }, 1, 1, { clamp: true });
    const trk = P(outdoorG, 27, 19, new T.MeshStandardMaterial({ map: trT, transparent: true, alphaTest: .05, roughness: .9, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 }), -16.2, -.285, .2, -Math.PI / 2);
    // 足球门 / 长椅 / 花丛
    [[-12.3, 9.5, Math.PI / 2], [-12.3, -8.5, Math.PI / 2]].forEach((p) => { const gg = new T.Group(); gg.position.set(p[0], -.28, p[1]); gg.rotation.y = p[2]; outdoorG.add(gg); B(gg, 2.3, .07, .07, matWhitePaint, 0, 1.25, 0); B(gg, .07, 1.25, .07, matWhitePaint, -1.12, .63, 0); B(gg, .07, 1.25, .07, matWhitePaint, 1.12, .63, 0); });
    [[-11.4, 4.6], [-11.4, 1.5], [-11.4, -1.8]].forEach((p) => { const b = makeBench(1.6); b.position.set(p[0], -.28, p[1]); b.rotation.y = Math.PI / 2; outdoorG.add(b); });
    // 操场边樱花树（错落，从窗看出去有层次）+ 灌木
    [[-8.4, -5.6, .82], [-9.4, 5.0, .88], [-11.8, 9.4, .9], [-12.8, -9.8, .95], [-16.5, -4.6, 1.0], [-17.5, 6.6, 1.02], [-22.5, 1.2, 1.1], [-21.4, 11.2, 1.0], [-21.2, -9.8, 1.05]].forEach((t) => { const tr = makeSakura(3.5 * t[2], t[2], { noShadow: false }); tr.position.set(t[0], -.3, t[1]); tr.rotation.y = rnd(0, 6); outdoorG.add(tr); blob(outdoorG, 3.2 * t[2], t[0], t[1], .3); });
    [[-8.4, 2.2, .8], [-8.8, 1.5, .65], [-19.2, -2.5, 1.0], [-19.5, 5.0, .95], [-15.2, 10.5, 1.0], [-15.2, -10.6, 1.05]].forEach((b) => { const bu = makeBush(b[2]); bu.position.set(b[0], -.3, b[1]); outdoorG.add(bu); });
    // 花坛
    [[-9.0, 7.2], [-9.2, -7.2], [-18.2, 8.8]].forEach((p) => { const fl = B(outdoorG, 2.2, .18, 1.0, M(0xa08a6d, .9, 0, { map: KTX.stoneBrick }), p[0], -.2, p[1], false); const ft = ctex(256, 128, (x, w, h) => { x.fillStyle = '#6e8f55'; x.fillRect(0, 0, w, h); for (let i = 0; i < 140; i++) { x.fillStyle = ['#f4b7cc', '#fbe1e9', '#f2d370', '#e889a8', '#ffffff'][i % 5]; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, rnd(2, 4), 0, 7); x.fill(); } }, 1, 1, { clamp: true }); P(outdoorG, 2.08, .9, M(0xffffff, .95, 0, { map: ft }), p[0], -.105, p[1], -Math.PI / 2); });
    // 远处教学楼立面（真实贴图 + 立体屋檐）
    const facT = makeFacadeTex(false);
    const fb = new T.Group(); fb.position.set(-26.5, -.3, 1.0); fb.rotation.y = Math.PI / 2; outdoorG.add(fb);
    B(fb, 26, 7.2, 1.2, M(0xffffff, .94, 0, { map: facT }), 0, 3.6, 0);
    B(fb, 27, .32, 1.8, matRoof, 0, 7.35, 0, false); B(fb, 26.4, .2, .3, matWoodDark, 0, 4.4, .62, false);
    B(fb, 3.6, 1.1, .9, matRoof, 0, 7.0, .45, false); B(fb, .26, .26, .04, new T.MeshBasicMaterial({ color: 0xfff3da }), .0, 6.98, .91, false);
    // 全景
    addPano(outdoorG, 40, 8.0, -7.0, 1.8);
  })();

  // ---------- 教室灯光（窗边阳光 + 暖色顶灯 + 柔和补光，真实阴影） ----------
  const cHemi = new T.HemisphereLight(0xdfeeff, 0x7d6d59, .12); classG.add(cHemi);
  const cSun = new T.DirectionalLight(0xfff0d6, .98);
  cSun.position.set(-13, 8.5, 4.2); cSun.target.position.set(1.2, 0, -0.6); classG.add(cSun, cSun.target);
  cSun.castShadow = true; cSun.shadow.mapSize.set(2048, 2048);
  cSun.shadow.camera.left = -11; cSun.shadow.camera.right = 11; cSun.shadow.camera.top = 9; cSun.shadow.camera.bottom = -8; cSun.shadow.camera.near = 1; cSun.shadow.camera.far = 34; cSun.shadow.bias = -0.0006; cSun.shadow.normalBias = .035;
  const cFill = new T.DirectionalLight(0xdfe8ff, .03); cFill.position.set(2.5, 5, 7); classG.add(cFill);
  const cl1 = new T.PointLight(0xffe4c0, .12, 12, 2); cl1.position.set(0, 2.82, 1.2); classG.add(cl1);
  const cl2 = new T.PointLight(0xffe4c0, .07, 10, 2); cl2.position.set(0, 2.82, 5.2); classG.add(cl2);
  // 吊挂灯管 ×6（发光面板 + 吊杆）
  [[-2.6, -.9], [2.6, -.9], [-2.6, 2.1], [2.6, 2.1], [-2.6, 5.1], [2.6, 5.1]].forEach((p) => {
    const g = new T.Group(); g.position.set(p[0], CR.h - .22, p[1]); classG.add(g);
    C(g, .012, .012, .22, matMetal, -.42, .11, 0, 6); C(g, .012, .012, .22, matMetal, .42, .11, 0, 6);
    B(g, 1.28, .07, .26, matMetalLight, 0, 0, 0, false);
    B(g, 1.18, .035, .19, new T.MeshBasicMaterial({ color: 0xfff6e2 }), 0, -.042, 0, false);
  });

  // =====================================================================
  // 三、操场
  // =====================================================================
  const yardG = new T.Group(); yardG.name = 'v1_playground'; yardG.visible = false; scene.add(yardG);
  const YY = { x0: -21, x1: 21, z0: -16.5, z1: 14 };
  // 校园地面总贴图（2048×1536：草地纹理 + 椭圆田径场 + 足球场白线 + 篮球场）
  const groundT = ctex(2048, 1536, (x, w, h) => {
    // 草地基底
    x.fillStyle = '#7ba560'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 12; i++) { const cx = rnd(0, w), cy = rnd(0, h), r = rnd(120, 340); const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, pick(['rgba(125,165,90,.32)', 'rgba(95,135,76,.3)', 'rgba(150,182,105,.22)'])); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
    // 割草条纹
    for (let i = 0; i < 28; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.025)' : 'rgba(40,80,30,.035)'; x.fillRect(i * w / 28, 0, w / 28, h); }
    // 细草
    for (let i = 0; i < 26000; i++) { const gx = rnd(0, w), gy = rnd(0, h); x.strokeStyle = pick([`rgba(60,95,45,${rnd(.1, .26)})`, `rgba(140,180,98,${rnd(.1, .26)})`, `rgba(100,145,72,${rnd(.12, .26)})`]); x.lineWidth = rnd(.8, 1.6); x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + rnd(-2, 2), gy - rnd(3, 8)); x.stroke(); }
    // 草坪小白花
    for (let i = 0; i < 320; i++) { x.fillStyle = pick(['rgba(255,250,230,.7)', 'rgba(255,225,238,.65)', 'rgba(250,238,160,.6)']); x.beginPath(); x.arc(rnd(0, w), rnd(0, h), rnd(.8, 2), 0, 7); x.fill(); }
    // 世界坐标 → 像素（平面 76×56，中心 (0,0)）
    const cx = w * .5, cy = h * .5 + (0.4 / 56) * h; // 跑道中心 z=0.4
    const sx = w / 76, sz = h / 56;
    // 椭圆跑道：外半轴 rx 12.8, rz 7.4；6 条道，每条宽约 0.24（以半轴差近似）
    const RXo = 12.8 * sx, RZo = 7.4 * sz, lanes = 6, thick = .27;
    for (let i = lanes; i >= 1; i--) {
      const t0 = thick * (i / lanes), t1 = thick * ((i - 1) / lanes);
      x.beginPath(); x.ellipse(cx, cy, RXo - t1 * sx, RZo - t1 * sz, 0, 0, Math.PI * 2); x.ellipse(cx, cy, RXo - t0 * sx, RZo - t0 * sz, 0, 0, Math.PI * 2, true);
      x.fillStyle = i % 2 ? '#b65f49' : '#bf6a53'; x.fill('evenodd');
    }
    // 跑道颗粒
    x.save(); x.beginPath(); x.ellipse(cx, cy, RXo - 2, RZo - 2, 0, 0, Math.PI * 2); x.ellipse(cx, cy, RXo - thick * sx, RZo - thick * sz, 0, 0, Math.PI * 2, true); x.clip('evenodd');
    for (let i = 0; i < 17000; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(70,30,20,.18)' : 'rgba(255,205,180,.14)'; x.fillRect(cx + rnd(-RXo, RXo), cy + rnd(-RZo, RZo), 2, 2); }
    x.restore();
    // 跑道白线
    x.strokeStyle = 'rgba(255,249,238,.92)'; x.lineWidth = 3.2;
    for (let i = 0; i <= lanes; i++) { const t = thick * i / lanes; x.beginPath(); x.ellipse(cx, cy, RXo - t * sx, RZo - t * sz, 0, 0, Math.PI * 2); x.stroke(); }
    // 内场草地
    x.beginPath(); x.ellipse(cx, cy, RXo - thick * sx, RZo - thick * sz, 0, 0, Math.PI * 2); x.fillStyle = '#82ad65'; x.fill();
    // 内场条纹
    x.save(); x.beginPath(); x.ellipse(cx, cy, RXo - thick * sx, RZo - thick * sz, 0, 0, Math.PI * 2); x.clip();
    for (let i = 0; i < 16; i++) { x.fillStyle = i % 2 ? 'rgba(255,255,255,.035)' : 'rgba(40,80,30,.04)'; x.fillRect(cx + (i - 8) * 90, cy - 600, 90, 1200); }
    // 足球场白线（世界尺寸 17×9.4）
    x.strokeStyle = 'rgba(255,252,242,.92)'; x.lineWidth = 4.5;
    const fx0 = cx - 8.6 * sx, fx1 = cx + 8.6 * sx, fz0 = cy - 4.8 * sz, fz1 = cy + 4.8 * sz;
    x.strokeRect(fx0, fz0, fx1 - fx0, fz1 - fz0);
    x.beginPath(); x.moveTo(cx, fz0); x.lineTo(cx, fz1); x.stroke();
    x.beginPath(); x.ellipse(cx, cy, 1.8 * sx, 1.8 * sz, 0, 0, Math.PI * 2); x.stroke();
    x.fillStyle = 'rgba(255,252,242,.92)'; x.beginPath(); x.arc(cx, cy, 5, 0, 7); x.fill();
    [[-1, fx0], [1, fx1]].forEach((p) => { const px = p[1], dir = p[0] > 0 ? 1 : -1; x.strokeRect(Math.min(px, px - dir * -2.6 * sx), cy - 2.3 * sz, 2.6 * sx, 4.6 * sz); x.strokeRect(Math.min(px, px - dir * -1.0 * sx), cy - 1.15 * sz, 1.0 * sx, 2.3 * sz); });
    x.restore();
    // 起跑线 / 道次数字（内场右侧）
    x.fillStyle = 'rgba(255,250,240,.92)'; x.font = 'bold 22px sans-serif'; x.textAlign = 'center';
    for (let i = 0; i < lanes; i++) { const t = thick * (i + .5) / lanes; x.fillText(String(i + 1), cx + 60, cy + RZo - t * sz - 18); }
    x.fillRect(cx - 3, cy + RZo - thick * sz, 6, thick * sz);
    // 球场（右半场）：蓝绿硬地 + 白线
    const bx0 = cx + 11.6 * sx, bx1 = cx + 19.6 * sx, bz0 = cy - 2.6 * sz, bz1 = cy + 3.2 * sz;
    x.fillStyle = '#6b9797'; x.fillRect(bx0, bz0, bx1 - bx0, bz1 - bz0);
    x.strokeStyle = 'rgba(255,255,255,.45)'; x.lineWidth = 4; x.strokeRect(bx0 + 18, bz0 + 18, bx1 - bx0 - 36, bz1 - bz0 - 36);
    // 场边红色围边
    x.strokeStyle = 'rgba(178,92,74,.85)'; x.lineWidth = 14; x.strokeRect(bx0 - 8, bz0 - 8, bx1 - bx0 + 16, bz1 - bz0 + 16);
    // 中圈 / 中线（横向）
    x.strokeStyle = 'rgba(255,255,255,.88)'; x.lineWidth = 4.5;
    const bcy = (bz0 + bz1) / 2; x.beginPath(); x.moveTo(bx0 + 20, bcy); x.lineTo(bx1 - 20, bcy); x.stroke(); x.beginPath(); x.ellipse((bx0 + bx1) / 2, bcy, 2.6 * sx, 2.6 * sx, 0, 0, Math.PI * 2); x.stroke();
    // 两侧禁区
    [[bx0 + 20, 1], [bx1 - 20, -1]].forEach((p) => { x.strokeRect(Math.min(p[0], p[0] + p[1] * 2.8 * sx), bcy - 1.8 * sz, 2.8 * sx, 3.6 * sz); });
    // 入口石板路：从校门（z=+14）到内场
    x.fillStyle = 'rgba(214,204,184,.9)'; x.fillRect(cx - .9 * sx, cy + 8.2 * sz, 1.8 * sx, 8.1 * sz);
    for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(150,136,112,.28)'; x.fillRect(cx - .9 * sx, cy + 8.2 * sz + i * 46, 1.8 * sx, 2); }
  }, 1, 1, { clamp: true });
  const grass = P(yardG, 76, 56, new T.MeshStandardMaterial({ map: groundT, color: 0xc2d4a8, roughness: .95, metalness: 0, polygonOffset: true, polygonOffsetFactor: 0, polygonOffsetUnits: 0 }), 0, 0, 0, -Math.PI / 2);
  // 草地边缘微微下沉，避免露出底边（大远景地面）
  const farGroundT = (K ? K.tex.grassFar : woodFloorT).clone(); farGroundT.needsUpdate = true; farGroundT.wrapS = farGroundT.wrapT = T.RepeatWrapping; farGroundT.repeat.set(16, 16);
  P(yardG, 320, 320, M(0x9cb98a, .98, 0, { map: farGroundT }), 0, -.06, 0, -Math.PI / 2);

  // 足球门（两端）
  [[-9.0, 0.4, -1], [9.0, 0.4, 1]].forEach((p) => {
    const g = new T.Group(); g.position.set(p[0], 0, p[1]); g.scale.x = p[2]; yardG.add(g);
    const postM = M(0xf4f1ea, .45, .15);
    C(g, .055, .055, 2.44, postM, 0, 1.22, -1.5, 12); C(g, .055, .055, 2.44, postM, 0, 1.22, 1.5, 12); C(g, .055, .055, 3.06, postM, 0, 2.44, 0, 12).rotation.x = Math.PI / 2;
    C(g, .04, .04, 1.2, postM, -.55, 2.0, -1.5, 8).rotation.z = .65; C(g, .04, .04, 1.2, postM, -.55, 2.0, 1.5, 8).rotation.z = .65;
    const netT = ctex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(250,250,245,.85)'; x.lineWidth = 1.5; for (let i = 0; i <= 8; i++) { x.beginPath(); x.moveTo(i * 16, 0); x.lineTo(i * 16, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 16); x.lineTo(w, i * 16); x.stroke(); } }, 4, 3);
    const netM = new T.MeshBasicMaterial({ map: netT, transparent: true, alphaTest: .2, side: T.DoubleSide, opacity: .8 });
    P(g, 3.0, 2.4, netM, -.62, 1.22, 0, 0, Math.PI / 2);
    P(g, 1.3, 2.4, netM, -.15, 1.22, -1.5, 0, 0);
    P(g, 1.3, 2.4, netM, -.15, 1.22, 1.5, 0, 0);
    const topNet = P(g, 1.3, 3.0, netM, -.55, 2.42, 0, -Math.PI / 2 + .3, 0);
  });

  // 教学楼立面贴图（高清）
  function makeFacadeTex(small) {
    return ctex(2048, 768, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f2e9d8'); g.addColorStop(.7, '#e6d8c0'); g.addColorStop(1, '#d6c5a8'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 5000; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(255,250,236,.08)' : 'rgba(110,90,60,.05)'; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 3), rnd(1, 3)); }
      // 底部石材墙裙
      x.fillStyle = '#b8ab97'; x.fillRect(0, h - 118, w, 118);
      for (let r = 0; r < 3; r++) for (let c = 0; c < 26; c++) { x.fillStyle = `rgba(${rnd(130, 170) | 0},${rnd(120, 155) | 0},${rnd(105, 140) | 0},.55)`; x.fillRect(c * 82 + (r % 2) * 41 + 2, h - 118 + r * 39 + 2, 78, 35); x.fillStyle = 'rgba(70,60,45,.3)'; x.fillRect(c * 82 + (r % 2) * 41, h - 118 + r * 39 + 36, 82, 2); }
      // 顶部深色檐线
      x.fillStyle = '#837c74'; x.fillRect(0, 0, w, 34); x.fillStyle = 'rgba(255,255,255,.25)'; x.fillRect(0, 34, w, 6);
      // 层间腰线
      [262, 498].forEach((yy) => { x.fillStyle = '#c9b99f'; x.fillRect(0, yy, w, 12); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(0, yy, w, 3); });
      // 3 层 × 11 列窗户
      for (let row = 0; row < 3; row++) for (let c = 0; c < 11; c++) {
        const wx = 92 + c * 170, wy = 72 + row * 142, ww = 106, wh = 112;
        const g2 = x.createLinearGradient(wx, wy, wx + ww, wy + wh); g2.addColorStop(0, '#6d92b1'); g2.addColorStop(.5, '#9fc3da'); g2.addColorStop(1, '#60829e'); x.fillStyle = g2; x.fillRect(wx, wy, ww, wh);
        x.fillStyle = 'rgba(255,255,255,.34)'; x.beginPath(); x.moveTo(wx + 4, wy + 6); x.lineTo(wx + ww * .62, wy + 6); x.lineTo(wx + ww * .28, wy + wh - 6); x.lineTo(wx + 4, wy + wh - 6); x.closePath(); x.fill();
        x.fillStyle = 'rgba(250,242,225,.28)'; x.fillRect(wx + 2, wy + 2, ww * .24, wh - 4);
        x.strokeStyle = '#f6efe2'; x.lineWidth = 7; x.strokeRect(wx, wy, ww, wh); x.lineWidth = 4; x.beginPath(); x.moveTo(wx + ww / 2, wy); x.lineTo(wx + ww / 2, wy + wh); x.moveTo(wx, wy + wh / 2); x.lineTo(wx + ww, wy + wh / 2); x.stroke();
        // 窗台
        x.fillStyle = '#d8cbb4'; x.fillRect(wx - 8, wy + wh + 2, ww + 16, 9); x.fillStyle = 'rgba(90,75,55,.25)'; x.fillRect(wx - 8, wy + wh + 11, ww + 16, 4);
        // 空调外机随机
        if ((row * 11 + c) % 5 === 2) { x.fillStyle = '#d6d5cd'; x.fillRect(wx + ww + 6, wy + wh - 32, 34, 26); x.fillStyle = 'rgba(90,90,85,.5)'; x.beginPath(); x.arc(wx + ww + 23, wy + wh - 19, 8, 0, 7); x.fill(); }
      }
      // 中央门厅 + 钟塔
      x.fillStyle = '#b08c62'; x.fillRect(w / 2 - 112, h - 250, 224, 250);
      for (let i = 0; i < 4; i++) x.fillStyle = i % 2 ? '#9a7751' : '#b28e64', x.fillRect(w / 2 - 100 + i * 50, h - 240, 44, 240);
      x.fillStyle = '#6b4f35'; x.fillRect(w / 2 - 62, h - 186, 124, 186); x.fillStyle = 'rgba(255,255,255,.24)'; x.fillRect(w / 2 - 54, h - 178, 50, 170); x.fillStyle = '#d9c08d'; x.fillRect(w / 2 + 20, h - 98, 10, 26);
      // 檐下校名牌
      x.fillStyle = '#7f5d3c'; x.fillRect(w / 2 - 220, h - 292, 440, 62); x.fillStyle = '#f7e9c8'; x.font = 'bold 46px "KaiTi","Songti SC",serif'; x.textAlign = 'center'; x.fillText('巳 泷 学 园', w / 2, h - 247);
      // 屋檐装饰线
      x.fillStyle = 'rgba(255,255,255,.32)'; x.fillRect(0, 40, w, 4);
      // 远端两侧阴影
      const lg = x.createLinearGradient(0, 0, w, 0); lg.addColorStop(0, 'rgba(55,45,35,.20)'); lg.addColorStop(.12, 'rgba(0,0,0,0)'); lg.addColorStop(.88, 'rgba(0,0,0,0)'); lg.addColorStop(1, 'rgba(55,45,35,.20)'); x.fillStyle = lg; x.fillRect(0, 0, w, h);
    }, 1, 1, { clamp: true });
  }
  const facadeT = makeFacadeTex();

  // 教学楼（远景主建筑，位于北侧围栏之外）
  (function schoolBuilding() {
    const bld = new T.Group(); bld.name = 'v1_school_building'; bld.position.set(0, 0, -20.2); yardG.add(bld);
    const W = 27, H = 8.2;
    B(bld, W, H, 2.4, M(0xffffff, .94, 0, { map: facadeT }), 0, H / 2, 0);
    // 屋顶（出檐 + 坡面）
    B(bld, W + 1.6, .42, 3.4, matRoof, 0, H + .21, 0, false);
    const rf = new T.Mesh(new T.BoxGeometry(W + .6, .28, 2.5), matRoof); rf.position.set(0, H + .56, 0); rf.rotation.x = 0; bld.add(rf);
    // 中央钟楼
    B(bld, 3.2, 2.4, 1.6, M(0xf1e6d2, .9, 0, { map: KTX.plasterCream }), 0, H + 1.2, .2);
    const roofT = (K ? K.tex.stoneBrick : woodFloorT).clone(); roofT.needsUpdate = true; roofT.repeat.set(2, 1);
    const cap = new T.Mesh(new T.ConeGeometry(2.4, 1.4, 4), matRoof); cap.rotation.y = Math.PI / 4; cap.position.set(0, H + 3.05, .2); bld.add(cap);
    const clk = new T.Mesh(new T.CircleGeometry(.62, 36), new T.MeshStandardMaterial({ map: clockT, transparent: true, roughness: .6 })); clk.position.set(0, H + 1.25, 1.02); bld.add(clk);
    // 正门门廊
    B(bld, 4.6, .26, 2.0, matTrim, 0, 2.72, 1.9); B(bld, .26, 2.7, .26, matTrim, -2.0, 1.35, 2.7); B(bld, .26, 2.7, .26, matTrim, 2.0, 1.35, 2.7);
    // 台阶
    for (let i = 0; i < 3; i++) B(bld, 5.4 - i * .5, .16, .6, matTrim, 0, .08 + i * .16, 3.3 + i * .5, false);
    blob(yardG, 32, 0, -18.5, .35, 6);
  })();

  // 围栏（低矮通透，空气墙内侧）：石基 + 白栏杆 + 立柱
  (function fenceAll() {
    const postPos = [];
    const baseM = M(0xffffff, .9, 0, { map: KTX.stoneBrick || KTX.stone });
    const railM = M(0xf2ede1, .55, .12);
    function run(x0, z0, x1, z1) {
      const dx = x1 - x0, dz = z1 - z0, len = Math.hypot(dx, dz), ang = Math.atan2(dx, dz) - Math.PI / 2;
      const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
      const base = B(yardG, len, .5, .22, baseM, cx, .25, cz, false); base.rotation.y = ang;
      const r1 = B(yardG, len, .06, .07, railM, cx, 1.0, cz, false); r1.rotation.y = ang;
      const r2 = B(yardG, len, .045, .05, railM, cx, 1.28, cz, false); r2.rotation.y = ang;
      const n = Math.max(2, Math.round(len / 2.6));
      for (let i = 0; i <= n; i++) { const t = i / n, px = x0 + dx * t, pz = z0 + dz * t; B(yardG, .2, 1.5, .2, railM, px, .75, pz); B(yardG, .28, .1, .28, railM, px, 1.52, pz, false); }
      for (let i = 0; i < n * 4; i++) { const t = (i + .5) / (n * 4), px = x0 + dx * t, pz = z0 + dz * t; B(yardG, .035, .8, .035, railM, px, .9, pz, false); }
    }
    run(YY.x0, YY.z0, YY.x1, YY.z0);           // 北侧（教学楼前）
    run(YY.x0, YY.z1, YY.x1, YY.z1);           // 南侧（入口）
    run(YY.x0, YY.z0, YY.x0, YY.z1);           // 西侧
    run(YY.x1, YY.z0, YY.x1, YY.z1);           // 东侧
  })();

  // 校园树木（带贴图，沿围栏 & 角落，不挡主视野）+ 灌木 + 花坛
  const yardEdit = [];
  const treeDefs = [[-17.6, -12.4, 1.25, 'sakura'], [17.8, -12.2, 1.2, 'sakura'], [-18.4, 11.0, 1.1, 'sakura'], [18.4, 10.6, 1.15, 'sakura'], [-18.6, -2.2, 1.05, 'pine'], [18.8, 3.6, 1.05, 'pine'], [-10.8, -13.8, .95, 'sakura'], [10.8, -13.8, .95, 'sakura']];
  treeDefs.forEach((t, i) => {
    const s = t[2]; const tr = t[3] === 'pine' ? makePine(4.4 * s, s) : makeSakura(4.3 * s, s);
    tr.position.set(t[0], 0, t[1]); tr.rotation.y = rnd(0, 6); yardG.add(tr); tr.userData.v1Edit = true;
    yardEdit.push({ key: 'tree_' + i, label: (t[3] === 'pine' ? '松树 ' : '樱花树 ') + (i + 1), obj: tr, r: .65, sceneId: 'playground' });
    blob(yardG, 3.6 * s, t[0], t[1], .32);
  });
  // 围栏外的大樱花林（纯背景，不参与碰撞/编辑，增加纵深）
  [[-26, -9, 1.6], [-25, 5.5, 1.5], [-27, 12.5, 1.45], [-27.5, -1.5, 1.5], [25.5, 6, 1.55], [26, -8, 1.6], [27, 12.5, 1.45], [27.5, -1.5, 1.5], [14, -14.8, 1.2], [-13, -14.5, 1.25], [7.5, -15.2, 1.15], [-7.5, -15.1, 1.15]].forEach((t) => { const tr = makeSakura(4.4 * t[2], t[2], { noShadow: true }); tr.position.set(t[0], -.1, t[1]); tr.rotation.y = rnd(0, 6); yardG.add(tr); });
  // 围栏边灌木与花带
  for (let x = -18; x <= 18; x += 4.4) { if (Math.abs(x) < 2.2) continue; const bu = makeBush(rnd(.85, 1.05)); bu.position.set(x + rnd(-.3, .3), 0, YY.z0 + 1.05); bu.rotation.y = rnd(0, 6); yardG.add(bu); }
  for (let z = -12; z <= 9; z += 5.2) { [[-19.8], [19.8]].forEach((p) => { const bu = makeBush(rnd(.7, .95)); bu.position.set(p[0], 0, z + rnd(-.4, .4)); bu.rotation.y = rnd(0, 6); yardG.add(bu); }); }
  // 花坛（内场边缘）
  [[-15.6, 8.3], [8.6, -10.8], [15.6, 9.6], [-8.4, -11.2]].forEach((p) => {
    const bed = new T.Group(); bed.position.set(p[0], 0, p[1]); yardG.add(bed);
    B(bed, 2.2, .28, .9, M(0xb5a58e, .9, 0, { map: KTX.stoneBrick }), 0, .14, 0);
    const ft = ctex(256, 128, (x, w, h) => { x.fillStyle = '#6e8f55'; x.fillRect(0, 0, w, h); for (let i = 0; i < 170; i++) { x.fillStyle = ['#f4b7cc', '#fbe1e9', '#f2d370', '#e889a8', '#fff6f8'][i % 5]; x.beginPath(); x.arc(rnd(0, w), rnd(0, h), rnd(2.2, 4.6), 0, 7); x.fill(); } }, 1, 1, { clamp: true });
    B(bed, 2.05, .14, .78, M(0xffffff, .95, 0, { map: ft }), 0, .34, 0, false);
  });

  // 篮球架 ×2（分列球场两端 x=11.8 / 19.4）
  const hoopData = [[11.9, 0.5, Math.PI / 2], [19.5, 0.5, -Math.PI / 2]];
  const backboardT = ctex(256, 192, (x, w, h) => { x.fillStyle = '#f7f3ea'; x.fillRect(0, 0, w, h); x.strokeStyle = '#d0c6b2'; x.lineWidth = 8; x.strokeRect(6, 6, w - 12, h - 12); x.strokeStyle = '#c0533f'; x.lineWidth = 8; x.strokeRect(w / 2 - 44, 62, 88, 64); x.strokeStyle = '#8a8274'; x.lineWidth = 4; x.strokeRect(w / 2 - 22, 94, 44, 32); }, 1, 1, { clamp: true });
  hoopData.forEach((h, i) => {
    const g = new T.Group(); g.position.set(h[0], 0, h[1]); g.rotation.y = h[2]; yardG.add(g);
    C(g, .075, .095, 3.1, matMetal, 0, 1.55, 0, 12); B(g, 1.7, .055, .055, matMetal, 0, 3.05, .42); B(g, .05, .75, .05, matMetal, 0, 2.72, .85);
    const bb = B(g, 1.42, 1.0, .07, M(0xffffff, .5, .05, { map: backboardT }), 0, 3.25, .9, false); bb.material.map = backboardT;
    // 篮筐 + 网
    const rim = new T.Mesh(new T.TorusGeometry(.24, .024, 8, 22), M(0xd9643c, .45, .4)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 2.96, 1.16); rim.castShadow = true; g.add(rim);
    const netT = ctex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.9)'; x.lineWidth = 3; for (let k = -4; k <= 4; k++) { x.beginPath(); x.moveTo(64 + k * 16, 0); x.lineTo(64 + k * 8, h); x.stroke(); x.beginPath(); x.moveTo(64 - k * 16, 0); x.lineTo(64 - k * 8, h); x.stroke(); } for (let j = 1; j < 6; j++) { x.beginPath(); x.moveTo(0, j * h / 6); x.lineTo(w, j * h / 6); x.stroke(); } }, 1, 1, { clamp: true });
    const net = new T.Mesh(new T.CylinderGeometry(.23, .16, .38, 16, 1, true), new T.MeshBasicMaterial({ map: netT, transparent: true, alphaTest: .15, side: T.DoubleSide })); net.position.set(0, 2.77, 1.16); g.add(net);
    // 底座（水泥基座贴图）
    B(g, .9, .12, .9, M(0x9a9182, .9, 0, { map: KTX.concrete }), 0, .06, .2, false);
    blob(yardG, 1.5, h[0] + (i ? .6 : -.6), h[1], .25);
    g.userData.v1Edit = true; yardEdit.push({ key: 'hoop_' + i, label: '篮球架 ' + (i + 1), obj: g, r: .5, sceneId: 'playground' });
  });

  // 长椅 ×4（正面面向操场）
  [[-9.2, 8.9], [-3.6, 9.3], [3.6, 9.3], [9.2, 8.9]].forEach((p, i) => {
    const b = makeBench(1.85); b.position.set(p[0], 0, p[1]); b.rotation.y = Math.PI; yardG.add(b); b.userData.v1Edit = true;
    yardEdit.push({ key: 'bench_' + i, label: '长椅 ' + (i + 1), obj: b, r: .75, halfX: .95, halfZ: .35, sceneId: 'playground' });
    blob(yardG, 2.0, p[0], p[1] - .1, .28, 1.0);
  });
  // 旗杆 + 旗帜
  C(yardG, .05, .075, 7.2, matMetalLight, 16.2, 3.6, -11.4, 12); blob(yardG, 1.0, 16.2, -11.4, .25);
  const flagT = ctex(256, 172, (x, w, h) => { x.fillStyle = '#f7f4ea'; x.fillRect(0, 0, w, h); x.fillStyle = '#c8554b'; x.beginPath(); x.arc(w / 2, h / 2, 42, 0, 7); x.fill(); x.fillStyle = '#f7f4ea'; x.beginPath(); x.arc(w / 2, h / 2, 28, 0, 7); x.fill(); x.fillStyle = '#c8554b'; x.beginPath(); x.arc(w / 2, h / 2, 15, 0, 7); x.fill(); }, 1, 1, { clamp: true });
  P(yardG, 1.65, 1.1, new T.MeshStandardMaterial({ map: flagT, side: T.DoubleSide, roughness: .9 }), 16.2 - .85 + .02, 6.5, -11.4, 0, 0);
  // 入口大门柱 + 灯柱 + 垃圾桶
  [[-3.2, 13.5], [3.2, 13.5]].forEach((p) => { B(yardG, .55, 1.9, .55, M(0xd9cdb8, .9, 0, { map: KTX.stoneBrick || KTX.stone }), p[0], .95, p[1]); B(yardG, .7, .14, .7, matTrim, p[0], 1.95, p[1], false); C(yardG, .18, .2, .12, new T.MeshBasicMaterial({ color: 0xfff0cf }), p[0], 2.18, p[1], 12); });
  [[-14.5, 6.4], [14.5, -6.0]].forEach((p) => { C(yardG, .05, .07, 3.6, matMetal, p[0], 1.8, p[1], 10); B(yardG, .42, .26, .42, matMetal, p[0], 3.72, p[1], false); B(yardG, .34, .18, .34, new T.MeshBasicMaterial({ color: 0xfff7e6 }), p[0], 3.54, p[1], false); });
  // 看台/休息廊（西侧，增加校园氛围）
  (function bleacher() {
    const g = new T.Group(); g.position.set(-19.2, 0, -6.5); g.rotation.y = Math.PI / 2; yardG.add(g);
    for (let i = 0; i < 3; i++) { B(g, 5.4, .34, .62, M(0xd8cdb8, .9, 0, { map: KTX.concrete }), 0, .17 + i * .34, -i * .58); B(g, 5.4, .06, .66, matWood, 0, .37 + i * .34, -i * .58, false); }
    [[-2.4, 0.2], [2.4, 0.2]].forEach((p) => { C(g, .05, .06, 3.1, matMetal, p[0], 1.55, p[1] - 1.1, 10); });
    B(g, 5.6, .1, 2.0, matRoof, 0, 3.1, -1.0, false); B(g, 5.6, .12, .14, matWoodDark, 0, 3.02, .05, false);
  })();

  // 天空全景（位于空气墙外，营造大世界箱庭感）
  addPano(yardG, 41, 8.6, 0, 1.0);

  // 操场灯光
  const yHemi = new T.HemisphereLight(0xd7ecff, 0x64804d, .10); yardG.add(yHemi);
  const ySun = new T.DirectionalLight(0xfff0d2, 1.04);
  ySun.position.set(-17, 23, 14); ySun.target.position.set(0, 0, 0); yardG.add(ySun, ySun.target);
  ySun.castShadow = true; ySun.shadow.mapSize.set(2048, 2048);
  ySun.shadow.camera.left = -28; ySun.shadow.camera.right = 28; ySun.shadow.camera.top = 25; ySun.shadow.camera.bottom = -25; ySun.shadow.camera.near = 2; ySun.shadow.camera.far = 72; ySun.shadow.bias = -0.0007; ySun.shadow.normalBias = .045;
  const yFill = new T.DirectionalLight(0xd9e9ff, .0); yFill.position.set(16, 10, -14); yardG.add(yFill);

  // =====================================================================
  // 四、控制 & 场景接入（保持 v1.0 对外接口兼容）
  // =====================================================================
  const S = { active: false, mode: '', spawn: { x: 0, z: 3.4 }, editables: { classroom: classEdit, playground: yardEdit } };
  const bounds = { minX: -4.75, maxX: 4.75, minZ: -3.65, maxZ: 7.35 };
  function canWalk(x, z, y) {
    if (S.mode === 'classroom') {
      if (x < bounds.minX || x > bounds.maxX || z < bounds.minZ || z > bounds.maxZ) return false;
      const pod = classEdit[classEdit.length - 1].obj; if (Math.abs(x - pod.position.x) < 1.02 && Math.abs(z - pod.position.z) < .58) return false;
      for (let i = 0; i < classEdit.length - 1; i++) { const o = classEdit[i].obj; if (Math.abs(x - o.position.x) < .5 && Math.abs(z - o.position.z - .16) < .74) return false; }
      // 靠墙书架/立式盆栽
      if (x > 4.35 && z > 5.95 && z < 7.4) return false;
      return true;
    }
    return x > YY.x0 + .45 && x < YY.x1 - .45 && z > YY.z0 + .85 && z < YY.z1 - .55;
  }
  const yAt = () => 0;
  const views = {
    classroom:    { target: [0, 1.32, -1.55], theta: 0.02, phi: 1.42, radius: 5.2, fov: 62 },
    classroom2:   { target: [0.4, 1.25, 0.4], theta: 2.42, phi: 1.38, radius: 5.1, fov: 62 },
    classroomWin: { target: [-3.3, 1.48, 0.1], theta: 1.55, phi: 1.46, radius: 4.7, fov: 58 },
    playground:   { target: [0, 1.1, 2.0], theta: 0.04, phi: 1.32, radius: 18, fov: 58 },
    playground2:  { target: [0, 1.4, -4], theta: 3.02, phi: 1.32, radius: 18, fov: 56 },
    school:       { target: [0, 2.6, -12], theta: 0.02, phi: 1.34, radius: 17, fov: 54 }
  };
  function applyLook(mode) {
    try {
      renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = mode === 'classroom' ? .66 : .60;
      renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
      if (mode === 'classroom') { scene.background = new T.Color(0x9fc2e0); scene.fog = null; }
      else { scene.background = new T.Color(0xaed6f3); scene.fog = new T.Fog(0xdcecf7, 46, 118); }
    } catch (e) {}
  }
  function activate(mode) {
    S.mode = mode; S.active = true;
    classG.visible = mode === 'classroom'; yardG.visible = mode === 'playground';
    for (const k in S.editables) S.editables[k].forEach((e) => { e.obj.visible = true; });
    const sp = mode === 'classroom' ? { x: 0.0, z: 2.85 } : { x: 0, z: 10.2 };
    S.spawn = sp;
    applyLook(mode);
    if (window.__move21) { try { window.__move21.reset(); window.__move21.set(sp.x, sp.z, 0); window.__move21.setPad(true); } catch (e) {} }
  }
  function deactivate() { S.active = false; classG.visible = false; yardG.visible = false; }
  const prevSet = window.Avatar.prototype.setScene;
  window.Avatar.prototype.setScene = function (id) {
    if (id === 'classroom' || id === 'playground') {
      prevSet.call(this, id);
      this.sceneId = id;
      activate(id);
      this.clampBox = null; this._v5FreeCam = false; this._v5YOff = 0; this._glide = null;
      const sp = S.spawn;
      this.target.set(sp.x, 1.08, sp.z); this.pan.set(0, 0, 0);
      if (id === 'classroom') { this.theta = 0.0; this.phi = 1.42; this.radius = 4.75; this.camera.fov = 60; }
      else { this.theta = 0.04; this.phi = 1.34; this.radius = 8.2; this.camera.fov = 60; }
      this.camera.updateProjectionMatrix(); this.mode = 'orbit'; this.ground();
      try { if (window.__V5Room && window.__V5Room.active) window.__V5Room.deactivate(); } catch (e) {}
      try { this.log('场景 → ' + (id === 'classroom' ? '教室 3D' : '操场 3D')); } catch (e) {}
      return;
    }
    if (S.active) deactivate();
    prevSet.call(this, id);
  };
  window.__V1School = {
    get active() { return S.active; }, get mode() { return S.mode; }, canWalk, yAt, bounds: { x0: bounds.minX, x1: bounds.maxX, z0: bounds.minZ, z1: bounds.maxZ }, views,
    activate, deactivate, editables: S.editables, groups: { classroom: classG, playground: yardG },
    view(name, setter) {
      const cfg = views[name]; if (!cfg) return false;
      const a = window.__ling.AV; a._glide = null; a.target.set(cfg.target[0], cfg.target[1], cfg.target[2]); a.pan.set(0, 0, 0);
      a.theta = cfg.theta; a.phi = cfg.phi; a.radius = cfg.radius; a.camera.fov = cfg.fov; a.camera.updateProjectionMatrix(); a._v5FreeCam = true; a._v5YOff = 0; return true;
    }
  };

  // 场景面板注入「教室 / 操场」按钮
  function injectSceneBtns() {
    const els = document.querySelectorAll('[data-scene]'); if (!els.length) return;
    const host = els[els.length - 1].parentNode; if (!host || host.querySelector('[data-v1scene="classroom"]')) return;
    const box = document.createElement('div'); box.id = 'v1SchoolBtns'; box.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px';
    box.innerHTML = '<button type="button" class="btn" data-v1scene="classroom" style="padding:10px 6px;font-size:12px">教室</button><button type="button" class="btn" data-v1scene="playground" style="padding:10px 6px;font-size:12px">操场</button>';
    host.appendChild(box);
    box.querySelectorAll('[data-v1scene]').forEach((b) => { b.onclick = () => { try { API.setScene(b.dataset.v1scene); } catch (e) { console.warn(e); } }; });
  }
  setInterval(() => { try { injectSceneBtns(); } catch (e) {} }, 500);
  console.log('[v1.1] school scenes (classroom + playground) ready');
})();
