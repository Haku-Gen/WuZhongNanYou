/* js/makeup_studio.js */
/* 巳泷酒馆 · 官方角色工坊 v2
   妆容：唇色 / 眼影 / 腮红 / 高光 / 阴影，每层独立可调 位置X/Y · 大小 · 水平/垂直拉伸 · 旋转 · 浓度/范围
        基础皮肤为去妆版 skin_cool_plain.png（冷白底皮），默认叠回当前确认妆容；其他由玩家探索；捏脸后不适配可手动兜底微调。
   纹身：透明底 PNG，可在身体任意表面点击/拖动贴附（自动找最近骨骼跟随动画），并调大小/旋转/透明度/微调。 */
(function(){
  const T = window.THREE;
  if (!T || !window.renderer || !window.cam) {
    window.__studioReady = false;
    return;
  }
  const Q = new URLSearchParams(location.search);
  const FM = 4096, FW = 2048;
  const EYE_L = [838, 1068], EYE_R = [1212, 1068];
  const cheekL = [790, 1322], cheekR = [1260, 1322];
  const ANCHOR = { lip:[1026,1358], shadow:[1025,1068], blush:[1025,1322], high:[1025,1232], contour:[1025,1330] };
  const LAYERS = ['lip','shadow','blush','high','contour'];
  const TKEYS = ['x','y','s','sx','sy','rot'];
  const zeroT = ()=>({x:0,y:0,s:1,sx:1,sy:1,rot:0});

  const PRESETS = {
    default:  {label:'官方初始淡妆', lip:['#e2a39f',.23,.22], shadow:['#8a5c50',.16,.92], blush:['#d98f86',.05,1], high:['#ffe6d4',.04], contour:['#7a5a4a',.04]},
    nude:     {label:'清透裸妆', lip:['#b86b60',.34,.28], shadow:['#8a5a48',.22,1.0], blush:['#d98a7a',.26,1.0], high:['#ffe8d4',.28], contour:['#7a513f',.16]},
    cool:     {label:'冷调高街', lip:['#8f3f4a',.58,.2], shadow:['#5c4a63',.55,1.15], blush:['#b06a7a',.18,1.05], high:['#e6e6ff',.42], contour:['#4a3a44',.44]},
    bronze:   {label:'暖阳古铜', lip:['#a35a44',.48,.25], shadow:['#8a4f2c',.48,1.2], blush:['#c96a45',.52,1.15], high:['#ffd9a0',.46], contour:['#5e3a25',.52]},
    smoky:    {label:'暗夜烟熏', lip:['#5e2634',.82,.25], shadow:['#2e2228',.86,1.32], blush:['#8f4a55',.22,1.0], high:['#d7c6d8',.26], contour:['#2f2228',.64]},
    stage:    {label:'舞台浓妆', lip:['#8a1f2d',.92,.80], shadow:['#3b1d3f',.9,1.25], blush:['#d4566a',.54,1.1], high:['#fff0d8',.66], contour:['#3a2229',.58]}
  };
  const SW = {
    lip:['#e7a6a3','#f0b7b0','#d98f8a','#8a4c45','#b86b60','#a35a44','#8f3f4a','#8a1f2d','#5e2634','#c4756b','#7a3f3a'],
    shadow:['#7d4638','#8a5a48','#5c4a63','#8a4f2c','#2e2228','#3b1d3f','#9c5f52','#4b3a33'],
    blush:['#c2695e','#d98a7a','#c96a45','#d4566a','#b06a7a','#e0a090'],
    high:['#ffe2c8','#ffe8d4','#ffd9a0','#e6e6ff','#fff0d8'],
    contour:['#6e4838','#7a513f','#4a3a44','#5e3a25','#2f2228','#3a2229']
  };

  const S = {
    tab:'makeup', preset:'default',
    lip:{c:'#e2a39f', a:.23, g:.22, ...zeroT()},
    shadow:{c:'#8a5c50', a:.16, sp:.92, ...zeroT()},
    blush:{c:'#d98f86', a:.05, sp:1, ...zeroT()},
    high:{c:'#ffe6d4', a:.04, ...zeroT()},
    contour:{c:'#7a5a4a', a:.04, ...zeroT()},
    tPlace:'cheekL', tSize:.042, tRot:0, tOp:1, tTx:0, tTy:0, tFlip:false, tOn:false, tPickMode:false
  };
  window.__studioState = S;
  window.__studioReady = false;

  /* ---------- helpers ---------- */
  const el = (h)=>{ const d=document.createElement('div'); d.innerHTML=h.trim(); return d.firstElementChild; };
  function swatchRow(kind){ return '<div class="swatches" data-sw="'+kind+'">' + SW[kind].map(c=>'<button class="sw" data-c="'+c+'" style="background:'+c+'" title="'+c+'"></button>').join('') + '</div>'; }
  function sliderRow(kind, label, min, max, step){ return '<div class="row"><label>'+label+'</label><input type="range" data-r="'+kind+'" min="'+min+'" max="'+max+'" step="'+step+'"><output></output></div>'; }
  function advBox(k){
    return '<div class="adv" data-advbox="'+k+'" hidden>' +
      '<div class="adv-title">图层位置 / 形状 <span>捏脸后对不准？在这里手动兜底</span></div>' +
      sliderRow(k+'.x','左右位置',-140,140,1) + sliderRow(k+'.y','上下位置',-140,140,1) +
      sliderRow(k+'.s','整体大小',.4,2.0,.01) + sliderRow(k+'.sx','水平拉伸',.4,2.0,.01) + sliderRow(k+'.sy','垂直拉伸',.4,2.0,.01) +
      sliderRow(k+'.rot','旋转角度',-60,60,1) +
      '<div class="btnrow"><button class="linkbtn" data-resetlayer="'+k+'">↺ 只复位本层位置/大小</button></div></div>';
  }
  const panel = el(`
  <aside id="studioPanel">
    <div class="sp-head">
      <div class="brand">巳泷酒馆<i>·</i>官方角色工坊</div>
      <div class="sub">LINGCHAT 757 · OFFICIAL STUDIO</div><span class="dot"></span>
    </div>
    <div class="sp-tabs"><button data-tab="makeup" class="on">妆 容</button><button data-tab="tattoo">纹 身</button></div>
    <div class="sp-body">
      <div class="sp-pane on" id="paneMakeup">
        <div class="group">
          <div class="g-title"><b>妆容预设</b><em>默认 = 当前已确认妆容</em></div>
          <div class="chips" id="presetChips">${Object.keys(PRESETS).map(k=>'<button class="chip'+(k==='default'?' on':'')+'" data-preset="'+k+'">'+PRESETS[k].label+'</button>').join('')}</div>
        </div>
        <div class="group">
          <div class="g-title"><b>唇色</b><span class="gt-r"><em>唇妆覆盖率</em><button class="advbtn" data-adv="lip">位置/形状 ▾</button></span></div>
          <div class="row cw"><label>颜色</label><input type="color" data-c="lip">${swatchRow('lip')}</div>
          ${sliderRow('lip.a','浓度',0,1,.01)}
          ${sliderRow('lip.g','微光泽',0,1,.01)}
          ${advBox('lip')}
        </div>
        <div class="group">
          <div class="g-title"><b>眼影</b><span class="gt-r"><em>眼窝晕染 + 眼尾加深</em><button class="advbtn" data-adv="shadow">位置/形状 ▾</button></span></div>
          <div class="row cw"><label>颜色</label><input type="color" data-c="shadow">${swatchRow('shadow')}</div>
          ${sliderRow('shadow.a','浓度',0,1,.01)}
          ${sliderRow('shadow.sp','范围',.5,1.6,.01)}
          ${advBox('shadow')}
        </div>
        <div class="group">
          <div class="g-title"><b>腮红</b><span class="gt-r"><em>双颊气色</em><button class="advbtn" data-adv="blush">位置/形状 ▾</button></span></div>
          <div class="row cw"><label>颜色</label><input type="color" data-c="blush">${swatchRow('blush')}</div>
          ${sliderRow('blush.a','浓度',0,1,.01)}
          ${sliderRow('blush.sp','范围',.5,1.6,.01)}
          ${advBox('blush')}
        </div>
        <div class="group">
          <div class="g-title"><b>高光</b><span class="gt-r"><em>鼻梁 · 颧骨 · 眉骨 · 鼻尖</em><button class="advbtn" data-adv="high">位置/形状 ▾</button></span></div>
          <div class="row cw"><label>颜色</label><input type="color" data-c="high">${swatchRow('high')}</div>
          ${sliderRow('high.a','强度',0,1,.01)}
          ${advBox('high')}
        </div>
        <div class="group">
          <div class="g-title"><b>阴影修容</b><span class="gt-r"><em>鼻侧 · 颧下 · 下颌线</em><button class="advbtn" data-adv="contour">位置/形状 ▾</button></span></div>
          <div class="row cw"><label>颜色</label><input type="color" data-c="contour">${swatchRow('contour')}</div>
          ${sliderRow('contour.a','强度',0,1,.01)}
          ${advBox('contour')}
        </div>
        <div class="group">
          <div class="btnrow"><button class="btn" id="mkZero">全部归零（裸肤）</button><button class="btn solid" id="mkDefault">恢复默认妆</button></div>
          <div class="hint">每层都能单独调位置 / 大小 / 拉伸 / 旋转：先捏脸，再用「位置/形状」把唇妆、眼影、腮红、高光、阴影对齐到新五官上。</div>
        </div>
      </div>
      <div class="sp-pane" id="paneTattoo">
        <div class="group">
          <div class="g-title"><b>纹身贴图</b><em>需透明底 PNG</em></div>
          <label class="upzone" for="tattooFile"><div class="thumb" id="tattooThumb">＋</div><div><b>上传透明底 PNG</b><span>上传后点「自由部位」，可在全身皮肤任意位置贴附</span></div></label>
          <input type="file" id="tattooFile" accept="image/png,image/webp" hidden>
          <div class="btnrow"><button class="btn" id="tattooSample">载入示例图案</button><button class="btn danger" id="tattooClear">移除纹身</button></div>
        </div>
        <div class="group">
          <div class="g-title"><b>自由贴附</b><em>全身任意皮肤位置</em></div>
          <button class="btn solid wide" id="tattooPick">🎯 开启自由贴附（点击身体任意部位）</button>
          <div class="hint" id="pickHint">开启后直接用鼠标或手指点人物身上任意位置，纹身会贴在皮肤表面；按住拖动可以沿着皮肤滑到别处，并自动跟随该部位骨骼动画。</div>
        </div>
        <div class="group">
          <div class="g-title"><b>快速部位</b><em>也可以直接点选</em></div>
          <div class="place-grid" id="placeGrid">
            <button class="chip" data-place="free">自由部位</button>
            <button class="chip" data-place="chest">胸口</button><button class="chip" data-place="neck">脖颈</button>
            <button class="chip on" data-place="cheekL">左脸颊</button><button class="chip" data-place="cheekR">右脸颊</button>
            <button class="chip" data-place="armL">左上臂</button><button class="chip" data-place="armR">右上臂</button>
            <button class="chip" data-place="handL">左手背</button><button class="chip" data-place="handR">右手背</button>
            <button class="chip" data-place="thighL">左大腿</button><button class="chip" data-place="thighR">右大腿</button><button class="chip" data-place="back">后背</button>
          </div>
        </div>
        <div class="group">
          <div class="g-title"><b>自由调整</b><em>实时生效</em></div>
          ${sliderRow('tSize','大小',.02,.40,.005)}
          ${sliderRow('tRot','旋转',-180,180,1)}
          ${sliderRow('tOp','不透明度',.1,1,.01)}
          ${sliderRow('tTx','水平微调',-.10,.10,.001)}
          ${sliderRow('tTy','垂直微调',-.10,.10,.001)}
          <label class="chk"><input type="checkbox" id="tFlip"> 水平翻转</label>
          <div class="hint">已贴到皮肤上的纹身可以直接按住拖动；换预设部位会切到推荐位置，自由贴附则会保留你点的那块皮肤。</div>
        </div>
      </div>
    </div>
    <div class="sp-foot"><span class="live"><i></i>实时 WEBGL 渲染</span><span>官方模型 · v3.2</span></div>
  </aside>`);
  document.body.appendChild(panel);
  if (Q.get('ui')==='0') panel.classList.add('hidden');

  /* ---------- 妆容绘制（基础 = 去妆皮肤，默认叠回当前妆） ---------- */
  let baseCanvas, baseCtx, rtCanvas, rctx, rtTex, lipMask, lipCache = {}, baseReady = false;
  function rgba(hex,a){ const n=parseInt(hex.slice(1),16); return 'rgba('+((n>>16)&255)+','+((n>>8)&255)+','+(n&255)+','+a+')'; }
  function softEllipse(ctx,cx,cy,rx,ry,rot,hex,a,peak=.85){
    if(a<=0.001) return;
    ctx.save(); ctx.translate(cx,cy); ctx.rotate(rot||0); ctx.scale(1, ry/rx);
    const g=ctx.createRadialGradient(0,0,0,0,0,rx);
    g.addColorStop(0,rgba(hex,a)); g.addColorStop(peak,rgba(hex,a*.72)); g.addColorStop(1,rgba(hex,0));
    ctx.fillStyle=g; ctx.beginPath(); ctx.arc(0,0,rx,0,Math.PI*2); ctx.fill(); ctx.restore();
  }
  function layerT(ctx,k,fn){
    const L=S[k], a=ANCHOR[k];
    ctx.save();
    ctx.translate(a[0]+L.x, a[1]+L.y);
    ctx.rotate(L.rot*Math.PI/180);
    ctx.scale(L.s*L.sx, L.s*L.sy);
    ctx.translate(-a[0], -a[1]);
    fn();
    ctx.restore();
  }
  function drawMakeup(){
    if(!baseReady) return;
    rctx.globalAlpha=1; rctx.globalCompositeOperation='source-over';
    rctx.drawImage(baseCanvas, FM,0,FW,2048, FM,0,FW,2048);
    rctx.save(); rctx.translate(FM,0);

    // 1) 腮红
    const b=S.blush; if(b.a>0.001) layerT(rctx,'blush',()=>{
      const r=b.sp;
      softEllipse(rctx,cheekL[0],cheekL[1],132*r,86*r,-0.12,b.c,b.a*.52,0.55);
      softEllipse(rctx,cheekR[0],cheekR[1],132*r,86*r, 0.12,b.c,b.a*.52,0.55);
      softEllipse(rctx,1026,1292,30*r,19*r,0,b.c,b.a*.22,0.5);
    });
    // 2) 眼影
    const sh=S.shadow; if(sh.a>0.001) layerT(rctx,'shadow',()=>{
      const sp=sh.sp;
      [[EYE_L[0],EYE_L[1],-1],[EYE_R[0],EYE_R[1],1]].forEach(([x,y,side])=>{
        softEllipse(rctx,x-side*6,y-4,142*sp,64*sp,side*0.14,sh.c,sh.a*.62,0.5);
        softEllipse(rctx,x+side*52,y-10,74*sp,38*sp,side*0.30,sh.c,sh.a*.52,0.5);
        softEllipse(rctx,x-side*4,y+34,104*sp,22*sp,side*0.06,sh.c,sh.a*.42,0.5);
        softEllipse(rctx,x+side*10,y-46,86*sp,20*sp,side*0.1,sh.c,sh.a*.25,0.5);
      });
    });
    // 3) 唇色（唇部蒙版，保留唇纹）
    const lp=S.lip; if(lp.a>0.001 && lipMask) layerT(rctx,'lip',()=>{
      let tint=lipCache[lp.c];
      if(!tint){ tint=document.createElement('canvas'); tint.width=lipMask.width; tint.height=lipMask.height; const tc=tint.getContext('2d');
        tc.fillStyle=lp.c; tc.fillRect(0,0,tint.width,tint.height); tc.globalCompositeOperation='destination-in'; tc.drawImage(lipMask,0,0); lipCache[lp.c]=tint; }
      // v8：唇部蒙版按 0.86 内收并居中到唇形，只涂在嘴唇上，不溢出唇缘
      rctx.save(); rctx.beginPath(); rctx.ellipse(1026,1361,132,54,0,0,Math.PI*2); rctx.clip();
      rctx.globalAlpha=lp.a; rctx.drawImage(tint, 909,1291,241,146); rctx.globalAlpha=1; rctx.restore();
      if(lp.g>0.01){ rctx.save(); rctx.globalCompositeOperation='screen';
        softEllipse(rctx,1026,1372,38,9,-0.04,'#ffe6de',lp.g*.55,0.4);
        softEllipse(rctx,1026,1348,28,5,0,'#ffe6de',lp.g*.28,0.3);
        rctx.restore(); }
    });
    // 4) 阴影修容
    const ct=S.contour; if(ct.a>0.001) layerT(rctx,'contour',()=>{
      rctx.save(); rctx.globalCompositeOperation='multiply';
      softEllipse(rctx,1026-33,1220,15,86,-0.03,ct.c,ct.a*.62,0.55);
      softEllipse(rctx,1026+33,1220,15,86, 0.03,ct.c,ct.a*.62,0.55);
      softEllipse(rctx,708,1388,126,34, 0.52,ct.c,ct.a*.55,0.5);
      softEllipse(rctx,1344,1388,126,34,-0.52,ct.c,ct.a*.55,0.5);
      softEllipse(rctx,842,1640,112,34, 0.32,ct.c,ct.a*.48,0.5);
      softEllipse(rctx,1210,1640,112,34,-0.32,ct.c,ct.a*.48,0.5);
      softEllipse(rctx,1026,1692,118,20,0,ct.c,ct.a*.30,0.5);
      softEllipse(rctx,672,1000,46,96, 0.12,ct.c,ct.a*.42,0.55);
      softEllipse(rctx,1380,1000,46,96,-0.12,ct.c,ct.a*.42,0.55);
      rctx.restore();
    });
    // 5) 高光
    const hi=S.high; if(hi.a>0.001) layerT(rctx,'high',()=>{
      rctx.save(); rctx.globalCompositeOperation='screen';
      softEllipse(rctx,1026,1212,13,82,0,hi.c,hi.a*.62,0.45);
      softEllipse(rctx,1026,1286,23,16,0,hi.c,hi.a*.55,0.45);
      softEllipse(rctx,790,1198,92,28,-0.22,hi.c,hi.a*.48,0.45);
      softEllipse(rctx,1262,1198,92,28, 0.22,hi.c,hi.a*.48,0.45);
      softEllipse(rctx,884,980,66,13,-0.10,hi.c,hi.a*.32,0.4);
      softEllipse(rctx,1168,980,66,13,0.10,hi.c,hi.a*.32,0.4);
      softEllipse(rctx,1026,1326,26,9,0,hi.c,hi.a*.36,0.4);
      softEllipse(rctx,1026,1432,34,10,0,hi.c,hi.a*.24,0.4);
      rctx.restore();
    });
    rctx.restore();
    if(rtTex){ rtTex.needsUpdate=true; }
  }

  /* ---------- 贴图 / 材质接管 ---------- */
  function boot(){
    if(!window.__skinTex || !window.__body){ return setTimeout(boot,180); }
    const img=window.__skinTex.image;
    if(!img){ return setTimeout(boot,180); }
    const waitImg=()=>{
      if(!img.complete || !img.naturalWidth){ return setTimeout(waitImg,120); }
      baseCanvas=document.createElement('canvas'); baseCanvas.width=6144; baseCanvas.height=2048;
      baseCtx=baseCanvas.getContext('2d'); baseCtx.drawImage(img,0,0,6144,2048);
      rtCanvas=document.createElement('canvas'); rtCanvas.width=6144; rtCanvas.height=2048;
      rctx=rtCanvas.getContext('2d'); rctx.drawImage(baseCanvas,0,0);
      rtTex=new T.CanvasTexture(rtCanvas); rtTex.encoding=T.sRGBEncoding; rtTex.anisotropy=8; rtTex.flipY=false;
      rtTex.wrapS=rtTex.wrapT=T.RepeatWrapping; rtTex.repeat.set(1/3,1); rtTex.offset.set(0,0);
      window.__body.scene.traverse(o=>{ if(!o.isMesh) return; const ms=Array.isArray(o.material)?o.material:[o.material];
        ms.forEach(m=>{ if(m && m.name==='皮肤'){ m.map=rtTex; m.needsUpdate=true; } }); });
      window.__skinTex=rtTex;
      lipMask=new Image(); lipMask.onload=()=>{ baseReady=true; drawMakeup(); window.__studioReady=true; };
      lipMask.onerror=()=>{ baseReady=true; window.__studioReady=true; };
      lipMask.src='models/official/tex/makeup_lip_mask.png';
    };
    // 等官方皮肤图加载完成后，再换成去妆底图 + 实时妆容层
    const baseImg=new Image(); baseImg.onload=()=>{ img.src=''; window.__skinTex.image=img; // keep original reference; replace below via canvas
      // 直接用去妆图重画底图，再接管材质
      if(baseCanvas){ baseCtx.clearRect(0,0,6144,2048); baseCtx.drawImage(baseImg,0,0,6144,2048); rctx.clearRect(0,0,6144,2048); rctx.drawImage(baseCanvas,0,0); if(rtTex) rtTex.needsUpdate=true; drawMakeup(); }
      else { img.src='models/official/tex/skin_cool_plain.png'; img.onload=waitImg; }
    };
    baseImg.src='models/official/tex/skin_cool_plain.png';
  }

  /* ---------- UI 同步 ---------- */
  function fmt(k,v){
    if(k.endsWith('.x')||k.endsWith('.y')) return (v*0.1).toFixed(1)+'mm';
    if(k.endsWith('.s')||k.endsWith('.sx')||k.endsWith('.sy')) return Math.round(v*100)+'%';
    if(k.endsWith('.rot')) return Math.round(v)+'°';
    if(k.endsWith('.sp')) return (+v).toFixed(2)+'×';
    if(k==='tSize') return Math.round(v*100)+'cm';
    if(k==='tRot') return Math.round(v)+'°';
    if(k==='tTx'||k==='tTy') return Math.round(v*1000)+'mm';
    return Math.round(v*100)+'%';
  }
  function syncUI(){
    panel.querySelectorAll('[data-preset]').forEach(b=>b.classList.toggle('on', b.dataset.preset===S.preset));
    LAYERS.forEach(k=>{
      const ci=panel.querySelector('input[type=color][data-c="'+k+'"]'); if(ci) ci.value=S[k].c;
      panel.querySelectorAll('[data-sw="'+k+'"] .sw').forEach(b=>b.classList.toggle('on', b.dataset.c.toLowerCase()===S[k].c.toLowerCase()));
    });
    panel.querySelectorAll('input[type=range][data-r]').forEach(r=>{
      const k=r.dataset.r; let val;
      if(k.includes('.')){ const [a,b]=k.split('.'); val=S[a][b]; } else val=S[k];
      if(val===undefined) return;
      r.value=val; const o=r.parentElement.querySelector('output'); if(o) o.textContent=fmt(k, parseFloat(val));
    });
    panel.querySelectorAll('[data-advbox]').forEach(box=>{ const k=box.dataset.advbox;
      panel.querySelectorAll('[data-resetlayer]').forEach(x=>{ if(x.dataset.resetlayer===k){} });
    });
    const fl=panel.querySelector('#tFlip'); if(fl) fl.checked=S.tFlip;
    panel.querySelectorAll('[data-place]').forEach(b=>b.classList.toggle('on', b.dataset.place===S.tPlace || (b.dataset.place==='free' && S.tPickMode)));
    const pk=panel.querySelector('#tattooPick'); if(pk){ pk.textContent = S.tPickMode ? '🎯 自由贴附中 · 点此关闭' : '🎯 开启自由贴附（点击身体任意部位）'; }
    renderer.domElement.style.cursor = S.tPickMode ? 'crosshair' : '';
  }
  function reqDraw(){ drawMakeup(); }
  function resetLayer(k){ Object.assign(S[k], zeroT()); S.preset='custom'; syncUI(); reqDraw(); }
  function applyPreset(k){
    const p=PRESETS[k]; if(!p) return; S.preset=k;
    LAYERS.forEach(l=>{ Object.assign(S[l], zeroT()); });
    S.lip.c=p.lip[0]; S.lip.a=p.lip[1]; S.lip.g=p.lip[2];
    S.shadow.c=p.shadow[0]; S.shadow.a=p.shadow[1]; S.shadow.sp=p.shadow[2];
    S.blush.c=p.blush[0]; S.blush.a=p.blush[1]; S.blush.sp=p.blush[2];
    S.high.c=p.high[0]; S.high.a=p.high[1];
    S.contour.c=p.contour[0]; S.contour.a=p.contour[1];
    syncUI(); reqDraw();
  }

  /* ---------- 纹身：透明 PNG，自由贴附在全身任意皮肤表面 ---------- */
  const ANCH = {
    chest:  {bone:'spine_03', target:[0,1.335], dir:[0,0,-1], size:.15},
    neck:   {bone:'neck_01',  target:[0.018,1.53], dir:[0,0,-1], size:.065},
    cheekL: {bone:'head',     target:[0.027,1.672], dir:[0,0,-1], size:.042},
    cheekR: {bone:'head',     target:[-0.027,1.672], dir:[0,0,-1], size:.042},
    armL:   {bone:'upperarm_l', target:[1,1.34,-0.015], dir:[-1,0,0], size:.12},
    armR:   {bone:'upperarm_r', target:[-1,1.34,-0.015], dir:[1,0,0], size:.12},
    handL:  {bone:'hand_l',   target:[0.242,0.95], dir:[0,0,-1], size:.055},
    handR:  {bone:'hand_r',   target:[-0.242,0.95], dir:[0,0,-1], size:.055},
    thighL: {bone:'thigh_l',  target:[0.10,0.80], dir:[0,0,-1], size:.14},
    thighR: {bone:'thigh_r',  target:[-0.10,0.80], dir:[0,0,-1], size:.14},
    back:   {bone:'spine_03', target:[0,1.335], dir:[0,0,1], size:.20}
  };
  const BONE_LIST = ['head','neck_01','spine_03','spine_02','spine_01','pelvis','upperarm_l','upperarm_r','lowerarm_l','lowerarm_r','hand_l','hand_r','forearm_l','forearm_r','thigh_l','thigh_r','calf_l','calf_r','foot_l','foot_r'];
  let tattooMesh=null, tattooMat=null, tattooAspect=1, freeAnchor=null; // {boneName, point:Vector3, normal:Vector3}
  let dragging=false;
  function bodyMeshes(){ const a=[]; if(window.__body && window.__body.scene) window.__body.scene.traverse(o=>{ if(o.isMesh && o.geometry) a.push(o); }); return a; }
  function nearestBoneName(p){
    let best=null, bd=1e9; const v=new T.Vector3();
    BONE_LIST.forEach(n=>{ const b=window.__body.scene.getObjectByName(n); if(!b) return; b.getWorldPosition(v); const d=v.distanceToSquared(p); if(d<bd){ bd=d; best=n; } });
    return best||'head';
  }
  function clearTattoo(){
    if(tattooMesh){ if(tattooMesh.parent) tattooMesh.parent.remove(tattooMesh); tattooMesh.geometry.dispose(); tattooMesh=null; }
    if(tattooMat){ if(tattooMat.map) tattooMat.map.dispose(); tattooMat.dispose(); tattooMat=null; }
    S.tOn=false; S.tPickMode=false; freeAnchor=null; const th=panel.querySelector('#tattooThumb'); if(th) th.innerHTML='＋';
    const tb=panel.querySelector('#tattooFile'); if(tb) tb.value='';
    window.__tattooLoaded=false; syncUI();
  }
  function loadTattoo(src){
    const img=new Image(); img.crossOrigin='anonymous';
    img.onload=()=>{
      if(tattooMesh){ if(tattooMesh.parent) tattooMesh.parent.remove(tattooMesh); tattooMesh.geometry.dispose(); }
      if(tattooMat){ if(tattooMat.map) tattooMat.map.dispose(); tattooMat.dispose(); }
      tattooAspect=(img.naturalWidth||img.width)/(img.naturalHeight||img.height)||1;
      const tex=new T.Texture(img); tex.encoding=T.sRGBEncoding; tex.needsUpdate=true; tex.anisotropy=8;
      tex.wrapS=T.RepeatWrapping; tex.repeat.x=S.tFlip?-1:1; tex.offset.x=S.tFlip?1:0;
      tattooMat=new T.MeshStandardMaterial({map:tex, transparent:true, alphaTest:0.008, roughness:.78, metalness:0, side:T.DoubleSide, depthWrite:false, polygonOffset:true, polygonOffsetFactor:-6, polygonOffsetUnits:-6});
      tattooMesh=new T.Mesh(new T.PlaneGeometry(tattooAspect,1), tattooMat); tattooMesh.renderOrder=5; tattooMesh.frustumCulled=false;
      S.tOn=true; window.__tattooLoaded=true;
      const th=panel.querySelector('#tattooThumb'); if(th){ th.innerHTML=''; const t2=document.createElement('img'); t2.src=src; th.appendChild(t2); }
      if(S.tPlace==='free' && !freeAnchor){ S.tPlace='cheekL'; }
      const a=ANCH[S.tPlace]||ANCH.cheekL; S.tSize=a.size; S.tTx=0; S.tTy=0; S.tRot=0; syncUI();
      attachTattoo();
    };
    img.src=src;
  }
  function applyAnchor(anchor){
    if(!tattooMesh || !anchor) return;
    if(tattooMesh.parent){ scene.attach(tattooMesh); }
    const bone=window.__body.scene.getObjectByName(anchor.boneName) || window.__body.scene.getObjectByName('spine_03');
    const n=anchor.normal.clone().normalize();
    const quat=new T.Quaternion().setFromUnitVectors(new T.Vector3(0,0,1), n);
    quat.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(0,0,1), S.tRot*Math.PI/180));
    const lx=new T.Vector3(1,0,0).applyQuaternion(quat), ly=new T.Vector3(0,1,0).applyQuaternion(quat);
    const pos=anchor.point.clone().addScaledVector(n,0.004).addScaledVector(lx,S.tTx).addScaledVector(ly,S.tTy);
    tattooMesh.position.copy(pos); tattooMesh.quaternion.copy(quat); tattooMesh.scale.setScalar(S.tSize); tattooMesh.visible=true;
    tattooMesh.updateMatrixWorld(true);
    bone.attach(tattooMesh);
    window.__tattooMesh=tattooMesh; window.__tattooBone=bone;
    window.__tattooPlace=S.tPlace; window.__tattooBoneName=anchor.boneName; window.__tattooHit=true;
  }
  function attachTattoo(){
    if(!tattooMesh || !window.__body || !window.__body.scene){ return; }
    window.__body.scene.updateMatrixWorld(true);
    if(S.tPlace==='free'){
      if(freeAnchor){ applyAnchor(freeAnchor); }
      return;
    }
    const a=ANCH[S.tPlace]; if(!a) return;
    const meshes=bodyMeshes(); const ray=new T.Raycaster();
    const dirv=new T.Vector3(a.dir[0],a.dir[1],a.dir[2]).normalize();
    const origin=new T.Vector3(a.target[0],a.target[1],a.target[2]||0).addScaledVector(dirv,-1.2);
    ray.set(origin,dirv);
    const hit=ray.intersectObjects(meshes,false)[0];
    if(hit && hit.face){
      const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
      applyAnchor({boneName:a.bone, point:hit.point.clone(), normal:n});
    } else {
      applyAnchor({boneName:a.bone, point:new T.Vector3(a.target[0],a.target[1],0.08), normal:new T.Vector3(0,0,1)});
    }
  }
  function refreshTattoo(){ attachTattoo(); }
  function ndcRay(ev){
    const rect=renderer.domElement.getBoundingClientRect();
    const nx=((ev.clientX-rect.left)/rect.width)*2-1, ny=-(((ev.clientY-rect.top)/rect.height)*2-1);
    const ray=new T.Raycaster(); ray.setFromCamera({x:nx,y:ny}, cam);
    return ray;
  }
  function pickBody(ev){
    const ray=ndcRay(ev); const hits=ray.intersectObjects(bodyMeshes(),false).filter(h=>h.face);
    return hits[0]||null;
  }
  function anchorFromHit(hit){
    const n=hit.face.normal.clone().transformDirection(hit.object.matrixWorld).normalize();
    return {boneName:nearestBoneName(hit.point), point:hit.point.clone(), normal:n};
  }
  function setFreeFromHit(hit){
    freeAnchor=anchorFromHit(hit); S.tPlace='free'; S.tPickMode=true; S.tOn=true;
    applyAnchor(freeAnchor); syncUI();
    window.__freeAnchor=freeAnchor;
  }
  function bindCanvasDrag(){
    const cv=renderer.domElement;
    cv.addEventListener('pointerdown', ev=>{
      if(!tattooMesh) return;
      const ray=ndcRay(ev);
      const th=ray.intersectObject(tattooMesh,false)[0];
      if(S.tPickMode){
        const hit=pickBody(ev);
        if(hit){ dragging=true; try{ cv.setPointerCapture(ev.pointerId); }catch(e){} setFreeFromHit(hit); ev.preventDefault(); }
        else if(th){ dragging=true; try{ cv.setPointerCapture(ev.pointerId); }catch(e){} ev.preventDefault(); }
        return;
      }
      if(th){ // 直接拖已贴上的纹身
        const v=new T.Vector3(); tattooMesh.getWorldPosition(v);
        const nrm=new T.Vector3(0,0,1).applyQuaternion(tattooMesh.getWorldQuaternion(new T.Quaternion())).normalize();
        freeAnchor={boneName:nearestBoneName(v), point:v, normal:nrm}; S.tPlace='free'; dragging=true;
        try{ cv.setPointerCapture(ev.pointerId); }catch(e){} ev.preventDefault(); syncUI();
      }
    });
    cv.addEventListener('pointermove', ev=>{
      if(!dragging || !tattooMesh) return;
      const hit=pickBody(ev);
      if(hit){ setFreeFromHit(hit); ev.preventDefault(); }
    });
    const end=(ev)=>{ if(dragging){ dragging=false; try{ cv.releasePointerCapture(ev.pointerId); }catch(e){} } };
    cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  }

  /* ---------- 事件绑定 ---------- */
  function bind(){
    panel.querySelectorAll('.sp-tabs button').forEach(b=>b.onclick=()=>{
      S.tab=b.dataset.tab; panel.querySelectorAll('.sp-tabs button').forEach(x=>x.classList.toggle('on',x===b));
      panel.querySelector('#paneMakeup').classList.toggle('on',S.tab==='makeup');
      panel.querySelector('#paneTattoo').classList.toggle('on',S.tab==='tattoo');
    });
    panel.querySelectorAll('[data-preset]').forEach(b=>b.onclick=()=>applyPreset(b.dataset.preset));
    LAYERS.forEach(k=>{
      panel.querySelector('input[type=color][data-c="'+k+'"]').oninput=e=>{ S[k].c=e.target.value; S.preset='custom'; syncUI(); reqDraw(); };
      panel.querySelectorAll('[data-sw="'+k+'"] .sw').forEach(sw=>sw.onclick=()=>{ S[k].c=sw.dataset.c;
        if(k==='lip'&&S.lip.a<0.05) S.lip.a=0.55; if(k==='shadow'&&S.shadow.a<0.05) S.shadow.a=0.55; if(k==='blush'&&S.blush.a<0.05) S.blush.a=0.45; if(k==='high'&&S.high.a<0.05) S.high.a=0.5; if(k==='contour'&&S.contour.a<0.05) S.contour.a=0.5;
        S.preset='custom'; syncUI(); reqDraw(); });
    });
    // 每个图层的「位置/形状」折叠面板
    panel.querySelectorAll('.advbtn').forEach(btn=>btn.onclick=()=>{
      const k=btn.dataset.adv, box=panel.querySelector('[data-advbox="'+k+'"]'); const open=!box.hasAttribute('hidden');
      panel.querySelectorAll('[data-advbox]').forEach(b=>b.setAttribute('hidden','')); panel.querySelectorAll('.advbtn').forEach(b=>{ b.textContent='位置/形状 ▾'; });
      if(!open){ box.removeAttribute('hidden'); btn.textContent='收起 ▴'; }
    });
    panel.querySelectorAll('[data-resetlayer]').forEach(btn=>btn.onclick=()=>resetLayer(btn.dataset.resetlayer));
    // 所有滑块
    panel.querySelectorAll('input[type=range][data-r]').forEach(r=>r.oninput=()=>{
      const k=r.dataset.r, v=parseFloat(r.value);
      if(k.includes('.')){ const [a,b]=k.split('.'); S[a][b]=v; } else S[k]=v;
      if(k[0]==='t'){ refreshTattoo(); syncUI(); return; }
      S.preset='custom'; syncUI(); reqDraw();
    });
    panel.querySelector('#mkZero').onclick=()=>{ S.preset='custom'; LAYERS.forEach(k=>{ S[k].a=0; Object.assign(S[k],zeroT()); }); S.lip.g=0; syncUI(); reqDraw(); };
    panel.querySelector('#mkDefault').onclick=()=>{ applyPreset('default'); };
    panel.querySelector('#tattooFile').onchange=e=>{ const f=e.target.files&&e.target.files[0]; if(!f) return; const rd=new FileReader(); rd.onload=()=>loadTattoo(rd.result); rd.readAsDataURL(f); };
    panel.querySelector('#tattooSample').onclick=()=>loadTattoo('models/official/tex/tattoo_sample.png');
    panel.querySelector('#tattooClear').onclick=()=>clearTattoo();
    panel.querySelector('#tattooPick').onclick=()=>{ if(!tattooMesh){ panel.querySelector('#tattooFile').click(); return; } S.tPickMode=!S.tPickMode; syncUI(); };
    panel.querySelectorAll('[data-place]').forEach(b=>b.onclick=()=>{
      const pl=b.dataset.place;
      if(pl==='free'){ if(!tattooMesh) return; S.tPickMode=true; syncUI(); const hint=panel.querySelector('#pickHint'); if(hint) hint.textContent='已开启自由贴附：点人物身上任意皮肤位置放置纹身；按住拖动可沿着皮肤移动。'; return; }
      S.tPickMode=false; S.tPlace=pl; S.tTx=0; S.tTy=0; S.tRot=0; S.tSize=ANCH[pl].size; syncUI(); if(tattooMesh) attachTattoo();
    });
    panel.querySelector('#tFlip').onchange=e=>{ S.tFlip=e.target.checked; if(tattooMat&&tattooMat.map){ const t=tattooMat.map; t.wrapS=T.RepeatWrapping; t.repeat.x=S.tFlip?-1:1; t.offset.x=S.tFlip?1:0; t.needsUpdate=true; } };
  }

  window.__applyMakeupPreset=applyPreset; window.__loadTattoo=loadTattoo; window.__clearTattoo=clearTattoo; window.__drawMakeup=drawMakeup; window.__refreshTattoo=refreshTattoo;
  window.__getFreeAnchor=()=>freeAnchor;
  window.__studioProject=(x,y,z)=>{ const v=new T.Vector3(x,y,z).project(cam); return [(v.x*0.5+0.5)*innerWidth,(-v.y*0.5+0.5)*innerHeight]; };
  window.__studioPickWorld=(x,y,z)=>{ // 测试辅助：从人物正前方屏幕投影处取身体点
    const sv=new T.Vector3(x,y,z).project(cam); const rect=renderer.domElement.getBoundingClientRect();
    const ev={clientX:rect.left+(sv.x*0.5+0.5)*rect.width, clientY:rect.top+(-sv.y*0.5+0.5)*rect.height, pointerId:1, preventDefault(){}, };
    const hit=pickBody(ev); if(!hit) return null; setFreeFromHit(hit); return {bone:freeAnchor.boneName, point:freeAnchor.point.toArray()};
  };

  bind(); bindCanvasDrag(); syncUI(); boot();
  window.setStudioView=(mode)=>{
    if(mode==='faceClose'){ cam.fov=17; cam.position.set(0,1.66,0.62); cam.lookAt(0,1.64,0); }
    else if(mode==='portrait'){ cam.fov=23; cam.position.set(0,1.62,1.22); cam.lookAt(-0.075,1.595,0); }
    else if(mode==='portraitC'){ cam.fov=23; cam.position.set(0,1.62,1.22); cam.lookAt(0,1.595,0); }
    else if(mode==='showcase'){ cam.fov=19; cam.position.set(0,1.665,0.98); cam.lookAt(-0.052,1.632,0.02); }
    else if(mode==='bustR'){ cam.fov=25; cam.position.set(0,1.47,1.45); cam.lookAt(-0.08,1.42,0); }
    else if(mode==='bustC'){ cam.fov=25; cam.position.set(0,1.47,1.45); cam.lookAt(0,1.42,0); }
    else if(mode==='torso'){ cam.fov=22; cam.position.set(0,1.36,1.55); cam.lookAt(0,1.30,0); }
    else if(mode==='thigh'){ cam.fov=23; cam.position.set(0,0.95,1.75); cam.lookAt(0,0.86,0); }
    else if(mode==='full'){ cam.fov=24; cam.position.set(0,1.08,2.45); cam.lookAt(0,1.05,0); }
    cam.updateProjectionMatrix();
  };
})();

