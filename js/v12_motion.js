/* js/v12_motion.js — v1.2 Motion Studio polish
   1) soft contact shadow under the avatar (stops him floating in bright rooms)
   2) eased camera transitions (scene switch / first-third person / edit mode)
   3) main door spring animation
   4) outdoor camera obstruction pull-in (foreground trunks no longer block the hero)
*/
(function () {
  'use strict';
  const T = window.THREE, API = window.__ling;
  if (!T || !API || !API.AV) return;
  const av = API.AV, scene = av.scene;
  const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const ROOM_SCENES = ['official', 'street', 'ruin', 'classroom', 'playground'];

  // ============================================================
  // 1. Contact shadow (a soft warm AO blob under the feet)
  // ============================================================
  (function contactShadow() {
    const cv = document.createElement('canvas'); cv.width = cv.height = 160;
    const cx = cv.getContext('2d');
    const g = cx.createRadialGradient(80, 80, 2, 80, 80, 78);
    g.addColorStop(0.00, 'rgba(24,17,10,0.62)');
    g.addColorStop(0.34, 'rgba(24,17,10,0.44)');
    g.addColorStop(0.66, 'rgba(24,17,10,0.16)');
    g.addColorStop(1.00, 'rgba(24,17,10,0)');
    cx.fillStyle = g; cx.fillRect(0, 0, 160, 160);
    const tex = new T.CanvasTexture(cv);
    tex.encoding = T.sRGBEncoding; tex.anisotropy = 4;
    const mat = new T.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, toneMapped: false, fog: false, opacity: 0.80 });
    const blob = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
    blob.rotation.x = -Math.PI / 2;
    blob.renderOrder = 5;
    blob.name = 'v12_contact_shadow';
    scene.add(blob);
    let cur = 0.86, target = 0.86;
    const st = window.__move21 && window.__move21.state;
    function visibleNow() {
      if (!ROOM_SCENES.includes(av.sceneId)) return false;
      if (document.body.classList.contains('v1-edit') || (window.__v1Edit && window.__v1Edit.on)) return false;
      if (!av.groupOffset) return false;
      // first person hides the body, so the grounding shadow goes too
      if (av.modelRoot && av.modelRoot.visible === false) return false;
      if (window.__V1Cam && window.__V1Cam.mode === 'first') return false;
      return true;
    }
    function update() {
      try {
        const on = visibleNow();
        blob.visible = on;
        if (on) {
          const go = av.groupOffset && av.groupOffset.isVector3 ? av.groupOffset : av.group.position;
          blob.position.set(go.x, (go.y || 0) + 0.018, go.z);
          const sp = (st && st.speed) || 0;
          const moving = !!(st && st.moving);
          // shadow loosens and widens a touch when walking/running
          target = moving ? Math.max(0.52, 0.86 - sp * 0.075) : 0.86;
          cur += (target - cur) * 0.12;
          blob.scale.set(0.92 * cur, 0.62 * cur, 1);
          mat.opacity = 0.80;
        }
      } catch (e) {}
    }
    // hook the renderer so the shadow is refreshed on every drawn frame
    const rr = av.renderer, origRender = rr.render.bind(rr);
    rr.render = function (sc, cam) { update(); return origRender(sc, cam); };
    update();
    window.__V12Shadow = { mesh: blob, get visible() { return blob.visible; } };
  })();


  const P = window.Avatar.prototype;

  // ============================================================
  // 2. Door spring (official living-room front door eases instead of snapping)
  // ============================================================
  (function doorSpring() {
    const R = window.__V5Room;
    if (!R || !R.setDoor || !R.door) return;
    const door = R.door;
    const origSetDoor = R.setDoor.bind(R);
    let targetA = door.group.rotation.y, curA = targetA, vel = 0;
    R.setDoor = function (open) {
      origSetDoor(open);
      targetA = open ? -1.18 : 0;
    };
    let last = performance.now();
    function step(dt) {
      dt = Math.min(0.05, Math.max(0.001, dt));
      // slightly under-damped spring: a soft latch thud at the end of the swing
      const k = 120, c = 15;
      const acc = (targetA - curA) * k - vel * c;
      vel += acc * dt; curA += vel * dt;
      if (Math.abs(targetA - curA) < 0.0015 && Math.abs(vel) < 0.01) { curA = targetA; vel = 0; }
      door.group.rotation.y = curA;
    }
    window.__V12MotionDoor = {
      step,
      state: () => ({ cur: +curA.toFixed(4), target: targetA, vel: +vel.toFixed(4), open: !!door.open }),
      snap: () => { curA = targetA; vel = 0; door.group.rotation.y = curA; }
    };
    window.__V12MotionHooks = window.__V12MotionHooks || [];
    window.__V12MotionHooks.push(function (dt) {
      if (!R.active) return;
      step(dt);
    });
  })();

  // ============================================================
  // 3. Scene switch: dip-to-ink fade with eased fade-in (no hard cut)
  // ============================================================
  (function sceneFade() {
    const css = document.createElement('style'); css.id = 'v12FadeCss';
    css.textContent = '#v12SceneFade{position:fixed;inset:0;z-index:130;pointer-events:none;background:#0c0e16;opacity:0;transition:opacity .30s cubic-bezier(.22,.61,.36,1);will-change:opacity}';
    document.head.appendChild(css);
    const el = document.createElement('div'); el.id = 'v12SceneFade';
    document.body.appendChild(el);
    const origSetScene = P.setScene;
    let hideT = null;
    P.setScene = function (id) {
      const next = id || 'default';
      const cur = this.sceneId;
      const skip = window.__V12NoFade || !cur || cur === next || next === 'default';
      if (skip) return origSetScene.call(this, id);
      clearTimeout(hideT);
      el.style.transition = 'none';
      el.style.opacity = '1';
      void el.offsetWidth; // commit the opaque cover before the scene swaps underneath
      let r;
      try { r = origSetScene.call(this, next); } catch (e) { console.warn(e); }
      // next frame: ease the cover away so the new scene settles in softly
      hideT = setTimeout(() => {
        el.style.transition = 'opacity .32s cubic-bezier(.22,.61,.36,1)';
        el.style.opacity = '0';
      }, 40);
      return r;
    };
    window.__V12SceneFadeOff = () => { clearTimeout(hideT); el.style.opacity = '0'; };
  })();

  // ============================================================
  // 4. First <-> third person camera blend (no hard cut)
  // ============================================================
  (function cameraBlendAndOcclusion() {
    const origUpdateCamera = P.updateCamera;
    let blend = null;
    let curMode = (window.__V1Cam && window.__V1Cam.mode) || 'third';
    window.addEventListener('v1-person-change', function (e) {
      const next = (e.detail && e.detail.mode) || 'third';
      if (next === curMode || !av.camera) return;
      const cam = av.camera;
      blend = {
        t0: performance.now(), dur: next === 'first' ? 380 : 420,
        fromPos: cam.position.clone(), fromQuat: cam.quaternion.clone(), fromFov: cam.fov,
        toFirst: next === 'first'
      };
      window.__V12CamBlend = true;
      curMode = next;
    });

    // --- outdoor camera obstruction: pull in when a trunk / wall is between hero and camera,
    //     or when the camera would sit inside a tree's near-field (trunk brushing the lens)
    const raycaster = new T.Raycaster();
    let occList = null, occTrees = null, occRoot = null, occScene = '', occDist = -1;
    const _dir = new T.Vector3(), _pos = new T.Vector3(), _cand = new T.Vector3(), _wp = new T.Vector3(), _ws = new T.Vector3();
    function collectOccluders() {
      const root = scene.getObjectByName('v8_street_root');
      if (!root) return null;
      if (occList && occRoot === root && occScene === av.sceneId) return occList;
      const list = [], trees = [];
      root.updateMatrixWorld(true);
      root.traverse(function (o) {
        if (o.userData && o.userData.__v8Tree && o.isGroup) {
          o.getWorldPosition(_wp); o.getWorldScale(_ws);
          trees.push({ x: _wp.x, z: _wp.z, r: 0.24 * Math.abs(_ws.x || 1) });
          return;
        }
        if (!o.isMesh || !o.visible) return;
        if (o.name === 'v8_street_panorama') return;
        const m = o.material;
        if (!m || m.transparent) return;
        if (m.alphaTest && m.alphaTest > 0.2) return;
        const g = o.geometry; if (!g) return;
        if (!g.boundingSphere) g.computeBoundingSphere();
        const bs = g.boundingSphere;
        if (!bs || bs.radius < 0.2) return;
        // skip horizontal ground/road slabs
        if (bs.radius > 6 && o.getWorldScale(_ws).y < 0.25) return;
        list.push(o);
      });
      occList = list; occTrees = trees; occRoot = root; occScene = av.sceneId;
      return occList;
    }
    function applyOcclusion(avv) {
      const cam = avv.camera, tgt = avv.target;
      if (window.__V1Cam && window.__V1Cam.mode === 'first') { occDist = -1; return; }
      const isOutdoor = avv.sceneId === 'street' || avv.sceneId === 'playground';
      if (!isOutdoor || window.__V12NoOcc || document.body.classList.contains('v1-edit')) { occDist = -1; return; }
      if (avv.sceneId === 'street') {
        const list = collectOccluders();
        if (!list || !list.length) return;
        _dir.copy(cam.position).sub(tgt);
        const full = _dir.length();
        if (full < 0.5) return;
        _dir.multiplyScalar(1 / full);
        _pos.set(tgt.x, tgt.y, tgt.z);
        raycaster.set(_pos, _dir);
        raycaster.near = 0.45; raycaster.far = full + 0.05;
        const hits = raycaster.intersectObjects(list, false);
        let hitCap = full;
        for (let i = 0; i < hits.length; i++) {
          const h = hits[i];
          if (h.distance > 0.7 && h.distance < full - 0.12 && h.object.visible) { hitCap = Math.max(1.6, h.distance - 0.32); break; }
        }
        // corridor test: trunks beside the sight-line (not just dead-center) still fill the lens.
        // Treat each trunk as a keep-out cylinder; camera must sit in front of the first one it would brush.
        let need = hitCap;
        const trees = occTrees || [];
        const h2 = _dir.x * _dir.x + _dir.z * _dir.z;
        if (h2 > 1e-4) {
          const h = Math.sqrt(h2), ux = _dir.x / h, uz = _dir.z / h;
          for (let i = 0; i < trees.length; i++) {
            const tr = trees[i];
            const vx = tr.x - tgt.x, vz = tr.z - tgt.z;
            const alongH = vx * ux + vz * uz;
            if (alongH < 0.6) continue;
            const perp2 = vx * vx + vz * vz - alongH * alongH;
            const keep = tr.r + 1.15;
            if (perp2 >= keep * keep) continue;
            const entryH = alongH - Math.sqrt(keep * keep - Math.max(0, perp2));
            if (entryH > 0.7) {
              const capD = entryH / h;
              if (capD < need) need = capD;
            }
          }
        }
        if (need < 1.5) need = 1.5;
        if (occDist < 0) occDist = full;
        occDist += (need - occDist) * 0.34;
        if (occDist < full - 0.02) {
          const cd = Math.max(1.5, occDist);
          cam.position.copy(tgt).addScaledVector(_dir, cd);
        }
      }
    }

    P.updateCamera = function () {
      origUpdateCamera.apply(this, arguments);
      if (this !== av || !av.camera) return;
      const cam = av.camera;
      if (blend) {
        const now = performance.now();
        let p = clamp((now - blend.t0) / blend.dur, 0, 1);
        const e = p < 0.5 ? 2 * p * p : 1 - Math.pow(-2 * p + 2, 2) / 2;
        const tPos = cam.position.clone(), tQuat = cam.quaternion.clone(), tFov = cam.fov;
        cam.position.lerpVectors(blend.fromPos, tPos, e);
        cam.quaternion.slerpQuaternions(blend.fromQuat, tQuat, e);
        cam.fov = blend.fromFov + (tFov - blend.fromFov) * e;
        cam.updateProjectionMatrix();
        if (blend.toFirst) {
          // keep body visible until the camera has nearly reached the head
          if (av.modelRoot) av.modelRoot.visible = p < 0.82;
        } else {
          if (av.modelRoot) av.modelRoot.visible = p > 0.12;
        }
        if (p >= 1) { blend = null; window.__V12CamBlend = false; }
        return;
      }
      applyOcclusion(this);
    };

    window.__V12MotionCam = {
      get blending() { return !!blend; },
      get occDist() { return occDist; },
      _setOcc: (v) => { occDist = v; }
    };
  })();

  // drive dt-based hooks (door spring) from the render call so it stays in sync with what is drawn
  (function hookRender() {
    const rr = av.renderer, orig = rr.render.bind(rr);
    let lastT = performance.now();
    rr.render = function (sc, cam) {
      const now = performance.now();
      const dt = Math.min(0.05, Math.max(0.001, (now - lastT) / 1000));
      lastT = now;
      try {
        const hooks = window.__V12MotionHooks || [];
        for (let i = 0; i < hooks.length; i++) hooks[i](dt);
      } catch (e) {}
      return orig(sc, cam);
    };
  })();

  window.__V12Motion = { ready: true };
  console.log('[v1.2] motion polish: contact shadow ready');
})();
