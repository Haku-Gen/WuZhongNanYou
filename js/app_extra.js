/* 巳泷酒馆 · 官方角色工坊：动作库播放 / 场景机位 / 截图 / 面板控制 */
(function(){
  const wait=(fn,ms=120)=>new Promise(res=>{ let n=0; const t=setInterval(()=>{ n++; if(fn()||n>ms*8){ clearInterval(t); res(fn()); } },ms); });
  const $=(s,r=document)=>r.querySelector(s), $$=(s,r=document)=>Array.from(r.querySelectorAll(s));
  const isMobile=()=>innerWidth<=900 || innerWidth<innerHeight*.85;

  /* ---------- 顶部快捷栏 ---------- */
  const bar=document.createElement('div'); bar.className='quickbar';
  bar.innerHTML='<button class="qb" data-qv="pano">全景</button><button class="qb" data-qv="hero">人物</button><button class="qb" data-qv="faceClose">脸部</button><button class="qb" data-qv="shot">📷 截图</button><button class="qb ghost" data-qv="panel">收起面板</button>';
  document.body.appendChild(bar);
  const cleanExit=document.createElement('button'); cleanExit.className='qb exit-clean'; cleanExit.textContent='显示面板'; cleanExit.style.display='none'; document.body.appendChild(cleanExit);
  const toast=document.createElement('div'); toast.id='toast'; document.body.appendChild(toast);
  let tt=null; function say(msg){ toast.textContent=msg; toast.classList.add('show'); clearTimeout(tt); tt=setTimeout(()=>toast.classList.remove('show'),1900); }
  window.__toast=say;
  const tag=document.createElement('div'); tag.className='viewtag'; tag.textContent='巳泷酒馆 · 官方客厅 · WEBGL 实时渲染'; document.body.appendChild(tag);

  /* ---------- 视角 ---------- */
  const origSet=window.setStudioView;
  const roomView=(...a)=>{ if(typeof window.__roomView==='function') window.__roomView(...a); };
  window.setStudioView=function(mode){
    EXTRA.view=mode;
    if(mode==='hero'){
      if(isMobile()){ cam.fov=31; cam.position.set(0,1.52,3.15); cam.lookAt(0,1.30,0); }
      else { cam.fov=27; cam.position.set(0.35,1.56,2.72); cam.lookAt(0,1.30,-0.45); }
      cam.updateProjectionMatrix(); return;
    }
    if(mode==='full'){ cam.fov=isMobile()?34:27; cam.position.set(0,1.15,isMobile()?3.75:3.3); cam.lookAt(0,1.02,0); cam.updateProjectionMatrix(); return; }
    if(origSet) origSet(mode);
  };
  let curView='hero';
  function setView(v){
    curView=v; EXTRA.view=v;
    if(v==='hero'||v==='faceClose'||v==='portraitC'||v==='bustC'||v==='showcase'||v==='full'){ window.setStudioView(v); }
    else { roomView(v); }
    $$('.qb[data-qv]').forEach(b=>b.classList.toggle('on',b.dataset.qv===v));
    $$('.scene-grid .chip').forEach(b=>b.classList.toggle('on',b.dataset.view===v));
  }
  window.__setView=setView;

  /* ---------- 扩展到面板 ---------- */
  wait(()=>$('#studioPanel')).then(()=>{
    const panel=$('#studioPanel');
    const tabs=$('.sp-tabs',panel), body=$('.sp-body',panel);
    tabs.insertAdjacentHTML('beforeend','<button data-tab="action">动 作</button><button data-tab="scene">场 景</button>');
    body.insertAdjacentHTML('beforeend',`
      <div class="sp-pane extra-pane" id="paneAction">
        <div class="group">
          <div class="g-title"><b>官方动作库</b><em id="actCount"></em></div>
          <input class="act-search" id="actSearch" placeholder="搜索动作（如：待机 / 叉腰 / 生气 / 眨眼）">
          <div class="chips" id="actCats" style="margin-bottom:6px">
            <button class="chip on" data-cat="all">全部</button><button class="chip" data-cat="待机">待机</button><button class="chip" data-cat="表情">表情</button><button class="chip" data-cat="坐姿">椅/跪</button><button class="chip" data-cat="其他">其他</button>
          </div>
          <div class="act-grid" id="actGrid"></div>
          <div class="act-now"><span>当前：<b id="actNow">待机</b></span><span id="actFrame">—</span></div>
          <div class="act-ctrl">
            <button class="btn solid" id="actPause">⏸ 暂停</button>
            <button class="btn" id="actPrev">◀ 上一个</button>
            <button class="btn" id="actNext">下一个 ▶</button>
          </div>
          <div class="act-ctrl2"><span>速度</span><button class="chip" data-spd=".5">0.5×</button><button class="chip on" data-spd="1">1×</button><button class="chip" data-spd="1.5">1.5×</button><button class="linkbtn" id="actIdle" style="flex:none">回到待机</button></div>
          <div class="scene-note">全部 69 个官方动画文件（69 个 JSON，197 根骨骼同步驱动身体、衬衫、裤装、运动鞋与头发），点选即播；部分动作来自椅/跪姿特写，播放时按原动画帧执行。</div>
        </div>
      </div>
      <div class="sp-pane extra-pane" id="paneScene">
        <div class="group">
          <div class="g-title"><b>客厅机位</b><em>实时切换 · 可继续拖滑杆</em></div>
          <div class="scene-grid" id="sceneGrid">
            <button class="chip" data-view="pano">全景 · 客厅左侧</button>
            <button class="chip" data-view="pano2">反向全景 · 窗景侧</button>
            <button class="chip" data-view="near">人物近景</button>
            <button class="chip" data-view="sofa">沙发茶几特写</button>
            <button class="chip" data-view="tv">电视墙 / PS5</button>
            <button class="chip" data-view="window">夜景窗 / 纱帘</button>
            <button class="chip" data-view="lamp">落地灯角落</button>
            <button class="chip" data-view="door">玄关门 / 落地镜</button>
            <button class="chip" data-view="hero">主视角 · 人物半身</button>
            <button class="chip" data-view="faceClose">脸部特写</button>
            <button class="chip" data-view="full">全身</button>
            <button class="chip" data-view="bustC">胸口半身</button>
          </div>
          <div class="scene-note">场景：按官方《Lingchat / 代号757》客厅资源布局与官方贴图（4K 橡木地板、胡桃木、松枝、夜景城市）在 Three.js 里重建的真 3D 房间，支持实时视差与任意机位。</div>
        </div>
        <div class="group">
          <div class="g-title"><b>人物与画面</b><em>仅影响当前画面</em></div>
          <div class="btnrow">
            <button class="btn" id="btnCharHide">隐藏人物</button>
            <button class="btn" id="btnShot2">📷 保存 PNG</button>
          </div>
          <div class="scene-note">点顶部「收起面板」可得到干净纯场景画面；再点右上角「显示面板」恢复。</div>
        </div>
      </div>`);

    /* tab 切换：兼容妆容/纹身原有绑定 */
    $$('.sp-tabs button',panel).forEach(b=>b.addEventListener('click',()=>{
      const t=b.dataset.tab, extra=(t==='action'||t==='scene');
      $$('.sp-tabs button',panel).forEach(x=>x.classList.toggle('on', x===b));
      $$('.extra-pane',panel).forEach(p=>p.classList.toggle('on', p.id==='pane'+(t[0].toUpperCase()+t.slice(1))));
      if(extra){ $('#paneMakeup',panel).classList.remove('on'); $('#paneTattoo',panel).classList.remove('on'); }
      body.scrollTop=0;
    }));

    /* 场景按钮 */
    $$('#sceneGrid .chip',panel).forEach(b=>b.onclick=()=>{ setView(b.dataset.view); say('已切换：'+b.textContent); });
    let charVisible=true;
    $('#btnCharHide',panel).onclick=()=>{ charVisible=!charVisible; if(charVisible){ window.__roomShowChar&&window.__roomShowChar(); $('#btnCharHide').textContent='隐藏人物'; } else { window.__roomHideChar&&window.__roomHideChar(); $('#btnCharHide').textContent='显示人物'; } };
    $('#btnShot2',panel).onclick=()=>shoot();

    /* ---------- 动作库 ---------- */
    const list=window.__ANIMS||[];
    const grid=$('#actGrid',panel), nowEl=$('#actNow',panel), frEl=$('#actFrame',panel);
    let curCat='all', kw='';
    const catOf=(a)=>{ const n=a.name+' '+a.file;
      if(/daiji|huxi|idle/.test(a.file)) return '待机';
      if(/angry|smile|shy|surprise|unhappy|sad|puzzled|pout|smirk|wink|blink|glance|eye_|guilty|disdain|confused|teeth|frown|serious|relax|sleep|scared|nervous|happy|joy|fear|disgust|contempt/.test(a.file) && a.frames<=6) return '表情';
      if(/chair|kneel/.test(a.file)) return '坐姿';
      return '其他';
    };
    function renderActs(){
      const arr=list.filter(a=>(curCat==='all'||catOf(a)===curCat) && (!kw || (a.name+a.file).toLowerCase().includes(kw.toLowerCase())));
      $('#actCount',panel).textContent=arr.length+' / '+list.length+' 个';
      grid.innerHTML=arr.map(a=>'<button class="chip'+(EXTRA.animFile===a.file?' on':'')+'" data-file="'+a.file+'" title="'+a.file+' · '+a.frames+' 帧">'+a.name+'</button>').join('') || '<div class="scene-note">没有匹配的动作</div>';
      $$('.chip',grid).forEach(b=>b.onclick=()=>playAnim(b.dataset.file));
    }
    $$('#actCats .chip',panel).forEach(b=>b.onclick=()=>{ curCat=b.dataset.cat; $$('#actCats .chip',panel).forEach(x=>x.classList.toggle('on',x===b)); renderActs(); });
    $('#actSearch',panel).oninput=e=>{ kw=e.target.value.trim(); renderActs(); };
    $('#actPause',panel).onclick=()=>{ EXTRA.playing=!EXTRA.playing; $('#actPause').textContent=EXTRA.playing?'⏸ 暂停':'▶ 继续'; };
    $('#actPrev',panel).onclick=()=>stepAnim(-1);
    $('#actNext',panel).onclick=()=>stepAnim(1);
    $('#actIdle',panel).onclick=()=>playAnim('LING_daiji1.json');
    $$('.act-ctrl2 .chip',panel).forEach(b=>b.onclick=()=>{ EXTRA.speed=+b.dataset.spd; $$('.act-ctrl2 .chip',panel).forEach(x=>x.classList.toggle('on',x===b)); });
    renderActs();
    EXTRA.ui={renderActs,nowEl,frEl,pauseBtn:$('#actPause',panel)};
  });

  /* ---------- 动作播放器 ---------- */
  const EXTRA={view:'hero',anim:null,animFile:'',animName:'',frame:0,acc:0,playing:true,speed:1,bones:{},cache:{},last:0};
  window.__EXTRA=EXTRA;
  function collectBones(){
    const m={};
    [window.__body,window.__shirt,window.__pants,window.__shoes,window.__hair].forEach(g=>{ if(!g||!g.scene) return; g.scene.traverse(o=>{ if(o.isBone){ (m[o.name]||(m[o.name]=[])).push(o); } }); });
    EXTRA.bones=m; return m;
  }
  function applyFrame(a,f){
    if(!a||!a.bones) return;
    const bones=EXTRA.bones;
    for(let i=0;i<a.bones.length;i++){
      const arr=bones[a.bones[i]]; if(!arr) continue; const t=a.tracks[i]; if(!t) continue;
      for(const b of arr){
        if(t.q && t.q[f]){ const q=t.q[f]; b.quaternion.set(q[0],q[2],q[1],-q[3]).normalize(); }
        if(t.p && t.p[f]){ const p=t.p[f]; b.position.set(p[0]*0.01,p[2]*0.01,p[1]*0.01); }
        if(t.s && t.s[f]){ const sc=t.s[f]; if(Math.abs(sc[0])+Math.abs(sc[1])+Math.abs(sc[2])>1e-4) b.scale.set(sc[0],sc[2],sc[1]); }
        b.updateMatrix();
      }
    }
  }
  async function playAnim(file){
    try{
      if(EXTRA.animFile===file && EXTRA.anim){ EXTRA.playing=true; if(EXTRA.ui) EXTRA.ui.pauseBtn.textContent='⏸ 暂停'; return; }
      let a=EXTRA.cache[file];
      if(!a){ const r=await fetch('models/orig/anims/'+file); a=await r.json(); EXTRA.cache[file]=a; }
      if(!Object.keys(EXTRA.bones).length) collectBones();
      EXTRA.anim=a; EXTRA.animFile=file; EXTRA.animName=a.name||file; EXTRA.frame=0; EXTRA.acc=0; EXTRA.playing=true; EXTRA.last=0;
      applyFrame(a,0);
      if(EXTRA.ui){ EXTRA.ui.pauseBtn.textContent='⏸ 暂停'; EXTRA.ui.nowEl.textContent=EXTRA.animName; EXTRA.ui.frEl.textContent='1 / '+a.numFrames; EXTRA.ui.renderActs(); }
    }catch(e){ console.warn('anim load fail',file,e); say('动作加载失败：'+file); }
  }
  window.__applyAnimFrame=(f)=>{ const a=EXTRA.anim; if(!a) return; EXTRA.frame=((f|0)%a.numFrames+a.numFrames)%a.numFrames; applyFrame(a,EXTRA.frame); if(EXTRA.ui) EXTRA.ui.frEl.textContent=(EXTRA.frame+1)+' / '+a.numFrames; };
  function stepAnim(d){
    const list=window.__ANIMS||[]; if(!list.length) return;
    let i=list.findIndex(a=>a.file===EXTRA.animFile); i=(i+d+list.length)%list.length; playAnim(list[i].file);
  }
  function loop(t){
    requestAnimationFrame(loop);
    const a=EXTRA.anim; if(!a||!EXTRA.playing) return;
    if(!EXTRA.last) EXTRA.last=t;
    const dt=Math.min(220,t-EXTRA.last); EXTRA.last=t;
    const fps=(a.fps||24)*EXTRA.speed;
    EXTRA.acc+=dt;
    let changed=false;
    while(EXTRA.acc>=1000/fps){ EXTRA.acc-=1000/fps; EXTRA.frame++; changed=true; if(EXTRA.frame>=a.numFrames){ if(a.loop===false){ EXTRA.frame=a.numFrames-1; EXTRA.playing=false; if(EXTRA.ui) EXTRA.ui.pauseBtn.textContent='▶ 重播'; break; } EXTRA.frame=0; } }
    if(changed && EXTRA.frame<a.numFrames){ applyFrame(a,EXTRA.frame); if(EXTRA.ui) EXTRA.ui.frEl.textContent=(EXTRA.frame+1)+' / '+a.numFrames; }
  }
  requestAnimationFrame(loop);

  /* ---------- 截图 ---------- */
  function shoot(){
    try{
      renderer.render(scene,cam);
      const url=renderer.domElement.toDataURL('image/png');
      if(window.NativeBridge && window.NativeBridge.saveShot){ try{ const r=window.NativeBridge.saveShot(url.split(',')[1]); say('截图已保存到相册'); return; }catch(e){} }
      const a=document.createElement('a'); a.href=url; a.download='巳泷酒馆-'+Date.now()+'.png'; document.body.appendChild(a); a.click(); a.remove(); say('截图已生成');
    }catch(e){ say('截图失败：'+e.message); }
  }
  window.__shoot=shoot;

  /* ---------- 顶部按钮 / 面板收放 ---------- */
  document.addEventListener('click',e=>{
    const b=e.target.closest('.qb'); if(!b) return;
    const v=b.dataset.qv; if(!v) return;
    if(v==='shot'){ shoot(); return; }
    if(v==='panel'){ document.body.classList.add('clean'); cleanExit.style.display='inline-flex'; return; }
    setView(v);
  });
  cleanExit.onclick=()=>{ document.body.classList.remove('clean'); cleanExit.style.display='none'; };

  /* ---------- 尺寸自适应 ---------- */
  function fit(){
    const w=innerWidth,h=innerHeight;
    renderer.setPixelRatio(Math.min(2,window.devicePixelRatio||1));
    renderer.setSize(w,h,false);
    cam.aspect=w/h; cam.updateProjectionMatrix();
    if(curView) setView(curView);
  }
  window.addEventListener('resize',()=>setTimeout(fit,80));
  window.addEventListener('orientationchange',()=>setTimeout(fit,300));

  /* ---------- 启动 ---------- */
  wait(()=>window.__ready===true && window.__roomReady===true && window.__studioReady===true, 200).then(()=>{
    setTimeout(()=>{
      collectBones(); fit(); setView('hero'); playAnim('LING_daiji1.json');
      if(window.NativeBridge && window.NativeBridge.toast) { try{ window.NativeBridge.toast('巳泷酒馆 · 官方角色工坊已就绪'); }catch(e){} }
      window.__readyLaunch=true;
    },500);
  });
})();
