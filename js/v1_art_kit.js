/* js/v1_art_kit.js — v1.1 贴图美术资源库（半写实 CG 质感，全部程序化高清贴图 + 官方叶片贴图）
   被 v1_school.js / v8_street.js / v1_house.js 复用 */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T || window.__V11Art) return;
  const rnd = (a, b) => a + Math.random() * (b - a);
  const pick = (arr) => arr[(Math.random() * arr.length) | 0];

  function ctex(w, h, draw, rx, ry, opt) {
    const c = document.createElement('canvas'); c.width = w; c.height = h;
    const x = c.getContext('2d'); draw(x, w, h, c);
    const t = new T.CanvasTexture(c);
    t.encoding = T.sRGBEncoding; t.anisotropy = 8;
    t.wrapS = t.wrapT = (opt && opt.clamp) ? T.ClampToEdgeWrapping : T.RepeatWrapping;
    t.repeat.set(rx || 1, ry || 1);
    if (!(opt && opt.noMip === false)) t.generateMipmaps = true;
    return t;
  }
  function grain(x, w, h, n, fn) { for (let i = 0; i < n; i++) { const d = fn(); x.fillStyle = d[0]; x.fillRect(d[1] * w, d[2] * h, d[3], d[4]); } }

  // ---------- 木纹（可平铺） ----------
  function makeWood(base, dark, light, plank, rx, ry) {
    return ctex(512, 512, (x, w, h) => {
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      if (plank) {
        const rows = 8;
        for (let r = 0; r < rows; r++) {
          const y0 = r * h / rows, ph = h / rows;
          const shade = r % 3 === 0 ? .06 : (r % 3 === 1 ? -.04 : .02);
          x.fillStyle = shade > 0 ? `rgba(255,236,205,${shade})` : `rgba(40,22,8,${-shade})`;
          x.fillRect(0, y0, w, ph);
          // 错缝
          const seam = (r % 2) * w * .5 + rnd(-40, 40);
          x.fillStyle = 'rgba(38,22,10,.42)'; x.fillRect(0, y0, w, 2.2);
          x.fillStyle = 'rgba(42,25,12,.35)'; x.fillRect(((seam % w) + w) % w, y0, 2.2, ph);
          x.fillStyle = 'rgba(255,240,215,.16)'; x.fillRect(0, y0 + 2.2, w, 1.2);
        }
      } else {
        for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(40,22,8,.10)'; x.fillRect(0, i * h / 12, w, 1.2); }
      }
      // 木纹丝
      for (let i = 0; i < 900; i++) {
        const y = Math.random() * h, sx = Math.random() * w, len = rnd(30, 160);
        x.strokeStyle = Math.random() < .55 ? `rgba(55,30,12,${rnd(.035, .11)})` : `rgba(255,225,185,${rnd(.02, .07)})`;
        x.lineWidth = rnd(.5, 1.4); x.beginPath(); x.moveTo(sx, y);
        x.bezierCurveTo(sx + len * .33, y + rnd(-3, 3), sx + len * .66, y + rnd(-3, 3), sx + len, y + rnd(-2, 2)); x.stroke();
      }
      // 木节
      for (let i = 0; i < 3; i++) { const kx = rnd(20, w - 20), ky = rnd(20, h - 20); for (let r = 8; r > 0; r--) { x.strokeStyle = `rgba(50,28,10,${.07 + (8 - r) * .012})`; x.lineWidth = 1.1; x.beginPath(); x.ellipse(kx, ky, r * 2.1, r * .95, .2, 0, 7); x.stroke(); } }
      // 柔光高光带
      const g = x.createLinearGradient(0, 0, w, h); g.addColorStop(0, 'rgba(255,240,215,.10)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(30,18,8,.08)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    }, rx || 1, ry || 1);
  }

  // ---------- 墙面灰泥 ----------
  function makePlaster(base, tint, rx, ry, lines) {
    return ctex(512, 512, (x, w, h) => {
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(255,255,255,.10)'); g.addColorStop(.55, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(90,72,48,.08)'); x.fillStyle = g; x.fillRect(0, 0, w, h);
      grain(x, w, h, 12000, () => [`rgba(${Math.random() < .5 ? 255 : 110},${Math.random() < .5 ? 248 : 96},${Math.random() < .5 ? 232 : 78},${rnd(.015, .045)})`, Math.random(), Math.random(), rnd(1, 3), rnd(1, 3)]);
      // 大块柔和斑驳
      for (let i = 0; i < 14; i++) { const cx = rnd(0, w), cy = rnd(0, h), r = rnd(40, 110); const rg = x.createRadialGradient(cx, cy, 0, cx, cy, r); rg.addColorStop(0, tint || 'rgba(190,165,125,.07)'); rg.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = rg; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
      if (lines) { for (let i = 0; i < lines; i++) { x.fillStyle = 'rgba(60,45,30,.10)'; x.fillRect(0, i * h / lines, w, 1.4); x.fillStyle = 'rgba(255,250,240,.16)'; x.fillRect(0, i * h / lines + 1.4, w, 1); } }
    }, rx || 1, ry || 1);
  }

  // ---------- 石材 / 混凝土 ----------
  function makeStone(base, rx, ry, brick) {
    return ctex(512, 512, (x, w, h) => {
      x.fillStyle = base; x.fillRect(0, 0, w, h);
      if (brick) {
        const rows = 8, cols = 4;
        for (let r = 0; r < rows; r++) for (let c = 0; c < cols + 1; c++) {
          const ox = (r % 2) ? -w / cols / 2 : 0, bw = w / cols, bh = h / rows;
          const l = rnd(-8, 8); x.fillStyle = `rgba(${l > 0 ? 255 : 20},${l > 0 ? 245 : 18},${l > 0 ? 225 : 14},${Math.abs(l) / 100})`;
          x.fillRect(ox + c * bw + 2, r * bh + 2, bw - 4, bh - 4);
          x.fillStyle = 'rgba(55,48,38,.35)'; x.fillRect(ox + c * bw, r * bh, 2.4, bh); x.fillRect(ox + c * bw, r * bh + bh - 2, bw, 2);
        }
      }
      grain(x, w, h, 7000, () => [`rgba(${Math.random() < .5 ? 240 : 40},${Math.random() < .5 ? 235 : 38},${Math.random() < .5 ? 225 : 34},${rnd(.02, .08)})`, Math.random(), Math.random(), rnd(1, 3), rnd(1, 3)]);
    }, rx || 1, ry || 1);
  }

  // ---------- 草地（可平铺，细腻半写实） ----------
  function makeGrass(rx, ry, base) {
    return ctex(512, 512, (x, w, h) => {
      x.fillStyle = base || '#6f9a55'; x.fillRect(0, 0, w, h);
      for (let i = 0; i < 8; i++) { const cx = rnd(0, w), cy = rnd(0, h), r = rnd(60, 150); const g = x.createRadialGradient(cx, cy, 0, cx, cy, r); g.addColorStop(0, pick(['rgba(120,160,84,.28)', 'rgba(78,118,62,.28)', 'rgba(146,180,102,.22)', 'rgba(92,132,72,.24)'])); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(cx - r, cy - r, r * 2, r * 2); }
      for (let i = 0; i < 9000; i++) {
        const gx = Math.random() * w, gy = Math.random() * h, len = rnd(3, 8);
        x.strokeStyle = pick([`rgba(60,95,45,${rnd(.14, .34)})`, `rgba(130,170,88,${rnd(.14, .34)})`, `rgba(96,140,68,${rnd(.16, .32)})`, `rgba(160,192,108,${rnd(.1, .24)})`]);
        x.lineWidth = rnd(.7, 1.4); x.beginPath(); x.moveTo(gx, gy); x.lineTo(gx + rnd(-2, 2), gy - len); x.stroke();
      }
      for (let i = 0; i < 70; i++) { const fx = Math.random() * w, fy = Math.random() * h; x.fillStyle = pick(['rgba(255,248,220,.65)', 'rgba(255,224,236,.6)', 'rgba(250,240,170,.55)']); x.beginPath(); x.arc(fx, fy, rnd(.8, 1.9), 0, 7); x.fill(); }
    }, rx || 1, ry || 1);
  }

  // ---------- 地面柔和投影（blob shadow） ----------
  const blobTex = ctex(128, 128, (x, w, h) => { x.clearRect(0, 0, w, h); const g = x.createRadialGradient(64, 64, 2, 64, 64, 62); g.addColorStop(0, 'rgba(0,0,0,.62)'); g.addColorStop(.55, 'rgba(0,0,0,.28)'); g.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); }, 1, 1, { clamp: true });
  const blobMat = new T.MeshBasicMaterial({ map: blobTex, transparent: true, opacity: .5, depthWrite: false, toneMapped: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  function blobShadow(parent, w, d, x, y, z, op) {
    const m = new T.Mesh(new T.PlaneGeometry(w, d || w), op != null ? blobMat.clone() : blobMat);
    if (op != null) m.material.opacity = op;
    m.rotation.x = -Math.PI / 2; m.position.set(x, y == null ? 0.012 : y, z); m.renderOrder = 1; parent.add(m); return m;
  }

  // ---------- 官方叶片贴图 ----------
  const LOAD = new T.TextureLoader();
  function loadLeaf(name, rx, ry) {
    const t = LOAD.load('models/official/tex/' + name, (x) => { x.encoding = T.sRGBEncoding; x.anisotropy = 8; x.wrapS = x.wrapT = T.RepeatWrapping; x.repeat.set(rx || 1, ry || 1); });
    t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t;
  }
  const leafTex = { sakura: loadLeaf('v1_sakura_leaf.png'), bark: loadLeaf('v1_bark.png', 1, 2.4), pine: loadLeaf('v1_pine_leaf.png'), bush: loadLeaf('v1_bush_leaf.png') };

  // ---------- 常用材质工厂 ----------
  const tex = {
    woodFloor: makeWood('#b88756', '#6e4727', '#d7ab78', true, 5, 5),
    woodFloorLight: makeWood('#cfa171', '#8a5d37', '#e8c394', true, 5, 5),
    wood: makeWood('#b9895a', '#7a5331', '#dcb387', false, 1, 1),
    woodDark: makeWood('#7c5638', '#452c18', '#a57a52', false, 1, 1),
    woodWalnut: makeWood('#5a3d2a', '#2f1d10', '#86font'.replace('font', '5b40'), false, 1, 1),
    plasterCream: makePlaster('#ece2cf', 'rgba(170,145,108,.08)', 3, 2, 0),
    plasterWarm: makePlaster('#e6d8bf', 'rgba(160,132,96,.08)', 3, 2, 0),
    plasterWhite: makePlaster('#f1ede4', 'rgba(150,142,126,.06)', 3, 2, 0),
    wallPanel: ctex(512, 512, (x, w, h) => { x.fillStyle = '#e9dfce'; x.fillRect(0, 0, w, h); grain(x, w, h, 8000, () => [`rgba(${Math.random() < .5 ? 255 : 100},${Math.random() < .5 ? 248 : 88},${Math.random() < .5 ? 235 : 72},${rnd(.015, .04)})`, Math.random(), Math.random(), rnd(1, 3), rnd(1, 3)]); for (let i = 0; i < 2; i++) for (let j = 0; j < 2; j++) { const px = 16 + i * (w / 2), py = 16 + j * (h / 2), pw = w / 2 - 32, ph = h / 2 - 32; x.strokeStyle = 'rgba(120,96,66,.28)'; x.lineWidth = 3; x.strokeRect(px, py, pw, ph); x.strokeStyle = 'rgba(255,250,238,.5)'; x.lineWidth = 1.5; x.strokeRect(px + 4, py + 4, pw - 8, ph - 8); } }, 2, 1),
    stone: makeStone('#b7b0a2', 3, 3, false),
    stoneBrick: makeStone('#aca394', 3, 6, true),
    concrete: makeStone('#cfc9bc', 3, 3, false),
    grass: makeGrass(8, 6, '#6f9a55'),
    grassFar: makeGrass(16, 16, '#7da265'),
    fabricCream: ctex(256, 256, (x, w, h) => { x.fillStyle = '#e9dcc8'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4200; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(255,250,235,.25)' : 'rgba(150,128,100,.14)'; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 2.2), rnd(1, 4)); } for (let i = 0; i < w; i += 4) { x.fillStyle = 'rgba(120,100,78,.05)'; x.fillRect(i, 0, 1, h); } }, 2, 2),
    fabricBlue: ctex(256, 256, (x, w, h) => { x.fillStyle = '#8ba4c2'; x.fillRect(0, 0, w, h); for (let i = 0; i < 4200; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(232,242,255,.22)' : 'rgba(64,86,116,.16)'; x.fillRect(Math.random() * w, Math.random() * h, rnd(1, 2.2), rnd(1, 4)); } for (let i = 0; i < h; i += 5) { x.fillStyle = 'rgba(60,80,110,.06)'; x.fillRect(0, i, w, 1); } }, 2, 2),
    rug: ctex(256, 256, (x, w, h) => { x.fillStyle = '#d9c7ae'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(150,120,86,.55)'; x.lineWidth = 8; x.strokeRect(20, 20, w - 40, h - 40); x.strokeStyle = 'rgba(255,248,232,.6)'; x.lineWidth = 3; x.strokeRect(32, 32, w - 64, h - 64); for (let i = 0; i < 2400; i++) { x.fillStyle = Math.random() < .5 ? 'rgba(255,248,232,.14)' : 'rgba(120,94,66,.12)'; x.fillRect(Math.random() * w, Math.random() * h, 2, 5); } }, 1, 1),
    tileWhite: ctex(512, 512, (x, w, h) => { x.fillStyle = '#dfe9e7'; x.fillRect(0, 0, w, h); const n = 4; for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) { const g = x.createLinearGradient(c * 128, r * 128, c * 128 + 128, r * 128 + 128); g.addColorStop(0, `hsl(180,${rnd(7, 13)}%,${rnd(84, 91)}%)`); g.addColorStop(1, `hsl(180,${rnd(6, 12)}%,${rnd(76, 84)}%)`); x.fillStyle = g; x.fillRect(c * 128 + 2, r * 128 + 2, 124, 124); x.fillStyle = 'rgba(255,255,255,.35)'; x.fillRect(c * 128 + 6, r * 128 + 6, 116, 3); } x.strokeStyle = 'rgba(120,142,146,.55)'; x.lineWidth = 3; for (let i = 0; i <= n; i++) { x.beginPath(); x.moveTo(i * 128, 0); x.lineTo(i * 128, h); x.stroke(); x.beginPath(); x.moveTo(0, i * 128); x.lineTo(w, i * 128); x.stroke(); } }, 4, 4),
  };

  // 修正 woodWalnut 颜色（避免字符串拼接歧义）
  tex.woodWalnut = makeWood('#5a3d2a', '#2f1d10', '#855b40', false, 1, 1);

  const mat = {
    woodFloor: () => new T.MeshStandardMaterial({ map: tex.woodFloor, roughness: .46, metalness: .02 }),
    woodFloorLight: () => new T.MeshStandardMaterial({ map: tex.woodFloorLight, roughness: .5, metalness: .02 }),
    wood: () => new T.MeshStandardMaterial({ map: tex.wood, roughness: .58, metalness: .02 }),
    woodDark: () => new T.MeshStandardMaterial({ map: tex.woodDark, roughness: .6, metalness: .02 }),
    plasterCream: () => new T.MeshStandardMaterial({ map: tex.plasterCream, roughness: .94, metalness: 0 }),
    plasterWhite: () => new T.MeshStandardMaterial({ map: tex.plasterWhite, roughness: .95, metalness: 0 }),
    wallPanel: () => new T.MeshStandardMaterial({ map: tex.wallPanel, roughness: .9, metalness: 0 }),
    stone: () => new T.MeshStandardMaterial({ map: tex.stone, roughness: .9, metalness: 0 }),
    concrete: () => new T.MeshStandardMaterial({ map: tex.concrete, roughness: .9, metalness: 0 }),
    tileWhite: () => new T.MeshStandardMaterial({ map: tex.tileWhite, roughness: .32, metalness: .04 }),
    fabricCream: () => new T.MeshStandardMaterial({ map: tex.fabricCream, roughness: .96, metalness: 0 }),
    fabricBlue: () => new T.MeshStandardMaterial({ map: tex.fabricBlue, roughness: .96, metalness: 0 }),
    rug: () => new T.MeshStandardMaterial({ map: tex.rug, roughness: .98, metalness: 0 }),
    leafSakura: (opts) => new T.MeshStandardMaterial(Object.assign({ map: leafTex.sakura, transparent: true, alphaTest: .32, side: T.DoubleSide, roughness: .86, metalness: 0, depthWrite: true, color: 0xffffff }, opts || {})),
    leafPine: (opts) => new T.MeshStandardMaterial(Object.assign({ map: leafTex.pine, transparent: true, alphaTest: .3, side: T.DoubleSide, roughness: .88, metalness: 0, depthWrite: true }, opts || {})),
    leafBush: (opts) => new T.MeshStandardMaterial(Object.assign({ map: leafTex.bush, transparent: true, alphaTest: .3, side: T.DoubleSide, roughness: .88, metalness: 0, depthWrite: true }, opts || {})),
    bark: () => new T.MeshStandardMaterial({ map: leafTex.bark, roughness: .92, metalness: 0 }),
  };

  function makeCanvasTexShadowless(canvas) { /* helper placeholder */ }


  // ---------- 远景世界全景（天空 / 层叠远山 / 城镇 / 樱花林 / 草坡） ----------
  function worldPano(opts) {
    const o = opts || {};
    return ctex(2048, 512, (x, w, h) => {
      const g = x.createLinearGradient(0, 0, 0, h);
      g.addColorStop(0, '#5b9adf'); g.addColorStop(.26, '#93c5ee'); g.addColorStop(.42, '#d3e9f7'); g.addColorStop(.495, '#f4eedc'); g.addColorStop(.505, '#a8c98a'); g.addColorStop(1, '#7ca263');
      x.fillStyle = g; x.fillRect(0, 0, w, h);
      // 柔和云团（带底影）
      function cloud(cx, cy, s, alpha) {
        for (let layer = 0; layer < 2; layer++) {
          x.fillStyle = layer === 0 ? `rgba(168,192,218,${(alpha * .42).toFixed(3)})` : `rgba(255,255,255,${alpha.toFixed(3)})`;
          const off = layer === 0 ? 9 * s : 0;
          for (let j = 0; j < 7; j++) { const px = cx + (j - 3) * 33 * s, py = cy + Math.sin(j * 1.7 + cx * .01) * 11 * s + off; x.beginPath(); x.ellipse(px, py, 44 * s, 21 * s + (j % 2) * 6 * s, 0, 0, 7); x.fill(); }
          x.beginPath(); x.ellipse(cx, cy + 13 * s + off, 122 * s, 23 * s, 0, 0, 7); x.fill();
        }
      }
      for (let i = 0; i < 11; i++) cloud(rnd(0, w), 38 + rnd(0, 128), rnd(.75, 1.55), rnd(.5, .85));
      function ridge(baseY, amp, color, seed) {
        x.fillStyle = color; x.beginPath(); x.moveTo(0, h); x.lineTo(0, baseY);
        for (let i = 0; i <= 72; i++) { const xx = i * w / 72; const yy = baseY - Math.sin(i * .31 + seed) * amp - Math.sin(i * .83 + seed * 2.1) * amp * .45; x.lineTo(xx, yy); }
        x.lineTo(w, h); x.fill();
      }
      ridge(246, 36, 'rgba(132,166,197,.62)', 1.2); ridge(267, 26, 'rgba(118,155,172,.56)', 3.1); ridge(287, 18, 'rgba(106,145,122,.62)', 5.2);
      // 中景城镇屋顶
      for (let i = 0; i < 28; i++) { const bx = i * 76 + rnd(-16, 16), by = 286 + (i % 3) * 5, bw = rnd(38, 72), bh = rnd(15, 29); x.fillStyle = ['#e7d8bf', '#dccbb4', '#cdbda5'][i % 3]; x.fillRect(bx, by, bw, bh); x.fillStyle = i % 2 ? '#8a705d' : '#74605a'; x.beginPath(); x.moveTo(bx - 5, by); x.lineTo(bx + bw / 2, by - bh * .55); x.lineTo(bx + bw + 5, by); x.fill(); x.fillStyle = 'rgba(255,232,176,.55)'; for (let k = 0; k < 3; k++) x.fillRect(bx + 8 + k * bw * .28, by + 8, 7, 7); }
      // 樱花林带
      for (let i = 0; i < 130; i++) {
        const cx = (i / 130) * w + rnd(-10, 10), cy = 292 + (i % 5) * 6 + rnd(-4, 4), r = rnd(15, 29);
        x.fillStyle = i % 3 === 0 ? '#ea9dbb' : (i % 3 === 1 ? '#f1b3ca' : '#f6c6d7');
        x.beginPath(); x.arc(cx + 4, cy + 5, r, 0, 7); x.fill();
        x.fillStyle = i % 3 === 0 ? '#f6c6d7' : '#fbe2ea';
        x.beginPath(); x.arc(cx - 2, cy - 2, r * .82, 0, 7); x.fill();
        x.fillStyle = 'rgba(255,240,246,.55)'; x.beginPath(); x.arc(cx - r * .3, cy - r * .35, r * .4, 0, 7); x.fill();
        // 深色树干/枝影
        x.strokeStyle = 'rgba(92,64,48,.45)'; x.lineWidth = 2; x.beginPath(); x.moveTo(cx, cy + r * .6); x.lineTo(cx + 2, cy + r + 20); x.stroke();
      }
      // 草坡
      ridge(322, 9, 'rgba(108,146,90,.96)', 8.2);
      for (let i = 0; i < 48; i++) { const cx = rnd(0, w), cy = 348 + rnd(0, 120); x.fillStyle = `rgba(70,110,60,${rnd(.08, .22).toFixed(3)})`; x.beginPath(); x.ellipse(cx, cy, rnd(22, 52), rnd(6, 13), 0, 0, 7); x.fill(); }
      x.fillStyle = 'rgba(255,255,255,.09)'; x.fillRect(0, 0, w, 170);
    }, 1, 1, { clamp: true });
  }

  // ---------- 柔和投影光斑（用于树/家具下的接触阴影） ----------
  window.__V11Art = {
    ctex, grain, rnd, pick, tex, mat, leafTex, blobShadow, blobMat, worldPano,
    canvasTexture: (c, rx, ry, clamp) => { const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = clamp ? T.ClampToEdgeWrapping : T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t; }
  };
  console.log('[v1.1] art kit ready');
})();
