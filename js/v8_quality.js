/* js/v8_quality.js — v8 画质 / 性能 / 自动降配 v3
   默认开启自动降配：极致 → 高清 → 均衡 → 轻量 → 极简 逐级检测，直到不卡为止；
   极简仍卡：关闭物理/水光肌 → 以人物为圆心只渲染近处 + 缩放模糊兜底（拉近才清晰）。
   负载条实时显示绿/黄/红；帧率上限 30/60/90/120/144/无上限；垂直同步、抗锯齿、阴影、纹理、
   后处理、特效、植被、视距、分辨率缩放、亮度、音量、人物建模精度（省电/精简/均衡/高清/极致）。 */
(function () {
  'use strict';
  const T = window.THREE;
  const API = window.__ling;
  if (!T || !API || !API.AV) return;
  const av = API.AV;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const KEY = 'v8_quality_v2';
  const TIER_ORDER = ['ultra', 'high', 'balanced', 'lite', 'minimal'];
  const TIERS = {
    ultra:    { label: '极致', sub: '原生画质',   scale: 1.00, shadow: true,  shadowRes: 2048, aniso: 16, aa: true,  tex: 2, post: true,  fx: true,  veg: 2, dist: 70, model: 'ultra',    phys: false,  gloss: false },
    high:     { label: '高清', sub: '细节清晰',   scale: 0.92, shadow: true,  shadowRes: 1536, aniso: 8,  aa: true,  tex: 2, post: true,  fx: true,  veg: 2, dist: 55, model: 'hd',       phys: false,  gloss: false },
    balanced: { label: '均衡', sub: '日常推荐',   scale: 0.82, shadow: true,  shadowRes: 1024, aniso: 4,  aa: true,  tex: 1, post: true,  fx: true,  veg: 1, dist: 40, model: 'balanced', phys: false,  gloss: false },
    lite:     { label: '轻量', sub: '流畅优先',   scale: 0.70, shadow: false, shadowRes: 512,  aniso: 2,  aa: false, tex: 1, post: false, fx: false, veg: 1, dist: 26, model: 'simple',   phys: false,  gloss: false },
    minimal:  { label: '极简', sub: '保底运行',   scale: 0.60, shadow: false, shadowRes: 512,  aniso: 1,  aa: false, tex: 0, post: false, fx: false, veg: 0, dist: 15, model: 'saver',    phys: false, gloss: false }
  };
  const DEF = {
    auto: true, tier: 'ultra', resScale: 1.0, fpsCap: 0, vsync: true, aa: true, shadows: true, shadowRes: 2048,
    tex: 2, post: true, effects: true, veg: 2, viewDist: 70, brightness: 100, volume: 70,
    modelPrecision: 'ultra', physics: false, gloss: false, fallback1: false, fallback2: false
  };
  const Q = Object.assign({}, DEF);
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && typeof d === 'object') Object.assign(Q, d); } catch (e) {}
  // 兼容旧存储：tier 与自动降配开关
  Q.auto = Q.auto !== false;
  if (TIER_ORDER.indexOf(Q.tier) < 0) Q.tier = 'ultra';
  // 初始启动按用户要求：自动降配默认开启，从极致开始检测
  let tierIdx = TIER_ORDER.indexOf(Q.tier);
  if (Q.auto) { Q.tier = 'ultra'; tierIdx = 0; Object.assign(Q, tierFrom('ultra')); Q.auto = true; }
  let autoMul = 1, fps = 0, frames = 0, lastCount = performance.now(), lowStreak = 0, goodStreak = 0, rendered = 0, emptyStreak = 0;
  let fallbackRadius = 14, lastLod = 0;

  function tierFrom(k) { const t = TIERS[k] || TIERS.ultra; return { tier: k, resScale: t.scale, shadows: t.shadow, shadowRes: t.shadowRes, aa: t.aa, tex: t.tex, post: t.post, effects: t.fx, veg: t.veg, viewDist: t.dist, modelPrecision: t.model, physics: t.phys, gloss: t.gloss }; }
  function save() { try { localStorage.setItem(KEY, JSON.stringify(Q)); } catch (e) {} }
  function toast(msg) { try { const el = document.getElementById('toast'); if (el) { el.textContent = msg; el.classList.add('show'); clearTimeout(toast._t); toast._t = setTimeout(() => el.classList.remove('show'), 1800); } } catch (e) {} }

  // ---------- 场景材质缓存（不碰角色，角色由 modelPrecision 单独控制） ----------
  const _matBase = new WeakMap();
  function isCharObj(o) { let p = o; while (p) { if (p === window.__body || p === window.__bodyScene || p === av.modelRoot) return true; p = p.parent; } return false; }
  function applyTextureLevel() {
    const maxA = (() => { try { return av.renderer.capabilities.getMaxAnisotropy(); } catch (e) { return 8; } })();
    const aniso = Q.tex >= 2 ? Math.min(16, maxA) : Q.tex === 1 ? Math.min(8, maxA) : 1;
    const scene = av.scene; if (!scene) return;
    scene.traverse((o) => {
      if (!o.isMesh || isCharObj(o)) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        if (!_matBase.has(m)) _matBase.set(m, { nm: m.normalMap || null, ns: m.normalScale ? m.normalScale.clone() : null });
        const base = _matBase.get(m);
        ['map', 'emissiveMap', 'roughnessMap', 'metalnessMap', 'normalMap'].forEach((k) => { const tx = m[k]; if (tx) { try { tx.anisotropy = aniso; tx.needsUpdate = true; } catch (e) {} } });
        // 纹理低档：场景法线细节关闭（保留人物）
        if (Q.tex === 0) { if (m.normalMap) { m.normalMap = null; m.needsUpdate = true; } }
        else if (base.nm && !m.normalMap) { m.normalMap = base.nm; if (base.ns) { m.normalScale.copy(base.ns); } m.needsUpdate = true; }
      });
    });
  }
  function applyShadows() {
    const r = av.renderer; if (!r) return;
    r.shadowMap.enabled = !!Q.shadows;
    r.shadowMap.type = Q.shadowRes >= 1536 ? T.PCFSoftShadowMap : T.PCFShadowMap;
    const res = clamp(Math.round(Q.shadowRes / 512) * 512, 512, 2048);
    ['key', 'fill', 'rim'].forEach((k, i) => {
      const li = av.lights && av.lights[k]; if (!li) return;
      try {
        li.castShadow = !!Q.shadows && k === 'key';
        if (li.shadow) { if (li.shadow.mapSize.x !== res) { li.shadow.mapSize.set(res, res); if (li.shadow.map) { try { li.shadow.map.dispose(); } catch (e) {} li.shadow.map = null; } } li.shadow.needsUpdate = true; }
      } catch (e) {}
    });
    // 场景里带阴影的灯：按档位统一开关（角色 key 不关）
    av.scene && av.scene.traverse((o) => {
      if (o.isLight && o.shadow && o !== (av.lights && av.lights.key)) {
        if (!Q.shadows) { o.castShadow = false; }
        else { if (o.isSpotLight) o.castShadow = (o.userData.__v8WasShadow !== false); }
        if (o.shadow && Q.shadows && o.shadow.mapSize) { const s2 = clamp(res, 512, 1024); if (o.shadow.mapSize.x > s2) { o.shadow.mapSize.set(s2, s2); if (o.shadow.map) { try { o.shadow.map.dispose(); } catch (e) {} o.shadow.map = null; } } }
      }
    });
    if (r.shadowMap) r.shadowMap.needsUpdate = true;
  }
  function applyResolution() {
    const r = av.renderer; if (!r) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2.2);
    let ratio = dpr * clamp(Q.resScale, 0.45, 1.4) * autoMul;
    if (Q.aa && ratio < 1.25 && dpr < 1.5) ratio = Math.min(1.25, ratio * 1.15); // 抗锯齿开启时优先保住采样
    if (!Q.aa) ratio *= 0.92;
    ratio = clamp(ratio, 0.45, 3.0);
    try { r.setPixelRatio(ratio); av.autoQuality = false; if (av.resize) av.resize(); } catch (e) {}
    window.__v8Ratio = ratio;
  }
  function applyPostAndFx() {
    // 后处理：暗角/颗粒交给整页 CSS，保持与 patch200 的调色兼容
    const vg = document.querySelector('.vignette'); if (vg) vg.style.opacity = Q.post ? '1' : '0';
    const gr = document.querySelector('.bg-grain'); if (gr) gr.style.opacity = Q.post ? '.3' : '0';
    if (window.__V8Street) { try { window.__V8Street.setEffects(!!Q.effects); window.__V8Street.setVegetation(Q.veg); } catch (e) {} }
    // 室内电视背光/氛围灯属于特效
    try { if (window.__V5Room && window.__V5Room.tvLed && !window.__V54?.tv?.on) window.__V5Room.tvLed.visible = false; } catch (e) {}
    // 场景柔性摆动在特效关闭时直接停掉
    window.__v8NoSway = !Q.effects;
  }
  function setPhysState(on) {
    let st = null; try { st = API.state(); } catch (e) {}
    if (!st) return;
    st.look = st.look || {}; st.look.phys = st.look.phys || {};
    ['chest', 'hip', 'penis', 'hair', 'cloth'].forEach((k) => { st.look.phys[k] = !!on; });
  }
  function setGlossState(on) {
    let st = null; try { st = API.state(); } catch (e) {}
    if (!st) return;
    st.ui = st.ui || {};
    try {
      if (on) { st.ui.sss = true; st.ui.skinGloss = st.ui.skinGloss || 0.35; av.applySkinSettings(true, st.ui.skinGloss); }
      else { av.applySkinSettings(false, 0); }
    } catch (e) {}
  }
  function applyModelPrecision() {
    const presets = {
      saver:    { aniso: 1,  ns: 0.0, rough: 0.95, normal: false, hair: 0.6 },
      simple:   { aniso: 2,  ns: 0.18, rough: 0.92, normal: true,  hair: 0.8 },
      balanced: { aniso: 4,  ns: 0.28, rough: 0.89, normal: true,  hair: 0.9 },
      hd:       { aniso: 8,  ns: 0.36, rough: 0.86, normal: true,  hair: 1.0 },
      ultra:    { aniso: 16, ns: 0.42, rough: 0.84, normal: true,  hair: 1.0 }
    };
    const p = presets[Q.modelPrecision] || presets.ultra;
    const rootObj = window.__body && window.__body.scene; if (!rootObj) return;
    let maxA = 8; try { maxA = av.renderer.capabilities.getMaxAnisotropy(); } catch (e) {}
    rootObj.traverse((o) => {
      if (!o.isMesh && !o.isSkinnedMesh) return;
      const mats = Array.isArray(o.material) ? o.material : [o.material];
      mats.forEach((m) => {
        if (!m) return;
        if (!m.userData.__v8Model) m.userData.__v8Model = { nm: m.normalMap || null, ns: m.normalScale ? m.normalScale.clone() : null, nmName: m.name || '' };
        const b = m.userData.__v8Model;
        if (m.name === '皮肤' || m.name === '__skin' || (m.map && m.map.isCanvasTexture)) {
          ['map', 'normalMap', 'roughnessMap'].forEach((k) => { const tx = m[k]; if (tx) { try { tx.anisotropy = Math.min(maxA, p.aniso); tx.needsUpdate = true; } catch (e) {} } });
          if (b.nm) { if (p.normal) { m.normalMap = b.nm; if (b.ns) m.normalScale.set(b.ns.x * (p.ns / 0.42), b.ns.y * (p.ns / 0.42)); } else { m.normalMap = null; } }
          m.roughness = p.rough; m.needsUpdate = true;
        } else {
          ['map', 'normalMap'].forEach((k) => { const tx = m[k]; if (tx) { try { tx.anisotropy = Math.min(maxA, Math.max(2, p.aniso)); } catch (e) {} } });
          if (o.material && /hair|发/i.test(m.name || '') && m.opacity != null) { m.opacity = clamp((m.userData.__v8Op || m.opacity), 0, 1); }
        }
      });
    });
  }
  function applyCanvasFilter() {
    const cv = av.renderer && av.renderer.domElement; if (!cv || !cv.style) return;
    let f = 'brightness(' + Q.brightness + '%)';
    if (Q.fallback2) {
      // 兜底 LOD：镜头拉远时人物与场景按最低精度模糊，只有推近才清晰
      const r = av.radius || 3.5;
      const blur = clamp((r - 2.2) * 0.85, 0, 2.4);
      window.__v8Blur = blur;
      if (blur > 0.05) f += ' blur(' + blur.toFixed(2) + 'px)';
    } else window.__v8Blur = 0;
    if (cv.style.filter !== f) cv.style.filter = f;
  }
  function applyDynLOD() {
    if (!Q.fallback2) return;
    const now = performance.now(); if (now - lastLod < 350) return; lastLod = now;
    // 半径按负载档位：极简兜底 14m，离人物越远越低精度（隐藏）
    try { if (window.__V8Street && window.__V8Street.active) window.__V8Street.applyDynLOD(fallbackRadius); } catch (e) {}
    // 室内：把远离人物的装饰画/摆件隐藏（房间小，只隐藏最远的墙饰细节）
    try {
      if (window.__V5Room && window.__V5Room.active) {
        const avP = av.groupOffset || { x: 0, z: 0 };
        window.__V5Room.root.traverse((o) => {
          if (o.isLight || o.isMesh === undefined) return;
          if (!o.userData.__v8LodOriginal) o.userData.__v8LodOriginal = o.visible;
          if (o.userData.__v8KeepAlways) return;
        });
      }
    } catch (e) {}
  }
  function applyVolume() {
    try { document.querySelectorAll('audio,video').forEach((a) => { try { a.volume = clamp(Q.volume / 100, 0, 1); } catch (e) {} }); } catch (e) {}
    try { const st = API.state(); if (st && st.ui) st.ui.volume = Q.volume / 100; } catch (e) {}
  }
  function applyAll(heavy) {
    if (heavy !== false) {
      applyResolution(); applyShadows(); applyTextureLevel(); applyModelPrecision();
    }
    applyPostAndFx(); applyCanvasFilter(); applyVolume();
    setPhysState(Q.physics && !Q.fallback2); setGlossState(Q.gloss && !Q.fallback2);
    save(); renderBlock();
  }

  // ---------- 帧率 / 自动逐级降配 / 兜底 ----------
  // 渲染节流：帧率上限 + 垂直同步
  let lastRender = 0, origTickBound = false;
  function hookTick() {
    if (!av || av.__v8QHooked) return; av.__v8QHooked = true;
    const prev = av.tick.bind(av);
    av.tick = function () {
      const now = performance.now();
      if (Q.fpsCap > 0) {
        const interval = 1000 / Q.fpsCap - 0.8;
        if (now - lastRender < interval) return;
      }
      lastRender = now;
      rendered++;
      const r = prev();
      if (Q.fallback2) applyDynLOD();
      return r;
    };
    origTickBound = true;
  }
  setInterval(() => {
    const now = performance.now(); const dt = (now - lastCount) / 1000; if (dt <= 0) return;
    frames = rendered; rendered = 0; lastCount = now;
    if (frames > 0 && dt < 3) { fps = frames / dt; emptyStreak = 0; }
    else if (frames === 0) { emptyStreak++; if (emptyStreak >= 3) fps = 0; }
    if (Q.fpsCap > 0 && fps > 0) fps = Math.min(fps, Q.fpsCap + 2);
    // 自动降配判断（仅在游戏已出帧后；每 1.6s 判定一次）
    if (fps > 0 && frames > 0) {
      const low = fps < 27;
      if (Q.auto) {
        if (low) { lowStreak++; goodStreak = 0; } else if (fps > 46) { goodStreak++; lowStreak = 0; } else { lowStreak = 0; }
        if (lowStreak >= 2) {
          lowStreak = 0;
          if (tierIdx < TIER_ORDER.length - 1) {
            tierIdx++; autoMul = 1;
            Object.assign(Q, tierFrom(TIER_ORDER[tierIdx]));
            applyAll(true);
            toast('检测到卡顿 · 自动降配 → ' + TIERS[Q.tier].label + '（' + Math.round(fps) + ' FPS）');
          } else {
            // 极简档仍卡：兜底 1 关闭物理 / 水光肌
            if (!Q.fallback1) {
              Q.fallback1 = true; Q.physics = false; Q.gloss = false; Q.effects = false; Q.veg = 0; Q.post = false;
              applyAll(true);
              toast('极简仍卡 · 已关闭物理效果与水光肌');
            } else if (!Q.fallback2) {
              Q.fallback2 = true; fallbackRadius = 14; lastLod = 0;
              applyAll(true);
              toast('最低兜底 · 只渲染角色附近，拉近镜头才清晰');
            }
          }
        }
        // 连续高帧率时逐级回升（不影响手动选档）
        if (goodStreak >= 8 && tierIdx > 0 && !Q.fallback1 && !Q.fallback2) {
          goodStreak = 0; tierIdx--; autoMul = 1; Object.assign(Q, tierFrom(TIER_ORDER[tierIdx])); applyAll(true);
          toast('帧率稳定 · 画质自动回升 → ' + TIERS[Q.tier].label);
        }
      }
    }
    updateLive();
    if (Q.fallback2) applyCanvasFilter();
  }, 800);
  setInterval(applyDynLOD, 350);

  // ---------- 负载条 ----------
  function loadInfo() {
    const target = Q.fpsCap > 0 ? Q.fpsCap : 60;
    const load = fps > 0 ? clamp((target / Math.max(fps, 1)) / 1.25, 0, 1.6) : 0; // 目标帧率越吃紧负载越高
    const pct = Math.round(clamp(load, 0, 1) * 100);
    const level = fps === 0 ? 0 : (fps >= 42 && load < 0.78) ? 0 : (fps >= 26 ? 1 : 2);
    return { pct, level, fps };
  }
  function updateLive() {
    if (!blockEl || !document.body.contains(blockEl)) return;
    const li = loadInfo();
    const f = blockEl.querySelector('#v8qFps'); if (f) f.textContent = (fps > 0 ? Math.round(fps) : '--') + ' FPS';
    const ra = blockEl.querySelector('#v8qRatio'); if (ra) ra.textContent = (window.__v8Ratio || 1).toFixed(2) + '×';
    const auto = blockEl.querySelector('#v8qAutoState');
    if (auto) auto.textContent = Q.fallback2 ? '兜底 LOD 模式' : Q.fallback1 ? '保底模式 · ' + TIERS[Q.tier].label : Q.auto ? '自动监测 · ' + TIERS[Q.tier].label : '手动 · ' + TIERS[Q.tier].label;
    const bar = blockEl.querySelector('#v8qLoadBar'), pct = blockEl.querySelector('#v8qLoadPct'), tip = blockEl.querySelector('#v8qLoadTip');
    if (bar) { bar.style.width = li.pct + '%'; bar.style.background = li.level === 0 ? 'linear-gradient(90deg,#3ddc84,#7bf0a8)' : li.level === 1 ? 'linear-gradient(90deg,#f5c84c,#ffd97a)' : 'linear-gradient(90deg,#ff5252,#ff8a65)'; }
    if (pct) pct.textContent = fps > 0 ? li.pct + '%' : '--';
    if (tip) { tip.textContent = fps === 0 ? '等待出帧…' : li.level === 0 ? '流畅' : li.level === 1 ? '一般 · 接近阈值' : '高负载 · 触发降配'; tip.style.color = li.level === 0 ? '#7bf0a8' : li.level === 1 ? '#ffd97a' : '#ff8a8a'; }
  }

  // ---------- 画质面板注入 ----------
  const CSS = `
  #v8QualityBlock{padding:2px 0 8px}
  #v8QualityBlock .v8q-live{border:1px solid rgba(255,255,255,.1);background:rgba(255,255,255,.04);border-radius:14px;padding:10px 12px;margin-bottom:10px}
  #v8QualityBlock .v8q-live-top{display:flex;align-items:center;gap:8px;font-size:11px;color:#d9cbb2}
  #v8QualityBlock .v8q-live-top b{color:#fff8ea;font-variant-numeric:tabular-nums}
  #v8QualityBlock .v8q-live-top i{margin-left:auto;font-style:normal;font-size:10.5px;color:#ecd2a2;background:rgba(197,154,96,.20);padding:2px 8px;border-radius:999px}
  #v8QualityBlock .v8q-load-row{display:flex;align-items:center;gap:8px;margin-top:8px}
  #v8QualityBlock .v8q-load-track{flex:1;height:8px;border-radius:999px;background:rgba(255,255,255,.09);overflow:hidden}
  #v8QualityBlock .v8q-load-track i{display:block;height:100%;width:0%;border-radius:999px;transition:width .35s ease,background .35s ease}
  #v8QualityBlock .v8q-load-row b{font-size:11px;min-width:34px;text-align:right;font-variant-numeric:tabular-nums}
  #v8QualityBlock .v8q-load-row em{font-size:10.5px;font-style:normal;min-width:74px;text-align:right}
  #v8QualityBlock .v8q-sec{margin:10px 0 0}
  #v8QualityBlock .v8q-sec-t{font-size:11px;font-weight:700;color:#f0e4cc;letter-spacing:.02em;margin:0 0 6px;display:flex;justify-content:space-between;align-items:center}
  #v8QualityBlock .v8q-sec-t span{font-weight:400;font-size:10px;color:#a99a82}
  #v8QualityBlock .v8q-card{border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035);border-radius:12px;padding:8px 10px}
  #v8QualityBlock .v8q-tiers{display:grid;grid-template-columns:repeat(5,1fr);gap:5px}
  #v8QualityBlock .v8q-tier{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:10px;padding:6px 2px;text-align:center;cursor:pointer;color:#e5d7bd}
  #v8QualityBlock .v8q-tier b{display:block;font-size:11px;font-weight:700}
  #v8QualityBlock .v8q-tier em{display:block;font-style:normal;font-size:8.5px;opacity:.55;margin-top:2px;white-space:nowrap}
  #v8QualityBlock .v8q-tier.on{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%);border-color:transparent;color:#1a1408;box-shadow:0 4px 14px rgba(0,0,0,.35)}
  #v8QualityBlock .v8q-row{display:flex;align-items:center;justify-content:space-between;gap:10px;padding:5px 0;font-size:11.5px;color:#ddcfb6}
  #v8QualityBlock .v8q-row em{display:block;font-style:normal;font-size:9.5px;color:#a99a82;margin-top:1px}
  #v8QualityBlock .v8q-row input[type=range]{width:46%;accent-color:#d9b477}
  #v8QualityBlock .v8q-row b.v{min-width:42px;text-align:right;font-size:10.5px;color:#e7c993;font-variant-numeric:tabular-nums}
  #v8QualityBlock .v8q-chips{display:flex;gap:4px;flex-wrap:wrap;justify-content:flex-end}
  #v8QualityBlock .v8q-chip{border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.04);border-radius:8px;padding:4px 8px;font-size:10px;color:#e2d4bb;cursor:pointer}
  #v8QualityBlock .v8q-chip.on{background:rgba(197,154,96,.36);border-color:rgba(236,204,150,.7);color:#fff8ea}
  #v8QualityBlock .v8q-sw{width:38px;height:21px;border-radius:999px;background:rgba(255,255,255,.14);border:0;position:relative;cursor:pointer;flex:0 0 auto}
  #v8QualityBlock .v8q-sw:after{content:'';position:absolute;left:2px;top:2px;width:17px;height:17px;border-radius:50%;background:#fff;transition:left .18s ease}
  #v8QualityBlock .v8q-sw.on{background:linear-gradient(90deg,#d2ab70,#f1d8a8)}
  #v8QualityBlock .v8q-sw.on:after{left:19px}
  #v8QualityBlock .v8q-note{font-size:10px;line-height:1.6;color:#a99a82;margin:7px 2px 0}
  #v8QualityBlock .v8q-btns{display:flex;gap:6px;margin-top:8px}
  #v8QualityBlock .v8q-btn{flex:1;border:1px solid rgba(255,236,204,.14);background:rgba(255,242,216,.05);color:#f0e2c8;border-radius:10px;padding:7px 4px;font-size:10.5px;font-weight:600;cursor:pointer}
  #v8QualityBlock .v8q-btn:hover{background:rgba(197,154,96,.24)}
  #v8QualityBlock .v8q-badge{display:inline-block;margin-left:4px;padding:1px 5px;border-radius:5px;background:rgba(197,154,96,.24);color:#ecd2a2;font-size:9px;font-weight:600}
  #v2VisualBody .v2-pane.v8q-on > *:not(#v8QualityBlock){display:none!important}
  `;
  let blockEl = null;
  function sw(key, label, sub) { return `<div class="v8q-row"><span>${label}${sub ? '<em>' + sub + '</em>' : ''}</span><button type="button" class="v8q-sw ${Q[key] ? 'on' : ''}" data-v8q-tog="${key}" role="switch" aria-checked="${!!Q[key]}"></button></div>`; }
  function row(key, label, sub, min, max, step, unit, fmt) {
    const v = Q[key]; const shown = fmt ? fmt(v) : (unit === '×' ? Number(v).toFixed(2) + '×' : Math.round(v) + (unit || ''));
    return `<div class="v8q-row"><span>${label}${sub ? '<em>' + sub + '</em>' : ''}</span><input type="range" data-v8q-r="${key}" min="${min}" max="${max}" step="${step}" value="${v}"><b class="v" data-v8q-v="${key}">${shown}</b></div>`;
  }
  function chips(key, items, cb) {
    return `<div class="v8q-chips">${items.map((it) => `<button type="button" class="v8q-chip ${String(Q[key]) === String(it[0]) ? 'on' : ''}" data-v8q-c="${key}" data-v8q-val="${it[0]}">${it[1]}</button>`).join('')}</div>`;
  }
  function blockHtml() {
    const li = loadInfo();
    let h = `<div id="v8QualityBlock">
      <div class="v8q-live"><div class="v8q-live-top"><span>实时</span><b id="v8qFps">${fps > 0 ? Math.round(fps) + ' FPS' : '-- FPS'}</b><span>渲染倍率</span><b id="v8qRatio">${(window.__v8Ratio || 1).toFixed(2)}×</b><i id="v8qAutoState">${Q.fallback2 ? '兜底 LOD 模式' : Q.fallback1 ? '保底模式 · ' + TIERS[Q.tier].label : Q.auto ? '自动监测 · ' + TIERS[Q.tier].label : '手动 · ' + TIERS[Q.tier].label}</i></div>
        <div class="v8q-load-row"><span style="font-size:10.5px;color:#b9aa90">负载</span><div class="v8q-load-track"><i id="v8qLoadBar" style="width:${li.pct}%"></i></div><b id="v8qLoadPct">${fps > 0 ? li.pct + '%' : '--'}</b><em id="v8qLoadTip" style="color:${li.level === 0 ? '#7bf0a8' : li.level === 1 ? '#ffd97a' : '#ff8a8a'}">${fps === 0 ? '等待出帧…' : li.level === 0 ? '流畅' : li.level === 1 ? '一般 · 接近阈值' : '高负载 · 触发降配'}</em></div>
      </div>
      <div class="v8q-sec"><div class="v8q-sec-t">画质档位 v8 <span>自动降配按 极致 → 高清 → 均衡 → 轻量 → 极简 顺序检测</span></div>
        <div class="v8q-tiers">${TIER_ORDER.map((k) => `<button type="button" class="v8q-tier ${Q.tier === k ? 'on' : ''}" data-v8q-tier="${k}"><b>${TIERS[k].label}</b><em>${TIERS[k].sub}</em></button>`).join('')}</div>
        <div class="v8q-card" style="margin-top:7px">${sw('auto', '自动降配', '默认开启 · 从极致开始逐级检测，卡顿就降一档直到不卡')}${sw('vsync', '垂直同步', '跟随屏幕刷新率；关闭后由帧率上限调度')}</div>
        <p class="v8q-note">兜底顺序：极简档仍卡 → 自动关闭物理效果 / 水光肌 → 再卡 → 以人物为圆心只渲染近处（半径 14m），镜头拉远时按最低精度模糊，推近才清晰。</p>
      </div>
      <div class="v8q-sec"><div class="v8q-sec-t">帧率与抗锯齿</div><div class="v8q-card">
        <div class="v8q-row"><span>帧率上限<em>30 / 60 / 90 / 120 / 144 / 无上限</em></span>${chips('fpsCap', [[30, '30'], [60, '60'], [90, '90'], [120, '120'], [144, '144'], [0, '无上限']])}</div>
        ${sw('aa', '抗锯齿', '开启后保住采样倍率，边缘更干净')}
        ${sw('shadows', '阴影', '人物与场景的实时投影')}
        <div class="v8q-row"><span>阴影分辨率<em>512 / 1K / 1.5K / 2K</em></span>${chips('shadowRes', [[512, '512'], [1024, '1K'], [1536, '1.5K'], [2048, '2K']])}</div>
      </div></div>
      <div class="v8q-sec"><div class="v8q-sec-t">纹理 · 后处理 · 特效</div><div class="v8q-card">
        <div class="v8q-row"><span>纹理质量<em>各向异性 & 场景法线细节</em></span>${chips('tex', [[0, '低'], [1, '中'], [2, '高']])}</div>
        ${sw('post', '后处理', '暗角 · 胶片颗粒 · 调色')}
        ${sw('effects', '特效', '樱花瓣 · 电视氛围光 · 场景微摆')}
        <div class="v8q-row"><span>植被<em>行道樱/神社花冠密度</em></span>${chips('veg', [[0, '低'], [1, '中'], [2, '高']])}</div>
      </div></div>
      <div class="v8q-sec"><div class="v8q-sec-t">视距 · 缩放 · 亮度 · 音量</div><div class="v8q-card">
        ${row('viewDist', '视距', '街道远处物体按距离裁剪 16 ~ 80m', 16, 80, 2, 'm')}
        ${row('resScale', '分辨率缩放', '0.50 ~ 1.40 倍原生渲染', 0.5, 1.4, 0.02, '×', (v) => Number(v).toFixed(2) + '×')}
        ${row('brightness', '亮度', '整体画面明度 70% ~ 140%', 70, 140, 1, '%', (v) => Math.round(v) + '%')}
        ${row('volume', '音量', '电视 / 音乐 / 环境音总音量', 0, 100, 1, '%', (v) => Math.round(v) + '%')}
      </div></div>
      <div class="v8q-sec"><div class="v8q-sec-t">人物建模精度 <span>官方皮肤贴图 · 高精度无缝采样</span></div><div class="v8q-card">
        <div class="v8q-row"><span>贴图与法线精度<em>省电 / 精简 / 均衡 / 高清 / 极致</em></span>${chips('modelPrecision', [['saver', '省电'], ['simple', '精简'], ['balanced', '均衡'], ['hd', '高清'], ['ultra', '极致']])}</div>
        ${sw('physics', '物理效果', '领带微摆 · 胸臀惯性 · 长发物理（短发严格跟随骨骼）')}
        ${sw('gloss', '水光肌', '默认关闭 · 高光反射更强')}
      </div></div>
      <div class="v8q-btns"><button type="button" class="v8q-btn" data-v8q-reset>恢复默认画质（自动降配）</button><button type="button" class="v8q-btn" data-v8q-recheck>重新从极致检测</button></div>
    </div>`;
    return h;
  }
  function bindBlock(el) {
    el.addEventListener('click', (e) => {
      e.stopPropagation();
      const tg = e.target.closest('[data-v8q-tog]');
      if (tg) {
        const k = tg.dataset.v8qTog; Q[k] = !Q[k]; tg.classList.toggle('on', !!Q[k]); tg.setAttribute('aria-checked', String(!!Q[k]));
        if (k === 'auto' && Q[k]) { Q.fallback1 = false; Q.fallback2 = false; tierIdx = TIER_ORDER.indexOf(Q.tier); lowStreak = 0; goodStreak = 0; }
        if (k === 'shadows' || k === 'aa') { applyAll(true); }
        else if (k === 'physics' || k === 'gloss') { applyAll(false); }
        else applyAll(false);
        return;
      }
      const tb = e.target.closest('[data-v8q-tier]');
      if (tb) {
        const k = tb.dataset.v8qTier; tierIdx = TIER_ORDER.indexOf(k); autoMul = 1; Q.fallback1 = false; Q.fallback2 = false; lowStreak = 0; goodStreak = 0;
        Object.assign(Q, tierFrom(k)); applyAll(true);
        toast('画质 · ' + TIERS[k].label + (Q.auto ? '（自动降配继续监测）' : '')); return;
      }
      const cb = e.target.closest('[data-v8q-c]');
      if (cb) {
        const k = cb.dataset.v8qC; let v = cb.dataset.v8qVal; v = isNaN(Number(v)) ? v : Number(v);
        Q[k] = v;
        if (k === 'modelPrecision') applyAll(true);
        else if (k === 'fpsCap') { /* 立即生效 */ }
        else if (k === 'tex' || k === 'shadowRes') applyAll(true);
        else applyAll(false);
        return;
      }
      if (e.target.closest('[data-v8q-reset]')) {
        Object.assign(Q, DEF); Q.auto = true; tierIdx = 0; autoMul = 1; Q.tier = 'ultra'; Object.assign(Q, tierFrom('ultra')); Q.auto = true;
        applyAll(true); toast('画质已恢复默认 · 自动降配从极致开始检测'); return;
      }
      if (e.target.closest('[data-v8q-recheck]')) {
        Q.auto = true; Q.fallback1 = false; Q.fallback2 = false; tierIdx = 0; autoMul = 1; lowStreak = 0; goodStreak = 0;
        Object.assign(Q, tierFrom('ultra')); Q.auto = true; applyAll(true); toast('重新开始卡顿检测：极致 → 逐级降配'); return;
      }
    });
    el.addEventListener('input', (e) => {
      e.stopPropagation();
      const r = e.target.closest('[data-v8q-r]'); if (!r) return;
      const k = r.dataset.v8qR; const v = parseFloat(r.value) || 0; Q[k] = v;
      const vv = el.querySelector('[data-v8q-v="' + k + '"]');
      if (vv) { if (k === 'resScale') vv.textContent = v.toFixed(2) + '×'; else if (k === 'viewDist') vv.textContent = Math.round(v) + 'm'; else vv.textContent = Math.round(v) + '%'; }
      if (k === 'resScale') { Q.tier = 'custom'; }
      if (k === 'viewDist') { /* applied in LOD / fog */ }
      applyAll(k === 'resScale');
      // 注：拖动滑杆时不整体重绘，避免滑块被替换导致拖动中断
      const tb = el.querySelector('.v8q-tier.on'); if (tb && k === 'resScale') tb.classList.remove('on');
    });
  }
  function ensureBlock(force) {
    const body = document.getElementById('v2VisualBody'); if (!body) return;
    const pane = body.querySelector('.v2-pane[data-v2-pane="quality"]'); if (!pane) return;
    if (!pane.classList.contains('v8q-on')) pane.classList.add('v8q-on');
    const old = pane.querySelector('#v8QualityBlock');
    if (old && !force && old === blockEl) return;
    const tmp = document.createElement('div'); tmp.innerHTML = blockHtml(); const nb = tmp.firstElementChild;
    if (old) old.replaceWith(nb); else pane.insertBefore(nb, pane.firstChild);
    blockEl = nb; bindBlock(nb); updateLive();
  }
  function renderBlock() {
    if (!document.getElementById('v2VisualBody')) return;
    // 只在面板打开/画质页存在时重绘，减少无谓 DOM 写入
    const panel = document.getElementById('v2Visual');
    if (panel && panel.classList.contains('open')) ensureBlock(true);
  }
  function initUI() {
    if (document.getElementById('v8qStyle')) return;
    const st = document.createElement('style'); st.id = 'v8qStyle'; st.textContent = CSS; document.head.appendChild(st);
    const target = document.body;
    const obs = new MutationObserver(() => { try { if (!document.getElementById('v8QualityBlock') && !window.__v8Injecting) { window.__v8Injecting = true; ensureBlock(false); setTimeout(() => { window.__v8Injecting = false; }, 0); } } catch (e) {} });
    obs.observe(target, { childList: true, subtree: true });
    // 点击左侧「画面」时注入
    document.addEventListener('click', (e) => { if (e.target.closest && e.target.closest('.rail-btn[data-visual2]')) setTimeout(() => ensureBlock(false), 80); }, true);
    // 拦截旧画质按钮（若旧 DOM 仍可见）
    document.addEventListener('click', (e) => {
      const q = e.target.closest && e.target.closest('#v2VisualBody [data-v2-q]');
      if (q) { e.preventDefault(); e.stopImmediatePropagation(); const map = { low: 'lite', mid: 'balanced', high: 'high', ultra: 'ultra' }; const k = map[q.dataset.v2q] || 'ultra'; tierIdx = TIER_ORDER.indexOf(k); autoMul = 1; Q.fallback1 = false; Q.fallback2 = false; Object.assign(Q, tierFrom(k)); applyAll(true); }
    }, true);
    setInterval(() => { try { const p = document.getElementById('v2Visual'); if (p && p.classList.contains('open') && !document.getElementById('v8QualityBlock')) ensureBlock(false); } catch (e) {} }, 500);
    ensureBlock();
  }
  // 视距/兜底雾与植被联动
  const _origApplyAll = applyAll;
  function applyViewDist() {
    try {
      const fog = av.scene && av.scene.fog;
      if (fog && window.__V8Street && window.__V8Street.active) { const d = Q.fallback2 ? 22 : Math.max(22, Q.viewDist); fog.near = d * 0.42; fog.far = d * 1.08; }
    } catch (e) {}
  }
  const _applyAll2 = applyAll;
  applyAll = function (heavy) { _applyAll2(heavy); applyViewDist(); };

  hookTick();
  setTimeout(() => { hookTick(); initUI(); applyAll(true); }, 900);
  if (document.readyState !== 'loading') setTimeout(initUI, 300);
  window.__V8Quality = {
    state: Q, tiers: TIERS, apply: () => applyAll(true), get fps() { return fps; }, get load() { return loadInfo(); }, setTier(k) { if (!TIERS[k]) return; tierIdx = TIER_ORDER.indexOf(k); Q.fallback1 = false; Q.fallback2 = false; Object.assign(Q, tierFrom(k)); applyAll(true); },
    setAuto(on) { Q.auto = !!on; if (on) { Q.fallback1 = false; Q.fallback2 = false; } save(); updateLive(); },
    refreshUI: ensureBlock
  };
  console.log('[v8] quality / auto-downgrade system ready');
})();
