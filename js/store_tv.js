/* js/store_tv.js */
/* ============================================================================
 * store_tv.js v2 — v5.5 扩展层（加载于 enhance.js 之后）
 *  · 编辑空间（蓝天 + 白网格人台）
 *  · 3D 电视：真实网页 iframe 透视投影到电视屏上（触屏可交互）+ 遥控面板 + 悬浮窗 + 灯光 + 远处声音
 *  · 商店 / 电视 / 互动 / 场景编辑：全部接入左侧 sidebar 面板（原生 SVG 图标）
 *  · 自定义场景（创造模式）
 * ========================================================================== */
(function () {
  'use strict';
  const T = window.THREE;
  const CAT = window.AVATAR_CATALOG;
  if (!T) return;
  const $ = (s, r) => (r || document).querySelector(s);
  const $$ = (s, r) => Array.from((r || document).querySelectorAll(s));
  const clamp = (v, a, b) => (v < a ? a : (v > b ? b : v));
  const num = (v, d) => { v = Number(v); return isFinite(v) ? v : d; };
  const AVget = () => { try { return window.__ling && window.__ling.AV; } catch (e) { return null; } };
  const STget = () => { try { return window.__ling && window.__ling.state(); } catch (e) { return null; } };
  const toast = (t) => { try { if (window.toast) window.toast(t); else console.log(t); } catch (e) {} };
  const refresh = () => { try { if (window.refreshPanels) window.refreshPanels(); } catch (e) {} };

  const style = document.createElement('style');
  style.textContent = `
  html body .cam-fab#camFab{display:none !important;}
  #v54-tvframe{position:absolute;left:0;top:0;transform-origin:0 0;border:0;z-index:4;background:#000;display:none;border-radius:3px;box-shadow:0 0 0 1px rgba(0,0,0,.6);pointer-events:none !important;will-change:transform,clip-path;backface-visibility:hidden;}
  #v54-float{position:fixed;right:10px;top:80px;z-index:70;width:min(480px,calc(100vw - 20px));height:min(560px,58vh);background:#0d1018;border:1px solid rgba(255,255,255,.2);border-radius:14px;display:none;flex-direction:column;overflow:hidden;box-shadow:0 12px 40px rgba(0,0,0,.6);resize:both;}
  #v54-float.on{display:flex;}
  #v54-float .fh{display:flex;align-items:center;gap:6px;padding:6px 8px;background:#151a2a;font-size:12px;color:#cfd6ea;}
  #v54-float .fh input{flex:1;min-width:0;background:#0c0f18;border:1px solid rgba(255,255,255,.12);border-radius:8px;color:#dfe5f5;padding:4px 6px;font-size:11px;}
  #v54-float iframe{flex:1;width:100%;border:0;background:#fff;}
  #v54-float .ff{font-size:10px;color:#8f9ab5;padding:4px 8px;}
  .v54-cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(158px,1fr));gap:8px;}
  .v54-card{background:rgba(255,255,255,.035);border:1px solid rgba(255,255,255,.08);border-radius:12px;padding:9px 10px;display:flex;flex-direction:column;gap:5px;}
  .v54-card b{font-size:12.5px;line-height:1.35;}
  .v54-card em{font-style:normal;font-size:10px;color:#93a0bf;line-height:1.4;}
  .v54-card .tag{display:inline-block;font-size:9.5px;color:#ffd9a0;border:1px solid rgba(255,217,160,.35);border-radius:6px;padding:1px 5px;margin:0 4px 3px 0;}
  .v54-card .btns{display:flex;gap:5px;margin-top:2px;flex-wrap:wrap;}
  .v54-card .btns button{font-size:11px;padding:5px 8px;}
  .v54-note{font-size:10.5px;color:#8d99b6;line-height:1.55;margin:6px 0 10px;}
  .v54-tvstate{font-size:11px;color:#cfd6ea;background:rgba(255,255,255,.04);border:1px solid rgba(255,255,255,.07);border-radius:10px;padding:8px 10px;line-height:1.5;word-break:break-all;}
  .v54-dpad{display:grid;grid-template-columns:repeat(3,1fr);gap:5px;max-width:220px;margin:6px auto;}
  .v54-dpad button{height:36px;}
  .v54-btnrow{display:flex;flex-wrap:wrap;gap:6px;margin:6px 0;}
  .v54-btnrow button{font-size:11.5px;}
  .v54-btnrow button.primary{background:#3550b8;border-color:#4d6af0;}
  .v54-objs{display:flex;flex-wrap:wrap;gap:5px;margin:4px 0;}
  .v54-objs button{font-size:11px;}
  .v54-objs button.on{background:#3550b8;border-color:#4d6af0;}
  .tvp-vpbar{display:flex;align-items:center;gap:6px;padding:8px 10px;margin:2px 0 8px;border:1px solid rgba(255,255,255,.09);border-radius:12px;background:rgba(255,255,255,.03);}
  .tvp-vpbar>span{font-size:11px;color:#9aa6c2;letter-spacing:.4px;flex:none;margin-right:2px;}
  .tvp-vpbar button{flex:1;display:flex;align-items:center;justify-content:center;gap:5px;height:32px;border-radius:9px;border:1px solid rgba(255,255,255,.08);background:rgba(255,255,255,.02);color:#b9c3dc;font-size:11.5px;font-family:inherit;cursor:pointer;transition:.15s;}
  .tvp-vpbar button .tvico{width:15px;height:15px;}
  .tvp-vpbar button.on{background:linear-gradient(135deg,rgba(231,200,150,.95),rgba(195,154,98,.95));color:#1b150c;border-color:transparent;font-weight:700;}
  .tvp-vpbar button em{font-style:normal;font-size:9.5px;opacity:.7;font-weight:400;}
  `;
  document.head.appendChild(style);

  /* ===================== 编辑空间：蓝天 + 白网格 ===================== */
  let grid = null, edActive = false, customRoot = null, customState = null, levelMode = false, selObj = -1;
  function ensureGrid(av) {
    if (!grid) {
      grid = new T.GridHelper(24, 24, 0xffffff, 0xffffff);
      grid.material.opacity = 0.5; grid.material.transparent = true; grid.material.depthWrite = false;
      grid.position.y = 0.002; av.scene.add(grid);
    }
    grid.visible = true;
  }
  function onEditorEnter(av) {
    edActive = true;
    try {
      if (window.__V5Room && window.__V5Room.ready) window.__V5Room.deactivate();
      if (customRoot) customRoot.visible = false;
      tvHideFrame();
      av.scene.background = new T.Color(0x8fc7ff); av.scene.fog = null;
      ensureGrid(av);
      if (av.camera) { av.target.set(0, 1.0, 0); av.radius = 2.5; av.theta = 0.35; av.phi = 1.42; }
      av.selectMode = false; av.paintMode = false;
    } catch (e) {}
  }
  function onEditorExit(av) {
    edActive = false;
    if (grid) grid.visible = false;
    try { const L = window.__ling; if (L) L.setScene(L.state().scene); } catch (e) {}
    refresh();
  }
  document.addEventListener('click', function (e) {
    const b = e.target && e.target.closest ? e.target.closest('.rail-btn[data-panel]') : null;
    if (!b || !edActive) return;
    const p = b.dataset.panel;
    if (p !== 'outfit' && p !== 'scene' && p !== 'tv' && p !== 'store' && p !== 'level') {
      e.preventDefault(); e.stopPropagation(); e.stopImmediatePropagation();
      toast('编辑空间中人物仅作人台，不能调整体型 / 表情 / 动作');
    }
  }, true);

  /* ===================== 3D 电视：真实网页 iframe 投影 ===================== */
  const TV_URL = 'https://haku-gen.github.io/Gay.Pro/';
  // 电视显示视口：网页版 iframe 用真实 CSS 视口渲染并按比例居中贴到 3D 屏幕（其它区域保持电视黑边），APK 原生用 WebView CSS zoom 模拟
  const TV_VIEWS = {
    pc:     { w: 1366, h: 768, label: '电脑', sub: '16:9' },
    tablet: { w: 1024, h: 768, label: '平板', sub: '4:3' },
    phone:  { w: 390,  h: 844, label: '手机', sub: '9:19.5' }
  };
  const TV_NATIVE = !!(window.NativeBridge && typeof window.NativeBridge.tvStart === 'function');
  const tv = {
    on: false, url: TV_URL, title: 'TV', brightness: 0.68, volume: 0.55, light: null, audio: null, gain: null,
    frame: null, screenTex: null, screen: null, loadedUrl: '', loading: false, err: '', srcdocReady: false, fallbackSrc: false,
    page: 0, history: [], _lastVisible: '', _lastTransform: '', _lastClip: '', _lastFilter: '',
    nativeMode: TV_NATIVE, nativeTex: null, nativeCanvas: null, nativeCtx: null, nativeMat: null, blackMat: null,
    _floatOpen: false, _nativeStarted: false, _srcdocHtml: '', _projKey: '', _forceProj: true, _lastPanelCheck: 0, mode: 'dpad',
    viewport: (function () { try { const v = localStorage.getItem('v54_tv_viewport'); return TV_VIEWS[v] ? v : 'pc'; } catch (e) { return 'pc'; } })(),
    _nativeImg: null
  };
  function tvViewCfg() { return TV_VIEWS[tv.viewport] || TV_VIEWS.pc; }
  function tvNativeInit() {
    if (tv.nativeTex || !TV_NATIVE) return;
    try {
      const c = document.createElement('canvas'); c.width = 1280; c.height = 720;
      tv.nativeCanvas = c; tv.nativeCtx = c.getContext('2d');
      tv.nativeCtx.fillStyle = '#000'; tv.nativeCtx.fillRect(0, 0, 1280, 720);
      tv.nativeTex = new T.CanvasTexture(c); tv.nativeTex.encoding = T.sRGBEncoding;
      tv.nativeTex.minFilter = T.LinearFilter; tv.nativeTex.magFilter = T.LinearFilter; tv.nativeTex.generateMipmaps = false;
      tv.nativeMat = new T.MeshBasicMaterial({ map: tv.nativeTex, toneMapped: false });
      // 复用同一张 Image 对象解码帧，避免每帧新建 Image 造成 GC 卡顿
      if (!tv._nativeImg) {
        tv._nativeImg = new Image();
        tv._nativeImg.onload = function () {
          try {
            if (!tv.nativeCtx) return;
            tv.nativeCtx.drawImage(tv._nativeImg, 0, 0, 1280, 720);
            tv.nativeTex.needsUpdate = true;
            if (tv.on && tv.screen) {
              if (tv.screen.material !== tv.nativeMat) tv.screen.material = tv.nativeMat;
              tv.nativeMat.color.setScalar(0.66 + tv.brightness * 0.5);
            }
            if (tv.loading) { tv.loading = false; tvUpdatePanel(); }
          } catch (e) {}
        };
      }
      window.__tvNativeFrame = function (dataUrl) {
        try { if (tv._nativeImg) tv._nativeImg.src = dataUrl; } catch (e) {}
      };
      try { if (typeof NativeBridge.tvSetViewport === 'function') NativeBridge.tvSetViewport(tv.viewport); } catch (e) {}
      window.__tvNativeMeta = function (url, title) {
        try {
          if (url) tv.loadedUrl = decodeURIComponent(url);
          if (title) tv.title = decodeURIComponent(title);
          tv.loading = false; tvUpdatePanel();
          if (tv.mode === 'mouse' && typeof tvNativeInstallCursor === 'function') setTimeout(tvNativeInstallCursor, 30);
        } catch (e) {}
      };
    } catch (e) { tv.nativeMode = false; }
  }
  function tvInjectBase(html, base) {
    if (/<base\s/i.test(html)) return html;
    return html.replace(/<head([^>]*)>/i, '<head$1><base href="' + base + '">');
  }
  function tvEnsureFrame() {
    if (tv.frame) return tv.frame;
    const stage = document.getElementById('stage'); if (!stage) return null;
    const f = document.createElement('iframe');
    f.id = 'v54-tvframe'; f.setAttribute('allow', 'autoplay; fullscreen; clipboard-write');
    f.setAttribute('referrerpolicy', 'no-referrer');
    const _vc = tvViewCfg(); f.style.width = _vc.w + 'px'; f.style.height = _vc.h + 'px'; f.style.maxWidth = 'none'; f.style.maxHeight = 'none';
    stage.appendChild(f);
    tv.frame = f;
    return f;
  }
  function tvHideFrame() {
    if (tv.frame) { tv.frame.style.display = 'none'; tv._lastVisible = 'none'; }
    if (tv.nativeMode) {
      try { if (tv.screen && tv.blackMat) tv.screen.material = tv.blackMat; } catch (e) {}
    }
  }
  function tvLoad(url) {
    if (!url) return;
    tv.url = url; tv.loading = true; tv.err = ''; tv.page = 0; tv.srcdocReady = false; tv.fallbackSrc = false;
    tvUpdatePanel();
    if (tv.nativeMode) {
      tvNativeInit();
      try {
        if (tv.on) {
          if (typeof NativeBridge.tvStart === 'function') NativeBridge.tvStart(url);
          tv._nativeStarted = true;
        }
      } catch (e) { tv.err = '原生电视桥接失败：' + e; tv.loading = false; }
      return;
    }
    function fetchHtmlDirect() {
      return fetch(url, { headers: { Accept: 'text/html' } }).then((r) => {
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.text();
      });
    }
    function fetchHtmlViaProxy() {
      // 网页版跨域兜底：经过公共 CORS 代理取回 HTML，再以 srcdoc 同源注入，悬浮窗与电视共用同一份文档
      const proxies = [
        'https://api.allorigins.win/raw?url=' + encodeURIComponent(url),
        'https://corsproxy.io/?url=' + encodeURIComponent(url)
      ];
      let i = 0;
      function next() {
        if (i >= proxies.length) return Promise.reject(new Error('CORS blocked'));
        const u = proxies[i++];
        return fetch(u).then((r) => { if (!r.ok) throw new Error('proxy ' + r.status); return r.text(); }).then((t) => {
          if (!t || t.length < 40) throw new Error('proxy empty');
          return t;
        }).catch(next);
      }
      return next();
    }
    fetchHtmlDirect().catch(() => fetchHtmlViaProxy()).then((html) => {
      const f = tvEnsureFrame(); if (!f) throw new Error('no stage');
      const doc = new DOMParser().parseFromString(html, 'text/html');
      tv.title = (doc.title || url).trim();
      // 用 srcdoc + <base> 让真实站点在 iframe 中运行且与父页面同源，方便遥控器控制
      try {
        tv._srcdocHtml = tvInjectBase(html, url);
        f.onload = () => {
          tv.srcdocReady = true; tvUpdatePanel();
          [60, 500, 1500].forEach((ms) => setTimeout(() => { try { if (!tv.focusEl || !tv.focusEl.isConnected) tvSetupFrameNav(); } catch (e) {} }, ms));
        };
        f.srcdoc = tv._srcdocHtml;
      } catch (e) { f.src = url; tv.fallbackSrc = true; }
      tv.loadedUrl = url; tv.loading = false;
      if (tv.on) tvShowFrame(true);
      else tvHideFrame();
      if (tv._floatOpen) setTimeout(tvLoadFloatMirror, 60);
      if (tv.mode === 'mouse') setTimeout(tvCursorEnsure, 80);
      tvUpdatePanel();
    }).catch((e) => {
      tv.loading = false; tv.err = '加载失败：' + (e && e.message ? e.message : e) + '（可尝试「重新加载」）';
      tvUpdatePanel();
    });
  }
  function tvShowFrame(show) {
    if (tv.nativeMode) {
      if (!show) return;
      tvNativeInit();
      // 回归修复：切场景时 tvHideFrame 把屏幕材质换成黑色；回到客厅恢复原生视频材质，不再黑屏
      try {
        if (tv.on && tv.screen && tv.nativeMat) {
          tv.screen.material = tv.nativeMat;
          tv.nativeMat.color.setScalar(0.66 + tv.brightness * 0.5);
        }
      } catch (e) {}
      if (!tv._nativeStarted) {
        try {
          if (typeof NativeBridge.tvStart === 'function') NativeBridge.tvStart(tv.loadedUrl || tv.url || TV_URL);
          tv._nativeStarted = true;
        } catch (e) { tv.err = '原生电视桥接失败：' + e; }
      }
      return;
    }
    const f = tvEnsureFrame(); if (!f) return;
    if (!show) { f.style.display = 'none'; tv._lastVisible = 'none'; return; }
    if (!tv.loadedUrl) { tvLoad(tv.url || TV_URL); return; }
    f.style.display = 'block'; tv._lastVisible = 'block';
    tv._forceProj = true;
    tvProjectFrame();
    if (tv.mode === 'mouse') setTimeout(tvCursorEnsure, 80);
  }
  // 把 iframe（1024x576）透视映射到电视屏幕在屏幕上的投影四边形
  function solveHomography(sx, sy) {
    // 目标点 (sx[i], sy[i]) 对应源矩形 (0,0),(w,0),(w,h),(0,h) -> 归一到单位正方形
    const x0 = 0, y0 = 0, x1 = 1, y1 = 0, x2 = 1, y2 = 1, x3 = 0, y3 = 1;
    const dx = [sx[0], sx[1], sx[2], sx[3]], dy = [sy[0], sy[1], sy[2], sy[3]];
    const src = [[x0, y0], [x1, y1], [x2, y2], [x3, y3]];
    const A = [], b = [];
    for (let i = 0; i < 4; i++) {
      const X = src[i][0], Y = src[i][1];
      A.push([X, Y, 1, 0, 0, 0, -dx[i] * X, -dx[i] * Y]); b.push(dx[i]);
      A.push([0, 0, 0, X, Y, 1, -dy[i] * X, -dy[i] * Y]); b.push(dy[i]);
    }
    // 高斯消元
    for (let c = 0; c < 8; c++) {
      let p = c; for (let r = c + 1; r < 8; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r;
      if (Math.abs(A[p][c]) < 1e-12) return null;
      [A[c], A[p]] = [A[p], A[c]]; [b[c], b[p]] = [b[p], b[c]];
      for (let r = 0; r < 8; r++) {
        if (r === c) continue; const k = A[r][c] / A[c][c];
        if (!k) continue;
        for (let j = c; j < 8; j++) A[r][j] -= k * A[c][j];
        b[r] -= k * b[c];
      }
    }
    const h = b.map((v, i) => v / A[i][i]);
    return h; // [h00,h01,h02,h10,h11,h12,h20,h21] with h22=1
  }
  function invHom(h) {
    // h = [h00,h01,h02,h10,h11,h12,h20,h21] (h22=1) -> inverse 8 params
    const [a, b, c, d, e, f, g, hh] = h;
    const A = a * e - b * d, B = b * f - c * e, C = c * d - a * f;
    const det = A - g * (e * 1 - f * hh) + hh * (d * 1 - e * 0); // not exact; use full 3x3 inverse below
    // full 3x3 inverse
    const m = [[a, b, c], [d, e, f], [g, hh, 1]];
    const det3 = m[0][0] * (m[1][1] * m[2][2] - m[1][2] * m[2][1]) - m[0][1] * (m[1][0] * m[2][2] - m[1][2] * m[2][0]) + m[0][2] * (m[1][0] * m[2][1] - m[1][1] * m[2][0]);
    if (Math.abs(det3) < 1e-12) return null;
    const inv = [
      [(m[1][1] * m[2][2] - m[1][2] * m[2][1]) / det3, (m[0][2] * m[2][1] - m[0][1] * m[2][2]) / det3, (m[0][1] * m[1][2] - m[0][2] * m[1][1]) / det3],
      [(m[1][2] * m[2][0] - m[1][0] * m[2][2]) / det3, (m[0][0] * m[2][2] - m[0][2] * m[2][0]) / det3, (m[0][2] * m[1][0] - m[0][0] * m[1][2]) / det3],
      [(m[1][0] * m[2][1] - m[1][1] * m[2][0]) / det3, (m[0][1] * m[2][0] - m[0][0] * m[2][1]) / det3, (m[0][0] * m[1][1] - m[0][1] * m[1][0]) / det3]
    ];
    return inv;
  }
  function tvScreenCorners(screen) {
    // 曲面屏的几何是 PlaneGeometry(x 横向 / y 纵向 / z 弧面)，必须用它在本地坐标系里的
    // 四个真实角点，再乘 matrixWorld。不能用 Box3 包围盒——曲面屏绕 Y 转了 -90° 之后
    // 包围盒是“厚板”，会把整块屏幕算成 0.11m 的窄条。
    screen.updateMatrixWorld(true);
    const geo = screen.geometry;
    let hw = 1.01, hh = 0.585, zEdge = 0;
    if (geo && geo.attributes && geo.attributes.position) {
      const pa = geo.attributes.position;
      let maxX = 0, maxY = 0;
      for (let i = 0; i < pa.count; i++) {
        maxX = Math.max(maxX, Math.abs(pa.getX(i)));
        maxY = Math.max(maxY, Math.abs(pa.getY(i)));
      }
      if (maxX > 0.01 && maxY > 0.01) {
        hw = maxX; hh = maxY;
        // 取左右边缘顶点的 z（曲面两侧向下弯，四个角 z 相同）
        let zs = 0, zn = 0;
        for (let i = 0; i < pa.count; i++) {
          if (Math.abs(Math.abs(pa.getX(i)) - hw) < 0.002) { zs += pa.getZ(i); zn++; }
        }
        zEdge = zn ? zs / zn : 0;
      }
    } else if (geo && geo.parameters) {
      hw = (geo.parameters.width || 2.02) / 2; hh = (geo.parameters.height || 1.17) / 2;
    }
    const local = [
      new T.Vector3(-hw, hh, zEdge), new T.Vector3(hw, hh, zEdge),
      new T.Vector3(hw, -hh, zEdge), new T.Vector3(-hw, -hh, zEdge)
    ];
    const mw = screen.matrixWorld;
    return local.map((v) => v.applyMatrix4(mw));
  }

  function projectStagePoint(cam, rect, world) {
    const v = world.clone().project(cam);
    return [(v.x * 0.5 + 0.5) * rect.width + rect.left, (-v.y * 0.5 + 0.5) * rect.height + rect.top, v.z];
  }

  // 人物遮挡电视：用 WebGL 离屏渲染一张“只画人物”的低分辨率剪影遮罩。
  // 之前用 Box3 包围盒（蒙皮网格的包围盒严重失真）会把整块屏幕挖成黑色大矩形，
  // 现在按真实渲染出来的人物轮廓来挖洞，人物挡住哪里就挖哪里，其余屏幕保持完整网页。
  let _maskRT = null, _maskW = 0, _maskH = 0, _maskBuf = null;
  const _maskMatCache = new Map();
  let _lastMaskAt = 0, _lastMaskClip = '', _lastMaskKey = '';
  function charNearTvScreen(av, rect, sx, sy) {
    try {
      const bones = av.body && av.body.bones; if (!bones) return true;
      let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity, any = false;
      const qx0 = Math.min.apply(null, sx), qx1 = Math.max.apply(null, sx), qy0 = Math.min.apply(null, sy), qy1 = Math.max.apply(null, sy);
      const v = new T.Vector3();
      for (const k in bones) {
        const b = bones[k]; if (!b || !b.isBone) continue;
        v.setFromMatrixPosition(b.matrixWorld);
        const pr = projectStagePoint(av.camera, rect, v);
        if (pr[2] < -1 || pr[2] > 1) continue;
        if (pr[0] < x0) x0 = pr[0]; if (pr[0] > x1) x1 = pr[0];
        if (pr[1] < y0) y0 = pr[1]; if (pr[1] > y1) y1 = pr[1];
        any = true;
      }
      if (!any) return true;
      const pad = 60;
      return !(x1 + pad < qx0 || x0 - pad > qx1 || y1 + pad < qy0 || y0 - pad > qy1);
    } catch (e) { return true; }
  }
  function renderCharMask(av) {
    try {
      const r = av.renderer, sc = av.scene, cam = av.camera;
      const cw = r.domElement.width || av.stageW || 1600;
      const ch = r.domElement.height || av.stageH || 900;
      const mscale = Math.min(1, 384 / Math.max(cw, ch));
      const W = Math.max(96, Math.round(cw * mscale)), H = Math.max(64, Math.round(ch * mscale));
      if (!_maskRT || _maskW !== W || _maskH !== H) {
        if (_maskRT) _maskRT.dispose();
        _maskRT = new T.WebGLRenderTarget(W, H, { minFilter: T.LinearFilter, magFilter: T.LinearFilter, format: T.RGBAFormat, depthBuffer: true, stencilBuffer: false });
        _maskW = W; _maskH = H;
        _maskBuf = new Uint8Array(W * H * 4);
      }
      // 每个网格用一个“只保留原贴图 alpha 裁剪”的白色材质来画剪影：
      // 不能统一 overrideMaterial，否则头发卡片/眉毛的 alphaTest 贴图会全变实心矩形，
      // 剪影边缘就会像马赛克一样大块大块地多挖掉一片电视画面。
      const saved = [];
      av.modelRoot.updateMatrixWorld(true);
      av.modelRoot.traverse((o) => {
        if (!(o.isMesh || o.isSkinnedMesh)) return;
        if (!o.visible) return;
        const mats = Array.isArray(o.material) ? o.material : [o.material];
        const kept = [];
        let skip = false;
        for (const m of mats) {
          if (!m) { kept.push(m); continue; }
          if (m.transparent && (m.opacity == null ? 1 : m.opacity) < 0.5) { skip = true; break; }
          let mm = _maskMatCache.get(m.uuid);
          if (!mm) {
            mm = new T.MeshBasicMaterial({
              color: 0xffffff, map: m.map || null, alphaTest: m.alphaTest || 0,
              side: m.side, transparent: false, toneMapped: false, fog: false
            });
            if (m.map) mm.map = m.map;
            mm.needsUpdate = true;
            _maskMatCache.set(m.uuid, mm);
          }
          kept.push(mm);
        }
        if (skip) { saved.push([o, 'hide', null, null]); o.visible = false; return; }
        saved.push([o, 'mat', o.material, o.layers.mask]);
        o.material = Array.isArray(o.material) ? kept : kept[0];
        o.layers.set(2);
      });
      const camMask = cam.layers.mask; cam.layers.set(2);
      const oldBg = sc.background, oldFog = sc.fog, oldOver = sc.overrideMaterial, oldShadow = r.shadowMap.enabled;
      const oldClearAlpha = r.getClearAlpha(), oldClearColor = r.getClearColor(new T.Color());
      const oldTarget = r.getRenderTarget();
      sc.background = null; sc.fog = null; sc.overrideMaterial = null;
      r.shadowMap.enabled = false;
      r.setRenderTarget(_maskRT);
      r.setClearColor(0x000000, 0);
      r.clear();
      r.render(sc, cam);
      r.readRenderTargetPixels(_maskRT, 0, 0, W, H, _maskBuf);
      r.setRenderTarget(oldTarget);
      r.shadowMap.enabled = oldShadow;
      r.setClearColor(oldClearColor, oldClearAlpha);
      sc.background = oldBg; sc.fog = oldFog; sc.overrideMaterial = oldOver;
      cam.layers.mask = camMask;
      saved.forEach((it) => {
        const o = it[0];
        if (it[1] === 'hide') o.visible = true;
        else { o.material = it[2]; o.layers.mask = it[3]; }
      });
      return { W, H, buf: _maskBuf };
    } catch (e) {
      try { const r = av.renderer; r.setRenderTarget(null); } catch (e2) {}
      return null;
    }
  }

  function tvPoseKey(av, camKey) {
    try {
      const bones = av.body && av.body.bones; if (!bones) return camKey;
      let k = camKey + '|';
      const names = ['pelvis', 'spine_02', 'head', 'hand_l', 'hand_r', 'foot_l', 'foot_r', 'thigh_l', 'thigh_r'];
      for (let i = 0; i < names.length; i++) {
        const b = bones[names[i]]; if (!b) continue;
        const e = b.matrixWorld.elements;
        k += (e[12] * 50 | 0) + ',' + (e[13] * 50 | 0) + ',' + (e[14] * 50 | 0) + ';';
      }
      k += ((av.groupYaw || 0) * 50 | 0);
      return k;
    } catch (e) { return camKey + '|x'; }
  }
  function tvProjectFrame(force) {
    if (tv.nativeMode) {
      if (tv.frame && tv._lastVisible !== 'none') { tv.frame.style.display = 'none'; tv._lastVisible = 'none'; }
      try { if (tv.on && tv.screen && tv.nativeMat && tv.screen.material === tv.blackMat) tv.screen.material = tv.nativeMat; } catch (e) {}
      return;
    }
    const f = tv.frame; if (!f) return;
    try {
      const av = AVget(); if (!av || !av.camera || !tv.screen) return;
      const visible = tv.on && !edActive && !(STget() && STget().scene !== 'official') && window.__V5Room && window.__V5Room.active;
      if (!visible) {
        if (tv._lastVisible !== 'none') { f.style.display = 'none'; tv._lastVisible = 'none'; tv._lastClip = ''; f.style.clipPath = ''; }
        return;
      }
      const stage = document.getElementById('stage'); if (!stage) return;
      const rect = stage.getBoundingClientRect();

      av.camera.updateMatrixWorld(true);
      tv.screen.updateMatrixWorld(true);
      // 关键：只有相机/电视/舞台真的变了才更新 DOM，静止时零写入 —— 不会因定时器相位差来回跳
      let camKey = '';
      try {
        const m = av.camera.matrixWorld.elements, pm = av.camera.projectionMatrix.elements, sm = tv.screen.matrixWorld.elements;
        for (let i = 0; i < 16; i += 4) camKey += m[i].toFixed(4) + ',' + m[i + 1].toFixed(4) + ',' + m[i + 2].toFixed(4) + ';';
        camKey += pm[0].toFixed(4) + ',' + pm[5].toFixed(4) + ';';
        for (let i = 0; i < 16; i += 4) camKey += sm[i].toFixed(4) + ',' + sm[i + 1].toFixed(4) + ',' + sm[i + 2].toFixed(4) + ';';
        camKey += rect.left.toFixed(1) + ',' + rect.top.toFixed(1) + ',' + rect.width.toFixed(1) + ',' + rect.height.toFixed(1) + ';';
        const go = av.groupOffset || { x: 0, z: 0 };
        camKey += go.x.toFixed(3) + ',' + go.z.toFixed(3) + ',' + (av.groupYaw || 0).toFixed(3);
      } catch (e) {}
      if (!force && !tv._forceProj && camKey === tv._projKey && tv._lastVisible === 'block') return;
      tv._projKey = camKey; tv._forceProj = false;

      const corners = tvScreenCorners(tv.screen);
      const sx = [], sy = []; let ok = true;
      for (let i = 0; i < corners.length; i++) {
        const pr = projectStagePoint(av.camera, rect, corners[i]);
        if (pr[2] > 1 || pr[2] < -1) { ok = false; break; }
        sx.push(pr[0]); sy.push(pr[1]);
      }

      const camPos = new T.Vector3().setFromMatrixPosition(av.camera.matrixWorld);
      const center = new T.Vector3(0, 0, 0).applyMatrix4(tv.screen.matrixWorld);
      const normal = new T.Vector3(0, 0, 1).transformDirection(tv.screen.matrixWorld);
      const facing = normal.dot(camPos.clone().sub(center));
      if (!ok || facing <= 0) {
        if (tv._lastVisible !== 'none') { f.style.display = 'none'; tv._lastVisible = 'none'; }
        return;
      }

      if (tv._lastVisible !== 'block') { f.style.display = 'block'; tv._lastVisible = 'block'; }
      const _vc = tvViewCfg(), FW = _vc.w, FH = _vc.h;
      // 视口等比适配：保持所选设备视口的真实宽高比，居中落在 16:9 电视屏内，多出来的区域就是电视黑边
      let tx = sx, ty = sy;
      try {
        const tvAspect = 2.02 / 1.17;
        const vAspect = FW / FH;
        let u0 = 0, u1 = 1, v0 = 0, v1 = 1;
        if (vAspect > tvAspect) { const f = tvAspect / vAspect; v0 = (1 - f) / 2; v1 = 1 - v0; }
        else if (vAspect < tvAspect) { const f = vAspect / tvAspect; u0 = (1 - f) / 2; u1 = 1 - u0; }
        const wp = (u, v) => {
          // corners 顺序：TL, TR, BR, BL（世界坐标）
          const tx0 = corners[0].x + (corners[1].x - corners[0].x) * u, ty0 = corners[0].y + (corners[1].y - corners[0].y) * u, tz0 = corners[0].z + (corners[1].z - corners[0].z) * u;
          const bx0 = corners[3].x + (corners[2].x - corners[3].x) * u, by0 = corners[3].y + (corners[2].y - corners[3].y) * u, bz0 = corners[3].z + (corners[2].z - corners[3].z) * u;
          return new T.Vector3(tx0 + (bx0 - tx0) * v, ty0 + (by0 - ty0) * v, tz0 + (bz0 - tz0) * v);
        };
        const uv4 = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]];
        const qx = [], qy = []; let qok = true;
        for (let i = 0; i < 4; i++) { const pr = projectStagePoint(av.camera, rect, wp(uv4[i][0], uv4[i][1])); if (pr[2] > 1 || pr[2] < -1) { qok = false; break; } qx.push(pr[0]); qy.push(pr[1]); }
        if (qok) { tx = qx; ty = qy; }
      } catch (e) {}
      if (f.style.width !== FW + 'px') f.style.width = FW + 'px';
      if (f.style.height !== FH + 'px') f.style.height = FH + 'px';
      const h = solveHomography(tx, ty);
      if (!h) {
        if (tv._lastVisible !== 'none') { f.style.display = 'none'; tv._lastVisible = 'none'; }
        return;
      }

      const s = [h[0] / FW, h[1] / FH, h[2], h[3] / FW, h[4] / FH, h[5], h[6] / FW, h[7] / FH];
      const m = [s[0], s[3], 0, s[6], s[1], s[4], 0, s[7], 0, 0, 1, 0, s[2], s[5], 0, 1];
      const transform = 'matrix3d(' + m.map((v) => Number(v.toFixed(9))).join(',') + ')';
      const filter = 'brightness(' + (0.45 + tv.brightness * 0.75).toFixed(2) + ')';
      if (tv._lastTransform !== transform) {
        f.style.transformOrigin = '0 0';
        f.style.left = '0px'; f.style.top = '0px';
        f.style.transform = transform;
        tv._lastTransform = transform;
      }
      if (tv._lastFilter !== filter) { f.style.filter = filter; tv._lastFilter = filter; }

      // 人物遮挡：高帧率低分辨率剪影，静止时缓存不重算；人物走近电视时逐帧跟随，和 3D 画面同帧提交不抖
      let clip = '';
      try {
        if (charNearTvScreen(av, rect, sx, sy)) {
          const nowMs = (typeof performance !== 'undefined' ? performance.now() : Date.now());
          const poseKey = tvPoseKey(av, camKey);
          if (nowMs - _lastMaskAt > 28 && poseKey !== _lastMaskKey) {
            _lastMaskAt = nowMs; _lastMaskKey = poseKey;
            const inv = invHom(h);
            let newClip = '';
            if (inv) {
              const inQuad = (px, py) => {
                let sign = 0;
                for (let i = 0; i < 4; i++) {
                  const ax = sx[i], ay = sy[i], bx = sx[(i + 1) % 4], by = sy[(i + 1) % 4];
                  const cr = (bx - ax) * (py - ay) - (by - ay) * (px - ax);
                  if (Math.abs(cr) < 1e-6) continue;
                  const sg = cr > 0 ? 1 : -1;
                  if (sign === 0) sign = sg; else if (sg !== sign) return false;
                }
                return true;
              };
              const toLocal = (px, py) => {
                const w2 = inv[2][0] * px + inv[2][1] * py + inv[2][2];
                if (Math.abs(w2) < 1e-9) return null;
                const u = (inv[0][0] * px + inv[0][1] * py + inv[0][2]) / w2;
                const v = (inv[1][0] * px + inv[1][1] * py + inv[1][2]) / w2;
                if (!isFinite(u) || !isFinite(v)) return null;
                return [u * FW, v * FH];
              };
              const mask = renderCharMask(av);
              if (mask && mask.buf) {
                const GW = mask.W, GH = mask.H;
                const occ = new Uint8Array(GW * GH);
                let hit = 0;
                const mw = mask.W, mh = mask.H, mb = mask.buf;
                const markLocalBox = (sx0, sy0, sx1, sy1) => {
                  let lx0 = Infinity, lx1 = -Infinity, ly0 = Infinity, ly1 = -Infinity, any = false;
                  const addLocal = (cx, cy) => {
                    if (!inQuad(cx, cy)) return;
                    const lp = toLocal(cx, cy); if (!lp) return;
                    lx0 = Math.min(lx0, lp[0]); lx1 = Math.max(lx1, lp[0]);
                    ly0 = Math.min(ly0, lp[1]); ly1 = Math.max(ly1, lp[1]); any = true;
                  };
                  for (let ci = 0; ci < 4; ci++) addLocal((ci & 1) ? sx1 : sx0, (ci & 2) ? sy1 : sy0);
                  if (!any) addLocal((sx0 + sx1) / 2, (sy0 + sy1) / 2);
                  if (!any) return;
                  let gx0 = clamp(Math.floor(lx0 / FW * GW), 0, GW - 1), gx1 = clamp(Math.floor(lx1 / FW * GW), 0, GW - 1);
                  let gy0 = clamp(Math.floor(ly0 / FH * GH), 0, GH - 1), gy1 = clamp(Math.floor(ly1 / FH * GH), 0, GH - 1);
                  for (let gy = gy0; gy <= gy1; gy++) for (let gx = gx0; gx <= gx1; gx++) {
                    if (!occ[gy * GW + gx]) { occ[gy * GW + gx] = 1; hit++; }
                  }
                };
                for (let py = 0; py < mh; py++) {
                  const sy1 = rect.top + rect.height * (1 - py / mh);
                  const sy0 = rect.top + rect.height * (1 - (py + 1) / mh);
                  for (let px = 0; px < mw; px++) {
                    if (mb[(py * mw + px) * 4 + 3] < 40) continue;
                    const sx0 = rect.left + rect.width * (px / mw);
                    const sx1 = rect.left + rect.width * ((px + 1) / mw);
                    markLocalBox(sx0, sy0, sx1, sy1);
                  }
                }
                if (hit) {
                  for (let pass = 0; pass < 2; pass++) {
                    const src = new Uint8Array(occ);
                    for (let y = 1; y < GH - 1; y++) for (let x = 1; x < GW - 1; x++) {
                      if (!src[y * GW + x]) continue;
                      if (!src[(y - 1) * GW + x] || !src[(y + 1) * GW + x] || !src[y * GW + x - 1] || !src[y * GW + x + 1]) occ[y * GW + x] = 0;
                    }
                  }
                  let d = 'M0 0 H' + FW + ' V' + FH + ' H0 Z';
                  for (let y = 0; y < GH; y++) {
                    let inRun = false, xs = 0;
                    for (let x = 0; x <= GW; x++) {
                      const on = x < GW && occ[y * GW + x];
                      if (on && !inRun) { inRun = true; xs = x; }
                      else if (!on && inRun) {
                        inRun = false;
                        const x0 = Math.round(xs / GW * FW), x1 = Math.round(x / GW * FW);
                        const y0 = Math.round(y / GH * FH), y1 = Math.round((y + 1) / GH * FH);
                        if (x1 > x0 && y1 > y0) d += ' M' + x0 + ' ' + y0 + ' H' + x1 + ' V' + y1 + ' H' + x0 + ' Z';
                      }
                    }
                  }
                  newClip = 'path(evenodd, "' + d + '")';
                }
              }
            }
            _lastMaskClip = newClip;
          }
          clip = _lastMaskClip || '';
        } else {
          _lastMaskClip = ''; _lastMaskKey = ''; clip = '';
        }
      } catch (e2) { clip = ''; }
      if (tv._lastClip !== clip) { f.style.clipPath = clip; tv._lastClip = clip; }
    } catch (e) {
      if (tv.frame && tv._lastVisible !== 'none') { tv.frame.style.display = 'none'; tv._lastVisible = 'none'; }
    }
  }

  function tvTogglePower(force) {
    tv.on = force == null ? !tv.on : !!force;
    if (tv.on) {
      ensureTvAudio();
      if (tv.nativeMode) {
        tvNativeInit();
        tv.loadedUrl = tv.loadedUrl || tv.url || TV_URL;
        tvShowFrame(true);
      } else if (!tv.loadedUrl) tvLoad(tv.url || TV_URL);
      else tvShowFrame(true);
    } else {
      tvHideFrame();
      if (tv.nativeMode) {
        try { if (typeof NativeBridge.tvStop === 'function') NativeBridge.tvStop(); } catch (e) {}
        tv._nativeStarted = false;
        if (tv.screen && tv.blackMat) tv.screen.material = tv.blackMat;
        closeFloat();
      }
      if (tv.audio && tv.audio.state === 'suspended') tv.audio.resume().catch(() => {});
    }
    if (tv.light) tv.light.intensity = tv.on ? 1.1 * tv.brightness : 0;
    tv._forceProj = true;
    syncTvRoomGlow();
    tvUpdatePanel();
  }
  function syncTvRoomGlow() {
    try {
      const R = window.__V5Room || {};
      if (R.tvLed) R.tvLed.visible = !!tv.on;
      if (R.tvLight) R.tvLight.intensity = tv.on ? 0.55 * tv.brightness : 0;
    } catch (e) {}
  }
  function ensureTvAudio() {
    try {
      if (tv.audio) { if (tv.audio.state === 'suspended') tv.audio.resume(); return; }
      const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
      const ac = new AC(), len = ac.sampleRate * 2, buf = ac.createBuffer(1, len, ac.sampleRate), d = buf.getChannelData(0);
      let last = 0;
      for (let i = 0; i < len; i++) { const w = Math.random() * 2 - 1; last = last * 0.94 + w * 0.06; d[i] = last * 0.5; }
      const src = ac.createBufferSource(); src.buffer = buf; src.loop = true;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 900;
      const g = ac.createGain(); g.gain.value = 0;
      src.connect(lp).connect(g).connect(ac.destination); src.start();
      tv.audio = ac; tv.gain = g;
    } catch (e) {}
  }
  function updateTvAudio() {
    if (!tv.gain || !tv.audio) return;
    let d = 4;
    try {
      const av = AVget();
      if (av && av.body && av.body.bones.spine_02) {
        const p = new T.Vector3().setFromMatrixPosition(av.body.bones.spine_02.matrixWorld);
        d = p.distanceTo(new T.Vector3(3.6, 1.4, -0.45));
      }
    } catch (e) {}
    const fall = 1 / (1 + d * d * 0.35);
    tv.gain.gain.setTargetAtTime(tv.on ? tv.volume * 0.09 * fall : 0, tv.audio.currentTime, 0.1);
  }
  function buildTv() {
    const av = AVget();
    if (!av || tv.screen) return;
    if (!window.__V5Room || !window.__V5Room.root || !window.__V5Room.ready) return;

    // 优先直接挂到官方客厅里真实的电视屏网格上，不再额外叠一块平面，避免画面和电视机错位。
    const official = window.__V5Room.tvScreen;
    if (official) {
      tv.screen = official;
      official.renderOrder = 5;
      // 官方电视关机时必须纯黑：彻底移除原静态雪山贴图和自发光，换成无光照的纯黑材质
      const blackMat = new T.MeshBasicMaterial({ color: 0x000000, toneMapped: false });
      official.material = blackMat;
      tv.blackMat = blackMat;
      tvNativeInit();
    } else {
      const c = document.createElement('canvas'); c.width = 768; c.height = 432;
      const x = c.getContext('2d'); x.fillStyle = '#000000'; x.fillRect(0, 0, 768, 432);
      const tex = new T.CanvasTexture(c); tex.encoding = T.sRGBEncoding; tex.generateMipmaps = false;
      const plane = new T.Mesh(new T.PlaneGeometry(2.02, 1.17), new T.MeshBasicMaterial({ map: tex, toneMapped: false, depthTest: true, depthWrite: true }));
      plane.position.set(4.09, 1.72, -0.45); plane.rotation.y = -Math.PI / 2; plane.renderOrder = 5;
      window.__V5Room.root.add(plane);
      tv.screen = plane; tv.screenTex = tex; tv.screenCtx = x; tv.screenCanvas = c;
    }

    const light = new T.PointLight(0x9fc4ff, 0, 6.5, 1.8); light.position.set(0.55, 1.65, 2.75);
    window.__V5Room.root.add(light); tv.light = light;
    tvEnsureFrame();
    // floating touch window（投屏：操作悬浮窗 = 直接操作电视同一份画面，不是独立窗口）
    if (!$('#v54-float')) {
      const fl = document.createElement('div'); fl.id = 'v54-float';
      fl.innerHTML = `<div class="fh"><span class="fh-ico"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2.4"/><path d="M8 20h8M12 17v3"/><path d="M7.5 11.5a6 6 0 0 1 9 0"/><path d="M10 13.6a2.6 2.6 0 0 1 4 0"/></svg></span><b>触屏投屏</b><span id="v54-float-url" class="fh-url"></span><button id="v54-float-close" aria-label="关闭"><svg viewBox="0 0 24 24"><path d="M6 6l12 12M18 6L6 18"/></svg></button></div><div class="fb" id="v54-float-body"><iframe id="v54-float-frame" title="TV touch mirror" allow="autoplay; fullscreen"></iframe><div id="v54-float-native"><svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="12" rx="2.4"/><path d="M8 20h8M12 17v3"/><path d="M8.2 11.2a5.6 5.6 0 0 1 7.6 0"/><path d="M10.4 13.4a2.6 2.6 0 0 1 3.2 0"/></svg><span>原生投屏中 · 触控与电视同步</span></div></div><div class="ff">投屏操作与电视画面实时同步；关闭后电视继续播放。</div>`;
      document.body.appendChild(fl);
      const close = $('#v54-float-close'); if (close) close.onclick = () => closeFloat();
    }
    syncTvRoomGlow();
    if (tv.nativeMode) { tvNativeInit(); tv.loadedUrl = TV_URL; }
    else tvLoad(TV_URL);
  }
  function tvNativeTouchOpen() {
    if (!tv.nativeMode) return false;
    try {
      const body = $('#v54-float-body'); const r = body ? body.getBoundingClientRect() : null; if (!r) return false;
      if (typeof NativeBridge.tvOpenTouch === 'function') {
        NativeBridge.tvOpenTouch(Math.round(r.left), Math.round(r.top), Math.round(r.width), Math.round(r.height), tv.loadedUrl || tv.url || TV_URL);
        return true;
      }
    } catch (e) {}
    return false;
  }
  function tvNativeTouchClose() {
    if (!tv.nativeMode) return;
    try { if (typeof NativeBridge.tvCloseTouch === 'function') NativeBridge.tvCloseTouch(); } catch (e) {}
  }
  function closeFloat() {
    const f = $('#v54-float'); if (!f) return;
    f.classList.remove('on'); tv._floatOpen = false;
    tvNativeTouchClose();
  }
  // 网页版兜底：悬浮窗 iframe 与电视 iframe 同源同内容，点击/滚动经元素路径同步到电视
  function tvMirrorInstall(fr, main) {
    try {
      const d = fr.contentDocument, w = fr.contentWindow; if (!d || !w) return;
      const pathOf = (el) => {
        const parts = [];
        while (el && el.nodeType === 1 && el !== d.documentElement) {
          let i = 0, sib = el;
          while ((sib = sib.previousElementSibling)) { if (sib.tagName === el.tagName) i++; }
          parts.unshift(el.tagName + ':' + i);
          el = el.parentElement;
        }
        return parts.join('/');
      };
      if (w.__v7MirrorBound) return;
      w.__v7MirrorBound = true;
      w.addEventListener('click', (e) => {
        try {
          const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
          const t = e.target && e.target.closest ? e.target.closest('a,button,input,select,textarea,[role="button"],[onclick]') : null;
          if (!t) return;
          const md = main.contentDocument; if (!md) return;
          const path = pathOf(t);
          let target = null;
          try {
            const parts = path.split('/').filter(Boolean);
            let root = md.documentElement;
            for (let i = 0; i < parts.length; i++) {
              const [tag, idx] = parts[i].split(':'); const want = +idx; let k = 0, cur = null;
              for (let c = root.firstElementChild; c; c = c.nextElementSibling) { if (c.tagName === tag) { if (k === want) { cur = c; break; } k++; } }
              if (!cur) { root = null; break; } root = cur;
            }
            target = root;
          } catch (er) {}
          if (target) {
            if (a) {
              const href = a.getAttribute('href') || '';
              if (href && !href.startsWith('#') && !href.startsWith('javascript:')) {
                let abs = href; try { abs = new URL(href, tv.loadedUrl || tv.url).href; } catch (er2) {}
                if (/^https?:/i.test(abs)) { tvNavigate(abs); return; }
              }
            }
            try { target.click(); } catch (er3) {}
          } else {
            // 找不到同一元素就按相对坐标映射
            const rr = w.innerWidth ? (w.innerWidth) : 1024, rh = w.innerHeight || 576;
            const x = e.clientX / rr, y = e.clientY / rh;
            const md2 = main.contentDocument, w2 = main.contentWindow;
            if (md2 && w2) { const h = md2.elementFromPoint(x * w2.innerWidth, y * w2.innerHeight); if (h) h.click(); }
          }
        } catch (er) {}
      }, true);
      function mirrorResolve(t) {
        try {
          const md = main.contentDocument; if (!md) return null;
          const parts = pathOf(t).split('/').filter(Boolean);
          let root = md.documentElement;
          for (let i = 0; i < parts.length; i++) {
            const sp = parts[i].split(':'); const tag = sp[0], want = +sp[1]; let k = 0, cur = null;
            for (let c = root.firstElementChild; c; c = c.nextElementSibling) { if (c.tagName === tag) { if (k === want) { cur = c; break; } k++; } }
            if (!cur) return null;
            root = cur;
          }
          return root;
        } catch (er) { return null; }
      }
      // 悬浮窗里输入文字 / 下拉 / 回车，也同步到电视里的同一元素（投屏一体）
      w.addEventListener('input', (e) => {
        try {
          const t = e.target; if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName) && t.getAttribute('contenteditable') !== 'true') return;
          const m = mirrorResolve(t); if (!m) return;
          if ('value' in m) m.value = t.value; else m.textContent = t.textContent;
          m.dispatchEvent(new Event('input', { bubbles: true }));
          m.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (er) {}
      }, true);
      w.addEventListener('change', (e) => {
        try {
          const t = e.target; if (!t || !/^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
          const m = mirrorResolve(t); if (!m) return;
          if ('value' in m) m.value = t.value;
          m.dispatchEvent(new Event('change', { bubbles: true }));
        } catch (er) {}
      }, true);
      w.addEventListener('keydown', (e) => {
        try {
          if (e.key !== 'Enter') return;
          const t = e.target; if (!t || !/^(INPUT|TEXTAREA)$/.test(t.tagName)) return;
          const m = mirrorResolve(t); if (!m) return;
          ['keydown', 'keypress', 'keyup'].forEach((tp) => m.dispatchEvent(new KeyboardEvent(tp, { key: 'Enter', code: 'Enter', keyCode: 13, which: 13, bubbles: true, cancelable: true })));
        } catch (er) {}
      }, true);
      w.addEventListener('scroll', () => {
        try {
          const w2 = main.contentWindow; if (!w2) return;
          const max1 = Math.max(1, (d.documentElement.scrollHeight || d.body.scrollHeight) - w.innerHeight);
          const max2 = Math.max(1, (main.contentDocument.documentElement.scrollHeight || main.contentDocument.body.scrollHeight) - w2.innerHeight);
          w2.scrollTo(w.scrollX / Math.max(1, (d.documentElement.scrollWidth - w.innerWidth)) * Math.max(1, (main.contentDocument.documentElement.scrollWidth - w2.innerWidth)), w.scrollY / max1 * max2);
        } catch (er) {}
      }, { passive: true });
    } catch (e) {}
  }
  function tvLoadFloatMirror() {
    const fr = $('#v54-float-frame'); if (!fr || tv.nativeMode) return;
    if (tv._srcdocHtml) {
      try { fr.srcdoc = tv._srcdocHtml; } catch (e) {}
      fr.onload = () => { try { tvMirrorInstall(fr, tv.frame); } catch (e) {} };
      setTimeout(() => { try { tvMirrorInstall(fr, tv.frame); } catch (e) {} }, 500);
    } else if (tv.loadedUrl) {
      fr.src = tv.loadedUrl;
    }
  }
  function openFloat() {
    const f = $('#v54-float'); if (!f) return;
    tv._floatOpen = true;
    f.classList.add('on');
    const label = $('#v54-float-url'); if (label) label.textContent = (tv.loadedUrl || tv.url || TV_URL).replace(/^https?:\/\//, '').replace(/\/$/, '');
    if (tv.nativeMode) {
      $('#v54-float').classList.add('native');
      tvNativeTouchOpen();
      setTimeout(() => { if (tv._floatOpen) tvNativeTouchOpen(); }, 160);
    } else {
      tvLoadFloatMirror();
    }
  }
  // 打开任意设置/功能面板时收起触屏投屏原生层（保证面板永远在电视之上）
  function tvPanelGuard() {
    try {
      if (document.querySelector('.studio.open') && tv._floatOpen) closeFloat();
      // 切到非电视面板时收起触屏投屏（电视面板内打开投屏不能被误关）
      const act = document.querySelector('.rail-btn.active[data-panel]');
      if (act && tv._floatOpen && act.dataset.panel !== 'tv') closeFloat();
    } catch (e) {}
  }
  function tvUpdatePanel() { const any = $('#v54-tvstate'); if (!any) return; }
  function tvSetViewport(mode) {
    if (!TV_VIEWS[mode]) mode = 'pc';
    tv.viewport = mode;
    try { localStorage.setItem('v54_tv_viewport', mode); } catch (e) {}
    const V = TV_VIEWS[mode];
    if (tv.frame) {
      tv.frame.style.width = V.w + 'px'; tv.frame.style.height = V.h + 'px';
      try { if (!tv.nativeMode && tv.frame.contentWindow) tv.frame.contentWindow.dispatchEvent(new Event('resize')); } catch (e) {}
    }
    if (tv.nativeMode) {
      try { if (typeof NativeBridge.tvSetViewport === 'function') NativeBridge.tvSetViewport(mode); } catch (e) {}
    }
    tv._forceProj = true; tv._projKey = ''; tv._lastTransform = ''; tv._lastClip = ''; _lastMaskClip = ''; _lastMaskKey = '';
    try { if (tv.frame) tv.frame.style.clipPath = ''; } catch (e) {}
    try { tvProjectFrame(true); } catch (e) {}
    try { refresh(); } catch (e) {}
  }
  // 遥控器（面板内按钮）动作：网页内焦点高亮 + 方向导航 + OK 确认（电视屏本身不可点）
  function tvDoc() {
    try { const f = tv.frame; if (!f || !f.contentDocument) return null; return f.contentDocument; } catch (e) { return null; }
  }
  function tvNavList() {
    const d = tvDoc(); if (!d) return [];
    const sel = 'a[href], button, input, select, textarea, [role="button"], [onclick]';
    const arr = Array.from(d.querySelectorAll(sel)).filter((el) => {
      if (el.disabled) return false;
      const cs = d.defaultView.getComputedStyle(el);
      if (cs.display === 'none' || cs.visibility === 'hidden' || parseFloat(cs.opacity) < 0.05) return false;
      const r = el.getBoundingClientRect();
      return r.width > 4 && r.height > 4;
    });
    return arr;
  }
  function tvFocusEl(el) {
    const d = tvDoc(); if (!d) return;
    tv.focusEl = el || null;
    try {
      if (!tv._navStyle) {
        const st = d.createElement('style'); st.id = 'v54-nav-style';
        st.textContent = '.v54-nav-focus{outline:3px solid #ffd27e !important;outline-offset:2px !important;box-shadow:0 0 0 5px rgba(255,210,126,.28) !important;border-radius:4px;}';
        (d.head || d.documentElement).appendChild(st); tv._navStyle = st;
      }
      Array.from(d.querySelectorAll('.v54-nav-focus')).forEach((e) => e.classList.remove('v54-nav-focus'));
      if (el) {
        el.classList.add('v54-nav-focus');
        try { el.scrollIntoView({ block: 'center', inline: 'nearest', behavior: 'smooth' }); } catch (e) {}
      }
    } catch (e) { console.warn('[v54] nav focus', e); }
  }
  function tvSetupFrameNav() {
    const d = tvDoc(); if (!d) return;
    tv._navStyle = null; tv.focusEl = null;
    try {
      if (tv._navInstalled) tv._navInstalled();
      const onClick = (e) => {
        const a = e.target && e.target.closest ? e.target.closest('a[href]') : null;
        if (!a) return;
        const href = a.getAttribute('href') || '';
        if (!href || href.startsWith('#') || href.startsWith('javascript:')) return;
        let abs = href;
        try { abs = new URL(href, tv.loadedUrl || tv.url).href; } catch (er) { return; }
        if (!/^https?:/i.test(abs)) return;
        e.preventDefault(); e.stopPropagation();
        tvNavigate(abs);
      };
      d.addEventListener('click', onClick, true);
      tv._navInstalled = () => { try { d.removeEventListener('click', onClick, true); } catch (er) {} };
      const list = tvNavList();
      if (list.length) {
        // 跳过“跳到主要内容 / 跳到正文”之类的 skip-link，优先聚焦真正的导航链接
        let pick = list.find((el) => {
          if (el.tagName !== 'A') return false;
          const raw = el.getAttribute('href') || '';
          return raw && raw.charAt(0) !== '#' && !/^javascript:/i.test(raw) && /^https?:/i.test(el.href || '');
        });
        if (!pick) pick = list.find((el) => {
          if (el.tagName !== 'A') return false;
          const raw = el.getAttribute('href') || '';
          const tx = (el.textContent || '').replace(/\s+/g, ' ').trim();
          return raw && raw.length > 1 && raw !== '#top' && raw.charAt(0) !== '#' || (raw && raw.charAt(0) === '#' && raw.length > 1 && raw !== '#top' && !/^(跳到|skip)/i.test(tx));
        });
        if (!pick) pick = list.find((el) => el.tagName === 'BUTTON' && (el.textContent || '').trim()) || list[0];
        tvFocusEl(pick);
      }
    } catch (e) { console.warn('[v54] nav setup', e); }
  }
  function tvNavigate(url) {
    if (!url) return;
    tv.history.push(tv.loadedUrl || tv.url);
    tvLoad(url);
  }
  function tvMoveFocus(dir) {
    const list = tvNavList(); if (!list.length) return false;
    const cur = tv.focusEl && list.indexOf(tv.focusEl) >= 0 ? tv.focusEl : null;
    if (!cur) { tvFocusEl(list[0]); return true; }
    const cr = cur.getBoundingClientRect();
    const cx = (cr.left + cr.right) / 2, cy = (cr.top + cr.bottom) / 2;
    let best = null, bestScore = Infinity;
    const vw = (tv.frame && tv.frame.contentWindow) ? tv.frame.contentWindow.innerWidth : 1024;
    const vh = (tv.frame && tv.frame.contentWindow) ? tv.frame.contentWindow.innerHeight : 576;
    // 判断当前元素是否在可见区域，否则先滚动
    if (dir === 'up' && cr.top < 0) { try { tv.frame.contentWindow.scrollBy(0, -Math.max(120, Math.abs(cr.top) + 80)); } catch (e) {} return true; }
    if (dir === 'down' && cr.bottom > vh) { try { tv.frame.contentWindow.scrollBy(0, Math.max(120, cr.bottom - vh + 80)); } catch (e) {} return true; }
    list.forEach((el) => {
      if (el === cur) return;
      const r = el.getBoundingClientRect();
      const x = (r.left + r.right) / 2, y = (r.top + r.bottom) / 2;
      const dx = x - cx, dy = y - cy;
      let primary = 0, other = 0;
      if (dir === 'down') { if (dy < 4) return; primary = dy; other = Math.abs(dx); }
      else if (dir === 'up') { if (dy > -4) return; primary = -dy; other = Math.abs(dx); }
      else if (dir === 'right') { if (dx < 4) return; primary = dx; other = Math.abs(dy); }
      else if (dir === 'left') { if (dx > -4) return; primary = -dx; other = Math.abs(dy); }
      const score = primary + other * 2.2;
      if (score < bestScore) { bestScore = score; best = el; }
    });
    if (best) { tvFocusEl(best); return true; }
    // 没有同方向元素就整页滚动
    const w = tv.frame && tv.frame.contentWindow;
    if (w) { if (dir === 'down') w.scrollBy({ top: 220, behavior: 'smooth' }); else if (dir === 'up') w.scrollBy({ top: -220, behavior: 'smooth' }); else if (dir === 'right') w.scrollBy({ left: 200, behavior: 'smooth' }); else if (dir === 'left') w.scrollBy({ left: -200, behavior: 'smooth' }); }
    return true;
  }
  function tvRemote(kind) {
    if (kind === 'power') return tvTogglePower();
    if (kind === 'menu') return openFloat();
    if (tv.nativeMode) {
      if (!tv.on) { toast('先打开电视'); return; }
      try {
        if (kind === 'reload') { tv.loading = true; if (typeof NativeBridge.tvReload === 'function') NativeBridge.tvReload(); tvUpdatePanel(); return; }
        if (kind === 'home') { tv.history.push(tv.loadedUrl || tv.url); tv.loadedUrl = TV_URL; tv.loading = true; if (typeof NativeBridge.tvHome === 'function') NativeBridge.tvHome(); tvUpdatePanel(); return; }
        if (kind === 'back') { if (tv.history.length) { const u = tv.history.pop(); tv.loadedUrl = u; if (typeof NativeBridge.tvLoadUrl === 'function') NativeBridge.tvLoadUrl(u); } else if (typeof NativeBridge.tvBack === 'function') NativeBridge.tvBack(); return; }
        if (typeof NativeBridge.tvEval === 'function') {
          if (kind === 'prev') NativeBridge.tvEval("window.scrollBy({top:-480,behavior:'smooth'})");
          else if (kind === 'next') NativeBridge.tvEval("window.scrollBy({top:480,behavior:'smooth'})");
          else if (kind === 'up' || kind === 'down' || kind === 'left' || kind === 'right') NativeBridge.tvEval("(function(){var f=document.querySelector('.v7-tv-hl');if(!f){var l=document.querySelectorAll('a[href],button');if(l[0]){l[0].classList.add('v7-tv-hl');l[0].scrollIntoView({block:'center'});}}else{var l=Array.prototype.slice.call(document.querySelectorAll('a[href],button'));var i=l.indexOf(f);var d=" + JSON.stringify({up:-1,down:1,left:-1,right:1}) + "[kind]||1;var n=l[Math.min(l.length-1,Math.max(0,i+d))];if(n){f.classList.remove('v7-tv-hl');n.classList.add('v7-tv-hl');n.scrollIntoView({block:'center'});}}})()");
          else if (kind === 'ok') NativeBridge.tvEval("(function(){var f=document.querySelector('.v7-tv-hl');if(f)f.click();})()");
        }
      } catch (e) { toast('原生电视控制失败'); }
      return;
    }
    if (kind === 'reload') { if (tv.loadedUrl) tvLoad(tv.loadedUrl); else tvLoad(TV_URL); return; }
    if (kind === 'home') { tv.history.push(tv.loadedUrl || tv.url); tvLoad(TV_URL); return; }
    if (kind === 'back') {
      if (tv.history.length) { tvLoad(tv.history.pop()); return; }
      const w = tv.frame && tv.frame.contentWindow; try { if (w) w.history.back(); } catch (e) {}
      return;
    }
    if (!tv.on) { toast('先打开电视'); return; }
    if (kind === 'up' || kind === 'down' || kind === 'left' || kind === 'right') { tvMoveFocus(kind); return; }
    if (kind === 'ok') {
      const el = tv.focusEl;
      if (el && el.isConnected) { try { el.click(); } catch (e) {} }
      else { const d = tvDoc(); if (d) { const c = d.elementFromPoint((d.documentElement.clientWidth || 1024) / 2, 240); if (c) c.click(); } }
      return;
    }
    const w = tv.frame && tv.frame.contentWindow; if (!w) return;
    try {
      if (kind === 'prev') w.scrollBy({ top: -520, behavior: 'smooth' });
      else if (kind === 'next') w.scrollBy({ top: 520, behavior: 'smooth' });
    } catch (e) {}
  }

  /* ===================== 房间灯 / 门 / 坐下 ===================== */
  const ROOM_LIGHTS = ['hemi', 'key', 'fill', 'rim', 'warm'];
  let lightsOff = false, lightSave = null, doorGroup = null, doorOpen = false;
  function toggleRoomLight() {
    const av = AVget(); if (!av || !av.lights) return;
    if (!lightSave) { lightSave = {}; ROOM_LIGHTS.forEach((k) => { if (av.lights[k]) lightSave[k] = av.lights[k].intensity; }); }
    lightsOff = !lightsOff;
    ROOM_LIGHTS.forEach((k) => { const l = av.lights[k]; if (l) l.intensity = lightsOff ? Math.max(0.012, (lightSave[k] || 0.5) * 0.05) : (lightSave[k] || l.intensity); });
    try { av.scene.environmentIntensity = lightsOff ? 0.05 : undefined; } catch (e) {}
    if (tv.light) tv.light.intensity = tv.on ? (lightsOff ? 1.9 : 1.1) * tv.brightness * (lightsOff ? 1 : 0.55) : 0;
    toast(lightsOff ? '关灯了…打开电视会有光' : '开灯');
    refresh();
  }
  function toggleDoor() {
    if (!doorGroup) {
      const room = window.__V5Room && window.__V5Room.root; if (!room) return;
      doorGroup = new T.Group();
      const mat = new T.MeshStandardMaterial({ color: 0x3a2a1c, roughness: 0.72, metalness: 0.05 });
      const panel = new T.Mesh(new T.BoxGeometry(0.04, 2.05, 0.92), mat); panel.position.set(0.02, 1.025, -0.46); panel.castShadow = true; panel.receiveShadow = true;
      doorGroup.add(panel);
      const h = new T.Mesh(new T.SphereGeometry(0.035, 12, 8), new T.MeshStandardMaterial({ color: 0xc9a25a, metalness: 0.8, roughness: 0.3 }));
      h.position.set(0.06, 1.02, -0.78); doorGroup.add(h);
      doorGroup.position.set(-4.17, 0, 1.35); room.add(doorGroup); doorOpen = false;
    }
    doorOpen = !doorOpen; doorGroup.rotation.y = doorOpen ? -1.15 : 0;
    toast(doorOpen ? '门开了' : '门关了');
  }

  /* ===================== 商店 ===================== */
  const STORE_CATS = ['推荐', '人物', '服装配饰', '道具物品', '植物花草', '家具', '载具', '动物', '贴图材质', '场景建筑', '生成工具'];
  const STORE_ITEMS = [
    { id: 'hunyuan3d', name: '腾讯混元 3D 2.0（图/文生 3D）', cat: '生成工具', cn: true, note: '国产开源 3D 生成大模型，单图生成带纹理网格', url: 'https://github.com/Tencent-Hunyuan/Hunyuan3D-2', tag: '腾讯 · 中文', kind: 'link' },
    { id: 'trellis', name: '微软 TRELLIS（图像生成 3D）', cat: '生成工具', cn: true, note: '微软开源，图生 3D 资产，带贴图/法线', url: 'https://github.com/microsoft/TRELLIS', tag: '微软 · 中文社区', kind: 'link' },
    { id: 'triposr', name: 'TripoSR（单图秒生成 3D）', cat: '生成工具', cn: true, note: 'Stability AI 开源，单张图片出 3D 网格', url: 'https://github.com/VAST-AI-Research/TripoSR', tag: '开源 · 热门', kind: 'link' },
    { id: 'modelscope3d', name: '魔搭 ModelScope 3D 模型库', cat: '推荐', cn: true, note: '国内镜像社区，中文模型/数据集，可直连下载', url: 'https://modelscope.cn/models?name=3D', tag: '国内源', kind: 'link' },
    { id: 'hfmirror', name: 'Hugging Face 国内镜像 hf-mirror', cat: '推荐', cn: true, note: 'Hugging Face 的国内镜像入口', url: 'https://hf-mirror.com/', tag: '国内镜像', kind: 'link' },
    { id: 'ghproxy', name: 'GitHub 加速镜像（ghproxy）', cat: '推荐', cn: true, note: 'GitHub raw/release 下载加速前缀', url: 'https://ghproxy.com/', tag: '国内镜像', kind: 'link' },
    { id: 'aigei', name: '爱给网 3D 模型（中文）', cat: '道具物品', cn: true, note: '中文 3D 模型/贴图/音效站点', url: 'https://www.aigei.com/3d/', tag: '中文站', kind: 'link' },
    { id: 'cgmodel', name: 'CG模型网（中文）', cat: '人物', cn: true, note: '中文 CG 人物/道具模型站', url: 'https://www.cgmodel.com/', tag: '中文站', kind: 'link' },
    { id: 'hunyuan-hf', name: '混元 3D 权重（Hugging Face）', cat: '生成工具', cn: true, note: 'tencent/Hunyuan3D-2 模型权重与示例', url: 'https://huggingface.co/tencent/Hunyuan3D-2', tag: 'HF · 中文', kind: 'link' },
    { id: 'fox', name: 'Fox（带动画狐狸）', cat: '动物', note: 'Khronos 官方 glTF 样例 · CC0/开源', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Fox/glTF-Binary/Fox.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'cesiumman', name: 'CesiumMan（带骨骼人物）', cat: '人物', note: 'Khronos glTF 样例，带骨骼与行走动画', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/CesiumMan/glTF-Binary/CesiumMan.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'helmet', name: 'DamagedHelmet（PBR 头盔）', cat: '道具物品', note: 'Khronos PBR 样例头盔，测试材质质感', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/DamagedHelmet/glTF-Binary/DamagedHelmet.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'duck', name: 'Duck（小黄鸭）', cat: '道具物品', note: 'Khronos 样例，小道具', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Duck/glTF-Binary/Duck.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'avocado', name: 'Avocado（牛油果）', cat: '道具物品', note: 'Khronos 样例，小道具', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Avocado/glTF-Binary/Avocado.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'waterbottle', name: 'WaterBottle（水瓶）', cat: '道具物品', note: 'Khronos 样例', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/WaterBottle/glTF-Binary/WaterBottle.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'lantern', name: 'Lantern（提灯）', cat: '道具物品', note: 'Khronos 样例，带发光材质', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/Lantern/glTF-Binary/Lantern.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'toycar', name: 'ToyCar（玩具车）', cat: '载具', note: 'Khronos 样例', url: 'https://raw.githubusercontent.com/KhronosGroup/glTF-Sample-Assets/main/Models/ToyCar/glTF-Binary/ToyCar.glb', tag: '直连下载 · GLB', kind: 'model' },
    { id: 'polyhaven', name: 'Poly Haven（CC0 模型/HDRI/贴图）', cat: '场景建筑', note: '全球最大 CC0 资源站，家具/植物/材质/HDRI', url: 'https://polyhaven.com/', tag: 'CC0 · 外链', kind: 'link' },
    { id: 'ambientcg', name: 'ambientCG（CC0 PBR 材质）', cat: '贴图材质', note: '免费 PBR 贴图/材质，可商用', url: 'https://ambientcg.com/', tag: 'CC0 · 外链', kind: 'link' },
    { id: 'kenney', name: 'Kenney（CC0 游戏资产）', cat: '道具物品', note: '低多边形道具/角色/载具/环境包', url: 'https://kenney.nl/assets', tag: 'CC0 · 外链', kind: 'link' },
    { id: 'quaternius', name: 'Quaternius（CC0 角色/动物/载具）', cat: '人物', note: '科幻/奇幻角色与动物、载具、植物包', url: 'https://quaternius.com/', tag: 'CC0 · 外链', kind: 'link' },
    { id: 'sketchfab', name: 'Sketchfab（3D 模型社区）', cat: '推荐', note: '海量用户模型，可筛 downloadable', url: 'https://sketchfab.com/3d-models?features=downloadable', tag: '国际社区', kind: 'link' },
    { id: 'opengameart', name: 'OpenGameArt（开源游戏素材）', cat: '道具物品', note: '开源 CC 素材，2D/3D 都有', url: 'https://opengameart.org/', tag: '开源', kind: 'link' },
    { id: 'threeuv', name: 'UV 网格贴图', cat: '贴图材质', note: 'three.js 示例贴图，可直连下载', url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/uv_grid_opengl.jpg', tag: '直连下载 · 贴图', kind: 'texture' },
    { id: 'grasslight', name: '草地贴图（grasslight）', cat: '植物花草', note: 'three.js 示例草地贴图', url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/terrain/grasslight-big.jpg', tag: '直连下载 · 贴图', kind: 'texture' },
    { id: 'hardwood', name: '木地板贴图（hardwood）', cat: '贴图材质', note: 'three.js 示例木地板', url: 'https://raw.githubusercontent.com/mrdoob/three.js/dev/examples/textures/hardwood2_diffuse.jpg', tag: '直连下载 · 贴图', kind: 'texture' },
    { id: 'khronos', name: 'Khronos glTF-Sample-Assets（官方样例库）', cat: '推荐', note: '200+ glTF/GLB 官方样例模型（CC0 为主）', url: 'https://github.com/KhronosGroup/glTF-Sample-Assets', tag: 'GitHub · 开源', kind: 'link' },
    { id: 'mixamo', name: 'Mixamo（角色与动作，需登录）', cat: '人物', note: 'Adobe 角色/动作库，外链需登录', url: 'https://www.mixamo.com/', tag: '外链', kind: 'link' }
  ];
  const storeLib = window.__storeLib = window.__storeLib || { models: {}, textures: {} };
  const storeState = { cat: '推荐', results: null, searching: false, msg: '' };
  function storeCard(it) {
    const dl = it.kind === 'model' || it.kind === 'texture';
    const tags = (it.tag || '').split(' · ').map((t) => t ? '<span class="tag">' + t + '</span>' : '').join('');
    return `<div class="v54-card"><b>${it.name}</b><div>${tags}</div><em>${it.note || ''}</em>
      <div class="btns">${dl ? `<button data-store-dl="${it.id}">下载入库</button>` : ''}<button data-store-open="${it.id}">打开来源</button></div></div>`;
  }
  function storeHtml() {
    const cats = STORE_CATS.map((c) => `<button class="chip ${c === storeState.cat ? 'on active' : ''}" data-store-cat="${c}">${c}${c === '推荐' ? ' · 中文优先' : ''}</button>`).join('');
    let note, cards;
    if (storeState.results) {
      note = storeState.searching ? '正在搜索 Hugging Face / GitHub…' : ('网络搜索结果：' + storeState.results.length + ' 条（' + (storeState.msg || '') + '）');
      cards = storeState.results.map((it) => `<div class="v54-card"><b>${it.name}</b><div>${(it.tags || []).map((t) => '<span class="tag">' + t + '</span>').join('')}</div><em>${it.note || ''}</em><div class="btns">${it.url && /\.(glb|gltf)(\?|$)/i.test(it.url) ? `<button data-store-url-dl="${it.url}">直连下载</button>` : ''}<button data-store-url-open="${it.url}">打开来源</button></div></div>`).join('');
    } else {
      const list = STORE_ITEMS.filter((it) => storeState.cat === '推荐' ? true : it.cat === storeState.cat);
      note = '中文热门资源优先展示。直连资源点「下载入库」；外链资源点「打开来源」。手动搜索同时查询 Hugging Face 与 GitHub。';
      cards = list.map(storeCard).join('');
    }
    return `<div class="sec"><div class="sec-title">资源商店 <span>联网下载 · 模型 / 衣服 / 道具 / 贴图 / 材质</span></div>
      <div class="chips">${cats}</div>
      <div class="look-actions" style="margin:8px 0"><input id="v54-store-q" class="inp" placeholder="搜索关键词（猫 / 椅子 / pbr / 3d 模型）" style="flex:1;min-width:0"><button class="btn" data-store-search="1">搜索网络</button><button class="btn" data-store-clear="1">返回精选</button></div>
      <p class="hint">${note}</p>
      <div class="v54-cards" style="margin-top:8px">${cards}</div></div>`;
  }
  async function doStoreSearch() {
    const q = ($('#v54-store-q') && $('#v54-store-q').value || '').trim(); if (!q) return;
    storeState.searching = true; storeState.results = []; storeState.msg = ''; refresh();
    const out = [];
    try {
      const r = await fetch('https://huggingface.co/api/models?search=' + encodeURIComponent(q) + '&limit=12');
      if (r.ok) (await r.json()).forEach((m) => out.push({ name: (m.id || m.modelId || '').slice(0, 48), tags: ['Hugging Face', '模型/数据集'], note: (m.pipeline_tag || '') + ' · ♥' + (m.likes || 0), url: 'https://huggingface.co/' + (m.id || m.modelId || '') }));
      else storeState.msg += ' HF HTTP' + r.status;
    } catch (e) { storeState.msg += ' HF 连接失败;'; }
    try {
      const r = await fetch('https://api.github.com/search/repositories?q=' + encodeURIComponent(q + ' 3d model') + '&per_page=10&sort=stars');
      if (r.ok) (await r.json()).items.forEach((m) => out.push({ name: m.full_name, tags: ['GitHub', '★' + m.stargazers_count], note: (m.description || '').slice(0, 80), url: m.html_url }));
      else storeState.msg += ' GitHub HTTP' + r.status;
    } catch (e) { storeState.msg += ' GitHub 连接失败;'; }
    STORE_ITEMS.filter((it) => (it.name + ' ' + (it.note || '')).toLowerCase().includes(q.toLowerCase())).slice(0, 6).forEach((it) => out.unshift({ name: it.name + '（精选）', tags: ['精选'], note: it.note, url: it.url }));
    storeState.results = out; storeState.searching = false; refresh();
  }
  function storeDownload(it) {
    if (it.kind === 'model') return downloadByUrl(it.url, it.name);
    if (it.kind === 'texture') return downloadTexture(it.url, it.name);
  }
  function downloadByUrl(url, name) {
    toast('开始下载：' + name + ' …');
    fetch(url, { mode: 'cors' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then((blob) => {
      const objUrl = URL.createObjectURL(blob);
      new T.GLTFLoader().load(objUrl, (gltf) => {
        try {
          const av = AVget(); if (!av) throw new Error('模型未就绪');
          const id = 'store_' + Date.now().toString(36);
          const scene = gltf.scene || gltf.scenes[0];
          scene.traverse((o) => { if (o.isMesh || o.isSkinnedMesh) { o.frustumCulled = false; o.castShadow = true; o.receiveShadow = true; } });
          const bb = new T.Box3().setFromObject(scene), sz = bb.getSize(new T.Vector3());
          const h = Math.max(sz.x, sz.y, sz.z) || 1;
          if (h > 2.5 || h < 0.05) scene.scale.multiplyScalar(0.5 / h);
          CAT.CLOTHES[id] = { name: name || '下载模型', file: null, slot: 'accessory' };
          av.__imported = av.__imported || {};
          const part = { scene, bones: {}, base: {}, kind: 'cloth', extra: true };
          av.__imported['cloth_' + id] = part; av.parts['cloth_' + id] = part;
          av.modelRoot.add(scene);
          storeLib.models[id] = { id, name, url, scene };
          toast('已下载并入库：' + name);
          if (window.__enhance && window.__enhance.enterEditor) window.__enhance.enterEditor(av, id);
          try { window.__ling.openPanel('outfit'); window.__ling.rerender(); } catch (e) {}
        } catch (e) { toast('入库失败：' + (e && e.message ? e.message : e)); }
        URL.revokeObjectURL(objUrl);
      }, undefined, (err) => { URL.revokeObjectURL(objUrl); toast('下载到文件但解析失败：' + (err && err.message ? err.message : err)); });
    }).catch((e) => toast('直连下载失败（CORS / 网络限制），请点「打开来源」手动下载：' + (e && e.message ? e.message : e)));
  }
  function downloadTexture(url, name) {
    fetch(url, { mode: 'cors' }).then((r) => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.blob(); }).then((blob) => {
      const u = URL.createObjectURL(blob), img = new Image();
      img.onload = () => {
        const tex = new T.Texture(img); tex.encoding = T.sRGBEncoding; tex.wrapS = tex.wrapT = T.RepeatWrapping;
        const id = 'tex_' + Date.now().toString(36);
        storeLib.textures[id] = { id, name, url, tex };
        toast('贴图已下载入库：' + name + '（可在场景编辑里设为地板贴图）'); refresh();
      };
      img.onerror = () => toast('贴图解析失败'); img.src = u;
    }).catch((e) => toast('贴图直连失败（CORS/网络），请打开来源手动下载'));
  }

  /* ===================== 自定义场景 / 场景编辑 ===================== */
  function getCustomState() {
    const st = STget(); if (!st) return null;
    if (!st.sceneEdit) st.sceneEdit = { w: 8, d: 7, h: 3.0, win: true, door: true, floorTex: '', wallColor: '#b9b3a6', objects: [] };
    customState = st.sceneEdit; return customState;
  }
  const FURN = {
    sofa: { name: '沙发', box: [1.8, 0.7, 0.8], color: 0x6b7079 }, table: { name: '桌子', box: [1.2, 0.72, 0.7], color: 0x8a5a36 },
    chair: { name: '椅子', box: [0.55, 0.9, 0.55], color: 0x7b5a3b }, lamp: { name: '落地灯', box: [0.25, 1.65, 0.25], color: 0xd9c39c },
    plant: { name: '盆栽', box: [0.4, 0.9, 0.4], color: 0x3e7d3a }, tv: { name: '电视', box: [1.6, 1.0, 0.12], color: 0x111318 },
    bed: { name: '床', box: [1.5, 0.55, 2.0], color: 0x8a8f9a }, shelf: { name: '书架', box: [0.9, 1.8, 0.35], color: 0x6a4a2e }
  };
  function buildCustomScene(av) {
    if (!getCustomState()) return;
    if (!customRoot) { customRoot = new T.Group(); customRoot.name = 'v54_custom_room'; av.scene.add(customRoot); }
    while (customRoot.children.length) customRoot.remove(customRoot.children[0]);
    const S = customState;
    const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
    x.fillStyle = '#dfe3e8'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#b9c0ca'; x.lineWidth = 2;
    for (let i = 0; i <= 256; i += 32) { x.beginPath(); x.moveTo(i, 0); x.lineTo(i, 256); x.stroke(); x.beginPath(); x.moveTo(0, i); x.lineTo(256, i); x.stroke(); }
    const gridTex = new T.CanvasTexture(c); gridTex.wrapS = gridTex.wrapT = T.RepeatWrapping; gridTex.repeat.set(Math.max(1, S.w / 2), Math.max(1, S.d / 2)); gridTex.encoding = T.sRGBEncoding;
    let floorMat = new T.MeshStandardMaterial({ map: gridTex, roughness: 0.86, metalness: 0 });
    if (S.floorTex && storeLib.textures[S.floorTex]) floorMat = new T.MeshStandardMaterial({ map: storeLib.textures[S.floorTex].tex, roughness: 0.82 });
    const floor = new T.Mesh(new T.BoxGeometry(S.w, 0.06, S.d), floorMat); floor.position.y = -0.03; floor.receiveShadow = true; customRoot.add(floor);
    const wallMat = new T.MeshStandardMaterial({ color: new T.Color(S.wallColor || '#b9b3a6'), roughness: 0.95 });
    const th = 0.12, h = S.h;
    [[-S.w / 2, h / 2, 0, th, h, S.d + th], [S.w / 2, h / 2, 0, th, h, S.d + th], [0, h / 2, -S.d / 2, S.w, h, th], [0, h / 2, S.d / 2, S.w, h, th]].forEach(([px, py, pz, ww, hh, dd]) => {
      const m = new T.Mesh(new T.BoxGeometry(ww, hh, dd), wallMat); m.position.set(px, py, pz); m.receiveShadow = true; customRoot.add(m);
    });
    if (S.win) {
      const wm = new T.Mesh(new T.PlaneGeometry(1.6, 1.2), new T.MeshBasicMaterial({ color: 0xa8d8ff }));
      wm.position.set(-S.w / 2 + 2.0, 1.7, -S.d / 2 + 0.07); customRoot.add(wm);
      const fr = new T.Mesh(new T.BoxGeometry(1.72, 0.06, 0.05), new T.MeshStandardMaterial({ color: 0xf0f0f0 })); fr.position.copy(wm.position); fr.position.z += 0.01; customRoot.add(fr);
    }
    if (S.door) {
      const dm = new T.Mesh(new T.BoxGeometry(0.95, 2.1, 0.06), new T.MeshStandardMaterial({ color: 0x4b3625, roughness: 0.7 }));
      dm.position.set(S.w / 2 - 0.09, 1.05, S.d / 2 - 1.2); customRoot.add(dm);
    }
    S.objects.forEach((o, idx) => {
      let obj = null;
      if (o.type === 'model' && storeLib.models[o.id] && storeLib.models[o.id].scene) obj = storeLib.models[o.id].scene.clone(true);
      else if (FURN[o.type]) {
        const f = FURN[o.type];
        obj = new T.Mesh(new T.BoxGeometry(f.box[0], f.box[1], f.box[2]), new T.MeshStandardMaterial({ color: f.color || 0x888888, roughness: 0.75 }));
        obj.position.y = f.box[1] / 2;
      }
      if (!obj) return;
      obj.position.x += num(o.x, 0); obj.position.y += num(o.y, 0); obj.position.z += num(o.z, 0);
      obj.rotation.y += num(o.ry, 0) * Math.PI / 180; obj.scale.multiplyScalar(num(o.s, 1) || 1);
      obj.traverse((m) => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
      customRoot.add(obj);
      if (levelMode && idx === selObj) { try { const b = new T.BoxHelper(obj, 0xffd27e); customRoot.add(b); } catch (e) {} }
    });
  }
  function levelHtml() {
    const S = getCustomState(); if (!S) return '';
    const sl = (label, key, mn, mx, st, val) => `<div class="slider"><span class="sl-label">${label}</span><b class="sl-val">${Number(val).toFixed(2)}</b><input type="range" data-lv="${key}" min="${mn}" max="${mx}" step="${st}" value="${val}"><button class="sl-rst" data-lvr="${key}">↺</button></div>`;
    let h = `<div class="sec"><div class="sec-title">房间尺寸 <span>自定义场景 · 创造模式</span></div>${sl('宽度（米）', 'w', 3, 16, 0.1, S.w)}${sl('深度（米）', 'd', 3, 16, 0.1, S.d)}${sl('墙高（米）', 'h', 2, 5, 0.05, S.h)}
      <div class="row"><label>墙面颜色</label><div class="grow"><input type="color" data-lvc="wallColor" value="${S.wallColor || '#b9b3a6'}"></div></div>
      <div class="row"><label>地板贴图</label><div class="grow"><select data-lvsel="floorTex" class="inp"><option value="">网格地板</option>${Object.keys(storeLib.textures).map((k) => `<option value="${k}" ${S.floorTex === k ? 'selected' : ''}>${storeLib.textures[k].name}</option>`).join('')}</select></div></div>
      <div class="v54-btnrow"><button data-lvt="win">${S.win ? '✓ 窗' : '窗'}</button><button data-lvt="door">${S.door ? '✓ 门' : '门'}</button></div></div>`;
    h += `<div class="sec"><div class="sec-title">添加组件 <span>内置家具 / 商店已下载模型</span></div><div class="v54-objs">${Object.keys(FURN).map((k) => `<button data-lvadd="furn:${k}">+ ${FURN[k].name}</button>`).join('')}${Object.keys(storeLib.models).map((k) => `<button data-lvadd="model:${k}">+ ${storeLib.models[k].name}</button>`).join('')}</div>${Object.keys(storeLib.models).length ? '' : '<p class="hint">（商店「下载入库」的模型会出现在这里）</p>'}</div>`;
    h += `<div class="sec"><div class="sec-title">场景物件（${S.objects.length}）<span>选中后调整</span></div><div class="v54-objs">${S.objects.map((o, i) => `<button class="${i === selObj ? 'on active' : ''}" data-lvselobj="${i}">${o.type === 'model' ? (storeLib.models[o.id] ? storeLib.models[o.id].name : '模型') : (FURN[o.type] ? FURN[o.type].name : o.type)} ${i + 1}</button>`).join('') || '<span class="hint">还没有物件</span>'}</div>`;
    if (selObj >= 0 && S.objects[selObj]) {
      const o = S.objects[selObj];
      const os = (label, key, mn, mx, st, val, isInt) => `<div class="slider"><span class="sl-label">${label}</span><b class="sl-val">${isInt ? Number(val).toFixed(0) : Number(val).toFixed(2)}</b><input type="range" data-lo="${key}" min="${mn}" max="${mx}" step="${st}" value="${val}"></div>`;
      h += os('左右 X', 'x', -8, 8, 0.05, num(o.x, 0)) + os('前后 Z', 'z', -8, 8, 0.05, num(o.z, 0)) + os('上下 Y', 'y', 0, 3, 0.05, num(o.y, 0)) + os('旋转 Y°', 'ry', -180, 180, 1, num(o.ry, 0), 1) + os('缩放', 's', 0.2, 3, 0.05, num(o.s, 1));
      h += `<div class="v54-btnrow"><button data-lvdel="${selObj}">删除这个物件</button></div>`;
    }
    h += `</div><p class="hint">这里是独立的「自定义场景」（蓝天白网格创造模式），不改官方客厅。切到场景页选「自定义场景」可查看；下载的模型/贴图来自商店。</p>`;
    return h;
  }
  /* ---------- v7.2 鼠标模式：触控板 → 电视页面虚拟光标 / 单击双击 / 双指缩放滚动 / 输入框唤起输入法 ---------- */
  function tvCursorInstaller() {
    try {
      if (window.__tvPad) return;
      var NS = 'http://www.w3.org/2000/svg';
      var cur = document.createElement('div');
      cur.id = '__tvPadCursor';
      cur.style.cssText = 'position:fixed;left:50%;top:50%;width:26px;height:26px;z-index:2147483647;pointer-events:none;transform:translate(-2px,-2px);filter:drop-shadow(0 2px 4px rgba(0,0,0,.75));transition:transform .06s ease-out;will-change:left,top;';
      cur.innerHTML = '<svg xmlns="' + NS + '" width="26" height="26" viewBox="0 0 26 26"><path d="M5 2.5 L5 20.5 L10.2 15.8 L13.7 23.2 L16.4 21.9 L12.9 14.7 L20.1 14.2 Z" fill="#ffffff" stroke="#111118" stroke-width="1.6" stroke-linejoin="round"/></svg>';
      (document.body || document.documentElement).appendChild(cur);
      var x = window.innerWidth / 2, y = window.innerHeight / 2, pressAt = 0;
      function upd() { cur.style.left = x + 'px'; cur.style.top = y + 'px'; }
      upd();
      window.__tvPad = true;
      window.__tvPadMove = function (dx, dy) { x = Math.max(2, Math.min(window.innerWidth - 2, x + dx)); y = Math.max(2, Math.min(window.innerHeight - 2, y + dy)); upd(); };
      window.__tvPadClick = function (count) {
        var e = document.elementFromPoint(x, y);
        if (!e) return 'none';
        var inp = e.closest ? e.closest('input,textarea,select,[contenteditable="true"]') : null;
        if (inp) {
          try { inp.focus(); } catch (er) {}
          if (inp.tagName === 'INPUT' || inp.tagName === 'TEXTAREA' || inp.getAttribute('contenteditable') === 'true') {
            try { inp.click(); } catch (er) {}
            try { if (window.TvBridge && window.TvBridge.onInputFocus) window.TvBridge.onInputFocus(); } catch (er) {}
            return 'input';
          }
          try { inp.click(); } catch (er) {}
          return 'select';
        }
        try { if (window.TvBridge && window.TvBridge.onInputBlur) window.TvBridge.onInputBlur(); } catch (er) {}
        try {
          if (count >= 2) {
            e.dispatchEvent(new MouseEvent('dblclick', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y }));
          }
          if (e.focus && /^(A|BUTTON|SUMMARY|DETAILS)$/.test(e.tagName)) e.focus({ preventScroll: true });
          e.click();
        } catch (er) {}
        return 'click';
      };
      window.__tvPadRight = function () {
        var e = document.elementFromPoint(x, y); if (!e) return;
        try { e.dispatchEvent(new MouseEvent('contextmenu', { bubbles: true, cancelable: true, view: window, clientX: x, clientY: y })); } catch (er) {}
      };
      window.__tvPadScroll = function (dx, dy) {
        var e = document.elementFromPoint(x, y), sc = null;
        while (e && e !== document.body) {
          var cs = getComputedStyle(e);
          if (/(auto|scroll)/.test(cs.overflowY) && e.scrollHeight > e.clientHeight + 4) { sc = e; break; }
          e = e.parentElement;
        }
        if (sc) sc.scrollTop += dy; else window.scrollBy(0, dy);
      };
      window.__tvPadZoom = function (factor) {
        var z = +(window.__tvPadZoomV || 1);
        z = Math.max(0.55, Math.min(1.85, z * factor));
        window.__tvPadZoomV = z;
        try { document.body.style.zoom = z; } catch (er) { document.documentElement.style.zoom = z; }
        var zl = document.getElementById('__tvPadZoomLabel');
        if (!zl) { zl = document.createElement('div'); zl.id = '__tvPadZoomLabel'; zl.style.cssText = 'position:fixed;right:14px;top:14px;padding:5px 10px;border-radius:999px;background:rgba(12,12,18,.82);color:#ffe3b0;font:600 13px system-ui,sans-serif;z-index:2147483647;pointer-events:none;opacity:0;transition:opacity .18s;'; (document.body || document.documentElement).appendChild(zl); }
        zl.textContent = Math.round(z * 100) + '%';
        zl.style.opacity = '1'; clearTimeout(window.__tvPadZoomT); window.__tvPadZoomT = setTimeout(function () { zl.style.opacity = '0'; }, 900);
      };
    } catch (e) {}
  }
  function tvCursorCode() { return '(' + tvCursorInstaller.toString() + ')()'; }
  function tvNativeInstallCursor() {
    if (!tv.nativeMode) return;
    try { if (typeof NativeBridge.tvEval === 'function') NativeBridge.tvEval(tvCursorCode()); } catch (e) {}
  }
  function tvCursorEnsure() {
    if (tv.nativeMode) { if (tv.mode === 'mouse') tvNativeInstallCursor(); return; }
    try {
      const w = tv.frame && tv.frame.contentWindow; if (!w) return;
      if (w.__tvPad) return;
      w.eval(tvCursorCode());
    } catch (e) {}
  }
  function tvMouseMove(dx, dy) {
    if (!tv.on) return;
    if (tv.nativeMode) {
      try { if (typeof NativeBridge.tvEval === 'function') NativeBridge.tvEval('window.__tvPadMove&&window.__tvPadMove(' + (+dx).toFixed(2) + ',' + (+dy).toFixed(2) + ')'); } catch (e) {}
    } else {
      tvCursorEnsure();
      try { const w = tv.frame && tv.frame.contentWindow; if (w && w.__tvPadMove) w.__tvPadMove(dx, dy); } catch (e) {}
    }
  }
  function tvMouseClick(count) {
    if (!tv.on) { toast('先打开电视'); return; }
    if (tv.nativeMode) {
      try { if (typeof NativeBridge.tvEval === 'function') NativeBridge.tvEval('window.__tvPadClick&&window.__tvPadClick(' + (count || 1) + ')'); } catch (e) {}
    } else {
      tvCursorEnsure();
      try { const w = tv.frame && tv.frame.contentWindow; if (w && w.__tvPadClick) w.__tvPadClick(count || 1); } catch (e) {}
    }
  }
  function tvMouseRight() {
    if (!tv.on) return;
    if (tv.nativeMode) { try { if (typeof NativeBridge.tvEval === 'function') NativeBridge.tvEval('window.__tvPadRight&&window.__tvPadRight()'); } catch (e) {} }
    else { tvCursorEnsure(); try { const w = tv.frame && tv.frame.contentWindow; if (w && w.__tvPadRight) w.__tvPadRight(); } catch (e) {} }
  }
  function tvMouseScroll(dx, dy) {
    if (!tv.on) return;
    if (tv.nativeMode) { try { if (typeof NativeBridge.tvEval === 'function') NativeBridge.tvEval('window.__tvPadScroll&&window.__tvPadScroll(' + (+dx).toFixed(1) + ',' + (+dy).toFixed(1) + ')'); } catch (e) {} }
    else { tvCursorEnsure(); try { const w = tv.frame && tv.frame.contentWindow; if (w && w.__tvPadScroll) w.__tvPadScroll(dx, dy); } catch (e) {} }
  }
  function tvMouseZoom(f) {
    if (!tv.on) return;
    if (tv.nativeMode) { try { if (typeof NativeBridge.tvEval === 'function') NativeBridge.tvEval('window.__tvPadZoom&&window.__tvPadZoom(' + (+f).toFixed(4) + ')'); } catch (e) {} }
    else { tvCursorEnsure(); try { const w = tv.frame && tv.frame.contentWindow; if (w && w.__tvPadZoom) w.__tvPadZoom(f); } catch (e) {} }
  }
  // 原生页面加载完成后安装虚拟光标
  const _origNativeMeta = function (url, title) {
    try {
      if (url) tv.loadedUrl = decodeURIComponent(url);
      if (title) tv.title = decodeURIComponent(title);
      tv.loading = false; tvUpdatePanel();
      if (tv.mode === 'mouse') tvNativeInstallCursor();
    } catch (e) {}
  };
  window.__tvNativeMeta = _origNativeMeta;

  const TV_ICO = {
    power: '<path d="M12 3v8.5"/><path d="M6.4 6.6a8 8 0 1 0 11.2 0"/>',
    cast: '<rect x="3" y="4.5" width="18" height="13" rx="2.4"/><path d="M8 20.5h8M12 17.5v3"/><path d="M7.4 11.1a6 6 0 0 1 9.2 0"/><path d="M9.8 13.2a2.9 2.9 0 0 1 4.4 0"/><circle cx="12" cy="15" r=".7" fill="currentColor" stroke="none"/>',
    reload: '<path d="M20 11a8 8 0 0 0-14.6-3.5L4 9"/><path d="M4 4.5V9h4.5"/><path d="M4 13a8 8 0 0 0 14.6 3.5L20 15"/><path d="M20 19.5V15h-4.5"/>',
    home: '<path d="M3.5 11.5L12 4l8.5 7.5"/><path d="M5.5 10v9h13v-9"/><path d="M10 19v-5h4v5"/>',
    back: '<path d="M15 5l-7 7 7 7"/>',
    up: '<path d="M6 14.5l6-6 6 6"/>',
    down: '<path d="M6 9.5l6 6 6-6"/>',
    left: '<path d="M14.5 6l-6 6 6 6"/>',
    right: '<path d="M9.5 6l6 6-6 6"/>',
    prev: '<path d="M18 6l-6 6 6 6"/><path d="M10 6l-6 6 6 6"/>',
    next: '<path d="M6 6l6 6-6 6"/><path d="M14 6l6 6-6 6"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    mouse: '<path d="M6 3.5l11.5 7.3-5 1.3 2.7 5.4-2.4 1.2-2.7-5.4-3.6 3.6z"/>',
    close: '<path d="M6 6l12 12M18 6L6 18"/>',
    check: '<path d="M5 12.5l4.5 4.5L19 7"/>',
    monitor: '<rect x="3" y="4.5" width="18" height="12" rx="2"/><path d="M8 20h8M12 16.5V20"/>',
    tablet: '<rect x="5.5" y="3" width="13" height="18" rx="2.2"/><path d="M11 17.6h2"/>',
    phone: '<rect x="7.2" y="2.5" width="9.6" height="19" rx="2.2"/><path d="M10.8 18.4h2.4"/>'
  };
  function tvIco(name) { return '<svg class="tvico" viewBox="0 0 24 24" aria-hidden="true">' + (TV_ICO[name] || '') + '</svg>'; }
  function renderTvPanel() {
    const st = tv.on ? '播放中' : '已关机';
    const srcTxt = (tv.loadedUrl || tv.url || TV_URL).replace(/^https?:\/\//, '').replace(/\/$/, '');
    return `<div class="tvp">
      <div class="tvp-hero">
        <div class="tvp-bezel"><div class="tvp-glass"><span class="tvp-scan"></span><div class="tvp-glass-txt"><b>${tv.on ? (tv.title || 'TV') : 'TV OFF'}</b><em>${tv.on ? (tv.loading ? '正在投屏…' : srcTxt) : '点击下方电源键开机'}</em></div></div><i class="tvp-stand"></i></div>
        <div class="tvp-meta"><span class="tvp-pill ${tv.on ? 'on' : ''}"><i class="tvp-led"></i>${st}</span><span class="tvp-mode">${tv.nativeMode ? '原生投屏 · 3D 屏幕直贴' : '网页兼容 · 同源投射'}</span></div>
        <div id="v54-tvstate" class="tvp-hidden-state">${tv.err || ''}</div>
      </div>
      <div class="tvp-vpbar" role="group" aria-label="电视显示视口">
        <span>显示视口</span>
        ${Object.keys(TV_VIEWS).map((k) => `<button type="button" class="${tv.viewport === k ? 'on' : ''}" data-tvview="${k}" aria-pressed="${tv.viewport === k}">${tvIco(k === 'pc' ? 'monitor' : k === 'tablet' ? 'tablet' : 'phone')}<span>${TV_VIEWS[k].label}</span><em>${TV_VIEWS[k].sub}</em></button>`).join('')}
      </div>
      <div class="tvp-actions">
        <button class="tvp-power ${tv.on ? 'on' : ''}" data-tv="power" aria-label="${tv.on ? '关机' : '开机'}">${tvIco('power')}<span>${tv.on ? '关机' : '开机'}</span></button>
        <div class="tvp-tiles">
          <button class="tvp-tile" data-tv="menu">${tvIco('cast')}<span>触屏投屏</span></button>
          <button class="tvp-tile" data-tv="reload">${tvIco('reload')}<span>刷新</span></button>
          <button class="tvp-tile" data-tv="home">${tvIco('home')}<span>首页</span></button>
          <button class="tvp-tile" data-tv="back">${tvIco('back')}<span>返回</span></button>
        </div>
      </div>
      <div class="tvp-remote">
        <div class="tvp-remote-top"><span>LING TV</span><i></i><span class="tvp-ir"></span></div>
        <div class="tvp-modebar"><button class="tvp-modebtn ${tv.mode !== 'mouse' ? 'on' : ''}" data-tvmode="dpad">${tvIco('up')}<span>方向键</span></button><button class="tvp-modebtn ${tv.mode === 'mouse' ? 'on' : ''}" data-tvmode="mouse">${tvIco('mouse')}<span>鼠标模式</span></button></div>
        ${tv.mode === 'mouse' ? `<div class="tvp-trackpad" id="tvTrackpad" aria-label="鼠标触控板">
          <span class="tvp-tp-grid"></span>
          <div class="tvp-tp-hint"><b>触控板</b><em>单指滑动移光标 · 轻点单击 · 双击双击</em><em>双指滑动滚动 · 双指捏合缩放 · 双指轻点右键</em></div>
          <div class="tvp-tp-btns"><button data-tvm="left">左键</button><button data-tvm="right">右键</button></div>
        </div>` : `<div class="tvp-dpad" aria-label="方向键">
          <button class="tvp-dir up" data-tv="up" aria-label="上">${tvIco('up')}</button>
          <button class="tvp-dir left" data-tv="left" aria-label="左">${tvIco('left')}</button>
          <button class="tvp-ok" data-tv="ok" aria-label="确认">${tvIco('check')}<b>OK</b></button>
          <button class="tvp-dir right" data-tv="right" aria-label="右">${tvIco('right')}</button>
          <button class="tvp-dir down" data-tv="down" aria-label="下">${tvIco('down')}</button>
        </div>`}
        <div class="tvp-keys">
          <button class="tvp-key" data-tv="prev">${tvIco('prev')}<span>上页</span></button>
          <button class="tvp-key" data-tv="next">${tvIco('next')}<span>下页</span></button>
          <button class="tvp-key" data-tv="menu">${tvIco('cast')}<span>投屏</span></button>
          <button class="tvp-key" data-tv="home">${tvIco('home')}<span>首页</span></button>
        </div>
      </div>
      <div class="tvp-sliders">
        <div class="tvp-slider"><span>屏幕亮度</span><b>${Math.round(tv.brightness * 100)}%</b><input type="range" data-tvset="brightness" min="0.1" max="1" step="0.01" value="${tv.brightness}"></div>
        <div class="tvp-slider"><span>音量</span><b>${Math.round(tv.volume * 100)}%</b><input type="range" data-tvset="volume" min="0" max="1" step="0.01" value="${tv.volume}"></div>
      </div>
      <p class="hint">电视画面深度绑定在 3D 电视模型屏幕上：关机纯黑、开机后网页随电视一起透视与遮挡。点「触屏投屏」打开悬浮窗，在悬浮窗里操作会同步到电视；网页版用内嵌双屏同步兜底，APK 用原生 Java WebView 捕获成电视材质。</p>
    </div>`;
  }
  function renderInteractPanel() {
    return `<div class="sec"><div class="sec-title">场景互动 <span>客厅 / 自定义场景</span></div>
      <div class="look-actions">
        <button class="btn" data-sc="tv">${tv.on ? '关电视' : '开电视'}</button>
        <button class="btn" data-sc="remote">打开电视面板</button>
        <button class="btn" data-sc="light">${lightsOff ? '开灯' : '关灯'}</button>
        <button class="btn" data-sc="door">${doorOpen ? '关门' : '开门'}</button>
        <button class="btn" data-sc="sit">坐下（沙发）</button>
      </div>
      <p class="hint">灯关掉后打开电视，屏幕光会照亮房间；电视亮度、音量在「电视」面板调。门是给官方客厅新加的一扇门，点击会旋转开关。</p></div>`;
  }

  /* ---------- 鼠标触控板：单指移光标 / 轻点单击 / 双击双击 / 双指滚动缩放 / 双指轻点右键 ---------- */
  (function(){
    const tp = { ptrs: new Map(), mode: 'idle', lastTap: 0, lastDist: 0, lastMidX: 0, lastMidY: 0, lastX: 0, lastY: 0, downX: 0, downY: 0, downT: 0, gestureMoved: 0, tapCount: 0, raf: 0, accX: 0, accY: 0 };
    function padOf(e) { return e.target && e.target.closest ? e.target.closest('#tvTrackpad') : null; }
    function flush() {
      tp.raf = 0;
      if (Math.abs(tp.accX) > 0.01 || Math.abs(tp.accY) > 0.01) {
        tvMouseMove(tp.accX * 2.1, tp.accY * 2.1);
        tp.accX = 0; tp.accY = 0;
      }
    }
    document.addEventListener('pointerdown', function (e) {
      const pad = padOf(e); if (!pad) return;
      e.preventDefault();
      try { pad.setPointerCapture(e.pointerId); } catch (er) {}
      tp.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tp.ptrs.size === 1) {
        tp.mode = 'move'; tp.downX = e.clientX; tp.downY = e.clientY; tp.downT = performance.now(); tp.lastX = e.clientX; tp.lastY = e.clientY; tp.moved = 0; tp.tapCount = 1;
      } else if (tp.ptrs.size === 2) {
        const a = Array.from(tp.ptrs.values());
        tp.mode = 'gesture'; tp.gestureMoved = 0;
        tp.lastDist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
        tp.lastMidX = (a[0].x + a[1].x) / 2; tp.lastMidY = (a[0].y + a[1].y) / 2;
        // 双指轻点（不移动）→ 右键：记录初始跨度/中心用于判定
        tp.gStartT = performance.now(); tp.gStartX = tp.lastMidX; tp.gStartY = tp.lastMidY;
      }
    }, { passive: false, capture: true });
    document.addEventListener('pointermove', function (e) {
      if (!tp.ptrs.has(e.pointerId)) return;
      const pad = padOf(e); if (!pad) return;
      e.preventDefault();
      tp.ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (tp.ptrs.size === 1 && tp.mode === 'move') {
        const dx = e.clientX - tp.lastX, dy = e.clientY - tp.lastY;
        tp.lastX = e.clientX; tp.lastY = e.clientY;
        tp.moved += Math.abs(dx) + Math.abs(dy);
        tp.accX += dx; tp.accY += dy;
        if (!tp.raf) tp.raf = requestAnimationFrame(flush);
      } else if (tp.ptrs.size >= 2) {
        const a = Array.from(tp.ptrs.values());
        const dist = Math.hypot(a[0].x - a[1].x, a[0].y - a[1].y) || 1;
        const mx = (a[0].x + a[1].x) / 2, my = (a[0].y + a[1].y) / 2;
        const ratio = dist / (tp.lastDist || dist);
        // 双指捏合缩放（相对缩放，防抖）
        if (Math.abs(ratio - 1) > 0.004) {
          const f = Math.max(0.92, Math.min(1.08, ratio));
          tvMouseZoom(f);
          tp.lastDist = dist;
        }
        const dmy = my - tp.lastMidY;
        if (Math.abs(dmy) > 0.5) { tvMouseScroll(0, dmy * 2.4); tp.lastMidY = my; }
        tp.lastMidX = mx;
        tp.gestureMoved += Math.abs(dist - (tp.lastDist || dist)) + Math.abs(dmy);
      }
    }, { passive: false, capture: true });
    function endPtr(e) {
      if (!tp.ptrs.has(e.pointerId)) return;
      const pad = padOf(e);
      tp.ptrs.delete(e.pointerId);
      if (tp.ptrs.size === 1) {
        // 双指变单指：重置单指基准，避免跳一下
        const p = Array.from(tp.ptrs.values())[0];
        tp.mode = 'move'; tp.lastX = p.x; tp.lastY = p.y; tp.moved = 999; // 不再触发轻点
        return;
      }
      if (tp.ptrs.size > 0) return;
      if (tp.mode === 'move') {
        const dt = performance.now() - tp.downT;
        const dist = Math.hypot(e.clientX - tp.downX, e.clientY - tp.downY);
        if (dt < 300 && tp.moved < 12 && dist < 14) {
          const now = performance.now();
          if (now - tp.lastTap < 340) { tvMouseClick(2); tp.lastTap = 0; }
          else { tvMouseClick(1); tp.lastTap = now; }
        }
      } else if (tp.mode === 'gesture') {
        const dt = performance.now() - (tp.gStartT || 0);
        const dist = Math.hypot((tp.lastMidX || 0) - (tp.gStartX || 0), (tp.lastMidY || 0) - (tp.gStartY || 0));
        // 双指轻点（两指在 280ms 内几乎没动）→ 右键
        if (dt < 300 && tp.gestureMoved < 16 && dist < 18) tvMouseRight();
      }
      tp.mode = 'idle';
    }
    document.addEventListener('pointerup', endPtr, true);
    document.addEventListener('pointercancel', endPtr, true);
  })();

  /* ===================== 面板/全局事件委托 ===================== */
  document.addEventListener('click', function (e) {
    const vpBtn = e.target && e.target.closest ? e.target.closest('[data-tvview]') : null;
    if (vpBtn) { try { tvSetViewport(vpBtn.dataset.tvview); } catch (er) {} return; }
    const modeBtn = e.target && e.target.closest ? e.target.closest('[data-tvmode],[data-tvm]') : null;
    if (modeBtn) {
      try {
        if (modeBtn.dataset.tvmode) { tv.mode = modeBtn.dataset.tvmode === 'mouse' ? 'mouse' : 'dpad'; if (tv.mode === 'mouse') { tvCursorEnsure(); tvNativeInstallCursor(); } refresh(); }
        else if (modeBtn.dataset.tvm === 'left') tvMouseClick(1);
        else if (modeBtn.dataset.tvm === 'right') tvMouseRight();
      } catch (er) {}
      return;
    }
    const t = e.target && e.target.closest ? e.target.closest('[data-tv],[data-tvset],[data-sc],[data-store-cat],[data-store-dl],[data-store-open],[data-store-search],[data-store-clear],[data-store-url-dl],[data-store-url-open],[data-lvt],[data-lvadd],[data-lvselobj],[data-lvdel],[data-lvr]') : null;
    if (!t) return;
    const d = t.dataset;
    try {
      if (d.tv) {
        const k = d.tv;
        if (k === 'power') tvTogglePower();
        else if (k === 'menu') openFloat();
        else tvRemote(k === 'reload' ? 'reload' : k);
        refresh(); return;
      }
      if (d.sc) {
        const k = d.sc;
        if (k === 'tv') { tvTogglePower(); }
        else if (k === 'remote') { try { window.__ling.openPanel('tv'); } catch (e) {} }
        else if (k === 'light') toggleRoomLight();
        else if (k === 'door') toggleDoor();
        else if (k === 'sit') { const av = AVget(); if (av) { av.playAction('sit'); toast('坐在沙发上'); } }
        refresh(); return;
      }
      if (d.storeCat) { storeState.cat = d.storeCat; storeState.results = null; refresh(); return; }
      if (d.storeDl) { const it = STORE_ITEMS.find((x) => x.id === d.storeDl); if (it) storeDownload(it); return; }
      if (d.storeOpen) { const it = STORE_ITEMS.find((x) => x.id === d.storeOpen); if (it) window.open(it.url, '_blank', 'noopener'); return; }
      if (d.storeSearch) { doStoreSearch(); return; }
      if (d.storeClear) { storeState.results = null; refresh(); return; }
      if (d.storeUrlDl) { downloadByUrl(d.storeUrlDl, '网络资源'); return; }
      if (d.storeUrlOpen) { window.open(d.storeUrlOpen, '_blank', 'noopener'); return; }
      const S = getCustomState(); const av = AVget(); if (!S) return;
      if (d.lvt) { const k = d.lvt; S[k] = !S[k]; try { window.__ling.save(); } catch (e) {} refresh(); buildCustomScene(av); return; }
      if (d.lvadd) { const [t2, id] = d.lvadd.split(':'); S.objects.push(t2 === 'model' ? { type: 'model', id, x: 0, y: 0, z: 0, ry: 0, s: 1 } : { type: id, x: 0, y: 0, z: 0, ry: 0, s: 1 }); selObj = S.objects.length - 1; try { window.__ling.save(); } catch (e) {} refresh(); buildCustomScene(av); return; }
      if (d.lvselobj !== undefined) { selObj = +d.lvselobj; refresh(); buildCustomScene(av); return; }
      if (d.lvdel !== undefined) { S.objects.splice(+d.lvdel, 1); selObj = -1; try { window.__ling.save(); } catch (e) {} refresh(); buildCustomScene(av); return; }
      if (d.lvr) { S[d.lvr] = d.lvr === 'h' ? 3 : 8; try { window.__ling.save(); } catch (e) {} refresh(); buildCustomScene(av); return; }
    } catch (err) { console.warn('[v54] click', err); }
  });
  document.addEventListener('input', function (e) {
    const t = e.target; if (!t || !t.dataset) return;
    const d = t.dataset;
    try {
      if (d.tvset) {
        const key = d.tvset, v = parseFloat(t.value);
        if (key === 'brightness') { tv.brightness = clamp(v, 0.1, 1); if (tv.light) tv.light.intensity = tv.on ? (lightsOff ? 1.9 : 1.1) * tv.brightness * (lightsOff ? 1 : 0.55) : 0; tvProjectFrame(); }
        if (key === 'volume') tv.volume = clamp(v, 0, 1);
        const sv = t.closest('.slider') && t.closest('.slider').querySelector('.sl-val'); if (sv) sv.textContent = Math.round((key === 'brightness' ? tv.brightness : tv.volume) * 100) + '%';
        return;
      }
      if (d.lv) { const S = getCustomState(); if (S) { S[d.lv] = parseFloat(t.value); try { window.__ling.save(); } catch (e) {} buildCustomScene(AVget()); } return; }
      if (d.lo) { const S = getCustomState(); if (S && S.objects[selObj]) { S.objects[selObj][d.lo] = parseFloat(t.value); try { window.__ling.save(); } catch (e) {} buildCustomScene(AVget()); } return; }
      if (d.lvc) { const S = getCustomState(); if (S) { S[d.lvc] = t.value; try { window.__ling.save(); } catch (e) {} buildCustomScene(AVget()); } return; }
    } catch (err) {}
  });
  document.addEventListener('change', function (e) {
    const t = e.target; if (!t || !t.dataset) return;
    if (t.dataset.lvsel) { const S = getCustomState(); if (S) { S[t.dataset.lvsel] = t.value; try { window.__ling.save(); } catch (e) {} buildCustomScene(AVget()); } }
  });
  document.addEventListener('keydown', function (e) {
    if (e.target && e.target.id === 'v54-store-q' && e.key === 'Enter') doStoreSearch();
  });

  /* ===================== 钩子 / 初始化 ===================== */
  function hookSetScene() {
    const P = window.Avatar && window.Avatar.prototype; if (!P || P.__v54Hook) return; P.__v54Hook = true;
    const orig = P.setScene;
    P.setScene = function (id) {
      const r = orig.apply(this, arguments);
      try {
        if (id === 'custom') {
          if (window.__V5Room && window.__V5Room.ready) window.__V5Room.deactivate();
          tvHideFrame();
          this.scene.background = new T.Color(0x8fc7ff); this.scene.fog = null;
          if (grid) grid.visible = false;
          buildCustomScene(this); if (customRoot) customRoot.visible = true;
        } else {
          if (customRoot) customRoot.visible = false;
          if (id === 'official') { if (tv.on) setTimeout(() => tvShowFrame(true), 30); } else tvHideFrame();
        }
      } catch (e) {}
      return r;
    };
  }
  let _tvLastSlow = 0, _tvRafId = 0;
  function tvLoop(now) {
    _tvRafId = requestAnimationFrame(tvLoop);
    try {
      if (!tv.screen) return;
      if (!tv.nativeMode) tvProjectFrame();
      if (now - _tvLastSlow > 120) {
        _tvLastSlow = now;
        if (tv.light) tv.light.intensity = tv.on ? (lightsOff ? 1.9 : 1.1) * tv.brightness * (lightsOff ? 1 : 0.55) : 0;
        syncTvRoomGlow();
        updateTvAudio();
        tvPanelGuard();
        if (!tv.nativeMode && tv.on && !tv._navBusy) {
          tv._navBusy = true;
          try { const d = tvDoc(); if (d && (!tv.focusEl || !tv.focusEl.isConnected || !d.getElementById('v54-nav-style'))) tvSetupFrameNav(); } catch (e) {}
          setTimeout(() => { tv._navBusy = false; }, 400);
        }
      }
    } catch (e) {}
  }
  // 在 3D 渲染同一帧之后同步电视投影，杜绝 90ms 定时器与 60fps 镜头之间的相位抖动
  function tvHookRenderer(av) {
    try {
      if (!av || !av.renderer || av.renderer.__v7TvHooked) return;
      av.renderer.__v7TvHooked = true;
      const orig = av.renderer.render.bind(av.renderer);
      av.renderer.render = function (sc, cm) {
        const r = orig(sc, cm);
        try { if (!tv.nativeMode && tv.on && tv._lastVisible === 'block') tvProjectFrame(false); } catch (e) {}
        return r;
      };
    } catch (e) {}
  }
  function init() {
    hookSetScene();
    document.addEventListener('click', function (e) {
      try {
        const b = e.target && e.target.closest ? e.target.closest('.rail-btn[data-panel],[data-act="cam"],#railToggle') : null;
        if (b && tv._floatOpen && (b.dataset.panel || '') !== 'tv') closeFloat();
      } catch (er) {}
    }, true);
    const av = AVget(); if (av) tvHookRenderer(av);
    _tvRafId = requestAnimationFrame(tvLoop);
    setTimeout(() => buildTv(), 1500);
    window.addEventListener('resize', () => { tv._forceProj = true; }, { passive: true });
  }
  window.__v54 = {
    onEditorEnter, onEditorExit,
    tv, openFloat, tvTogglePower, toggleRoomLight, toggleDoor, tvRemote, tvLoad, tvLoadFloatMirror, tvShowFrame, tvSetViewport, TV_VIEWS,
    store: storeState, storeLib, storeState,
    renderStorePanel: storeHtml, renderTvPanel, renderInteractPanel, renderLevelPanel: levelHtml,
    get studio() { return { grid, customRoot, buildCustomScene, selObj: () => selObj }; }
  };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init); else setTimeout(init, 600);
})();

