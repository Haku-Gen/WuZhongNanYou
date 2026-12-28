/* js/v7_ruin.js — v7 重建官方「废弃楼房」3D 场景（不重做官方客厅；保留自建 3D 客厅） */
(function () {
  const T = window.THREE;
  if (!T) return;
  const U = 'models/v7/tex/';
  const BOUNDS = { minX: -4.65, maxX: 4.65, minZ: -3.05, maxZ: 3.35, maxY: 4.35 };
  const ROOM = { x0: -5.2, x1: 5.2, z0: -3.6, z1: 3.9, h: 4.8 };
  let scene = null, renderer = null, av = null, root = null, active = false, built = false;
  let d1 = null, d2 = null, d3 = null, _hl = null, _warm = null, savedLights = null;
  let dust = null, beamMats = [], builtOnce = false;
  const loader = new T.TextureLoader();
  const texCache = {};
  const rnd = (a, b) => a + Math.random() * (b - a);
  const obstacles = [
    { x: -3.55, z: 1.85, r: 0.85 },  // 左侧碎砖堆
    { x: 1.95, z: 0.95, r: 1.15 },   // 翻倒的办公桌
    { x: 3.85, z: -2.25, r: 0.72 },  // 铁桶
    { x: 3.95, z: 2.35, r: 0.95 },   // 木箱堆
    { x: -4.15, z: -2.55, r: 0.95 }, // 破沙发/床垫
    { x: 0.7, z: -2.55, r: 0.78 }    // 坍塌横梁
  ];
  function tex(name, rx, ry) {
    const key = name + '|' + rx + '|' + ry;
    if (texCache[key]) return texCache[key];
    const t = loader.load(U + name, (x) => { x.encoding = T.sRGBEncoding; x.anisotropy = 8; });
    t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1);
    texCache[key] = t; return t;
  }
  const M = (color, rough, metal, extra) => new T.MeshStandardMaterial(Object.assign({ color, roughness: rough == null ? 0.85 : rough, metalness: metal || 0 }, extra || {}));
  function add(mesh, parent, cast, recv) { (parent || root).add(mesh); mesh.castShadow = cast !== false; mesh.receiveShadow = recv !== false; return mesh; }
  function box(w, h, d, m, x, y, z, rx, ry, rz, parent) {
    const g = new T.Mesh(new T.BoxGeometry(w, h, d), m); g.position.set(x || 0, y || 0, z || 0); g.rotation.set(rx || 0, ry || 0, rz || 0); return add(g, parent);
  }
  function cyl(rt, rb, h, m, x, y, z, rx, ry, rz, seg, parent) {
    const g = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 20), m); g.position.set(x || 0, y || 0, z || 0); g.rotation.set(rx || 0, ry || 0, rz || 0); return add(g, parent);
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d'); draw(x, w, h);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  }
  function skyTex() {
    return canvasTex(512, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#c6d5dc'); g.addColorStop(.42, '#e8ece8'); g.addColorStop(.68, '#b7c3c3'); g.addColorStop(1, '#66716d');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      // 远处枯树剪影
      x.strokeStyle = 'rgba(38,44,42,.55)'; x.lineWidth = 3;
      for (let i = 0; i < 9; i++) {
        const bx = i * 62 + (i % 3) * 14, by = h * .78;
        x.beginPath(); x.moveTo(bx, by); x.lineTo(bx + 6, h * .42); x.stroke();
        for (let k = 0; k < 4; k++) { x.beginPath(); x.moveTo(bx + k * 1.5, by - 40 - k * 38); x.lineTo(bx + (k % 2 ? 36 : -30), by - 78 - k * 42); x.stroke(); }
      }
      x.fillStyle = 'rgba(36,40,36,.55)'; x.fillRect(0, h * .78, w, h * .22);
    });
  }
  function shaftTex() {
    return canvasTex(128, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, 'rgba(255,236,205,.85)'); g.addColorStop(.35, 'rgba(255,232,198,.35)'); g.addColorStop(1, 'rgba(255,228,190,0)');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
    });
  }
  function build(avatar) {
    if (built || !avatar) return;
    av = avatar; scene = avatar.scene; renderer = avatar.renderer;
    _hl = avatar.lights.hemi; d1 = avatar.lights.key; d2 = avatar.lights.fill; d3 = avatar.lights.rim; _warm = avatar.lights.warm || null;
    root = new T.Group(); root.name = 'v7_ruin_scene'; scene.add(root);
    root.visible = false;

    const wallM = M(0xd4d4cf, .93, 0, { map: tex('concrete_wall.jpg', 3.4, 2.2) });
    const wallDark = M(0xb9bcb8, .95, 0, { map: tex('concrete_wall.jpg', 2.4, 1.6) });
    const colM = M(0xc4c5c0, .95, 0, { map: tex('concrete_wall.jpg', .55, 5.2) });
    const floorM = M(0xc7c6bf, .9, 0, { map: tex('concrete_floor.jpg', 3.4, 2.6) });
    const ceilM = M(0x8f938f, .96, 0, { map: tex('concrete_wall.jpg', 4.5, 1.8) });
    const greenM = M(0x3c5b50, .82, 0, { map: tex('concrete_wall.jpg', 3.0, .55) });
    const greenDark = M(0x2b443d, .8, 0, { map: tex('concrete_wall.jpg', 2.7, .45) });
    const steelM = M(0xb0a69a, .62, .55, { map: tex('metal_rust.jpg', 1.3, 1.0) });
    const rustM = M(0xb59d86, .78, .35, { map: tex('metal_rust.jpg', 1.8, 1.4) });
    const woodM = M(0x8b725a, .86, 0, { map: tex('wood_walnut.jpg', 1.2, 1.0) });
    const concreteChunk = M(0xbdbeb9, .95, 0, { map: tex('concrete_wall.jpg', .5, .5) });
    const paperM = M(0xe0d8c5, .9, 0, { side: T.DoubleSide });
    const blackM = M(0x141516, .7, .3);
    const pipeM = M(0x5e6564, .55, .65, { map: tex('metal_rust.jpg', .4, 1.0) });

    const W = ROOM.x1 - ROOM.x0, D = ROOM.z1 - ROOM.z0, H = ROOM.h, zc = (ROOM.z0 + ROOM.z1) / 2, xc = (ROOM.x0 + ROOM.x1) / 2;

    // 地面 / 天花 / 四面墙
    const floor = new T.Mesh(new T.PlaneGeometry(W, D), floorM); floor.rotation.x = -Math.PI / 2; floor.position.set(xc, 0, zc); floor.receiveShadow = true; root.add(floor);
    const ceil = new T.Mesh(new T.PlaneGeometry(W, D), ceilM); ceil.rotation.x = Math.PI / 2; ceil.position.set(xc, H, zc); root.add(ceil);
    const backW = new T.Mesh(new T.PlaneGeometry(W, H), wallM); backW.position.set(xc, H / 2, ROOM.z0); root.add(backW);
    const frontW = new T.Mesh(new T.PlaneGeometry(W, H), wallM); frontW.position.set(xc, H / 2, ROOM.z1); frontW.rotation.y = Math.PI; root.add(frontW);
    const rightW = new T.Mesh(new T.PlaneGeometry(D, H), wallDark); rightW.position.set(ROOM.x1, H / 2, zc); rightW.rotation.y = -Math.PI / 2; root.add(rightW);
    const leftW = new T.Mesh(new T.PlaneGeometry(D, H), wallDark); leftW.position.set(ROOM.x0, H / 2, zc); leftW.rotation.y = Math.PI / 2; root.add(leftW);

    // 墙裙绿漆（官方截图里的旧厂房绿色墙裙）
    box(.07, 1.22, D, greenM, ROOM.x0 + .045, .72, zc);
    box(.07, 1.22, D, greenM, ROOM.x1 - .045, .72, zc);
    box(W, 1.22, .07, greenM, xc, .72, ROOM.z0 + .045);
    box(W, 1.22, .07, greenDark, xc, .72, ROOM.z1 - .045);
    box(.09, .09, D, M(0x242d29, .7), ROOM.x0 + .07, 1.35, zc);
    box(.09, .09, D, M(0x242d29, .7), ROOM.x1 - .07, 1.35, zc);

    // 结构柱 & 顶部工字钢横梁 & 管槽
    const colX = [-5.0, -2.5, 0, 2.5, 5.0];
    colX.forEach((x, i) => {
      if (i === 0 || i === colX.length - 1) return;
      box(.46, H, .46, colM, x, H / 2, ROOM.z0 + .25);
      box(.46, H, .46, colM, x, H / 2, ROOM.z1 - .25);
    });
    for (let i = 0; i < 5; i++) {
      const z = ROOM.z0 + .55 + i * ((D - 1.1) / 4);
      box(W, .16, .1, steelM, xc, H - .2, z);         // 梁上翼缘
      box(W, .28, .07, steelM, xc, H - .42, z);       // 梁腹板
      box(W, .16, .1, steelM, xc, H - .64, z);        // 梁下翼缘
      // 斜撑小连接件
      for (let k = 0; k < 4; k++) box(.07, .5, .07, steelM, -4.2 + k * 2.8, H - .62, z + .45, .55, 0, 0);
    }
    // 两侧纵向管道
    cyl(.085, .085, D, pipeM, ROOM.x0 + .16, 4.08, zc, Math.PI / 2, 0, 0, 14);
    cyl(.055, .055, D, pipeM, ROOM.x0 + .28, 3.92, zc, Math.PI / 2, 0, 0, 12);
    for (let z = ROOM.z0 + .6; z < ROOM.z1; z += 1.9) { box(.36, .08, .12, rustM, ROOM.x0 + .21, 4.0, z); }
    // 天花破损残片 + 垂落电线
    box(1.5, .05, .9, ceilM, 1.7, H - .06, 1.3, 0, .3, .12);
    const wireMat = new T.MeshStandardMaterial({ color: 0x161616, roughness: .8 });
    function wire(x0, y0, z0, x1, y1, z1, sag) {
      const mid = new T.Vector3((x0 + x1) / 2, Math.min(y0, y1) - sag, (z0 + z1) / 2);
      const curve = new T.QuadraticBezierCurve3(new T.Vector3(x0, y0, z0), mid, new T.Vector3(x1, y1, z1));
      const tube = new T.Mesh(new T.TubeGeometry(curve, 20, .012, 6, false), wireMat); tube.castShadow = false; root.add(tube);
    }
    wire(-1.4, H - .7, -1.2, -1.0, H - 2.1, -1.0, .25);
    wire(1.1, H - .7, 1.9, 1.4, H - 2.4, 2.1, .45);
    wire(2.6, H - .7, -2.2, 2.3, H - 1.9, -2.0, .3);

    // 左墙大工业窗（真实天空背光 + 锈蚀窗棂 + 破碎玻璃）
    const sky = tex('ruin_outside.jpg', 1, 1);
    const winW = 4.2, winH = 2.35, winZ = -0.25, winY = 3.22;
    const skyPlane = new T.Mesh(new T.PlaneGeometry(winW, winH), new T.MeshBasicMaterial({ map: sky, toneMapped: false }));
    skyPlane.position.set(ROOM.x0 + .08, winY, winZ); skyPlane.rotation.y = Math.PI / 2; root.add(skyPlane);
    const paneM = new T.MeshStandardMaterial({ color: 0x9bb1b8, roughness: .08, metalness: .55, transparent: true, opacity: .22, side: T.DoubleSide });
    for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) {
      if ((i === 1 && j === 2) || (i === 3 && j === 0)) continue; // 破掉的窗格
      const p = new T.Mesh(new T.PlaneGeometry(winW / 4 - .12, winH / 3 - .12), paneM);
      p.position.set(ROOM.x0 + .11, winY - winH / 2 + (j + .5) * winH / 3, winZ - winW / 2 + (i + .5) * winW / 4); p.rotation.y = Math.PI / 2; root.add(p);
    }
    // 窗框 + 细窗棂
    for (let i = 0; i <= 4; i++) {
      const z = winZ - winW / 2 + i * winW / 4;
      box(.12, winH + .14, .075, steelM, ROOM.x0 + .12, winY, z);
    }
    for (let j = 0; j <= 3; j++) {
      const y = winY - winH / 2 + j * winH / 3;
      box(.12, .075, winW + .1, steelM, ROOM.x0 + .12, y, winZ);
    }
    box(.16, .1, winW + .3, wallM, ROOM.x0 + .16, winY - winH / 2 - .08, winZ); // 窗台
    // 右侧/后墙高处小窗 + 天窗破洞
    const smallSky = new T.MeshBasicMaterial({ map: sky, toneMapped: false });
    [[ROOM.x1 - .07, 3.35, -1.9, -Math.PI / 2, 1.1, .85], [ROOM.x1 - .07, 3.35, 1.5, -Math.PI / 2, 1.1, .85]].forEach(([x, y, z, ry, w, h]) => {
      const p = new T.Mesh(new T.PlaneGeometry(w, h), smallSky); p.position.set(x, y, z); p.rotation.y = ry; root.add(p);
      for (let k = -1; k <= 1; k++) box(.06, h + .1, .05, steelM, x - .03, y, z + k * w / 2);
      box(.06, .05, w + .1, steelM, x - .03, y, z); box(.06, .05, w + .1, steelM, x - .03, y - h / 2, z);
    });
    // 后墙两个黑洞门洞
    const doorwayM = M(0x07090a, 1, 0);
    box(.95, 2.15, .05, doorwayM, -1.3, 1.08, ROOM.z0 + .09, 0, 0, 0);
    box(.95, 2.15, .05, doorwayM, 2.2, 1.08, ROOM.z0 + .09, 0, 0, 0);
    box(1.12, .1, .12, steelM, -1.3, 2.2, ROOM.z0 + .14);
    box(.1, 2.2, .12, steelM, -1.82, 1.1, ROOM.z0 + .14); box(.1, 2.2, .12, steelM, -.78, 1.1, ROOM.z0 + .14);
    box(1.12, .1, .12, steelM, 2.2, 2.2, ROOM.z0 + .14);
    box(.1, 2.2, .12, steelM, 1.68, 1.1, ROOM.z0 + .14); box(.1, 2.2, .12, steelM, 2.72, 1.1, ROOM.z0 + .14);

    // 体积光柱（左侧破窗打进来的日光）
    const beamTex = shaftTex();
    for (let k = 0; k < 4; k++) {
      const bm = new T.MeshBasicMaterial({ map: beamTex, transparent: true, opacity: .16, depthWrite: false, side: T.DoubleSide, blending: T.AdditiveBlending, toneMapped: false });
      beamMats.push(bm);
      const beam = new T.Mesh(new T.PlaneGeometry(1.0, 5.8), bm);
      beam.position.set(-1.7 + k * 1.15, 2.1, -0.45 + k * .32);
      beam.rotation.set(-0.18, 0.0, -0.86 + k * .05);
      beam.castShadow = false; beam.receiveShadow = false; root.add(beam);
    }

    // 地面水渍（低粗糙度反光）
    const puddleM = new T.MeshStandardMaterial({ color: 0x0d1417, roughness: .04, metalness: .55, transparent: true, opacity: .42, depthWrite: false });
    [[-1.7, .008, 1.6, .95, .30, .3], [2.0, .008, -1.3, .78, .26, -.5], [.1, .008, 2.6, .58, .22, .15]].forEach(([x, y, z, sx, sz, rot]) => {
      const p = new T.Mesh(new T.CircleGeometry(1, 36), puddleM); p.rotation.x = -Math.PI / 2; p.rotation.z = rot; p.position.set(x, y, z); p.scale.set(sx, sz, 1); p.receiveShadow = true; root.add(p);
    });

    // 废墟瓦砾堆（左侧）
    const chunkGeo = new T.DodecahedronGeometry(.24, 0);
    for (let i = 0; i < 26; i++) {
      const m = new T.Mesh(chunkGeo, concreteChunk);
      const a = rnd(0, Math.PI * 2), r = rnd(0, .95);
      m.position.set(-3.55 + Math.cos(a) * r, rnd(.1, .72) * (1 - r * .5), 1.85 + Math.sin(a) * r * .78);
      m.rotation.set(rnd(0, 3), rnd(0, 3), rnd(0, 3)); m.scale.set(rnd(.5, 1.25), rnd(.45, .95), rnd(.6, 1.2)); add(m);
    }
    // 坍塌横梁（中后）
    box(2.7, .2, .22, steelM, .7, .3, -2.55, 0, .18, .16);
    box(1.2, .16, .2, rustM, -.4, .35, -2.7, 0, -.3, -.22);
    for (let i = 0; i < 9; i++) { const c = new T.Mesh(chunkGeo, concreteChunk); c.position.set(.7 + rnd(-1.2, 1.2), rnd(.08, .32), -2.55 + rnd(-.45, .45)); c.scale.setScalar(rnd(.35, .8)); c.rotation.set(rnd(0, 3), rnd(0, 3), 0); add(c); }

    // 翻倒的办公桌（右中）
    const desk = new T.Group(); desk.position.set(1.95, 0, .95); desk.rotation.set(0, .35, 0); root.add(desk);
    const deskTop = box(1.5, .07, .78, woodM, 0, .78, 0, .08, 0, .36, desk);
    box(.08, .74, .66, rustM, -.62, .38, 0, 0, 0, -.15, desk);
    box(.08, .74, .66, rustM, .62, .38, 0, 0, 0, .28, desk);
    box(.5, .32, .56, woodM, .35, .45, .06, .1, 0, .42, desk); // 歪掉的抽屉柜
    box(.46, .04, .04, steelM, .35, .3, .36, 0, 0, .42, desk);
    // 桌旁散落文件
    for (let i = 0; i < 15; i++) { const p = new T.Mesh(new T.PlaneGeometry(rnd(.16, .26), rnd(.2, .32)), paperM); p.rotation.set(-Math.PI / 2, 0, rnd(0, 6.28)); p.position.set(1.95 + rnd(-1.35, 1.35), .012 + i * .001, .95 + rnd(-1.2, 1.2)); p.receiveShadow = true; root.add(p); }
    // 倒下的办公椅
    const chair = new T.Group(); chair.position.set(2.95, .28, 1.7); chair.rotation.set(.55, .7, .2); root.add(chair);
    box(.5, .09, .5, M(0x2a2e31, .8), 0, 0, 0, 0, 0, 0, chair);
    box(.48, .55, .07, M(0x30363a, .82), 0, .32, -.24, -.15, 0, 0, chair);
    cyl(.035, .035, .32, steelM, 0, -.2, 0, 0, 0, 0, 12, chair);
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; box(.28, .04, .05, blackM, Math.cos(a) * .16, -.36, Math.sin(a) * .16, 0, -a, 0, chair); }

    // 锈铁桶（右后）
    cyl(.34, .36, .92, rustM, 3.85, .46, -2.25, 0, 0, 0, 26);
    cyl(.32, .32, .03, M(0x1a1c1c, .8, .3), 3.85, .92, -2.25, 0, 0, 0, 26);
    cyl(.365, .365, .07, M(0x3e403f, .6, .6), 3.85, .72, -2.25, 0, 0, 0, 26);
    // 木箱堆（右前）
    box(.9, .72, .82, woodM, 3.95, .36, 2.35, 0, .2, 0);
    box(.7, .62, .7, woodM, 3.85, 1.02, 2.3, 0, -.3, .05);
    box(.96, .08, .86, M(0x5c4a3a, .8), 3.95, .74, 2.35, 0, .2, 0);
    // 破旧床垫/沙发（左后）
    box(1.55, .24, .86, M(0x6d655c, .94, 0, { map: tex('fabric_linen.jpg', 1.2, 1) }), -4.05, .15, -2.55, .04, .18, -.08);
    box(1.55, .5, .22, M(0x5d554d, .94, 0, { map: tex('fabric_linen.jpg', 1.2, 1) }), -4.05, .43, -2.93, -.12, .18, 0);
    // 倒下的梯子（后墙）
    const ladder = new T.Group(); ladder.position.set(-2.7, .06, 2.9); ladder.rotation.set(Math.PI / 2 - .08, .2, .45); root.add(ladder);
    box(.06, 2.1, .06, woodM, -.28, 0, 0, 0, 0, 0, ladder); box(.06, 2.1, .06, woodM, .28, 0, 0, 0, 0, 0, ladder);
    for (let k = 0; k < 7; k++) box(.56, .05, .05, woodM, 0, -.9 + k * .3, 0, 0, 0, 0, ladder);
    // 碎玻璃片散落窗下
    const glassM = new T.MeshStandardMaterial({ color: 0xa9c3c9, roughness: .05, metalness: .3, transparent: true, opacity: .55, side: T.DoubleSide });
    for (let i = 0; i < 18; i++) {
      const sh = new T.Mesh(new T.CircleGeometry(rnd(.06, .16), 3), glassM); sh.rotation.set(-Math.PI / 2, 0, rnd(0, 6)); sh.position.set(ROOM.x0 + rnd(.5, 2.2), .014, winZ + rnd(-2.1, 2.1)); root.add(sh);
    }
    // 尘埃粒子
    const N = 520, pos = new Float32Array(N * 3), seed = new Float32Array(N);
    for (let i = 0; i < N; i++) { pos[i * 3] = rnd(ROOM.x0 + .4, ROOM.x1 - .4); pos[i * 3 + 1] = rnd(.2, H - .3); pos[i * 3 + 2] = rnd(ROOM.z0 + .4, ROOM.z1 - .4); seed[i] = rnd(0, 100); }
    const dg = new T.BufferGeometry(); dg.setAttribute('position', new T.BufferAttribute(pos, 3));
    const dtex = canvasTex(64, 64, (x, w, h) => { const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,240,215,.9)'); g.addColorStop(1, 'rgba(255,240,215,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); });
    dust = new T.Points(dg, new T.PointsMaterial({ map: dtex, size: .045, transparent: true, opacity: .55, depthWrite: false, blending: T.AdditiveBlending, color: 0xffe7c4 }));
    dust.userData.seed = seed; dust.frustumCulled = false; root.add(dust);

    window.__V7Ruin = {
      ready: true, get active() { return active; }, activate, deactivate, canWalk, root, bounds: BOUNDS,
      views: {
        pano: { target: [0, 1.48, -0.55], theta: 0.12, phi: 1.38, radius: 4.15, fov: 60 },
        pano2: { target: [0.25, 1.42, -0.45], theta: -0.42, phi: 1.38, radius: 4.1, fov: 58 },
        door: { target: [1.75, 1.3, 0.65], theta: 0.28, phi: 1.43, radius: 2.9, fov: 48 },
        window: { target: [-4.6, 2.5, -0.3], theta: 1.35, phi: 1.45, radius: 4.0, fov: 48 },
        debris: { target: [-3.1, 0.55, 1.45], theta: 2.05, phi: 1.30, radius: 2.65, fov: 46 },
        desk: { target: [1.9, 0.75, 1.0], theta: 2.45, phi: 1.22, radius: 2.7, fov: 46 }
      }
    };
    built = true;
    console.log('[v7] ruin scene built');
  }
  function setupLights() {
    scene.background = new T.Color(0x1d2124);
    scene.fog = new T.Fog(0x2c3132, 7.5, 24);
    renderer.toneMapping = T.ACESFilmicToneMapping; renderer.toneMappingExposure = .98;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFSoftShadowMap;
    if (_hl) { _hl.color.set(0xb8cbd6); _hl.groundColor.set(0x3a3530); _hl.intensity = .58; }
    if (d1) { d1.color.set(0xffe0b8); d1.intensity = 1.75; d1.position.set(-5.2, 5.2, -1.6); }
    if (d2) { d2.color.set(0x8faab4); d2.intensity = .28; d2.position.set(3.5, 2.5, 2.5); }
    if (d3) { d3.color.set(0xffe8cc); d3.intensity = .12; d3.position.set(1.0, 2.2, 3.0); }
    if (_warm) _warm.intensity = 0;
  }
  function activate() {
    const L = window.__ling; if (!L || !L.AV) return;
    if (!built) build(L.AV);
    if (!root || active) return;
    active = true; root.visible = true;
    setupLights();
    if (window.__V5Room && window.__V5Room.ready) window.__V5Room.deactivate();
    // 隐藏旧版 2D 背景纹理，避免盖住 3D 废墟
    try { if (scene._v5Bg2d) { if (scene.background === scene._v5Bg2d.tex) scene.background = new T.Color(0x1d2124); } } catch (e) {}
  }
  function deactivate() {
    if (root) root.visible = false;
    active = false;
  }
  function canWalk(x, z) {
    if (x < BOUNDS.minX || x > BOUNDS.maxX || z < BOUNDS.minZ || z > BOUNDS.maxZ) return false;
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i], dx = x - o.x, dz = z - o.z;
      if (dx * dx + dz * dz < o.r * o.r) return false;
    }
    return true;
  }
  // 体积光闪烁 + 尘埃缓慢漂浮
  let t0 = performance.now();
  function anim(now) {
    requestAnimationFrame(anim);
    if (!active || !root) return;
    const t = (now - t0) / 1000;
    for (let i = 0; i < beamMats.length; i++) beamMats[i].opacity = .13 + Math.sin(t * .55 + i * 1.3) * .035 + Math.sin(t * 1.7 + i * 2.1) * .012;
    if (dust) {
      const pos = dust.geometry.attributes.position, seed = dust.userData.seed;
      for (let i = 0; i < pos.count; i++) {
        const s = seed[i];
        let y = pos.getY(i) + (0.0007 + (i % 5) * 0.00018);
        if (y > ROOM.h - .2) y = .2;
        pos.setY(i, y);
        pos.setX(i, pos.getX(i) + Math.sin(t * .35 + s) * 0.00035);
        pos.setZ(i, pos.getZ(i) + Math.cos(t * .28 + s * 1.7) * 0.0003);
      }
      pos.needsUpdate = true;
    }
  }
  requestAnimationFrame(anim);
  // 未激活前先暴露占位接口，v5_boot 可引用
  window.__V7Ruin = window.__V7Ruin || { ready: false, active: false, activate, deactivate, canWalk, bounds: BOUNDS, views: {} };
})();
