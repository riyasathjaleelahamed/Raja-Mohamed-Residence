(function(){
  var stage=document.getElementById('stage'), canvas=document.getElementById('c'), labelsEl=document.getElementById('labels');
  if(typeof THREE==='undefined'){stage.insertAdjacentHTML('beforeend','<p class="fail">The 3D library could not load. Check your connection and reload.</p>');return;}
  var renderer;
  try{renderer=new THREE.WebGLRenderer({canvas:canvas,antialias:true});}
  catch(e){stage.insertAdjacentHTML('beforeend','<p class="fail">This browser cannot start WebGL, so the 3D view is unavailable.</p>');return;}
  renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
  renderer.shadowMap.enabled=true; renderer.shadowMap.type=THREE.PCFSoftShadowMap;

  var FOV=38, scene=new THREE.Scene();
  var camera=new THREE.PerspectiveCamera(FOV,1,1,700);

  /* ---------- dimensions (feet, plan x = right/north, plan z = down/east) ---------- */
  var GL=1.5, H=10, SL=0.5, FL=GL+H+SL, T0=0.75, T1=0.4;

  /* ---------- materials ---------- */
  function mat(c,o){var m=new THREE.MeshStandardMaterial({color:c,roughness:.92,metalness:0});if(o)for(var k in o)m[k]=o[k];return m;}
  var M={
    wall:mat(0xe3ded4), plinth:mat(0x8f8d86), slab:mat(0xb6b5af), roof:mat(0xa4a6a2), floor:mat(0xcbc6ba),
    door:mat(0x80553a), glass:mat(0x8db8e0,{transparent:true,opacity:.5,roughness:.2}), shutter:mat(0x7b8288),
    wood:mat(0x6b4a33), fabric:mat(0xaebccb), white:mat(0xf5f5f2), counter:mat(0xc9c3b7), granite:mat(0x34393a),
    pad:mat(0xbdb9ae), step:mat(0xa3a19a), col:mat(0xcfcbc2), rail:mat(0xd9d5cc)
  };

  /* ---------- groups ---------- */
  var gSite=new THREE.Group(), gG=new THREE.Group(), gF=new THREE.Group(), gR=new THREE.Group(), gS=new THREE.Group();
  scene.add(gSite,gG,gF,gR,gS);

  function box(g,x0,x1,y0,y1,z0,z1,m,noShadow){
    var mesh=new THREE.Mesh(new THREE.BoxGeometry(x1-x0,y1-y0,z1-z0),m);
    mesh.position.set((x0+x1)/2,(y0+y1)/2,(z0+z1)/2);
    if(!noShadow)mesh.castShadow=true; mesh.receiveShadow=true; g.add(mesh); return mesh;
  }

  /* wall along axis 'x' (at z=fixed) or 'z' (at x=fixed), centre line a..b, with openings */
  function wall(g,axis,fixed,a,b,t,y0,h,ops){
    ops=(ops||[]).slice().sort(function(p,q){return p.c0-q.c0;});
    var e=t/2, cur=a-e, end=b+e;
    function seg(s0,s1,ya,yb,m,ns,th){
      if(s1-s0<1e-3||yb-ya<1e-3)return; var h2=(th||t)/2;
      if(axis==='x')box(g,s0,s1,ya,yb,fixed-h2,fixed+h2,m||M.wall,ns); else box(g,fixed-h2,fixed+h2,ya,yb,s0,s1,m||M.wall,ns);
    }
    ops.forEach(function(o){
      seg(cur,o.c0,y0,y0+h);
      if(o.sill>0)seg(o.c0,o.c1,y0,y0+o.sill);
      if(o.head<h)seg(o.c0,o.c1,y0+o.head,y0+h);
      if(o.type==='win')seg(o.c0+.04,o.c1-.04,y0+o.sill+.04,y0+o.head-.04,M.glass,true,.08);
      else if(o.type==='door')seg(o.c0+.05,o.c1-.05,y0,y0+o.head-.05,M.door,false,.14);
      else if(o.type==='shutter')seg(o.c0+.05,o.c1-.05,y0,y0+o.head-.05,M.shutter,false,.16);
      cur=o.c1;
    });
    seg(cur,end,y0,y0+h);
  }

  /* ---------- site ---------- */
  var plot=[[-8.7,-4.8],[7.7,-4.8],[7.7,-5.5],[29.5,-5.8],[32.6,45.7],[-3.0,45.7]];
  var shape=new THREE.Shape(); plot.forEach(function(p,i){var x=p[0],y=-p[1];i?shape.lineTo(x,y):shape.moveTo(x,y);}); shape.closePath();
  var plotGeo=new THREE.ShapeGeometry(shape); plotGeo.rotateX(-Math.PI/2);
  var plotMat=new THREE.MeshBasicMaterial({color:0xcdd5c2}); var plotMesh=new THREE.Mesh(plotGeo,plotMat); plotMesh.position.y=0.02; gSite.add(plotMesh);
  var outMat=new THREE.LineBasicMaterial({color:0x59645f});
  var outGeo=new THREE.BufferGeometry().setFromPoints(plot.map(function(p){return new THREE.Vector3(p[0],0.06,p[1]);}));
  gSite.add(new THREE.LineLoop(outGeo,outMat));
  var gridMat=new THREE.LineBasicMaterial({color:0xc6cdca,transparent:true,opacity:.7}); var gp=[];
  for(var i=-100;i<=100;i+=10){gp.push(new THREE.Vector3(i,0,-100),new THREE.Vector3(i,0,100),new THREE.Vector3(-100,0,i),new THREE.Vector3(100,0,i));}
  gSite.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(gp),gridMat));
  var shadowCatch=new THREE.Mesh(new THREE.PlaneGeometry(240,240),new THREE.ShadowMaterial({opacity:.18}));
  shadowCatch.rotation.x=-Math.PI/2; shadowCatch.position.y=0.03; shadowCatch.receiveShadow=true; gSite.add(shadowCatch);

  /* ---------- ground floor ---------- */
  box(gG,-0.4,23.1,0,GL,-0.4,39.6,M.plinth);
  box(gG,0,22.7,GL,GL+0.03,0,39.2,M.floor,true);
  /* porch pad (dashed on plan) */
  box(gG,23.1,30.7,0,GL,21.8,35.4,M.pad);
  var dash=new THREE.Line(new THREE.BufferGeometry().setFromPoints([[23.1,21.8],[30.7,21.8],[30.7,35.4],[23.1,35.4]].map(function(p){return new THREE.Vector3(p[0],GL+0.04,p[1]);})),new THREE.LineDashedMaterial({color:0x59645f,dashSize:.7,gapSize:.45}));
  dash.computeLineDistances(); gG.add(dash);
  /* front entrance steps */
  box(gG,11.7,23.1,0,1.0,39.6,41.1,M.step); box(gG,11.7,23.1,0,0.5,41.1,42.6,M.step);

  wall(gG,'x',0,0,22.7,T0,GL,H,[
    {c0:3.2,c1:7.4,sill:3,head:7,type:'win'},
    {c0:12.3,c1:14.9,sill:0,head:7,type:'door'},
    {c0:17.4,c1:20.4,sill:3.5,head:7,type:'win'}]);
  wall(gG,'z',22.7,0,39.2,T0,GL,H,[
    {c0:3.0,c1:6.2,sill:3.5,head:7,type:'win'},
    {c0:16.2,c1:19.8,sill:3,head:7,type:'win'},
    {c0:23.4,c1:28.4,sill:0,head:7.2,type:'door'}]);
  wall(gG,'z',0,0,35.4,T0,GL,H,[
    {c0:4.6,c1:8.6,sill:3,head:7,type:'win'},
    {c0:16.4,c1:18.4,sill:5.5,head:7,type:'win'},
    {c0:21.2,c1:23.0,sill:5.5,head:7,type:'win'},
    {c0:27.4,c1:31.4,sill:3,head:7,type:'win'}]);
  wall(gG,'x',35.4,0,11.7,T0,GL,H,[{c0:3.8,c1:7.8,sill:3,head:7,type:'win'}]);
  wall(gG,'x',39.2,11.7,22.7,T0,GL,H,[{c0:12.4,c1:16.6,sill:0,head:7.5,type:'open'}]);
  wall(gG,'z',11.7,0,39.2,.5,GL,H,[
    {c0:11.3,c1:14.3,sill:0,head:7,type:'door'},
    {c0:20.3,c1:24.1,sill:0,head:7.5,type:'open'},
    {c0:25.0,c1:28.0,sill:0,head:7,type:'door'}]);
  wall(gG,'x',32.8,11.7,22.7,.5,GL,H,[{c0:12.4,c1:15.8,sill:0,head:7,type:'door'}]);
  wall(gG,'x',14.7,0,11.7,T1,GL,H,[{c0:4.1,c1:6.5,sill:0,head:7,type:'door'}]);
  wall(gG,'x',19.9,0,11.7,T1,GL,H,[]);
  wall(gG,'x',24.4,0,11.7,T1,GL,H,[{c0:4.6,c1:7.2,sill:0,head:7,type:'door'}]);
  wall(gG,'z',8.0,19.9,24.4,T1,GL,H,[]);
  /* columns carrying the first floor shop */
  [[22.9,23.8,34.9,35.8],[31.1,32.0,34.9,35.8],[22.9,23.8,44.6,45.5],[31.1,32.0,44.6,45.5]].forEach(function(c){box(gG,c[0],c[1],0,GL+H,c[2],c[3],M.col);});

  /* ---------- first floor ---------- */
  box(gF,-0.4,23.1,GL+H,FL,-0.4,39.6,M.slab);
  box(gF,11.7,23.1,GL+H,FL,39.5,44.2,M.slab);
  box(gF,22.6,32.3,GL+H,FL,34.7,45.7,M.slab);
  box(gF,0,22.7,FL,FL+0.03,17.1,38.9,M.floor,true);
  wall(gF,'z',0,17.1,38.9,T0,FL,H,[
    {c0:18.4,c1:20.4,sill:5.5,head:7,type:'win'},
    {c0:22.6,c1:24.6,sill:5.5,head:7,type:'win'},
    {c0:29.6,c1:34.0,sill:3,head:7,type:'win'}]);
  wall(gF,'x',17.1,0,22.7,T0,FL,H,[{c0:19.0,c1:21.9,sill:0,head:7,type:'door'}]);
  wall(gF,'z',22.7,17.1,34.9,T0,FL,H,[{c0:24.9,c1:28.2,sill:3,head:7,type:'win'}]);
  wall(gF,'z',22.7,34.9,44,.4,FL,3.5,[]);
  wall(gF,'x',34.9,11.7,22.7,T0,FL,H,[{c0:19.3,c1:22.0,sill:0,head:7,type:'door'}]);
  /* shop moved to ground floor */
  box(gG,22.7,32.3,0,GL,35.4,45.9,M.plinth); box(gG,22.7,32.0,GL,GL+.03,35.4,45.5,M.floor,true); box(gG,24,30.6,0,.75,45.9,46.9,M.step);
  wall(gG,'z',32.0,34.9,45.5,T0,GL,H,[]);
  wall(gG,'z',22.7,39.2,45.5,T0,GL,H,[]);
  wall(gG,'x',34.9,22.7,32.0,T0,GL,H,[{c0:24.6,c1:27.6,sill:0,head:7,type:'door'}]);
  wall(gG,'x',45.5,22.7,32.0,T0,GL,H,[{c0:24.0,c1:30.6,sill:0,head:8,type:'shutter'}]);
  wall(gF,'z',11.7,17.1,38.9,.5,FL,H,[
    {c0:18.5,c1:21.0,sill:0,head:7,type:'door'},
    {c0:22.6,c1:25.1,sill:0,head:7,type:'door'},
    {c0:36.0,c1:38.4,sill:0,head:7,type:'door'}]);
  wall(gF,'x',21.5,0,11.7,T1,FL,H,[]);
  wall(gF,'x',25.9,0,11.7,T1,FL,H,[]);
  wall(gF,'x',38.9,0,11.7,T0,FL,H,[{c0:3.6,c1:7.6,sill:3,head:7,type:'win'}]);
  /* balcony and veranda parapets */
  wall(gF,'x',0,0,22.7,.5,FL,3.5,[]); wall(gF,'z',0,0,17.1,.5,FL,3.5,[]); wall(gF,'z',22.7,0,17.1,.5,FL,3.5,[]);
  wall(gF,'x',44,11.7,22.7,.4,FL,3.5,[]); wall(gF,'z',11.7,42.8,44,.4,FL,3.5,[]);

  /* roof slabs */
  var RY=FL+H;
  box(gR,-0.4,12.1,RY,RY+SL,16.7,39.3,M.roof); box(gR,11.7,23.1,RY,RY+SL,16.7,35.3,M.roof);

  /* ---------- stair (always visible) ---------- */
  var RISE=6/11, NS=11, X0=11.7, X1=0.9, RUN=(X0-X1)/NS;
  for(var s=1;s<=NS;s++){
    box(gS,X0-s*RUN,X0-(s-1)*RUN,0,s*RISE,42.9,45.8,M.step);       /* flight 1, south strip, climbs west */
    box(gS,X1+(s-1)*RUN,X1+s*RUN,0,6+s*RISE,39.8,42.7,M.step);       /* flight 2, north strip, climbs east */
  }
  box(gS,-2.0,X1,0,6,39.8,45.8,M.slab);
  function rail(x0,y0,x1,y1,z){
    var len=Math.hypot(x1-x0,y1-y0), m=new THREE.Mesh(new THREE.BoxGeometry(len,3,.3),M.rail);
    m.position.set((x0+x1)/2,(y0+y1)/2+1.5,z); m.rotation.z=Math.atan2(y1-y0,x1-x0); m.castShadow=true; m.receiveShadow=true; gS.add(m);
  }
  rail(X0,0,X1,6,45.65); rail(X1,6,X0,12,39.95);
  box(gS,-2.0,X1,6,9,45.5,45.8,M.rail); box(gS,-2.0,-1.7,6,9,39.8,45.8,M.rail); box(gS,-2.0,X1,6,9,39.8,40.1,M.rail);

  /* ---------- furniture ---------- */
  function bed(g,cx,cz,y,rot){
    var b=new THREE.Group();
    box(b,-3.3,3.3,0,0.9,-2.7,2.7,M.wood); box(b,-3.1,3.3,0.9,1.5,-2.5,2.5,M.fabric); box(b,-3.5,-3.2,0,3.0,-2.7,2.7,M.wood);
    box(b,-3.0,-2.0,1.5,1.8,-2.2,-0.2,M.white,true); box(b,-3.0,-2.0,1.5,1.8,0.2,2.2,M.white,true);
    b.position.set(cx,y,cz); b.rotation.y=rot; g.add(b);
  }
  function wc(g,x,z,y){ box(g,x-.6,x+.6,y,y+1.2,z-.8,z+.8,M.white); box(g,x+.4,x+.8,y+1.2,y+2.4,z-.7,z+.7,M.white); }
  bed(gG,4.8,7.3,GL,0); bed(gG,4.8,30.0,GL,0); bed(gF,4.8,32.0,FL,0); bed(gF,15.6,26.0,FL,0);
  box(gG,20.1,22.3,GL,GL+3,0.4,12.4,M.counter); box(gG,20.1,22.3,GL+3,GL+3.12,0.4,12.4,M.granite,true);
  box(gG,15.2,20.1,GL,GL+3,10.2,12.4,M.counter); box(gG,15.2,20.1,GL+3,GL+3.12,10.2,12.4,M.granite,true);
  wc(gG,10.2,17.3,GL); wc(gG,6.8,22.1,GL); wc(gF,10.6,19.3,FL); wc(gF,10.6,23.7,FL);

  /* ---------- interior design ---------- */
  var IM={bedf:mat(0xb98d62),tile:mat(0x9aa29f),sofa:mat(0x8b6f5a),rug:mat(0xd9a24a),acc:mat(0xb55d3c),
    steel:mat(0xaab1b5,{metalness:.5,roughness:.4}),blk:mat(0x1b1d1f),leaf:mat(0x4f8a4a),pot:mat(0x9a6a4c),
    mir:mat(0xd5e4ec,{roughness:.1,metalness:.3}),lamp:mat(0xfff2cf,{emissive:0xffd98a,emissiveIntensity:.8})};
  var fG=new THREE.Group(), fF=new THREE.Group(); gG.add(fG); gF.add(fF);
  var YG=GL+.06, YF=FL+.06, PI=Math.PI;
  function ov(g,y,x0,x1,z0,z1,m){box(g,x0,x1,y+.03,y+.06,z0,z1,m,true);}
  function f(g,y,x0,x1,z0,z1,h,m){return box(g,x0,x1,y,y+h,z0,z1,m);}
  function lg(g,x,y,z,r){var b=new THREE.Group();b.position.set(x,y,z);b.rotation.y=r;g.add(b);return b;}
  function sofa(g,x,y,z,r,L){var b=lg(g,x,y,z,r),m=IM.sofa;
    box(b,-1.4,1.4,.3,1.3,-L/2,L/2,m); box(b,-1.4,-.8,1.3,2.8,-L/2,L/2,m);
    box(b,-1.4,1.4,.3,2,-L/2,-L/2+.5,m); box(b,-1.4,1.4,.3,2,L/2-.5,L/2,m);
    box(b,-.8,-.4,1.3,2.1,-L/2+.6,-L/2+1.5,IM.acc,true); box(b,-.8,-.4,1.3,2.1,L/2-1.5,L/2-.6,IM.acc,true);}
  function chair(g,x,y,z,r){var b=lg(g,x,y,z,r);
    box(b,-.7,.7,1.2,1.4,-.7,.7,M.wood); box(b,-.7,-.55,1.4,3,-.7,.7,M.wood);
    [[-.7,-.7],[.6,-.7],[-.7,.6],[.6,.6]].forEach(function(p){box(b,p[0],p[0]+.1,0,1.2,p[1],p[1]+.1,M.wood,true);});}
  function table(g,y,x0,x1,z0,z1,h){box(g,x0,x1,y+h-.15,y+h,z0,z1,M.wood);
    [[x0,z0],[x1-.2,z0],[x0,z1-.2],[x1-.2,z1-.2]].forEach(function(p){box(g,p[0],p[0]+.2,y,y+h-.15,p[1],p[1]+.2,M.wood,true);});}
  function plant(g,x,y,z,s){var p=new THREE.Mesh(new THREE.CylinderGeometry(.5*s,.4*s,.9*s,14),IM.pot);p.position.set(x,y+.45*s,z);p.castShadow=true;g.add(p);
    var l=new THREE.Mesh(new THREE.SphereGeometry(.85*s,14,12),IM.leaf);l.position.set(x,y+1.6*s,z);l.castShadow=true;g.add(l);}
  function lamp(g,x,y,z){var p=new THREE.Mesh(new THREE.CylinderGeometry(.06,.06,4.2,8),IM.steel);p.position.set(x,y+2.1,z);g.add(p);
    var b=new THREE.Mesh(new THREE.SphereGeometry(.5,14,10),IM.lamp);b.position.set(x,y+4.5,z);g.add(b);}
  function ward(g,y,x0,x1,z0,z1){f(g,y,x0,x1,z0,z1,7,M.wood);}
  function nst(g,y,x0,x1,z0,z1){f(g,y,x0,x1,z0,z1,1.8,M.wood);}
  function bas(g,y,x0,x1,z0,z1,mz0,mz1){f(g,y,x0,x1,z0,z1,2.8,M.white);f(g,y+2.8,x0+.15,x1-.15,z0+.15,z1-.15,.1,IM.steel);f(g,y+4,x0,x1,mz0,mz1,2.6,IM.mir);}

  /* floor finishes: wood-look in bedrooms, tile in wet areas, kitchen, foyer, veranda, shop */
  ov(gG,GL,.4,11.5,.4,14.5,IM.bedf); ov(gG,GL,.4,11.5,24.6,35.2,IM.bedf); ov(gG,GL,.4,11.5,14.9,19.7,IM.tile); ov(gG,GL,.4,11.5,20.1,24.2,IM.tile);
  ov(gG,GL,12,22.4,.4,12.4,IM.tile); ov(gG,GL,12,22.4,33.1,38.9,IM.tile);
  ov(gF,FL,.4,11.5,17.5,21.2,IM.tile); ov(gF,FL,.4,11.5,21.8,25.6,IM.tile); ov(gF,FL,.4,11.5,26.2,38.5,IM.bedf); ov(gF,FL,12,22.4,17.5,34.6,IM.bedf);
  ov(gF,FL,12,22.4,35.3,43.8,IM.tile); ov(gG,GL,23.2,31.7,35.3,45.2,IM.tile); ov(gF,FL,.5,22.2,.5,16.6,IM.tile);

  /* ground floor: living + dining */
  f(fG,GL+.03,13.2,20.2,18.4,25.6,.03,IM.rug); sofa(fG,15.3,GL+.06,22,0,6.4); table(fG,GL+.06,17.8,19.4,20.4,22.8,1.4);
  f(fG,YG,21.1,22.3,20,23.2,1.8,M.wood); f(fG,YG+1.8,21.9,22.1,20.5,22.7,2.4,IM.blk);
  sofa(fG,17,YG,27.2,PI/2,2.6); lamp(fG,14.6,YG,26.8); plant(fG,22,YG,31.8,1);
  table(fG,YG,14.6,19.4,14,17,2.5); [15.6,18.4].forEach(function(x){chair(fG,x,YG,13.3,-PI/2);chair(fG,x,YG,17.7,PI/2);});
  /* kitchen */
  f(fG,GL+3.12,20.3,22.1,3.1,5.5,.08,IM.steel); f(fG,GL+3.12,20.4,22,7.6,9.4,.06,IM.blk);
  f(fG,GL+5.2,21.3,22.3,6.9,12.2,2.2,M.wood); f(fG,GL,15.2,17.2,.5,2.6,6.2,IM.steel);
  /* foyer */
  f(fG,YG,21,22.3,34,37,2.8,M.wood); f(fG,YG+4,22.2,22.32,34.3,36.7,2.6,IM.mir); f(fG,YG,12.1,13.4,35.3,38.5,3,M.wood); plant(fG,21.4,YG,38.2,.9);
  /* porch */
  table(fG,GL,27.2,28.8,30.2,31.8,1.6); chair(fG,26.2,GL,31,0); chair(fG,29.8,GL,31,PI); plant(fG,24.2,GL,22.6,1); plant(fG,30,GL,34.4,.9);
  /* ground bedrooms */
  f(fG,YG,3,10.5,3.8,10.8,.03,IM.rug); nst(fG,YG,.45,1.25,3.3,4.5); nst(fG,YG,.45,1.25,10.1,11.3); ward(fG,YG,7.2,11.2,12.9,14.5);
  table(fG,YG,3.5,7,.6,2.2,2.5); chair(fG,5.3,YG,3.2,PI/2);
  f(fG,YG,3,10.5,26.3,33.7,.03,IM.rug); nst(fG,YG,.45,1.25,25.9,27.1); nst(fG,YG,.45,1.25,33,34.2); ward(fG,YG,9.5,11.3,29,34.6);
  bas(fG,YG,7,8.6,15,16,14.9,15); bas(fG,YG,1,2.6,23.2,24.2,24.1,24.2);
  /* first floor */
  f(fF,YF,13,20,22.5,29.5,.03,IM.rug); nst(fF,YF,12,13.2,22,23.2); nst(fF,YF,12,13.2,28.8,30); ward(fF,YF,12,13.7,30.8,34.5);
  sofa(fF,20.6,YF,26.5,0,2.6); lamp(fF,21.6,YF,23);
  f(fF,YF,3,10.5,28.5,35.5,.03,IM.rug); nst(fF,YF,.45,1.25,27.9,29.1); nst(fF,YF,.45,1.25,34.9,36.1); ward(fF,YF,8.2,11.2,37.1,38.5); f(fF,YF,8.5,9.7,30.5,33.5,1.5,IM.acc);
  bas(fF,YF,7,8.6,17.6,18.6,17.5,17.6); bas(fF,YF,7,8.6,21.8,22.8,21.7,21.8);
  table(fF,YF,16.5,18.5,39.5,41.3,1.6); chair(fF,15.2,YF,40.4,0); chair(fF,19.8,YF,40.4,PI); plant(fF,13,YF,43.2,.9); plant(fF,21.5,YF,43.2,.9);
  table(fF,YF,5.5,7.1,7.6,9.2,1.6); chair(fF,4,YF,8.4,0); chair(fF,8.6,YF,8.4,PI); [3,8.5,14,19.5].forEach(function(x){plant(fF,x,YF,1.1,.9);});
  f(fG,YG,24.5,29,38.4,39.8,3.2,M.wood); f(fG,YG+3.2,24.4,29.1,38.3,39.9,.12,M.granite); chair(fG,26.7,YG,37.2,-PI/2);
  [36,40,43.8].forEach(function(z){f(fG,YG,30.2,31.6,z,z+.2,6.55,M.wood);});
  [.1,2.2,4.3,6.4].forEach(function(h,k){f(fG,YG+h,30.2,31.6,36,44,.15,M.wood);
    if(k<3)for(var j=0;j<5;j++)f(fG,YG+h+.15,30.5,31.3,36.4+j*1.5,37.4+j*1.5,.9+(j%2)*.5,(j+k)%2?IM.acc:IM.sofa);});

  /* interior styles */
  var ST=[
   {n:'Warm Modern',t:'ivory walls, beige vitrified tiles in the hall, oak-look wood in bedrooms, terracotta and tan accents.',c:{wall:0xeadfce,floor:0xd8cbb4,bedf:0xb98d62,tile:0x9aa29f,wood:0x7a5538,door:0x8a5a3c,fabric:0xc99a76,sofa:0x8b6f5a,rug:0xd9a24a,acc:0xb55d3c}},
   {n:'Classic Teak',t:'cream walls, dark teak furniture and doors, deep walnut floors, maroon and brass accents.',c:{wall:0xf2ead8,floor:0xcfc6b0,bedf:0x6b4a2f,tile:0x7a6f66,wood:0x4e3425,door:0x5a3a24,fabric:0x9a3b3b,sofa:0x5b2f2a,rug:0x7a2e2e,acc:0xc9a24a}},
   {n:'Coastal Light',t:'white walls, pale floors, light ash wood, soft blue upholstery and teal accents.',c:{wall:0xf4f6f4,floor:0xe6e8e4,bedf:0xdcc8a4,tile:0xb9c7cc,wood:0xb89a72,door:0xdfe4e2,fabric:0x7fa6b8,sofa:0x8aa7b5,rug:0xcfd9dc,acc:0x2f7f86}}];
  function applyStyle(i){var c=ST[i].c;
    [['wall',M.wall],['floor',M.floor],['bedf',IM.bedf],['tile',IM.tile],['wood',M.wood],['door',M.door],['fabric',M.fabric],['sofa',IM.sofa],['rug',IM.rug],['acc',IM.acc]].forEach(function(p){p[1].color.setHex(c[p[0]]);});
    document.querySelectorAll('[data-style]').forEach(function(b){b.setAttribute('aria-pressed',+b.getAttribute('data-style')===i?'true':'false');});
    document.getElementById('styleNote').textContent='Interior style, '+ST[i].n+': '+ST[i].t+' Furniture is a layout suggestion, sized to the room dimensions.'; dirty=true;}
  document.querySelectorAll('[data-style]').forEach(function(b){b.addEventListener('click',function(){applyStyle(+b.getAttribute('data-style'));});});
  document.getElementById('furnToggle').addEventListener('change',function(e){fG.visible=fF.visible=e.target.checked;dirty=true;});
  applyStyle(0);

  /* ---------- lights ---------- */
  scene.add(new THREE.HemisphereLight(0xffffff,0x8a9090,.95));
  var sun=new THREE.DirectionalLight(0xffffff,.9); sun.position.set(-30,90,70); sun.target.position.set(12,0,22);
  sun.castShadow=true; sun.shadow.mapSize.set(2048,2048);
  var sc=sun.shadow.camera; sc.left=-55; sc.right=55; sc.top=55; sc.bottom=-55; sc.near=10; sc.far=260;
  sun.shadow.bias=-0.0006; sun.shadow.normalBias=0.06; scene.add(sun,sun.target);

  /* ---------- room labels (DOM, constant pixel size) ---------- */
  var labels=[];
  function lab(name,dim,x,z,floor){
    var el=document.createElement('div'); el.className='lab';
    el.innerHTML=name+(dim?'<small>'+dim+'</small>':''); labelsEl.appendChild(el);
    labels.push({el:el,pos:new THREE.Vector3(x,(floor==='g'?GL:FL)+0.6,z),floor:floor});
  }
  lab('Kitchen','11′9″ × 10′0″',17,5.8,'g');
  lab('M. Bedroom','13′9″ × 9′9″',5.8,8.5,'g');
  lab('A. Toilet','9′9″ × 4′0″',5.8,17.3,'g');
  lab('A. Toilet','7′0″ × 4′0″',3.8,22.2,'g');
  lab('Bedroom','9′9″ × 10′9″',5.8,29.8,'g');
  lab('Hall','17′0″ × 10′0″',17,22,'g');
  lab('Foyer','10′0″ × 5′6″',17,36,'g');
  lab('Porch','',27,28.6,'g');
  lab('Balcony','',11.5,8.5,'f');
  lab('A. Toilet','10′4″ × 4′0″',5.8,19.3,'f');
  lab('A. Toilet','10′4″ × 4′0″',5.8,23.7,'f');
  lab('Master Bedroom 1','10′4″ × 12′6″',5.8,32.5,'f');
  lab('Master Bedroom 2','10′4″ × 17′9″',17.2,26,'f');
  lab('Veranda','10′4″ × 10′6″',17.2,39.6,'f');
  lab('Shop','9′0″ × 11′6″',27.3,40.2,'g');

  /* ---------- state, camera, controls ---------- */
  var mode='ext', labelsOn=true, dirty=true, tween=null;
  var tgt=new THREE.Vector3(11,7,21), th=-0.65, ph=1.0, r=90;
  var vTmp=new THREE.Vector3();

  function applyCam(){
    var sp=Math.sin(ph);
    camera.position.set(tgt.x+r*sp*Math.sin(th),tgt.y+r*Math.cos(ph),tgt.z+r*sp*Math.cos(th));
    camera.lookAt(tgt); camera.updateMatrixWorld(); dirty=true;
  }
  function fitR(R){var vf=FOV*Math.PI/180,hf=2*Math.atan(Math.tan(vf/2)*camera.aspect);return R/Math.sin(Math.min(vf,hf)/2);}
  var VIEWS={
    iso:function(){return{tx:11,ty:7,tz:21,th:-0.65,ph:1.0,r:fitR(36)};},
    plan:function(){return{tx:12,ty:0,tz:21,th:0,ph:0.001,r:fitR(31)};},
    east:function(){return{tx:11,ty:9,tz:21,th:0,ph:1.5,r:fitR(30)};},
    west:function(){return{tx:11,ty:9,tz:21,th:Math.PI,ph:1.5,r:fitR(30)};},
    north:function(){return{tx:11,ty:9,tz:21,th:Math.PI/2,ph:1.5,r:fitR(32)};},
    south:function(){return{tx:11,ty:9,tz:21,th:-Math.PI/2,ph:1.5,r:fitR(32)};}
  };
  function goTo(t,ms){
    var d=t.th-th; d=Math.atan2(Math.sin(d),Math.cos(d));
    tween={s:{tx:tgt.x,ty:tgt.y,tz:tgt.z,th:th,ph:ph,r:r},t:{tx:t.tx,ty:t.ty,tz:t.tz,th:th+d,ph:t.ph,r:t.r},t0:performance.now(),ms:ms};
    dirty=true;
  }
  function setCam(t){tgt.set(t.tx,t.ty,t.tz);th=t.th;ph=t.ph;r=t.r;applyCam();}

  function setMode(m){
    mode=m; gF.visible=(m!=='ground'); gR.visible=(m==='ext');
    document.querySelectorAll('[data-mode]').forEach(function(b){b.setAttribute('aria-pressed',b.getAttribute('data-mode')===m?'true':'false');});
    if(m!=='ext'&&ph>0.9){goTo({tx:tgt.x,ty:tgt.y,tz:tgt.z,th:th,ph:0.8,r:r},600);}
    dirty=true;
  }
  document.querySelectorAll('[data-mode]').forEach(function(b){b.addEventListener('click',function(){setMode(b.getAttribute('data-mode'));});});
  document.querySelectorAll('[data-view]').forEach(function(b){b.addEventListener('click',function(){
    var v=b.getAttribute('data-view'); if(v==='plan'&&mode==='ext')setMode('ground');
    goTo(VIEWS[v](),700);
  });});
  document.getElementById('labelsToggle').addEventListener('change',function(e){labelsOn=e.target.checked;dirty=true;});

  var pts=new Map();
  function camAxes(){var m=camera.matrixWorld.elements;return{right:new THREE.Vector3(m[0],m[1],m[2]),up:new THREE.Vector3(m[4],m[5],m[6])};}
  function pan(dx,dy){
    var f=2*r*Math.tan(FOV*Math.PI/360)/Math.max(stage.clientHeight,1), a=camAxes();
    tgt.addScaledVector(a.right,-dx*f); tgt.addScaledVector(a.up,dy*f); applyCam();
  }
  function orbit(dx,dy){th-=dx*0.0055; ph=Math.min(1.52,Math.max(0.001,ph-dy*0.0055)); applyCam();}
  function zoom(k){r=Math.min(320,Math.max(14,r*k)); applyCam();}
  canvas.addEventListener('contextmenu',function(e){e.preventDefault();});
  canvas.addEventListener('pointerdown',function(e){
    try{canvas.setPointerCapture(e.pointerId);}catch(_){}
    pts.set(e.pointerId,{x:e.clientX,y:e.clientY,b:e.button}); tween=null;
  });
  canvas.addEventListener('pointermove',function(e){
    var p=pts.get(e.pointerId); if(!p)return;
    if(pts.size===1){
      var dx=e.clientX-p.x, dy=e.clientY-p.y; p.x=e.clientX; p.y=e.clientY;
      if(e.shiftKey||p.b===2||p.b===1)pan(dx,dy); else orbit(dx,dy);
    }else if(pts.size===2){
      var arr=Array.from(pts.values()), d0=Math.hypot(arr[0].x-arr[1].x,arr[0].y-arr[1].y), m0x=(arr[0].x+arr[1].x)/2, m0y=(arr[0].y+arr[1].y)/2;
      p.x=e.clientX; p.y=e.clientY;
      var d1=Math.hypot(arr[0].x-arr[1].x,arr[0].y-arr[1].y), m1x=(arr[0].x+arr[1].x)/2, m1y=(arr[0].y+arr[1].y)/2;
      if(d1>0&&d0>0)zoom(d0/d1); pan(m1x-m0x,m1y-m0y);
    }
  });
  function up(e){pts.delete(e.pointerId);}
  canvas.addEventListener('pointerup',up); canvas.addEventListener('pointercancel',up);
  canvas.addEventListener('wheel',function(e){e.preventDefault();tween=null;zoom(Math.exp(e.deltaY*0.0012));},{passive:false});
  canvas.addEventListener('keydown',function(e){
    var k=e.key, h=true;
    if(k==='ArrowLeft')orbit(-18,0); else if(k==='ArrowRight')orbit(18,0); else if(k==='ArrowUp')orbit(0,-18); else if(k==='ArrowDown')orbit(0,18);
    else if(k==='+'||k==='=')zoom(.9); else if(k==='-')zoom(1.1); else h=false;
    if(h)e.preventDefault();
  });

  /* ---------- theme ---------- */
  function tok(n){return getComputedStyle(document.documentElement).getPropertyValue(n).trim();}
  function applyTheme(){
    var bg=tok('--stage')||'#e4e8e7'; scene.background=new THREE.Color(bg);
    gridMat.color.set(tok('--grid')||'#c6cdca'); plotMat.color.set(tok('--ground')||'#cdd5c2'); outMat.color.set(tok('--muted')||'#59645f');
    dirty=true;
  }
  new MutationObserver(applyTheme).observe(document.documentElement,{attributes:true,attributeFilter:['data-theme','class','style']});
  try{window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change',applyTheme);}catch(_){}

  /* ---------- resize and render loop ---------- */
  function resize(){
    var w=Math.max(stage.clientWidth,1), h=Math.max(stage.clientHeight,1);
    renderer.setSize(w,h,false); camera.aspect=w/h; camera.updateProjectionMatrix(); dirty=true;
  }
  new ResizeObserver(resize).observe(stage);

  var needle=document.getElementById('needle'), ntext=document.getElementById('ntext');
  function updateCompass(){
    var a=camAxes(), north=new THREE.Vector3(1,0,0);
    var ang=Math.atan2(north.dot(a.right),north.dot(a.up));
    needle.setAttribute('transform','rotate('+(ang*180/Math.PI).toFixed(1)+')');
    ntext.setAttribute('x',(Math.sin(ang)*25).toFixed(1)); ntext.setAttribute('y',(-Math.cos(ang)*25).toFixed(1));
  }
  function updateLabels(){
    var w=stage.clientWidth,h=stage.clientHeight;
    labels.forEach(function(l){
      var show=labelsOn&&((l.floor==='g'&&mode==='ground')||(l.floor==='f'&&mode==='first'));
      if(!show){l.el.style.display='none';return;}
      vTmp.copy(l.pos).project(camera);
      if(vTmp.z>1){l.el.style.display='none';return;}
      l.el.style.display=''; l.el.style.left=((vTmp.x*.5+.5)*w).toFixed(1)+'px'; l.el.style.top=((-vTmp.y*.5+.5)*h).toFixed(1)+'px';
    });
  }
  function frame(now){
    if(tween){
      var k=Math.min(1,(now-tween.t0)/tween.ms), e=k<.5?2*k*k:1-Math.pow(-2*k+2,2)/2, s=tween.s, t=tween.t;
      tgt.set(s.tx+(t.tx-s.tx)*e,s.ty+(t.ty-s.ty)*e,s.tz+(t.tz-s.tz)*e);
      th=s.th+(t.th-s.th)*e; ph=s.ph+(t.ph-s.ph)*e; r=s.r+(t.r-s.r)*e; applyCam();
      if(k>=1)tween=null;
    }
    if(dirty){dirty=false; renderer.render(scene,camera); updateCompass(); updateLabels();}
    requestAnimationFrame(frame);
  }

  applyTheme(); resize(); setCam(VIEWS.iso()); setMode('ground');
  requestAnimationFrame(frame);
})();
