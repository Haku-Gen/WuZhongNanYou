/* js/quickbar.js */
/*
 * 快捷栏：分类横滑 + 当前分类的竖向列表
 * 不弹全屏面板，列表贴着底栏往上长，遮住的部分很少。
 */
(function (global) {
  'use strict';
  const CAT = global.AVATAR_CATALOG || { ANIMS: {}, CLOTHES: {} };
  const EXPR = ['happy', 'shy', 'surprise', 'sad', 'angry', 'smirk', 'confused', 'pout', 'squint', 'wink_l', 'wink_r', 'bow', 'tilt_l', 'tilt_r'];
  const ACT = ['hip', 'scratch', 'look_l', 'look_r', 'lean', 'sit', 'sit_slouch', 'sit_tilt', 'kneel', 'kneel_hip', 'kneel_tilt', 'blink_l', 'blink_r'];

  const Quick = {
    el: null,
    listEl: null,
    current: '',
    inited: false,

    init() {
      if (this.inited) return;
      const dock = document.querySelector('.dock');
      if (!dock) return;
      const panel = document.createElement('div');
      panel.className = 'qpanel';
      panel.id = 'qpanel';
      panel.innerHTML = '<div class="qpanel-list" id="qpanelList"></div>';
      const bar = document.createElement('div');
      bar.className = 'qbar';
      bar.id = 'qbar';
      bar.innerHTML = [
        ['expr', '表情'], ['action', '动作'], ['outfit', '衣装'],
        ['char', '人物'], ['scene', '场景'], ['world', '世界']
      ].map((c) => '<button class="qchip" data-cat="' + c[0] + '">' + c[1] + '</button>').join('');
      dock.insertBefore(panel, dock.querySelector('.quick'));
      dock.insertBefore(bar, dock.querySelector('.quick'));

      const oldQuick = dock.querySelector('.quick');
      if (oldQuick) oldQuick.style.display = 'none';

      this.el = bar;
      this.listEl = panel.querySelector('#qpanelList');
      bar.addEventListener('click', (e) => {
        const b = e.target.closest('[data-cat]');
        if (!b) return;
        const key = b.dataset.cat;
        if (this.current === key) { this.close(); return; }
        this.open(key);
      });
      panel.addEventListener('click', (e) => {
        const it = e.target.closest('[data-qk]');
        if (!it) return;
        this.trigger(it.dataset.qk, it.dataset.qv);
      });
      this.inited = true;
    },

    close() {
      this.current = '';
      const p = document.getElementById('qpanel');
      if (p) p.classList.remove('open');
      if (this.el) this.el.querySelectorAll('.qchip').forEach((c) => c.classList.remove('on'));
    },

    open(cat) {
      this.current = cat;
      if (this.el) this.el.querySelectorAll('.qchip').forEach((c) => c.classList.toggle('on', c.dataset.cat === cat));
      const p = document.getElementById('qpanel');
      if (p) p.classList.add('open');
      this.render(cat);
    },

    item(key, value, label, sub) {
      return '<button class="qitem" data-qk="' + key + '" data-qv="' + String(value).replace(/"/g, '&quot;') + '">' +
        '<b>' + label + '</b>' + (sub ? '<i>' + sub + '</i>' : '') + '</button>';
    },

    model() {
      return global.Studio && global.Studio.models ? global.Studio.models[global.Studio.current] : null;
    },

    classify(name) {
      const n = String(name).toLowerCase();
      if (/smile|angry|sad|shy|happy|surprise|pout|wink|blink|frown|cry|laugh|笑|哭|怒|惊|喜|羞/.test(n)) return 'expr';
      if (/cloth|shirt|pant|coat|dress|outfit|skirt|衣|裙|裤|帽/.test(n)) return 'outfit';
      return 'action';
    },

    render(cat) {
      const box = this.listEl;
      if (!box) return;
      const av = global.__ling && global.__ling.AV;
      const model = this.model();
      // 自建模型：骨骼对不上原版骨架时，原版表情/动作栏不显示（用户要求“没有就不显示”）
      const cInfo = global.Studio && global.Studio.customInfo ? global.Studio.customInfo() : null;
      const showOfficial = !cInfo || cInfo.compat;
      let h = '';
      if (cat === 'expr') {
        let own = 0;
        if (model && model.clips && model.clips.length) {
          const ex = model.clips.filter((c) => this.classify(c.name) === 'expr');
          own = ex.length;
          if (ex.length) {
            h += '<div class="qnote">' + model.name + ' 自带的表达式</div>';
            ex.forEach((c) => { h += this.item('clip', c.name, c.name, '自带表情'); });
          }
        }
        if (showOfficial) EXPR.forEach((k) => { h += this.item('expr', k, (CAT.ANIM_LABELS && CAT.ANIM_LABELS[k]) || k, ''); });
        else if (!own) h += '<div class="qnote">当前模型没有自带表情动画，也未识别到原版骨架 → 表情不可用</div>';
      } else if (cat === 'action') {
        const modes = [['once', '播放一次'], ['hold', '保持末帧'], ['loop', '循环']];
        h += '<div class="qmodes">' + modes.map((m) =>
          '<button class="qmode' + ((av && av.playMode === m[0]) ? ' on' : '') + '" data-qk="pmode" data-qv="' + m[0] + '">' + m[1] + '</button>'
        ).join('') + '</div>';
        let own = 0;
        if (model && model.clips && model.clips.length) {
          const acts = model.clips.filter((c) => this.classify(c.name) !== 'expr' && this.classify(c.name) !== 'outfit');
          own = acts.length;
          if (acts.length) {
            h += '<div class="qnote">' + model.name + ' 自带的动作</div>';
            acts.forEach((c) => { h += this.item('clip', c.name, c.name, '自带动作'); });
          }
        }
        if (showOfficial) ACT.forEach((k) => { h += this.item('action', k, (CAT.ANIM_LABELS && CAT.ANIM_LABELS[k]) || k, ''); });
        else if (!own) h += '<div class="qnote">当前模型没有自带动画，也未识别到原版骨架 → 动作不可用</div>';
      } else if (cat === 'outfit') {
        if (cInfo && !cInfo.compat) {
          if (model && model.clips && model.clips.length) {
            const cl = model.clips.filter((c) => this.classify(c.name) === 'outfit');
            if (cl.length) {
              h += '<div class="qnote">' + model.name + ' 自带的衣装动作</div>';
              cl.forEach((c) => { h += this.item('clip', c.name, c.name, '自带'); });
            }
          }
        } else {
          if (model && model.clips && model.clips.length) {
            const cl = model.clips.filter((c) => this.classify(c.name) === 'outfit');
            if (cl.length) {
              h += '<div class="qnote">' + model.name + ' 自带的衣装动作</div>';
              cl.forEach((c) => { h += this.item('clip', c.name, c.name, '自带'); });
            }
          }
          if (av && global.Studio && global.Studio.current !== '757') {
            h += '<div class="qnote">强行穿官方衣装 · 骨骼对不上会失败</div>';
          }
          Object.keys(CAT.CLOTHES || {}).forEach((id) => {
            const c = CAT.CLOTHES[id];
            const on = av && global.Studio && global.Studio.current === '757' && av.currentOutfit && av.currentOutfit.indexOf(id) >= 0;
            h += this.item(global.Studio && global.Studio.current !== '757' ? 'foutfit' : 'outfit',
              id, c.name, on ? '已穿' : (global.Studio && global.Studio.current !== '757' ? '强行穿' : '点击换上'));
          });
        }
      } else if (cat === 'char') {
        const is757 = !global.Studio || global.Studio.current === '757';
        if (is757) {
          h += this.item('hair', 'hair1', '短发', '原版发型 1');
          h += this.item('hair', 'hair2', '偏分刺猬头', '原版发型 2');
          h += this.item('hair', 'hair3', '寸头', '短硬发茬');
          h += this.item('hair', 'hair4', '中长发', '过耳到颈');
          h += this.item('hair', 'hair5', '三七分', '偏分刘海');
          h += this.item('hair', 'hair6', '龙须背头', '后梳留两缕');
        }
        if (global.Studio && global.Studio.chars) {
          global.Studio.chars.forEach((c) => {
            const sub = c.id === '757' ? '官方模型' : (c.bones ? (c.compat ? '识别到原版骨架 · 原版动作可用' : '带骨骼 · 自带 ' + (c.clips || 0) + ' 条动画') : '静态模型');
            h += this.item('char', c.id, c.name, sub);
          });
        }
        h += '<button class="qitem accent" data-qk="upload" data-qv="">导入自定义 3D 模型 (.glb/.gltf/.vrm)</button>';
      } else if (cat === 'scene') {
        if (!global.World) return;
        const list = global.World.spotsFor(global.World.mode);
        list.forEach((s) => { h += this.item('tp', s.id, s.name, '传送'); });
        h += this.item('mode', global.World.mode === 'room' ? 'town' : 'room',
          global.World.mode === 'room' ? '去小镇' : '回房间', '切换场景');
      } else if (cat === 'world') {
        h += this.item('time', 'day', '白天', '');
        h += this.item('time', 'sunset', '黄昏', '');
        h += this.item('time', 'night', '夜晚', '');
        h += this.item('cam', 'reset', '镜头复位', '');
        h += this.item('toggle', 'light', '灯光面板', '');
      }
      box.innerHTML = h;
      box.scrollTop = 0;
    },

    trigger(k, v) {
      const av = global.__ling && global.__ling.AV;
      const W = global.World;
      const S = global.Studio;
      if (k === 'pmode' && av) {
        av.setPlayMode(v);
        this.render('action');
      } else if (k === 'clip' && S) {
        S.playClip(v);
      } else if (k === 'expr' && av) av.playExpression(v);
      else if (k === 'action' && av) {
        if (v === 'walk') { if (W) { W.moveTarget = null; W.joy.active = false; } }
        else av.playAction(v);
      } else if (k === 'outfit' && av) {
        const cur = av.currentOutfit.slice();
        const i = cur.indexOf(v);
        if (i >= 0) cur.splice(i, 1); else cur.push(v);
        av.setOutfit(cur);
        if (global.__ling) { global.__ling.state().look.outfit = cur; global.__ling.save(); }
        this.render('outfit');
      } else if (k === 'foutfit' && S) {
        S.tryOutfit(v);
        this.render('outfit');
      } else if (k === 'hair' && av) {
        av.setHair(v);
        this.render('char');
      } else if (k === 'char' && global.Studio) {
        global.Studio.useChar(v);
        this.render('char');
        if (global.refreshPanels) global.refreshPanels();
      } else if (k === 'upload' && global.Studio) {
        global.Studio.pickModel();
      } else if (k === 'tp' && W) {
        W.teleport(v);
        this.close();
      } else if (k === 'mode' && W) {
        W.enter(v);
        this.close();
      } else if (k === 'time' && W) {
        W.setTime(v);
        this.close();
      } else if (k === 'cam' && av) {
        av.resetCamera();
      } else if (k === 'toggle' && global.Studio) {
        global.Studio.openPanel('light');
      }
    }
  };

  global.QuickBar = Quick;
})(window);

