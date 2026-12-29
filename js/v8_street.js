/* js/v8_street.js — v8 日式街道 + 自建别墅外观 + 神社樱花 + 客厅↔街道联动
   - 自建 3D 别墅完整外观（两层、玄关、阳台、坡屋顶、花园），客厅真实窗户/房门可直接看到
   - 走出客厅房门 → 日式街道；从街道走到别墅门口 → 回客厅
   - 场景只渲染当前关卡（客厅/街道互斥），街道内再按视距裁剪，保证流畅 */
(function () {
  'use strict';
  const T = window.THREE;
  const API = window.__ling;
  if (!T || !API || !window.__V5Room) return;
  const av = API.AV, scene = av.scene;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const LOAD = new T.TextureLoader();
  const V7 = 'models/v7/tex/';
  const V1U = 'models/official/tex/';
  const AK = window.__V11Art;
  function tex1(name, rx, ry) { const t = LOAD.load(V1U + name, (x) => { x.encoding = T.sRGBEncoding; x.anisotropy = 8; x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(rx || 1, ry || 1); }); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t; }
  const sakuraLeafTex = tex1('v1_sakura_leaf.png');
  const pineLeafTex = tex1('v1_pine_leaf.png');
  const bushLeafTex = tex1('v1_bush_leaf.png');
  const barkTex = tex1('v1_bark.png', 1, 2.5);

  // ---------- 贴图工具 ----------
  function canvasTex(w, h, draw, rx, ry) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t;
  }
  function loadTex(file, rx, ry) { const t = LOAD.load(V7 + file, (x) => { x.encoding = T.sRGBEncoding; x.anisotropy = 8; x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(rx || 1, ry || 1); }); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t; }
  const noise = (x, w, h, n, fn) => { for (let i = 0; i < n; i++) { const d = fn(); x.fillStyle = d[0]; x.fillRect(d[1] * w, d[2] * h, d[3], d[4]); } };

  const plasterTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#efe3cf'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 16; i++) { x.fillStyle = 'rgba(120,100,78,.055)'; x.fillRect(0, i * 32, w, 1.5); x.fillStyle = 'rgba(255,255,255,.10)'; x.fillRect(0, i * 32 + 2, w, 1); }
    noise(x, w, h, 9000, () => [`rgba(${Math.random() < .5 ? 255 : 90},${Math.random() < .5 ? 240 : 75},${Math.random() < .5 ? 220 : 60},${rnd(.012, .04)})`, Math.random(), Math.random(), rnd(1, 3), rnd(1, 3)]);
  }, 3, 3);
  const woodTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#8a5c37'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 9; i++) { const g = x.createLinearGradient(0, i * 57, 0, i * 57 + 56); g.addColorStop(0, i % 2 ? '#7a5030' : '#946540'); g.addColorStop(.5, '#8a5c37'); g.addColorStop(1, '#6f4728'); x.fillStyle = g; x.fillRect(0, i * 57, w, 55); x.fillStyle = 'rgba(35,20,10,.4)'; x.fillRect(0, i * 57 + 55, w, 2); }
    for (let i = 0; i < 1600; i++) { x.strokeStyle = `rgba(${Math.random() < .5 ? 40 : 210},${Math.random() < .5 ? 26 : 170},14,${rnd(.02, .07)})`; x.lineWidth = 1; x.beginPath(); const y = Math.random() * h, sx = Math.random() * w; x.moveTo(sx, y); x.bezierCurveTo(sx + 20, y + rnd(-2, 2), sx + 50, y + rnd(-2, 2), sx + rnd(60, 150), y); x.stroke(); }
  }, 2, 2);
  const roofTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#2c313b'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 16; r++) { const y = r * 32; x.fillStyle = r % 2 ? '#343b48' : '#2a303b'; x.fillRect(0, y, w, 29); x.fillStyle = 'rgba(0,0,0,.5)'; x.fillRect(0, y + 29, w, 3); for (let c = 0; c < 16; c++) { const ox = (r % 2) * 16; x.fillStyle = 'rgba(0,0,0,.25)'; x.fillRect(ox + c * 32, y, 2, 29); x.fillStyle = 'rgba(160,180,210,.09)'; x.fillRect(ox + c * 32 + 3, y + 3, 24, 3); } }
  }, 6, 4);
  const asphaltTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#4b4f58'; x.fillRect(0, 0, w, h);
    noise(x, w, h, 22000, () => [`rgba(${Math.random() < .5 ? 230 : 20},${Math.random() < .5 ? 230 : 22},${Math.random() < .5 ? 240 : 28},${rnd(.03, .13)})`, Math.random(), Math.random(), rnd(1, 2.6), rnd(1, 2.6)]);
    x.strokeStyle = 'rgba(25,26,30,.35)'; x.lineWidth = 2; for (let i = 0; i < 5; i++) { x.beginPath(); let px = rnd(0, w), py = rnd(0, h); x.moveTo(px, py); for (let k = 0; k < 6; k++) { px += rnd(-50, 70); py += rnd(-30, 45); x.lineTo(px, py); } x.stroke(); }
  }, 8, 2);
  const pavingTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#c9c2b4'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { const g = (r + c) % 2 ? '#cfc8ba' : '#c1b9aa'; x.fillStyle = g; x.fillRect(c * 128 + 3, r * 128 + 3, 122, 122); x.fillStyle = 'rgba(255,255,255,.16)'; x.fillRect(c * 128 + 6, r * 128 + 6, 116, 4); x.fillStyle = 'rgba(80,72,60,.16)'; x.fillRect(c * 128 + 3, r * 128 + 120, 122, 5); }
    noise(x, w, h, 5000, () => [`rgba(70,60,45,${rnd(.02, .07)})`, Math.random(), Math.random(), rnd(1, 3), rnd(1, 3)]);
  }, 12, 2);
  const stoneTex = canvasTex(512, 512, (x, w, h) => {
    x.fillStyle = '#9d9a91'; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 8; r++) for (let c = 0; c < 8; c++) { const ox = (r % 2) * 32; x.fillStyle = `hsl(40,${rnd(5, 12)}%,${rnd(54, 68)}%)`; x.fillRect(ox + c * 64 + 2, r * 64 + 2, 60, 60); x.fillStyle = 'rgba(60,55,45,.35)'; x.fillRect(ox + c * 64, r * 64 + 60, 64, 4); }
  }, 3, 6);
  const grassTex = AK ? AK.tex.grass : canvasTex(512, 512, (x, w, h) => { x.fillStyle = '#69984f'; x.fillRect(0, 0, w, h); }, 8, 4);
  const blossomTex = canvasTex(256, 256, (x, w, h) => {
    x.fillStyle = '#e98fb2'; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 700; i++) { const r = rnd(4, 15); x.fillStyle = Math.random() < .55 ? `rgba(255,${rnd(190, 235) | 0},${rnd(215, 245) | 0},${rnd(.25, .75)})` : `rgba(${rnd(190, 230) | 0},${rnd(95, 135) | 0},${rnd(140, 180) | 0},${rnd(.15, .45)})`; x.beginPath(); x.arc(Math.random() * w, Math.random() * h, r, 0, 7); x.fill(); }
  }, 2, 2);
  const glowTex = canvasTex(128, 128, (x, w, h) => { const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,244,214,1)'); g.addColorStop(.35, 'rgba(255,214,140,.55)'); g.addColorStop(1, 'rgba(255,190,110,0)'); x.fillStyle = g; x.fillRect(0, 0, 128, 128); });
  const vendingTex = canvasTex(256, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4f6fa'); g.addColorStop(1, '#d9e0ea'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    x.fillStyle = '#1f5fa8'; x.fillRect(0, 0, w, 74); x.fillStyle = '#fff'; x.fillRect(18, 26, 150, 16); x.fillStyle = '#ffd54a'; x.fillRect(180, 22, 52, 24);
    x.fillStyle = '#16212c'; x.fillRect(18, 88, w - 36, 288);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 5; c++) { const col = ['#e3483e', '#2f9f5e', '#f0a62e', '#2d7ac9', '#e65a9a', '#7cc7d8'][(r * 5 + c) % 6]; x.fillStyle = col; x.fillRect(28 + c * 42, 100 + r * 68, 24, 44); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(31 + c * 42, 104 + r * 68, 5, 34); x.fillStyle = 'rgba(255,255,255,.75)'; x.fillRect(30 + c * 42, 150 + r * 68, 20, 5); }
    x.fillStyle = '#2b3038'; x.fillRect(18, 392, w - 36, 34); x.fillStyle = '#9fd2ff'; x.fillRect(30, 400, 70, 18); x.fillStyle = '#c6ccd6'; x.fillRect(18, 450, w - 36, 40);
  });

  // ---------- 材质 ----------
  const M = (color, rough, metal, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: rough == null ? .8 : rough, metalness: metal || 0 }, extra || {}));
  const wallExtM = M(0xffffff, .92, 0, { map: plasterTex });
  const woodM = M(0xffffff, .68, .02, { map: woodTex });
  const darkWoodM = M(0x8e7f6f, .72, .02, { map: woodTex });
  const roofM = M(0xffffff, .78, .06, { map: roofTex });
  const blackM = M(0x1c1d20, .5, .35);
  const redM = M(0xc93c2b, .52, .04);
  const redDark = M(0x8f2a20, .55, .04);
  const stoneM = M(0xffffff, .9, 0, { map: stoneTex });
  const whiteM = M(0xf3eee5, .85);
  const glassMat = M(0x9ec4dd, .08, .25, { transparent: true, opacity: .28, roughness: .05, metalness: .1, side: T.DoubleSide });
  const glassLit = new T.MeshStandardMaterial({ color: 0x6f9ec4, roughness: .12, metalness: .2, emissive: 0xffc47a, emissiveIntensity: .0 });
  const warmGlowM = new T.MeshBasicMaterial({ color: 0xffe2ad });
  const blossomM = M(0xf3a9c8, .92, 0, { map: blossomTex });
  const blossomDarkM = M(0xdf8fb4, .94, 0, { map: blossomTex });
  const trunkM = M(0xffffff, .92, 0, { map: barkTex });
  const leafM = M(0x4d7f45, .9, 0);
  const leafDarkM = M(0x3c6a3b, .92, 0);
  const sakuraCardMat = new T.MeshStandardMaterial({ map: sakuraLeafTex, transparent: true, alphaTest: .36, side: T.DoubleSide, roughness: .84, metalness: 0, depthWrite: true });
  const sakuraCardMatDark = new T.MeshStandardMaterial({ map: sakuraLeafTex, color: 0xf0cfd9, transparent: true, alphaTest: .36, side: T.DoubleSide, roughness: .86, metalness: 0, depthWrite: true });
  const pineCardMat = new T.MeshStandardMaterial({ map: pineLeafTex, transparent: true, alphaTest: .34, side: T.DoubleSide, roughness: .86, metalness: 0, depthWrite: true });
  const bushCardMat = new T.MeshStandardMaterial({ map: bushLeafTex, transparent: true, alphaTest: .34, side: T.DoubleSide, roughness: .86, metalness: 0, depthWrite: true });
  const canopyCoreM = M(0xf0b6d1, .96, 0, { transparent: true, opacity: .92 });
  const canopyCoreM2 = M(0xe3a1bf, .97, 0, { transparent: true, opacity: .92 });

  function box(w, h, d, m, x, y, z, rx, ry, rz, p, cast) {
    const g = new T.Mesh(new T.BoxGeometry(w, h, d), m); g.position.set(x || 0, y || 0, z || 0); g.rotation.set(rx || 0, ry || 0, rz || 0); g.castShadow = cast !== false; g.receiveShadow = true; (p || scene).add(g); return g;
  }
  function cyl(rt, rb, h, m, x, y, z, rx, ry, rz, seg, p, cast) {
    const g = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), m); g.position.set(x || 0, y || 0, z || 0); g.rotation.set(rx || 0, ry || 0, rz || 0); g.castShadow = cast !== false; g.receiveShadow = true; (p || scene).add(g); return g;
  }
  function plane(w, h, m, x, y, z, rx, ry, rz, p) {
    const g = new T.Mesh(new T.PlaneGeometry(w, h), m); g.position.set(x || 0, y || 0, z || 0); g.rotation.set(rx || 0, ry || 0, rz || 0); g.receiveShadow = true; (p || scene).add(g); return g;
  }
  function glowSprite(parent, x, y, z, size, color) {
    const s = new T.Sprite(new T.SpriteMaterial({ map: glowTex, color: color || 0xffe2b0, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending }));
    s.position.set(x, y, z); s.scale.set(size, size, 1); parent.add(s); return s;
  }
  function emissiveMat(color, intensity) { return new T.MeshStandardMaterial({ color: 0xfff4d8, emissive: color || 0xffc37a, emissiveIntensity: intensity == null ? 1.0 : intensity, roughness: .6 }); }

  // =====================================================================
  // 一、别墅外观（自建客厅外壳，客厅/街道都可见）
  // =====================================================================
  const houseExt = new T.Group(); houseExt.name = 'v8_house_exterior'; scene.add(houseExt);
  const houseLights = [];
  (function buildHouse() {
    const EX = { x0: -4.55, x1: 4.55, zB: -3.86, zF: 3.78, h: 6.05 };
    const H = EX.h;
    // --- 正面（z=zF，朝 +z） ---
    const fz = 3.78, fd = .32;
    const doorX = -2.6, dW = 1.10, dH = 2.24;
    box(-3.15 - EX.x0, H, fd, wallExtM, (EX.x0 - 3.15) / 2, H / 2, fz, 0, 0, 0, houseExt);
    box(EX.x1 - (-2.05), H, fd, wallExtM, (EX.x1 - 2.05) / 2, H / 2, fz, 0, 0, 0, houseExt);
    box(dW, H - dH, fd, wallExtM, doorX, dH + (H - dH) / 2, fz, 0, 0, 0, houseExt);
    // 木门套 + 门楣
    box(.14, dH + .12, .46, woodM, doorX - dW / 2 - .05, dH / 2 + .06, fz + .02, 0, 0, 0, houseExt);
    box(.14, dH + .12, .46, woodM, doorX + dW / 2 + .05, dH / 2 + .06, fz + .02, 0, 0, 0, houseExt);
    box(dW + .32, .16, .5, woodM, doorX, dH + .1, fz + .03, 0, 0, 0, houseExt);
    // 门柱壁灯
    const porchLamp = new T.Mesh(new T.SphereGeometry(.09, 16, 12), warmGlowM); porchLamp.position.set(doorX + dW / 2 + .32, 2.02, fz + .24); houseExt.add(porchLamp); glowSprite(houseExt, porchLamp.position.x, porchLamp.position.y, fz + .3, .8);
    const pl = new T.PointLight(0xffc98a, 1.1, 5.5, 2); pl.position.set(doorX + .1, 2.1, fz + .55); houseExt.add(pl); houseLights.push(pl);
    // 一层大窗（玄关右侧，朝街）
    function winFront(x, y, w, h, lit) {
      const fm = blackM;
      box(w + .12, .08, .1, fm, x, y + h / 2, fz + .16, 0, 0, 0, houseExt);
      box(w + .12, .08, .1, fm, x, y - h / 2, fz + .16, 0, 0, 0, houseExt);
      box(.08, h, .1, fm, x - w / 2, y, fz + .16, 0, 0, 0, houseExt);
      box(.08, h, .1, fm, x + w / 2, y, fz + .16, 0, 0, 0, houseExt);
      box(.045, h, .09, fm, x, y, fz + .16, 0, 0, 0, houseExt);
      const gl = box(w, h, .04, lit ? glassLit : glassMat, x, y, fz + .14, 0, 0, 0, houseExt, false);
      // 木窗套
      box(w + .26, .09, .12, woodM, x, y + h / 2 + .07, fz + .2, 0, 0, 0, houseExt);
      box(w + .26, .07, .22, woodM, x, y + h / 2 + .16, fz + .22, 0, 0, 0, houseExt);
    }
    winFront(2.9, 1.85, 1.35, 1.45, true);
    winFront(-.75, 2.0, .95, 1.1, true);
    // 二层正面窗 + 阳台
    winFront(-2.35, 4.7, 1.45, 1.35, true);
    winFront(.2, 4.7, 1.75, 1.45, true);
    winFront(2.75, 4.7, 1.45, 1.35, true);
    // 木格栅装饰条（日式现代立面）
    for (let i = 0; i < 7; i++) box(.09, H - .35, .12, woodM, EX.x0 + 1.35 + i * .22, H / 2, fz + .19, 0, 0, 0, houseExt);
    // 层间腰线 + 檐口
    box(EX.x1 - EX.x0 + .2, .18, .46, darkWoodM, 0, 3.28, fz + .06, 0, 0, 0, houseExt);
    box(EX.x1 - EX.x0 + .26, .12, .52, woodM, 0, 3.04, fz + .08, 0, 0, 0, houseExt);
    // 阳台（二层悬挑）
    const bal = new T.Group(); bal.position.set(.35, 3.36, 0); houseExt.add(bal);
    box(3.9, .16, 1.0, woodM, 0, 0, fz + .46, 0, 0, 0, bal);
    box(3.9, .1, .12, blackM, 0, .96, fz + .92, 0, 0, 0, bal);
    for (let i = 0; i < 9; i++) box(.055, .95, .055, blackM, -1.86 + i * .465, .48, fz + .92, 0, 0, 0, bal);
    for (let i = 0; i < 5; i++) { box(.05, .05, .9, blackM, -1.86 + i * .93, .45, fz + .48, 0, 0, 0, bal); }
    // 玄关小雨棚 + 立柱
    box(3.15, .14, 1.5, woodM, doorX, 2.62, fz + .7, 0, 0, 0, houseExt);
    box(3.35, .11, 1.68, roofM, doorX, 2.75, fz + .74, 0.12, 0, 0, houseExt);
    box(.14, 2.56, .14, darkWoodM, doorX - 1.42, 1.28, fz + 1.02, 0, 0, 0, houseExt);
    box(.14, 2.56, .14, darkWoodM, doorX + 1.42, 1.28, fz + 1.02, 0, 0, 0, houseExt);
    // 台阶 + 门口地垫
    box(2.0, .12, .8, stoneM, doorX, .06, fz + .55, 0, 0, 0, houseExt);
    box(2.3, .12, .55, stoneM, doorX, -.02, fz + 1.12, 0, 0, 0, houseExt);
    box(1.15, .035, .62, M(0x9c4a3a, .95), doorX, .125 + .012, fz + .48, 0, 0, 0, houseExt);

    // --- 左面（x=x0，朝 -x，带真实窗口洞口与室内窗对齐） ---
    const lx = -4.4, lw = .32, winZ0 = -0.55 - 2.35 / 2, winZ1 = -0.55 + 2.35 / 2, wy0 = .82, wy1 = 2.55;
    box(lw, H, winZ0 - EX.zB, wallExtM, lx, H / 2, (EX.zB + winZ0) / 2, 0, 0, 0, houseExt);
    box(lw, H, EX.zF - winZ1, wallExtM, lx, H / 2, (winZ1 + EX.zF) / 2, 0, 0, 0, houseExt);
    box(lw, wy0, winZ1 - winZ0, wallExtM, lx, wy0 / 2, (winZ0 + winZ1) / 2, 0, 0, 0, houseExt);
    box(lw, H - wy1, winZ1 - winZ0, wallExtM, lx, wy1 + (H - wy1) / 2, (winZ0 + winZ1) / 2, 0, 0, 0, houseExt);
    // 外窗框 + 外墙台
    box(.1, .1, winZ1 - winZ0 + .2, woodM, lx - .16, wy0 - .05, (winZ0 + winZ1) / 2, 0, 0, 0, houseExt);
    box(.1, .1, winZ1 - winZ0 + .2, blackM, lx - .16, wy1 + .05, (winZ0 + winZ1) / 2, 0, 0, 0, houseExt);
    box(.1, wy1 - wy0 + .2, .1, blackM, lx - .16, (wy0 + wy1) / 2, winZ0 - .05, 0, 0, 0, houseExt);
    box(.1, wy1 - wy0 + .2, .1, blackM, lx - .16, (wy0 + wy1) / 2, winZ1 + .05, 0, 0, 0, houseExt);
    box(.08, wy1 - wy0, .06, blackM, lx - .14, (wy0 + wy1) / 2, -0.55, 0, 0, 0, houseExt);
    // 二层左侧窗
    box(lw, 1.3, 1.5, glassLit, lx - .01, 4.65, -1.3, 0, 0, 0, houseExt, false);
    // --- 右面 / 背面 ---
    box(.32, H, EX.zF - EX.zB, wallExtM, 4.4, H / 2, (EX.zB + EX.zF) / 2, 0, 0, 0, houseExt);
    box(EX.x1 - EX.x0, H, .32, wallExtM, 0, H / 2, EX.zB, 0, 0, 0, houseExt);
    box(.08, 1.4, 1.5, glassLit, 4.57, 4.6, -1.2, 0, 0, 0, houseExt, false);
    box(.08, 1.2, 1.2, glassLit, 4.57, 1.8, 1.5, 0, 0, 0, houseExt, false);
    // 基础 / 勒脚
    // 只做外墙勒脚（中空）：绝不能用整块实体垫高 36cm，否则会把客厅地面/地毯/人物鞋子全部盖住
    const _fnd = M(0x8f897f, .9, 0, { map: stoneTex });
    const _fd = .34, _fh = .36, _fy = _fh / 2;
    const _dl = EX.x0 - .18, _dr = doorX - dW / 2, _dr2 = doorX + dW / 2, _rr = EX.x1 + .18;
    box(_dr - _dl, _fh, _fd, _fnd, (_dl + _dr) / 2, _fy, EX.zF + _fd / 2, 0, 0, 0, houseExt);
    box(_rr - _dr2, _fh, _fd, _fnd, (_dr2 + _rr) / 2, _fy, EX.zF + _fd / 2, 0, 0, 0, houseExt);
    box(EX.x1 - EX.x0 + .36, _fh, _fd, _fnd, 0, _fy, EX.zB - _fd / 2, 0, 0, 0, houseExt);
    box(_fd, _fh, EX.zF - EX.zB, _fnd, EX.x0 - _fd / 2, _fy, (EX.zB + EX.zF) / 2, 0, 0, 0, houseExt);
    box(_fd, _fh, EX.zF - EX.zB, _fnd, EX.x1 + _fd / 2, _fy, (EX.zB + EX.zF) / 2, 0, 0, 0, houseExt);

    // --- 坡屋顶（脊沿 X 向） ---
    const eave = 4.62, ridgeY = 7.34, eaveY = 6.06, zRidge = -0.02;
    const slopeLen = Math.hypot(eave - Math.abs(zRidge - eave) + 0, 0);
    const dz = eave - zRidge, dy = ridgeY - eaveY, sl = Math.hypot(dz, dy), ang = Math.atan2(dy, dz);
    const roofW = EX.x1 - EX.x0 + 1.1;
    box(roofW, .2, sl + .1, roofM, 0, (ridgeY + eaveY) / 2, (zRidge + eave) / 2, ang, 0, 0, houseExt);
    box(roofW, .2, sl + .1, roofM, 0, (ridgeY + eaveY) / 2, (zRidge - eave) / 2, -ang, 0, 0, houseExt);
    // 屋脊瓦
    box(roofW + .08, .2, .34, blackM, 0, ridgeY + .06, zRidge, 0, 0, 0, houseExt);
    // 山墙三角
    for (const sx of [-(roofW / 2 - .12), roofW / 2 - .12]) {
      const sh = new T.Shape(); sh.moveTo(-(eave + zRidge) * .5, eaveY); sh.lineTo((eave + zRidge) * .5, eaveY); sh.lineTo(-zRidge, ridgeY - .06); sh.closePath();
      const gm = new T.Mesh(new T.ExtrudeGeometry(sh, { depth: .14, bevelEnabled: false }), wallExtM); gm.rotation.y = Math.PI / 2; gm.position.set(sx, 0, zRidge); gm.castShadow = true; houseExt.add(gm);
    }
    // 檐沟 + 落水管
    box(roofW, .09, .14, blackM, 0, eaveY - .05, eave + .04, 0, 0, 0, houseExt);
    cyl(.055, .055, H - .2, blackM, EX.x1 - .1, (H - .2) / 2, EX.zF + .2, 0, 0, 0, 10, houseExt);
    // 烟囱
    box(.55, 1.5, .55, M(0x9a9389, .9, 0, { map: stoneTex }), -3.2, 6.9, -1.5, 0, 0, 0, houseExt);
    box(.7, .12, .7, blackM, -3.2, 7.68, -1.5, 0, 0, 0, houseExt);
  })();

  // =====================================================================
  // 二、街道场景（仅 street 场景激活时渲染）
  // =====================================================================
  const root = new T.Group(); root.name = 'v8_street_root'; root.visible = false; scene.add(root);
  const colliders = { circles: [], rects: [] };
  const addCircle = (x, z, r) => colliders.circles.push({ x, z, r });
  const addRect = (x0, x1, z0, z1) => colliders.rects.push({ x0, x1, z0, z1 });
  let petals = null, petalData = null, streetLights = [], windowLights = [];

  // ---------- 别墅外立面细节（v1.1：花箱 / 空调外机 / 门牌 / 壁灯 / 落水管） ----------
  (function houseDetails() {
    const fz = 3.78;
    // 二层窗下花箱 + 花团贴图
    const flT = canvasTex(256, 96, (x, w, h) => { x.fillStyle = '#6d8f58'; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { x.fillStyle = ['#f3b3c8', '#fbe1e9', '#f1cf6a', '#e889a8', '#fff7f8', '#9ec27a'][i % 6]; x.beginPath(); x.arc(rnd(0, w), rnd(0, h), rnd(2.5, 5.5), 0, 7); x.fill(); } }, 1, 1);
    const flM = new T.MeshStandardMaterial({ map: flT, roughness: .92 });
    [[-2.35, 1.45], [.2, 1.75], [2.75, 1.45]].forEach((p) => {
      box(p[1] - .08, .2, .26, woodM, p[0], 3.94, fz + .27, 0, 0, 0, houseExt);
      box(p[1] - .18, .18, .22, flM, p[0], 4.1, fz + .28, 0, 0, 0, houseExt, false);
    });
    // 右墙空调外机 + 管线
    box(.72, .5, .3, M(0xe4e1d8, .6, .12), 4.73, 2.55, 1.3, 0, 0, 0, houseExt);
    box(.5, .34, .04, M(0x565d63, .6, .2), 4.9, 2.55, 1.3, 0, 0, 0, houseExt, false);
    cyl(.02, .02, 1.6, M(0xe4e1d8, .6), 4.73, 3.5, 1.3, 0, 0, 0, 6, houseExt);
    // 门旁木门牌「巳泷」
    const plateT = canvasTex(128, 256, (x, w, h) => { x.fillStyle = '#5b3e28'; x.fillRect(0, 0, w, h); x.strokeStyle = '#c9a46a'; x.lineWidth = 8; x.strokeRect(8, 8, w - 16, h - 16); x.fillStyle = '#f6e3bd'; x.font = 'bold 86px "KaiTi",serif'; x.textAlign = 'center'; x.fillText('巳', w / 2, 108); x.fillText('泷', w / 2, 208); }, 1, 1);
    box(.24, .46, .05, new T.MeshStandardMaterial({ map: plateT, roughness: .7 }), -3.42, 1.62, fz + .22, 0, 0, 0, houseExt);
    // 门两侧和风壁灯（暖光）
    [-2.6 - 1.10 / 2 - .34, -2.6 + 1.10 / 2 + .34].forEach((lx) => {
      box(.12, .2, .1, blackM, lx, 2.05, fz + .24, 0, 0, 0, houseExt);
      const gl = box(.08, .12, .06, new T.MeshStandardMaterial({ color: 0xfff2d2, emissive: 0xffc478, emissiveIntensity: .8, roughness: .4 }), lx, 2.03, fz + .3, 0, 0, 0, houseExt, false); gl.userData.__v8Emissive = true;
      glowSprite(houseExt, lx, 2.03, fz + .36, .62, 0xffc27a);
    });
    // 门廊台阶旁盆栽（叶贴图卡片）
    [-2.6 - 1.75, -2.6 + 1.75].forEach((px) => {
      cyl(.2, .16, .32, stoneM, px, .16, fz + .82, 0, 0, 0, 12, houseExt);
      for (let k = 0; k < 2; k++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), bushCardMat); m.position.set(px, .62, fz + .82); m.scale.set(.85, .72, 1); m.rotation.y = k * Math.PI / 2 + .4; m.castShadow = true; houseExt.add(m); }
    });
    // 人行道到院门的石板过渡
    for (let i = 0; i < 3; i++) box(1.5, .04, .42, M(0xffffff, .86, 0, { map: stoneTex }), -2.6, .025, 7.55 + i * .38, 0, 0, 0, root, false);
  })();


  function buildSakura(x, z, s, parent, opts) {
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s || 1); parent.add(g);
    const o = opts || {};
    const tr = 0.24 * s;
    cyl(tr * .62, tr, 2.9, trunkM, 0, 1.45, 0, 0, 0, 0, 12, g);
    cyl(tr * .30, tr * .58, 1.5, trunkM, .18, 2.95, .05, 0, 0, -.18, 10, g);
    const branches = [[.85, 3.55, .25, 0, 0, -0.85, 1.0], [-.8, 3.5, -.1, 0, 0, 0.9, .95], [.1, 3.8, .75, 0.85, 0, 0, .9], [.15, 3.75, -.75, -0.85, 0, 0, .95]];
    branches.forEach((b, i) => { cyl(.07, .14, 1.7, trunkM, b[0] * .55, b[1] - .2, b[2] * .55, b[3], 0, b[4] * .72, 8, g); });
    const cards = [[0, 4.8, 0, 2.75, 2.35], [1.15, 4.4, .35, 2.1, 1.85], [-1.1, 4.45, -.25, 2.2, 1.9], [.25, 4.25, 1.05, 2.0, 1.7], [-.2, 4.3, -1.05, 2.1, 1.75], [.5, 5.35, -.15, 1.9, 1.65], [-.45, 5.1, .4, 1.7, 1.5]];
    const cardGeo = new T.PlaneGeometry(1, 1);
    cards.forEach((b, i) => {
      for (let k = 0; k < 2; k++) {
        const m = new T.Mesh(cardGeo, (i + k) % 2 ? sakuraCardMat : sakuraCardMatDark);
        m.position.set(b[0] + (k ? .1 : 0), b[1], b[2] + (k ? -.08 : 0));
        m.scale.set(b[3] * (k ? 1.02 : 1), b[4], 1);
        m.rotation.y = i * 0.82 + k * 1.42 + rnd(-.25, .25);
        m.rotation.z = rnd(-.22, .22);
        m.castShadow = true; m.receiveShadow = false;
        g.add(m);
      }
    });
    [[0, 4.65, -.1, 1.35, .92, 1.2], [.55, 4.35, .3, .95, .72, .9]].forEach((b, i) => {
      const core = new T.Mesh(new T.IcosahedronGeometry(1, 1), i ? canopyCoreM2 : canopyCoreM);
      core.position.set(b[0], b[1], b[2]); core.scale.set(b[3], b[4], b[5]); core.castShadow = true; g.add(core);
    });
    if (AK) AK.blobShadow(g, 3.6, 0, .03, 0, .30);
    if (!o.noCollide) addCircle(x, z, .62 * (s || 1));
    if (!o.noSway) g.userData.__v8Tree = { base: 0, phase: rnd(0, 6.28), amp: .008 };
    return g;
  }
  function buildPine(x, z, s, parent) {
    const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s || 1); parent.add(g);
    cyl(.14, .2, 2.6, trunkM, 0, 1.3, 0, 0, 0, 0, 10, g);
    const cardGeo = new T.PlaneGeometry(1, 1);
    const tiers = [[1.7, 2.5, 1.55], [2.35, 2.15, 1.45], [3.0, 1.65, 1.25], [3.55, 1.15, 1.05]];
    tiers.forEach((t, i) => {
      for (let k = 0; k < 2; k++) {
        const m = new T.Mesh(cardGeo, pineCardMat);
        m.position.set(0, t[0], 0); m.scale.set(t[1], t[2], 1);
        m.rotation.y = i * .7 + k * Math.PI / 2 + .2; m.rotation.z = rnd(-.08, .08);
        m.castShadow = true; m.receiveShadow = false; g.add(m);
      }
    });
    if (AK) AK.blobShadow(g, 2.4, 0, .03, 0, .30);
    addCircle(x, z, .5 * (s || 1)); return g;
  }
  function buildLantern(x, z, parent, withLight) {
    const g = new T.Group(); g.position.set(x, 0, z); parent.add(g);
    cyl(.32, .4, .25, stoneM, 0, .125, 0, 0, 0, 0, 8, g);
    cyl(.14, .18, 1.05, stoneM, 0, .72, 0, 0, 0, 0, 8, g);
    box(.62, .12, .62, stoneM, 0, 1.3, 0, 0, 0, 0, g);
    const em = emissiveMat(0xffc078, .9); box(.38, .38, .38, em, 0, 1.56, 0, 0, 0, 0, g, false).userData.__v8Emissive = true;
    const roof = new T.Mesh(new T.ConeGeometry(.52, .34, 4), stoneM); roof.rotation.y = Math.PI / 4; roof.position.y = 1.92; roof.castShadow = true; g.add(roof);
    addCircle(x, z, .46);
    let l = null; if (withLight) { l = new T.PointLight(0xffb86a, 1.05, 7.5, 2); l.position.set(0, 1.55, 0); g.add(l); streetLights.push(l); }
    glowSprite(g, 0, 1.56, 0, 1.0, 0xffc27a);
    return g;
  }
  function buildStreetLamp(x, z, rotY) {
    const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = rotY || 0; root.add(g);
    cyl(.16, .22, .35, blackM, 0, .17, 0, 0, 0, 0, 10, g);
    cyl(.055, .07, 3.9, blackM, 0, 2.2, 0, 0, 0, 0, 10, g);
    // 和风灯头
    box(.5, .62, .5, blackM, 0, 4.35, 0, 0, 0, 0, g);
    const em = new T.MeshStandardMaterial({ color: 0xfff0cf, emissive: 0xffbf70, emissiveIntensity: .75, roughness: .5 }); const lamp = box(.4, .48, .4, em, 0, 4.35, 0, 0, 0, 0, g, false); lamp.userData.__v8Emissive = true;
    const cap = new T.Mesh(new T.ConeGeometry(.46, .26, 4), blackM); cap.rotation.y = Math.PI / 4; cap.position.y = 4.78; g.add(cap);
    glowSprite(g, 0, 4.35, 0, 2.0, 0xffcb85);
    const l = new T.PointLight(0xffc078, 1.3, 11, 2); l.position.set(0, 4.25, 0); g.add(l); streetLights.push(l);
    addCircle(x, z, .4); return g;
  }

  (function buildStreet() {
    // ---- 地面：草坪、人行道、马路、远侧 ----
    const grass = new T.Mesh(new T.PlaneGeometry(44, 30), M(0xffffff, .96, 0, { map: grassTex })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -.03, 1.5); grass.receiveShadow = true; grass.name = 'v8_ground_grass'; root.add(grass);
    // 远景大地面：铺到地平线，避免神社/街道边缘露出天空底色断层
    (function(){ const t = grassTex.clone(); t.needsUpdate = true; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(14, 14); const big = new T.Mesh(new T.PlaneGeometry(260, 220), M(0x9fb88a, .98, 0, { map: t })); big.rotation.x = -Math.PI / 2; big.position.set(0, -.08, 28); big.name = 'v8_far_ground'; root.add(big); })();
    // 远景箱庭背景（位于空气墙之外，营造“世界很大”的沉浸感；v1.1 重绘天空/远山/城镇/樱花林）
    (function(){
      let pt;
      if (AK && AK.worldPano) pt = AK.worldPano();
      else pt = canvasTex(2048, 512, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#74b6ef'); g.addColorStop(.5, '#e9f5fc'); g.addColorStop(.52, '#a6cd8a'); g.addColorStop(1, '#7fae65'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 1, 1);
      const m = new T.Mesh(new T.CylinderGeometry(46, 46, 26, 64, 1, true), new T.MeshBasicMaterial({ map: pt, side: T.BackSide, fog: false, toneMapped: true, depthWrite: false }));
      m.position.set(0, 11.0, 12); m.name = 'v8_street_panorama'; m.renderOrder = -5; root.add(m);
    })();
    const walkMat = M(0xffffff, .86, 0, { map: pavingTex });
    // 近侧人行道（z 8.15..9.45）
    box(40, .08, 1.35, walkMat, 0, -.01, 8.82, 0, 0, 0, root, false);
    box(40, .11, .12, M(0xb9b1a2, .85), 0, .02, 8.2, 0, 0, 0, root, false);
    // 马路 z 9.5..15.6
    const road = new T.Mesh(new T.PlaneGeometry(46, 6.2), M(0xffffff, .95, 0, { map: asphaltTex })); road.rotation.x = -Math.PI / 2; road.position.set(0, .005, 12.52); road.receiveShadow = true; root.add(road);
    // 路缘石
    box(40, .14, .2, M(0xa8a196, .88, 0, { map: stoneTex }), 0, .03, 9.5, 0, 0, 0, root, false);
    box(40, .14, .2, M(0xa8a196, .88, 0, { map: stoneTex }), 0, .03, 15.55, 0, 0, 0, root, false);
    // 中线（虚线）+ 斑马线
    const lineM = new T.MeshStandardMaterial({ color: 0xf2efe6, roughness: .9 });
    for (let x = -19; x <= 19; x += 3.2) box(1.7, .012, .14, lineM, x, .016, 12.52, 0, 0, 0, root, false);
    for (let i = 0; i < 7; i++) box(.5, .014, 2.6, lineM, -5.5 + i * .95, .017, 12.52, 0, 0, 0, root, false);
    // 远侧人行道 z 15.65..17.0
    box(40, .08, 1.3, walkMat, 0, -.01, 16.35, 0, 0, 0, root, false);
    box(40, .25, .5, M(0xc8c1b4, .9, 0, { map: stoneTex }), 0, .1, 17.1, 0, 0, 0, root, false);

    // ---- 别墅前院：草地、石板路、围栏、门牌 ----
    const yard = new T.Mesh(new T.PlaneGeometry(17.6, 8.2), M(0xffffff, .95, 0, { map: grassTex })); yard.rotation.x = -Math.PI / 2; yard.position.set(0, -.018, 4.1 + 4.1); yard.receiveShadow = true; yard.name = 'v8_ground_yard'; root.add(yard);
    // 石板路 x=-2.6，从门口到院门
    for (let z = 4.2; z < 8.05; z += 0.62) box(1.28, .05, .48, M(0xffffff, .86, 0, { map: stoneTex }), -2.6 + (Math.round(z * 10) % 2 ? .05 : -.05), .015, z, 0, 0, 0, root, false);
    // 围栏（前院临人行道 z=8.05，中间留院门）
    const fenceM = M(0xf0ebe2, .82), fenceWood = M(0xffffff, .8, 0, { map: woodTex });
    function fenceRun(z, x0, x1) {
      const n = Math.max(1, Math.round((x1 - x0) / 1.5));
      for (let i = 0; i <= n; i++) box(.16, 1.12, .16, fenceWood, x0 + (x1 - x0) * i / n, .56, z, 0, 0, 0, root, false);
      box(x1 - x0, .09, .08, fenceM, (x0 + x1) / 2, .92, z, 0, 0, 0, root, false);
      box(x1 - x0, .09, .08, fenceM, (x0 + x1) / 2, .52, z, 0, 0, 0, root, false);
      box(x1 - x0, .34, .1, M(0xdcd6cb, .85), (x0 + x1) / 2, .18, z, 0, 0, 0, root, false);
    }
    fenceRun(8.05, -8.8, -4.65); fenceRun(8.05, -0.55, 8.8);
    // 院门完全敞开（不设木板/木门牌挡路），只保留两侧矮柱头
    box(.2, 1.16, .2, fenceWood, -4.65, .58, 8.05, 0, 0, 0, root, false); box(.2, 1.16, .2, fenceWood, -0.55, .58, 8.05, 0, 0, 0, root, false);
    // 信箱移到院门右侧（不挡路）
    const mb = new T.Group(); mb.position.set(-0.2, 0, 7.65); root.add(mb); cyl(.045, .05, 1.05, blackM, 0, .52, 0, 0, 0, 0, 10, mb); box(.42, .3, .26, M(0xb54332, .55, .1), 0, 1.16, 0, 0, -.3, 0, mb); box(.44, .03, .28, M(0xc95a47, .5), 0, 1.32, 0, 0, -.3, 0, mb); addCircle(-0.2, 7.65, .26);
    // 侧门矮栏（院子两侧）
    for (const sx of [-8.8, 8.8]) { box(.18, 1.25, 4.3, fenceWood, sx, .62, 5.9, 0, 0, 0, root, false); box(.1, .09, 4.1, fenceM, sx + (sx < 0 ? .1 : -.1), .95, 5.9, 0, 0, 0, root, false); }

    // ---- 庭院植物（半写实半 CG，与角色统一） ----
    buildSakura(-7.35, 5.4, 1.02, root, {});
    buildSakura(5.4, 6.3, .92, root, {});
    buildPine(7.7, 5.1, 1.05, root); buildPine(-0.45, 5.05, .46, root);
    // 绣球/灌木花丛：透明 PNG 贴图交叉面片（半写实 CG）
    function bush(x, z, s, pink) {
      const g = new T.Group(); g.position.set(x, 0, z); g.scale.setScalar(s || 1); root.add(g);
      cyl(.16, .2, .22, M(0x3d5a3a, .9), 0, .1, 0, 0, 0, 0, 8, g);
      const geo = new T.PlaneGeometry(1.0, .92);
      for (let k = 0; k < 2; k++) { const m = new T.Mesh(geo, bushCardMat); m.position.set(0, .52, 0); m.rotation.y = k * Math.PI / 2 + rnd(-.15, .15); m.castShadow = false; g.add(m); }
      addCircle(x, z, .38 * (s || 1)); return g;
    }
    bush(-4.2, 5.0, 1.0, true); bush(-1.0, 5.15, .9, false); bush(3.9, 4.9, 1.0, true); bush(2.6, 7.3, .9, true); bush(-5.9, 7.2, 1.0, false); bush(6.8, 7.2, .9, false);
    // 落地窗旁侧院大樱花（客厅左窗一眼就能看到）
    buildSakura(-8.6, -0.7, 1.18, root, {}); buildSakura(-7.2, -4.4, .95, root, {});
    // 矮樱花（花冠高度 2.3m 左右，坐在客厅里透过左窗正好看到粉色花枝）
    buildSakura(-5.95, 0.55, .62, root, {}); buildSakura(-5.9, -2.05, .66, root, {});
    bush(-6.0, 1.6, 1.0, true); bush(-6.3, -2.4, .95, false); bush(-5.6, 2.6, .75, true);

    // ---- 街道行道樱花 + 路灯 ----
    buildSakura(-14.2, 16.9, 1.12, root, {}); buildSakura(-9.4, 16.9, 1.03, root, {}); buildSakura(-3.0, 17.0, 1.1, root, {}); buildSakura(3.4, 17.0, 1.02, root, {});
    buildSakura(16.9, 16.8, 1.08, root, {}); buildSakura(-14.6, 9.1, .85, root, {}); buildSakura(9.0, 9.1, .8, root, {});
    buildStreetLamp(-11.2, 9.0, 0); buildStreetLamp(-.2, 9.0, 0); buildStreetLamp(11.0, 9.0, 0);
    buildStreetLamp(-7.0, 15.9, 0); buildStreetLamp(4.6, 15.9, 0); buildStreetLamp(15.4, 15.9, 0);

    // ---- 自动售货机（日式街角） ----
    const vend = new T.Group(); vend.position.set(6.3, 0, 8.72); root.add(vend);
    box(1.0, 1.95, .72, M(0xeceff4, .5, .15), 0, .98, 0, 0, 0, 0, vend);
    const vf = plane(.88, 1.72, new T.MeshStandardMaterial({ map: vendingTex, emissive: 0xffffff, emissiveMap: vendingTex, emissiveIntensity: .45, roughness: .5 }), 0, 1.02, .365, 0, 0, 0, vend); vf.userData.__v8Emissive = true; vf.material.emissive = new T.Color(0x99bbee); vf.material.emissiveIntensity = .4;
    box(1.06, .1, .78, M(0x2b64b0, .5), 0, 2.0, 0, 0, 0, 0, vend);
    glowSprite(vend, 0, 1.2, .55, 2.0, 0xbfd8ff);
    addRect(5.68, 6.92, 8.3, 9.1);
    // 邮筒（红色）
    const post = new T.Group(); post.position.set(-8.2, 0, 8.86); root.add(post);
    cyl(.28, .3, 1.15, M(0xc63a2f, .5, .1), 0, .58, 0, 0, 0, 0, 16, post);
    const cap = new T.Mesh(new T.SphereGeometry(.32, 16, 10, 0, Math.PI * 2, 0, Math.PI / 2), M(0xc63a2f, .5, .1)); cap.scale.y = .55; cap.position.y = 1.15; post.add(cap);
    box(.3, .05, .04, blackM, 0, .95, .28, 0, 0, 0, post);
    addCircle(-8.2, 8.86, .42);

    // ---- 对街民宅 / 绿篱 / 围墙（只做背景，不参与行走） ----
    const bgHouseM = [M(0xe9dfce, .92, 0, { map: plasterTex }), M(0xd7d2c8, .92, 0, { map: plasterTex }), M(0xc9d1d7, .9, 0, { map: plasterTex })];
    function bgHouse(x, z, w, d, h, m, ry) {
      const g = new T.Group(); g.position.set(x, 0, z); g.rotation.y = ry || 0; root.add(g);
      box(w, h, d, m, 0, h / 2, 0, 0, 0, 0, g, false);
      const r = new T.Mesh(new T.CylinderGeometry(0, 1, 1, 4), roofM); r.rotation.y = Math.PI / 4; r.scale.set(w * .78, h * .38, d * .78); r.position.y = h + h * .19; r.castShadow = false; g.add(r);
      for (let i = 0; i < 2; i++) { const gl = box(w * .24, h * .22, .06, glassLit, (i ? 1 : -1) * w * .22, h * .62, d / 2 + .02, 0, 0, 0, g, false); gl.material = new T.MeshStandardMaterial({ color: 0x4f6a80, roughness: .2, metalness: .2, emissive: 0xffc681, emissiveIntensity: .25 }); }
      return g;
    }
    // 远侧（z>17）：左侧民宅，中间绿篱，右侧神社林
    bgHouse(-15.5, 21.2, 6.2, 5.4, 4.6, bgHouseM[0], 0.08);
    bgHouse(-8.6, 20.6, 5.4, 4.8, 4.1, bgHouseM[1], -0.05);
    box(15.5, 1.55, .8, M(0x4f7c49, .92, 0, { map: grassTex }), -5.6, .78, 17.55, 0, 0, 0, root, false);
    for (let x = -13.2; x < 2.2; x += 2.1) box(.16, 1.4, .16, fenceWood, x, .7, 17.25, 0, 0, 0, root, false);
    // 后方远景（低模山坡/树带）
    for (let i = 0; i < 7; i++) {
      const hill = new T.Mesh(new T.SphereGeometry(10 + i % 3 * 2, 16, 10), M(0x88a9a0, .98, 0, { fog: true })); hill.scale.set(1.7, .42, .7); hill.position.set(-24 + i * 8.5, -1.2, 33 + (i % 2) * 4); hill.receiveShadow = false; hill.castShadow = false; root.add(hill);
    }
    // 街道尽头两侧树墙，避免看到世界边缘
    for (const sx of [-19.5, 19.5]) { for (let z = 7; z < 27; z += 6.0) { for (let k = 0; k < 2; k++) { const m = new T.Mesh(new T.PlaneGeometry(1, 1), bushCardMat); m.position.set(sx, 2.1, z); m.scale.set(4.6, 4.0, 1); m.rotation.y = k * Math.PI / 2 + .3; m.castShadow = false; root.add(m); } } }

    // ---- 神社 ----
    const shrine = new T.Group(); shrine.name = 'v8_shrine'; root.add(shrine);
    // 神社参道（z 17.2..24.0, x 10.3..14.7 允许进入）
    const pathM = M(0xffffff, .9, 0, { map: stoneTex });
    for (let z = 17.4; z < 23.0; z += 1.05) box(1.9, .07, .78, pathM, 12.5, .03, z, 0, 0, 0, root, false);
    // 两侧草地 + 石灯笼
    const shrineGround = new T.Mesh(new T.PlaneGeometry(14.5, 11), M(0xffffff, .95, 0, { map: grassTex })); shrineGround.rotation.x = -Math.PI / 2; shrineGround.position.set(12.5, -.012, 22.0); shrineGround.receiveShadow = true; root.add(shrineGround);
    buildLantern(11.0, 18.4, root, true); buildLantern(14.0, 18.4, root, true); buildLantern(11.0, 21.4, root, false); buildLantern(14.0, 21.4, root, false);
    // 鸟居
    const torii = new T.Group(); torii.position.set(12.5, 0, 17.25); root.add(torii);
    for (const sx of [-2.0, 2.0]) {
      cyl(.2, .24, 4.2, redM, sx, 2.1, 0, 0, 0, 0, 14, torii);
      cyl(.3, .34, .34, blackM, sx, .17, 0, 0, 0, 0, 14, torii);
      cyl(.28, .3, .12, blackM, sx, 4.22, 0, 0, 0, 0, 14, torii);
      addCircle(12.5 + sx, 17.25, .42);
    }
    box(5.5, .26, .46, redM, 0, 4.36, 0, 0, 0, 0, torii);
    box(5.9, .22, .6, blackM, 0, 4.58, 0, 0, 0, 0, torii);
    box(4.45, .2, .32, redM, 0, 3.72, 0, 0, 0, 0, torii);
    box(.5, .62, .1, blackM, 0, 4.02, .06, 0, 0, 0, torii);
    box(.36, .46, .1, M(0xd8b26a, .4, .6), 0, 4.02, .11, 0, 0, 0, torii);
    // 神社拜殿
    const hall = new T.Group(); hall.position.set(12.5, 0, 23.7); hall.rotation.y = Math.PI; root.add(hall); // 正门/注连绳/赛钱箱朝向 -z（鸟居与参道方向）
    box(6.2, .55, 4.6, stoneM, 0, .27, 0, 0, 0, 0, hall);
    box(4.9, 2.55, 3.3, darkWoodM, 0, 1.82, 0, 0, 0, 0, hall);
    for (let i = 0; i < 6; i++) box(.2, 2.55, .2, redM, -2.25 + i * .9, 1.82, 1.68, 0, 0, 0, hall);
    // 格子门 + 暖光
    const shoji = canvasTex(512, 256, (x, w, h) => { x.fillStyle = '#f4e8cf'; x.fillRect(0, 0, w, h); x.strokeStyle = '#3a2a1d'; x.lineWidth = 8; for (let i = 0; i <= 6; i++) { x.beginPath(); x.moveTo(i * w / 6, 0); x.lineTo(i * w / 6, h); x.stroke(); } for (let j = 0; j <= 3; j++) { x.beginPath(); x.moveTo(0, j * h / 3); x.lineTo(w, j * h / 3); x.stroke(); } });
    const sm = plane(3.6, 1.85, new T.MeshStandardMaterial({ map: shoji, emissive: 0xffc37a, emissiveMap: shoji, emissiveIntensity: .55, roughness: .8 }), 0, 1.72, 1.67, 0, 0, 0, hall); sm.userData.__v8Emissive = true;
    // 屋顶（带翘檐感的两坡）
    box(6.4, .22, 2.8, roofM, 0, 3.62, 1.42, .40, 0, 0, hall);
    box(6.4, .22, 2.8, roofM, 0, 3.62, -1.42, -.40, 0, 0, hall);
    box(6.6, .24, .34, blackM, 0, 4.22, 0, 0, 0, 0, hall);
    // 注连绳 + 纸垂
    const rope = new T.Mesh(new T.TorusGeometry(2.0, .09, 8, 24, Math.PI), M(0xd9c38f, .9)); rope.rotation.x = Math.PI; rope.position.set(0, 3.28, 1.92); rope.scale.y = .32; hall.add(rope);
    for (let i = -2; i <= 2; i++) box(.14, .42, .02, whiteM, i * .72, 2.84, 1.95, 0, 0, i % 2 ? .15 : -.12, hall, false);
    // 赛钱箱
    box(1.15, .62, .62, M(0x6a4527, .7, 0, { map: woodTex }), 0, .86, 2.55, 0, 0, 0, hall);
    for (let i = 0; i < 6; i++) box(.07, .06, .56, M(0x3d2716, .7), -.42 + i * .17, 1.2, 2.55, 0, 0, 0, hall);
    // 台阶
    for (let i = 0; i < 3; i++) box(3.4, .18, .42, stoneM, 0, .09 + (2 - i) * .0, 2.82 + i * .36, 0, 0, 0, hall);
    addRect(9.9, 15.1, 21.5, 26.0);
    addRect(10.0, 15.0, 20.6, 22.4); // 台阶/赛钱箱前勿穿
    // 神社林樱花
    buildSakura(8.2, 21.8, 1.15, root, {}); buildSakura(16.8, 21.3, 1.08, root, {}); buildSakura(15.2, 19.6, .82, root, {}); buildSakura(9.0, 18.2, .78, root, {});
    buildPine(17.6, 24.6, 1.3, root); buildPine(7.2, 24.2, 1.25, root); buildPine(15.2, 25.4, 1.1, root);

    // ---- 飘落樱花瓣 ----
    const N = 190, pg = new T.BufferGeometry(), pp = new Float32Array(N * 3), petalData = [];
    for (let i = 0; i < N; i++) { pp[i * 3] = rnd(-18, 18); pp[i * 3 + 1] = rnd(.4, 8.5); pp[i * 3 + 2] = rnd(4.5, 24); petalData.push({ s: rnd(.25, .6), a: rnd(0, 6.28), p: rnd(0, 6.28), vy: rnd(.16, .4), vx: rnd(-.16, .3) }); }
    pg.setAttribute('position', new T.BufferAttribute(pp, 3));
    const petalC = document.createElement('canvas'); petalC.width = petalC.height = 32; const px = petalC.getContext('2d'); px.fillStyle = '#ffc4da'; px.beginPath(); px.ellipse(16, 16, 12, 7, .6, 0, 7); px.fill(); px.fillStyle = '#ffe4ef'; px.beginPath(); px.ellipse(12, 14, 6, 3.5, .6, 0, 7); px.fill();
    const pt = new T.CanvasTexture(petalC); pt.encoding = T.sRGBEncoding;
    petals = new T.Points(pg, new T.PointsMaterial({ map: pt, size: .065, transparent: true, opacity: .92, depthWrite: false, sizeAttenuation: true, alphaTest: .15 }));
    petals.name = 'v8_petals'; petals.frustumCulled = false; root.add(petals);
    window.__v8PetalData = petalData;
  })();

  // =====================================================================
  // 三、场景激活 / 切换 / 行走联动
  // =====================================================================
  let active = false, petalT = 0, transitionLock = 0;
  const BOUNDS = { minX: -17.2, maxX: 17.2, minZ: 4.15, maxZ: 24.2 };
  function canWalk(x, z) {
    if (x < -17.2 || x > 17.2 || z < 4.15 || z > 24.2) return false;
    // 别墅主体：只能从房门走廊进入（x -3.08..-2.12），其余不可穿墙
    const inDoor = (x > -3.06 && x < -2.14);
    if (z < 4.36 && x > -4.95 && x < 4.95) { if (!inDoor) return false; return true; }
    // 前院边界：z<8.1 仅 x[-8.7,8.7]；围栏在 z≈8.05，院门整段敞开
    if (z < 8.15 && (x < -8.7 || x > 8.7)) return false;
    if (z > 7.86 && z < 8.22 && !(x > -4.55 && x < -0.65)) return false;
    // 马路对面：z>17.15 仅神社参道 x[10.5,14.5]
    if (z > 17.1 && !(x > 10.5 && x < 14.5)) return false;
    for (let i = 0; i < colliders.rects.length; i++) { const r = colliders.rects[i]; if (x > r.x0 - .24 && x < r.x1 + .24 && z > r.z0 - .24 && z < r.z1 + .24) return false; }
    for (let i = 0; i < colliders.circles.length; i++) { const c = colliders.circles[i]; const dx = x - c.x, dz = z - c.z; if (dx * dx + dz * dz < (c.r + .25) * (c.r + .25)) return false; }
    return true;
  }
  function setHouseVisible(v) { houseExt.visible = v; }
  function activate() {
    if (active) return;
    active = true;
    root.visible = true; houseExt.visible = true;
    try {
      const r = API.AV && API.AV.renderer;
      if (r) { r.toneMapping = T.ACESFilmicToneMapping; r.toneMappingExposure = .96; r.shadowMap.enabled = true; r.shadowMap.type = T.PCFSoftShadowMap; }
      if (av && av.scene) { av.scene.background = new T.Color(0x9fcdf2); if (!av.scene.fog) av.scene.fog = new T.Fog(0xdcebf7, 36, 96); }
    } catch (e) {}
    if (window.__V8Env) __V8Env.apply(true);
  }
  function deactivate() {
    if (!active) return;
    active = false;
    root.visible = false;
  }
  function enterStreet(fromRoom) {
    const now = performance.now(); if (now - transitionLock < 700) return; transitionLock = now;
    if (window.__ling && window.__ling.state().scene !== 'street') {
      window.__ling.setScene('street');
    } else if (API.AV && API.AV.setScene) { API.AV.setScene('street'); }
    setTimeout(() => { if (window.__move21) window.__move21.set(-2.6, 5.6); if (API.AV) { API.AV.theta = 0.0; API.AV.phi = 1.42; API.AV.radius = 4.6; } }, 30);
    showHint('日式街道 · 樱花神社 · 别墅外观');
  }
  function enterRoom() {
    const now = performance.now(); if (now - transitionLock < 700) return; transitionLock = now;
    if (window.__ling) window.__ling.setScene('official');
    setTimeout(() => { if (window.__move21) window.__move21.set(-2.6, 2.5); if (API.AV) { API.AV.theta = 0.0; API.AV.phi = 1.43; API.AV.radius = 3.6; } }, 30);
    showHint('自建客厅 3D');
  }
  let hintEl = null, hintT = 0;
  function showHint(text) {
    if (!hintEl) { hintEl = document.createElement('div'); hintEl.id = 'v8SceneHint'; hintEl.style.cssText = 'position:absolute;left:50%;top:14%;transform:translateX(-50%);z-index:35;padding:8px 18px;border-radius:999px;background:rgba(18,16,28,.66);border:1px solid rgba(255,255,255,.16);color:#fff;font:600 12px/1.2 -apple-system,"PingFang SC",sans-serif;opacity:0;transition:opacity .3s;pointer-events:none;letter-spacing:.04em'; (document.getElementById('stage') || document.body).appendChild(hintEl); }
    hintEl.textContent = text; hintEl.style.opacity = '1'; clearTimeout(hintT); hintT = setTimeout(() => { hintEl.style.opacity = '0'; }, 2000);
  }

  // 场景切换钩子：让客厅 → 街道 → 客厅 状态始终一致
  let lastScene = '';
  function watchScene() {
    const cur = window.__ling ? window.__ling.state().scene : '';
    if (cur !== lastScene) {
      lastScene = cur;
      if (cur === 'street') {
        if (window.__V5Room && window.__V5Room.active) window.__V5Room.deactivate();
        activate();
        transitionLock = performance.now() + 500;
        setTimeout(() => { const s2 = window.__move21 && window.__move21.state; if (s2 && (s2.z < 4.4 || s2.z > 22 || Math.abs(s2.x) > 15 || Math.abs(s2.x + 2.6) > 4)) { window.__move21.set(-2.6, 5.6); } }, 60);
      } else {
        deactivate();
        if (cur === 'official') { houseExt.visible = true; setTimeout(() => { if (window.__V8Env) __V8Env.apply(true); }, 50); }
        else { houseExt.visible = false; }
      }
    }
  }
  // 行走过渡检测
  function tickLogic() {
    watchScene();
    const mv = window.__move21; if (!mv) return;
    const st = mv.state;
    if (active) {
      // 走到别墅门口走廊 → 进客厅
      if (st.x > -3.06 && st.x < -2.14 && st.z < 4.32) { enterRoom(); return; }
    } else if (window.__V5Room && window.__V5Room.active) {
      // 靠近玄关自动开门；走进门洞继续向前 → 出门去街道
      const nearDoor = st.x > -3.25 && st.x < -1.95 && st.z > 1.75;
      try { if (window.__V5Room.door) window.__V5Room.setDoor(nearDoor); } catch (e) {}
      if (st.x > -3.08 && st.x < -2.12 && st.z > 3.34) { enterStreet(true); }
    }
  }
  function tick(dt) {
    tickLogic();
    if (!active || !petals) return;
    petalT += dt;
    const pos = petals.geometry.attributes.position, arr = pos.array, pd = window.__v8PetalData || [];
    for (let i = 0; i < arr.length / 3; i++) {
      const d = pd[i] || { vy: .3, vx: .1, p: 0, s: .3 }; let y = arr[i * 3 + 1] - d.vy * dt; let x = arr[i * 3] + (d.vx + Math.sin(petalT * 1.3 + d.p) * .22) * dt;
      if (y < .05) { y = rnd(5.5, 8.5); x = rnd(-18, 18); arr[i * 3 + 2] = rnd(4.5, 24); }
      if (x > 18) x = -18; if (x < -18) x = 18;
      arr[i * 3] = x; arr[i * 3 + 1] = y;
    }
    pos.needsUpdate = true;
  }
  // 让场景每帧推进（挂在 avatar.tick 上，与渲染同帧）
  function hookTick() {
    if (!av || av.__v8StreetHooked) return; av.__v8StreetHooked = true;
    const prev = av.tick.bind(av);
    av.tick = function () { const r = prev(); try { tick(1 / 60); } catch (e) {} return r; };
  }
  // 轮询兜底：有些路径不一定经过 av.tick
  setInterval(() => { try { tickLogic(); } catch (e) {} }, 150);

  // ---- 把前院 / 侧院 / 围栏 / 门前植物并入 houseExt：在客厅时透过真实窗户与大门就能看到院子、樱花与天空 ----
  (function reparentYard() {
    const yardVis = new T.Group(); yardVis.name = 'v8_yard_visible'; houseExt.add(yardVis);
    const toMove = [];
    const _b = new T.Box3(), _c = new T.Vector3(), _s = new T.Vector3();
    root.children.slice().forEach((c) => {
      if (!c || c === petals || c.isLight) return;
      if (c.name === 'v8_petals') return;
      _b.setFromObject(c); _b.getCenter(_c); _b.getSize(_s);
      const isGround = c.name === 'v8_ground_grass' || c.name === 'v8_ground_yard';
      if (isGround || ((_c.x > -10.2 && _c.x < 10.2 && _c.z < 8.3 && _s.x < 20.5 && _s.z < 9.5))) toMove.push(c);
    });
    toMove.forEach((c) => { root.remove(c); yardVis.add(c); });
  })();
  // 植被对象（供画质面板按档位稀疏化：只隐藏部分花冠/灌木，保留整体轮廓）
  const vegList = [];
  root.traverse((o) => { if (o.isMesh && o.geometry && o.geometry.type === 'IcosahedronGeometry' && o.geometry.parameters && o.geometry.parameters.radius <= 1.6) vegList.push(o); });
  function setVegetation(level) {
    // level: 2=高 全部显示；1=中 隐藏约 1/3；0=低 隐藏约 2/3（按索引稳定选择，不闪）
    const keepRatio = level >= 2 ? 1 : level === 1 ? 0.68 : 0.38;
    for (let i = 0; i < vegList.length; i++) { const o = vegList[i]; o.visible = ((i * 37) % 100) < keepRatio * 100; }
  }

  // 初始隐藏
  houseExt.visible = false; root.visible = false;
  window.__V8Street = {
    root, houseExt,
    get active() { return active; },
    get isActive() { return active; },
    canWalk, bounds: BOUNDS, activate, deactivate, enterStreet, enterRoom, tick, showHint,
    setEffects(on) { if (petals) petals.visible = !!on; },
    setVegetation(level) { try { setVegetation(level); } catch (e) {} },
    applyDynLOD(radiusM, avY) {
      if (!active) return;
      const avP = (av.groupOffset || { x: 0, z: 0 });
      const R = radiusM || 0;
      root.traverse((o) => {
        if (!o.isMesh && !o.isPoints) return;
        if (o.userData.__v8Always) return;
        if (o === petals) return;
        try {
          if (!o.geometry) return;
          if (!o.geometry.boundingSphere) o.geometry.computeBoundingSphere();
          const bs = o.geometry.boundingSphere; if (!bs) return;
          o.getWorldPosition(_wp); const d = Math.hypot(_wp.x - avP.x, _wp.z - avP.z) + bs.radius;
          // 远处的细小与大件装饰全部隐藏（地面/大件保留）
          const big = bs.radius > 6;
          o.visible = big || d < R;
        } catch (e) {}
      });
    }
  };
  const _wp = new T.Vector3();

  // 验收机位（真 3D 自由镜头，不改死）
  window.__v8StreetView = function (name) {
    if (!active) { try { if (window.__ling) window.__ling.setScene('street'); } catch (e) {} }
    const av2 = API.AV;
    const tx = (av2.groupOffset && av2.groupOffset.x) || 0, tz = (av2.groupOffset && av2.groupOffset.z) || 0;
    const V = {
      pano:   { target: [0, 2.2, 5.8], theta: 0.07, phi: 1.25, radius: 15.5, fov: 52 },
      pano2:  { target: [12.5, 2.8, 19.5], theta: 0.02, phi: 1.28, radius: 13.5, fov: 50 },
      house:  { target: [0, 2.9, 4.4], theta: 0.26, phi: 1.34, radius: 12.5, fov: 44 },
      gate:   { target: [-2.6, 1.6, 7.8], theta: -0.55, phi: 1.32, radius: 6.2, fov: 48 },
      shrine: { target: [12.5, 2.22, 22.85], theta: 3.14, phi: 1.45, radius: 5.0, fov: 68 },
      torii:  { target: [12.5, 2.55, 18.4], theta: 2.96, phi: 1.42, radius: 6.4, fov: 56 },
      window: { target: [0, 1.65, 0.0], theta: 1.55, phi: 1.52, radius: 4.3, fov: 50, keepScene: true },
      door:   { target: [-2.6, 1.5, 6.2], theta: 3.05, phi: 1.44, radius: 6.0, fov: 50, keepScene: true }
    }[name];
    if (!V) return false;
    av2._glide = null; av2.target.set(V.target[0], V.target[1], V.target[2]); av2.pan.set(0, 0, 0);
    av2.theta = V.theta; av2.phi = V.phi; av2.radius = V.radius; av2.camera.fov = V.fov; av2.camera.updateProjectionMatrix();
    av2._v5FreeCam = true; av2._v5YOff = 0;
    return true;
  };

  // 注册灯光到时间系统
  if (window.__V8Env) { window.__V8Env.register(root, 'street'); }
  // 别墅灯随时段变化（客厅/街道都生效）
  window.addEventListener('v8-time', (e) => {
    const night = e.detail && e.detail.night != null ? e.detail.night : 0;
    houseLights.forEach((l) => { l.intensity = .18 + night * 1.05; });
    // 外立面“亮灯窗”贴图同步
    scene.traverse((o) => {
      if (o._v8HouseWin) o.material.emissiveIntensity = .25 + night * .9;
    });
  });
  // 给 house 内嵌窗的 glassLit 加标记
  houseExt.traverse((o) => { if (o.isMesh && o.material === glassLit) o._v8HouseWin = true; });
  window.__V5Room.enterStreet = enterStreet;
  setTimeout(() => { try { if (window.__V5Room.active) houseExt.visible = true; } catch (e) {} hookTick(); }, 800);
  if (document.readyState !== 'loading') hookTick(); else window.addEventListener('DOMContentLoaded', hookTick);
  console.log('[v8] street + villa exterior built');
})();
