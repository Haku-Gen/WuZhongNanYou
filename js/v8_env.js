/* js/v8_env.js — v8 环境 / 时间系统
   时间：可自由定格 / 自动流逝 / 与现实时间同步；白天、黄昏、夜晚自动驱动天空、太阳、雾与室内外灯光。
   只给 v8 街道、自建客厅、角色补光使用；不影响旧版面板。 */
(function () {
  'use strict';
  const T = window.THREE;
  const API = window.__ling;
  if (!T || !API) return;
  const av = API.AV;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const KEY = 'v8_env_v1';
  const DEFAULTS = { mode: 'flow', minutes: 14 * 60 + 30, fixed: 14 * 60 + 30, speed: 2.0 }; // speed: 游戏分钟 / 现实秒
  let S = Object.assign({}, DEFAULTS);
  try { const d = JSON.parse(localStorage.getItem(KEY) || 'null'); if (d && typeof d === 'object') Object.assign(S, d); } catch (e) {}
  function save() { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) {} }

  // ---------- 注册的场景（客厅 / 街道） ----------
  const groups = [];
  function register(root, kind, opts) {
    if (!root) return;
    const rec = { root, kind: kind || 'room', lights: [], opts: opts || {}, tags: [] };
    root.traverse((o) => {
      if (o.isLight && !o.userData.__v8Base) {
        // 场景自带的灯（不是角色补光）
        o.userData.__v8Base = o.intensity;
        if (o.isPointLight || o.isSpotLight) rec.lights.push(o);
      }
      if (o.userData && o.userData.__v8Emissive && o.material && o.material.emissive) {
        o.userData.__v8EmBase = o.material.emissiveIntensity || 1;
        rec.tags.push(o);
      }
    });
    groups.push(rec);
    apply();
    return rec;
  }
  function activeRec() {
    const out = [];
    groups.forEach((g) => {
      if (g.kind === 'room' && window.__V5Room && window.__V5Room.active) out.push(g);
      else if (g.kind === 'street' && window.__V8Street && window.__V8Street.active) out.push(g);
    });
    return out;
  }

  // ---------- 天空穹顶 ----------
  const skyMat = new T.ShaderMaterial({
    side: T.BackSide, depthWrite: false, fog: false,
    uniforms: {
      top: { value: new T.Color(0x3d7fd6) }, mid: { value: new T.Color(0x9cc8f2) },
      bot: { value: new T.Color(0xfbe7cf) }, sunDir: { value: new T.Vector3(-0.5, 0.6, 0.3) },
      sunCol: { value: new T.Color(0xfff2cf) }, night: { value: 0 }
    },
    vertexShader: 'varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `
      varying vec3 vP; uniform vec3 top,mid,bot,sunCol,sunDir; uniform float night;
      void main(){
        vec3 p=normalize(vP);
        float h=clamp(p.y*0.5+0.5,0.0,1.0);
        vec3 c=mix(bot,mid,smoothstep(0.40,0.62,h));
        c=mix(c,top,smoothstep(0.58,0.95,h));
        float sd=max(dot(p,normalize(sunDir)),0.0);
        c+=sunCol*(pow(sd,180.0)*1.1+pow(sd,9.0)*0.16)*(1.0-night*0.93);
        // 夜晚星点
        float st=fract(sin(dot(floor(p*420.0),vec3(12.9898,78.233,45.164)))*43758.5453);
        c+=vec3(0.95,0.97,1.0)*step(0.9975,st)*night*smoothstep(0.45,0.8,h)*0.85;
        gl_FragColor=vec4(c,1.0);
      }`
  });
  let sky = null, sunSprite = null;
  function ensureSky() {
    if (sky || !av || !av.scene) return;
    sky = new T.Mesh(new T.SphereGeometry(85, 32, 20), skyMat);
    sky.frustumCulled = false; sky.renderOrder = -50; sky.name = 'v8_sky_dome'; sky.visible = false;
    av.scene.add(sky);
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d');
    const g = x.createRadialGradient(64, 64, 0, 64, 64, 64); g.addColorStop(0, 'rgba(255,250,230,1)'); g.addColorStop(.18, 'rgba(255,238,190,.95)'); g.addColorStop(.45, 'rgba(255,204,130,.35)'); g.addColorStop(1, 'rgba(255,190,110,0)');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128);
    const t = new T.CanvasTexture(c);
    sunSprite = new T.Sprite(new T.SpriteMaterial({ map: t, transparent: true, depthWrite: false, depthTest: true, blending: T.AdditiveBlending, fog: false }));
    sunSprite.scale.set(18, 18, 1); sunSprite.name = 'v8_sun_disc'; sky.add(sunSprite);
  }

  // ---------- 颜色 / 时段计算 ----------
  function clockMinutes() {
    if (S.mode === 'real') { const d = new Date(); return d.getHours() * 60 + d.getMinutes() + d.getSeconds() / 60; }
    return ((S.minutes % 1440) + 1440) % 1440;
  }
  function compute(min) {
    const h = min / 60;
    // 6:00 日出，18:30 日落
    const dayPhase = clamp((h - 6.0) / 12.5, 0, 1);
    const elev = Math.sin(dayPhase * Math.PI);           // 0..1..0 (夜晚为 0)
    const isDayArc = h >= 6.0 && h <= 18.5;
    const sunY = isDayArc ? Math.max(0.02, elev) : 0.0;
    const sunDir = new T.Vector3(-0.72, 0.12 + sunY * 1.05, 0.36 + Math.sin((h - 6) / 12.5 * Math.PI * 0.5) * 0.3).normalize();
    const day = isDayArc ? Math.pow(clamp(elev, 0, 1), 0.42) : 0;
    const golden = isDayArc ? Math.pow(1 - Math.abs(elev - 0.0), 3.0) : 0;
    const dusk = clamp((isDayArc ? Math.max(0, 1 - elev * 3.2) : 1) * (h > 16 || h < 8 ? 1 : 0.25), 0, 1);
    const night = 1 - day;
    const warm = clamp(golden * 1.1, 0, 1);
    const lerpC = (a, b, t) => new T.Color(a).lerp(new T.Color(b), t);
    // 天空色
    const topNight = new T.Color(0x070d20), midNight = new T.Color(0x101d3c), botNight = new T.Color(0x1c2742);
    const topDay = new T.Color(0x2b6fd0), midDay = new T.Color(0x8fc4f4), botDay = new T.Color(0xe9f2fb);
    const topDusk = new T.Color(0x3a4d8c), midDusk = new T.Color(0xe98f6b), botDusk = new T.Color(0xffd29a);
    let top = topNight.clone().lerp(topDay, day), mid = midNight.clone().lerp(midDay, day), bot = botNight.clone().lerp(botDay, day);
    top.lerp(topDusk, warm * 0.75); mid.lerp(midDusk, warm * 0.8); bot.lerp(botDusk, warm * 0.85);
    const sunCol = lerpC(0xfff1d6, 0xffb070, warm);
    return { h, day, night, warm, dusk, elev, sunDir, top, mid, bot, sunCol };
  }
  function fmtTime(min) {
    const m = Math.floor(((min % 1440) + 1440) % 1440); const hh = Math.floor(m / 60), mm = m % 60;
    return (hh < 10 ? '0' : '') + hh + ':' + (mm < 10 ? '0' : '') + mm;
  }
  function phaseName(c) { if (c.day > 0.72 && c.warm < 0.35) return '白天'; if (c.day > 0.25 && c.warm >= 0.35) return '黄昏'; if (c.day > 0.3) return '清晨'; if (c.day > 0.02) return '暮色'; return '夜晚'; }

  // ---------- 应用 ----------
  let lastAppliedMin = -999, lastKey = '';
  function apply(force) {
    if (!av || !av.scene) return;
    ensureSky();
    const min = clockMinutes();
    const c = compute(min);
    const key = Math.round(min * 4) + '|' + (window.__V5Room && window.__V5Room.active ? 'r' : '') + (window.__V8Street && window.__V8Street.active ? 's' : '');
    // 天空始终更新（每 15 游戏分钟或强制）
    const inRoom = !!(window.__V5Room && window.__V5Room.active);
    const inStreet = !!(window.__V8Street && window.__V8Street.active);
    if (force || lastAppliedMin !== Math.round(min * 4) || lastKey !== key) {
      lastAppliedMin = Math.round(min * 4); lastKey = key;
      skyMat.uniforms.top.value.copy(c.top); skyMat.uniforms.mid.value.copy(c.mid); skyMat.uniforms.bot.value.copy(c.bot);
      skyMat.uniforms.sunDir.value.copy(c.sunDir); skyMat.uniforms.sunCol.value.copy(c.sunCol); skyMat.uniforms.night.value = c.night;
      if (sunSprite) { sunSprite.position.copy(c.sunDir).multiplyScalar(72); sunSprite.material.opacity = c.day > 0.02 ? 0.9 : 0.0; sunSprite.material.color.copy(c.sunCol); sunSprite.scale.setScalar(16 + c.warm * 14); }
      if (sky) sky.visible = (inRoom || inStreet);
      // 天空穹顶半径 85：必须把相机远裁剪面放远，否则窗口/街道外景会被裁成黑屏
      try {
        if (!av.__v8OrigFar) av.__v8OrigFar = av.camera.far || 60;
        if (inRoom || inStreet) { if (av.camera.far < 180) { av.camera.far = 180; av.camera.updateProjectionMatrix(); } }
        else if (av.camera.far === 180) { av.camera.far = av.__v8OrigFar; av.camera.updateProjectionMatrix(); }
      } catch (e) {}

      // 环境灯只作用于当前激活场景；若其它场景（自定义）则由旧系统接管
      if (inRoom || inStreet) {
        const lights = av.lights || {};
        // 统一：先按场景重算
        if (inStreet) {
          // 街道：明亮日景 / 暖黄昏 / 夜景
          const hemi = lights.hemi, keyL = lights.key, fill = lights.fill, rim = lights.rim;
          const sunI = 0.05 + c.day * 1.45 * (1 - c.warm * 0.28);
          if (keyL) {
            keyL.color.copy(c.sunCol); keyL.intensity = sunI * 0.92; keyL.position.set(c.sunDir.x * 24, 6 + c.sunDir.y * 26, 7 + c.sunDir.z * 24);
            if (keyL.target) { keyL.target.position.set(0, 0, 8); keyL.target.updateMatrixWorld(); }
            // 街道箱庭范围大：把太阳阴影相机展开到覆盖整条街，开启 2K 柔和阴影
            keyL.castShadow = true;
            try {
              if (keyL.shadow.mapSize.x !== 2048) keyL.shadow.mapSize.set(2048, 2048);
              const sc = keyL.shadow.camera; sc.left = -27; sc.right = 27; sc.top = 27; sc.bottom = -27; sc.near = 0.5; sc.far = 95;
              keyL.shadow.bias = -0.0007; keyL.shadow.normalBias = 0.05; sc.updateProjectionMatrix();
              if (keyL.shadow.map) { keyL.shadow.map.dispose(); keyL.shadow.map = null; }
            } catch (e) {}
          }
          if (hemi) { hemi.color.set(0x0b1024).lerp(new T.Color(0xbfe0ff), c.day).lerp(new T.Color(0xffc9a0), c.warm * 0.45); hemi.groundColor.set(0x151a22).lerp(new T.Color(0x8a8f72), c.day); hemi.intensity = 0.13 + c.day * 0.40; }
          if (fill) fill.intensity = 0.03 + c.day * 0.07;
          if (rim) rim.intensity = 0.025 + c.day * 0.10;
        } else if (inRoom) {
          const hemi = lights.hemi, keyL = lights.key, fill = lights.fill, rim = lights.rim, warmL = lights.warm;
          // 房间内：白天窗外自然光（从 -x 窗口射入），夜晚靠室内暖光
          if (keyL) { keyL.color.copy(c.sunCol); keyL.intensity = 0.05 + c.day * 0.42; keyL.position.set(-4.5, 2.3 + c.sunDir.y * 3.2, 0.6 + c.sunDir.z * 2.0); if (keyL.target) { keyL.target.position.set(0.55, 0.85, -1.2); keyL.target.updateMatrixWorld(); } }
          if (hemi) { hemi.color.set(0x8f97b8).lerp(new T.Color(0xfbf4ea), c.day); hemi.groundColor.set(0x55463d).lerp(new T.Color(0xb6a998), c.day); hemi.intensity = 0.10 + c.day * 0.62; }
          if (fill) fill.intensity = 0.04 + c.day * 0.38;
          if (rim) rim.intensity = 0.03 + c.day * 0.09;
          if (warmL) warmL.intensity = 0.0;
        }
        // 场景灯（点光/聚光）昼夜强弱 + 自发光
        activeRec().forEach((rec) => {
          rec.lights.forEach((li) => {
            const base = li.userData.__v8Base != null ? li.userData.__v8Base : li.intensity;
            if (rec.kind === 'room') {
              // 夜晚室内灯全开，白天只保留柔和氛围
              li.intensity = base * (inRoom ? (0.34 + (1 - c.day) * 0.86) : 1);
            } else {
              // 街道灯具：白天几乎不亮，黄昏/夜晚点亮
              const lit = clamp((0.35 - c.day) / 0.32, 0, 1);
              li.intensity = base * lit;
            }
          });
          rec.tags.forEach((o) => { o.material.emissiveIntensity = (o.userData.__v8EmBase || 1) * (rec.kind === 'street' ? (0.15 + (1 - c.day) * 1.1) : (0.5 + (1 - c.day) * 0.8)); });
        });
        // 雾 / 背景
        if (inStreet) {
          const fogCol = c.bot.clone().lerp(c.top, 0.25);
          av.scene.background = null;
          if (av.scene.fog) { av.scene.fog.color.copy(fogCol); av.scene.fog.near = 34; av.scene.fog.far = 88 - c.night * 22; }
        }
      } else if (sky) {
        sky.visible = false;
      }
      // HUD & panel 同步
      updateHud(c, min);
      syncPanel(min);
      try { window.dispatchEvent(new CustomEvent('v8-time', { detail: { minutes: min, day: c.day, night: c.night, warm: c.warm, phase: phaseName(c) } })); } catch (e) {}
    }
  }

  // ---------- 每帧推进 ----------
  let lastNow = 0;
  function tick(now) {
    if (!lastNow) lastNow = now;
    const dt = Math.min(0.1, (now - lastNow) / 1000); lastNow = now;
    if (S.mode === 'flow') {
      S.minutes = (S.minutes + dt * S.speed) % 1440;
      _acc += dt;
      if (_acc > 0.25) { _acc = 0; apply(); }
    } else {
      _acc += dt;
      if (_acc > 1.0) { _acc = 0; apply(); }
    }
  }
  let _acc = 0;

  // ---------- 面板 UI ----------
  const CSS = `
  #v8EnvBtn{position:absolute;right:14px;top:12px;z-index:34;display:flex;align-items:center;gap:8px;padding:7px 12px;border-radius:999px;background:rgba(12,14,22,.66);border:1px solid rgba(228,196,143,.28);color:#f5e9d2;font:600 12px/1 -apple-system,'PingFang SC',sans-serif;cursor:pointer;backdrop-filter:blur(8px);-webkit-backdrop-filter:blur(8px);user-select:none}
  #v8EnvBtn:hover{background:rgba(197,154,96,.42)}
  #v8EnvBtn svg{width:15px;height:15px;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
  #v8EnvBtn b{font-weight:700;font-variant-numeric:tabular-nums}
  #v8EnvBtn em{font-style:normal;opacity:.75;font-weight:500}
  #v8EnvPanel{position:absolute;right:14px;top:52px;width:286px;max-height:72vh;overflow:auto;z-index:92;background:linear-gradient(165deg,rgba(22,25,38,.97),rgba(11,13,22,.98));border:1px solid rgba(228,196,143,.24);border-radius:18px;padding:14px;box-shadow:0 18px 50px rgba(0,0,0,.48);color:#f3e8d5;font:12px/1.5 -apple-system,'PingFang SC',sans-serif;display:none}
  #v8EnvPanel.open{display:block}
  #v8EnvPanel h3{margin:0 0 2px;font-size:14px;display:flex;align-items:center;justify-content:space-between}
  #v8EnvPanel h3 button{all:unset;cursor:pointer;opacity:.65;font-size:14px;padding:2px 6px}
  #v8EnvPanel p.sub{margin:0 0 10px;font-size:10.5px;opacity:.58}
  .v8e-row{display:flex;gap:6px;margin:8px 0}
  .v8e-chip{flex:1;padding:7px 4px;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,242,216,.045);color:#e6d8bf;font:600 11px/1 inherit;cursor:pointer}
  .v8e-chip.on{background:linear-gradient(160deg,#f1d8a8 0%,#d2ab70 100%);border-color:transparent;color:#1a1408;font-weight:800}
  .v8e-card{border:1px solid rgba(255,255,255,.09);background:rgba(255,255,255,.035);border-radius:12px;padding:10px;margin-top:8px}
  .v8e-lab{display:flex;justify-content:space-between;font-size:11px;margin-bottom:4px;opacity:.92}
  .v8e-lab b{color:#e7c993;font-variant-numeric:tabular-nums}
  .v8e-sl{width:100%;accent-color:#d9b477;height:18px}
  .v8e-presets{display:flex;gap:6px;margin-top:8px}
  .v8e-presets button{flex:1;padding:8px 0;border-radius:10px;border:1px solid rgba(255,255,255,.12);background:rgba(255,255,255,.05);color:#fff;font:600 11px inherit;cursor:pointer}
  .v8e-presets button:hover{background:rgba(197,154,96,.32)}
  .v8e-note{font-size:10px;line-height:1.55;opacity:.5;margin-top:8px}
  `;
  let panel = null, btn = null;
  function buildUI() {
    if (document.getElementById('v8EnvBtn')) return;
    const st = document.createElement('style'); st.textContent = CSS; document.head.appendChild(st);
    const stage = document.getElementById('stage') || document.body;
    btn = document.createElement('button'); btn.id = 'v8EnvBtn'; btn.title = '时间与环境';
    btn.innerHTML = '<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.4M12 19.1v2.4M2.5 12h2.4M19.1 12h2.4M5.2 5.2l1.7 1.7M17.1 17.1l1.7 1.7M18.8 5.2l-1.7 1.7M6.9 17.1l-1.7 1.7"/></svg><b id="v8EnvClock">14:30</b><em id="v8EnvPhase">白天</em>';
    stage.appendChild(btn);
    panel = document.createElement('div'); panel.id = 'v8EnvPanel';
    panel.innerHTML = '<h3><span>时间与环境</span><button id="v8EnvClose" aria-label="关闭">✕</button></h3><p class="sub">定格 / 流逝 / 同步现实时间；夜晚灯光自动点亮，无光源处自然变暗。</p>' +
      '<div class="v8e-row" id="v8EnvModes"><button class="v8e-chip" data-v8emode="fixed">定格</button><button class="v8e-chip" data-v8emode="flow">自动流逝</button><button class="v8e-chip" data-v8emode="real">同步现实</button></div>' +
      '<div class="v8e-card"><div class="v8e-lab"><span>时刻</span><b id="v8EnvTimeVal">14:30</b></div><input class="v8e-sl" type="range" id="v8EnvTime" min="0" max="1439" step="1"></div>' +
      '<div class="v8e-card" id="v8EnvSpeedBox"><div class="v8e-lab"><span>流逝速度</span><b id="v8EnvSpeedVal">2.0 分钟/秒</b></div><input class="v8e-sl" type="range" id="v8EnvSpeed" min="0.2" max="30" step="0.2"></div>' +
      '<div class="v8e-presets"><button data-v8epreset="8.5">清晨 08:30</button><button data-v8epreset="14.5">午后 14:30</button><button data-v8epreset="17.8">黄昏 17:50</button><button data-v8epreset="21.5">夜晚 21:30</button></div>' +
      '<p class="v8e-note">白天窗外为真实街景与天空；入夜后客厅吊灯、落地灯、壁灯与电视背光自动开启；街道路灯与神社灯笼点亮。时间与模式会自动保存。</p>';
    stage.appendChild(panel);
    btn.addEventListener('click', (e) => { e.preventDefault(); e.stopPropagation(); panel.classList.toggle('open'); if (panel.classList.contains('open')) syncPanel(clockMinutes()); });
    panel.addEventListener('click', (e) => { e.stopPropagation(); });
    document.getElementById('v8EnvClose').onclick = () => panel.classList.remove('open');
    panel.querySelectorAll('[data-v8emode]').forEach((b) => b.onclick = () => setMode(b.dataset.v8emode));
    panel.querySelectorAll('[data-v8epreset]').forEach((b) => b.onclick = () => { S.mode = 'fixed'; S.mode = 'flow'; S.minutes = parseFloat(b.dataset.v8epreset) * 60; S.fixed = S.minutes; save(); apply(true); syncPanel(S.minutes); });
    const tr = document.getElementById('v8EnvTime');
    tr.addEventListener('input', () => { S.minutes = parseFloat(tr.value); S.fixed = S.minutes; if (S.mode === 'real') S.mode = 'fixed'; save(); apply(true); syncPanel(S.minutes); });
    const sp = document.getElementById('v8EnvSpeed');
    sp.addEventListener('input', () => { S.speed = parseFloat(sp.value); if (S.mode === 'fixed') S.mode = 'flow'; save(); syncPanel(clockMinutes()); });
    syncPanel(clockMinutes());
  }
  function updateHud(c, min) {
    const ck = document.getElementById('v8EnvClock'); if (ck) ck.textContent = fmtTime(min) + (S.mode === 'fixed' ? ' · 定格' : S.mode === 'real' ? ' · 现实' : '');
    const ph = document.getElementById('v8EnvPhase'); if (ph) ph.textContent = phaseName(c);
    const tv = document.getElementById('v8EnvTimeVal'); if (tv) tv.textContent = fmtTime(min);
  }
  function syncPanel(min) {
    if (!panel) return;
    panel.querySelectorAll('[data-v8emode]').forEach((b) => b.classList.toggle('on', b.dataset.v8emode === S.mode));
    const tr = document.getElementById('v8EnvTime'); if (tr && document.activeElement !== tr) tr.value = Math.round(min);
    const sp = document.getElementById('v8EnvSpeed'); if (sp) sp.value = S.speed;
    const sv = document.getElementById('v8EnvSpeedVal'); if (sv) sv.textContent = Number(S.speed).toFixed(1) + ' 分钟/秒';
    const sb = document.getElementById('v8EnvSpeedBox'); if (sb) sb.style.opacity = S.mode === 'flow' ? '1' : '.45';
  }
  function setMode(m) { if (m === 'real') { S.mode = 'real'; } else if (m === 'fixed') { S.fixed = S.minutes; S.mode = 'fixed'; } else { S.mode = 'flow'; } save(); apply(true); syncPanel(clockMinutes()); }
  function setTime(hours) { if (hours == null) return; S.minutes = ((hours % 24) + 24) % 24 * 60; S.fixed = S.minutes; if (S.mode === 'real') S.mode = 'fixed'; save(); apply(true); syncPanel(clockMinutes()); }

  // 给渲染循环挂钩（avatar.tick 每帧调用）
  function hookLoop() {
    if (!av || av.__v8EnvHooked) return; av.__v8EnvHooked = true;
    const origTick = av.tick.bind(av);
    av.tick = function () { const r = origTick(); try { tick(performance.now()); } catch (e) {} return r; };
  }
  window.addEventListener('DOMContentLoaded', () => { setTimeout(() => { buildUI(); hookLoop(); apply(true); }, 600); });
  if (document.readyState !== 'loading') setTimeout(() => { buildUI(); hookLoop(); apply(true); }, 600);

  window.__V8Env = {
    state: S, register, apply: (f) => apply(f !== false), setMode, setTime, clockMinutes, compute, fmtTime, phaseName,
    tick, get sky() { return sky; }, get sunSprite() { return sunSprite; }
  };

  // 修复：妆容面板在关闭状态被挂到 body 直属时，任何宽度下都必须隐藏（只允许嵌入 #v5BeautyHost 时显示）
  try {
    const st = document.createElement('style');
    st.textContent = 'body > #studioPanel{display:none!important}';
    document.head.appendChild(st);
  } catch (e) {}
})();
