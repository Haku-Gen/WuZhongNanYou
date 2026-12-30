/* js/v1_house.js — v1.0 二层卧室 / 楼梯 / 一楼右侧浴室 / 行走碰撞放宽 / 全速优化 / 场景提示清理 */
(function () {
  'use strict';
  function init() {
  const T = window.THREE, API = window.__ling;
  const av = API.AV, scene = av.scene, R = window.__V5Room, root = R.root;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const M = (c, r, m, e) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r == null ? .85 : r, metalness: m || 0 }, e || {}));
  const BOX = (g, w, h, d, m, x, y, z, cast) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), m); o.position.set(x, y, z); o.castShadow = cast !== false; o.receiveShadow = true; g.add(o); return o; };
  const CYL = (g, rt, rb, h, m, x, y, z, seg, rx, rz) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 16), m); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  function canvasTex(w, h, draw, rx, ry) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t; }

  // ---------- 材质 ----------
  const woodTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#c79a6b'; x.fillRect(0, 0, w, h); for (let i = 0; i < 40; i++) { x.strokeStyle = 'rgba(120,80,45,' + (0.08 + Math.random() * 0.14) + ')'; x.lineWidth = 1 + Math.random() * 2; const y = Math.random() * h; x.beginPath(); x.moveTo(0, y); x.bezierCurveTo(w * .3, y + 6, w * .7, y - 6, w, y + 2); x.stroke(); } }, 3, 3);
  const tileTex = canvasTex(256, 256, (x, w, h) => { x.fillStyle = '#dfe7e8'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(120,145,150,.5)'; x.lineWidth = 3; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * 64, 0); x.lineTo(i * 64, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 64); x.lineTo(w, i * 64); x.stroke(); } }, 5, 5);
  const skyTex = canvasTex(512, 384, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#6faee8'); g.addColorStop(.45, '#bfdff6'); g.addColorStop(.63, '#f3eeda'); g.addColorStop(.66, '#9dc281'); g.addColorStop(1, '#6f9c57'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    // 远山
    x.fillStyle = '#a9c7c2'; x.beginPath(); x.moveTo(0, h * .64); for (let i = 0; i <= 8; i++) x.lineTo(w * i / 8, h * (.55 + Math.sin(i * 1.7) * .045)); x.lineTo(w, h * .66); x.lineTo(0, h * .66); x.fill();
    x.fillStyle = '#8db39a'; x.beginPath(); x.moveTo(0, h * .65); for (let i = 0; i <= 8; i++) x.lineTo(w * i / 8, h * (.60 + Math.cos(i * 1.3 + 1) * .03)); x.lineTo(w, h * .68); x.lineTo(0, h * .68); x.fill();
    // 远处樱花树冠剪影
    for (let i = 0; i < 26; i++) { const cx = (i / 25) * w + (i % 3) * 9, cy = h * (.585 + (i % 4) * .012), r = 22 + (i % 5) * 7; x.fillStyle = i % 2 ? 'rgba(246,182,205,.95)' : 'rgba(252,212,226,.95)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = 'rgba(120,86,66,.8)'; x.fillRect(cx - 3, cy + r * .6, 6, r * .8); }
    // 前景草坪 + 光斑
    x.fillStyle = '#86b168'; x.fillRect(0, h * .68, w, h * .32); for (let i = 0; i < 26; i++) { x.fillStyle = 'rgba(255,255,220,.07)'; x.beginPath(); x.ellipse(Math.random() * w, h * (.7 + Math.random() * .28), 30 + Math.random() * 40, 8, 0, 0, 7); x.fill(); }
  }, 1, 1, { clamp: true });
  const AK = window.__V11Art;
  function rep(t, rx, ry) { const c = t.clone(); c.needsUpdate = true; c.repeat.set(rx, ry); return c; }
  const wallM = AK ? M(0xffffff, .95, 0, { map: rep(AK.tex.plasterCream, 4.2, 1.5) }) : M(0xd8d0c4, .94);
  const wallM2 = AK ? M(0xffffff, .95, 0, { map: rep(AK.tex.plasterWhite, 4.2, 1.5) }) : M(0xe6dfd4, .93);
  const trimM = M(0xefe8dc, .7), woodM = AK ? M(0xffffff, .55, .02, { map: AK.tex.wood }) : M(0xffffff, .65, .02, { map: woodTex });
  const darkWoodM = AK ? M(0xffffff, .58, .02, { map: AK.tex.woodDark }) : M(0x8c6c4f, .7, .02, { map: woodTex });
  const wood2Tex = woodTex.clone(); wood2Tex.needsUpdate = true; wood2Tex.repeat.set(5, 5);
  const floor2M = AK ? M(0xffffff, .48, .02, { map: rep(AK.tex.woodFloorLight, 2.6, 2.2) }) : M(0xd9c6ae, .68, 0, { map: wood2Tex });
  const ceilM = M(0xf4f0e8, .95);
  const tileFloorM = AK ? M(0xe8eeec, .36, .03, { map: rep(AK.tex.tileWhite, 3, 3) }) : M(0xffffff, .55, .02, { map: tileTex });
  const wallTileTex = AK ? rep(AK.tex.tileWhite, 2.4, 1.2) : tileTex.clone();
  const tileWallM = AK ? M(0xe4ecea, .38, .03, { map: wallTileTex }) : M(0xc9dde1, .82, 0, { map: wallTileTex });
  const whiteM = M(0xf7f7f4, .45), creamM = M(0xecdfcd, .9), blueM = M(0x7d9cc0, .88)
  const bedCreamM = AK ? M(0xffffff, .96, 0, { map: AK.tex.fabricCream }) : creamM;
  const bedBlueM = AK ? M(0xffffff, .96, 0, { map: AK.tex.fabricBlue }) : blueM;
  const rugM = AK ? M(0xffffff, .98, 0, { map: AK.tex.rug }) : M(0xe6d8c8, .98);
  const navyM = M(0x3e4f6e, .85), brassM = M(0xc8a467, .35, .8), blackM = M(0x22252b, .55, .25), glassM = new T.MeshStandardMaterial({ color: 0xcfe6f0, transparent: true, opacity: .28, roughness: .08, metalness: .1, side: T.DoubleSide });
  const skyGlassM = new T.MeshBasicMaterial({ map: skyTex, toneMapped: true, color: 0xf2f6ff });

  // ================= 一、隐藏旧右墙 & 原右侧冲突绿植挪位 =================
  root.traverse((o) => {
    if (!o.isMesh || !o.geometry) return;
    if (o.geometry.type === 'PlaneGeometry') { const p = o.geometry.parameters || {}; if (Math.abs((p.width || 0) - 7.0) < .2 && Math.abs((p.height || 0) - 3.0) < .05 && Math.abs(o.position.x - 4.2) < .08) o.visible = false; }
  });
  root.children.forEach((c) => { if (c.isGroup && Math.abs(c.position.x - 3.35) < .08 && Math.abs(c.position.z - 2.45) < .08) { c.position.set(-3.72, 0, 1.55); } });

  // ================= 二、竖井 / 二层楼板 / 楼梯 =================
  const SX0 = 3.06, SX1 = 4.02, SZ_TOP = -0.45, SZ_BOT = 3.0, F2 = 3.0, H2 = 5.72;
  const stairGroup = new T.Group(); stairGroup.name = 'v1_stairs'; root.add(stairGroup);
  // 二层楼板（留出楼梯井）
  const slabM = M(0xf1ece3, .9);
  BOX(root, 7.2, .12, 7.0, slabM, -0.6, F2 - .06, 0.1);                 // A: x -4.2..3.0
  BOX(root, 1.2, .12, 2.95, slabM, 3.6, F2 - .06, -1.925);              // B: x 3.0..4.2, z -3.4..-0.45
  BOX(root, 1.2, .12, .65, slabM, 3.6, F2 - .06, 3.275);                // C: x 3.0..4.2, z 2.95..3.6
  // 一层吊顶（白色，避开楼梯井）
  const c1 = M(0xf6f2ec, .95);
  const ceil1 = new T.Mesh(new T.PlaneGeometry(7.2, 7.0), c1); ceil1.rotation.x = Math.PI / 2; ceil1.position.set(-0.6, 2.985, 0.1); root.add(ceil1);
  const ceil2 = new T.Mesh(new T.PlaneGeometry(1.2, 2.95), c1); ceil2.rotation.x = Math.PI / 2; ceil2.position.set(3.6, 2.985, -1.925); root.add(ceil2);
  const ceil3 = new T.Mesh(new T.PlaneGeometry(1.2, .65), c1); ceil3.rotation.x = Math.PI / 2; ceil3.position.set(3.6, 2.985, 3.275); root.add(ceil3);
  // 二层木地板面层
  function floorTop(w, d, x, z) { const f = new T.Mesh(new T.PlaneGeometry(w, d), floor2M); f.rotation.x = -Math.PI / 2; f.position.set(x, F2 + .006, z); f.receiveShadow = true; root.add(f); }
  floorTop(7.16, 6.96, -0.6, 0.1); floorTop(1.14, 2.91, 3.6, -1.925); floorTop(1.14, .61, 3.6, 3.275);
  // 楼梯：12 级实体踏步 + 木扶手
  const NSTEP = 12, totalRun = SZ_BOT - SZ_TOP, run = totalRun / NSTEP, rise = F2 / NSTEP;
  for (let i = 0; i < NSTEP; i++) {
    const topY = (i + 1) * rise, zc = SZ_BOT - (i + .5) * run;
    BOX(stairGroup, SX1 - SX0, .085, run + .04, woodM, (SX0 + SX1) / 2, topY - .042, zc);
    BOX(stairGroup, SX1 - SX0 - .02, (i + 1) * rise - .085, .05, creamM, (SX0 + SX1) / 2, ((i + 1) * rise - .085) / 2 + .0, zc - run / 2, false).visible = true; // 踢面
  }
  // 楼梯侧板
  BOX(stairGroup, .06, .28, totalRun, darkWoodM, SX0 - .02, 1.48, (SZ_TOP + SZ_BOT) / 2).rotation.x = Math.atan2(F2, totalRun);
  // 扶手（左侧 x=SX0-.04）
  const railX = SX0 - .04;
  for (let i = 0; i <= 6; i++) { const t = i / 6, z = SZ_BOT - t * totalRun; BOX(stairGroup, .045, 1.02, .045, blackM, railX, t * F2 + .5, z); }
  const hr = BOX(stairGroup, .06, .06, Math.hypot(totalRun, F2) + .1, blackM, railX, F2 / 2 + .98, (SZ_TOP + SZ_BOT) / 2); hr.rotation.x = Math.atan2(F2, totalRun);
  // 二层楼梯口围栏（右侧与顶部）
  BOX(stairGroup, .05, 1.0, .05, blackM, 4.12, F2 + .5, SZ_TOP - .02); BOX(stairGroup, 1.15, .06, .06, blackM, 3.62, F2 + 1.0, SZ_TOP - .02);
  for (let i = 1; i <= 4; i++) BOX(stairGroup, .04, .95, .04, blackM, 3.06 + i * .24, F2 + .48, SZ_TOP - .02);

  // ================= 三、二层墙体 / 窗 / 天花 =================
  const g2 = new T.Group(); g2.name = 'v1_second_floor'; root.add(g2);
  function wall2(w, h, x, y, z, ry, mat) { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat || wallM); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.receiveShadow = true; g2.add(m); return m; }
  // 后墙 / 左墙 / 右墙
  wall2(8.4, H2 - F2, 0, (F2 + H2) / 2, -3.4, 0, wallM);
  wall2(7.0, H2 - F2, -4.2, (F2 + H2) / 2, 0.1, Math.PI / 2, wallM);
  wall2(7.0, H2 - F2, 4.2, (F2 + H2) / 2, 0.1, -Math.PI / 2, wallM);
  // 前墙（z=3.6，朝 -z）：3 个窗洞
  const WY0 = 3.98, WY1 = 5.33, wWins = [[-2.35, 1.45], [0.2, 1.75], [2.75, 1.45]];
  wall2(8.4, WY0 - F2, 0, (F2 + WY0) / 2, 3.6, Math.PI, wallM2);
  wall2(8.4, H2 - WY1, 0, (WY1 + H2) / 2, 3.6, Math.PI, wallM2);
  const segs = [[-4.2, -3.075], [-1.625, -0.675], [1.075, 2.025], [3.475, 4.2]];
  segs.forEach((s) => wall2(s[1] - s[0], WY1 - WY0, (s[0] + s[1]) / 2, (WY0 + WY1) / 2, 3.6, Math.PI, wallM2));
  wWins.forEach((w) => {
    const [cx, ww] = w, cy = (WY0 + WY1) / 2, gh = WY1 - WY0;
    const pane = new T.Mesh(new T.PlaneGeometry(ww, gh), skyGlassM); pane.position.set(cx, cy, 3.56); pane.rotation.y = Math.PI; g2.add(pane);
    BOX(g2, ww + .12, .08, .1, trimM, cx, WY1 + .02, 3.53); BOX(g2, ww + .12, .08, .1, trimM, cx, WY0 - .02, 3.53);
    BOX(g2, .08, gh, .1, trimM, cx - ww / 2, cy, 3.53); BOX(g2, .08, gh, .1, trimM, cx + ww / 2, cy, 3.53); BOX(g2, .045, gh, .08, trimM, cx, cy, 3.52);
    // 窗帘两侧
    BOX(g2, .16, gh + .36, .07, creamM, cx - ww / 2 - .14, cy, 3.47, false); BOX(g2, .16, gh + .36, .07, creamM, cx + ww / 2 + .14, cy, 3.47, false);
  });
  // 天花
  const c2 = new T.Mesh(new T.PlaneGeometry(8.4, 7.0), ceilM); c2.rotation.x = Math.PI / 2; c2.position.set(0, H2, 0.1); g2.add(c2);
  // 二层踢脚线 / 顶角线
  BOX(g2, 8.3, .14, .05, trimM, 0, F2 + .07, -3.37, false); BOX(g2, 8.3, .08, .06, trimM, 0, H2 - .05, -3.36, false);
  BOX(g2, .05, .14, 6.9, trimM, -4.17, F2 + .07, .1, false); BOX(g2, .06, .08, 6.9, trimM, -4.16, H2 - .05, .1, false);
  BOX(g2, .05, .14, 6.9, trimM, 4.17, F2 + .07, .1, false);
  // 二层吊灯
  const pend2 = new T.Group(); pend2.position.set(0.0, H2 - .02, -0.7); g2.add(pend2);
  CYL(pend2, .012, .012, .42, blackM, 0, -.21, 0, 8);
  const ring2 = new T.Mesh(new T.TorusGeometry(.26, .022, 10, 32), brassM); ring2.rotation.x = Math.PI / 2; ring2.position.y = -.45; pend2.add(ring2);
  for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2 + .4; const b = new T.Mesh(new T.SphereGeometry(.055, 12, 10), new T.MeshBasicMaterial({ color: 0xffe7bf })); b.position.set(Math.cos(a) * .26, -.45, Math.sin(a) * .26); pend2.add(b); }
  const l2 = new T.PointLight(0xffe0b8, .78, 11, 1.7); l2.position.set(0.1, H2 - .55, -0.55); l2.castShadow = true; l2.shadow.mapSize.set(1024, 1024); l2.shadow.bias = -0.002; l2.shadow.radius = 3; g2.add(l2);
  const l2b = new T.PointLight(0xffe9cc, .28, 7, 1.8); l2b.position.set(2.7, F2 + 1.25, 1.4); g2.add(l2b);

  // ================= 四、二层卧室家具 =================
  const bed = new T.Group(); bed.position.set(-1.35, F2, -2.35); g2.add(bed);
  // 床头靠后墙，床尾朝前（+z）；床宽 1.65（x），长 2.0（z）
  BOX(bed, 1.72, .28, 2.05, darkWoodM, 0, .24, 0);
  BOX(bed, 1.6, .24, 1.95, whiteM, 0, .47, .02);
  BOX(bed, 1.63, .12, 1.25, bedBlueM, 0, .62, .32);
  BOX(bed, 1.66, .05, .32, bedCreamM, 0, .635, -.22, false);
  // 枕头
  BOX(bed, .66, .14, .38, whiteM, -.38, .66, -.78).rotation.x = -.12; BOX(bed, .66, .14, .38, whiteM, .38, .66, -.78).rotation.x = -.12;
  // 床头板
  BOX(bed, 1.78, 1.05, .1, woodM, 0, .62, -1.04);
  BOX(bed, 1.6, .58, .05, bedCreamM, 0, .78, -1.0, false);
  // 床尾软凳
  BOX(bed, 1.25, .22, .38, bedCreamM, 0, .2, 1.28);
  // 床边地毯
  const rug2 = new T.Mesh(new T.PlaneGeometry(3.1, 2.9), rugM); rug2.rotation.x = -Math.PI / 2; rug2.position.set(-1.15, F2 + .012, -2.0); g2.add(rug2);
  const rugIn = new T.Mesh(new T.PlaneGeometry(2.6, 2.4), M(0xd6c2ae, .98)); rugIn.visible = false; rugIn.rotation.x = -Math.PI / 2; rugIn.position.set(-1.15, F2 + .014, -2.0); g2.add(rugIn);
  // 床头柜 + 台灯（左右）
  function nightstand(x, z) {
    const g = new T.Group(); g.position.set(x, F2, z); g2.add(g);
    BOX(g, .46, .46, .42, woodM, 0, .25, 0); BOX(g, .5, .04, .46, darkWoodM, 0, .5, 0);
    BOX(g, .38, .025, .02, brassM, 0, .32, .215, false); BOX(g, .38, .025, .02, brassM, 0, .16, .215, false); BOX(g, .02, .3, .02, darkWoodM, 0, .25, .212, false);
    CYL(g, .03, .05, .16, brassM, 0, .61, 0, 12); CYL(g, .12, .16, .24, new T.MeshStandardMaterial({ color: 0xf7ead2, roughness: .9, emissive: 0xffc27a, emissiveIntensity: .55 }), 0, .82, 0, 18);
  }
  nightstand(-2.58, -3.05); nightstand(-0.12, -3.05);
  // 大衣柜（左侧墙）
  (function wardrobe() {
    const g = new T.Group(); g.position.set(-3.87, F2, 0.65); g.rotation.y = Math.PI / 2; g2.add(g);
    BOX(g, 1.9, 2.2, .58, woodM, 0, 1.1, 0); BOX(g, 1.96, .08, .64, darkWoodM, 0, 2.24, 0);
    for (let i = 0; i < 3; i++) { const dx = (i - 1) * .61; BOX(g, .56, 2.02, .03, creamM, dx, 1.06, .3, false); BOX(g, .028, .36, .04, brassM, dx + .22, 1.04, .32, false); BOX(g, .028, .36, .04, brassM, dx - .22, 1.04, .32, false); }
  })();
  // 五斗柜 + 装饰（前右）
  (function dresser() {
    const g = new T.Group(); g.position.set(1.25, F2, 3.18); g.rotation.y = Math.PI; g2.add(g);
    BOX(g, 1.45, .82, .5, creamM, 0, .44, 0); BOX(g, 1.52, .05, .56, woodM, 0, .88, 0);
    for (let i = 0; i < 3; i++) { BOX(g, .43, .22, .03, wallM2, -.46 + i * .46, .2, .265, false); BOX(g, .43, .22, .03, wallM2, -.46 + i * .46, .48, .265, false); BOX(g, .12, .025, .04, brassM, -.46 + i * .46, .48, .285, false); BOX(g, .12, .025, .04, brassM, -.46 + i * .46, .2, .285, false); }
    // 花瓶+小相框+台灯
    CYL(g, .05, .07, .26, M(0xc9d6d2, .35), -.42, 1.04, 0, 16); BOX(g, .24, .32, .03, darkWoodM, .08, 1.06, .02, false); BOX(g, .2, .22, .035, M(0xf2e8d8, .8), .08, 1.06, .03, false);
    CYL(g, .08, .11, .18, new T.MeshStandardMaterial({ color: 0xfff0d8, roughness: .85, emissive: 0xffc680, emissiveIntensity: .4 }), .48, 1.15, 0, 16);
  })();
  // 小单人椅 + 小桌（靠窗）
  (function cornerSeat() {
    const g = new T.Group(); g.position.set(2.95, F2, 1.55); g.rotation.y = -.7; g2.add(g);
    BOX(g, .72, .34, .7, creamM, 0, .28, 0); BOX(g, .72, .68, .16, creamM, 0, .66, -.32); BOX(g, .16, .46, .62, creamM, -.34, .5, 0); BOX(g, .16, .46, .62, creamM, .34, .5, 0); BOX(g, .64, .1, .58, bedBlueM, 0, .48, 0, false);
    CYL(g, .26, .3, .04, woodM, 0, .54, 0, 16);
  })();
  // 墙画（床头上方）
  BOX(g2, 1.45, .68, .045, darkWoodM, -1.35, F2 + 1.82, -3.36, false); BOX(g2, 1.32, .55, .05, M(0xf0e6d6, .9), -1.35, F2 + 1.82, -3.345, false);
  BOX(g2, .5, .32, .055, M(0x7d9cc0, .9), -1.6, F2 + 1.82, -3.33, false); BOX(g2, .34, .34, .055, M(0xd9b07f, .9), -1.02, F2 + 1.82, -3.33, false);
  // 二层绿植（贴图）
  CYL(g2, .14, .12, .28, creamM, 3.55, F2 + .14, 2.75, 18);
  if (AK && AK.leafTex) { const lm = new T.MeshStandardMaterial({ map: AK.leafTex.bush, transparent: true, alphaTest: .3, side: T.DoubleSide, roughness: .88 }); for (let k = 0; k < 3; k++) { const lf = new T.Mesh(new T.PlaneGeometry(.78, .72), lm); lf.position.set(3.55, F2 + .58, 2.75); lf.rotation.y = k * Math.PI / 3; lf.castShadow = true; g2.add(lf); } }

  wallTileTex.needsUpdate = true; wallTileTex.repeat.set(2.2, 1.1);
  // ================= 五、一楼浴室（客厅右侧 x=4.2..7.2, z=-3.4..0.2） =================
  const BX0 = 4.2, BX1 = 7.2, BZ0 = -3.4, BZ1 = 0.2, BH = 2.95, BDZ0 = -1.55, BDZ1 = -0.45, BDH = 2.15;
  const gb = new T.Group(); gb.name = 'v1_bathroom'; root.add(gb);
  // 外墙洞口修补：x=4.2 墙（面向客厅 -x）
  function bw(w, h, z, y, mat) { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat || wallM); m.position.set(BX0, y, z); m.rotation.y = -Math.PI / 2; m.receiveShadow = true; gb.add(m); return m; }
  bw(BDZ0 - BZ0, BH, (BZ0 + BDZ0) / 2, BH / 2, wallM);
  bw(BZ1 - BDZ1, BH, (BDZ1 + BZ1) / 2, BH / 2, wallM);
  bw(BDZ1 - BDZ0, BH - BDH, (BDZ0 + BDZ1) / 2, BDH + (BH - BDH) / 2, wallM);
  // 门套
  BOX(gb, .12, BDH + .1, .12, trimM, BX0, BDH / 2 + .05, BDZ0 - .03); BOX(gb, .12, BDH + .1, .12, trimM, BX0, BDH / 2 + .05, BDZ1 + .03); BOX(gb, .12, .12, BDZ1 - BDZ0 + .24, trimM, BX0, BDH + .06, (BDZ0 + BDZ1) / 2);
  // 浴室门（铰链在 z=BDZ0，开向浴室 +x）
  const bdoorPivot = new T.Group(); bdoorPivot.position.set(BX0 + .02, 0, BDZ0); gb.add(bdoorPivot);
  const bLeaf = new T.Group(); bLeaf.position.set(0, 0, (BDZ1 - BDZ0) / 2); bdoorPivot.add(bLeaf);
  BOX(bLeaf, .055, BDH - .06, BDZ1 - BDZ0 - .05, M(0xf1ece3, .55, .02, { map: woodTex }), 0, BDH / 2, 0);
  BOX(bLeaf, .07, BDH - .5, .56, M(0xe4ded2, .5, .02), 0, BDH / 2 + .1, 0, false);
  BOX(bLeaf, .09, .04, .12, brassM, 0, 1.02, .36, false); CYL(bLeaf, .022, .022, .11, brassM, -.06, 1.02, .36, 12, Math.PI / 2);
  // 浴室地面 / 天花 / 内墙
  const bFloor = new T.Mesh(new T.PlaneGeometry(BX1 - BX0, BZ1 - BZ0), tileFloorM); bFloor.rotation.x = -Math.PI / 2; bFloor.position.set((BX0 + BX1) / 2, .016, (BZ0 + BZ1) / 2); bFloor.receiveShadow = true; gb.add(bFloor);
  const bCeil = new T.Mesh(new T.PlaneGeometry(BX1 - BX0, BZ1 - BZ0), M(0xf3f6f6, .95)); bCeil.rotation.x = Math.PI / 2; bCeil.position.set((BX0 + BX1) / 2, BH - .03, (BZ0 + BZ1) / 2); gb.add(bCeil);
  // 浴室四周内墙（面向内）
  function bwall(w, h, x, y, z, ry, mat) { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat || tileWallM); m.position.set(x, y, z); m.rotation.y = ry; m.receiveShadow = true; gb.add(m); return m; }
  bwall(BX1 - BX0, BH, (BX0 + BX1) / 2, BH / 2, BZ0 + .01, 0);              // 后墙
  bwall(BX1 - BX0, BH, (BX0 + BX1) / 2, BH / 2, BZ1 - .01, Math.PI);          // 前墙
  bwall(BZ1 - BZ0, BH, BX1 - .01, BH / 2, (BZ0 + BZ1) / 2, -Math.PI / 2);    // 右墙（x=7.2 朝 -x）
  bwall(BZ1 - BZ0, BH, BX0 + .01, BH / 2, (BZ0 + BZ1) / 2, Math.PI / 2, tileWallM); // 左墙内侧
  // 浴室灯 + 暖光
  const bl = new T.PointLight(0xfff0d8, .40, 7.5, 1.8); bl.position.set(5.7, 2.55, -1.4); bl.castShadow = true; bl.shadow.mapSize.set(1024, 1024); bl.shadow.bias = -0.002; bl.shadow.radius = 3; gb.add(bl);
  BOX(gb, .5, .04, .5, new T.MeshBasicMaterial({ color: 0xfff5e4 }), 5.7, BH - .06, -1.35, false);
  // 洗手台（后墙 z=-3.4, 居中 x=5.1）
  (function vanity() {
    const g = new T.Group(); g.position.set(5.15, 0, -3.05); gb.add(g);
    BOX(g, 1.35, .78, .55, creamM, 0, .42, 0); BOX(g, 1.42, .07, .62, whiteM, 0, .86, 0);
    BOX(g, .62, .06, .38, M(0xffffff, .2, .05), 0, .915, .02); // 台盆
    CYL(g, .018, .018, .22, brassM, 0, 1.03, -.22, 12); CYL(g, .015, .015, .16, brassM, 0, 1.12, -.16, 12, Math.PI / 2);
    BOX(g, .66, .66, .04, new T.MeshStandardMaterial({ color: 0xcfe3ee, roughness: .08, metalness: .75 }), 0, 1.66, -.33); BOX(g, .72, .05, .05, brassM, 0, 1.32, -.32); BOX(g, .72, .05, .05, brassM, 0, 2.0, -.32);
    // 毛巾杆 + 毛巾
    BOX(g, .7, .035, .035, brassM, -1.2, 1.55, -.15); BOX(g, .28, .5, .05, bedBlueM, -1.2, 1.26, -.14, false);
    // 小瓶
    CYL(g, .035, .035, .16, M(0xd9e4dd, .4), .44, 1.0, .04, 12); CYL(g, .028, .028, .12, M(0xe7c5c9, .4), .54, .98, .08, 12);
  })();
  // 马桶（后墙右角）
  (function toilet() {
    const g = new T.Group(); g.position.set(6.65, 0, -2.95); gb.add(g);
    BOX(g, .42, .72, .2, whiteM, 0, .62, -.3); BOX(g, .46, .05, .24, whiteM, 0, 1.0, -.3, false);
    CYL(g, .24, .23, .16, whiteM, 0, .44, .0, 20); CYL(g, .27, .25, .07, whiteM, 0, .54, .02, 20); CYL(g, .22, .21, .3, whiteM, 0, .25, .02, 20);
    BOX(g, .44, .02, .44, creamM, 0, .02, .1, false);
  })();
  // 淋浴浴缸 + 玻璃隔断（右侧墙）
  (function tub() {
    const g = new T.Group(); g.position.set(6.65, 0, -0.8); gb.add(g);
    BOX(g, .95, .56, 1.62, whiteM, 0, .28, 0);
    const water = new T.Mesh(new T.PlaneGeometry(.75, 1.42), M(0x8ec7d9, .12, .1, { transparent: true, opacity: .8 })); water.rotation.x = -Math.PI / 2; water.position.set(0, .565, 0); g.add(water);
    // 玻璃隔断（浴室中间）
    const gp = new T.Mesh(new T.PlaneGeometry(1.45, 1.95), glassM); gp.rotation.y = Math.PI / 2; gp.position.set(-.62, .975, 0.05); gb.add(gp);
    BOX(gb, .04, 1.0, .04, brassM, 6.03, .5, -0.8); BOX(gb, .04, 1.0, .04, brassM, 6.03, .5, -0.08);
    CYL(gb, .018, .018, .32, brassM, 7.15, 1.95, -0.8, 12, 0, Math.PI / 2); CYL(gb, .09, .09, .03, brassM, 6.98, 1.95, -0.8, 16, 0, Math.PI / 2);
    CYL(gb, .015, .015, .5, brassM, 7.12, 1.35, -0.45, 10, 0, Math.PI / 2);
  })();
  // 浴室窗（右墙 x=7.2 上半部，磨砂）
  BOX(gb, .06, .78, .86, trimM, BX1 - .04, 1.95, -1.95, false); BOX(gb, .07, .66, .74, M(0xdcecf2, .25, .05, { emissive: 0x9fc4d8, emissiveIntensity: .35 }), BX1 - .05, 1.95, -1.95, false);
  // 浴室绿植 + 地垫
  CYL(gb, .13, .11, .24, creamM, 4.55, .12, -.15, 16); BOX(gb, .7, .02, .45, creamM, 4.75, .025, -1.0, false);
  // 浴室外墙（房屋右侧扩建，街道可见）
  const ext = scene.getObjectByName('v8_house_exterior');
  if (ext) {
    // 隐藏原主体右侧整面外墙（x≈4.4 的大墙），改用分段墙面给浴室让位
    const hid = [];
    ext.children.forEach((o) => { if (o.isMesh) { const b = new T.Box3().setFromObject(o); const sz = b.getSize(new T.Vector3()); const c = b.getCenter(new T.Vector3()); if (Math.abs(c.x - 4.4) < .25 && sz.y > 4.5 && sz.z > 6) hid.push(o); } });
    hid.forEach((o) => { o.visible = false; });
    const extWallM = AK ? M(0xffffff, .93, 0, { map: rep(AK.tex.plasterWhite, 2.2, 1.6) }) : M(0xf1ede6, .93, 0, { map: (window.__v8TmpWallTex || null) });
    const eg = new T.Group(); eg.name = 'v1_bath_exterior'; ext.add(eg);
    // 主体右侧墙上段 (z 0.45..3.78 全高) + 浴室上方 (z -3.86..0.45 y>3.35)
    BOX(eg, .28, 6.05, 3.35, extWallM, 4.4, 3.025, 2.105);
    BOX(eg, .28, 2.7, 4.3, extWallM, 4.4, 4.7, -1.7);
    // 浴室扩建盒子 x 4.4..7.35, z -3.86..0.45, 高 3.35
    BOX(eg, 2.95, 3.35, .26, extWallM, 5.875, 1.675, 0.45);                 // 前墙
    BOX(eg, 2.95, 3.35, .26, extWallM, 5.875, 1.675, -3.86);                // 后墙
    BOX(eg, .26, 3.35, 4.3, extWallM, 7.35, 1.675, -1.7);                   // 右外墙
    // 前墙小窗
    BOX(eg, .92, .08, .06, blackM, 5.9, 2.42, .585, false); BOX(eg, .92, .08, .06, blackM, 5.9, 1.62, .585, false); BOX(eg, .08, .8, .06, blackM, 5.44, 2.02, .585, false); BOX(eg, .08, .8, .06, blackM, 6.36, 2.02, .585, false); BOX(eg, .04, .8, .07, blackM, 5.9, 2.02, .585, false); BOX(eg, .84, .72, .04, glassM, 5.9, 2.02, .565, false);
    // 平屋顶 + 檐口
    BOX(eg, 3.25, .16, 4.65, M(0x3f4349, .8, .05), 5.88, 3.43, -1.7);
    BOX(eg, 3.3, .12, 4.7, darkWoodM, 5.88, 3.32, -1.7);
    // 侧墙落水管
    CYL(eg, .045, .045, 3.1, blackM, 7.44, 1.55, .32, 10);
  }

  // ================= 六、行走逻辑（宽松碰撞 + 楼梯高度） =================
  const STAIR = { x0: SX0 - .08, x1: SX1 + .08, z0: SZ_TOP - .02, z1: SZ_BOT + .05 };
  const R1 = [
    { x0: -0.95, x1: 2.02, z0: -3.30, z1: -2.20 },   // 三人沙发
    { x0: -0.65, x1: 1.75, z0: 3.0, z1: 3.48 },      // 电视柜
    { x0: -4.05, x1: -3.52, z0: -2.05, z1: 1.0 }     // 左墙长柜
  ];
  const C1 = [
    { x: .55, z: -1.55, r: .66 },                    // 茶几
    { x: 2.62, z: -2.35, r: .62 },                   // 单人沙发
    { x: -1.72, z: -2.68, r: .26 },                  // 落地灯
    { x: -2.35, z: -2.55, r: .28 },                  // 边几
    { x: -3.72, z: 3.0, r: .36 },                    // 绿植
    { x: -3.72, z: 1.55, r: .34 }                    // 挪位绿植
  ];
  const BR = [
    { x0: 4.55, x1: 5.95, z0: -3.35, z1: -2.68 },    // 浴室柜
    { x0: 6.42, x1: 7.05, z0: -3.3, z1: -2.55 },     // 马桶
    { x0: 5.95, x1: 7.18, z0: -1.68, z1: 0.08 }      // 浴缸/淋浴
  ];
  const C2 = [
    { x0: -2.32, x1: -0.38, z0: -3.38, z1: -1.28 },  // 床
    { x0: -4.15, x1: -3.52, z0: -0.38, z1: 1.68 },   // 衣柜
    { x0: 0.48, x1: 2.02, z0: 2.86, z1: 3.42 },      // 斗柜
    { x0: 2.55, x1: 3.36, z0: 1.6, z1: 2.45 }        // 单椅
  ];
  const C2c = [{ x: -2.58, z: -3.05, r: .3 }, { x: -0.12, z: -3.05, r: .3 }];
  const inRect = (x, z, r, pad) => x > r.x0 - (pad || 0) && x < r.x1 + (pad || 0) && z > r.z0 - (pad || 0) && z < r.z1 + (pad || 0);
  const inCirc = (x, z, c, pad) => { const dx = x - c.x, dz = z - c.z, rr = c.r + (pad || 0); return dx * dx + dz * dz < rr * rr; };
  const onStairs = (x, z) => x > STAIR.x0 && x < STAIR.x1 && z > STAIR.z0 && z < STAIR.z1;
  const stairH = (z) => clamp(F2 * (SZ_BOT - z) / (SZ_BOT - SZ_TOP), 0, F2);
  const isUp = (y) => (y || 0) > 1.55;
  function yAt(x, z, curY) {
    if (onStairs(x, z)) return stairH(z);
    return isUp(curY) ? F2 : 0;
  }
  function canWalk(x, z, curY) {
    const y = curY || 0;
    // 楼梯：只能从底部（z 接近 3.0 且当前在一楼）或顶部（z 接近 -0.45 且当前在二楼）进出
    if (onStairs(x, z)) {
      const sh = stairH(z), cy = curY || 0;
      if (Math.abs(cy - sh) < .8 && cy > .04) return true;   // 已经在楼梯坡面上：正常上下
      if (!isUp(y)) return z > SZ_BOT - .5;                   // 一楼：只允许从楼梯底部进入
      return z < SZ_TOP + .35;                                // 二楼：只允许从楼梯口进入
    }
    if (isUp(y)) {
      // 二楼：仅主屋范围，墙 + 家具体积碰撞
      if (x < -3.98 || x > 3.98 || z < -3.24 || z > 3.42) return false;
      for (const r of C2) if (inRect(x, z, r, .12)) return false;
      for (const c of C2c) if (inCirc(x, z, c, .1)) return false;
      return true;
    }
    // 一楼 + 浴室
    const inHouse = x > -3.98 && x < 3.98 && z > -3.24 && z < 3.45;
    const inBath = x >= 3.98 && x < 7.04 && z > -3.24 && z < 0.08;
    const corridor = x >= 3.98 && x <= 4.4 && z > BDZ0 + .04 && z < BDZ1 - .04;
    if (!inHouse && !inBath) return false;
    if (x > 3.98 && x < 4.4 && !(z > BDZ0 + .04 && z < BDZ1 - .04)) return false;
    // 玄关门洞走廊：允许走到 z 3.5 推门出去
    if (z > 3.25) { if (!(x > -3.08 && x < -2.12 && z <= 3.5)) return false; }
    if (inHouse) {
      for (const r of R1) if (inRect(x, z, r, .12)) return false;
      for (const c of C1) if (inCirc(x, z, c, .1)) return false;
    }
    if (inBath) { for (const r of BR) if (inRect(x, z, r, .08)) return false; }
    return true;
  }
  R.canWalk = canWalk; R.yAt = yAt;
  R.bounds = { minX: -3.98, maxX: 7.04, minZ: -3.24, maxZ: 3.45 };

  // 浴室门自动开关
  let bOpen = 0, bTarget = 0;
  function doorTick(dt) {
    if (!R.active) return;
    const st = window.__move21 && window.__move21.state; if (!st) return;
    const near = (st.y || 0) < .6 && st.x > 2.2 && st.x < 4.9 && st.z > -2.1 && st.z < .1;
    bTarget = near ? 1 : 0;
    bOpen += (bTarget - bOpen) * Math.min(1, dt * 8);
    bdoorPivot.rotation.y = bOpen * 1.28;
  }
  let lastT = performance.now();
  function syncClamp() {
    try {
      if (!R.active || !av) return;
      const st = window.__move21 && window.__move21.state;
      const up = ((st && st.y) || 0) > 1.55 || (av._v5FreeCam && av.target && av.target.y > 2.9);
      if (up) av.clampBox = { minX: -4.0, maxX: 4.0, minZ: -3.22, maxZ: 3.42, maxY: H2 - .06 };
      else av.clampBox = { minX: -4.0, maxX: 7.08, minZ: -3.1, maxZ: 3.32, maxY: 2.88 };
    } catch (e) {}
  }
  (function loop(now) { const dt = Math.min(.05, (now - lastT) / 1000); lastT = now; try { doorTick(dt); syncClamp(); } catch (e) {} requestAnimationFrame(loop); })(performance.now());

  // 视角预设（楼梯 / 二楼卧室 / 浴室）
  const origView = window.__v5RoomView;
  const v1Views = {
    stairs:   { target: [3.15, 1.35, 1.0], theta: -2.42, phi: 1.28, radius: 5.3, fov: 60 },
    bedroom:  { target: [-0.85, 3.85, -1.5], theta: 0.78, phi: 1.24, radius: 5.2, fov: 62 },
    bedroom2: { target: [-1.35, 3.8, -2.2], theta: -0.25, phi: 1.22, radius: 4.6, fov: 60 },
    bathroom: { target: [6.0, 0.95, -2.05], theta: -0.92, phi: 1.28, radius: 1.95, fov: 74 },
    bath2:    { target: [4.9, 1.05, -0.9], theta: 2.3, phi: 1.39, radius: 2.55, fov: 68 }
  };
  window.__v5RoomView = function (name) {
    const cfg = v1Views[name];
    if (!cfg) return origView ? origView(name) : false;
    if (!R.active) { try { API.setScene('official'); } catch (e) {} }
    av._glide = null; av.target.set(cfg.target[0], cfg.target[1], cfg.target[2]); av.pan.set(0, 0, 0);
    av.theta = cfg.theta; av.phi = cfg.phi; av.radius = cfg.radius; av.camera.fov = cfg.fov; av.camera.updateProjectionMatrix();
    av._v5FreeCam = true; av._v5YOff = 0;
    if (cfg.target[1] > 2.9) av.clampBox = { minX: -4.0, maxX: 4.0, minZ: -3.22, maxZ: 3.42, maxY: H2 - .06 }; else av.clampBox = { minX: -4.0, maxX: 7.08, minZ: -3.1, maxZ: 3.32, maxY: 2.88 };
    return true;
  };
  // 直接验证/截图用：把人物放到某楼层
  window.__v1Go = function (x, z, y) { if (window.__move21) { try { window.__move21.set(x, z, y || 0); } catch (e) {} } };

  // ================= 七、杂项（隐藏多余提示、物理默认关、全速优化、版本） =================
  const css = document.createElement('style'); css.id = 'v1_extra_css';
  css.textContent = '#stageHint,#v8SceneHint,#dial,#camHelp,.dial-wrap{display:none!important} #v1WarnModal .v1w-box{box-sizing:border-box} #v1WarnModal{position:fixed;inset:0;z-index:99999;display:none;align-items:center;justify-content:center;background:rgba(4,6,12,.66);backdrop-filter:blur(5px)} #v1WarnModal.on{display:flex} #v1WarnModal .v1w-box{width:min(360px,88vw);background:linear-gradient(165deg,rgba(22,25,38,.98),rgba(11,13,22,.99));border:1px solid rgba(228,196,143,.34);border-radius:18px;padding:22px 20px 18px;color:#f3e8d5;font:14px/1.6 -apple-system,"PingFang SC",sans-serif;box-shadow:0 22px 64px rgba(0,0,0,.6)} #v1WarnModal h3{margin:0 0 8px;font-size:16px;color:#f6ead4} #v1WarnModal p{margin:0 0 15px;font-size:12.5px;color:#c9b99f} #v1WarnModal p b{color:#f0cf94} #v1WarnModal .v1w-btns{display:flex;gap:10px} #v1WarnModal button{flex:1;padding:10px;border-radius:11px;border:0;font-weight:700;font-size:13px;cursor:pointer} #v1WarnModal .ok{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%);color:#1a1408;font-weight:800} #v1WarnModal .cancel{background:transparent;border:1px solid rgba(255,236,204,.22);color:#e6d7bd}';
  document.head.appendChild(css);

  // 物理默认关闭（仅首次 v1 迁移时关闭已保存的开关；之后用户可手动打开）
  try {
    if (!localStorage.getItem('v1_phys_off_migrated')) {
      const st = API.state && API.state(); if (st && st.look) st.look.phys = { chest: false, hip: false, penis: false, hair: false, cloth: false };
      localStorage.setItem('v1_phys_off_migrated', '1');
    }
  } catch (e) {}

  // 全速优化：注入到画质面板 + 提示弹窗
  let turbo = false; try { turbo = localStorage.getItem('v1_turbo') === '1'; } catch (e) {}
  function modal(show, onOk) {
    let m = document.getElementById('v1WarnModal');
    if (!m) { m = document.createElement('div'); m.id = 'v1WarnModal'; m.innerHTML = '<div class="v1w-box"><h3>开启全速优化？</h3><p>将自动调度 CPU / GPU / NPU 等可用算力（高性能渲染 + 原生分辨率 + 最高画质档位 + 关闭自动降档）。高负载运行可能导致<b>设备发热、耗电加快</b>，建议在散热良好或插电时使用。</p><div class="v1w-btns"><button class="cancel">先不开</button><button class="ok">确认开启</button></div></div>'; document.body.appendChild(m); }
    m.classList.toggle('on', !!show); m._ok = onOk || null;
    const ok = m.querySelector('.ok'), ca = m.querySelector('.cancel');
    ok.onclick = () => { m.classList.remove('on'); if (m._ok) m._ok(); };
    ca.onclick = () => m.classList.remove('on');
  }
  function applyTurbo(on) {
    turbo = !!on; try { localStorage.setItem('v1_turbo', turbo ? '1' : '0'); } catch (e) {}
    const Q = window.__V8Quality;
    if (Q) { try { if (turbo) { Q.setAuto(false); if (Q.setTier) Q.setTier('ultra'); } } catch (e) {} }
    window.__v1Turbo = turbo;
    try { if (av.renderer) { av.renderer.setPixelRatio(turbo ? Math.min(window.devicePixelRatio || 1, 2) : (window.__v8RenderRatio || Math.min(window.devicePixelRatio || 1, 1.5))); } } catch (e) {}
    document.documentElement.classList.toggle('v1-turbo', turbo);
    updateTurboUI();
  }
  function updateTurboUI() {
    const sw = document.getElementById('v1TurboSw'); if (!sw) return;
    sw.classList.toggle('on', turbo); sw.setAttribute('aria-checked', turbo ? 'true' : 'false');
    const st = document.getElementById('v1TurboState'); if (st) st.textContent = turbo ? '已开启 · 全速调度中（注意散热）' : '关闭';
  }
  function injectTurbo() {
    const blk = document.getElementById('v8QualityBlock'); if (!blk || document.getElementById('v1TurboCard')) return;
    const sec = document.createElement('div'); sec.className = 'v8q-sec'; sec.id = 'v1TurboSec';
    sec.innerHTML = '<div class="v8q-sec-t">全速优化 <span>自动匹配 CPU / GPU / NPU 可用算力，高画质也更流畅</span></div><div class="v8q-card"><div class="v8q-row"><span>全速优化<em id="v1TurboState">关闭</em></span><button type="button" class="v8q-sw" id="v1TurboSw" role="switch" aria-checked="false"></button></div></div>';
    const firstSec = blk.querySelector('.v8q-sec'); if (firstSec && firstSec.parentNode) firstSec.parentNode.insertBefore(sec, firstSec); else blk.appendChild(sec);
    const sw = sec.querySelector('#v1TurboSw'); sw.onclick = () => {
      if (!turbo) modal(true, () => applyTurbo(true)); else applyTurbo(false);
    };
    updateTurboUI();
  }
  setInterval(() => { try { injectTurbo(); } catch (e) {} }, 600);
  // 启动时应用已保存的 turbo
  setTimeout(() => { try { if (turbo) { const Q = window.__V8Quality; if (Q) { Q.setAuto(false); Q.setTier && Q.setTier('ultra'); } window.__v1Turbo = true; updateTurboUI(); } } catch (e) {} }, 1500);

  console.log('[v1] house second floor + stairs + bathroom ready');
  window.__V1House = { ready: true, yAt, canWalk, views: v1Views, openBathDoor: () => { bTarget = 1; }, setTurbo: applyTurbo };
  }
  (function wait() { if (window.THREE && window.__ling && window.__ling.AV && window.__V5Room && window.__V5Room.root) { try { init(); } catch (e) { console.warn('[v1] init failed', e); } } else setTimeout(wait, 150); })();
})();
