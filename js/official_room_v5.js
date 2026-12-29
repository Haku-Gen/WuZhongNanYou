/* js/official_room_v5.js */
/* 巳泷酒馆 · 官方客厅 1:1 真 3D 场景（Three.js 实时渲染）
   布局参考官方《Lingchat / 代号757》客厅资源：暖灰护墙板 + 橡木地板 + 沙发/茶几/单人沙发 + 落地灯
   + 夜景窗景+纱帘 + 电视墙（三星曲面 TV + PS5 + 回音壁）+ 挂画/绿植/雕塑/吊灯。 */
(function(){
  const T=window.THREE;
  if(!T) return;
  let scene=null, cam=null, renderer=null, _hl=null, d1=null, d2=null, d3=null, _warm=null;
  let root=null, charKey=null, active=false, built=false, saved=null, oldHidden=[];
  let tvScreen=null, tvBezel=null, tvGroup=null;
  const ROOM={x0:-4.2,x1:4.2,z0:-3.4,z1:3.6,h:3.0};
  const U='models/official/tex/scene/';
  const rnd=(a,b)=>a+Math.random()*(b-a);
  const texLoader=new T.TextureLoader();
  const V7U='models/v7/tex/';
  const V1U='models/official/tex/';
  const V7={};
  function v7tex(name, rx, ry){
    const key=name+'|'+rx+'|'+ry;
    if(V7[key]) return V7[key];
    const file=name.indexOf('.')>=0?name:name+'.jpg';
    const t=texLoader.load(V7U+file, function(x){ x.encoding=T.sRGBEncoding; x.anisotropy=8; });
    t.encoding=T.sRGBEncoding; t.anisotropy=8; t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rx||1,ry||1);
    V7[key]=t; return t;
  }
  function v7alpha(name){
    if(V7[name]) return V7[name];
    const t=texLoader.load((name.indexOf('v1_')===0?V1U:V7U)+name, function(x){ x.encoding=T.sRGBEncoding; x.anisotropy=8; });
    t.encoding=T.sRGBEncoding; t.anisotropy=8; t.wrapS=t.wrapT=T.ClampToEdgeWrapping;
    t.onUpdate=function(){ try{ t.image && (t.image.premultiplyAlpha=false); }catch(e){} };
    V7[name]=t; return t;
  }

  /* ---------- 统一灯光 / 渲染（只在切入官方客厅时应用） ---------- */
  function setupLights(){
    scene.background=new T.Color(0x0b0b0d);
    scene.fog=new T.Fog(0x1a1612, 10, 20);
    renderer.toneMapping=T.ACESFilmicToneMapping; renderer.toneMappingExposure=.86;
    renderer.shadowMap.enabled=true; renderer.shadowMap.type=T.PCFSoftShadowMap;
    _hl.color.set(0xfff1e2); _hl.groundColor.set(0x4a3c33); _hl.intensity=.14;
    d1.color.set(0xffe6c8); d1.intensity=.30; d1.position.set(1.2,2.35,2.6);
    d2.color.set(0xffe8cf); d2.intensity=.06; d2.position.set(-1.0,2.0,1.6);
    d3.color.set(0xfff0e2); d3.intensity=.03; d3.position.set(0,1.55,3.2);
    if(_warm) _warm.intensity=0;
    if(charKey){ charKey.intensity=.8; charKey.visible=true; }
  }

  /* ---------- 材质 / 几何工具 ---------- */
  const M=(color,rough=.78,metal=0,extra={})=>new T.MeshStandardMaterial(Object.assign({color,roughness:rough,metalness:metal},extra));
  const BRASS=M(0xc59a5f,.32,.82), DARKBRASS=M(0x7c5c37,.42,.75), WALNUT=M(0x3f2c20,.5,.04), BLACK=M(0x0d0c0c,.45,.25);
  function build(av){
    if(built||!av) return;
    scene=av.scene; cam=av.camera; renderer=av.renderer;
    _hl=av.lights.hemi; d1=av.lights.key; d2=av.lights.fill; d3=av.lights.rim; _warm=av.lights.warm||null;
    if(!scene||!renderer) return;
    root=new T.Group(); root.name='official_living_room'; scene.add(root);
  charKey=new T.SpotLight(0xffe8cf,.0,9,0.55,0.8,1.2);
  charKey.position.set(1.5,2.55,2.7); charKey.target.position.set(0,1.35,0); root.add(charKey,charKey.target);
  function add(mesh,parent){ (parent||root).add(mesh); mesh.castShadow=true; mesh.receiveShadow=true; return mesh; }
  function box(w,h,d,m,x=0,y=0,z=0,rx=0,ry=0,rz=0,p){ const g=new T.Mesh(new T.BoxGeometry(w,h,d),m); g.position.set(x,y,z); g.rotation.set(rx,ry,rz); return add(g,p); }
  function cyl(rt,rb,h,m,x=0,y=0,z=0,rx=0,ry=0,rz=0,seg=28,open=false,p){ const g=new T.Mesh(new T.CylinderGeometry(rt,rb,h,seg,1,open===true),m); g.position.set(x,y,z); g.rotation.set(rx,ry,rz); return add(g,p); }
  function sph(r,m,x=0,y=0,z=0,sx=1,sy=1,sz=1,p){ const g=new T.Mesh(new T.SphereGeometry(r,28,20),m); g.position.set(x,y,z); g.scale.set(sx,sy,sz); return add(g,p); }
  function rounded(w,h,d,r,m,x=0,y=0,z=0,rx=0,ry=0,rz=0,p){
    const s=new T.Shape(), R=Math.min(r,w/2-.001,h/2-.001);
    s.moveTo(-w/2+R,-h/2); s.lineTo(w/2-R,-h/2); s.quadraticCurveTo(w/2,-h/2,w/2,-h/2+R);
    s.lineTo(w/2,h/2-R); s.quadraticCurveTo(w/2,h/2,w/2-R,h/2); s.lineTo(-w/2+R,h/2);
    s.quadraticCurveTo(-w/2,h/2,-w/2,h/2-R); s.lineTo(-w/2,-h/2+R); s.quadraticCurveTo(-w/2,-h/2,-w/2+R,-h/2);
    const bt=Math.min(R*.45,d*.22);
    const g=new T.ExtrudeGeometry(s,{depth:Math.max(.01,d-bt*2),bevelEnabled:true,bevelSegments:5,steps:1,bevelSize:bt,bevelThickness:bt,curveSegments:8});
    g.translate(0,0,-(d-bt*2)/2);
    const mesh=new T.Mesh(g,m); mesh.position.set(x,y,z); mesh.rotation.set(rx,ry,rz); return add(mesh,p);
  }
  function canvasTex(w,h,draw,rx=1,ry=1){ const c=document.createElement('canvas'); c.width=w; c.height=h; const x=c.getContext('2d'); draw(x,w,h); const t=new T.CanvasTexture(c); t.encoding=T.sRGBEncoding; t.anisotropy=8; t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(rx,ry); return t; }

  /* ---------- 程序贴图（墙布 / 地毯 / 夜景 / 挂画） ---------- */
  const wallTex=canvasTex(512,512,(x,w,h)=>{
    x.fillStyle='#8a8176'; x.fillRect(0,0,w,h);
    for(let i=0;i<16000;i++){ const a=rnd(.015,.05); x.fillStyle=Math.random()<.5?`rgba(255,244,225,${a})`:`rgba(30,24,18,${a})`; x.fillRect(rnd(0,w),rnd(0,h),rnd(1,3),rnd(1,3)); }
  },4,2);
  const wallMat=M(0xd8d0c4,.94,0,{map:wallTex});
  const trimMat=M(0x7e7569,.88);
  const rugTex=canvasTex(1024,704,(x,w,h)=>{
    const g=x.createLinearGradient(0,0,w,h); g.addColorStop(0,'#b7a892'); g.addColorStop(.5,'#a89a85'); g.addColorStop(1,'#b3a38d'); x.fillStyle=g; x.fillRect(0,0,w,h);
    x.strokeStyle='rgba(74,62,48,.75)'; x.lineWidth=10; x.strokeRect(28,28,w-56,h-56);
    x.strokeStyle='rgba(201,160,106,.85)'; x.lineWidth=4; x.strokeRect(48,48,w-96,h-96);
    // 几何暗纹
    x.strokeStyle='rgba(86,71,54,.20)'; x.lineWidth=2;
    for(let i=-h;i<w+h;i+=90){ x.beginPath(); x.moveTo(i,60); x.lineTo(i+h,h-60); x.stroke(); x.beginPath(); x.moveTo(i,h-60); x.lineTo(i+h,60); x.stroke(); }
    for(let i=0;i<26000;i++){ x.fillStyle=`rgba(${Math.random()<.5?255:40},${Math.random()<.5?240:32},${Math.random()<.5?215:24},${rnd(.012,.035)})`; x.fillRect(rnd(0,w),rnd(0,h),2,2); }
  });
  const rugMat=M(0xf2e8d8,.97,0,{map:v7tex('rug',1,1)});

  /* ---------- 房间外壳 ---------- */
  // 地板：官方 4K 橡木地板贴图
  const woodTex=texLoader.load(U+'wood4k.jpg',t=>{ t.encoding=T.sRGBEncoding; t.anisotropy=8; t.wrapS=t.wrapT=T.RepeatWrapping; t.repeat.set(3.6,3.0); t.rotation=0; });
  const floor=new T.Mesh(new T.PlaneGeometry(ROOM.x1-ROOM.x0,ROOM.z1-ROOM.z0), M(0xe2d2bf,.42,.03,{map:woodTex}));
  floor.rotation.x=-Math.PI/2; floor.position.set(0,0,(ROOM.z0+ROOM.z1)/2); floor.receiveShadow=true; root.add(floor);
  // 地板边框：深胡桃木压条
  const borderM=M(0x3a2a1f,.48,.05,{map:texLoader.load(U+'lambert5.png')});
  box(ROOM.x1-ROOM.x0,.025,.12,borderM,0,.012,ROOM.z0+.1); box(ROOM.x1-ROOM.x0,.025,.12,borderM,0,.012,ROOM.z1-.1);
  box(.12,.025,ROOM.z1-ROOM.z0,borderM,ROOM.x0+.1,.012,(ROOM.z0+ROOM.z1)/2); box(.12,.025,ROOM.z1-ROOM.z0,borderM,ROOM.x1-.1,.012,(ROOM.z0+ROOM.z1)/2);
  // v7：边条换为高清胡桃木贴图
  borderM.map=v7tex('wood_walnut',1,1); borderM.color.set(0xb99b7b); borderM.roughness=.42; borderM.needsUpdate=true;

  // 墙面
  const W=ROOM.x1-ROOM.x0, D=ROOM.z1-ROOM.z0, H=ROOM.h, zc=(ROOM.z0+ROOM.z1)/2;
  // v8：前墙/左墙做真实洞口（门洞 + 落地窗洞），不再用整块平面和夜景贴图
  const backWall=new T.Mesh(new T.PlaneGeometry(W,H),wallMat); backWall.position.set(0,H/2,ROOM.z0); backWall.receiveShadow=true; root.add(backWall);
  const rightWall=new T.Mesh(new T.PlaneGeometry(D,H),wallMat); rightWall.position.set(ROOM.x1,H/2,zc); rightWall.rotation.y=-Math.PI/2; rightWall.receiveShadow=true; root.add(rightWall);
  function wallSeg(w,h,x,y,z,ry){ if(w<=0.001||h<=0.001) return; const m=new T.Mesh(new T.PlaneGeometry(w,h),wallMat); m.position.set(x,y,z); m.rotation.y=ry; m.receiveShadow=true; root.add(m); return m; }
  // 前墙（z=ROOM.z1，朝 -z）：门洞 x∈[-3.15,-2.05], y∈[0,2.18]
  const DOOR_X=-2.6, DOOR_W=1.1, DOOR_H=2.18;
  wallSeg(DOOR_X-DOOR_W/2-ROOM.x0, H, (ROOM.x0+DOOR_X-DOOR_W/2)/2, H/2, ROOM.z1, Math.PI);
  wallSeg(ROOM.x1-(DOOR_X+DOOR_W/2), H, (ROOM.x1+DOOR_X+DOOR_W/2)/2, H/2, ROOM.z1, Math.PI);
  wallSeg(DOOR_W, H-DOOR_H, DOOR_X, DOOR_H+(H-DOOR_H)/2, ROOM.z1, Math.PI);
  // 左墙（x=ROOM.x0，朝 +x）：窗洞 z∈[-1.725,0.625], y∈[0.82,2.55]
  const WIN_Z=-0.55, WIN_W=2.35, WIN_Y0=.82, WIN_Y1=2.55, WIN_Z0=WIN_Z-WIN_W/2, WIN_Z1=WIN_Z+WIN_W/2, WIN_CY=(WIN_Y0+WIN_Y1)/2;
  wallSeg(WIN_Z0-ROOM.z0, H, ROOM.x0, H/2, (ROOM.z0+WIN_Z0)/2, Math.PI/2);
  wallSeg(ROOM.z1-WIN_Z1, H, ROOM.x0, H/2, (WIN_Z1+ROOM.z1)/2, Math.PI/2);
  wallSeg(WIN_W, WIN_Y0, ROOM.x0, WIN_Y0/2, WIN_Z, Math.PI/2);
  wallSeg(WIN_W, H-WIN_Y1, ROOM.x0, WIN_Y1+(H-WIN_Y1)/2, WIN_Z, Math.PI/2);
  // 天花
  const ceilMat=M(0xb9ad9c,.9);
  const ceil=new T.Mesh(new T.PlaneGeometry(W,D),ceilMat); ceil.rotation.x=Math.PI/2; ceil.position.set(0,H,zc); ceil.receiveShadow=true; root.add(ceil);
  // 天花回字形吊顶 + 暖光灯带
  const coveM=M(0xbcb2a2,.8), coveGlow=new T.MeshBasicMaterial({color:0xc99868});
  box(W,.1,.32,coveM,0,H-.05,ROOM.z0+.16); box(W,.1,.32,coveM,0,H-.05,ROOM.z1-.16);
  box(.32,.1,D,coveM,ROOM.x0+.16,H-.05,zc); box(.32,.1,D,coveM,ROOM.x1-.16,H-.05,zc);
  box(W-1.2,.03,.06,coveGlow,0,H-.13,ROOM.z0+.32); box(W-1.2,.03,.06,coveGlow,0,H-.13,ROOM.z1-.32);
  box(.06,.03,D-1.2,coveGlow,ROOM.x0+.32,H-.13,zc); box(.06,.03,D-1.2,coveGlow,ROOM.x1-.32,H-.13,zc);
  // 顶角线 / 踢脚线
  const crown=M(0x8f8577,.74), skirt=M(0x46382d,.5,.05);
  box(W,.12,.1,crown,0,H-.12,ROOM.z0+.05); box(W,.12,.1,crown,0,H-.12,ROOM.z1-.05);
  box(.1,.12,D,crown,ROOM.x0+.05,H-.12,zc); box(.1,.12,D,crown,ROOM.x1-.05,H-.12,zc);
  box(W,.16,.06,skirt,0,.08,ROOM.z0+.03); box(W,.16,.06,skirt,0,.08,ROOM.z1-.03);
  box(.06,.16,D,skirt,ROOM.x0+.03,.08,zc); box(.06,.16,D,skirt,ROOM.x1-.03,.08,zc);

  // 后墙 / 左墙 / 右墙 护墙板框线
  function panelFrame(w,h,x,y,z,ry){ const g=new T.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; root.add(g);
    const fm=M(0x897f72,.86); const t=.035, dp=.03;
    box(w,t,dp,fm,0,h/2,0,0,0,0,g); box(w,t,dp,fm,0,-h/2,0,0,0,0,g); box(t,h,dp,fm,-w/2,0,0,0,0,0,g); box(t,h,dp,fm,w/2,0,0,0,0,0,g);
    box(w-.16,t*.5,dp*.6,fm,0,h/2-.09,.004,0,0,0,g); box(w-.16,t*.5,dp*.6,fm,0,-h/2+.09,.004,0,0,0,g);
  }
  // 后墙下半墙护墙板 + 腰线
  box(W-0.2,.07,.045,trimMat,0,1.0,ROOM.z0+.024);
  for(let i=0;i<6;i++){ const w=(W-.8)/6-.14; panelFrame(w,.68, -W/2+.4+(W-.8)/6*(i+.5), .55, ROOM.z0+.02, 0); }
  for(let i=0;i<6;i++){ const w=(W-.8)/6-.14; panelFrame(w,1.55, -W/2+.4+(W-.8)/6*(i+.5), 1.96, ROOM.z0+.02, 0); }
  // 右墙护墙板
  box(.045,.07,D-.2,trimMat,ROOM.x1-.024,1.0,zc);
  for(let i=0;i<5;i++){ const w=(D-.8)/5-.14; panelFrame(w,.68, ROOM.x1-.02, .55, zc-(D-.8)/2+(D-.8)/5*(i+.5), -Math.PI/2); }
  // 左墙（窗两侧）框线
  for(const z of [ -2.35, 1.55 ]){ panelFrame(.9,.68,ROOM.x0+.02,.55,z,Math.PI/2); panelFrame(.9,1.5,ROOM.x0+.02,1.94,z,Math.PI/2); }

  /* ---------- 真实落地窗（左墙，看得到院子/樱花/天空）+ 纱帘 ---------- */
  const winZ=WIN_Z, winW=WIN_W, winY0=WIN_Y0, winY1=WIN_Y1, winCY=WIN_CY;
  // 玻璃（高透，不挡外景）
  const winGlass=new T.Mesh(new T.PlaneGeometry(winW,winY1-winY0),new T.MeshPhysicalMaterial({color:0xcfe6ff,roughness:.04,metalness:0,transparent:true,opacity:.10,side:T.DoubleSide,depthWrite:false}));
  winGlass.position.set(ROOM.x0+.045,winCY,winZ); winGlass.rotation.y=Math.PI/2; root.add(winGlass);
  // 窗框（黑铝）+ 中梃
  const fmBlack=M(0x161514,.42,.35);
  const fw=.07, fd=.12, wx=ROOM.x0+.07;
  box(fd,winY1-winY0+fw*2,fw,fmBlack,wx,winCY,winZ-winW/2); box(fd,winY1-winY0+fw*2,fw,fmBlack,wx,winCY,winZ+winW/2);
  box(fd,fw,winW+fw,fmBlack,wx,winY1,winZ); box(fd,fw,winW+fw,fmBlack,wx,winY0,winZ);
  box(fd*.6,fw*.55,winW,fmBlack,wx,winCY,winZ); box(fd*.6,winY1-winY0,fw*.55,fmBlack,wx,winCY,winZ);
  // 窗台
  box(.26,.055,winW+.34,M(0xcbb195,.42,.05,{map:v7tex('wood_walnut',1,1)}),ROOM.x0+.13,winY0-.02,winZ);
  // 窗帘杆 + 侧帘 + 纱帘
  cyl(.022,.022,winW+.9,BRASS,ROOM.x0+.24,winY1+.26,winZ,Math.PI/2,0,0,16);
  sph(.05,BRASS,ROOM.x0+.24,winY1+.26,winZ-(winW+.9)/2); sph(.05,BRASS,ROOM.x0+.24,winY1+.26,winZ+(winW+.9)/2);
  const curtainMat=M(0xf2eadf,.95,0,{map:v7tex('curtain_linen',1,1.4),side:T.DoubleSide});
  const sheerMat=new T.MeshStandardMaterial({color:0xe9e1d4,roughness:.9,transparent:true,opacity:.10,side:T.DoubleSide,depthWrite:false});
  function drape(zc0,w,color,material){ const Hc=2.74; const geo=new T.PlaneGeometry(w,Hc,18,9); const pos=geo.attributes.position;
    for(let i=0;i<pos.count;i++){ const px=pos.getX(i); pos.setZ(i, Math.sin(px*34)*0.052+Math.sin(px*15)*0.03); }
    const m=new T.Mesh(geo,material||M(color,.96,0,{side:T.DoubleSide})); m.position.set(ROOM.x0+.26,2.80-Hc/2,zc0); m.rotation.y=Math.PI/2; m.castShadow=true; root.add(m);
    m.userData.__v7Sway={type:'curtain', base:new Float32Array(pos.array), w:w, zc:zc0, phase:rnd(0,6), amp:material===sheerMat?0.016:0.008};
    return m; }
  drape(winZ-winW/2-.20,.56,0x8a7c6b,curtainMat); drape(winZ+winW/2+.20,.56,0x8a7c6b,curtainMat);
  drape(winZ-winW/2-.02,.42,0xffffff,sheerMat); drape(winZ+winW/2+.02,.42,0xffffff,sheerMat);

  /* ---------- 沙发（靠后墙） ---------- */
  const sofa=new T.Group(); sofa.position.set(.55,0,-2.86); root.add(sofa);
  const sofaM=M(0xe2d8ca,.96,0,{map:v7tex('fabric_linen',1.8,1.4)}), sofaM2=M(0xc9bbaa,.97,0,{map:v7tex('fabric_linen',1.8,1.4)});
  box(2.62,.28,.96,sofaM,0,.24,0,0,0,0,sofa);
  rounded(2.62,.72,.24,.09,sofaM,0,.66,-.37,-.10,0,0,sofa);          // 靠背
  rounded(.26,.64,.96,.11,sofaM2,-1.31,.50,0,0,0,0,sofa);             // 左扶手
  rounded(.26,.64,.96,.11,sofaM2,1.31,.50,0,0,0,0,sofa);              // 右扶手
  for(const x of [-.86,0,.86]) rounded(.82,.17,.80,.06,sofaM2,x,.50,.02,0,0,0,sofa); // 坐垫
  for(const x of [-.86,0,.86]) rounded(.80,.46,.19,.07,sofaM,x,.83,-.23,-.15,0,0,sofa); // 背垫
  // 抱枕
  const p1=rounded(.46,.46,.15,.12,M(0xc7a473,.9),-.88,.79,-.02,-.28,.25,.10,sofa);
  const p2=rounded(.44,.44,.15,.12,M(0xe6dac8,.97,0,{map:v7tex('fabric_linen',1.2,1)}),-.48,.76,.06,-.2,-.35,-.12,sofa);
  const p3=rounded(.48,.46,.15,.12,M(0xd9c9b2,.96,0,{map:v7tex('fabric_linen',1.2,1.2)}),.98,.79,-.02,-.3,-.28,.13,sofa);
  const p4=rounded(.40,.40,.14,.11,M(0xc9b49b,.92,0,{map:v7tex('fabric_linen',1,1)}),.55,.75,.10,-.22,.32,-.08,sofa);
  // 金色细脚
  for(const x of [-1.18,1.18]) for(const z of [-.36,.36]) cyl(.022,.016,.14,BRASS,x,.07,z,0,0,0,14,null,sofa);

  /* ---------- 地毯 + 圆形茶几 + 摆件 ---------- */
  const rug=new T.Mesh(new T.PlaneGeometry(4.5,3.05),rugMat); rug.rotation.x=-Math.PI/2; rug.position.set(.55,.012,-1.62); rug.receiveShadow=true; root.add(rug);
  const table=new T.Group(); table.position.set(.5,0,-1.55); root.add(table);
  const marbleMat=M(0xd8d0c4,.28,.05,{roughnessMap:canvasTex(256,256,(x,w,h)=>{ x.fillStyle='#888'; x.fillRect(0,0,w,h); x.strokeStyle='rgba(40,40,40,.35)'; x.lineWidth=1; for(let i=0;i<12;i++){ x.beginPath(); x.moveTo(rnd(0,w),0); x.bezierCurveTo(rnd(0,w),rnd(0,h),rnd(0,w),rnd(0,h),rnd(0,w),h); x.stroke(); } })});
  const topMat=M(0xffffff,.22,.03,{map:v7tex('marble',1,1)});
  cyl(.66,.66,.055,topMat,0,.44,0,0,0,0,48,null,table);
  const rim=new T.Mesh(new T.TorusGeometry(.665,.016,12,64),BRASS); rim.rotation.x=Math.PI/2; rim.position.y=.44; rim.castShadow=true; table.add(rim);
  cyl(.44,.44,.035,topMat,0,.20,0,0,0,0,36,null,table);
  // 桌脚：三根弧形黄铜
  for(let i=0;i<3;i++){ const a=i/3*Math.PI*2+.5; cyl(.018,.018,.42,BRASS,Math.cos(a)*.48,.22,Math.sin(a)*.48,0,0,0,14,null,table); }
  // 茶几摆件：书 + 香薰蜡烛 + 托盘 + 小雕塑
  const tray=cyl(.22,.24,.025,DARKBRASS,-.18,.482,.05,0,0,0,32,null,table);
  const b1=box(.28,.035,.2,M(0x2d3238,.8),-.2,.525,.06,0,.25,0,table); const b2=box(.26,.032,.185,M(0xb9a78f,.85),-.2,.558,.06,0,-.12,0,table); const b3=box(.23,.028,.17,M(0x6a3f34,.82),-.2,.588,.06,0,.08,0,table);
  // 蜡烛
  const candleMat=new T.MeshStandardMaterial({color:0xf3e2c2,roughness:.6,emissive:0xffb65a,emissiveIntensity:.25});
  cyl(.045,.045,.09,candleMat,.19,.515,.09,0,0,0,24,null,table);
  const flame=new T.Mesh(new T.SphereGeometry(.018,12,10),new T.MeshBasicMaterial({color:0xffcb7a})); flame.scale.set(.7,1.4,.7); flame.position.set(.19,.585,.09); table.add(flame);
  const cglow=new T.PointLight(0xffa95a,.45,1.6,2); cglow.position.set(.19,.62,.09); table.add(cglow);
  // 小雕塑（抽象铜环）
  const knot=new T.Mesh(new T.TorusKnotGeometry(.075,.024,80,12,2,3),BRASS); knot.position.set(.3,.55,.06); knot.rotation.set(.3,.4,.1); knot.castShadow=true; table.add(knot);
  cyl(.09,.11,.025,topMat,.3,.482,.06,0,0,0,24,null,table);

  /* ---------- 单人沙发（右前，侧对茶几） ---------- */
  const chair=new T.Group(); chair.position.set(2.55,0,-2.15); chair.rotation.y=-1.02; root.add(chair);
  const boucle=M(0xe7dfd2,.98,0,{map:v7tex('fabric_linen',1.5,1.5)});
  box(.86,.24,.82,boucle,0,.25,0,0,0,0,chair);
  rounded(.86,.64,.22,.1,boucle,0,.64,-.32,-.13,0,0,chair);
  rounded(.2,.5,.8,.09,boucle,-.45,.45,0,0,0,0,chair); rounded(.2,.5,.8,.09,boucle,.45,.45,0,0,0,0,chair);
  rounded(.64,.15,.62,.05,M(0xb6a794,.98),0,.44,.03,0,0,0,chair);
  rounded(.58,.38,.16,.07,boucle,0,.76,-.17,-.15,0,0,chair);
  rounded(.34,.34,.13,.1,M(0xf0e6d8,.97,0,{map:v7tex('fabric_linen',1,1)}),.12,.64,.04,-.2,.2,-.1,chair);
  for(const x of [-.34,.34]) for(const z of [-.3,.3]) cyl(.02,.014,.15,BRASS,x,.075,z,0,0,0,12,null,chair);

  /* ---------- 落地灯（左后，官方参考里的暖光） ---------- */
  const lamp=new T.Group(); lamp.position.set(-1.95,0,-2.92); root.add(lamp);
  cyl(.18,.2,.035,DARKBRASS,0,.025,0,0,0,0,36,null,lamp);
  cyl(.018,.018,1.42,DARKBRASS,0,.74,0,0,0,0,18,null,lamp);
  const shadeMat=new T.MeshStandardMaterial({color:0xf4dfc2,roughness:.85,emissive:0xffbf78,emissiveIntensity:.95,side:T.DoubleSide,transparent:true,opacity:.96});
  const shade=cyl(.25,.30,.36,shadeMat,0,1.50,0,0,0,0,40,true,lamp); shade.castShadow=false;
  sph(.06,new T.MeshBasicMaterial({color:0xfff0cf}),0,1.48,0,1,1,1,lamp);
  const lampLight=new T.PointLight(0xffb56b,1.25,7.5,1.9); lampLight.position.set(0,1.48,0); lamp.add(lampLight);
  // 光晕 sprite
  const glowTex=canvasTex(256,256,(x,w,h)=>{ const g=x.createRadialGradient(128,128,0,128,128,128); g.addColorStop(0,'rgba(255,238,200,.95)'); g.addColorStop(.25,'rgba(255,206,140,.5)'); g.addColorStop(1,'rgba(255,190,110,0)'); x.fillStyle=g; x.fillRect(0,0,256,256); });
  const spr=new T.Sprite(new T.SpriteMaterial({map:glowTex,blending:T.AdditiveBlending,depthWrite:false,transparent:true,opacity:.6})); spr.scale.set(1.25,1.25,1); spr.position.set(0,1.5,0); lamp.add(spr);
  // 落地灯旁小边几
  const sideT=new T.Group(); sideT.position.set(-1.15,0,-2.65); root.add(sideT);
  cyl(.24,.24,.035,topMat,0,.52,0,0,0,0,32,null,sideT); cyl(.03,.03,.52,BRASS,0,.26,0,0,0,0,16,null,sideT);
  cyl(.14,.16,.025,DARKBRASS,0,.55,0,0,0,0,24,null,sideT); box(.18,.03,.13,M(0x26313a,.8),0,.585,0,0,.3,0,sideT); box(.16,.028,.12,M(0xcdbb9e,.85),0,.612,0,0,-.15,0,sideT);
  const sc=new T.Mesh(new T.SphereGeometry(.05,20,16),M(0xd8cfc2,.35,.15)); sc.scale.set(1,1.25,1); sc.position.set(.05,.66,.02); sc.castShadow=true; sideT.add(sc);

  /* ---------- 后墙挂画（三联抽象画） ---------- */
  function painting(w,h,x,y,z,ry,drawFn){
    const g=new T.Group(); g.position.set(x,y,z); g.rotation.y=ry||0; root.add(g);
    const fr=M(0xb08a56,.32,.78);
    box(w+.12,h+.12,.045,fr,0,0,-.005,0,0,0,g);
    box(w+.02,h+.02,.03,M(0x1e1a16,.6),0,0,.012,0,0,0,g);
    const tex=canvasTex(512,Math.round(512*h/w),drawFn);
    const cv=new T.Mesh(new T.PlaneGeometry(w,h),new T.MeshStandardMaterial({map:tex,roughness:.85})); cv.position.z=.03; g.add(cv);
  }
  painting(.78,1.05,-0.50,1.98,ROOM.z0+.05,0,(x,w,h)=>{ x.fillStyle='#d9cdb9'; x.fillRect(0,0,w,h); x.fillStyle='#2f2a26'; x.beginPath(); x.arc(w*.55,h*.42,w*.2,0,7); x.fill(); x.strokeStyle='#b2834b'; x.lineWidth=14; x.beginPath(); x.moveTo(w*.18,h*.82); x.bezierCurveTo(w*.42,h*.55,w*.62,h*.72,w*.86,h*.2); x.stroke(); });
  painting(1.02,1.28,0.55,1.98,ROOM.z0+.05,0,(x,w,h)=>{ x.fillStyle='#c7b8a3'; x.fillRect(0,0,w,h); const g=x.createLinearGradient(0,0,w,h); g.addColorStop(0,'rgba(160,120,80,.75)'); g.addColorStop(.5,'rgba(232,216,194,.25)'); g.addColorStop(1,'rgba(50,44,38,.8)'); x.fillStyle=g; x.fillRect(0,0,w,h); x.fillStyle='rgba(255,236,208,.55)'; x.beginPath(); x.ellipse(w*.45,h*.45,w*.22,h*.3,0.4,0,7); x.fill(); x.strokeStyle='rgba(40,34,28,.7)'; x.lineWidth=7; x.beginPath(); x.arc(w*.52,h*.5,w*.28,0.3,2.5); x.stroke(); });
  painting(.78,1.05,1.60,1.98,ROOM.z0+.05,0,(x,w,h)=>{ x.fillStyle='#e2d6c3'; x.fillRect(0,0,w,h); x.fillStyle='rgba(48,58,62,.8)'; x.fillRect(w*.2,h*.5,w*.6,h*.35); x.fillStyle='rgba(198,160,106,.85)'; x.beginPath(); x.arc(w*.36,h*.34,w*.14,0,7); x.fill(); });
  // 右墙小幅装饰画（电视墙旁）
  painting(.62,.82,ROOM.x1-.05,1.72,1.65,-Math.PI/2,(x,w,h)=>{ x.fillStyle='#b9ab98'; x.fillRect(0,0,w,h); x.strokeStyle='#2a2520'; x.lineWidth=10; for(let i=0;i<5;i++){ x.beginPath(); x.arc(w*.5,h*.5,w*(.08+i*.06),i,i+2.2); x.stroke(); } });
  // 左墙窗下方小幅画
  painting(.7,.5,ROOM.x0+.05,.38,1.4,Math.PI/2,(x,w,h)=>{ x.fillStyle='#d4c8b5'; x.fillRect(0,0,w,h); x.fillStyle='#7b8d7a'; x.fillRect(0,h*.55,w,h*.45); });

  /* ---------- 电视墙（v8 前墙 · 房门旁，沙发正对面）：三星曲面 TV + 胡桃木电视柜 + PS5 + 回音壁 ---------- */
  const tvX=0.55, tvZ=ROOM.z1-.12;
  // 电视背光氛围灯带
  const led=new T.Mesh(new T.PlaneGeometry(2.25,1.32),new T.MeshBasicMaterial({color:0xffb15f,transparent:true,opacity:.32,blending:T.AdditiveBlending,depthWrite:false}));
  led.position.set(tvX,1.72,ROOM.z1-.025); led.rotation.y=Math.PI; led.visible=false; root.add(led);
  // 曲面 TV：把平面折成弧面
  function curvedScreen(w,h,curve){ const geo=new T.PlaneGeometry(w,h,28,1); const p=geo.attributes.position; for(let i=0;i<p.count;i++){ const x=p.getX(i); p.setZ(i,-(x*x)*curve); } geo.computeVertexNormals(); return geo; }
  const tv=new T.Group(); tv.position.set(tvX,1.72,tvZ); tv.rotation.y=Math.PI; root.add(tv);
  // 电视素材：关机常态为纯黑屏（屏幕贴图/发光全部移除，开机后由 store_tv.js 的网页画面投射到屏上）
  const scrMat=new T.MeshBasicMaterial({color:0x000000,toneMapped:false,roughness:1,metalness:0});
  const scr=new T.Mesh(curvedScreen(2.02,1.17,.055),scrMat); scr.position.z=0; tv.add(scr);
  const bezel=new T.Mesh(curvedScreen(2.07,1.22,.052),BLACK); bezel.position.z=-.012; tv.add(bezel);
  tvScreen=scr; tvBezel=bezel; tvGroup=tv;
  box(.42,.04,.28,BLACK,0,-.64,-.05,0,0,0,tv);
  // 电视柜（沿前墙，旋转 90° 让长度沿 x，正对沙发）
  const consoleG=new T.Group(); consoleG.position.set(tvX,0,ROOM.z1-.27); consoleG.rotation.y=Math.PI/2; root.add(consoleG);
  const cabM=M(0xd9c0a2,.46,.03,{map:v7tex('wood_walnut',1,1.6)});
  box(.52,.48,2.75,cabM,0,.31,0,0,0,0,consoleG);
  box(.56,.035,2.82,M(0x353638,.32,.08),0,.57,0,0,0,0,consoleG); // 石材台面
  // 柜门竖向胡桃木格栅
  for(let i=0;i<34;i++) box(.025,.4,.05,cabM,-.268,.31,-1.3+i*.079,0,0,0,consoleG);
  for(const zz of [-1.2,1.2]) for(const xx of [-.2,.2]) cyl(.022,.018,.1,BRASS,xx,.05,zz,0,0,0,12,null,consoleG);
  // 柜底灯带
  box(.03,.02,2.6,coveGlow,.29,.075,0,0,0,0,consoleG).castShadow=false;
  // PS5（白色面板 + 黑色核心，竖放）
  const ps5=new T.Group(); ps5.position.set(0,.665,1.02); ps5.rotation.y=-Math.PI/2; ps5.scale.setScalar(1.22); consoleG.add(ps5);
  const whiteM=M(0xf6f4f0,.34,.05);
  box(.21,.40,.075,M(0x15161a,.35,.15),0,.22,0,0,0,0,ps5);
  rounded(.15,.43,.03,.05,whiteM,-.108,.22,.0,0,.10,.05,ps5);
  rounded(.15,.43,.03,.05,whiteM,.108,.22,.0,0,-.10,-.05,ps5);
  box(.24,.012,.09,M(0x24262b,.4,.3),0,.02,0,0,0,0,ps5);
  box(.06,.015,.01,new T.MeshStandardMaterial({color:0x9fdcff,emissive:0x66c8ff,emissiveIntensity:1.2}),0,.30,.043,0,0,0,ps5);
  // 回音壁
  cyl(.085,.085,.95,BLACK,0,.635,-.55,Math.PI/2,0,0,20,null,consoleG).scale.set(1,1,.6);
  const pvase=M(0xcfc4b4,.55,.02); cyl(.07,.1,.24,pvase,0,.71,-1.1,0,0,0,24,null,consoleG);
  // v7：高清透明底小枝绿植（seedream 5.5 生成、已去白边）
  (function(){
    const pm=new T.MeshStandardMaterial({map:v7alpha('v1_pine_leaf.png'),roughness:.82,alphaTest:.32,side:T.DoubleSide,transparent:false});
    const geo=new T.PlaneGeometry(.46,.70);
    for(let i=0;i<2;i++){
      const pl=new T.Mesh(geo,pm); pl.position.set(-.02,.995,-1.05); pl.rotation.set(0.06,.75+i*Math.PI/2,0.04); pl.userData.__v7Sway={type:'leaf',baseAngleX:pl.rotation.x,baseAngleZ:pl.rotation.z,phase:i*1.7,amp:.010}; consoleG.add(pl);
    }
  })();
  // TV 墙氛围灯
  const tvLight=new T.PointLight(0xffb168,0,3.2,2); tvLight.position.set(tvX,1.55,ROOM.z1-.62); root.add(tvLight);

  /* ---------- 绿植：角落大琴叶榕 + 后右角松枝装饰 ---------- */
  function bigPlant(x,z,scale=1){
    const g=new T.Group(); g.position.set(x,0,z); g.scale.setScalar(scale); root.add(g);
    const potM=M(0xcac1b2,.55,.02), soilM=M(0x2a2119,.95);
    cyl(.25,.2,.42,potM,0,.21,0,0,0,0,28,null,g); cyl(.225,.225,.02,soilM,0,.425,0,0,0,0,24,null,g);
    const pm=new T.MeshStandardMaterial({map:v7alpha('v1_bush_leaf.png'),roughness:.86,alphaTest:.34,side:T.DoubleSide,transparent:false});
    const geo=new T.PlaneGeometry(1.28,1.96);
    for(let i=0;i<3;i++){
      const pl=new T.Mesh(geo,pm); pl.position.set(0,.44+.98,0); pl.rotation.y=i*Math.PI/3+0.2; pl.castShadow=true; pl.receiveShadow=false;
      pl.userData.__v7Sway={type:'leaf',baseAngleX:0,baseAngleZ:0,phase:i*2.1+x,amp:.006};
      g.add(pl);
    }
    return g;
  }
  bigPlant(-3.72,3.0,1.0);
  bigPlant(3.35,2.45,.95);
  // 后右角装饰松枝：v7 改用高清透明 PNG 交叉叶片
  (function(){
    const g=new T.Group(); g.position.set(3.3,0,-3.0); root.add(g);
    const pot=M(0x6f6559,.8,.02); cyl(.17,.21,.32,pot,0,.16,0,0,0,0,24,null,g); cyl(.15,.15,.018,M(0x2a2119,.95),0,.315,0,0,0,0,20,null,g);
    const pm=new T.MeshStandardMaterial({map:v7alpha('twig_leaf.png'),roughness:.86,alphaTest:.32,side:T.DoubleSide,transparent:false});
    const geo=new T.PlaneGeometry(.92,1.40);
    for(let i=0;i<3;i++){ const pl=new T.Mesh(geo,pm); pl.position.set(0,1.02,0); pl.rotation.y=i*Math.PI/3; pl.castShadow=true; pl.userData.__v7Sway={type:'leaf',baseAngleX:0,baseAngleZ:0,phase:i*1.9+0.6,amp:.007}; g.add(pl); }
  })();

  /* ---------- 吊灯 / 射灯 / 前墙与门 ---------- */
  const pend=new T.Group(); pend.position.set(.35,2.62,-.9); root.add(pend);
  pend.userData.__v7Sway={type:'pendant',baseRotZ:0,baseRotX:0,phase:0.4,amp:.010};
  cyl(.012,.012,.38,DARKBRASS,0,.18,0,0,0,0,12,null,pend);
  const ring=new T.Mesh(new T.TorusGeometry(.34,.018,12,48),BRASS); ring.rotation.x=Math.PI/2; pend.add(ring);
  for(let i=0;i<6;i++){ const a=i/6*Math.PI*2; const b=sph(.035,new T.MeshBasicMaterial({color:0xffe3b4}),Math.cos(a)*.34,0,Math.sin(a)*.34,1,1.3,1,pend); }
  const pendLight=new T.PointLight(0xffd0a0,.65,5,2); pendLight.position.set(0,-.05,0); pend.add(pendLight);
  const roomFill=new T.PointLight(0xffd9ba,.5,10,2); roomFill.position.set(.6,2.45,.9); root.add(roomFill);
  const tvSpot=new T.SpotLight(0xffd7b0,1.15,8,.78,.85,1.2); tvSpot.position.set(2.9,2.9,-.35); tvSpot.target.position.set(4.0,.95,-.45); tvSpot.castShadow=false; root.add(tvSpot,tvSpot.target);
  // 天花嵌入式射灯
  const spotPos=[[-1.8,-2.0],[1.9,-2.0],[-1.6,1.0],[1.9,1.0]];
  spotPos.forEach((p,i)=>{ const d=new T.Mesh(new T.CircleGeometry(.07,24),new T.MeshBasicMaterial({color:0xffe7c8})); d.rotation.x=Math.PI/2; d.position.set(p[0],H-.005,p[1]); root.add(d); });
  const spotA=new T.SpotLight(0xffd6ad,.72,9,.72,.85,1.2); spotA.position.set(-1.8,H-.08,-2.0); spotA.target.position.set(-1.2,.7,-2.6); spotA.castShadow=true; spotA.shadow.mapSize.set(1024,1024); root.add(spotA,spotA.target);
  const spotB=new T.SpotLight(0xffd6ad,.6,9,.72,.85,1.2); spotB.position.set(1.9,H-.08,-1.8); spotB.target.position.set(1.3,.6,-2.2); root.add(spotB,spotB.target);

  // 前墙：胡桃木入户门（真实洞口 + 铰链门扇，可打开走出街道）
  const doorPivot=new T.Group(); doorPivot.position.set(DOOR_X-DOOR_W/2, 0, ROOM.z1-.045); root.add(doorPivot);
  const doorLeaf=new T.Group(); doorLeaf.position.set(DOOR_W/2-.02, 0, 0); doorPivot.add(doorLeaf);
  box(DOOR_W-.07,2.14,.06,M(0xcbb195,.46,.04,{map:v7tex('wood_walnut',1,1.6)}),0,1.08,0,0,0,0,doorLeaf);
  for(let i=0;i<2;i++) for(let j=0;j<3;j++){ const pg=new T.Group(); pg.position.set((i-.5)*.42, .42+j*.64, -.04); pg.rotation.y=Math.PI; doorLeaf.add(pg); const fm=M(0x9d8f7c,.8); box(.3,.014,.02,fm,0,.25,0,0,0,0,pg); box(.3,.014,.02,fm,0,-.25,0,0,0,0,pg); box(.014,.5,.02,fm,-.15,0,0,0,0,0,pg); box(.014,.5,.02,fm,.15,0,0,0,0,0,pg); }
  sph(.045,BRASS,DOOR_W/2-.14,1.04,-.07,1,1,1,doorLeaf); cyl(.024,.024,.09,BRASS,DOOR_W/2-.14,1.04,-.045,Math.PI/2,0,0,14,null,doorLeaf);
  // 门套（固定在门洞上）
  box(DOOR_W+.18,.12,.16,trimMat,DOOR_X,DOOR_H+.02,ROOM.z1-.05,0,0,0,root); box(.11,DOOR_H+.08,.16,trimMat,DOOR_X-DOOR_W/2-.05,DOOR_H/2,ROOM.z1-.05,0,0,0,root); box(.11,DOOR_H+.08,.16,trimMat,DOOR_X+DOOR_W/2+.05,DOOR_H/2,ROOM.z1-.05,0,0,0,root);
  // 门槛
  box(DOOR_W,.04,.22,M(0x8a7a66,.6,.05,{map:v7tex('wood_walnut',1,1)}),DOOR_X,.02,ROOM.z1-.06,0,0,0,root);
  const door={group:doorPivot,leaf:doorLeaf,open:false};
  // 前墙右侧装饰镜（电视与壁灯之间）
  const mirrorG=new T.Group(); mirrorG.position.set(2.86,1.66,ROOM.z1-.05); root.add(mirrorG);
  const mf=new T.Mesh(new T.TorusGeometry(.5,.035,16,64),BRASS); mf.scale.set(.8,1.25,1); mirrorG.add(mf);
  const mir=new T.Mesh(new T.CircleGeometry(.49,48),new T.MeshStandardMaterial({color:0x8a949c,roughness:.06,metalness:.95})); mir.scale.set(.8,1.25,1); mir.rotation.y=Math.PI; mirrorG.add(mir);
  // 右侧墙边柜 + 花瓶 + 大幅装饰画（v8 从电视墙搬到右墙，更整齐）
  const entry=new T.Group(); entry.position.set(ROOM.x1-.28,0,0.1); entry.rotation.y=-Math.PI/2; root.add(entry);
  box(1.7,.72,.42,cabM,0,.36,0,0,0,0,entry); box(1.76,.035,.46,M(0x211915,.3,.08),0,.735,0,0,0,0,entry);
  cyl(.11,.14,.34,M(0xd9cfc0,.5,.02),-.4,.92,0,0,0,0,24,null,entry); // 花瓶
  (function(){ const pm=new T.MeshStandardMaterial({map:v7alpha('twig_leaf.png'),roughness:.84,alphaTest:.32,side:T.DoubleSide,transparent:false}); for(let i=0;i<2;i++){ const pl=new T.Mesh(new T.PlaneGeometry(.5,.76),pm); pl.position.set(-.4,1.48,0); pl.rotation.y=i*Math.PI/2+.3; pl.userData.__v7Sway={type:'leaf',baseAngleX:0,baseAngleZ:0,phase:i*1.3,amp:.010}; entry.add(pl); } })();
  sph(.16,M(0xd9cfc0,.55,.02),.45,.9,0,1,.9,1,entry);
  painting(.72,.92,ROOM.x1-.05,2.02,0.1,-Math.PI/2,(x,w,h)=>{ x.fillStyle='#ded2c0'; x.fillRect(0,0,w,h); x.fillStyle='#b88652'; x.beginPath(); x.arc(w*.5,h*.42,w*.24,0,7); x.fill(); x.fillStyle='#39474e'; x.fillRect(w*.16,h*.66,w*.68,h*.2); x.strokeStyle='#f0e4ce'; x.lineWidth=5; x.beginPath(); x.arc(w*.5,h*.42,w*.31,0,7); x.stroke(); });
  // 壁灯（前墙）
  const wallLamp=[[-3.6,2.25,ROOM.z1-.08],[3.6,2.25,ROOM.z1-.08]];
  wallLamp.forEach(([x,y,z])=>{ sph(.08,new T.MeshBasicMaterial({color:0xffe1b0}),x,y,z,1,1.4,1); const l=new T.PointLight(0xffc080,.5,2.8,2); l.position.set(x,y,z-.2); root.add(l); });

  root.visible=false;
  if(!scene.children.includes(root)) scene.add(root);
  // 标记旧场景地面/圆环，官方客厅激活时隐藏
  scene.children.forEach((c)=>{
    if(c===root||c===av.modelRoot||c.isLight) return;
    let containsModel=false; try{ c.traverse((o)=>{ if(o===av.modelRoot) containsModel=true; }); }catch(e){}
    if(containsModel) return;
    if(c.isMesh||c.isGroup){ oldHidden.push({obj:c,vis:c.visible}); }
  });
  built=true;
  window.__room=root;
  window.__V5Room={
    get ready(){return built;},
    get active(){return active;},
    activate:activate,
    deactivate:deactivate,
    relight:setupLights,
    canWalk:canWalk,
    bounds:{x0:-3.62,x1:3.62,z0:-2.30,z1:3.02},
    root:root,
    tvScreen:tvScreen,
    tvBezel:tvBezel,
    tvGroup:tvGroup,
    tvLed:led,
    tvLight:tvLight,
    door:door,
    setDoor(open){ door.open=!!open; door.group.rotation.y = open ? -1.18 : 0; },
    get scene(){return scene;},
    roomLights:{lampLight:lampLight, pendLight:pendLight, roomFill:roomFill, tvSpot:tvSpot, spotA:spotA, spotB:spotB, cglow:cglow},
    view(name){ window.__v5RoomView && window.__v5RoomView(name); }
  };
  window.__roomReady=true;
  console.log('[v5] official living room built');
  }

  function restore(){
    if(!saved) return;
    try{
      scene.background=saved.bg; scene.fog=saved.fog;
      renderer.toneMapping=saved.tm; renderer.toneMappingExposure=saved.exp;
      renderer.shadowMap.enabled=saved.shadow;
      if(saved.autoClear!==undefined) renderer.autoClear=saved.autoClear;
    }catch(e){}
  }

  function activate(){
    if(!built) return;
    if(!saved){
      saved={bg:scene.background,fog:scene.fog,tm:renderer.toneMapping,exp:renderer.toneMappingExposure,shadow:renderer.shadowMap.enabled};
    }
    active=true;
    root.visible=true;
    oldHidden.forEach((it)=>{ it.obj.visible=false; });
    setupLights();
    if(window.__V8Street && window.__V8Street.setHouseVisible) window.__V8Street.setHouseVisible(true);
    if(window.__V8Env) setTimeout(()=>{ try{ window.__V8Env.apply(true); }catch(e){} }, 30);
  }
  function deactivate(){
    if(!built) return;
    active=false;
    root.visible=false;
    oldHidden.forEach((it)=>{ it.obj.visible=it.vis; });
    restore();
  }

  // 行走碰撞：墙体 + 茶几/沙发/单人椅/电视柜 近似圆形障碍
  const obstacles=[
    {x:.55,z:-1.55,r:.78},   // 圆形茶几
    {x:.55,z:-2.74,r:1.42},  // 三人沙发
    {x:2.55,z:-2.15,r:.84},  // 单人沙发
    {x:-1.75,z:-2.62,r:.62}, // 落地灯一角
    {x:-1.95,z:-2.65,r:.45}  // 边几
  ];
  function nearTvConsole(x,z){ return (z>2.55 && x>-0.95 && x<2.05); } // 前墙电视柜区域
  function canWalk(x,z){
    if(x<-3.62||x>3.62) return false;
    // 玄关走廊：门洞 x∈[-3.08,-2.12] 可继续走到 z=3.0 推门出去
    if(z>2.52){
      if(x>-3.08 && x<-2.12 && z<=3.02) return true;
      return false;
    }
    if(z<-2.30) return false;
    if(nearTvConsole(x,z)) return false;
    for(const o of obstacles){ const dx=x-o.x,dz=z-o.z; if(dx*dx+dz*dz < (o.r+0.24)*(o.r+0.24)) return false; }
    return true;
  }

  window.__V5RoomBuild=build;
})();

