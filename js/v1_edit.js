/* js/v1_edit.js — v1.0 自定义挂画（上传图片+相框+可调位置） + 场景编辑模式（上帝视角摆家具） */
(function () {
  'use strict';
  const T = window.THREE, API = window.__ling;
  if (!T || !API || !API.AV) return;
  const av = API.AV, scene = av.scene;
  const LS_ART = 'v1_art_v1', LS_LAY = 'v1_layout_v1';
  const M = (c, r, m, e) => new T.MeshStandardMaterial(Object.assign({ color: c, roughness: r == null ? .85 : r, metalness: m || 0 }, e || {}));

  // ================= 一、自定义挂画 =================
  const art = { x: 0.55, y: 2.02, w: 0.88, h: 0.56, rot: 0, data: '' };
  try { Object.assign(art, JSON.parse(localStorage.getItem(LS_ART) || '{}')); } catch (e) {}
  const artG = new T.Group(); artG.name = 'v1_art_frame';
  let artCanvas = document.createElement('canvas'); artCanvas.width = 768; artCanvas.height = 480;
  const artCtx = artCanvas.getContext('2d');
  const artTex = new T.CanvasTexture(artCanvas); artTex.encoding = T.sRGBEncoding; artTex.anisotropy = 8;
  function drawPlaceholder() { const c = artCtx, w = 768, h = 480; const g = c.createLinearGradient(0, 0, w, h); g.addColorStop(0, '#b7c9e6'); g.addColorStop(.55, '#f0d9e4'); g.addColorStop(1, '#f6e7cf'); c.fillStyle = g; c.fillRect(0, 0, w, h); for (let i = 0; i < 26; i++) { c.fillStyle = i % 2 ? 'rgba(255,183,210,.75)' : 'rgba(255,255,255,.55)'; c.beginPath(); c.arc(80 + Math.random() * 610, 70 + Math.random() * 300, 18 + Math.random() * 34, 0, 7); c.fill(); } c.fillStyle = 'rgba(60,50,80,.72)'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('巳泷的挂画 · 点击上传图片', w / 2, h - 42); artTex.needsUpdate = true; }
  function drawArtFromData() {
    if (!art.data) { drawPlaceholder(); return; }
    const img = new Image(); img.onload = () => { const c = artCtx, W = artCanvas.width, H = artCanvas.height; const r = Math.min(W / img.width, H / img.height); c.fillStyle = '#111'; c.fillRect(0, 0, W, H); c.drawImage(img, (W - img.width * r) / 2, (H - img.height * r) / 2, img.width * r, img.height * r); artTex.needsUpdate = true; }; img.src = art.data;
  }
  (function buildArt() {
    const fr = M(0x4b3626, .55, .12), gold = M(0xc8a467, .35, .8), matM = M(0xf5efe3, .9);
    const back = new T.Mesh(new T.BoxGeometry(1, 1, .045), fr); back.castShadow = true; back.receiveShadow = true; artG.add(back);
    const inner = new T.Mesh(new T.BoxGeometry(.9, .9, .052), gold); artG.add(inner);
    const mat = new T.Mesh(new T.PlaneGeometry(.86, .86), matM); mat.position.z = .03; artG.add(mat);
    const pic = new T.Mesh(new T.PlaneGeometry(.8, .8), new T.MeshStandardMaterial({ map: artTex, roughness: .82 })); pic.position.z = .036; artG.add(pic);
    artG.userData.v1Art = { back, inner, mat, pic };
  })();
  function applyArt() {
    const { back, inner, mat, pic } = artG.userData.v1Art;
    const w = art.w, h = art.h;
    back.scale.set(w + .16, h + .16, 1); inner.scale.set(w + .02, h + .02, 1); mat.scale.set(w, h, 1);
    // 保持图片比例：根据宽高比调整 pic 尺寸
    const ar = artCanvas.width / artCanvas.height; let pw = w, ph = w / ar; if (ph > h) { ph = h; pw = h * ar; }
    pic.scale.set(pw, ph, 1);
    const hh = artCanvas.height / artCanvas.width; mat.geometry = new T.PlaneGeometry(1, 1); // 用缩放控制
    artG.position.set(art.x, art.y, -3.335);
    artG.rotation.y = (art.rot || 0) * Math.PI / 180;
    try { localStorage.setItem(LS_ART, JSON.stringify(art)); } catch (e) {}
    const el = document.getElementById('v1ArtState'); if (el) el.textContent = art.data ? '已挂上你的图片' : '默认示例图';
  }
  function mountArt() { if (!artG.parent && window.__V5Room && window.__V5Room.root) { window.__V5Room.root.add(artG); } drawArtFromData(); applyArt(); }
  mountArt(); setTimeout(mountArt, 1200);
  // 上传处理
  function setArtFile(file) {
    if (!file) return;
    const rd = new FileReader(); rd.onload = () => {
      const img = new Image(); img.onload = () => {
        const max = 900, r = Math.min(1, max / Math.max(img.width, img.height)); const c = document.createElement('canvas'); c.width = Math.round(img.width * r); c.height = Math.round(img.height * r); c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
        try { art.data = c.toDataURL('image/jpeg', .86); } catch (e) { art.data = rd.result; }
        // 用真实宽高比：重设 artCanvas 尺寸
        artCanvas.width = c.width; artCanvas.height = c.height; artCtx.drawImage(c, 0, 0); artTex.needsUpdate = true; applyArt();
        const st = document.getElementById('v1ArtState'); if (st) st.textContent = '已挂上你的图片';
      }; img.src = rd.result;
    }; rd.readAsDataURL(file);
  }
  function openArt() {
    try { injectHud(); } catch (e) {}
    let m = document.getElementById('v1ArtModal');
    if (!m) {
      m = document.createElement('div'); m.id = 'v1ArtModal'; document.body.appendChild(m);
      m.innerHTML = `<div class="v1a-box"><div class="v1a-head"><b>自定义挂画</b><button type="button" class="v1a-x" aria-label="关闭">×</button></div>
        <p class="v1a-tip">客厅沙发上方相框：上传一张图片就会自动贴合到画框里，可调位置、大小和角度。</p>
        <label class="v1a-up"><input type="file" id="v1ArtFile" accept="image/*"><span>选择图片上传</span></label>
        <div class="v1a-state" id="v1ArtState">默认示例图</div>
        <div class="v1a-row"><span>左右位置</span><input type="range" id="v1ArtX" min="-3.4" max="3.4" step="0.05"><b id="v1ArtXv"></b></div>
        <div class="v1a-row"><span>上下高度</span><input type="range" id="v1ArtY" min="1.15" max="2.72" step="0.02"><b id="v1ArtYv"></b></div>
        <div class="v1a-row"><span>画框大小</span><input type="range" id="v1ArtW" min="0.5" max="1.9" step="0.05"><b id="v1ArtWv"></b></div>
        <div class="v1a-row"><span>倾斜角度</span><input type="range" id="v1ArtR" min="-18" max="18" step="1"><b id="v1ArtRv"></b></div>
        <div class="v1a-btns"><button type="button" class="v1a-rm" id="v1ArtClear">移除图片</button><button type="button" class="v1a-ok" id="v1ArtDone">完成</button></div></div>`;
      const q = (s) => m.querySelector(s);
      q('.v1a-x').onclick = q('#v1ArtDone').onclick = () => m.classList.remove('on');
      q('#v1ArtFile').onchange = (e) => setArtFile(e.target.files && e.target.files[0]);
      q('#v1ArtClear').onclick = () => { art.data = ''; drawPlaceholder(); const c = artCanvas; c.width = 768; c.height = 480; drawPlaceholder(); artTex.needsUpdate = true; applyArt(); };
      const bind = (id, key, fm) => { const r = q(id), v = q(id + 'v'); r.addEventListener('input', () => { art[key] = Number(r.value); if (key === 'w') art.h = art.w * 0.63; applyArt(); v.textContent = fm ? fm(art[key]) : art[key]; }); m['_sync_' + key] = () => { r.value = art[key]; v.textContent = fm ? fm(art[key]) : art[key]; }; };
      bind('#v1ArtX', 'x', (v) => Number(v).toFixed(2)); bind('#v1ArtY', 'y', (v) => Number(v).toFixed(2)); bind('#v1ArtW', 'w', (v) => Number(v).toFixed(2)); bind('#v1ArtR', 'rot', (v) => v + '°');
    }
    m.classList.add('on');
    ['x', 'y', 'w', 'rot'].forEach((k) => { if (m['_sync_' + k]) m['_sync_' + k](); });
    const st = m.querySelector('#v1ArtState'); if (st) st.textContent = art.data ? '已挂上你的图片' : '默认示例图';
  }
  window.__v1OpenArt = openArt;

  // ================= 二、场景编辑模式（上帝视角） =================
  const S = { on: false, sceneId: '', items: [], sel: null, drag: null };
  let layout = {}; try { layout = JSON.parse(localStorage.getItem(LS_LAY) || '{}'); } catch (e) {}
  const saveLayout = () => { try { localStorage.setItem(LS_LAY, JSON.stringify(layout)); } catch (e) {} };
  function findChild(root, x, z, y) {
    let best = null, bd = 1e9;
    root.children.forEach((c) => { if (!c.isGroup) return; const dx = c.position.x - x, dz = c.position.z - z, dy = Math.abs((y || 0) - c.position.y); if (dy > .6 && !(Math.abs(c.position.y - (y || 0)) < 1.5 && y > 2.5)) return; const dd = dx * dx + dz * dz; if (dd < 0.25 && dd < bd) { bd = dd; best = c; } });
    return best;
  }
  function buildOfficialList() {
    const R = window.__V5Room && window.__V5Room.root; if (!R) return [];
    const g2 = R.getObjectByName('v1_second_floor'), gb = R.getObjectByName('v1_bathroom');
    const list = [];
    const add = (label, obj, sceneId) => { if (obj) { obj.userData.v1Edit = true; list.push({ key: 'official:' + label, label, obj, sceneId: sceneId || 'official' }); } };
    const root = R;
    add('客厅 · 沙发', findChild(root, .55, -2.86, 0)); add('客厅 · 茶几', findChild(root, .5, -1.55, 0)); add('客厅 · 单人沙发', findChild(root, 2.55, -2.15, 0));
    add('客厅 · 落地灯', findChild(root, -1.95, -2.92, 0)); add('客厅 · 边几', findChild(root, -1.15, -2.65, 0));
    add('客厅 · 电视柜', (() => { let r = null; root.children.forEach((c) => { if (c.isGroup && c.position.z > 3.05 && c.position.z < 3.55 && c.position.x > -0.5 && c.position.x < 1.8) r = c; }); return r; })());
    add('客厅 · 绿植 A', (() => { let r = null; root.children.forEach((c) => { if (c.isGroup && Math.abs(c.position.x + 3.72) < .1 && Math.abs(c.position.z - 3.0) < .1) r = c; }); return r; })());
    add('客厅 · 绿植 B', (() => { let r = null; root.children.forEach((c) => { if (c.isGroup && Math.abs(c.position.x + 3.72) < .1 && Math.abs(c.position.z - 1.55) < .1) r = c; }); return r; })());
    add('客厅 · 自定义挂画', artG);
    if (g2) {
      add('二楼 · 双人床', findChild(g2, -1.35, -2.35, 3), 'bedroom'); add('二楼 · 大衣柜', findChild(g2, -3.87, 0.65, 3), 'bedroom');
      add('二楼 · 五斗柜', findChild(g2, 1.25, 3.18, 3), 'bedroom'); add('二楼 · 单人椅', findChild(g2, 2.95, 1.55, 3), 'bedroom');
      add('二楼 · 床头柜 L', findChild(g2, -2.58, -3.05, 3), 'bedroom'); add('二楼 · 床头柜 R', findChild(g2, -0.12, -3.05, 3), 'bedroom');
    }
    if (gb) { add('浴室 · 洗手台', gb.children.find((c) => c.isGroup && Math.abs(c.position.x - 5.15) < .1), 'bath'); add('浴室 · 马桶', gb.children.find((c) => c.isGroup && Math.abs(c.position.x - 6.65) < .1 && Math.abs(c.position.z + 2.95) < .1), 'bath'); add('浴室 · 浴缸', gb.children.find((c) => c.isGroup && Math.abs(c.position.x - 6.65) < .1 && Math.abs(c.position.z + .8) < .1), 'bath'); }
    return list;
  }
  function listFor(sceneId, sub) {
    if (sceneId === 'classroom' || sceneId === 'playground') return (window.__V1School && window.__V1School.editables[sceneId]) || [];
    if (sceneId === 'official') { const all = S._offList || (S._offList = buildOfficialList()); return all.filter((e) => !sub || e.sceneId === sub || e.sceneId === 'official'); }
    return [];
  }
  const curScene = () => (window.__V1School && window.__V1School.active) ? window.__V1School.mode : (window.__V8Street && window.__V8Street.active ? 'street' : 'official');
  function applySaved(list) {
    list.forEach((e) => { const sc = curScene(); const sv = (layout[sc] || {})[e.key]; if (sv) { const o = e.obj; if (typeof sv.x === 'number') o.position.x = sv.x; if (typeof sv.z === 'number') o.position.z = sv.z; if (typeof sv.ry === 'number') o.rotation.y = sv.ry; if (typeof sv.s === 'number') o.scale.setScalar(sv.s); } });
  }
  function restoreAll() {
    if (S._offList) applySaved(S._offList);
    if (window.__V1School) { ['classroom', 'playground'].forEach((sc) => { applySaved(window.__V1School.editables[sc] || []); }); }
  }
  restoreAll(); setTimeout(restoreAll, 1500);

  function injectHud() {
    if (document.getElementById('v1EditHud')) return;
    const st = document.createElement('style'); st.id = 'v1EditCss'; st.textContent = `
body.v1-edit #movePad,body.v1-edit .move-fab,body.v1-edit #moveFab,body.v1-edit #camFab,body.v1-edit #v1FollowZone{display:none!important}
body.v1-edit .rail{opacity:.35}
#v1EditLayer{position:fixed;inset:0;z-index:38;display:none;touch-action:none;cursor:grab}
body.v1-edit #v1EditLayer{display:block}
#v1EditHud{position:fixed;left:50%;bottom:calc(14px + var(--safe-b));transform:translateX(-50%);z-index:60;display:none;align-items:center;gap:8px;flex-wrap:wrap;justify-content:center;max-width:92vw;padding:10px 14px;border-radius:16px;background:linear-gradient(165deg,rgba(22,25,38,.97),rgba(11,13,22,.98));border:1px solid rgba(228,196,143,.34);color:#f3e8d5;font:12px/1.4 -apple-system,"PingFang SC",sans-serif;box-shadow:0 12px 40px rgba(0,0,0,.5),inset 0 1px 0 rgba(255,236,200,.06)}
body.v1-edit #v1EditHud{display:flex}
#v1EditHud select,#v1EditHud button{font:12px -apple-system,"PingFang SC",sans-serif;border-radius:9px;border:1px solid rgba(255,236,204,.16);background:rgba(255,242,218,.06);color:#f2e5cc;padding:7px 11px;cursor:pointer}
#v1EditHud select{max-width:150px;background:#11131e;color:#f3e7d1}
#v1EditHud button:hover{border-color:rgba(238,204,148,.5);background:rgba(255,240,208,.1)}
#v1EditHud button.pri{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%);border:0;color:#1a1408;font-weight:800}
#v1EditHud .v1e-tip{width:100%;text-align:center;font-size:10.5px;color:#c2b093;margin-top:-2px}
#v1ArtModal{position:fixed;inset:0;z-index:99998;display:none;align-items:center;justify-content:center;background:rgba(4,6,12,.68);backdrop-filter:blur(5px)}
#v1ArtModal.on{display:flex}
#v1ArtModal .v1a-box{width:min(380px,92vw);background:linear-gradient(165deg,rgba(22,25,38,.98),rgba(11,13,22,.99));border:1px solid rgba(228,196,143,.34);border-radius:18px;padding:20px 20px 18px;color:#f3e8d5;font:13px/1.55 -apple-system,"PingFang SC",sans-serif;box-shadow:0 22px 64px rgba(0,0,0,.6),inset 0 1px 0 rgba(255,236,200,.07)}
#v1ArtModal .v1a-head{display:flex;align-items:center;justify-content:space-between;font-size:16px;margin-bottom:6px;color:#f6ead4;letter-spacing:.02em}
#v1ArtModal .v1a-head b{font-weight:700}
#v1ArtModal .v1a-x{background:none;border:0;color:#c9b698;font-size:22px;cursor:pointer;line-height:1;width:28px;height:28px;border-radius:8px}
#v1ArtModal .v1a-x:hover{background:rgba(255,238,206,.08);color:#f7ead2}
#v1ArtModal .v1a-tip{margin:0 0 12px;font-size:11.5px;color:#c2b093}
#v1ArtModal .v1a-up{display:block;position:relative;margin-bottom:7px}
#v1ArtModal .v1a-up input{position:absolute;inset:0;opacity:0;cursor:pointer;width:100%}
#v1ArtModal .v1a-up span{display:block;text-align:center;padding:11px;border-radius:11px;background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%);color:#1a1408;font-weight:800;font-size:12.5px;letter-spacing:.02em;box-shadow:0 6px 18px rgba(80,55,22,.35)}
#v1ArtModal .v1a-up:active span{filter:brightness(.95)}
#v1ArtModal .v1a-state{font-size:11px;color:#d9bd8b;margin-bottom:10px;text-align:center}
#v1ArtModal .v1a-row{display:flex;align-items:center;gap:9px;padding:5px 0;font-size:12px;color:#e6d7bd}
#v1ArtModal .v1a-row span{width:58px;color:#cdbb9e}
#v1ArtModal .v1a-row input{flex:1;accent-color:#d9b477;height:18px}
#v1ArtModal .v1a-row b{width:44px;text-align:right;font-size:11px;color:#e7c993;font-variant-numeric:tabular-nums}
#v1ArtModal .v1a-btns{display:flex;gap:9px;margin-top:13px}
#v1ArtModal .v1a-btns button{flex:1;padding:10px;border-radius:11px;border:0;font-weight:700;font-size:12.5px;cursor:pointer}
#v1ArtModal .v1a-rm{background:rgba(255,240,214,.07);color:#e8d8bd;border:1px solid rgba(255,236,204,.16)!important}
#v1ArtModal .v1a-ok{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%);color:#1a1408;font-weight:800}
`; document.head.appendChild(st);
    const layer = document.createElement('div'); layer.id = 'v1EditLayer'; document.body.appendChild(layer);
    const hud = document.createElement('div'); hud.id = 'v1EditHud';
    hud.innerHTML = `<select id="v1EditSel" title="选择要移动的家具"></select>
      <button type="button" data-e="rot">旋转 90°</button><button type="button" data-e="big">放大</button><button type="button" data-e="small">缩小</button>
      <button type="button" data-e="art">换挂画</button><button type="button" data-e="reset">复位</button><button type="button" data-e="done" class="pri">完成编辑</button>
      <div class="v1e-tip">上帝视角 · 人物已隐藏 · 在画面上按住拖动即可摆放，也可用旋转/缩放微调（自动保存）</div>`;
    document.body.appendChild(hud);
    const sel = hud.querySelector('#v1EditSel');
    sel.onchange = () => { S.sel = S.items.find((e) => e.key === sel.value) || null; };
    hud.addEventListener('click', (e) => {
      const b = e.target.closest('[data-e]'); if (!b) return; const a = b.dataset.e;
      if (a === 'done') { exitEdit(); return; }
      if (a === 'art') { openArt(); return; }
      const it = S.sel; if (!it && a !== 'reset') return;
      const sc = S.sceneId; const base = layout[sc] || (layout[sc] = {});
      if (a === 'reset') { if (it) { delete base[it.key]; const o = it.obj; o.position.set(it.bx, it.by, it.bz); o.rotation.y = it.bry; if (it.bs) o.scale.setScalar(it.bs); saveLayout(); } else { layout[sc] = {}; saveLayout(); } return; }
      const o = it.obj;
      if (a === 'rot') o.rotation.y += Math.PI / 2;
      if (a === 'big') o.scale.setScalar(Math.min(2.2, o.scale.x * 1.1)); if (a === 'small') o.scale.setScalar(Math.max(0.45, o.scale.x / 1.1));
      base[it.key] = { x: o.position.x, z: o.position.z, ry: o.rotation.y, s: o.scale.x }; saveLayout();
    });
    // 拖拽
    const ray = new T.Raycaster(), ndc = new T.Vector2();
    const floor = new T.Plane(new T.Vector3(0, 1, 0), 0);
    const hit = (ev) => { const r = layer.getBoundingClientRect(); ndc.set((ev.clientX - r.left) / r.width * 2 - 1, -((ev.clientY - r.top) / r.height) * 2 + 1); ray.setFromCamera(ndc, av.camera); const pt = new T.Vector3(); return ray.ray.intersectPlane(floor, pt) ? pt : null; };
    layer.addEventListener('pointerdown', (ev) => { if (!S.sel) return; const o = S.sel.obj; const b = new T.Box3().setFromObject(o); const y = S.sceneId === 'official' && b.min.y > 2 ? 3 : 0; floor.constant = -y; const p = hit(ev); if (!p) return; S.drag = { px: p.x, pz: p.z, x: o.position.x, z: o.position.z, y }; layer.setPointerCapture(ev.pointerId); });
    layer.addEventListener('pointermove', (ev) => { if (!S.drag || !S.sel) return; const p = hit(ev); if (!p) return; const o = S.sel.obj; o.position.x = S.drag.x + (p.x - S.drag.px); o.position.z = S.drag.z + (p.z - S.drag.pz); });
    const end = () => { if (!S.drag || !S.sel) { S.drag = null; return; } const o = S.sel.obj; const sc = S.sceneId; (layout[sc] || (layout[sc] = {}))[S.sel.key] = { x: o.position.x, z: o.position.z, ry: o.rotation.y, s: o.scale.x }; saveLayout(); S.drag = null; };
    layer.addEventListener('pointerup', end); layer.addEventListener('pointercancel', end);
  }
  function fillSel() {
    const sel = document.getElementById('v1EditSel'); if (!sel) return;
    sel.innerHTML = S.items.map((e) => `<option value="${e.key}">${e.label}</option>`).join('');
    S.sel = S.items[0] || null; if (S.sel) sel.value = S.sel.key;
  }
  function enterEdit(sceneId) {
    injectHud();
    const sc = sceneId || curScene();
    if (sc === 'street') { try { API.setScene('official'); } catch (e) {} }
    if (sc === 'classroom' || sc === 'playground') { try { API.setScene(sc); } catch (e) {} }
    const real = (window.__V1School && window.__V1School.active) ? window.__V1School.mode : 'official';
    S.sceneId = real; S.on = true;
    S.items = listFor(real).filter((e) => e && e.obj);
    S.items.forEach((e) => { e.bx = e.obj.position.x; e.by = e.obj.position.y; e.bz = e.obj.position.z; e.bry = e.obj.rotation.y; e.bs = e.obj.scale.x; });
    applySaved(S.items);
    document.body.classList.add('v1-edit');
    try { if (av.modelRoot) av.modelRoot.visible = false; } catch (e) {}
    try { if (window.__move21) { window.__move21.state.ext = { fwd: false, back: false, left: false, right: false, run: false }; } } catch (e) {}
    fillSel();
    const isYard = real === 'playground'; const isClass = real === 'classroom';
    av._glide = null; av._v5FreeCam = true; av._v5YOff = 0;
    av.target.set(isYard ? 0 : 0.4, 0.7, isYard ? 0 : -0.4); av.pan.set(0, 0, 0);
    av.theta = 0; av.phi = isYard ? 1.02 : 0.72; av.radius = isYard ? 25 : isClass ? 12 : 12.5; av.camera.fov = 52; av.camera.updateProjectionMatrix();
  }
  function exitEdit() {
    S.on = false; document.body.classList.remove('v1-edit');
    try { if (av.modelRoot) av.modelRoot.visible = true; } catch (e) {}
    av._v5FreeCam = false; av._v5YOff = 0; av.theta = 0; av.phi = 1.42; av.radius = 3.8; av.camera.fov = 40; av.camera.updateProjectionMatrix();
    const st = window.__move21 && window.__move21.state; if (st) { av.target.set(st.x, 1.08 + (st.y || 0), st.z); }
    toastMini('已保存布局并退出陈设编辑');
  }
  function toastMini(t) { try { const d = document.createElement('div'); d.textContent = t; d.style.cssText = 'position:fixed;left:50%;top:14%;transform:translateX(-50%);z-index:99999;background:linear-gradient(165deg,rgba(22,25,38,.97),rgba(11,13,22,.98));color:#f3e8d5;padding:9px 16px;border-radius:12px;font:13px sans-serif;border:1px solid rgba(228,196,143,.34);box-shadow:0 10px 28px rgba(0,0,0,.4);pointer-events:none'; document.body.appendChild(d); setTimeout(() => d.remove(), 1800); } catch (e) {} }

  // 场景面板中注入入口按钮
  function injectPanelBtns() {
    const els = document.querySelectorAll('[data-scene]'); if (!els.length) return;
    const host = els[els.length - 1].parentNode; if (!host || host.querySelector('#v1EditEntry')) return;
    const row = document.createElement('div'); row.id = 'v1EditEntry'; row.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:8px';
    row.innerHTML = '<button type="button" class="btn" id="v1EditBtn" style="padding:10px 6px;font-size:12px">陈设编辑 · 上帝视角</button><button type="button" class="btn" id="v1ArtBtn" style="padding:10px 6px;font-size:12px">上传自定义挂画</button>';
    host.appendChild(row);
    row.querySelector('#v1EditBtn').onclick = () => { try { enterEdit(); } catch (e) { console.warn('[v1edit]', e); } };
    row.querySelector('#v1ArtBtn').onclick = openArt;
  }
  setInterval(() => { try { injectPanelBtns(); } catch (e) {} }, 550);
  window.__v1Edit = { enter: enterEdit, exit: exitEdit, openArt, get on() { return S.on; }, state: S };
  console.log('[v1] wall art + scene edit mode ready');
})();
