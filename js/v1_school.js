/* js/v1_school.js — v1.0 新增关卡：教室 + 操场（贴图材质为主，可步行，可陈设编辑） */
(function () {
  'use strict';
  const T = window.THREE, API = window.__ling;
  if (!T || !API) return;
  const av = API.AV, scene = av.scene;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const M = (c, r, m, e) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r == null ? .88 : r, metalness: m || 0 }, e || {}));
  const B = (g, w, h, d, mat, x, y, z, cast) => { const o = new T.Mesh(new T.BoxGeometry(w, h, d), mat); o.position.set(x, y, z); o.castShadow = cast !== false; o.receiveShadow = true; g.add(o); return o; };
  const C = (g, rt, rb, h, mat, x, y, z, seg) => { const o = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 12), mat); o.position.set(x, y, z); o.castShadow = true; o.receiveShadow = true; g.add(o); return o; };
  function ctex(w, h, draw, rx, ry) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; t.wrapS = t.wrapT = T.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); return t; }
  function plane(g, w, h, mat, x, y, z, rx, ry) { const m = new T.Mesh(new T.PlaneGeometry(w, h), mat); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; m.receiveShadow = true; g.add(m); return m; }

  // ---------- 贴图 ----------
  const woodT = ctex(256, 256, (x, w, h) => { x.fillStyle = '#c99963'; x.fillRect(0, 0, w, h); for (let i = 0; i < 12; i++) { x.fillStyle = 'rgba(110,70,35,.16)'; x.fillRect(0, i * 21.3, w, 1.5); } for (let i = 0; i < 30; i++) { x.strokeStyle = 'rgba(110,75,40,' + (.05 + Math.random() * .12) + ')'; x.beginPath(); const y = Math.random() * h; x.moveTo(0, y); x.lineTo(w, y + Math.random() * 8 - 4); x.stroke(); } }, 6, 4);
  const wallT = ctex(256, 256, (x, w, h) => { x.fillStyle = '#efe7d6'; x.fillRect(0, 0, w, h); x.fillStyle = '#d9c7a5'; x.fillRect(0, 196, w, 60); x.fillStyle = 'rgba(120,95,65,.18)'; x.fillRect(0, 194, w, 4); }, 4, 1.5);
  const boardT = ctex(1024, 420, (x, w, h) => { x.fillStyle = '#2f4b3d'; x.fillRect(0, 0, w, h); x.strokeStyle = 'rgba(255,255,255,.08)'; x.lineWidth = 2; for (let i = 0; i < 24; i++) { x.beginPath(); x.moveTo(Math.random() * w, 0); x.lineTo(Math.random() * w, h); x.stroke(); } x.fillStyle = '#f2f4ea'; x.font = 'bold 74px "KaiTi","STKaiti",serif'; x.textAlign = 'center'; x.fillText('欢迎来到巳泷学园', w / 2, 116); x.font = '46px "KaiTi","STKaiti",serif'; x.fillText('日式校园 · 教室 2-A', w / 2, 196); x.font = '30px "KaiTi",serif'; x.fillText('今日值日：樱花清扫   ·   放学时间 17:30', w / 2, 268); x.strokeStyle = 'rgba(255,255,255,.6)'; x.lineWidth = 3; x.beginPath(); x.moveTo(70, 310); x.lineTo(430, 310); x.stroke(); x.fillText('今日目标：① 认真上课 ② 操场慢跑 ③ 参观神社', w / 2, 362); });
  const winT = ctex(256, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#87bdf0'); g.addColorStop(.6, '#d9eefc'); g.addColorStop(.66, '#a8cf8a'); g.addColorStop(1, '#77ab60'); x.fillStyle = g; x.fillRect(0, 0, w, h); for (let i = 0; i < 10; i++) { x.fillStyle = 'rgba(255,184,210,.85)'; x.beginPath(); x.arc(Math.random() * w, 88 + Math.random() * 54, 14 + Math.random() * 20, 0, 7); x.fill(); } x.fillStyle = 'rgba(255,255,255,.28)'; x.beginPath(); x.moveTo(0, 0); x.lineTo(120, 0); x.lineTo(30, h); x.lineTo(0, h); x.fill(); });
  const grassT = ctex(256, 256, (x, w, h) => { x.fillStyle = '#7fae62'; x.fillRect(0, 0, w, h); for (let i = 0; i < 1400; i++) { x.fillStyle = Math.random() > .5 ? 'rgba(105,155,80,.5)' : 'rgba(150,190,110,.45)'; x.fillRect(Math.random() * w, Math.random() * h, 2, 5 + Math.random() * 4); } }, 16, 12);
  const trackT = ctex(512, 128, (x, w, h) => { x.fillStyle = '#c56a4c'; x.fillRect(0, 0, w, h); x.fillStyle = 'rgba(120,55,35,.35)'; x.fillRect(0, 0, w, 3); x.fillRect(0, h - 3, w, 3); x.strokeStyle = 'rgba(255,255,255,.85)'; x.lineWidth = 3; x.setLineDash([26, 20]); x.beginPath(); x.moveTo(0, h / 2); x.lineTo(w, h / 2); x.stroke(); x.setLineDash([]); x.fillStyle = 'rgba(255,255,255,.9)'; x.font = 'bold 20px sans-serif'; x.fillText('1  2  3  4', 30, h - 16); }, 10, 1);
  const facadeT = ctex(1024, 384, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#f4ead7'); g.addColorStop(1, '#e2d2b6'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#c9b48f'; x.fillRect(0, 300, w, 84); x.fillStyle = '#8f8069'; x.fillRect(0, 0, w, 26); for (let r = 0; r < 2; r++) for (let c = 0; c < 9; c++) { const wx = 44 + c * 108, wy = 62 + r * 116; x.fillStyle = '#6d86a3'; x.fillRect(wx, wy, 70, 82); x.fillStyle = 'rgba(200,230,250,.65)'; x.fillRect(wx + 5, wy + 5, 26, 34); x.strokeStyle = '#f7f2e7'; x.lineWidth = 5; x.strokeRect(wx, wy, 70, 82); x.beginPath(); x.moveTo(wx + 35, wy); x.lineTo(wx + 35, wy + 82); x.moveTo(wx, wy + 41); x.lineTo(wx + 70, wy + 41); x.stroke(); } x.fillStyle = '#8a6a4a'; x.fillRect(w / 2 - 46, 262, 92, 122); x.fillStyle = '#f5efe3'; x.font = 'bold 26px sans-serif'; x.textAlign = 'center'; x.fillText('巳泷学园', w / 2, 52); }, 1, 1);
  const leafT = ctex(256, 256, (x, w, h) => { x.clearRect(0, 0, w, h); for (let i = 0; i < 90; i++) { const cx = 40 + Math.random() * 176, cy = 30 + Math.random() * 170, r = 10 + Math.random() * 22; x.fillStyle = ['rgba(255,183,209,.95)', 'rgba(255,205,224,.95)', 'rgba(244,150,186,.92)', 'rgba(255,225,236,.9)'][i % 4]; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); } for (let i = 0; i < 20; i++) { x.strokeStyle = 'rgba(130,85,60,.55)'; x.lineWidth = 2; x.beginPath(); x.moveTo(128, 220); x.lineTo(50 + Math.random() * 156, 40 + Math.random() * 130); x.stroke(); } });
  const leafMat = new T.MeshStandardMaterial({ map: leafT, transparent: true, alphaTest: .25, side: T.DoubleSide, roughness: .9, depthWrite: false });
  const barkM = M(0x7b5a41, .95), woodM = M(0xffffff, .62, .02, { map: woodT }), darkWoodM = M(0x7d5a3e, .68), metalM = M(0x3a3f47, .45, .6), whiteM = M(0xf6f6f2, .6), glassM = new T.MeshStandardMaterial({ color: 0xd4ebff, transparent: true, opacity: .16, roughness: .06, metalness: .05, side: T.DoubleSide, depthWrite: false });
  const panoT = ctex(2048, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#79b9f0'); g.addColorStop(.34, '#bfe2fb'); g.addColorStop(.50, '#e8f4fb'); g.addColorStop(.52, '#a8cf8b'); g.addColorStop(1, '#7eae63'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let i = 0; i < 14; i++) { x.fillStyle = 'rgba(255,255,255,.65)'; const cx = Math.random() * w, cy = 40 + Math.random() * 150; for (let j = 0; j < 5; j++) { x.beginPath(); x.ellipse(cx + j * 34 - 68, cy + Math.sin(j) * 10, 46, 22, 0, 0, 7); x.fill(); } }
    x.fillStyle = 'rgba(128,165,188,.55)'; x.beginPath(); x.moveTo(0, 268); for (let i = 0; i <= 32; i++) x.lineTo(i * w / 32, 248 - Math.sin(i * 1.7) * 26 - Math.cos(i * .6) * 18); x.lineTo(w, 285); x.lineTo(0, 285); x.fill();
    x.fillStyle = 'rgba(110,150,120,.5)'; x.beginPath(); x.moveTo(0, 284); for (let i = 0; i <= 40; i++) x.lineTo(i * w / 40, 272 - Math.sin(i * 2.3 + 1) * 16); x.lineTo(w, 300); x.lineTo(0, 300); x.fill();
    for (let i = 0; i < 56; i++) { const cx = (i / 56) * w + (i % 3) * 9, cy = 286 + (i % 4) * 5, r = 22 + (i % 3) * 9; x.fillStyle = i % 2 ? 'rgba(255,190,214,.95)' : 'rgba(250,168,200,.92)'; x.beginPath(); x.arc(cx, cy, r, 0, 7); x.fill(); x.fillStyle = 'rgba(255,225,237,.85)'; x.beginPath(); x.arc(cx - 7, cy - 7, r * .5, 0, 7); x.fill(); }
    for (let i = 0; i < 12; i++) { const hx = i * 170 + 60, hy = 305 + (i % 2) * 8; x.fillStyle = '#c9b79c'; x.fillRect(hx, hy, 84, 34); x.fillStyle = '#8f765e'; x.beginPath(); x.moveTo(hx - 8, hy); x.lineTo(hx + 42, hy - 22); x.lineTo(hx + 92, hy); x.fill(); }
    x.fillStyle = 'rgba(255,255,255,.14)'; x.fillRect(0, 340, w, 60);
  }, 1, 1);
  function addPano(group, radius, y, cz) { const geo = new T.CylinderGeometry(radius, radius, 18, 48, 1, true); const mat = new T.MeshBasicMaterial({ map: panoT, side: T.BackSide, fog: false, toneMapped: false }); const m = new T.Mesh(geo, mat); m.position.set(0, y, cz || 0); group.add(m); return m; }

  function makeSakura(h, scale) {
    const g = new T.Group(); C(g, .13 * scale, .19 * scale, h, barkM, 0, h / 2, 0, 10);
    for (let i = 0; i < 4; i++) { const p = plane(g, 2.9 * scale, 2.9 * scale, leafMat, (i < 2 ? -.25 : .25) * scale, h * .88, 0, 0, i * Math.PI / 4); p.castShadow = false; }
    return g;
  }
  function makeDesk() {
    const g = new T.Group();
    B(g, .82, .05, .56, woodM, 0, .74, 0); B(g, .78, .36, .04, woodM, 0, .52, .25, false);
    [[-.34, -.22], [.34, -.22], [-.34, .22], [.34, .22]].forEach((p) => B(g, .045, .72, .045, metalM, p[0], .36, p[1]));
    const ch = new T.Group(); ch.position.set(0, 0, .56); g.add(ch);
    B(ch, .44, .045, .42, woodM, 0, .45, 0); B(ch, .44, .4, .04, woodM, 0, .67, .2, false);
    [[-.19, -.17], [.19, -.17], [-.19, .17], [.19, .17]].forEach((p) => B(ch, .035, .45, .035, metalM, p[0], .225, p[1]));
    return g;
  }
  function makeBench() { const g = new T.Group(); B(g, 1.8, .07, .44, woodM, 0, .44, 0); B(g, 1.8, .42, .06, woodM, 0, .72, -.2, false); [[-.78, 0], [.78, 0]].forEach((p) => B(g, .08, .44, .42, metalM, p[0], .22, 0)); return g; }

  // ================= 教室 =================
  const classG = new T.Group(); classG.name = 'v1_classroom'; classG.visible = false; scene.add(classG);
  const CR = { x0: -5, x1: 5, z0: -4.2, z1: 4.4, h: 3.15 };
  // 地板/天花/墙
  const cfloor = plane(classG, 10, 8.6, woodM, 0, 0, 0.1, -Math.PI / 2);
  const cceil = plane(classG, 10, 8.6, M(0xf6f3ea, .95), 0, CR.h, 0.1, Math.PI / 2);
  B(classG, 10.5, .22, 8.8, M(0x8b6f55, .88), 0, CR.h + .18, 0.1);
  const wm = M(0xffffff, .92, 0, { map: wallT });
  plane(classG, 10, CR.h, wm, 0, CR.h / 2, CR.z0);                              // 后墙（黑板墙）
  plane(classG, 10, CR.h, wm, 0, CR.h / 2, CR.z1, 0, Math.PI);                 // 前墙（门/走廊）
  [[-4.2, -3.45], [-1.55, -0.85], [1.05, 1.75], [3.65, 4.4]].forEach((zr) => plane(classG, zr[1] - zr[0], CR.h, wm, CR.x0, CR.h / 2, (zr[0] + zr[1]) / 2, 0, Math.PI / 2));
  plane(classG, 8.6, .75, wm, CR.x0, CR.h - .375, 0.1, 0, Math.PI / 2);
  plane(classG, 8.6, .845, wm, CR.x0, .4225, 0.1, 0, Math.PI / 2);
  (function outsideWindow() {
    const og = new T.Group(); og.name = 'v1_class_window_outdoor'; classG.add(og);
    const gt = grassT.clone(); gt.needsUpdate = true; gt.repeat.set(10, 14);
    const gr = new T.Mesh(new T.PlaneGeometry(24, 34), M(0xffffff, .96, 0, { map: gt })); gr.rotation.x = -Math.PI / 2; gr.position.set(-16.5, -.32, 0); og.add(gr);
    const tt = trackT.clone(); tt.needsUpdate = true;
    const tk = new T.Mesh(new T.RingGeometry(.7, 1, 56), M(0xffffff, .92, 0, { map: tt })); tk.rotation.x = -Math.PI / 2; tk.scale.set(7.5, 4.6, 1); tk.position.set(-13.2, -.28, -0.8); og.add(tk);
    const bld = new T.Mesh(new T.PlaneGeometry(17, 6.4), M(0xffffff, .92, 0, { map: facadeT })); bld.position.set(-26.5, 2.9, -1.5); bld.rotation.y = Math.PI / 2; og.add(bld);
    [[-8.2, -3.8, 3.4], [-9.6, 2.4, 3.7], [-13.5, 4.8, 3.5], [-16.5, -5.2, 3.8], [-11.2, -7.5, 3.6], [-7.8, 6.8, 3.3]].forEach((t) => { const tr = makeSakura(t[2], t[2] / 3.4); tr.position.set(t[0], -.3, t[1]); og.add(tr); });
    [[-11.5, 1.6], [-11.5, 3.8]].forEach((p) => { const bn = makeBench(); bn.position.set(p[0], -.28, p[1]); bn.rotation.y = Math.PI / 2; og.add(bn); });
    const pano = new T.Mesh(new T.CylinderGeometry(34, 34, 20, 40, 1, true), new T.MeshBasicMaterial({ map: panoT, side: T.BackSide, fog: false, toneMapped: false })); pano.position.set(-8, 8, 0); og.add(pano);
  })();
  plane(classG, 8.6, CR.h, wm, CR.x1, CR.h / 2, 0.1, 0, -Math.PI / 2);
  // 黑板 + 粉笔槽 + 讲台
  plane(classG, 4.6, 1.9, new T.MeshStandardMaterial({ map: boardT, roughness: .85 }), 0, 1.72, CR.z0 + .03, 0, 0);
  B(classG, 4.85, .09, .14, darkWoodM, 0, .72, CR.z0 + .09); B(classG, 4.9, .06, .08, darkWoodM, 0, 2.7, CR.z0 + .06);
  B(classG, .22, .04, .06, whiteM, -1.4, .78, CR.z0 + .13, false); B(classG, .16, .04, .06, M(0xf2d6a0, .8), -.9, .78, CR.z0 + .13, false);
  const podium = new T.Group(); podium.position.set(0, 0, -2.7); classG.add(podium);
  B(podium, 1.5, .92, .72, woodM, 0, .46, 0); B(podium, 1.6, .06, .8, darkWoodM, 0, .95, 0);
  B(podium, .28, .22, .18, M(0x2d2f33, .5), -.4, 1.09, .06, false); B(podium, .34, .02, .02, M(0xf5e6c8, .6), -.4, 1.09, .16, false);
  // 黑板右侧：课程表 / 公告栏
  const chartT = ctex(256, 340, (x, w, h) => { x.fillStyle = '#fbf7ec'; x.fillRect(0, 0, w, h); x.fillStyle = '#8a6a4a'; x.fillRect(0, 0, w, 40); x.fillStyle = '#fff'; x.font = 'bold 24px sans-serif'; x.textAlign = 'center'; x.fillText('课程表', w / 2, 29); x.fillStyle = '#4a443c'; x.font = '18px sans-serif'; const rows = ['国文  数学  英语', '物理  化学  体育', '历史  美术  音乐', '自习  社团  班会']; rows.forEach((r, i) => x.fillText(r, w / 2, 80 + i * 62)); });
  plane(classG, .95, 1.25, new T.MeshStandardMaterial({ map: chartT, roughness: .9 }), 3.5, 1.85, CR.z0 + .04, 0, 0);
  // 左侧三扇大窗（天空樱花贴图 + 窗框 + 窗帘）
  [-2.6, 0.0, 2.6].forEach((z) => {
    const wg = new T.Group(); wg.position.set(CR.x0 + .04, 1.62, z + 0.1); wg.rotation.y = Math.PI / 2; classG.add(wg);
    plane(wg, 1.9, 1.55, glassM, 0, 0, 0, 0, 0);
    B(wg, 2.0, .07, .06, whiteM, 0, .8, .03); B(wg, 2.0, .07, .06, whiteM, 0, -.8, .03); B(wg, .07, 1.62, .06, whiteM, -.97, 0, .03); B(wg, .07, 1.62, .06, whiteM, .97, 0, .03); B(wg, .05, 1.56, .06, whiteM, 0, 0, .03); B(wg, 1.9, .05, .06, whiteM, 0, .02, .03);
    B(wg, .2, 1.95, .1, M(0xf1e6d2, .95), 1.08, .05, .02, false); B(wg, .2, 1.95, .1, M(0xf1e6d2, .95), -1.08, .05, .02, false);
  });
  // 顶部日光灯 ×4
  [[-2.4, -1.6], [2.4, -1.6], [-2.4, 1.6], [2.4, 1.6]].forEach((p) => { B(classG, 1.25, .06, .22, new T.MeshBasicMaterial({ color: 0xfffaf0 }), p[0], CR.h - .07, p[1], false); });
  // 课桌 4 列 × 3 排（中间留过道）
  const classEdit = [];
  [-3.4, -1.85, 1.85, 3.4].forEach((x, ci) => { [-1.15, 0.35, 1.85].forEach((z, ri) => { const d = makeDesk(); d.position.set(x, 0, z); classG.add(d); d.userData.v1Edit = true; const e = { key: 'desk_' + ci + '_' + ri, label: '课桌 ' + (ci + 1) + '-' + (ri + 1), obj: d, r: .48, halfX: .46, halfZ: .7, sceneId: 'classroom' }; classEdit.push(e); }); });
  classEdit.push({ key: 'podium', label: '讲台', obj: podium, r: .72, halfX: .82, halfZ: .46, sceneId: 'classroom' });
  // 门（前墙）
  B(classG, 1.02, 2.12, .09, M(0xb48a5c, .7, 0, { map: woodT }), 3.5, 1.06, CR.z1 - .05);
  B(classG, 1.14, .08, .12, darkWoodM, 3.5, 2.16, CR.z1 - .06); C(classG, .025, .025, .14, metalM, 3.12, 1.02, CR.z1 - .12, 10);
  // 教室灯
  const cl1 = new T.PointLight(0xfff4e0, .46, 13, 2); cl1.position.set(0, 2.75, 0.5); classG.add(cl1);
  const cl2 = new T.PointLight(0xfff4e0, .28, 10, 2); cl2.position.set(0, 2.7, -2.6); classG.add(cl2);
  classG.add(new T.HemisphereLight(0xe6f3ff, 0xb9a17f, .38));
  const cdir = new T.DirectionalLight(0xfff0dc, .42); cdir.position.set(-8, 6, 2); classG.add(cdir);

  // ================= 操场 =================
  const yardG = new T.Group(); yardG.name = 'v1_playground'; yardG.visible = false; scene.add(yardG);
  const YY = { x0: -21, x1: 21, z0: -16.5, z1: 14 };
  // 草地
  const grass = new T.Mesh(new T.PlaneGeometry(52, 38), M(0xffffff, .96, 0, { map: grassT })); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, -1); grass.receiveShadow = true; yardG.add(grass);
  // 塑胶跑道（椭圆环 + 白线）
  const track = new T.Mesh(new T.RingGeometry(.72, 1.0, 72), M(0xffffff, .9, 0, { map: trackT })); track.rotation.x = -Math.PI / 2; track.scale.set(12.2, 6.7, 1); track.position.set(0, .01, 0.4); track.receiveShadow = true; yardG.add(track);
  // 内场：足球门 + 白线
  const fieldLines = new T.Group(); yardG.add(fieldLines);
  [[-5.8, 0], [5.8, 0]].forEach((p) => { B(fieldLines, .08, .04, 3.2, whiteM, p[0], .03, p[1] + .4, false); B(fieldLines, .6, .04, .08, whiteM, p[0] + (p[0] < 0 ? .3 : -.3), .03, p[1] + .4 - 1.6, false); B(fieldLines, .6, .04, .08, whiteM, p[0] + (p[0] < 0 ? .3 : -.3), .03, p[1] + .4 + 1.6, false); });
  const goal = new T.Group(); goal.position.set(-6.6, 0, .4); yardG.add(goal);
  B(goal, .09, 1.3, .09, whiteM, 0, .65, -1.15); B(goal, .09, 1.3, .09, whiteM, 0, .65, 1.15); B(goal, .09, .09, 2.4, whiteM, 0, 1.32, 0);
  plane(goal, 2.35, 1.3, new T.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: .22, side: T.DoubleSide }), .02, .65, 0, 0, Math.PI / 2);
  // 教学楼外立面（后备墙，贴图）
  const bld = new T.Group(); bld.position.set(0, 0, -16.2); yardG.add(bld);
  B(bld, 20, 6.4, 1.2, M(0xffffff, .92, 0, { map: facadeT }), 0, 3.2, -0.5);
  B(bld, 20.8, .28, 2.2, M(0x5b5f68, .8), 0, 6.5, 0.1);
  B(bld, 6.2, .38, .5, M(0x8a6a4a, .8), 0, 4.75, .45, false);
  // 校园围墙（低，贴图风格）
  const fenceM = M(0xe9e2d2, .9);
  B(yardG, 44, .9, .16, fenceM, 0, .45, YY.z0 + .1, false); B(yardG, 44, .9, .16, fenceM, 0, .45, YY.z1 - .1, false);
  B(yardG, .16, .9, 31, fenceM, YY.x0, .45, -1.2, false); B(yardG, .16, .9, 31, fenceM, YY.x1, .45, -1.2, false);
  // 樱花树（贴图卡片）沿围墙
  const yardEdit = [];
  const trees = [[-12.5, -10.5, 3.6], [-7.5, -12.5, 3.9], [7.8, -12.4, 3.8], [30, -10.6, 0], [-13.5, 7.8, 3.4], [13.2, 8.4, 3.5], [17.2, -3.0, 3.6], [-17.0, -2.0, 3.5]];
  trees.forEach((t, i) => { if (!t[2]) return; const tr = makeSakura(t[2], t[2] / 3.4); tr.position.set(t[0], 0, t[1]); yardG.add(tr); tr.userData.v1Edit = true; yardEdit.push({ key: 'tree_' + i, label: '樱花树 ' + (i + 1), obj: tr, r: .65, sceneId: 'playground' }); });
  // 篮球架 ×2（右侧）
  const hoopData = [[11.5, -3.2, -Math.PI / 2], [11.5, 4.2, -Math.PI / 2]];
  hoopData.forEach((h, i) => {
    const g = new T.Group(); g.position.set(h[0], 0, h[1]); g.rotation.y = h[2]; yardG.add(g);
    C(g, .07, .09, 3.1, metalM, 0, 1.55, 0, 10); B(g, 1.7, .05, .05, metalM, 0, 3.05, .4); B(g, 1.4, .95, .07, whiteM, 0, 3.2, .86, false);
    const rim = new T.Mesh(new T.TorusGeometry(.23, .025, 8, 20), M(0xe2643c, .5, .4)); rim.rotation.x = Math.PI / 2; rim.position.set(0, 2.92, 1.12); g.add(rim);
    B(g, 1.9, .06, 1.4, M(0x9b8e7c, .92), 0, .02, .3, false);
    // 场线
    B(yardG, 6.4, .02, .09, whiteM, 13.7, .025, h[1], false);
    g.userData.v1Edit = true; yardEdit.push({ key: 'hoop_' + i, label: '篮球架 ' + (i + 1), obj: g, r: .5, sceneId: 'playground' });
  });
  // 长椅 ×4
  [[-9, 8.4], [-3.8, 8.9], [3.8, 8.9], [9, 8.4]].forEach((p, i) => { const b = makeBench(); b.position.set(p[0], 0, p[1]); b.rotation.y = Math.PI; yardG.add(b); b.userData.v1Edit = true; yardEdit.push({ key: 'bench_' + i, label: '长椅 ' + (i + 1), obj: b, r: .75, halfX: .95, halfZ: .35, sceneId: 'playground' }); });
  // 旗杆 + 花坛
  C(yardG, .05, .07, 7, whiteM, 15.5, 3.5, -10.5, 10);
  const flagT = ctex(128, 86, (x, w, h) => { x.fillStyle = '#fff'; x.fillRect(0, 0, w, h); x.fillStyle = '#e45b6e'; x.beginPath(); x.arc(w / 2, h / 2, 22, 0, 7); x.fill(); }); plane(yardG, 1.6, 1.06, new T.MeshBasicMaterial({ map: flagT, side: T.DoubleSide }), 16.3, 6.3, -10.5, 0, 0);
  // 天空 & 操场灯
  addPano(yardG, 30, 8.2, 0.5);
  yardG.add(new T.HemisphereLight(0xdcefff, 0x8fae74, .52));
  const ydir = new T.DirectionalLight(0xfff0d6, .68); ydir.position.set(-12, 18, 8); yardG.add(ydir);

  // ================= 控制 & 场景接入 =================
  const S = { active: false, mode: '', spawn: { x: 0, z: 2.4 }, editables: { classroom: classEdit, playground: yardEdit } };
  const bounds = { minX: -4.65, maxX: 4.65, minZ: -3.6, maxZ: 3.95 };
  function canWalk(x, z, y) {
    if (S.mode === 'classroom') {
      if (x < -4.65 || x > 4.65 || z < -3.55 || z > 3.95) return false;
      const pod = classEdit[classEdit.length - 1].obj; if (Math.abs(x - pod.position.x) < .92 && Math.abs(z - pod.position.z) < .56) return false;
      for (let i = 0; i < classEdit.length - 1; i++) { const o = classEdit[i].obj; if (Math.abs(x - o.position.x) < .5 && Math.abs(z - o.position.z - .2) < .72) return false; }
      return true;
    }
    return x > YY.x0 + .4 && x < YY.x1 - .4 && z > YY.z0 + .6 && z < YY.z1 - .5;
  }
  const yAt = () => 0;
  const views = {
    classroom:    { target: [0, 1.35, -1.2], theta: 0.02, phi: 1.42, radius: 5.0, fov: 64 },
    classroom2:   { target: [0.6, 1.25, 0.2], theta: 2.36, phi: 1.38, radius: 4.9, fov: 64 },
    classroomWin: { target: [-3.2, 1.5, 0.1], theta: 1.55, phi: 1.46, radius: 4.6, fov: 58 },
    playground:   { target: [0, 1.0, 0.5], theta: 0.06, phi: 1.28, radius: 22, fov: 55 },
    playground2:  { target: [0, 1.2, -3], theta: 3.0, phi: 1.32, radius: 17, fov: 58 },
    school:       { target: [0, 2.2, -10], theta: 0.02, phi: 1.36, radius: 16, fov: 55 }
  };
  function activate(mode) {
    S.mode = mode; S.active = true;
    classG.visible = mode === 'classroom'; yardG.visible = mode === 'playground';
    for (const k in S.editables) S.editables[k].forEach((e) => { e.obj.visible = true; });
    const sp = mode === 'classroom' ? { x: 0.0, z: 2.45 } : { x: 0, z: 7.6 };
    S.spawn = sp;
    if (window.__move21) { try { window.__move21.reset(); window.__move21.set(sp.x, sp.z, 0); window.__move21.setPad(true); } catch (e) {} }
  }
  function deactivate() { S.active = false; classG.visible = false; yardG.visible = false; }
  const prevSet = window.Avatar.prototype.setScene;
  window.Avatar.prototype.setScene = function (id) {
    if (id === 'classroom' || id === 'playground') {
      prevSet.call(this, id);              // 走常规清理（关掉客厅/街道/废墟）
      this.sceneId = id;
      activate(id);
      this.clampBox = null; this._v5FreeCam = false; this._v5YOff = 0; this._glide = null;
      const sp = S.spawn;
      this.target.set(sp.x, 1.08, sp.z); this.pan.set(0, 0, 0);
      if (id === 'classroom') { this.theta = 0.0; this.phi = 1.43; this.radius = 5.0; this.camera.fov = 62; }
      else { this.theta = 0.06; this.phi = 1.32; this.radius = 15; this.camera.fov = 56; }
      this.camera.updateProjectionMatrix(); this.mode = 'orbit'; this.ground();
      try { scene.background = id === 'classroom' ? new T.Color(0x2a2d33) : new T.Color(0x9fcdf2); } catch (e) {}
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
  console.log('[v1] school scenes (classroom + playground) ready');
})();
