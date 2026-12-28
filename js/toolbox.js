/* js/toolbox.js */
/* 1.35 工作室 · Blender 式工具箱：雕刻笔刷 / 上色 / 纹理上传与分辨率 / 网格处理 / 粗略定骨与精细拼接 */
(function (global) {
  'use strict';
  const T = global.THREE;
  if (!T) return;
  const cl = (v, a, b) => Math.max(a, Math.min(b, v));
  const TB = {
    active: false, tool: 'grab', paintMode: false, color: '#e8807f',
    radius: 0.06, strength: 0.5, hardness: 0.4, iterations: 1,
    undo: [], stroke: null, pointers: new Set(), bound: false,
    texImage: null, opts: { res: 'orig', rx: 1, ry: 1, rot: 0, ox: 0, oy: 0, rough: 0.7, metal: 0 },
    rigPoints: [], rigConns: [], rigPick: false, rigPointIdx: 0, rigGroup: null, rigBones: {}, rigHost: null,
    rigParent: -1, rigChild: -1,
    target(studio) { return studio && studio.craftTarget ? studio.craftTarget() : null; },
    meshes(studio) { return studio && studio.craftMeshes ? studio.craftMeshes() : []; },
    slider(label, attr, min, max, step, val, unit) {
      return '<div class="slider"><span class="sl-label">' + label + '</span><b class="sl-val">' + (Number(val).toFixed(step < 1 ? 2 : 0)) + (unit || '') + '</b>' +
        '<input type="range" ' + attr + ' min="' + min + '" max="' + max + '" step="' + step + '" value="' + val + '">' +
        '<button class="sl-rst" type="button" data-tbdef="' + (attr.indexOf('data-tbo=') >= 0 ? '1' : '0') + '">↺</button></div>';
    },
    render(studio) {
      const list = this.meshes(studio);
      if (!list.length) return '<div class="sec-title">工具箱 <span>Blender 式网格 / 雕刻 / 纹理 / 绑骨</span></div><div class="kf">当前没有可编辑网格，先在「存档」里导入模型或切回官方角色。</div>';
      const idx = cl(studio.wsMeshIdx || 0, 0, list.length - 1);
      const mesh = list[idx];
      const pos = mesh && mesh.geometry && mesh.geometry.attributes && mesh.geometry.attributes.position;
      const vc = pos ? pos.count : 0;
      const tools = [['grab', '抓取'], ['pinch', '捏合'], ['smooth', '抹平'], ['inflate', '膨胀'], ['deflate', '收缩'], ['poke', '推拉戳'], ['flatten', '压平'], ['paint', '上色']];
      let h = '<div class="sec-title">工具箱 <span>移动端 Blender 式：雕刻 / 上色 / 纹理 / 网格 / 绑骨</span></div>';
      h += '<div class="tb-sec"><h4>① 目标网格</h4><div class="tb-row"><label>网格</label><select id="tbMesh">' +
        list.map((m, i) => '<option value="' + i + '"' + (i === idx ? ' selected' : '') + '>' + ((m.name || ('网格' + i)) + ' · ' + m.geometry.attributes.position.count + '顶点') + '</option>').join('') +
        '</select></div><div class="tb-note">' + (mesh.name || '网格') + ' · 顶点 ' + vc + ' · 三角面 ' + Math.floor((mesh.geometry.index ? mesh.geometry.index.count : vc) / 3) + ' · 支持官方角色和上传的任意模型。</div></div>';

      h += '<div class="tb-sec"><h4>② 雕刻笔刷（单指涂抹笔刷，双指仍可缩放镜头）</h4><div class="chips">' +
        tools.map((t) => '<button class="chip tb-chip ' + (this.tool === t[0] ? 'on' : '') + '" data-tb-tool="' + t[0] + '">' + t[1] + '</button>').join('') + '</div>';
      h += '<div class="tb-row"><button class="chip ' + (this.active ? 'on' : '') + '" data-tb-toggle="' + (this.active ? 'off' : 'on') + '">' + (this.active ? '✓ 雕刻笔刷已开启' : '开启雕刻笔刷') + '</button>' +
        '<label>颜色</label><input type="color" id="tbColor" value="' + this.color + '"></div>';
      h += this.slider('笔刷半径（mm）', 'data-tb="radius"', 0.005, 0.30, 0.005, this.radius);
      h += this.slider('笔刷强度', 'data-tb="strength"', 0.05, 1, 0.01, this.strength);
      h += this.slider('边缘硬度', 'data-tb="hardness"', 0.05, 0.95, 0.01, this.hardness);
      h += this.slider('每次迭代', 'data-tb="iterations"', 1, 8, 1, this.iterations);
      h += '<div class="tb-note">抓取=拖拽局部拉伸；捏合=向落点聚拢；抹平=邻域平均；膨胀/收缩=沿法线鼓出或压入；推拉戳=沿视线推入；压平=贴到切平面；上色=给命中区域顶点刷顶点色。</div></div>';

      h += '<div class="tb-sec"><h4>③ 纹理上传 / 大小与分辨率</h4>';
      h += '<div class="tb-row"><label>纹理图</label><input type="file" id="tbTexFile" accept="image/*"></div>';
      h += '<div class="tb-row"><label>分辨率</label><select id="tbRes">' + ['orig:原图', '256:256×256', '512:512×512', '1024:1024×1024', '2048:2048×2048'].map((x) => { const a = x.split(':'); return '<option value="' + a[0] + '"' + (this.opts.res === a[0] ? ' selected' : '') + '>' + a[1] + '</option>'; }).join('') + '</select></div>';
      h += this.slider('水平平铺 X', 'data-tbo="rx"', 0.1, 8, 0.1, this.opts.rx);
      h += this.slider('垂直平铺 Y', 'data-tbo="ry"', 0.1, 8, 0.1, this.opts.ry);
      h += this.slider('旋转角度', 'data-tbo="rot"', -180, 180, 1, this.opts.rot);
      h += this.slider('偏移 X', 'data-tbo="ox"', -1, 1, 0.01, this.opts.ox);
      h += this.slider('偏移 Y', 'data-tbo="oy"', -1, 1, 0.01, this.opts.oy);
      h += this.slider('材质粗糙度', 'data-tbo="rough"', 0, 1, 0.01, this.opts.rough);
      h += this.slider('材质金属度', 'data-tbo="metal"', 0, 1, 0.01, this.opts.metal);
      h += '<div class="tb-row"><button class="chip" data-tb-act="tex-apply">应用纹理</button><button class="chip" data-tb-act="tex-restore">还原原贴图</button></div>';
      h += '<div class="tb-note">支持 PNG/JPG/WebP 上传并缩放到 256~2048 分辨率；可调平铺、旋转、偏移、粗糙度、金属度，对官方角色与上传模型都生效。</div></div>';

      h += '<div class="tb-sec"><h4>④ 网格编辑</h4><div class="tb-row">' +
        '<button class="chip" data-tb-act="subdiv">细分一级</button>' +
        '<button class="chip" data-tb-act="smoothmesh">整体平滑</button>' +
        '<button class="chip" data-tb-act="normals">重算法线</button>' +
        '<button class="chip" data-tb-act="undo">撤销</button>' +
        '<button class="chip danger" data-tb-act="resetmesh">还原网格</button></div>' +
        '<div class="tb-note">网格操作与雕刻直接改当前网格；官方皮肤网格会同步写入捏脸基础数据，不会被选区/九轴覆盖丢失。</div></div>';

      h += '<div class="tb-sec"><h4>⑤ 绑骨：粗略定骨 + 精细化定点拼接</h4><div class="chips">' +
        '<button class="chip" data-tb-act="rig-auto">自动粗略定骨（头/盆骨/膝/脚底/肩/肘/腕）</button>' +
        '<button class="chip ' + (this.rigPick ? 'on' : '') + '" data-tb-act="rig-pick">' + (this.rigPick ? '定点模式：点模型加点（点此关闭）' : '精细化定点：点模型添加关节点') + '</button></div>';
      if (this.rigPoints.length) {
        h += '<div class="tb-rig-list">' + this.rigPoints.map((p, i) => '<div class="tb-rig-item"><span>' + (i + 1) + '. ' + p.name + ' (' + p.pos.map((v) => v.toFixed(2)).join(', ') + ')</span><button class="chip danger" data-tb-act="rig-pt-del" data-i="' + i + '">删</button></div>').join('') + '</div>';
        const opts = '<option value="-1">— 选择 —</option>' + this.rigPoints.map((p, i) => '<option value="' + i + '">' + p.name + '</option>').join('');
        h += '<div class="tb-row"><label>父点</label><select id="tbRigP">' + opts + '</select><label>子点</label><select id="tbRigC">' + opts + '</select><button class="chip" data-tb-act="rig-connect">连接</button></div>';
        h += '<div class="tb-note">已连接：' + (this.rigConns.length ? this.rigConns.map((c) => this.rigPoints[c[0]].name + '→' + this.rigPoints[c[1]].name).join('、') : '暂无') + '</div>';
        h += '<div class="tb-row"><button class="chip" data-tb-act="rig-build">按定点生成拼接骨架</button></div>';
      } else {
        h += '<div class="tb-note">粗略定骨会按模型包围盒自动给出 11 个关节：头、盆骨、左右膝、左右脚底、左右肩、左右肘、左右腕；想自定义就先点“精细化定点”，再在模型上点关节位置，选父/子点连接后生成。</div>';
      }
      h += '<div class="tb-row"><button class="chip danger" data-tb-act="rig-clear">清除骨架与定点</button></div>';
      if (Object.keys(this.rigBones).length) h += '<div class="tb-note">当前自建骨架有 ' + Object.keys(this.rigBones).length + ' 根骨骼，已同步到「骨骼」页和关键帧系统，可摆姿势打关键帧保存动作。</div>';
      h += '</div>';
      return h;
    },
    afterRender(studio) {
      this.bindPointerOnce(studio);
      const body = studio.panel && studio.panel.querySelector('#studioBody');
      if (!body) return;
      const sel = body.querySelector('#tbMesh');
      if (sel) { sel.value = String(cl(studio.wsMeshIdx || 0, 0, Math.max(0, this.meshes(studio).length - 1))); sel.onchange = () => { studio.wsMeshIdx = Number(sel.value) || 0; studio.render(); }; }
      const color = body.querySelector('#tbColor'); if (color) color.oninput = () => { this.color = color.value; };
      const res = body.querySelector('#tbRes'); if (res) res.onchange = () => { this.opts.res = res.value; };
      const tf = body.querySelector('#tbTexFile');
      if (tf) tf.onchange = () => {
        const f = tf.files && tf.files[0]; if (!f) return;
        const img = new Image();
        img.onload = () => { this.texImage = img; if (global.toast) global.toast('纹理图已载入，点「应用纹理」'); };
        img.src = URL.createObjectURL(f);
      };
      // 绑定滑块（保留 toolbox 自身状态）
      body.querySelectorAll('[data-tb]').forEach((el) => {
        el.oninput = () => {
          const k = el.dataset.tb, v = Number(el.value);
          this[k] = v;
          const b = el.closest('.slider') && el.closest('.slider').querySelector('.sl-val');
          if (b) b.textContent = k === 'radius' ? Math.round(v * 1000) + 'mm' : k === 'iterations' ? String(v) : v.toFixed(2);
        };
      });
      body.querySelectorAll('[data-tbo]').forEach((el) => {
        el.oninput = () => {
          const k = el.dataset.tbo, v = Number(el.value);
          this.opts[k] = v;
          const b = el.closest('.slider') && el.closest('.slider').querySelector('.sl-val');
          if (b) b.textContent = k === 'rot' ? Math.round(v) + '°' : v.toFixed(2);
          const m = this.target(studio);
          if (m) this.applyTextureMaterial(m, false);
        };
      });
      body.querySelectorAll('.sl-rst').forEach((btn) => {
        btn.onclick = (e) => {
          e.preventDefault(); e.stopPropagation();
          const sl = btn.closest('.slider'); const inp = sl && sl.querySelector('input[type=range]');
          if (!inp) return;
          if (inp.dataset.tb) {
            const defs = { radius: 0.06, strength: 0.5, hardness: 0.4, iterations: 1 };
            inp.value = defs[inp.dataset.tb];
          } else if (inp.dataset.tbo) {
            const defs = { rx: 1, ry: 1, rot: 0, ox: 0, oy: 0, rough: 0.7, metal: 0 };
            inp.value = defs[inp.dataset.tbo];
          }
          inp.dispatchEvent(new Event('input', { bubbles: true }));
        };
      });
    },
    targetOf(studio) { const m = this.target(studio); return m && m.geometry && m.geometry.attributes && m.geometry.attributes.position ? m : null; },
    baseOf(studio, mesh) {
      const av = studio.av;
      if (av && av._partBases && av._partBases.has(mesh)) return av._partBases.get(mesh);
      return null;
    },
    posArr(studio, mesh) {
      const base = this.baseOf(studio, mesh);
      if (base) return { arr: base, base: true };
      const attr = mesh.geometry.attributes.position;
      if (!attr.isBufferAttribute && attr.array) return { arr: attr.array, base: false, attr: attr };
      const n = attr.count; const out = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { out[i * 3] = attr.getX(i); out[i * 3 + 1] = attr.getY(i); out[i * 3 + 2] = attr.getZ(i); }
      attr.array = out; attr.needsUpdate = true;
      return { arr: out, base: false, attr: attr };
    },
    commit(studio, mesh, info) {
      if (info.base) { if (studio.av && studio.av.applyPartSculpt) studio.av.applyPartSculpt(); }
      else {
        const g = mesh.geometry;
        g.attributes.position.needsUpdate = true;
        g.computeVertexNormals();
        g.boundingSphere = null; g.boundingBox = null;
      }
    },
    saveUndo(studio, mesh, extra) {
      try {
        const info = this.posArr(studio, mesh);
        const e = { mesh: mesh, base: info.base, positions: new Float32Array(info.arr) };
        if (extra && extra.colors) e.colors = new Float32Array(extra.colors);
        this.undo.push(e); if (this.undo.length > 10) this.undo.shift();
      } catch (err) {}
    },
    doUndo(studio) {
      const e = this.undo.pop();
      if (!e) { if (global.toast) global.toast('没有可撤销的操作'); return; }
      const info = this.posArr(studio, e.mesh);
      info.arr.set(e.positions);
      if (e.colors && e.mesh.geometry.attributes.color) { e.mesh.geometry.attributes.color.array.set(e.colors); e.mesh.geometry.attributes.color.needsUpdate = true; }
      this.commit(studio, e.mesh, info);
      if (global.toast) global.toast('已撤销一步');
    },
    bindPointerOnce(studio) {
      if (this.bound) return; this.bound = true;
      const av = studio.av; if (!av || !av.canvas) return;
      const el = av.canvas;
      const ray = new T.Raycaster();
      const ndc = new T.Vector2();
      const raycastTarget = (cx, cy, meshes) => {
        const rect = el.getBoundingClientRect();
        ndc.set(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
        ray.setFromCamera(ndc, av.camera);
        const list = meshes || [this.targetOf(studio)].filter(Boolean);
        const hits = ray.intersectObjects(list, false);
        return hits.length ? hits[0] : null;
      };
      this._raycast = raycastTarget;
      el.addEventListener('pointerdown', (e) => {
        if (!this.active && !this.rigPick) return;
        this.pointers.add(e.pointerId);
        if (this.pointers.size > 1) { this.stroke = null; return; }
        if (this.rigPick) {
          const list = this.meshes(studio).filter((m) => m.visible !== false);
          const hit = raycastTarget(e.clientX, e.clientY, list);
          if (hit) this.addRigPoint(studio, hit.point);
          return;
        }
        this.active = true;
        const mesh = this.targetOf(studio); if (!mesh) return;
        const hit = raycastTarget(e.clientX, e.clientY, [mesh]);
        if (!hit && this.tool !== 'paint' && this.tool !== 'grab') return;
        this.startStroke(studio, mesh, hit, e);
      }, true);
      el.addEventListener('pointermove', (e) => {
        if (!this.stroke || this.pointers.size > 1 || !this.stroke.pidSet.has(e.pointerId)) return;
        this.moveStroke(studio, e);
      }, true);
      const up = (e) => {
        this.pointers.delete(e.pointerId);
        if (this.stroke && e.pointerId === this.stroke.pid) {
          this.stroke = null;
          if (global.toast) global.toast('已应用：' + (this.tool === 'paint' ? '上色' : '雕刻') + ' · 可继续涂抹或撤销');
        }
      };
      el.addEventListener('pointerup', up, true);
      el.addEventListener('pointercancel', up, true);
    },
    startStroke(studio, mesh, hit, e) {
      const info = this.posArr(studio, mesh);
      const g = mesh.geometry;
      const rect = studio.av.canvas.getBoundingClientRect();
      const wpos = hit ? hit.point.clone() : null;
      const localHit = wpos ? mesh.worldToLocal(wpos.clone()) : new T.Vector3(0, 0, 0);
      if (!hit && this.tool === 'grab') {
        const h2 = this._raycast(e.clientX, e.clientY, [mesh]); if (h2) localHit.copy(mesh.worldToLocal(h2.point.clone()));
      }
      const ws = mesh.getWorldScale(new T.Vector3());
      const avgS = (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3 || 1;
      const radLocal = this.radius / avgS;
      const extra = { colors: g.attributes.color ? g.attributes.color.array : null };
      this.saveUndo(studio, mesh, extra);
      if (!mesh.userData.tbOrigPos) mesh.userData.tbOrigPos = new Float32Array(info.arr);
      this.stroke = {
        pid: e.pointerId, pidSet: new Set([e.pointerId]), mesh: mesh, info: info, orig: new Float32Array(info.arr),
        startX: e.clientX, startY: e.clientY, lastX: e.clientX, lastY: e.clientY, localHit: localHit, radLocal: radLocal,
        lastApply: 0, rect: rect
      };
      if (this.tool !== 'grab' && this.tool !== 'paint') this.applyBrush(studio, this.stroke, true);
      if (this.tool === 'paint') this.applyPaint(studio, this.stroke, true);
    },
    moveStroke(studio, e) {
      const st = this.stroke; if (!st) return;
      if (st.pidSet.size > 1) return;
      if (e.pointerId !== st.pid) return;
      if (this.tool === 'grab') this.applyGrab(studio, st, e);
      else if (this.tool === 'paint') {
        // 沿滑动重新命中表面继续上色
        const hits = this._raycast(e.clientX, e.clientY, [st.mesh]);
        if (hits) st.localHit.copy(st.mesh.worldToLocal(hits.point.clone()));
        if (performance.now() - st.lastApply > 24) { this.applyPaint(studio, st, false); st.lastApply = performance.now(); }
      } else {
        const hits = this._raycast(e.clientX, e.clientY, [st.mesh]);
        if (hits) st.localHit.copy(st.mesh.worldToLocal(hits.point.clone()));
        if (performance.now() - st.lastApply > 24) { this.applyBrush(studio, st, false); st.lastApply = performance.now(); }
      }
      st.lastX = e.clientX; st.lastY = e.clientY;
    },
    weights(st) {
      const arr = st.orig, n = arr.length / 3, out = new Float32Array(n);
      const h = st.localHit, rad = st.radLocal;
      const hard = cl(this.hardness, 0.05, 0.95);
      for (let i = 0; i < n; i++) {
        const i3 = i * 3;
        const dx = arr[i3] - h.x, dy = arr[i3 + 1] - h.y, dz = arr[i3 + 2] - h.z;
        const d = Math.sqrt(dx * dx + dy * dy + dz * dz);
        if (d >= rad) continue;
        let t = (rad - d) / rad;
        t = Math.pow(t, 1 + hard * 2.2);
        out[i] = t;
      }
      return out;
    },
    applyGrab(studio, st, e) {
      const info = st.info, arr = info.arr, orig = st.orig, w = this.weights(st);
      const cam = studio.av.camera; const rect = st.rect || studio.av.canvas.getBoundingClientRect();
      const fov = (cam.fov || 38) * Math.PI / 180;
      const dist = Math.max(0.2, studio.av.radius || 4);
      const k = (2 * Math.tan(fov * 0.5) * dist) / Math.max(1, rect.height);
      const q = new T.Quaternion(); st.mesh.getWorldQuaternion(q); q.invert();
      const right = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 0).applyQuaternion(q);
      const up = new T.Vector3().setFromMatrixColumn(cam.matrixWorld, 1).applyQuaternion(q);
      const ws = st.mesh.getWorldScale(new T.Vector3()); const sc = (Math.abs(ws.x) + Math.abs(ws.y) + Math.abs(ws.z)) / 3 || 1;
      const dx = (e.clientX - st.startX) * k / sc, dy = -(e.clientY - st.startY) * k / sc;
      const d = new T.Vector3().addScaledVector(right, dx).addScaledVector(up, dy);
      const n = arr.length / 3;
      for (let i = 0; i < n; i++) {
        const ww = w[i]; if (ww <= 0) continue;
        const i3 = i * 3;
        arr[i3] = orig[i3] + d.x * ww; arr[i3 + 1] = orig[i3 + 1] + d.y * ww; arr[i3 + 2] = orig[i3 + 2] + d.z * ww;
      }
      this.commit(studio, st.mesh, info);
    },
    applyPaint(studio, st, first) {
      const mesh = st.mesh, g = mesh.geometry, info = st.info, n = info.arr.length / 3;
      let col = g.attributes.color;
      if (!col) {
        const ca = new Float32Array(n * 3);
        // 以原顶点色/白色为底
        for (let i = 0; i < n; i++) { ca[i * 3] = 1; ca[i * 3 + 1] = 1; ca[i * 3 + 2] = 1; }
        g.setAttribute('color', new T.BufferAttribute(ca, 3));
        col = g.attributes.color;
      }
      const c = new T.Color(this.color);
      const w = this.weights(st);
      const arr = col.array;
      const str = this.strength;
      for (let i = 0; i < n; i++) {
        const ww = w[i] * str; if (ww <= 0.001) continue;
        const i3 = i * 3;
        arr[i3] = arr[i3] + (c.r - arr[i3]) * ww;
        arr[i3 + 1] = arr[i3 + 1] + (c.g - arr[i3 + 1]) * ww;
        arr[i3 + 2] = arr[i3 + 2] + (c.b - arr[i3 + 2]) * ww;
      }
      col.needsUpdate = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => { if (m) { m.vertexColors = true; m.needsUpdate = true; } });
      if (this.baseOf(studio, mesh)) {
        // 官方皮肤由 applyPartSculpt 更新位置，颜色属性保持写入 geometry
      }
      if (first && global.toast) global.toast('开始上色：单指在模型上涂抹');
    },
    neighbors(mesh) {
      if (mesh.userData._tbAdj) return mesh.userData._tbAdj;
      const g = mesh.geometry;
      const n = g.attributes.position.count;
      const idx = g.index ? g.index.array : null;
      const sets = new Array(n); for (let i = 0; i < n; i++) sets[i] = new Set();
      const tri = idx ? idx.length / 3 : n / 3;
      for (let t = 0; t < tri; t++) {
        const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
        sets[a].add(b); sets[a].add(c); sets[b].add(a); sets[b].add(c); sets[c].add(a); sets[c].add(b);
      }
      const adj = sets.map((s) => Array.from(s));
      mesh.userData._tbAdj = adj;
      return adj;
    },
    applyBrush(studio, st, first) {
      const mesh = st.mesh, info = st.info, arr = info.arr, n = arr.length / 3, orig = st.orig;
      const w = this.weights(st), str = this.strength, tool = this.tool;
      const rad = st.radLocal;
      if (!mesh.geometry.attributes.normal) mesh.geometry.computeVertexNormals();
      const nor = mesh.geometry.attributes.normal;
      const adj = (tool === 'smooth') ? this.neighbors(mesh) : null;
      const camDir = new T.Vector3();
      if (tool === 'poke') {
        const q = new T.Quaternion(); mesh.getWorldQuaternion(q);
        camDir.setFromMatrixColumn(studio.av.camera.matrixWorld, 2).applyQuaternion(q.clone().invert()).normalize();
      }
      for (let iter = 0; iter < Math.max(1, Math.round(this.iterations)); iter++) {
        for (let i = 0; i < n; i++) {
          const ww = w[i]; if (ww <= 0.0005) continue;
          const i3 = i * 3;
          if (tool === 'inflate' || tool === 'deflate') {
            const s = (tool === 'inflate' ? 1 : -1) * str * 0.16 * rad * ww;
            const nx = nor ? nor.getX(i) : 0, ny = nor ? nor.getY(i) : 1, nz = nor ? nor.getZ(i) : 0;
            arr[i3] += nx * s; arr[i3 + 1] += ny * s; arr[i3 + 2] += nz * s;
          } else if (tool === 'pinch') {
            const k = str * 0.38 * ww;
            arr[i3] += (st.localHit.x - arr[i3]) * k;
            arr[i3 + 1] += (st.localHit.y - arr[i3 + 1]) * k;
            arr[i3 + 2] += (st.localHit.z - arr[i3 + 2]) * k;
          } else if (tool === 'smooth' && adj) {
            const nb = adj[i]; if (!nb || !nb.length) continue;
            let ax = 0, ay = 0, az = 0;
            for (let j = 0; j < nb.length; j++) { const j3 = nb[j] * 3; ax += arr[j3]; ay += arr[j3 + 1]; az += arr[j3 + 2]; }
            ax /= nb.length; ay /= nb.length; az /= nb.length;
            const k = str * 0.65 * ww;
            arr[i3] += (ax - arr[i3]) * k; arr[i3 + 1] += (ay - arr[i3 + 1]) * k; arr[i3 + 2] += (az - arr[i3 + 2]) * k;
          } else if (tool === 'flatten') {
            const nx = nor ? nor.getX(i) : 0, ny = nor ? nor.getY(i) : 1, nz = nor ? nor.getZ(i) : 0;
            const dx = arr[i3] - st.localHit.x, dy = arr[i3 + 1] - st.localHit.y, dz = arr[i3 + 2] - st.localHit.z;
            const d = dx * nx + dy * ny + dz * nz;
            const k = str * 0.55 * ww;
            arr[i3] -= nx * d * k; arr[i3 + 1] -= ny * d * k; arr[i3 + 2] -= nz * d * k;
          } else if (tool === 'poke') {
            const s = -str * 0.18 * rad * ww;
            arr[i3] += camDir.x * s; arr[i3 + 1] += camDir.y * s; arr[i3 + 2] += camDir.z * s;
          }
        }
      }
      if (tool === 'poke' || tool === 'grab') { /* handled */ }
      this.commit(studio, mesh, info);
    },
    /* ---------------- 纹理 ---------------- */
    applyTextureMaterial(mesh, rebuild) {
      if (!mesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      const m = mats[0]; if (!m) return;
      if (!mesh.userData.tbOrigMat) mesh.userData.tbOrigMat = { map: m.map || null, color: m.color ? m.color.getHex() : 0xffffff, rough: m.roughness, metal: m.metalness };
      if (m.map && !this.texImage) {
        // 已有 map 仅调参数
      }
      if (m.map) {
        m.map.wrapS = T.RepeatWrapping; m.map.wrapT = T.RepeatWrapping;
        m.map.repeat.set(this.opts.rx, this.opts.ry);
        m.map.offset.set(this.opts.ox, this.opts.oy);
        m.map.rotation = (this.opts.rot || 0) * Math.PI / 180;
        m.map.center.set(0.5, 0.5);
        m.map.needsUpdate = true;
      }
      if ('roughness' in m) m.roughness = this.opts.rough;
      if ('metalness' in m) m.metalness = this.opts.metal;
      m.needsUpdate = true;
    },
    applyTexture(studio) {
      const mesh = this.targetOf(studio); if (!mesh) return;
      if (!this.texImage) { if (global.toast) global.toast('先选择一张纹理图片'); return; }
      const img = this.texImage;
      let w = img.naturalWidth || img.width || 512, h = img.naturalHeight || img.height || 512;
      if (this.opts.res !== 'orig') { const r = Number(this.opts.res) || 1024; const s = r / Math.max(w, h); w = Math.round(w * s); h = Math.round(h * s); }
      const cv = document.createElement('canvas'); cv.width = Math.max(1, w); cv.height = Math.max(1, h);
      const ctx = cv.getContext('2d'); ctx.drawImage(img, 0, 0, cv.width, cv.height);
      const tex = new T.CanvasTexture(cv);
      tex.wrapS = T.RepeatWrapping; tex.wrapT = T.RepeatWrapping; tex.anisotropy = 4;
      if (T.sRGBEncoding) tex.encoding = T.sRGBEncoding;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => {
        if (!m) return;
        if (!mesh.userData.tbOrigMat) mesh.userData.tbOrigMat = { map: m.map || null, color: m.color ? m.color.getHex() : 0xffffff, rough: m.roughness, metal: m.metalness };
        m.map = tex;
        if (m.color) m.color.set('#ffffff');
        m.vertexColors = false;
        m.needsUpdate = true;
      });
      this.applyTextureMaterial(mesh, true);
      if (global.toast) global.toast('纹理已应用 · ' + cv.width + '×' + cv.height);
    },
    restoreTexture(studio) {
      const mesh = this.targetOf(studio); if (!mesh) return;
      const o = mesh.userData.tbOrigMat; if (!o) { if (global.toast) global.toast('这个网格没有上传过的纹理'); return; }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((m) => { if (!m) return; m.map = o.map; if (m.color) m.color.setHex(o.color); if (o.rough != null && 'roughness' in m) m.roughness = o.rough; if (o.metal != null && 'metalness' in m) m.metalness = o.metal; m.needsUpdate = true; });
      if (global.toast) global.toast('已还原原贴图');
    },
    /* ---------------- 网格编辑 ---------------- */
    subdivide(studio) {
      const mesh = this.targetOf(studio); if (!mesh) return;
      if (mesh.isSkinnedMesh) { if (global.toast) global.toast('蒙皮网格暂不细分，避免破坏权重'); return; }
      const g = mesh.geometry; const pos = g.attributes.position;
      if (pos.count > 16000) { if (global.toast) global.toast('顶点太多（' + pos.count + '），细分会卡顿'); return; }
      this.saveUndo(studio, mesh);
      const idx = g.index ? g.index.array : null;
      const tri = idx ? idx.length / 3 : pos.count / 3;
      const oldPos = []; const oldUv = g.attributes.uv ? [] : null; const oldCol = g.attributes.color ? [] : null;
      for (let i = 0; i < pos.count; i++) {
        oldPos.push(pos.getX(i), pos.getY(i), pos.getZ(i));
        if (oldUv) oldUv.push(g.attributes.uv.getX(i), g.attributes.uv.getY(i));
        if (oldCol) oldCol.push(g.attributes.color.getX(i), g.attributes.color.getY(i), g.attributes.color.getZ(i));
      }
      const np = [], nuv = oldUv ? [] : null, ncol = oldCol ? [] : null;
      const midCache = new Map();
      const addV = (a, b) => {
        const key = a < b ? a + '_' + b : b + '_' + a;
        if (midCache.has(key)) return midCache.get(key);
        const n = np.length / 3;
        np.push((oldPos[a * 3] + oldPos[b * 3]) / 2, (oldPos[a * 3 + 1] + oldPos[b * 3 + 1]) / 2, (oldPos[a * 3 + 2] + oldPos[b * 3 + 2]) / 2);
        if (nuv) nuv.push((oldUv[a * 2] + oldUv[b * 2]) / 2, (oldUv[a * 2 + 1] + oldUv[b * 2 + 1]) / 2);
        if (ncol) ncol.push((oldCol[a * 3] + oldCol[b * 3]) / 2, (oldCol[a * 3 + 1] + oldCol[b * 3 + 1]) / 2, (oldCol[a * 3 + 2] + oldCol[b * 3 + 2]) / 2);
        midCache.set(key, n); return n;
      };
      const nidx = [];
      for (let t = 0; t < tri; t++) {
        const a = idx ? idx[t * 3] : t * 3, b = idx ? idx[t * 3 + 1] : t * 3 + 1, c = idx ? idx[t * 3 + 2] : t * 3 + 2;
        const ab = addV(a, b), bc = addV(b, c), ca = addV(c, a);
        nidx.push(a, ab, ca, b, bc, ab, c, ca, bc, ab, bc, ca);
      }
      const ng = new T.BufferGeometry();
      const allPos = oldPos.concat(np);
      ng.setAttribute('position', new T.Float32BufferAttribute(allPos, 3));
      if (nuv) ng.setAttribute('uv', new T.Float32BufferAttribute(oldUv.concat(nuv), 2));
      if (ncol) ng.setAttribute('color', new T.Float32BufferAttribute(oldCol.concat(ncol), 3));
      ng.setIndex(nidx); ng.computeVertexNormals();
      mesh.geometry = ng;
      if (mesh.userData._tbAdj) delete mesh.userData._tbAdj;
      if (global.toast) global.toast('已细分一级：顶点 ' + (allPos.length / 3));
      studio.render();
    },
    smoothMesh(studio) {
      const mesh = this.targetOf(studio); if (!mesh) return;
      this.saveUndo(studio, mesh);
      const info = this.posArr(studio, mesh), arr = info.arr, adj = this.neighbors(mesh), n = arr.length / 3;
      for (let it = 0; it < 2; it++) {
        const cp = new Float32Array(arr);
        for (let i = 0; i < n; i++) {
          const nb = adj[i]; if (!nb || !nb.length) continue;
          let x = 0, y = 0, z = 0;
          for (let j = 0; j < nb.length; j++) { const j3 = nb[j] * 3; x += cp[j3]; y += cp[j3 + 1]; z += cp[j3 + 2]; }
          x /= nb.length; y /= nb.length; z /= nb.length;
          arr[i * 3] = cp[i * 3] * 0.4 + x * 0.6; arr[i * 3 + 1] = cp[i * 3 + 1] * 0.4 + y * 0.6; arr[i * 3 + 2] = cp[i * 3 + 2] * 0.4 + z * 0.6;
        }
      }
      this.commit(studio, mesh, info);
      if (global.toast) global.toast('已整体平滑 2 次');
    },
    recomputeNormals(studio) {
      const mesh = this.targetOf(studio); if (!mesh) return;
      mesh.geometry.computeVertexNormals(); mesh.geometry.attributes.normal.needsUpdate = true;
      if (global.toast) global.toast('已重新计算法线');
    },
    resetMesh(studio) {
      const mesh = this.targetOf(studio); if (!mesh || !mesh.userData.tbOrigPos) { if (global.toast) global.toast('这个网格还没有改动过'); return; }
      this.saveUndo(studio, mesh);
      const info = this.posArr(studio, mesh); info.arr.set(mesh.userData.tbOrigPos); this.commit(studio, mesh, info);
      if (global.toast) global.toast('已还原网格原始形状');
    },
    /* ---------------- 绑骨 ---------------- */
    host(studio) {
      const av = studio.av;
      if (av && av.customActive) { const m = studio.model && studio.model(); if (m && m.root) return m.root; }
      return av && av.modelRoot;
    },
    clearMarkers() {
      if (this.rigGroup && this.rigGroup.parent) this.rigGroup.parent.remove(this.rigGroup);
      this.rigGroup = null;
    },
    drawRig(studio) {
      this.clearMarkers();
      const host = this.host(studio); if (!host) return;
      if (!this.rigPoints.length && !Object.keys(this.rigBones).length) return;
      const g = new T.Group(); g.name = 'tb_rig_helper';
      const sm = new T.MeshBasicMaterial({ color: 0x6df0b0, depthTest: false });
      const lm = new T.LineBasicMaterial({ color: 0xffcf7a, depthTest: false, transparent: true, opacity: 0.9 });
      const pts = this.rigPoints.length ? this.rigPoints.map((p) => p.pos) : Object.keys(this.rigBones).map((k) => { const b = this.rigBones[k]; const v = new T.Vector3(); b.getWorldPosition(v); host.worldToLocal(v); return [v.x, v.y, v.z]; });
      this.rigPoints.forEach((p) => { const s = new T.Mesh(new T.SphereGeometry(0.018, 10, 8), sm); s.position.set(p.pos[0], p.pos[1], p.pos[2]); s.renderOrder = 998; g.add(s); });
      const pairs = this.rigConns.length ? this.rigConns.map((c) => [this.rigPoints[c[0]].pos, this.rigPoints[c[1]].pos]) :
        Object.keys(this.rigBones).map((k) => { const b = this.rigBones[k]; if (!b.parent || !b.parent.name || b.parent.name.indexOf('tb_') !== 0) return null; const a = new T.Vector3(), c = new T.Vector3(); b.parent.getWorldPosition(a); b.getWorldPosition(c); host.worldToLocal(a); host.worldToLocal(c); return [[a.x, a.y, a.z], [c.x, c.y, c.z]]; }).filter(Boolean);
      pairs.forEach((pr) => {
        const geo = new T.BufferGeometry().setFromPoints([new T.Vector3(pr[0][0], pr[0][1], pr[0][2]), new T.Vector3(pr[1][0], pr[1][1], pr[1][2])]);
        g.add(new T.Line(geo, lm));
      });
      g.visible = true; this.rigGroup = g; host.add(g);
      host.updateMatrixWorld(true);
    },
    bboxLocal(studio, host) {
      const box = new T.Box3();
      const v = new T.Vector3();
      this.meshes(studio).forEach((m) => {
        const pos = m.geometry && m.geometry.attributes && m.geometry.attributes.position; if (!pos) return;
        const step = Math.max(1, Math.floor(pos.count / 4000));
        for (let i = 0; i < pos.count; i += step) {
          v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(m.matrixWorld);
          host.worldToLocal(v); box.expandByPoint(v);
        }
      });
      return box;
    },
    autoRig(studio) {
      const host = this.host(studio); if (!host) { if (global.toast) global.toast('没有模型'); return; }
      host.updateMatrixWorld(true);
      const box = this.bboxLocal(studio, host);
      if (!isFinite(box.min.x)) { if (global.toast) global.toast('无法计算模型包围盒'); return; }
      const cx = (box.min.x + box.max.x) / 2, cz = (box.min.z + box.max.z) / 2;
      const h = Math.max(0.5, box.max.y - box.min.y), w = Math.max(0.3, box.max.x - box.min.x);
      const hw = Math.min(w * 0.34, Math.max(0.12, w * 0.30));
      const y = (t) => box.min.y + h * t;
      const pts = [
        ['pelvis', [cx, y(0.52), cz]], ['head', [cx, y(0.92), cz]],
        ['shoulder_L', [cx - hw * 0.72, y(0.82), cz]], ['elbow_L', [cx - hw, y(0.66), cz]], ['wrist_L', [cx - hw * 1.08, y(0.52), cz]],
        ['shoulder_R', [cx + hw * 0.72, y(0.82), cz]], ['elbow_R', [cx + hw, y(0.66), cz]], ['wrist_R', [cx + hw * 1.08, y(0.52), cz]],
        ['knee_L', [cx - hw * 0.28, y(0.28), cz]], ['knee_R', [cx + hw * 0.28, y(0.28), cz]],
        ['foot_L', [cx - hw * 0.30, y(0.02), cz]], ['foot_R', [cx + hw * 0.30, y(0.02), cz]]
      ];
      const idx = {}; pts.forEach((p, i) => { idx[p[0]] = i; });
      this.rigPoints = pts.map((p) => ({ name: p[0], pos: p[1].map((v) => +v.toFixed(4)) }));
      this.rigConns = [
        [idx.pelvis, idx.head], [idx.pelvis, idx.shoulder_L], [idx.shoulder_L, idx.elbow_L], [idx.elbow_L, idx.wrist_L],
        [idx.pelvis, idx.shoulder_R], [idx.shoulder_R, idx.elbow_R], [idx.elbow_R, idx.wrist_R],
        [idx.pelvis, idx.knee_L], [idx.knee_L, idx.foot_L], [idx.pelvis, idx.knee_R], [idx.knee_R, idx.foot_R]
      ];
      this.buildRig(studio, true);
      if (global.toast) global.toast('已生成粗略骨架：' + pts.length + ' 个关节');
    },
    addRigPoint(studio, worldPt) {
      const host = this.host(studio); if (!host) return;
      const p = worldPt.clone(); host.worldToLocal(p);
      this.rigPointIdx = (this.rigPointIdx || 0) + 1;
      this.rigPoints.push({ name: 'P' + this.rigPointIdx, pos: [+p.x.toFixed(4), +p.y.toFixed(4), +p.z.toFixed(4)] });
      this.drawRig(studio); studio.render();
      if (global.toast) global.toast('已添加定点 P' + this.rigPointIdx + '，在工具箱里选择父/子点连接');
    },
    buildRig(studio, silent) {
      const host = this.host(studio); if (!host || !this.rigPoints.length) { if (global.toast) global.toast('还没有定点，先自动粗略定骨或点模型添加定点'); return; }
      Object.keys(this.rigBones).forEach((k) => { const b = this.rigBones[k]; if (b && b.parent) b.parent.remove(b); });
      this.rigBones = {};
      const n = this.rigPoints.length;
      const parentOf = new Array(n).fill(-1);
      this.rigConns.forEach((c) => { if (c[1] >= 0 && c[1] < n) parentOf[c[1]] = c[0]; });
      const bones = [];
      for (let i = 0; i < n; i++) {
        const b = new T.Bone(); b.name = 'tb_' + this.rigPoints[i].name;
        bones.push(b);
      }
      const inTree = new Set();
      for (let i = 0; i < n; i++) {
        const p = this.rigPoints[i].pos;
        const pi = parentOf[i];
        if (pi >= 0 && pi !== i) {
          bones[pi].add(bones[i]);
          const pp = this.rigPoints[pi].pos;
          bones[i].position.set(p[0] - pp[0], p[1] - pp[1], p[2] - pp[2]);
          inTree.add(i);
        } else {
          host.add(bones[i]);
          bones[i].position.set(p[0], p[1], p[2]);
        }
      }
      // 骨架根加到场景根方便变换
      const root = new T.Group(); root.name = 'tb_rig_root';
      host.add(root);
      host.updateMatrixWorld(true);
      for (let i = 0; i < n; i++) {
        if (parentOf[i] < 0) {
          host.updateMatrixWorld(true);
          const wp = new T.Vector3(); bones[i].getWorldPosition(wp);
          root.worldToLocal(wp);
          root.add(bones[i]); bones[i].position.copy(wp);
        }
        this.rigBones['tb_' + this.rigPoints[i].name] = bones[i];
      }
      this.rigRoot = root;
      // 简单蒙皮：非官方静态模型转换为 SkinnedMesh，按最近骨骼关节权重绑定
      this.skinStaticMeshes(studio, host, bones);
      this.drawRig(studio);
      if (!silent) studio.render();
      if (global.toast && !silent) global.toast('已按定点/连接生成骨架：' + n + ' 根骨骼，已接入骨骼页与关键帧');
    },
    skinStaticMeshes(studio, host, bones) {
      try {
        if (studio.av && !studio.av.customActive) return; // 官方角色已有官方骨骼，自建骨架作为附加骨架
        const meshes = this.meshes(studio).filter((m) => !m.isSkinnedMesh && m.geometry && m.geometry.attributes.position);
        if (!meshes.length) return;
        const skel = new T.Skeleton(bones);
        host.updateMatrixWorld(true);
        bones.forEach((b) => b.updateMatrixWorld(true));
        skel.calculateInverses();
        const inv = new T.Matrix4(); host.updateMatrixWorld(true);
        host.matrixWorld.clone();
        meshes.forEach((mesh) => {
          const g = mesh.geometry, pos = g.attributes.position, n = pos.count;
          const si = new Uint16Array(n * 4), sw = new Float32Array(n * 4);
          const v = new T.Vector3(), bp = new T.Vector3();
          const joints = bones.map((b) => { const p = new T.Vector3(); b.getWorldPosition(p); return p; });
          for (let i = 0; i < n; i++) {
            v.set(pos.getX(i), pos.getY(i), pos.getZ(i)).applyMatrix4(mesh.matrixWorld);
            let d1 = 1e9, d2 = 1e9, i1 = 0, i2 = 0;
            for (let j = 0; j < joints.length; j++) {
              const d = v.distanceTo(joints[j]);
              if (d < d1) { d2 = d1; i2 = i1; d1 = d; i1 = j; } else if (d < d2) { d2 = d; i2 = j; }
            }
            const w1 = 1 / Math.pow(Math.max(0.02, d1), 3), w2 = 1 / Math.pow(Math.max(0.02, d2), 3), ws = w1 + w2;
            si[i * 4] = i1; si[i * 4 + 1] = i2; sw[i * 4] = w1 / ws; sw[i * 4 + 1] = w2 / ws;
          }
          g.setAttribute('skinIndex', new T.BufferAttribute(si, 4));
          g.setAttribute('skinWeight', new T.BufferAttribute(sw, 4));
          const sm = new T.SkinnedMesh(g, mesh.material);
          sm.name = mesh.name; sm.position.copy(mesh.position); sm.quaternion.copy(mesh.quaternion); sm.scale.copy(mesh.scale);
          sm.frustumCulled = false;
          if (mesh.parent) { mesh.parent.add(sm); mesh.parent.remove(mesh); }
          sm.bind(skel, new T.Matrix4());
        });
        if (global.toast) global.toast('已把上传模型绑定到自建骨架');
      } catch (e) { console.warn('skinStaticMeshes', e); }
    },
    rigClear(studio) {
      Object.keys(this.rigBones).forEach((k) => { const b = this.rigBones[k]; if (b && b.parent) b.parent.remove(b); });
      if (this.rigRoot && this.rigRoot.parent) this.rigRoot.parent.remove(this.rigRoot);
      this.rigBones = {}; this.rigRoot = null; this.rigPoints = []; this.rigConns = []; this.rigPick = false; this.rigPointIdx = 0;
      this.clearMarkers();
      if (studio) studio.render();
      if (global.toast) global.toast('已清除自建骨架与定点');
    },
    onClick(e, studio) {
      const b = e.target && e.target.closest ? e.target.closest('[data-tb-tool],[data-tb-toggle],[data-tb-act]') : null;
      if (!b) return false;
      if (b.dataset.tbTool) {
        this.tool = b.dataset.tbTool;
        if (this.tool === 'paint') { this.active = true; this.paintMode = true; }
        else this.paintMode = false;
        studio.render(); return true;
      }
      if (b.dataset.tbToggle) {
        this.active = b.dataset.tbToggle === 'on';
        if (!this.active) this.stroke = null;
        studio.render();
        if (global.toast) global.toast(this.active ? '雕刻笔刷已开启：单指在模型上操作，双指缩放/旋转镜头' : '雕刻笔刷已关闭');
        return true;
      }
      const act = b.dataset.tbAct;
      if (act === 'tex-apply') { this.applyTexture(studio); return true; }
      if (act === 'tex-restore') { this.restoreTexture(studio); return true; }
      if (act === 'subdiv') { this.subdivide(studio); return true; }
      if (act === 'smoothmesh') { this.smoothMesh(studio); return true; }
      if (act === 'normals') { this.recomputeNormals(studio); return true; }
      if (act === 'undo') { this.doUndo(studio); return true; }
      if (act === 'resetmesh') { this.resetMesh(studio); return true; }
      if (act === 'rig-auto') { this.autoRig(studio); return true; }
      if (act === 'rig-pick') { this.rigPick = !this.rigPick; studio.render(); if (global.toast) global.toast(this.rigPick ? '定点模式：单指点击模型添加关节点' : '已退出定点模式'); return true; }
      if (act === 'rig-connect') {
        const p = studio.panel.querySelector('#tbRigP'), c = studio.panel.querySelector('#tbRigC');
        const a = p ? Number(p.value) : -1, d = c ? Number(c.value) : -1;
        if (a >= 0 && d >= 0 && a !== d && !this.rigConns.some((x) => x[0] === a && x[1] === d)) { this.rigConns.push([a, d]); studio.render(); }
        else if (global.toast) global.toast('请选择不同的父点和子点');
        return true;
      }
      if (act === 'rig-pt-del') {
        const i = Number(b.dataset.i);
        this.rigConns = this.rigConns.filter((c) => c[0] !== i && c[1] !== i).map((c) => [c[0] > i ? c[0] - 1 : c[0], c[1] > i ? c[1] - 1 : c[1]]);
        this.rigPoints.splice(i, 1); this.drawRig(studio); studio.render(); return true;
      }
      if (act === 'rig-build') { this.buildRig(studio, false); return true; }
      if (act === 'rig-clear') { this.rigClear(studio); return true; }
      return false;
    }
  };
  // 拦截 Studio 点击事件，把工具箱的 data-tb-* 按钮先交给 Toolbox
  const _wrapStudioClick = () => {
    const st = global.Studio;
    if (!st || st._tbWrapped) return;
    st._tbWrapped = true;
    const orig = st.onClick;
    st.onClick = function (e) {
      if (global.Toolbox && global.Toolbox.onClick(e, this)) return;
      return orig.apply(this, arguments);
    };
  };
  global.Toolbox = TB;
  _wrapStudioClick();
  setTimeout(_wrapStudioClick, 0);
})(window);
