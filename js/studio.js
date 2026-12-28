/* js/studio.js */
/*
 * 角色工作室：捏脸分区镜头、区域上色、骨骼摆姿与关键帧、
 * 妆容/美瞳、白膜饰品、灯光、角色上传与存档。
 */
(function (global) {
  'use strict';
  const T = global.THREE;
  const CAT = global.AVATAR_CATALOG || { MORPH_PAIRS: [] };

  const REGIONS = [
    { id: 'head', name: '头部 / 脸', y: 1.62, r: 0.55, phi: 1.45 },
    { id: 'chest', name: '上半身', y: 1.25, r: 1.15, phi: 1.4 },
    { id: 'waist', name: '腰腹', y: 1.02, r: 1.1, phi: 1.4 },
    { id: 'legs', name: '下半身 / 腿', y: 0.6, r: 1.3, phi: 1.35 }
  ];

  const Studio = {
    av: null,
    world: null,
    chars: [{ id: '757', name: '奈岐 · 官方模型' }],
    current: '757',
    models: {},
    brush: { on: false, color: '#e8807f', radius: 0.06 },
    poses: [],
    props: [],
    inited: false,
    panel: null,

    init(av, world) {
      if (this.inited) return;
      this.av = av;
      this.world = world;
      this.buildPanel();
      this.inited = true;
      const prev = av.onTick;
      av.onTick = (dt) => {
        if (prev) prev(dt);
        this.tick(dt);
      };
    },

    tick(dt) {
      // 自建模型的 AnimationMixer 由 Avatar.updateAnim 统一驱动（在 applyPose 之前），这里不再重复 update
      if (this.propSway) {
        const t = performance.now() * 0.001;
        this.props.forEach((p) => {
          if (p.mesh && p.dynamic) p.mesh.rotation.z = Math.sin(t * 1.4 + p.seed) * 0.06;
        });
      }
    },

    /* ---------------- 面板 ---------------- */
    buildPanel() {
      const wrap = document.createElement('div');
      wrap.className = 'studio';
      wrap.id = 'studio';
      wrap.innerHTML = [
        '<div class="studio-mask" data-s-close></div>',
        '<div class="studio-card">',
        '  <div class="studio-head"><b>角色工作室</b><button class="icon-btn" data-s-close>✕</button></div>',
        '  <div class="studio-tabs" id="studioTabs">',
        [['face', '捏脸'], ['fine', '五官'], ['bone', '骨骼'], ['makeup', '妆容'], ['prop', '饰品'], ['light', '灯光'], ['craft', '工坊'], ['toolbox', '工具箱'], ['save', '存档']]
          .map((x) => '<button data-st="' + x[0] + '">' + x[1] + '</button>').join(''),
        '  </div>',
        '  <div class="studio-body" id="studioBody"></div>',
        '</div>'
      ].join('');
      document.body.appendChild(wrap);
      this.panel = wrap;
      wrap.addEventListener('click', (e) => {
        if (e.target.closest('[data-s-close]')) { this.closePanel(); return; }
        const t = e.target.closest('[data-st]');
        if (t) { this.openPanel(t.dataset.st); }
      });
      wrap.querySelector('#studioBody').addEventListener('input', (e) => this.onInput(e));
      wrap.querySelector('#studioBody').addEventListener('click', (e) => this.onClick(e));
    },

    openPanel(tab) {
      const p = this.panel;
      if (!p) return;
      p.classList.add('open');
      document.body.classList.add('editing');
      const d = document.querySelector('.dock'); if (d) d.classList.remove('open');
      document.body.classList.remove('chat-open');
      this.tab = tab || 'face';
      p.querySelectorAll('[data-st]').forEach((b) => b.classList.toggle('on', b.dataset.st === this.tab));
      this.render();
    },

    closePanel() {
      if (this.panel) this.panel.classList.remove('open');
      document.body.classList.remove('editing');
      this.brush.on = false;
    },

    slider(label, key, min, max, step, value, unit) {
      return '<div class="srow sl-row"><label>' + label + '</label>' +
        '<input type="range" data-sk="' + key + '" data-skdef="' + value + '" min="' + min + '" max="' + max + '" step="' + step + '" value="' + value + '">' +
        '<em>' + (unit == null ? Number(value).toFixed(2) : value + unit) + '</em>' +
        '<button class="sl-rst" type="button" title="重置此参数">↺</button></div>';
    },

    render() {
      const body = this.panel.querySelector('#studioBody');
      if (!body) return;
      const av = this.av;
      let h = '';
      if (this.tab === 'face') {
        h += '<div class="sec-title">镜头分区 <span>点哪个部位，镜头自动对准</span></div><div class="chips">';
        REGIONS.forEach((r) => { h += '<button class="chip" data-sr="' + r.id + '">' + r.name + '</button>'; });
        h += '</div>';
        h += '<div class="sec-title">体型与脸型 <span>官方 morph</span></div>';
        (CAT.MORPH_PAIRS || []).forEach((m) => {
          h += this.slider(m.label, 'm:' + m.key, -1, 1, 0.02, (av.morphValues[m.key] || 0));
        });
        h += '<div class="sec-title">区域上色 <span>选中颜色后在模型上涂</span></div>';
        h += '<div class="chips"><input type="color" id="brushColor" value="' + this.brush.color + '">' +
          '<button class="chip ' + (this.brush.on ? 'on' : '') + '" data-sb="toggle">' + (this.brush.on ? '画笔已开' : '开启画笔') + '</button>' +
          '<button class="chip" data-sb="clear">清除上色</button></div>';
        h += this.slider('笔刷半径', 'brush:radius', 0.01, 0.25, 0.005, this.brush.radius);
      } else if (this.tab === 'fine') {
        h += (global.__fineHtml ? global.__fineHtml() : '');
      } else if (this.tab === 'bone') {
        const bones = this.boneList();
        h += '<div class="sec-title">骨骼摆姿 <span>直接改当前骨骼旋转</span></div>';
        h += '<div class="srow"><label>骨骼</label><select id="boneSel">' +
          bones.map((b) => '<option>' + b + '</option>').join('') + '</select></div>';
        h += this.slider('X 旋转', 'bone:x', -1.6, 1.6, 0.01, 0);
        h += this.slider('Y 旋转', 'bone:y', -1.6, 1.6, 0.01, 0);
        h += this.slider('Z 旋转', 'bone:z', -1.6, 1.6, 0.01, 0);
        h += '<div class="chips"><button class="chip" data-sb="key">记录关键帧</button>' +
          '<button class="chip" data-sb="play">播放</button><button class="chip" data-sb="clearKeys">清空</button></div>';
        h += '<div class="kf">关键帧：' + (this.poses.length ? this.poses.length + ' 帧' : '还没有') + '</div>';
      } else if (this.tab === 'makeup') {
        h += '<div class="sec-title">美瞳 <span>只染虹膜，眼白保持白色</span></div>';
        h += '<div class="chips"><input type="color" id="eyeColor" value="' + (av.colors.eye || '#2b3f52') + '">' +
          '<button class="chip" data-sb="eye">应用</button><button class="chip" data-sb="eyeReset">还原原版瞳色</button></div>';
        h += this.slider('美瞳强度', 'eye:strength', 0, 1, 0.02, av.colors.eyeTint || 0);
        h += '<div class="sec-title">眉毛 / 睫毛 <span>独立染色，不跟发色</span></div>';
        h += '<div class="chips"><input type="color" id="browColor" value="' + (av.colors.brow || '#221a16') + '">' +
          '<button class="chip" data-sb="brow">染眉毛</button>' +
          '<input type="color" id="lashColor" value="' + (av.colors.lash || '#1a1412') + '">' +
          '<button class="chip" data-sb="lash">染睫毛</button></div>';
        h += '<div class="sec-title">指甲</div>';
        h += '<div class="chips"><input type="color" id="nailColor" value="#e9b8bf">' +
          '<button class="chip" data-sb="nail">生成指甲</button><button class="chip" data-sb="nailClear">去掉</button></div>';
      } else if (this.tab === 'prop') {
        h += '<div class="sec-title">白膜造物 / 饰品 <span>基础几何，绑到骨骼上</span></div>';
        h += '<div class="srow"><label>形状</label><select id="propShape"><option value="box">方块</option><option value="sphere">球</option><option value="cyl">柱</option><option value="cone">锥</option></select></div>';
        h += this.slider('长', 'prop:w', 0.02, 1.2, 0.01, 0.2);
        h += this.slider('高', 'prop:h', 0.02, 1.2, 0.01, 0.2);
        h += this.slider('厚', 'prop:d', 0.02, 1.2, 0.01, 0.06);
        h += '<div class="srow"><label>颜色</label><input type="color" id="propColor" value="#c9a06a"></div>';
        h += '<div class="srow"><label>绑到骨骼</label><select id="propBone">' +
          this.boneList().filter((b) => /hand|head|neck|spine|chest|pelvis|hip|thigh/i.test(b)).map((b) => '<option>' + b + '</option>').join('') +
          '</select></div>';
        h += '<div class="chips"><button class="chip" data-sb="addProp">添加</button><button class="chip" data-sb="clearProps">清空</button></div>';
        h += '<div class="kf">已添加 ' + this.props.length + ' 件</div>';
      } else if (this.tab === 'light') {
        const l = av.lights;
        h += this.slider('曝光', 'light:exposure', 0.5, 1.8, 0.01, av.renderer.toneMappingExposure);
        h += this.slider('环境光', 'light:hemi', 0, 2, 0.01, l.hemi.intensity);
        h += this.slider('主光', 'light:key', 0, 3, 0.01, l.key.intensity);
        h += this.slider('补光', 'light:fill', 0, 2, 0.01, l.fill.intensity);
        h += this.slider('轮廓光', 'light:rim', 0, 2, 0.01, l.rim.intensity);
        h += '<div class="chips"><button class="chip" data-sb="lightReset">恢复默认</button></div>';
      } else if (this.tab === 'craft') {
        h += this.renderCraft();
      } else if (this.tab === 'toolbox') {
        h += (global.Toolbox ? global.Toolbox.render(this) : '<div class="kf">工具箱未加载</div>');
      } else if (this.tab === 'save') {
        h += '<div class="sec-title">角色存档 <span>外观 / 体型 / 妆容 / 饰品坐标</span></div>';
        h += '<div class="chips"><button class="chip" data-sb="export">导出 JSON</button>' +
          '<button class="chip" data-sb="import">导入 JSON</button></div>';
        h += '<div class="sec-title">上传模型 <span>GLB/GLTF/VRM/FBX/OBJ/STL/PLY/DAE/3DS/3MF + ZIP</span></div>';
        h += '<div class="chips"><button class="chip" data-sb="upload">选择模型或压缩包</button>' +
          '<button class="chip" data-sb="animUpload">导入动作/表情文件</button></div>';
        h += '<div class="kf">支持单文件或一次多选；ZIP 会自动解包并按文件名匹配贴图/MTL/BIN 等依赖，自动选择主模型并收集压缩包里的动作、表情、骨骼动画。导入后绑骨模型可直接播放对应动画。</div>';
        h += '<div class="sec-title">模型列表 <span>点一下切换</span></div><div class="chips">';
        this.chars.forEach((c) => {
          const tag = c.id === '757' ? '' : (c.compat ? ' · 原版骨架✓' : ' · 自带' + (c.clips || 0) + '动作');
          h += '<button class="chip ' + (this.current === c.id ? 'on' : '') + '" data-schar="' + c.id + '">' + c.name + tag + '</button>';
        });
        this.chars.filter((c) => c.id !== '757').forEach((c) => {
          h += '<button class="chip danger" data-sdel="' + c.id + '">删除 ' + c.name + '</button>';
        });
        h += '</div>';
        h += '<div class="sec-title">系统提示</div>';
        h += '<div class="kf">官方人物、服装、发型与动画已内置；主界面场景使用官方场景原图（手机竖屏会按比例裁切放大），官方灯光与光影风格在左侧「画面」面板可调。</div>';
      }
      body.innerHTML = h;
      const sel = body.querySelector('#boneSel');
      if (sel) {
        sel.value = this.selBone || sel.options[0] && sel.options[0].value || '';
        sel.onchange = () => { this.selBone = sel.value; this._poseEuler = null; };
      }
      const wsMesh = body.querySelector('#wsMesh');
      if (wsMesh) {
        wsMesh.selectedIndex = Math.max(0, Math.min(wsMesh.options.length - 1, this.wsMeshIdx || 0));
        wsMesh.onchange = () => { this.wsMeshIdx = wsMesh.selectedIndex; this.uvView = { scale: 1, tx: 0, ty: 0 }; this._uvOff = null; this.render(); };
      }
      if (this.tab === 'craft' && this.ctab === 'uv') {
        const self = this;
        setTimeout(() => self.drawUV(), 0);
      }
      this.attachBrush();
      if (this.tab === 'toolbox' && global.Toolbox) global.Toolbox.afterRender(this);
    },

    activeBonesMap() {
      const _rigMerge = (base) => {
        const tb = global.Toolbox;
        if (tb && tb.rigBones && Object.keys(tb.rigBones).length) return Object.assign({}, base || {}, tb.rigBones);
        return base;
      };
      const av = this.av;
      if (av && av.customActive) {
        const m = this.model();
        if (m && m.bones && Object.keys(m.bones).length) return _rigMerge(m.bones);
      }
      return _rigMerge((av && av.body && av.body.bones) || {});
    },

    boneList() {
      const b = this.activeBonesMap();
      return Object.keys(b).sort();
    },

    onInput(e) {
      const el = e.target;
      if (el.id === 'brushColor') { this.brush.color = el.value; return; }
      const k = el.dataset.sk;
      if (!k) return;
      const v = Number(el.value);
      const av = this.av;
      if (k.indexOf('m:') === 0) {
        const key = k.slice(2);
        av.setMorph(key, v);
        if (this.current !== '757') this.applyMorphToModel(key, v);
      }
      else if (k === 'brush:radius') this.brush.radius = v;
      else if (k === 'eye:strength') { av.colors.eyeTint = v; av.applyEyeColor(); }
      else if (k === 'bone:x' || k === 'bone:y' || k === 'bone:z') this.poseBone(k.slice(5), v);
      else if (k === 'light:exposure') av.renderer.toneMappingExposure = v;
      else if (k === 'light:hemi') av.lights.hemi.intensity = v;
      else if (k === 'light:key') av.lights.key.intensity = v;
      else if (k === 'light:fill') av.lights.fill.intensity = v;
      else if (k === 'light:rim') av.lights.rim.intensity = v;
      else if (k === 'anim:ms') this.animFrameMs = v;
      else if (k === 'topo:grid') { if (!this.craftOpts) this.craftOpts = {}; this.craftOpts.grid = v; }
      else if (k === 'tex:scale') { if (!this.craftOpts) this.craftOpts = {}; this.craftOpts.texScale = v; }
      const em = el.parentElement && el.parentElement.querySelector('em');
      if (em) em.textContent = k.indexOf(':strength') >= 0 ? Math.round(v * 100) + '%' : v.toFixed(2);
    },

    onClick(e) {
      const chr = e.target.closest('[data-schar]');
      if (chr) { this.useChar(chr.dataset.schar); this.render(); if (global.refreshPanels) global.refreshPanels(); return; }
      const del = e.target.closest('[data-sdel]');
      if (del) { this.delModel(del.dataset.sdel); this.render(); if (global.refreshPanels) global.refreshPanels(); return; }
      const r = e.target.closest('[data-sr]');
      if (r) { this.focusRegion(r.dataset.sr); return; }
      const wc = e.target.closest('[data-wc]');
      if (wc) { this.ctab = wc.dataset.wc; this.render(); return; }
      const b = e.target.closest('[data-sb]');
      if (!b) return;
      const act = b.dataset.sb;
      if (act === 'toggle') { this.brush.on = !this.brush.on; this.render(); this.attachBrush(); }
      else if (act === 'clear') this.clearPaint();
      else if (act === 'eye') this.applyEye();
      else if (act === 'eyeReset') { this.av.colors.eyeTint = 0; this.av.applyEyeColor(); }
      else if (act === 'brow') this.applyBrow();
      else if (act === 'lash') this.applyLash();
      else if (act === 'nail') this.makeNails();
      else if (act === 'nailClear') this.clearNails();
      else if (act === 'addProp') this.addProp();
      else if (act === 'clearProps') this.clearProps();
      else if (act === 'lightReset') this.resetLight();
      else if (act === 'export') this.exportLook();
      else if (act === 'import') this.importLook();
      else if (act === 'upload') this.pickModel();
      else if (act === 'animUpload') this.pickAnim();
      else if (act === 'key') this.capturePose();
      else if (act === 'play') this.playPoses();
      else if (act === 'clearKeys') { this.poses = []; this.render(); }
      else if (act === 'ws-uv') this.applyUVProjection();
      else if (act === 'ws-uvall') { if (!this.craftOpts) this.craftOpts = {}; this.craftOpts.uvAll = !(this.craftOpts.uvAll !== false); this.uvView = { scale: 1, tx: 0, ty: 0 }; this._uvOff = null; this.render(); }
      else if (act === 'ws-uv-fit') { this.uvView = { scale: 1, tx: 0, ty: 0 }; this.blitUV(); }
      else if (act === 'ws-uv-restore') this.restoreUV();
      else if (act === 'ws-topo') this.applyTopology();
      else if (act === 'ws-topo-restore') this.restoreTopology();
      else if (act === 'ws-split') this.splitMesh();
      else if (act === 'ws-split-merge') this.mergeSplit();
      else if (act === 'ws-rig') this.autoRig();
      else if (act === 'ws-rig-clear') this.clearRig();
      else if (act === 'ws-rig-helper') this.toggleRigHelper();
      else if (act === 'ws-tex') this.applyTexture();
      else if (act === 'ws-tex-clear') this.clearTexture();
      else if (act === 'ws-anim-key') this.recordAnimFrame();
      else if (act === 'ws-anim-play') this.playAnimFrames();
      else if (act === 'ws-anim-clear') { this.animKeys = []; if (this._animTimer) { clearInterval(this._animTimer); this._animTimer = null; } this.render(); }
      else if (act === 'ws-anim-export') this.exportAnimFrames();
    },

    /* ---------------- 上传模型：动作 / 表情 / 衣装 / 捏脸 ---------------- */
    model() {
      return this.models[this.current] || null;
    },

    // 官方核心人形骨骼（识别到这些骨骼才释放原版动作）
    CORE_BONES: ['pelvis', 'spine_01', 'spine_02', 'spine_03', 'neck_01', 'head',
      'clavicle_l', 'upperarm_l', 'lowerarm_l', 'hand_l', 'clavicle_r', 'upperarm_r', 'lowerarm_r', 'hand_r',
      'thigh_l', 'calf_l', 'foot_l', 'thigh_r', 'calf_r', 'foot_r'],

    // 当前是否处于“自建模型”状态；返回 null 表示官方 757
    customInfo() {
      const av = this.av;
      if (!av || !av.customActive || !this.model()) return null;
      const m = this.model();
      return { m, compat: !!av.customCompat, face: !!m.faceCompat };
    },

    // 把自建模型自带的 clip 按名字分类：表情 / 动作
    classifyClip(c) {
      const n = String(c.name || '').toLowerCase();
      if (/expr|face|表情|smile|笑|angry|ang|怒|sad|sor|悲|surprise|sur|惊|blush|羞|shy|wink|眨眼|cry|哭|frown|皱眉|嘴|mouth|eyebrow|brow|眉/.test(n)) return 'expr';
      if (/outfit|cloth|衣|dress|shirt|coat|jacket|hat|shoe|shoe|裙|装/.test(n)) return 'outfit';
      return 'action';
    },

    // 自带 clip 按板块取列表：[{name, raw}]；没有就返回空数组（界面据此决定显示/隐藏）
    clipsByKind(kind) {
      const m = this.model();
      if (!m || !m.clips || !m.clips.length) return [];
      return m.clips.filter((c) => this.classifyClip(c) === kind).map((c) => ({ name: c.name, raw: c }));
    },

    hasOwnClips() {
      const m = this.model();
      return !!(m && m.clips && m.clips.length);
    },

    playClip(name) {
      const m = this.model();
      if (!m || !m.clips || !m.clips.length) {
        if (global.toast) global.toast('这个模型没有自带动作');
        return false;
      }
      const clip = m.clips.find((c) => c.name === name) || m.clips[0];
      if (!clip) return false;
      const av = this.av;
      // 交棒给 AnimationMixer：清掉原版姿态叠层，让 updateAnim 只 update 这个 mixer
      av.overlay = null; av.overlayHold = 0; av.overlayTime = 0; av.overlaySeat = false;
      if (!m.mixer) m.mixer = new T.AnimationMixer(m.root);
      m.mixer.stopAllAction();
      const act = m.mixer.clipAction(clip);
      const mode = av && av.playMode;
      act.reset();
      act.setLoop(mode === 'loop' ? T.LoopRepeat : T.LoopOnce, mode === 'loop' ? Infinity : 1);
      act.clampWhenFinished = mode !== 'once';
      act.play();
      if (av.custom && av.custom.id === m.id) {
        av.custom.mixer = m.mixer;
        av.customOwnPlay = true;
      }
      if (global.toast) global.toast('播放 · ' + clip.name);
      return true;
    },

    // 强行捏脸：把内置参数按名字模糊映射到上传模型的 morph target
    applyMorphToModel(key, value) {
      const m = this.model();
      if (!m || !m.root) return;
      let meshes = [];
      m.root.traverse((o) => { if (o.isMesh && o.morphTargetDictionary) meshes.push(o); });
      if (!meshes.length) {
        if (!this._warnedMorph) {
          this._warnedMorph = true;
          if (global.toast) global.toast('这个模型没有捏脸形变，强行捏脸失败');
        }
        return;
      }
      const ALIAS = {
        faceW: ['脸宽', '脸窄', 'face', 'width'],
        jaw: ['下颌', 'jaw'],
        chin: ['下巴', 'chin'],
        cheek: ['脸颊', 'cheek'],
        forehead: ['额头', 'forehead'],
        bridge: ['鼻梁', 'nose', 'bridge'],
        noseWing: ['鼻翼', 'nostril'],
        nosePos: ['鼻子', 'nose'],
        lipUp: ['上唇', 'lip', 'mouth'],
        lipLow: ['下唇', 'lip', 'mouth'],
        pupil: ['瞳孔', 'pupil', 'eye'],
        chest: ['胸', 'chest', 'bust'],
        waist: ['腰', 'waist'],
        back: ['背', 'back'],
        hip: ['胯', 'hip'],
        arm: ['手臂', 'arm'],
        thigh: ['大腿', 'thigh'],
        chestW: ['胸宽', 'chest']
      };
      const keys = ALIAS[key] || [key];
      let hit = 0;
      meshes.forEach((mesh) => {
        const dict = mesh.morphTargetDictionary;
        Object.keys(dict).forEach((n) => {
          const ln = n.toLowerCase();
          if (keys.some((k) => ln.indexOf(String(k).toLowerCase()) >= 0)) {
            const idx = dict[n];
            mesh.morphTargetInfluences[idx] = Math.abs(value);
            hit++;
          }
        });
      });
      if (!hit && !this._warnedMorph) {
        this._warnedMorph = true;
        if (global.toast) global.toast('这个模型的形变名对不上，强行捏脸可能无效');
      }
    },

    // 强行穿衣：把官方衣装的骨骼挂到上传模型同名骨骼上
    tryOutfit(id) {
      const av = this.av;
      if (!av) return false;
      if (this.current === '757') {
        const cur = av.currentOutfit.slice();
        const i = cur.indexOf(id);
        if (i >= 0) cur.splice(i, 1); else cur.push(id);
        av.setOutfit(cur);
        return true;
      }
      const m = this.model();
      if (!m || !m.bones || !Object.keys(m.bones).length) {
        if (global.toast) global.toast('这个模型没有骨骼，强行穿衣失败');
        return false;
      }
      const item = (global.AVATAR_CATALOG.CLOTHES || {})[id];
      if (!item) return false;
      av.ensurePart('cloth_' + id, 'models/orig/clothes/' + item.file, 'cloth', true).then((part) => {
        if (!part) { if (global.toast) global.toast('衣装文件缺失'); return; }
        // 原件只当“骨骼模具”用：不能让它以官方姿态显示在场景里（否则自建模型旁会飘一套衣服）
        if (part.scene) part.scene.visible = false;
        const prevClone = m.outfitClone;
        if (prevClone && prevClone.parent) prevClone.parent.remove(prevClone);
        m.outfitClone = null;
        try {
          const names = Object.keys(part.bones || {});
          const matched = names.filter((n) => m.bones[n]);
          if (matched.length < names.length * 0.5) {
            if (global.toast) global.toast('骨骼对不上，强行穿衣失败（' + matched.length + '/' + names.length + '）');
            return;
          }
          const clone = part.scene.clone(true);
          clone.visible = true;
          const boneMap = {};
          clone.traverse((o) => { if (o.isBone) boneMap[o.name] = o; });
          Object.keys(boneMap).forEach((n) => {
            const mb = m.bones[n];
            if (!mb) return;
            const b = boneMap[n];
            mb.add(b);
            b.position.set(0, 0, 0);
            b.quaternion.identity();
            b.scale.set(1, 1, 1);
          });
          m.root.add(clone);
          m.outfitClone = clone;
          if (global.toast) global.toast('已穿上 ' + item.name + '（借用相同骨骼名，可能轻微错位）');
        } catch (e) {
          if (global.toast) global.toast('强行穿衣失败：' + e.message);
        }
      });
      return true;
    },

    /* ---------------- 捏脸分区 ---------------- */
    focusRegion(id) {
      const r = REGIONS.find((x) => x.id === id);
      if (!r || !this.av) return;
      this.av.mode = 'orbit';
      // 先把角色回正、正面朝屏幕，再平滑推到分区，不会歪着怼到脸上。
      this.av.groupYaw = 0;
      this.av.groupOffset.set(0, 0, 0);
      this.av.theta = 0;
      this.av.phi = Math.max(1.05, Math.min(1.55, r.phi));
      this.av.glideTo(new T.Vector3(0, r.y, 0), r.r, r.phi);
    },

    /* ---------------- 区域上色 ---------------- */
    attachBrush() {
      const canvas = this.av && this.av.canvas;
      if (!canvas || this._brushBound) return;
      this._brushBound = true;
      let paintId = null;
      canvas.addEventListener('pointerdown', (e) => {
        if (!this.brush.on) return;
        if (paintId !== null) return; // 双指缩放时不误涂
        paintId = e.pointerId;
        try { canvas.setPointerCapture(paintId); } catch (err) { /* keep */ }
        e.preventDefault();
        this.paintAt(e.clientX, e.clientY);
      });
      canvas.addEventListener('pointermove', (e) => {
        if (paintId !== null && e.pointerId === paintId && this.brush.on) {
          e.preventDefault();
          this.paintAt(e.clientX, e.clientY);
        }
      });
      const stop = (e) => {
        if (paintId !== null && (!e || e.pointerId === paintId)) paintId = null;
      };
      canvas.addEventListener('pointerup', stop);
      canvas.addEventListener('pointercancel', stop);
      canvas.addEventListener('pointerleave', stop);
    },

    paintAt(cx, cy) {
      const av = this.av;
      if (!av || !av.body) return;
      const rect = av.canvas.getBoundingClientRect();
      const ndc = new T.Vector2(((cx - rect.left) / rect.width) * 2 - 1, -((cy - rect.top) / rect.height) * 2 + 1);
      const ray = new T.Raycaster();
      ray.setFromCamera(ndc, av.camera);
      const hits = ray.intersectObjects(av.body.meshes, false);
      if (!hits.length) return;
      const hit = hits[0];
      const mesh = hit.object;
      const g = mesh.geometry;
      if (!g || !g.attributes || !g.attributes.position) return;
      const pos = g.attributes.position;
      let col = g.attributes.color;
      if (!col) {
        const arr = new Float32Array(pos.count * 3).fill(1);
        g.setAttribute('color', new T.BufferAttribute(arr, 3));
        col = g.attributes.color;
        const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
        mats.forEach((m) => { if (m) { m.vertexColors = true; m.needsUpdate = true; } });
      }
      const c = new T.Color(this.brush.color);
      const local = mesh.worldToLocal(hit.point.clone());
      const r = this.brush.radius;
      const v = new T.Vector3();
      let n = 0;
      for (let i = 0; i < pos.count; i++) {
        v.fromBufferAttribute(pos, i);
        if (v.distanceTo(local) <= r) {
          col.setXYZ(i, c.r, c.g, c.b);
          n++;
        }
      }
      if (n) col.needsUpdate = true;
    },

    clearPaint() {
      const av = this.av;
      if (!av || !av.body) return;
      av.body.meshes.forEach((m) => {
        if (m.geometry && m.geometry.attributes.color) {
          m.geometry.deleteAttribute('color');
        }
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => { if (x) { x.vertexColors = false; x.needsUpdate = true; } });
      });
    },

    /* ---------------- 骨骼与关键帧 ---------------- */
    poseBone(axis, v) {
      const av = this.av;
      const sel = this.panel && this.panel.querySelector('#boneSel');
      const name = (sel && sel.value) || this.selBone;
      if (!av || !name) return;
      const bones = this.activeBonesMap();
      const bone = bones[name];
      if (!bone) return;
      this.selBone = name;
      let q0;
      if (av.customActive && this.model()) {
        const m = this.model();
        if (!m.baseQ) m.baseQ = {};
        if (!m.baseQ[name]) m.baseQ[name] = bone.quaternion.clone();
        q0 = m.baseQ[name].clone();
      } else {
        const base = av.body && av.body.base && av.body.base[name];
        q0 = base ? base.q.clone() : new T.Quaternion();
      }
      const e = new T.Euler(
        axis === 'x' ? v : this._poseEuler ? this._poseEuler.x : 0,
        axis === 'y' ? v : this._poseEuler ? this._poseEuler.y : 0,
        axis === 'z' ? v : this._poseEuler ? this._poseEuler.z : 0
      );
      this._poseEuler = e;
      bone.quaternion.copy(q0).multiply(new T.Quaternion().setFromEuler(e));
    },

    capturePose() {
      const av = this.av;
      const bones = this.activeBonesMap();
      if (!av || !Object.keys(bones).length) return;
      const snap = {};
      Object.keys(bones).forEach((n) => { snap[n] = bones[n].quaternion.toArray(); });
      this.poses.push(snap);
      this.render();
    },

    playPoses() {
      if (!this.poses.length) return;
      const av = this.av;
      const bones = this.activeBonesMap();
      let i = 0;
      if (this._poseTimer) clearInterval(this._poseTimer);
      const apply = (snap) => {
        Object.keys(snap).forEach((n) => {
          const b = bones[n];
          if (b) { b.quaternion.fromArray(snap[n]); b.updateMatrix(); }
        });
      };
      apply(this.poses[0]);
      this._poseTimer = setInterval(() => {
        i++;
        if (i >= this.poses.length) { clearInterval(this._poseTimer); this._poseTimer = null; return; }
        apply(this.poses[i]);
      }, 180);
    },

    /* ---------------- 妆容 ---------------- */
    applyEye() {
      const av = this.av;
      const el = this.panel.querySelector('#eyeColor');
      if (!av || !el) return;
      av.colors.eye = el.value;
      av.colors.eyeTint = Math.max(0.35, av.colors.eyeTint || 0);
      av.applyEyeColor();
    },

    applyBrow() {
      const av = this.av;
      const el = this.panel.querySelector('#browColor');
      if (!av || !el) return;
      av.colors.brow = el.value;
      av.applyHairColor();
    },

    applyLash() {
      const av = this.av;
      const el = this.panel.querySelector('#lashColor');
      if (!av || !el || !av.body) return;
      av.colors.lash = el.value;
      av.body.meshes.forEach((m) => {
        const mats = Array.isArray(m.material) ? m.material : [m.material];
        mats.forEach((x) => {
          if (x && /jiemao|lash/i.test(x.name || '')) { x.color.set(el.value); x.needsUpdate = true; }
        });
      });
    },

    makeNails() {
      const av = this.av;
      if (!av || !av.body || !av.body.bones) return;
      this.clearNails();
      const color = (this.panel.querySelector('#nailColor') || {}).value || '#e9b8bf';
      const names = Object.keys(av.body.bones).filter((n) => /finger.*(01|1)$|thumb.*01/i.test(n));
      this.nails = [];
      names.forEach((n) => {
        const bone = av.body.bones[n];
        const m = new T.Mesh(new T.BoxGeometry(0.014, 0.01, 0.022), new T.MeshLambertMaterial({ color: color }));
        m.position.set(0, 0, 0.03);
        bone.add(m);
        this.nails.push(m);
      });
    },

    clearNails() {
      (this.nails || []).forEach((m) => { if (m.parent) m.parent.remove(m); });
      this.nails = [];
    },

    /* ---------------- 白膜饰品 ---------------- */
    addProp() {
      const av = this.av;
      if (!av || !av.body) return;
      const p = this.panel;
      const shape = (p.querySelector('#propShape') || {}).value || 'box';
      const boneName = (p.querySelector('#propBone') || {}).value;
      const color = (p.querySelector('#propColor') || {}).value || '#c9a06a';
      const w = Number((p.querySelector('[data-sk="prop:w"]') || {}).value) || 0.2;
      const hh = Number((p.querySelector('[data-sk="prop:h"]') || {}).value) || 0.2;
      const d = Number((p.querySelector('[data-sk="prop:d"]') || {}).value) || 0.06;
      let geo;
      if (shape === 'sphere') geo = new T.SphereGeometry(w / 2, 14, 10);
      else if (shape === 'cyl') geo = new T.CylinderGeometry(w / 2, w / 2, hh, 12);
      else if (shape === 'cone') geo = new T.ConeGeometry(w / 2, hh, 12);
      else geo = new T.BoxGeometry(w, hh, d);
      const mesh = new T.Mesh(geo, new T.MeshLambertMaterial({ color: color }));
      const bone = av.body.bones[boneName] || av.body.bones.head || av.body.bones.spine_01;
      const entry = { shape, color, w, h: hh, d, bone: boneName, mesh, dynamic: false, seed: Math.random() * 6.28 };
      if (bone) {
        mesh.position.set(0, 0, 0.08);
        bone.add(mesh);
      }
      this.props.push(entry);
      this.render();
    },

    clearProps() {
      this.props.forEach((p) => { if (p.mesh && p.mesh.parent) p.mesh.parent.remove(p.mesh); });
      this.props = [];
      this.render();
    },

    resetLight() {
      const av = this.av;
      if (!av) return;
      av.renderer.toneMappingExposure = 0.95;
      av.lights.hemi.intensity = 0.72;
      av.lights.key.intensity = 1.45;
      av.lights.fill.intensity = 0.28;
      av.lights.rim.intensity = 0.42;
      this.render();
    },

    /* ---------------- 工坊：UV / 拓扑 / 拆分 / 绑骨 / 纹理 / 动画帧 ---------------- */
    craftMeshes() {
      const out = [];
      const m = this.model();
      if (this.av && this.av.customActive && m && m.root) {
        m.root.traverse((o) => {
          if (o.isMesh && o.geometry && o.geometry.attributes && o.geometry.attributes.position && !o.userData.wsChild) out.push(o);
        });
      } else if (this.av && this.av.body && this.av.body.meshes) {
        this.av.body.meshes.forEach((o) => {
          if (o && o.geometry && o.geometry.attributes && o.geometry.attributes.position) out.push(o);
        });
      }
      return out;
    },

    craftTarget() {
      const list = this.craftMeshes();
      if (!list.length) return null;
      const i = Math.max(0, Math.min(list.length - 1, this.wsMeshIdx || 0));
      return list[i];
    },

    renderCraft() {
      const ctab = this.ctab || 'uv';
      const tabs = [['uv', 'UV展开'], ['topo', '模型拓扑'], ['split', '组件拆分'], ['rig', '绑骨蒙皮'], ['tex', '纹理生成'], ['anim', '动画帧']];
      let h = '<div class="sec-title">工坊 <span>UV / 拓扑 / 拆分 / 绑骨 / 纹理 / 动画帧</span></div><div class="chips">';
      tabs.forEach((t) => { h += '<button class="chip ' + (ctab === t[0] ? 'on' : '') + '" data-wc="' + t[0] + '">' + t[1] + '</button>'; });
      h += '</div>';
      const meshes = this.craftMeshes();
      if (!meshes.length) return h + '<div class="kf">当前没有可编辑的网格。先在「存档」里导入模型，或切回官方奈岐。</div>';
      h += '<div class="srow"><label>目标网格</label><select id="wsMesh">' +
        meshes.map((m, i) => '<option value="' + i + '">' + ((m.name || ('网格' + i)) + ' · ' + m.geometry.attributes.position.count + '顶点') + '</option>').join('') + '</select></div>';
      const mesh = this.craftTarget();
      if (!mesh) return h;
      const g = mesh.geometry;
      const pos = g.attributes.position;
      const tris = Math.floor((g.index ? g.index.count : pos.count) / 3);
      h += '<div class="kf">' + (mesh.name || '网格') + ' · 顶点 ' + pos.count + ' · 三角面 ' + tris + ' · UV ' + (g.attributes.uv ? '有' : '无') + ' · ' + (mesh.isSkinnedMesh ? '蒙皮网格' : '静态网格') + '</div>';
      const o = this.craftOpts || (this.craftOpts = { uvProj: 'planar', grid: 0.005, texPat: 'noise', texScale: 4 });
      if (ctab === 'uv') {
        const allOn = o.uvAll !== false;
        h += '<div class="srow"><label>投影方式</label><select id="uvProj">' +
          [['planar', '平面投影 XY'], ['cylindrical', '柱面投影'], ['spherical', '球面投影'], ['cube', '立方体（按法线）']]
            .map((p) => '<option value="' + p[0] + '"' + (o.uvProj === p[0] ? ' selected' : '') + '>' + p[1] + '</option>').join('') + '</select></div>';
        h += '<div class="chips"><button class="chip ' + (allOn ? 'on' : '') + '" data-sb="ws-uvall">' + (allOn ? '全身UV叠加：开' : '全身UV叠加：关') + '</button>' +
          '<button class="chip" data-sb="ws-uv">应用 UV 展开</button>' +
          '<button class="chip" data-sb="ws-uv-restore">还原官方 UV</button>' +
          '<button class="chip" data-sb="ws-uv-fit">适应画面</button></div>';
        h += '<canvas id="wsUvCanvas" width="600" height="600" style="width:100%;max-width:320px;background:rgba(10,10,20,.75);border-radius:10px;touch-action:none;display:block;margin:4px auto"></canvas>';
        h += '<div class="kf">这是二维 UV 展开图（不是 3D 模型）。官方身体由 15 块皮肤网格拼成：头、躯干、双臂、双手、双腿、双脚各自是独立网格，所以只选一块时只会看到那一段（例如头部只含头颈肩）。' + (allOn ? '当前已叠加全部皮肤分件，可看到头、躯干、四肢、手脚；' : '') + '双指捏合缩放、单指拖动，滚轮也可缩放。</div>';
      } else if (ctab === 'topo') {
        h += '<div class="srow"><label>合并精度（m）</label><input type="range" data-sk="topo:grid" min="0.0005" max="0.03" step="0.0005" value="' + o.grid + '"><em>' + Number(o.grid).toFixed(4) + '</em></div>';
        h += '<div class="chips"><button class="chip" data-sb="ws-topo">体素合并重建拓扑</button>' +
          '<button class="chip" data-sb="ws-topo-restore">还原原始拓扑</button></div>';
        h += '<div class="kf">体素吸附：把距离小于精度的顶点合并、去掉退化三角、重建三角面与法线。' + (mesh.userData.topoBackup ? '（当前网格已备份原始拓扑）' : '') + '</div>';
      } else if (ctab === 'split') {
        h += '<div class="chips"><button class="chip" data-sb="ws-split">按连通分量拆分组件</button>' +
          '<button class="chip" data-sb="ws-split-merge">还原合并</button></div>';
        h += '<div class="kf">' + (mesh.userData.split ? '已拆分为 ' + mesh.userData.split.parts.length + ' 个组件' : '把网格按互相连接的顶点拆成多个独立组件（上限 96 块）。') + '</div>';
      } else if (ctab === 'rig') {
        const rig = mesh.userData.rig;
        h += '<div class="chips"><button class="chip" data-sb="ws-rig">自动绑骨蒙皮</button>' +
          '<button class="chip" data-sb="ws-rig-helper">显示/隐藏骨架</button>' +
          '<button class="chip danger" data-sb="ws-rig-clear">清除绑定</button></div>';
        h += '<div class="kf">' + (rig ? '已绑定 ' + rig.bones.length + ' 根骨骼（骨盆/脊柱/胸/颈/头/双臂/双腿），按距离自动刷权重。' : '为选中网格生成简化人形骨架并按顶点距离自动蒙皮，之后可在「骨骼」页摆姿、在「动画帧」里制作动画。') + '</div>';
        const bl = rig ? rig.bones.map((b) => b.name) : this.boneList();
        if (bl.length) h += '<div class="kf">' + bl.slice(0, 24).join(' · ') + (bl.length > 24 ? ' …共' + bl.length + '根' : '') + '</div>';
      } else if (ctab === 'tex') {
        h += '<div class="srow"><label>纹理类型</label><select id="texPat">' +
          [['solid', '纯色'], ['gradient', '渐变'], ['noise', '噪点'], ['wood', '木纹'], ['stripes', '条纹'], ['checker', '格子'], ['camo', '迷彩'], ['washi', '和纸纤维']]
            .map((p) => '<option value="' + p[0] + '"' + (o.texPat === p[0] ? ' selected' : '') + '>' + p[1] + '</option>').join('') + '</select></div>';
        h += '<div class="srow"><label>主色</label><input type="color" id="texC1" value="#7a5cff"></div>';
        h += '<div class="srow"><label>副色</label><input type="color" id="texC2" value="#f0e6ff"></div>';
        h += this.slider('纹理密度', 'tex:scale', 1, 12, 1, o.texScale || 4);
        h += '<div class="chips"><button class="chip" data-sb="ws-tex">生成并应用纹理</button>' +
          '<button class="chip" data-sb="ws-tex-clear">还原原贴图</button></div>';
        h += '<div class="kf">程序生成 512×512 纹理并写入当前网格材质 map；需要网格有 UV（没有先在 UV 页展开）。</div>';
      } else if (ctab === 'anim') {
        const bones = this.boneList();
        const keys = (this.animKeys || []).slice().sort((a, b) => a.frame - b.frame);
        h += '<div class="srow"><label>名称</label><input id="animName" type="text" value="' + ((this.animName || '自制动动作').replace(/"/g, '')) + '"></div>';
        h += '<div class="srow"><label>类型</label><select id="animKind"><option value="action">动作 / 姿势</option><option value="expression">面部表情</option></select></div>';
        h += '<div class="srow"><label>帧号</label><input id="animFrameNo" type="number" min="0" step="1" value="' + (this.animFrameNo == null ? 0 : this.animFrameNo) + '"></div>';
        h += this.slider('每帧时长（ms）', 'anim:ms', 40, 800, 10, this.animFrameMs || 180);
        h += '<div class="kf">先在「骨骼」页摆骨骼姿势、在「捏脸/自定义选区」调表情与局部形变，再回到这里点「记录当前姿态为关键帧」。每帧会同时记录骨骼旋转、表情和选区局部变形，播放时自动插值。</div>';
        h += '<div class="chips"><button class="chip" data-sb="ws-anim-key">记录当前姿态为关键帧</button>' +
          '<button class="chip" data-sb="ws-anim-play">播放帧动画</button>' +
          '<button class="chip" data-sb="ws-anim-save">保存为自建动作/表情</button>' +
          '<button class="chip" data-sb="ws-anim-export">导出动画 JSON</button>' +
          '<button class="chip" data-sb="ws-anim-clear">清空帧</button></div>';
        h += '<div class="sec-title" style="margin:10px 0 4px">我的自建动作 / 表情</div><div class="tb-rig-list" id="clipList">' +
          (this.clipListHtml ? this.clipListHtml() : '') + '</div>';
        h += '<div class="kf">' + (keys.length ? '已记录 ' + keys.length + ' 帧：' + keys.map((k) => '#' + k.frame).join(' ') : '还没有关键帧') + '</div>';
        if (bones.length) h += '<div class="kf">当前可动骨骼 ' + bones.length + ' 根（含自建绑骨）。</div>';
      }
      return h;
    },

    uvSourceMeshes() {
      const list = this.craftMeshes().filter((m) => m && m.geometry && m.geometry.attributes && m.geometry.attributes.uv);
      const allOn = !this.craftOpts || this.craftOpts.uvAll !== false;
      if (!allOn) {
        const t = this.craftTarget();
        return t && t.geometry && t.geometry.attributes.uv ? [t] : [];
      }
      const official = !!(this.av && this.av.body && !(this.av.customActive && this.model()));
      if (official) {
        // 官方身体拆成 15 块「皮肤」primitive（头/躯干/双臂/双手/双腿/双脚）+ 眼齿舌等；
        // 全身 UV 只叠加皮肤分件，避免眼睛/牙齿/重建眉睫把画布挤满。
        return list.filter((m) => {
          const mats = Array.isArray(m.material) ? m.material : [m.material];
          if (!mats.some((mm) => mm && mm.name === '皮肤')) return false;
          const uv = m.geometry.attributes.uv;
          let minU = 1e9, maxU = -1e9, minV = 1e9, maxV = -1e9;
          for (let i = 0; i < uv.count; i++) {
            const u = uv.getX(i), v = uv.getY(i);
            if (u < minU) minU = u; if (u > maxU) maxU = u;
            if (v < minV) minV = v; if (v > maxV) maxV = v;
          }
          return (maxU - minU > 1e-5) || (maxV - minV > 1e-5);
        });
      }
      return list.filter((m) => {
        const uv = m.geometry.attributes.uv;
        let minU = 1e9, maxU = -1e9;
        for (let i = 0; i < uv.count; i++) { const u = uv.getX(i); if (u < minU) minU = u; if (u > maxU) maxU = u; }
        return maxU - minU > 1e-5;
      });
    },

    drawUV() {
      const cv = this.panel && this.panel.querySelector('#wsUvCanvas');
      if (!cv) return;
      const W = cv.width, H = cv.height;
      const off = document.createElement('canvas');
      off.width = W; off.height = H;
      const ctx = off.getContext('2d');
      ctx.fillStyle = '#0b0b18'; ctx.fillRect(0, 0, W, H);
      ctx.strokeStyle = 'rgba(255,255,255,.07)';
      for (let i = 1; i < 8; i++) {
        ctx.beginPath(); ctx.moveTo(W * i / 8, 0); ctx.lineTo(W * i / 8, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(0, H * i / 8); ctx.lineTo(W, H * i / 8); ctx.stroke();
      }
      const meshes = this.uvSourceMeshes();
      if (!meshes.length) {
        ctx.fillStyle = '#f5c76b'; ctx.font = '24px sans-serif'; ctx.textAlign = 'center';
        ctx.fillText('当前网格没有 UV，先点「应用 UV 展开」', W / 2, H / 2);
        this._uvOff = off; this.uvParts = [];
        this.uvView = this.uvView || { scale: 1, tx: 0, ty: 0 };
        this.blitUV(); this.bindUv(cv);
        return;
      }
      // 先求所有分件 UV 的联合包围盒（官方皮肤是 UDIM 0~3 图集，各块落在不同格）
      let minU = Infinity, maxU = -Infinity, minV = Infinity, maxV = -Infinity;
      meshes.forEach((m) => {
        const uv = m.geometry.attributes.uv;
        for (let i = 0; i < uv.count; i++) {
          const u = uv.getX(i), v = uv.getY(i);
          if (u < minU) minU = u; if (u > maxU) maxU = u;
          if (v < minV) minV = v; if (v > maxV) maxV = v;
        }
      });
      const du = Math.max(1e-5, maxU - minU), dv = Math.max(1e-5, maxV - minV);
      const pad = 22;
      const sc = Math.min((W - pad * 2) / du, (H - pad * 2) / dv);
      const ox = (W - du * sc) / 2, oy = (H - dv * sc) / 2;
      const X = (u) => ox + (u - minU) * sc;
      const Y = (v) => H - oy - (v - minV) * sc;
      const palette = [270, 292, 318, 244, 210, 330, 36, 190, 52, 225, 300, 260, 170, 342, 282];
      meshes.forEach((mesh, mi) => {
        const g = mesh.geometry;
        const uv = g.attributes.uv;
        const idx = g.index;
        const count = idx ? idx.count : g.attributes.position.count;
        const triCount = Math.floor(count / 3);
        const hue = palette[mi % palette.length];
        ctx.fillStyle = 'hsla(' + hue + ',85%,72%,.16)';
        ctx.strokeStyle = 'hsla(' + hue + ',90%,78%,.66)';
        ctx.lineWidth = meshes.length > 1 ? 0.7 : 1;
        // 抽稀：每个分件最多绘 18000 个三角，保证 15 块叠加也不卡手机
        const step = Math.max(1, Math.ceil(triCount / 18000));
        for (let t = 0; t < triCount; t += step) {
          const a = idx ? idx.getX(t * 3) : t * 3;
          const b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1;
          const c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
          ctx.beginPath();
          ctx.moveTo(X(uv.getX(a)), Y(uv.getY(a)));
          ctx.lineTo(X(uv.getX(b)), Y(uv.getY(b)));
          ctx.lineTo(X(uv.getX(c)), Y(uv.getY(c)));
          ctx.closePath();
          ctx.fill(); ctx.stroke();
        }
      });
      ctx.fillStyle = 'rgba(240,232,255,.82)';
      ctx.font = '18px sans-serif'; ctx.textAlign = 'left';
      const allOn = !this.craftOpts || this.craftOpts.uvAll !== false;
      ctx.fillText(allOn ? ('全身 UV 分件 × ' + meshes.length + '（二维展开，非3D模型）') : ('当前网格 UV：' + ((this.craftTarget() && this.craftTarget().name) || '网格')), 12, 24);
      this._uvOff = off;
      this.uvParts = meshes;
      this.uvView = this.uvView || { scale: 1, tx: 0, ty: 0 };
      this.blitUV();
      this.bindUv(cv);
    },

    blitUV() {
      const cv = this.panel && this.panel.querySelector('#wsUvCanvas');
      if (!cv || !this._uvOff) return;
      const ctx = cv.getContext('2d');
      const v = this.uvView || { scale: 1, tx: 0, ty: 0 };
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.fillStyle = '#0b0b18'; ctx.fillRect(0, 0, cv.width, cv.height);
      ctx.save();
      ctx.translate(v.tx, v.ty);
      ctx.scale(v.scale, v.scale);
      ctx.drawImage(this._uvOff, 0, 0);
      ctx.restore();
      ctx.fillStyle = 'rgba(210,190,255,.55)';
      ctx.font = '15px sans-serif'; ctx.textAlign = 'right';
      ctx.fillText(Math.round((v.scale || 1) * 100) + '% · 双指缩放/单指拖动', cv.width - 10, cv.height - 10);
    },

    uvZoomAt(px, py, k) {
      const v = this.uvView || (this.uvView = { scale: 1, tx: 0, ty: 0 });
      const ns = Math.max(0.35, Math.min(12, v.scale * k));
      const kk = ns / v.scale;
      v.tx = px - (px - v.tx) * kk;
      v.ty = py - (py - v.ty) * kk;
      v.scale = ns;
      this.blitUV();
    },

    bindUv(cv) {
      if (!cv || cv.dataset.uvBound) return;
      cv.dataset.uvBound = '1';
      const self = this;
      const pts = new Map();
      let pinch = 0, mid = null, last = null;
      const cvPos = (clientX, clientY) => {
        const r = cv.getBoundingClientRect();
        return {
          x: (clientX - r.left) * (cv.width / Math.max(1, r.width)),
          y: (clientY - r.top) * (cv.height / Math.max(1, r.height))
        };
      };
      cv.addEventListener('pointerdown', (e) => {
        const p = cvPos(e.clientX, e.clientY);
        pts.set(e.pointerId, p);
        if (pts.size === 1) { last = p; } else { last = null; pinch = 0; }
        try { cv.setPointerCapture(e.pointerId); } catch (err) {}
        e.preventDefault();
      });
      cv.addEventListener('pointermove', (e) => {
        if (!pts.has(e.pointerId)) return;
        const p = cvPos(e.clientX, e.clientY);
        pts.set(e.pointerId, p);
        const v = self.uvView || (self.uvView = { scale: 1, tx: 0, ty: 0 });
        if (pts.size >= 2) {
          const arr = Array.from(pts.values());
          const a = arr[0], b = arr[1];
          const d = Math.hypot(a.x - b.x, a.y - b.y);
          const cx = (a.x + b.x) / 2, cy = (a.y + b.y) / 2;
          if (pinch && d > 1) {
            const k = Math.max(0.2, Math.min(5, d / pinch));
            const ns = Math.max(0.35, Math.min(12, v.scale * k));
            const kk = ns / v.scale;
            v.tx = cx - (cx - v.tx) * kk;
            v.ty = cy - (cy - v.ty) * kk;
            if (mid) { v.tx += cx - mid.x; v.ty += cy - mid.y; }
            v.scale = ns;
            self.blitUV();
          }
          pinch = d; mid = { x: cx, y: cy };
          return;
        }
        if (last) {
          v.tx += p.x - last.x;
          v.ty += p.y - last.y;
          last = p;
          self.blitUV();
        }
      });
      const end = (e) => {
        pts.delete(e.pointerId);
        if (pts.size < 2) { pinch = 0; mid = null; }
        if (pts.size === 1) last = Array.from(pts.values())[0]; else if (!pts.size) last = null;
      };
      cv.addEventListener('pointerup', end);
      cv.addEventListener('pointercancel', end);
      cv.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') end(e); });
      cv.addEventListener('wheel', (e) => {
        e.preventDefault();
        const p = cvPos(e.clientX, e.clientY);
        self.uvZoomAt(p.x, p.y, e.deltaY < 0 ? 1.14 : 1 / 1.14);
      }, { passive: false });
      cv.addEventListener('touchmove', (e) => { if (e.touches.length > 1) e.preventDefault(); }, { passive: false });
      cv.addEventListener('dblclick', () => { self.uvView = { scale: 1, tx: 0, ty: 0 }; self.blitUV(); });
    },

    restoreUV() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      const b = mesh.userData && mesh.userData.uvBackup;
      if (!b) { if (global.toast) global.toast('当前网格没有改过 UV，无需还原'); return; }
      const g = mesh.geometry;
      if (b.uv) {
        if (g.attributes.uv) g.setAttribute('uv', b.uv.clone());
        else g.setAttribute('uv', b.uv.clone());
      } else if (g.attributes.uv) {
        g.deleteAttribute('uv');
      }
      if (g.attributes.uv) g.attributes.uv.needsUpdate = true;
      (b.mats || []).forEach((r) => {
        if (!r.m || !r.m.map) return;
        if (r.oldMap) { r.m.map = r.oldMap; r.m.needsUpdate = true; }
        if (r.cloned && r.cloned !== r.oldMap && r.cloned.dispose) { try { r.cloned.dispose(); } catch (e) {} }
        if (r.repeat && r.m.map) { r.m.map.repeat.copy(r.repeat); r.m.map.offset.copy(r.offset); r.m.map.needsUpdate = true; }
      });
      delete mesh.userData.uvBackup;
      if (global.toast) global.toast('已还原官方 UV 与贴图采样');
      this._uvOff = null;
      this.render();
    },

    applyUVProjection() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      const sel = this.panel.querySelector('#uvProj');
      const mode = (sel && sel.value) || 'planar';
      if (!this.craftOpts) this.craftOpts = {};
      this.craftOpts.uvProj = mode;
      const g = mesh.geometry;
      const pos = g.attributes.position;
      g.computeBoundingBox();
      const bb = g.boundingBox;
      const sx = Math.max(1e-6, bb.max.x - bb.min.x), sy = Math.max(1e-6, bb.max.y - bb.min.y), sz = Math.max(1e-6, bb.max.z - bb.min.z);
      const cx = (bb.min.x + bb.max.x) / 2, cy = (bb.min.y + bb.max.y) / 2, cz = (bb.min.z + bb.max.z) / 2;
      const uv = new Float32Array(pos.count * 2);
      const nrm = g.attributes.normal;
      for (let i = 0; i < pos.count; i++) {
        const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
        let u = 0, v = 0;
        if (mode === 'planar') { u = (x - bb.min.x) / sx; v = (y - bb.min.y) / sy; }
        else if (mode === 'cylindrical') {
          u = Math.atan2(z - cz, x - cx) / (Math.PI * 2) + 0.5; v = (y - bb.min.y) / sy;
        } else if (mode === 'spherical') {
          u = Math.atan2(z - cz, x - cx) / (Math.PI * 2) + 0.5;
          const ny = Math.max(-1, Math.min(1, (y - cy) / (sy / 2)));
          v = Math.acos(ny) / Math.PI;
        } else {
          let nx = 0, ny = 0, nz = 1;
          if (nrm) { nx = Math.abs(nrm.getX(i)); ny = Math.abs(nrm.getY(i)); nz = Math.abs(nrm.getZ(i)); }
          if (nz >= nx && nz >= ny) { u = (x - bb.min.x) / sx; v = (y - bb.min.y) / sy; }
          else if (ny >= nx) { u = (x - bb.min.x) / sx; v = (z - bb.min.z) / sz; }
          else { u = (z - bb.min.z) / sz; v = (y - bb.min.y) / sy; }
        }
        uv[i * 2] = u; uv[i * 2 + 1] = v;
      }
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      // 第一次改写前备份官方 UV 与贴图采样（官方皮肤是 UDIM 三格图集，repeat=1/3）；
      // 新 UV 是 0..1，需要给当前网格单独克隆贴图并把 repeat 调回 1，否则整块身体会共用同一个贴图对象被一起改坏。
      if (!mesh.userData.uvBackup) {
        const rec = [];
        mats.forEach((m) => {
          if (!m || !m.map) return;
          rec.push({
            m,
            oldMap: m.map,
            cloned: null,
            repeat: m.map.repeat.clone(),
            offset: m.map.offset.clone()
          });
        });
        mesh.userData.uvBackup = { uv: g.attributes.uv ? g.attributes.uv.clone() : null, mats: rec };
      }
      (mesh.userData.uvBackup.mats || []).forEach((r) => {
        if (!r.m) return;
        if (!r.cloned) {
          const t = r.oldMap.clone();
          t.needsUpdate = true;
          r.cloned = t;
          r.m.map = t;
        }
        r.m.map.wrapS = T.ClampToEdgeWrapping;
        r.m.map.wrapT = T.ClampToEdgeWrapping;
        r.m.map.repeat.set(1, 1);
        r.m.map.offset.set(0, 0);
        r.m.map.needsUpdate = true;
      });
      g.setAttribute('uv', new T.BufferAttribute(uv, 2));
      g.attributes.uv.needsUpdate = true;
      mats.forEach((m) => { if (m) m.needsUpdate = true; });
      this.uvView = { scale: 1, tx: 0, ty: 0 };
      this._uvOff = null;
      if (global.toast) global.toast('已应用 UV 展开：' + mode + '（可随时点「还原官方 UV」）');
      this.render();
    },

    applyTopology() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      const g = mesh.geometry;
      if (!g || !g.attributes.position) return;
      const grid = (this.craftOpts && this.craftOpts.grid) || Number((this.panel.querySelector('[data-sk="topo:grid"]') || {}).value) || 0.005;
      const pos = g.attributes.position;
      const keyOf = (i) => Math.round(pos.getX(i) / grid) + '_' + Math.round(pos.getY(i) / grid) + '_' + Math.round(pos.getZ(i) / grid);
      const map = new Map();
      const sums = [];
      const remap = new Int32Array(pos.count);
      for (let i = 0; i < pos.count; i++) {
        const k = keyOf(i);
        let id = map.get(k);
        if (id === undefined) { id = sums.length / 4; map.set(k, id); sums.push(0, 0, 0, 0); }
        remap[i] = id;
        sums[id * 4] += pos.getX(i); sums[id * 4 + 1] += pos.getY(i); sums[id * 4 + 2] += pos.getZ(i); sums[id * 4 + 3] += 1;
      }
      const vcount = sums.length / 4;
      const newPos = new Float32Array(vcount * 3);
      for (let i = 0; i < vcount; i++) {
        const n = sums[i * 4 + 3] || 1;
        newPos[i * 3] = sums[i * 4] / n; newPos[i * 3 + 1] = sums[i * 4 + 1] / n; newPos[i * 3 + 2] = sums[i * 4 + 2] / n;
      }
      const idx = g.index, count = idx ? idx.count : pos.count;
      const newIdx = [];
      for (let t = 0; t < count; t += 3) {
        const a = remap[idx ? idx.getX(t) : t], b = remap[idx ? idx.getX(t + 1) : t + 1], c = remap[idx ? idx.getX(t + 2) : t + 2];
        if (a === b || b === c || a === c) continue;
        newIdx.push(a, b, c);
      }
      if (!newIdx.length) { if (global.toast) global.toast('合并精度太大，三角面全部退化，请调小精度'); return; }
      if (!mesh.userData.topoBackup) mesh.userData.topoBackup = g.clone();
      const ng = new T.BufferGeometry();
      ng.setAttribute('position', new T.BufferAttribute(newPos, 3));
      ng.setIndex(newIdx);
      ng.computeVertexNormals();
      ng.computeBoundingBox();
      ng.computeBoundingSphere();
      mesh.geometry = ng;
      const uv = g.attributes.uv;
      if (uv) {
        const nuv = new Float32Array(vcount * 2);
        const cnt = new Float32Array(vcount);
        for (let i = 0; i < pos.count; i++) {
          const id = remap[i];
          nuv[id * 2] += uv.getX(i); nuv[id * 2 + 1] += uv.getY(i); cnt[id]++;
        }
        for (let i = 0; i < vcount; i++) {
          const n = cnt[i] || 1; nuv[i * 2] /= n; nuv[i * 2 + 1] /= n;
        }
        ng.setAttribute('uv', new T.BufferAttribute(nuv, 2));
      }
      if (global.toast) global.toast('拓扑重建完成：' + pos.count + ' → ' + vcount + ' 顶点，' + (newIdx.length / 3) + ' 三角面');
      this.render();
    },

    restoreTopology() {
      const mesh = this.craftTarget();
      if (!mesh || !mesh.userData.topoBackup) { if (global.toast) global.toast('这个网格没有拓扑备份'); return; }
      mesh.geometry = mesh.userData.topoBackup;
      delete mesh.userData.topoBackup;
      if (global.toast) global.toast('已还原原始拓扑');
      this.render();
    },

    splitMesh() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      if (mesh.userData.split) { if (global.toast) global.toast('已经拆分过，先点「还原合并」'); return; }
      const g = mesh.geometry;
      if (!g || !g.attributes.position) return;
      const pos = g.attributes.position;
      const idx = g.index;
      const triCount = Math.floor((idx ? idx.count : pos.count) / 3);
      const parent = new Int32Array(pos.count);
      for (let i = 0; i < pos.count; i++) parent[i] = i;
      const find = (a) => { while (parent[a] !== a) { parent[a] = parent[parent[a]]; a = parent[a]; } return a; };
      const union = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[b] = a; };
      // 按位置焊接再合并
      const keyMap = new Map();
      for (let i = 0; i < pos.count; i++) {
        const k = Math.round(pos.getX(i) * 10000) + '_' + Math.round(pos.getY(i) * 10000) + '_' + Math.round(pos.getZ(i) * 10000);
        const prev = keyMap.get(k);
        if (prev !== undefined) union(prev, i); else keyMap.set(k, i);
      }
      const triV = new Int32Array(triCount * 3);
      for (let t = 0; t < triCount; t++) {
        const a = idx ? idx.getX(t * 3) : t * 3, b = idx ? idx.getX(t * 3 + 1) : t * 3 + 1, c = idx ? idx.getX(t * 3 + 2) : t * 3 + 2;
        triV[t * 3] = a; triV[t * 3 + 1] = b; triV[t * 3 + 2] = c;
        union(a, b); union(b, c);
      }
      const groups = new Map();
      for (let t = 0; t < triCount; t++) {
        const r = find(triV[t * 3]);
        let arr = groups.get(r);
        if (!arr) { arr = []; groups.set(r, arr); }
        arr.push(t);
      }
      const list = Array.from(groups.values());
      if (list.length <= 1) { if (global.toast) global.toast('这个网格本身是一整块，没有可拆的独立组件'); return; }
      if (list.length > 96) { if (global.toast) global.toast('连通组件太多（' + list.length + ' 块），超过 96 块上限，未拆分'); return; }
      const parts = [];
      const uv = g.attributes.uv, nrm = g.attributes.normal;
      list.forEach((tris, gi) => {
        const vmap = new Map(); const np = []; const nuv = []; const nn = [];
        const pushV = (vi) => {
          let ni = vmap.get(vi);
          if (ni !== undefined) return ni;
          ni = np.length / 3; vmap.set(vi, ni);
          np.push(pos.getX(vi), pos.getY(vi), pos.getZ(vi));
          if (uv) nuv.push(uv.getX(vi), uv.getY(vi));
          if (nrm) nn.push(nrm.getX(vi), nrm.getY(vi), nrm.getZ(vi));
          return ni;
        };
        const indices = [];
        tris.forEach((t) => { indices.push(pushV(triV[t * 3]), pushV(triV[t * 3 + 1]), pushV(triV[t * 3 + 2])); });
        const pg = new T.BufferGeometry();
        pg.setAttribute('position', new T.BufferAttribute(new Float32Array(np), 3));
        if (nuv.length) pg.setAttribute('uv', new T.BufferAttribute(new Float32Array(nuv), 2));
        if (nn.length) pg.setAttribute('normal', new T.BufferAttribute(new Float32Array(nn), 3)); else pg.computeVertexNormals();
        pg.setIndex(indices);
        pg.computeBoundingBox(); pg.computeBoundingSphere();
        const pm = new T.Mesh(pg, mesh.material);
        pm.name = (mesh.name || 'part') + '_' + (gi + 1);
        pm.userData.wsChild = true;
        pm.frustumCulled = false;
        mesh.add(pm);
        parts.push(pm);
      });
      mesh.userData.split = { parts, origGeometry: g };
      mesh.geometry = new T.BufferGeometry();
      if (global.toast) global.toast('已拆分为 ' + parts.length + ' 个组件');
      this.render();
    },

    mergeSplit() {
      const mesh = this.craftTarget();
      if (!mesh || !mesh.userData.split) { if (global.toast) global.toast('这个网格没有拆分过'); return; }
      const sp = mesh.userData.split;
      sp.parts.forEach((p) => { if (p.parent) p.parent.remove(p); if (p.geometry) p.geometry.dispose(); });
      mesh.geometry = sp.origGeometry;
      delete mesh.userData.split;
      if (global.toast) global.toast('已还原合并');
      this.render();
    },

    autoRig() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      if (mesh.userData.rig) { if (global.toast) global.toast('这个网格已经绑定过骨骼'); return; }
      const g = mesh.geometry;
      if (!g || !g.attributes.position) return;
      g.computeBoundingBox();
      const bb = g.boundingBox;
      const w = Math.max(0.05, bb.max.x - bb.min.x), h = Math.max(0.1, bb.max.y - bb.min.y), d = Math.max(0.05, bb.max.z - bb.min.z);
      const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2, y0 = bb.min.y;
      const P = (x, fy, z) => new T.Vector3(cx + x * w, y0 + fy * h, cz + z * d);
      const defs = [
        ['pelvis', null, P(0, 0.52, 0)],
        ['spine_01', 'pelvis', P(0, 0.58, 0)],
        ['spine_02', 'spine_01', P(0, 0.64, 0)],
        ['spine_03', 'spine_02', P(0, 0.70, 0)],
        ['neck_01', 'spine_03', P(0, 0.78, 0)],
        ['head', 'neck_01', P(0, 0.90, 0)],
        ['clavicle_l', 'spine_03', P(-0.10, 0.74, 0)],
        ['upperarm_l', 'clavicle_l', P(-0.22, 0.72, 0)],
        ['lowerarm_l', 'upperarm_l', P(-0.34, 0.62, 0)],
        ['hand_l', 'lowerarm_l', P(-0.42, 0.52, 0)],
        ['clavicle_r', 'spine_03', P(0.10, 0.74, 0)],
        ['upperarm_r', 'clavicle_r', P(0.22, 0.72, 0)],
        ['lowerarm_r', 'upperarm_r', P(0.34, 0.62, 0)],
        ['hand_r', 'lowerarm_r', P(0.42, 0.52, 0)],
        ['thigh_l', 'pelvis', P(-0.11, 0.48, 0)],
        ['calf_l', 'thigh_l', P(-0.11, 0.26, 0)],
        ['foot_l', 'calf_l', P(-0.11, 0.04, 0.02)],
        ['thigh_r', 'pelvis', P(0.11, 0.48, 0)],
        ['calf_r', 'thigh_r', P(0.11, 0.26, 0)],
        ['foot_r', 'calf_r', P(0.11, 0.04, 0.02)]
      ];
      const bones = [], byName = {};
      const abspos = {};
      defs.forEach(([name, par, abs]) => {
        const b = new T.Bone();
        b.name = name;
        abspos[name] = abs;
        if (par) {
          const p = abspos[par];
          b.position.copy(abs).sub(p);
          byName[par].add(b);
        } else {
          b.position.copy(abs);
        }
        byName[name] = b;
        bones.push(b);
      });
      // 顶点权重：取距离最近的两根骨骼，1/d 权重
      const pos = g.attributes.position;
      const skinIndex = new Uint16Array(pos.count * 4);
      const skinWeight = new Float32Array(pos.count * 4);
      const v = new T.Vector3();
      for (let i = 0; i < pos.count; i++) {
        v.set(pos.getX(i), pos.getY(i), pos.getZ(i));
        const best = [];
        for (let bi = 0; bi < bones.length; bi++) {
          const d2 = v.distanceToSquared(abspos[bones[bi].name]);
          best.push([bi, d2]);
        }
        best.sort((a, b) => a[1] - b[1]);
        const pick = best.slice(0, 2);
        let sum = 0;
        const ws = pick.map(([bi, d2]) => { const wgt = 1 / (d2 + 0.0005); sum += wgt; return [bi, wgt]; });
        ws.forEach(([bi, wgt], k) => {
          skinIndex[i * 4 + k] = bi;
          skinWeight[i * 4 + k] = wgt / sum;
        });
      }
      const ng = g.clone();
      ng.setAttribute('skinIndex', new T.BufferAttribute(skinIndex, 4));
      ng.setAttribute('skinWeight', new T.BufferAttribute(skinWeight, 4));
      const skinned = new T.SkinnedMesh(ng, mesh.material);
      skinned.name = (mesh.name || 'rigged') + '_skinned';
      skinned.userData.wsChild = true;
      skinned.frustumCulled = false;
      skinned.position.copy(mesh.position);
      skinned.quaternion.copy(mesh.quaternion);
      skinned.scale.copy(mesh.scale);
      skinned.castShadow = true; skinned.receiveShadow = true;
      const skeleton = new T.Skeleton(bones);
      skinned.add(bones[0]);
      skinned.updateMatrixWorld(true);
      skinned.bind(skeleton);
      mesh.parent.add(skinned);
      mesh.visible = false;
      const helper = new T.SkeletonHelper(skinned);
      helper.visible = false;
      if (this.av && this.av.group) this.av.group.add(helper);
      mesh.userData.rig = { skinned, skeleton, bones, rootBone: bones[0], helper };
      // 自建模型的骨骼表同步更新，方便骨骼页与动画帧使用
      const m = this.model();
      if (this.av && this.av.customActive && m) {
        m.bones = m.bones || {};
        bones.forEach((b) => {
          let uniq = b.name;
          if (m.bones[uniq] && m.bones[uniq] !== b) {
            let n = 1; while (m.bones[uniq + '_' + n]) n++;
            uniq = b.name + '_' + n; b.name = uniq;
          }
          m.bones[uniq] = b;
        });
        m.skinned = skinned;
        if (!m.baseQ) m.baseQ = {};
        bones.forEach((b) => { m.baseQ[b.name] = b.quaternion.clone(); });
      }
      if (global.toast) global.toast('自动绑骨蒙皮完成：' + bones.length + ' 根骨骼，' + pos.count + ' 顶点已刷权重');
      this.render();
    },

    clearRig() {
      const mesh = this.craftTarget();
      if (!mesh || !mesh.userData.rig) { if (global.toast) global.toast('这个网格没有绑定骨骼'); return; }
      const r = mesh.userData.rig;
      if (r.skinned && r.skinned.parent) r.skinned.parent.remove(r.skinned);
      if (r.helper && r.helper.parent) r.helper.parent.remove(r.helper);
      mesh.visible = true;
      delete mesh.userData.rig;
      if (global.toast) global.toast('已清除绑定，恢复原网格');
      this.render();
    },

    toggleRigHelper() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      let rig = mesh.userData.rig;
      if (!rig) {
        // 找当前模型里最近一个绑定过的网格
        const list = this.craftMeshes();
        const found = list.find((x) => x.userData.rig);
        if (found) rig = found.userData.rig;
      }
      if (!rig) { if (global.toast) global.toast('先用「自动绑骨蒙皮」绑定骨骼'); return; }
      rig.helper.visible = !rig.helper.visible;
      if (global.toast) global.toast(rig.helper.visible ? '骨架已显示' : '骨架已隐藏');
    },

    applyTexture() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      const pat = (this.panel.querySelector('#texPat') || {}).value || 'noise';
      const c1 = (this.panel.querySelector('#texC1') || {}).value || '#7a5cff';
      const c2 = (this.panel.querySelector('#texC2') || {}).value || '#f0e6ff';
      const density = (this.craftOpts && this.craftOpts.texScale) || 4;
      if (!this.craftOpts) this.craftOpts = {};
      this.craftOpts.texPat = pat;
      const cv = document.createElement('canvas');
      cv.width = 512; cv.height = 512;
      const ctx = cv.getContext('2d');
      const col = (hex) => {
        const c = new T.Color(hex);
        return [Math.round(c.r * 255), Math.round(c.g * 255), Math.round(c.b * 255)];
      };
      const A = col(c1), B = col(c2);
      const mix = (t) => 'rgb(' + Math.round(A[0] + (B[0] - A[0]) * t) + ',' + Math.round(A[1] + (B[1] - A[1]) * t) + ',' + Math.round(A[2] + (B[2] - A[2]) * t) + ')';
      if (pat === 'solid') {
        ctx.fillStyle = c1; ctx.fillRect(0, 0, 512, 512);
      } else if (pat === 'gradient') {
        const gr = ctx.createLinearGradient(0, 0, 512, 512);
        gr.addColorStop(0, c1); gr.addColorStop(1, c2);
        ctx.fillStyle = gr; ctx.fillRect(0, 0, 512, 512);
      } else if (pat === 'stripes') {
        const sw = Math.max(8, 512 / (density * 2));
        for (let x = 0, i = 0; x < 512; x += sw, i++) { ctx.fillStyle = i % 2 ? c2 : c1; ctx.fillRect(x, 0, sw + 1, 512); }
      } else if (pat === 'checker') {
        const n = Math.max(2, Math.round(density)), sw = 512 / n;
        for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) {
          ctx.fillStyle = (x + y) % 2 ? c2 : c1; ctx.fillRect(x * sw, y * sw, sw + 1, sw + 1);
        }
      } else if (pat === 'noise') {
        const img = ctx.createImageData(512, 512);
        for (let i = 0; i < 512 * 512; i++) {
          const t = Math.random();
          img.data[i * 4] = A[0] + (B[0] - A[0]) * t;
          img.data[i * 4 + 1] = A[1] + (B[1] - A[1]) * t;
          img.data[i * 4 + 2] = A[2] + (B[2] - A[2]) * t;
          img.data[i * 4 + 3] = 255;
        }
        ctx.putImageData(img, 0, 0);
      } else if (pat === 'wood') {
        ctx.fillStyle = c1; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = c2; ctx.globalAlpha = 0.55;
        for (let i = 0; i < 40 * density; i++) {
          ctx.lineWidth = Math.random() * 4 + 1;
          ctx.beginPath();
          const x0 = Math.random() * 512;
          ctx.moveTo(x0, 0);
          ctx.bezierCurveTo(x0 + (Math.random() - 0.5) * 60, 170, x0 + (Math.random() - 0.5) * 60, 340, x0 + (Math.random() - 0.5) * 30, 512);
          ctx.stroke();
        }
        ctx.globalAlpha = 1;
      } else if (pat === 'camo') {
        ctx.fillStyle = c1; ctx.fillRect(0, 0, 512, 512);
        for (let i = 0; i < 60 * density; i++) {
          ctx.fillStyle = Math.random() > 0.5 ? c2 : mix(Math.random());
          ctx.beginPath();
          ctx.ellipse(Math.random() * 512, Math.random() * 512, Math.random() * 60 + 20, Math.random() * 34 + 12, Math.random() * 3, 0, Math.PI * 2);
          ctx.fill();
        }
      } else if (pat === 'washi') {
        ctx.fillStyle = c1; ctx.fillRect(0, 0, 512, 512);
        ctx.strokeStyle = c2; ctx.globalAlpha = 0.5;
        for (let i = 0; i < 260 * density; i++) {
          ctx.lineWidth = Math.random() * 1.4 + 0.3;
          const y = Math.random() * 512, x = Math.random() * 512, len = Math.random() * 90 + 15, a = Math.random() * Math.PI;
          ctx.beginPath(); ctx.moveTo(x, y); ctx.lineTo(x + Math.cos(a) * len, y + Math.sin(a) * len); ctx.stroke();
        }
        ctx.globalAlpha = 1;
      }
      const tex = new T.CanvasTexture(cv);
      tex.wrapS = tex.wrapT = T.RepeatWrapping;
      tex.anisotropy = 4;
      tex.needsUpdate = true;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      mats.forEach((mat) => {
        if (!mat) return;
        if (!mat.userData) mat.userData = {};
        if (!mat.userData.texBackup) mat.userData.texBackup = { map: mat.map || null, color: mat.color ? mat.color.getHex() : 0xffffff };
        mat.map = tex;
        if (mat.color) mat.color.set('#ffffff');
        mat.needsUpdate = true;
      });
      if (global.toast) global.toast('已生成并应用纹理：' + pat);
    },

    clearTexture() {
      const mesh = this.craftTarget();
      if (!mesh) return;
      const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
      let n = 0;
      mats.forEach((mat) => {
        if (mat && mat.userData && mat.userData.texBackup) {
          mat.map = mat.userData.texBackup.map;
          if (mat.color) mat.color.setHex(mat.userData.texBackup.color);
          delete mat.userData.texBackup;
          mat.needsUpdate = true; n++;
        }
      });
      if (global.toast) global.toast(n ? '已还原原贴图' : '这个网格没有生成过纹理');
    },

    recordAnimFrame() {
      const bones = this.activeBonesMap();
      const names = Object.keys(bones);
      if (!names.length) { if (global.toast) global.toast('当前没有骨骼，先绑定骨骼或载入带骨骼模型'); return; }
      const fnEl = this.panel.querySelector('#animFrameNo');
      const nameEl = this.panel.querySelector('#animName');
      const frame = Math.max(0, Math.round(Number(fnEl && fnEl.value) || 0));
      this.animFrameNo = frame + 1;
      if (nameEl && nameEl.value) this.animName = nameEl.value;
      const snap = {};
      names.forEach((n) => { snap[n] = bones[n].quaternion.toArray(); });
      if (!this.animKeys) this.animKeys = [];
      const old = this.animKeys.findIndex((k) => k.frame === frame);
      const item = { frame, snap };
      if (old >= 0) this.animKeys[old] = item; else this.animKeys.push(item);
      this.animKeys.sort((a, b) => a.frame - b.frame);
      if (global.toast) global.toast('已记录第 ' + frame + ' 帧');
      this.render();
    },

    playAnimFrames() {
      const keys = (this.animKeys || []).slice().sort((a, b) => a.frame - b.frame);
      if (!keys.length) { if (global.toast) global.toast('还没有关键帧'); return; }
      const bones = this.activeBonesMap();
      const ms = Math.max(40, this.animFrameMs || 180);
      const applySnap = (snap, frac, other) => {
        Object.keys(snap).forEach((n) => {
          const b = bones[n];
          if (!b) return;
          if (!other) { b.quaternion.fromArray(snap[n]); return; }
          const qa = new T.Quaternion().fromArray(snap[n]);
          const qb = new T.Quaternion().fromArray(other[n] || snap[n]);
          b.quaternion.copy(qa).slerp(qb, frac);
        });
      };
      if (this._animTimer) { clearInterval(this._animTimer); this._animTimer = null; }
      if (keys.length === 1) { applySnap(keys[0].snap, 0); return; }
      const f0 = keys[0].frame, f1 = keys[keys.length - 1].frame;
      const span = Math.max(1, f1 - f0);
      const start = performance.now();
      this._animTimer = setInterval(() => {
        const el = (performance.now() - start) / (span * ms);
        if (el >= 1) {
          applySnap(keys[keys.length - 1].snap, 0);
          clearInterval(this._animTimer); this._animTimer = null;
          return;
        }
        const cf = f0 + el * span;
        for (let i = 0; i < keys.length - 1; i++) {
          if (cf >= keys[i].frame && cf <= keys[i + 1].frame) {
            const frac = (cf - keys[i].frame) / Math.max(1e-6, keys[i + 1].frame - keys[i].frame);
            applySnap(keys[i].snap, frac, keys[i + 1].snap);
            break;
          }
        }
      }, 24);
    },

    exportAnimFrames() {
      const keys = (this.animKeys || []).slice().sort((a, b) => a.frame - b.frame);
      if (!keys.length) { if (global.toast) global.toast('还没有关键帧'); return; }
      const data = { app: '屋中男友', type: 'anim-frames', name: this.animName || '自制动动作', frameMs: this.animFrameMs || 180, keys };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = (data.name || 'anim') + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
      if (global.toast) global.toast('已导出动画帧 JSON（' + keys.length + ' 帧）');
    },

    /* ---------------- 角色上传 ---------------- */
    MODEL_ACCEPT: '.glb,.gltf,.vrm,.fbx,.obj,.mtl,.stl,.ply,.dae,.3ds,.3mf,.zip,.bvh,.bin,.tga,.png,.jpg,.jpeg,.webp,.json',
    MODEL_EXTS: ['glb', 'vrm', 'gltf', 'fbx', 'dae', 'obj', 'stl', 'ply', '3ds', '3mf'],
    ANIM_EXTS: ['glb', 'gltf', 'vrm', 'fbx', 'dae', 'bvh'],

    extOf(name) {
      const m = /\.([a-z0-9]+)$/i.exec(String(name || ''));
      return m ? m[1].toLowerCase() : '';
    },

    pickModel() {
      let input = document.getElementById('modelFile');
      if (!input) {
        input = document.createElement('input');
        input.type = 'file';
        input.id = 'modelFile';
        input.multiple = true;
        input.accept = this.MODEL_ACCEPT;
        input.style.display = 'none';
        document.body.appendChild(input);
        input.addEventListener('change', () => {
          const files = Array.from(input.files || []);
          if (files.length) this.loadModelFiles(files);
          input.value = '';
        });
      }
      if (global.toast) global.toast('支持 GLB/GLTF/VRM/FBX/OBJ/STL/PLY/DAE/3DS/3MF，可多选或直接选 ZIP 压缩包');
      input.click();
    },

    pickAnim() {
      let input = document.getElementById('animFile');
      if (!input) {
        input = document.createElement('input');
        input.type = 'file';
        input.id = 'animFile';
        input.multiple = true;
        input.accept = '.glb,.gltf,.vrm,.fbx,.dae,.bvh,.zip';
        input.style.display = 'none';
        document.body.appendChild(input);
        input.addEventListener('change', () => {
          const files = Array.from(input.files || []);
          if (files.length) this.loadAnimFiles(files);
          input.value = '';
        });
      }
      if (global.toast) global.toast('选择动作/表情/骨骼动画文件（FBX/GLB/GLTF/DAE/BVH 或 ZIP），会合并到当前自建模型');
      input.click();
    },

    loadModel(file) { this.loadModelFiles([file]); },

    blobBuf(blob) {
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(fr.result);
        fr.onerror = () => reject(new Error('读取文件失败'));
        fr.readAsArrayBuffer(blob);
      });
    },

    blobText(blob) {
      return new Promise((resolve, reject) => {
        const fr = new FileReader();
        fr.onload = () => resolve(String(fr.result || ''));
        fr.onerror = () => reject(new Error('读取文本失败'));
        fr.readAsText(blob);
      });
    },

    entriesFromFiles(files) {
      return files.map((f) => ({ name: f.name, path: f.name, ext: this.extOf(f.name), blob: f, size: f.size || 0 }));
    },

    entriesFromZip(zip) {
      const jobs = [];
      zip.forEach((path, entry) => {
        if (entry.dir) return;
        const name = path.split('/').pop();
        if (!name || name.startsWith('__MACOSX') || name.startsWith('.')) return;
        if (/\/(__MACOSX|\.git)\//.test(path)) return;
        jobs.push(entry.async('blob').then((blob) => ({ name, path, ext: this.extOf(name), blob, size: blob.size || 0 })));
      });
      return Promise.all(jobs);
    },

    buildManagers(entries) {
      const urlMap = new Map();
      const byBase = new Map();
      const urls = [];
      entries.forEach((e) => {
        const u = URL.createObjectURL(e.blob);
        e.url = u; urls.push(u);
        const p = String(e.path || e.name).replace(/\\/g, '/').replace(/^\.?\//, '').toLowerCase();
        urlMap.set(p, u);
        urlMap.set(p.split('/').pop(), u);
        if (!byBase.has(e.name.toLowerCase())) byBase.set(e.name.toLowerCase(), u);
      });
      const resolve = (raw) => {
        if (!raw) return raw;
        if (/^(blob:|data:|https?:)/i.test(raw)) return raw;
        let k = decodeURIComponent(String(raw).split('?')[0]).replace(/\\/g, '/').replace(/^\.?\//, '').toLowerCase();
        if (urlMap.has(k)) return urlMap.get(k);
        const base = k.split('/').pop();
        if (urlMap.has(base)) return urlMap.get(base);
        if (byBase.has(base)) return byBase.get(base);
        return raw;
      };
      const manager = new T.LoadingManager();
      manager.setURLModifier(resolve);
      const manager2 = new T.LoadingManager();
      manager2.setURLModifier(resolve);
      return { manager, manager2, urls };
    },

    async parseEntry(entry, manager, allEntries) {
      const ext = entry.ext;
      const name = entry.name;
      if (ext === 'glb' || ext === 'gltf' || ext === 'vrm') {
        const buf = await this.blobBuf(entry.blob);
        return await new Promise((resolve, reject) => {
          const loader = new T.GLTFLoader(manager);
          try {
            loader.parse(buf, '', (gltf) => resolve({ scene: gltf.scene || (gltf.scenes && gltf.scenes[0]), animations: gltf.animations || [] }), reject);
          } catch (err) { reject(err); }
        });
      }
      if (ext === 'fbx') {
        const buf = await this.blobBuf(entry.blob);
        const loader = new T.FBXLoader ? new T.FBXLoader(manager) : null;
        if (!loader) throw new Error('FBXLoader 未加载');
        const obj = loader.parse(buf, '');
        return { scene: obj, animations: obj.animations || [] };
      }
      if (ext === 'obj') {
        const text = await this.blobText(entry.blob);
        if (!T.OBJLoader) throw new Error('OBJLoader 未加载');
        const loader = new T.OBJLoader(manager);
        if (T.MTLLoader) {
          const dir = (entry.path || '').replace(/\\/g, '/').split('/').slice(0, -1).join('/').toLowerCase();
          const base = name.replace(/\.obj$/i, '').toLowerCase();
          const mtl = allEntries.find((e) => e.ext === 'mtl' && (e.path.toLowerCase() === (dir ? dir + '/' : '') + base + '.mtl' || e.name.toLowerCase() === base + '.mtl')) || allEntries.find((e) => e.ext === 'mtl');
          if (mtl) {
            try {
              const mtlText = await this.blobText(mtl.blob);
              const ml = new T.MTLLoader(manager);
              ml.setResourcePath('');
              const mats = ml.parse(mtlText, '');
              if (mats && mats.preload) mats.preload();
              loader.setMaterials(mats);
            } catch (e) { /* MTL 解析失败时退回默认材质 */ }
          }
        }
        return { scene: loader.parse(text), animations: [] };
      }
      if (ext === 'stl') {
        const buf = await this.blobBuf(entry.blob);
        if (!T.STLLoader) throw new Error('STLLoader 未加载');
        const geo = new T.STLLoader(manager).parse(buf);
        geo.computeVertexNormals();
        const mat = new T.MeshStandardMaterial({ color: 0xd8d4e2, roughness: 0.65, metalness: 0.05 });
        const mesh = new T.Mesh(geo, mat);
        const group = new T.Group(); group.add(mesh);
        return { scene: group, animations: [] };
      }
      if (ext === 'ply') {
        const buf = await this.blobBuf(entry.blob);
        if (!T.PLYLoader) throw new Error('PLYLoader 未加载');
        const geo = new T.PLYLoader(manager).parse(buf);
        const hasColor = !!geo.attributes.color;
        const mat = new T.MeshStandardMaterial({ color: 0xd8d4e2, roughness: 0.65, metalness: 0.05, vertexColors: hasColor });
        geo.computeVertexNormals();
        const mesh = new T.Mesh(geo, mat);
        const group = new T.Group(); group.add(mesh);
        return { scene: group, animations: [] };
      }
      if (ext === 'dae') {
        const text = await this.blobText(entry.blob);
        if (!T.ColladaLoader) throw new Error('ColladaLoader 未加载');
        const res = new T.ColladaLoader(manager).parse(text, '');
        return { scene: res.scene || res, animations: res.animations || [] };
      }
      if (ext === '3ds') {
        const buf = await this.blobBuf(entry.blob);
        if (!T.TDSLoader) throw new Error('TDSLoader 未加载');
        const obj = new T.TDSLoader(manager).parse(buf, '');
        return { scene: obj, animations: [] };
      }
      if (ext === '3mf') {
        const buf = await this.blobBuf(entry.blob);
        if (!T.ThreeMFLoader) throw new Error('3MFLoader 未加载');
        const obj = new T.ThreeMFLoader(manager).parse(buf);
        return { scene: obj, animations: [] };
      }
      if (ext === 'bvh') {
        const text = await this.blobText(entry.blob);
        if (!T.BVHLoader) throw new Error('BVHLoader 未加载');
        const res = new T.BVHLoader(manager).parse(text);
        return { scene: null, animations: res.clip ? [res.clip] : [] };
      }
      throw new Error('暂不支持的文件类型：.' + ext);
    },

    loadModelFiles(files) {
      if (!this.av) return;
      const filesArr = Array.from(files || []);
      if (!filesArr.length) return;
      const zipFile = filesArr.find((f) => /\.zip$/i.test(f.name));
      if (zipFile) {
        if (global.toast) global.toast('正在解压压缩包并匹配文件…');
        const jszip = global.JSZip;
        if (!jszip) { if (global.toast) global.toast('压缩包模块未加载'); return; }
        jszip.loadAsync(zipFile).then((zip) => this.entriesFromZip(zip)).then((entries) => {
          const models = entries.filter((e) => this.MODEL_EXTS.indexOf(e.ext) >= 0);
          if (!models.length) { if (global.toast) global.toast('压缩包里没有找到可识别的模型文件'); return; }
          return this.loadFromEntries(entries, zipFile.name.replace(/\.zip$/i, ''));
        }).catch((e) => {
          console.error(e);
          if (global.toast) global.toast('压缩包读取失败：' + (e && e.message ? e.message : e));
        });
        return;
      }
      this.loadFromEntries(this.entriesFromFiles(filesArr));
    },

    async loadFromEntries(entries, zipBaseName) {
      const modelCands = entries.filter((e) => this.MODEL_EXTS.indexOf(e.ext) >= 0);
      if (!modelCands.length) { if (global.toast) global.toast('没有找到可识别的模型文件（支持 GLB/GLTF/VRM/FBX/OBJ/STL/PLY/DAE/3DS/3MF）'); return; }
      const prio = (e) => this.MODEL_EXTS.indexOf(e.ext);
      const isAnimPath = (e) => /(^|\/)(anim|anims|animation|animations|motion|motions|action|actions|clip|clips|表情|动作)/i.test(e.path || '');
      modelCands.sort((a, b) => {
        const pa = prio(a) + (isAnimPath(a) ? 20 : 0), pb = prio(b) + (isAnimPath(b) ? 20 : 0);
        if (pa !== pb) return pa - pb;
        return (b.size || 0) - (a.size || 0);
      });
      const main = modelCands[0];
      const mgr = this.buildManagers(entries);
      if (global.toast) global.toast('正在解析模型：' + main.name + '（' + (entries.length) + ' 个文件）');
      try {
        const res = await this.parseEntry(main, mgr.manager, entries);
        if (!res || !res.scene) throw new Error('没有生成可显示的场景');
        const animations = (res.animations || []).slice();
        // 收集压缩包/多选文件里的动作、表情、骨骼动画
        const extras = entries.filter((e) => e !== main && this.ANIM_EXTS.indexOf(e.ext) >= 0 && !e.userDataParsed);
        let tried = 0;
        for (const e of extras) {
          if (tried >= 8) break;
          if (e.ext !== 'bvh' && !isAnimPath(e) && modelCands.length > 1 && prio(e) > prio(main) + 1) {
            // 其他模型文件只取动画，也一并尝试
          }
          tried++;
          try {
            const r2 = await this.parseEntry(e, mgr.manager2, entries);
            if (r2 && r2.animations && r2.animations.length) {
              r2.animations.forEach((c) => {
                if (c && c.tracks && c.tracks.length) animations.push(c);
              });
            }
          } catch (err) { /* 非动画文件忽略 */ }
        }
        const name = zipBaseName ? (zipBaseName + ' · ' + main.name) : main.name;
        this.addModel({ scene: res.scene, animations }, name, animations.length > (res.animations || []).length ? '（含压缩包动作）' : '');
      } catch (err) {
        console.error(err);
        const msg = err && err.message ? err.message : String(err);
        if (global.toast) global.toast('模型解析失败：' + msg);
      } finally {
        setTimeout(() => mgr.urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) { } }), 120000);
      }
    },

    async loadAnimFiles(files) {
      if (!this.av) return;
      const filesArr = Array.from(files || []);
      if (!filesArr.length) return;
      let entries;
      const zipFile = filesArr.find((f) => /\.zip$/i.test(f.name));
      try {
        if (zipFile) {
          if (!global.JSZip) { if (global.toast) global.toast('压缩包模块未加载'); return; }
          if (global.toast) global.toast('正在解压动作压缩包…');
          const zip = await global.JSZip.loadAsync(zipFile);
          entries = await this.entriesFromZip(zip);
        } else {
          entries = this.entriesFromFiles(filesArr);
        }
      } catch (e) {
        if (global.toast) global.toast('文件读取失败：' + (e && e.message ? e.message : e));
        return;
      }
      const candidates = entries.filter((e) => this.ANIM_EXTS.indexOf(e.ext) >= 0);
      if (!candidates.length) { if (global.toast) global.toast('没有找到可导入的动作文件（GLB/GLTF/FBX/DAE/BVH）'); return; }
      const mgr = this.buildManagers(entries);
      const clips = [];
      let ok = 0;
      for (const e of candidates.slice(0, 12)) {
        try {
          const r = await this.parseEntry(e, mgr.manager, entries);
          if (r && r.animations) {
            r.animations.forEach((c) => { if (c && c.tracks && c.tracks.length) clips.push(c); });
            ok++;
          }
        } catch (err) { /* 忽略单个失败文件 */ }
      }
      this.mergeClips(clips);
      setTimeout(() => mgr.urls.forEach((u) => { try { URL.revokeObjectURL(u); } catch (e) { } }), 120000);
    },

    mergeClips(clips) {
      const m = this.model();
      if (!m) { if (global.toast) global.toast('先在「存档」页切到一个自建模型，再导入动作文件'); return; }
      if (!m.clips) m.clips = [];
      let added = 0;
      (clips || []).forEach((c) => {
        if (!c || !c.tracks || !c.tracks.length) return;
        let base = c.name || ('anim' + (m.clips.length + 1));
        let uniq = base, n = 1;
        while (m.clips.some((x) => x.name === uniq)) { uniq = base + '_' + (n++); }
        c.name = uniq;
        m.clips.push(c);
        added++;
      });
      if (!added) { if (global.toast) global.toast('这些文件里没有可用的动作/表情/骨骼动画轨道'); return; }
      if (!m.mixer) m.mixer = new T.AnimationMixer(m.root);
      const ch = this.chars.find((x) => x.id === m.id);
      if (ch) ch.clips = m.clips.length;
      if (global.toast) global.toast('已导入 ' + added + ' 条动画，可在动作/表情里播放');
      if (global.refreshPanels) global.refreshPanels();
      this.render();
    },

    addModel(gltf, name, extraNote) {
      const av = this.av;
      const root = gltf.scene || (gltf.scenes && gltf.scenes[0]);
      if (!root) return;
      root.updateMatrixWorld(true);
      const box = new T.Box3().setFromObject(root);
      const size = box.getSize(new T.Vector3());
      const scale = size.y > 0.01 ? 1.72 / size.y : 1;
      // 缩放、落地、居中全部放在外层 holder 上：不碰 root 的 transform，模型自带 clip 里对根节点的轨道不会打架
      const holder = new T.Group();
      holder.scale.setScalar(scale);
      holder.add(root);
      root.position.y -= box.min.y;
      root.position.x -= (box.min.x + box.max.x) / 2;
      root.position.z -= (box.min.z + box.max.z) / 2;
      root.traverse((o) => {
        if (o.isMesh || o.isSkinnedMesh) {
          o.frustumCulled = false;
          o.castShadow = true;
          o.receiveShadow = true;
          const mats = Array.isArray(o.material) ? o.material : [o.material];
          mats.forEach((mt) => {
            if (!mt) return;
            // 只给没设置面的材质补双面（薄片头发/睫毛/裙摆），不强行反转已有设定
            if (mt.side === undefined) mt.side = T.DoubleSide;
            mt.needsUpdate = true;
          });
        }
      });
      const id = 'c' + Date.now();
      const bones = {};
      root.traverse((o) => { if (o.isBone) bones[o.name] = o; });
      const baseQ = {};
      Object.keys(bones).forEach((n) => { baseQ[n] = bones[n].quaternion.clone(); });
      const holderWrap = new T.Group();
      holderWrap.visible = false;
      holderWrap.add(holder);
      av.group.add(holderWrap);
      const clips = (gltf.animations || []).slice();
      const mixer = clips.length ? new T.AnimationMixer(root) : null;
      // 复用官方姿态管线：给自建模型建一份 bones/base/meshes，骨骼名对得上就能被原版 JSON 动画驱动
      const part = av.prepare ? av.prepare(root, 'custom') : { scene: root, bones, base: {}, meshes: [] };
      const coreHit = this.CORE_BONES.filter((n) => bones[n]).length;
      const compat = coreHit >= 16;
      const facial = Object.keys(bones).filter((n) => /^c_(eye|eyelid|mouth|jaw|teeth|tongue|brow|cheek|nose)/.test(n)).length;
      const m = {
        id, name: name.replace(/\.[^.]+$/, ''), root, holder: holderWrap, bones, baseQ, part, mixer, clips,
        compat, coreHit, faceCompat: facial >= 6, facial, outfitClone: null
      };
      this.models[id] = m;
      this.chars.push({ id, name: m.name, bones: Object.keys(bones).length > 0, compat, clips: clips.length });
      const info = [];
      if (Object.keys(bones).length) info.push('骨骼 ' + Object.keys(bones).length);
      info.push(compat ? '识别到原版骨架 ✓ 可用原版动作' : '未识别到原版骨架');
      info.push(clips.length ? '自带动画 ' + clips.length + ' 条' : '无自带动画');
      if (extraNote) info.push(extraNote);
      if (global.toast) global.toast('已导入 ' + m.name + ' · ' + info.join(' · '));
      this.wsMeshIdx = 0;
      this.render();
      this.useChar(id);
    },

    useChar(id) {
      const av = this.av;
      if (!av) return;
      const hadWorldClamp = av.clampBox;
      if (av.custom && av.custom.mixer) av.custom.mixer.stopAllAction();
      this.current = id;
      const is757 = id === '757';
      const m = this.models[id];
      if (!is757 && !m) { this.current = '757'; return; }
      Object.keys(this.models).forEach((k) => { this.models[k].holder.visible = (k === id); });
      if (is757) {
        av.custom = null;
        av.customActive = false;
        av.customOwnPlay = false;
        av.customCompat = false;
        av.overlay = null; av.overlayHold = 0; av.overlayTime = 0; av.overlaySeat = false;
        // 官方角色恢复显隐
        if (av.body) av.body.scene.visible = true;
        ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6'].forEach((k) => {
          if (av.parts[k]) av.parts[k].scene.visible = (av.currentHair === k);
        });
        av.outfitIds().forEach((k) => {
          if (av.parts['cloth_' + k]) av.parts['cloth_' + k].scene.visible = av.currentOutfit.indexOf(k) >= 0;
        });
        av.updateModesty && av.updateModesty();
        if (global.toast) global.toast('切回奈岐 · 官方模型');
      } else {
        // 官方身体/发型/衣装全部藏起来
        if (av.body) av.body.scene.visible = false;
        ['hair1', 'hair2', 'hair3', 'hair4', 'hair5', 'hair6'].forEach((k) => { if (av.parts[k]) av.parts[k].scene.visible = false; });
        av.outfitIds().forEach((k) => { if (av.parts['cloth_' + k]) av.parts['cloth_' + k].scene.visible = false; });
        av.custom = { id: m.id, part: m.part, mixer: m.mixer, clips: m.clips, name: m.name };
        av.customActive = true;
        av.customCompat = m.compat;
        av.customOwnPlay = false;
        av.overlay = null; av.overlayHold = 0; av.overlayTime = 0; av.overlaySeat = false;
        if (!(this.world && (this.world.mode === 'room' || this.world.mode === 'town'))) {
          av.groupOffset.set(0, 0, 0);
          av.groupYaw = 0;
        }
        // 骨骼对得上：原版待机/表情/动作直接释放；对不上：只播它自带的动画（没有就静止站姿）
        if (m.compat) {
          av.customOwnPlay = false;
          av.baseTime = 0;
        } else if (m.clips.length) {
          const idle = m.clips.find((c) => /idle|wait|breath|待机|stand/i.test(c.name)) || m.clips[0];
          av.custom.mixer = m.mixer || new T.AnimationMixer(m.root);
          m.mixer.stopAllAction();
          const act = m.mixer.clipAction(idle);
          act.reset(); act.setLoop(T.LoopRepeat, Infinity); act.play();
          av.customOwnPlay = true;
        } else {
          av.customOwnPlay = true; // 没有 clip 也没有原版骨架：保持绑定姿态
        }
        if (global.toast) global.toast(m.compat ? '当前角色：' + m.name + '（已识别骨架，原版动作可用）' : '当前角色：' + m.name + '（仅显示自带动画）');
      }
      av.clampBox = hadWorldClamp;
      if (global.closeSheetOnChar) global.closeSheetOnChar();
    },

    delModel(id) {
      if (id === '757' || !this.models[id]) return;
      const m = this.models[id];
      if (this.current === id) this.useChar('757');
      if (m.holder && m.holder.parent) m.holder.parent.remove(m.holder);
      if (m.mixer) m.mixer.stopAllAction();
      delete this.models[id];
      this.chars = this.chars.filter((c) => c.id !== id);
      if (global.toast) global.toast('已移除 ' + m.name);
    },

    /* ---------------- 存档 ---------------- */
    exportLook() {
      const av = this.av;
      const data = {
        app: '屋中男友',
        version: '1.24',
        look: av.getLook(),
        colors: av.colors,
        props: this.props.map((p) => ({ shape: p.shape, color: p.color, w: p.w, h: p.h, d: p.d, bone: p.bone })),
        poses: this.poses.length
      };
      const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
      const a = document.createElement('a');
      a.href = URL.createObjectURL(blob);
      a.download = '角色存档-' + Date.now() + '.json';
      a.click();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    },

    importLook() {
      let input = document.getElementById('lookFile');
      if (!input) {
        input = document.createElement('input');
        input.type = 'file';
        input.id = 'lookFile';
        input.accept = '.json,application/json';
        input.style.display = 'none';
        document.body.appendChild(input);
        input.addEventListener('change', () => {
          const f = input.files && input.files[0];
          if (!f) return;
          const fr = new FileReader();
          fr.onload = () => {
            try {
              const d = JSON.parse(fr.result);
              if (d.look) this.av.setLook(d.look);
              if (d.colors) { Object.assign(this.av.colors, d.colors); this.av.setColors(); }
              if (global.toast) global.toast('角色已导入');
            } catch (e) { if (global.toast) global.toast('存档格式不对'); }
          };
          fr.readAsText(f);
          input.value = '';
        });
      }
      input.click();
    }
  };

  global.Studio = Studio;
})(window);


