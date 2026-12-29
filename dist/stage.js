import * as L from './vendor/three.module.js';
import {makeSoftwareRenderer} from './software-renderer.js';

let canvas=document.getElementById('lowCanvas');
const hc=document.getElementById('highCanvas'),vp=document.getElementById('viewport'),badge=document.getElementById('cameraBadge'),quality=document.getElementById('quality'),loadMsg=document.getElementById('loadMsg');
const roleIds=['keys','drums','vocal','guitar','bass'];
const locations={
 keys:[210,0,18],
 drums:[82,0,-108],
 vocal:[0,0,64],
 guitar:[-206,0,26],
 bass:[-106,0,-34]
};
const colors={keys:0xbc81f8,drums:0xe5ae54,vocal:0xff7eb6,guitar:0xff5e4a,bass:0x448be8};
// 5-piece Korean live-house band styling (3M / 2F, monochrome street-stage palette, Korean skin/eye/hair tones)
const configs={
 keys:{
  sex:'f',height:165,mood:'happy',
  shirt:0x24343c,shirt2:0x1b252c,pants:0x282630,shoe:0xebe8e1,accent:0x58717d,
  top:'long',bottom:'chinos',pattern:'plain',wash:.18,
  skin:0xe7c5ac,tone:.76,redness:.82,freckles:.04,lips:.68,relief:.92,
  hair:0x1e1716,hairStyle:'bob',hairLen:.95,hairVol:1.02,side:1,seed:745,
  eye:'#25170f',eyeInner:'#392315'
 },
 drums:{
  sex:'m',height:177,mood:'happy',
  shirt:0x35262e,shirt2:0x1f2027,pants:0x262933,shoe:0xdcd9d2,accent:0x8e4552,
  top:'tee',bottom:'jeans',pattern:'block',wash:.35,
  skin:0xdcb699,tone:1.04,redness:.88,freckles:.05,lips:.46,relief:1.15,
  hair:0x1b1716,hairStyle:'swept',hairLen:.9,hairVol:1.0,side:-1,seed:634,
  eye:'#291a11',eyeInner:'#3d2617'
 },
 vocal:{
  sex:'f',height:167,mood:'happy',
  shirt:0xeae7e1,shirt2:0x22232b,pants:0x1b1d24,shoe:0x1e1f24,accent:0xd8d4cc,
  top:'tee',bottom:'jeans',pattern:'plain',wash:.25,
  skin:0xebc8b0,tone:.78,redness:.85,freckles:.04,lips:.72,relief:.95,
  hair:0x171416,hairStyle:'long',hairLen:.95,hairVol:1.05,side:1,seed:301,
  eye:'#24160e',eyeInner:'#382214'
 },
 guitar:{
  sex:'m',height:179,mood:'neutral',
  shirt:0x1f2029,shirt2:0x343646,pants:0x283344,shoe:0xe8e6e0,accent:0x363844,
  top:'tee',bottom:'jeans',pattern:'plain',wash:.4,
  skin:0xe1bc9f,tone:.92,redness:.82,freckles:.05,lips:.45,relief:1.1,
  hair:0x151316,hairStyle:'swept',hairLen:1.08,hairVol:1.05,side:1,seed:412,
  eye:'#281910',eyeInner:'#3c2516'
 },
 bass:{
  sex:'m',height:181,mood:'neutral',
  shirt:0x2b2430,shirt2:0xd5d2cc,pants:0x22242c,shoe:0x25272e,accent:0x626675,
  top:'tee',bottom:'chinos',pattern:'stripes',wash:.2,
  skin:0xdfb89b,tone:.98,redness:.8,freckles:.06,lips:.44,relief:1.15,
  hair:0x241b17,hairStyle:'crop',hairLen:1.15,hairVol:1.0,side:-1,seed:523,
  eye:'#26180f',eyeInner:'#3a2415'
 }
};
const picks={
 keys:[210,110,52],
 drums:[82,112,-74],
 vocal:[0,134,68],
 guitar:[-206,106,56],
 bass:[-106,106,-4]
};
const R=document.getElementById('camera');
let current='high',hi=null,highLoading=false,low=null,softwareFallback=false;

function stageSet(T,scene){
 const grp=new T.Group();scene.add(grp);
 const mat=(color,roughness=.65,metalness=.05,emissive=0)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:emissive?1.0:0});
 const mesh=(g,m,x=0,y=0,z=0,parent=grp)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);o.castShadow=true;o.receiveShadow=true;return o};
 const box=(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
 const tube=(r,h,m,x,y,z,p)=>mesh(new T.CylinderGeometry(r,r,h,12),m,x,y,z,p);
 const bar=(a,b,r,m,p=grp)=>{const av=new T.Vector3(...a),bv=new T.Vector3(...b);const q=mesh(new T.CylinderGeometry(r,r,av.distanceTo(bv),8),m,0,0,0,p);q.position.copy(av).lerp(bv,.5);q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());return q};
 const metal=mat(0x9497b2,.35,.7),dark=mat(0x15161d,.8),black=mat(0x090b10,.45),gray=mat(0x272833),white=mat(0xe2e2d8,.28),steel=mat(0xc9ccd5,.32,.7);

 // Stage deck & front apron
 box(720,16,340,mat(0x1d1e29,.72,.08),0,-8,-4);
 box(720,8,12,mat(0x15161d,.6,.1),0,-4,164);

 // Modular truss & live-house lighting rig
 const rigCol=mat(0x353646,.5,.7);
 for(const x of [-330,330]){box(12,272,12,rigCol,x,136,-150);box(24,6,25,metal,x,3,-150);}
 box(672,10,12,rigCol,0,264,-150);
 for(let n=0;n<13;n++){
  const x=-312+n*52;
  bar([x,252,-145],[x+22,272,-155],1.5,metal);
  const c=n%3===0?0xff5b77:n%3===1?0x6f7aff:0x36d6cf;
  const m=mat(c,.38,0,c);
  box(24,9,10,m,x,253,-137);
 }

 // Acoustic live-house back wall with warm wood/dark slats and neon rails
 box(660,218,7,mat(0x111320,.85),0,111,-172);
 for(let i=0;i<21;i++){
  const x=-300+i*30;
  box(2.2,182,2,mat(i%5===0?0x58305e:0x1f2235,.88),x,113,-164);
 }
 for(const x of [-305,305]){
  box(3,206,4,mat(0xa03ab8,.45,0,0x782898),x,111,-157);
  box(76,118,40,black,x,58,52);
  for(const y of [28,82]){
   const s=mesh(new T.CylinderGeometry(24,24,2,32),gray,x,y,73);s.rotation.x=Math.PI/2;
   const a=mesh(new T.CylinderGeometry(13,13,3,24),black,x,y,75);a.rotation.x=Math.PI/2;
  }
 }

 // Stage monitors across apron (5 positions)
 for(const x of [-205,-105,0,105,208]){
  const a=box(46,14,26,black,x,8,136);a.rotation.x=-.17;
 }

 const instrument={};

 // Vocal boom microphone stand & dynamic mic at front center
 const [vx,vy,vz]=locations.vocal;
 const mg=new T.Group();mg.position.set(vx,0,vz+30);grp.add(mg);
 tube(14,2.6,black,0,1.3,0,mg);
 tube(1.15,132,dark,0,66,0,mg);
 tube(1.8,5,metal,0,132,0,mg);
 bar([0,132,4],[0,145,-14],.85,metal,mg);
 const micBody=bar([0,144,-11],[0,146.5,-16],1.45,dark,mg);
 const micHead=mesh(new T.SphereGeometry(2.35,14,12),steel,0,147,-17,mg);
 instrument.vocal={g:mg,micBody,micHead};

 // Electric guitar & electric bass
 for(const id of ['guitar','bass']){
  const [x,y,z]=locations[id], g=new T.Group();g.position.set(x-9,100,z+25);g.rotation.z=.23;grp.add(g);
  const shape=new T.Shape();
  shape.moveTo(-10,-19);shape.bezierCurveTo(-33,-23,-41,2,-24,15);shape.bezierCurveTo(-18,19,-10,11,-4,10);
  shape.bezierCurveTo(2,17,9,19,15,10);shape.lineTo(14,6);shape.bezierCurveTo(5,6,6,-8,20,-9);shape.bezierCurveTo(26,-27,-3,-27,-10,-19);
  const wood=mat(id==='guitar'?0xd0324b:0x2b5d9e,.28,.24), neckMat=mat(0x58443d,.5);
  mesh(new T.ExtrudeGeometry(shape,{depth:4,bevelEnabled:true,bevelThickness:1.6,bevelSize:1.8,bevelSegments:2,steps:1}),wood,0,0,-2,g);
  const length=id==='guitar'?60:70;
  box(length,5,3,neckMat,14+length/2,0,1,g);box(length,4.0,1.1,dark,14+length/2,0,3.0,g);
  box(14,7,4,wood,19+length,0,1,g);box(5,13,2,steel,-2,0,3,g);box(6,12,2,black,-10,0,3,g);
  for(let i=0;i<15;i++){const fx=17+length*(1-Math.pow(2,-i/12))*1.35;if(fx<14+length)box(.55,5,.6,metal,fx,0,3.6,g)}
  for(let i=0;i<(id==='guitar'?6:4);i++){const sy=(i-(id==='guitar'?2.5:1.5))*.64;bar([-19,sy,4.1],[15+length,sy,4.1],.14,steel,g)}
  for(let i=0;i<3;i++){const knob=mesh(new T.CylinderGeometry(1.4,1.4,1.2,10),black,-12+i*4,-13,4,g);knob.rotation.x=Math.PI/2}
  bar([x-20,136,z+8],[x+5,96,z+24],2.2,dark);
  instrument[id]={g,length};
 }

 // Stage keyboard / synthesizer
 const [kx,ky,kz]=locations.keys,kg=new T.Group();kg.position.set(kx,106,kz+37);kg.rotation.y=-.12;grp.add(kg);
 box(108,8,32,black,0,0,0,kg);
 for(let i=0;i<28;i++){
  box(3.55,2,24,white,-50+i*3.7,5,1,kg);
  if([0,1,3,4,5].includes(i%7)&&i<27)box(2,2.8,14,black,-48.3+i*3.7,7,7,kg);
 }
 box(104,7,5,gray,0,4,-15,kg);
 for(const x of [-37,37]){bar([x,-4,0],[x*-.9,-103,10],2,metal,kg);}
 instrument.keys={g:kg};

 // Four-piece drum kit + 3 cymbals
 const [dx,dy,dz]=locations.drums,dg=new T.Group();dg.position.set(dx,0,dz+37);grp.add(dg);
 function drum(r,h,x,y,z,color=0xa33b45,sideways=false){
  const m=mat(color,.38,.38);const shell=tube(r,h,m,x,y,z,dg);if(sideways)shell.rotation.x=Math.PI/2;
  for(const k of [-1,1]){
   const c=tube(r+.9,1.8,steel,x,y+(sideways?0:k*h/2),z+(sideways?k*h/2:0),dg);if(sideways)c.rotation.x=Math.PI/2;
   const hd=tube(r-.5,1.0,k===1?white:gray,x,y+(sideways?0:k*(h/2+1)),z+(sideways?k*(h/2+1):0),dg);if(sideways)hd.rotation.x=Math.PI/2;
  }
  return shell;
 }
 drum(30,34,0,32,33,0x7c263d,true);drum(18,14,-25,91,9,0xbf5853);drum(16,18,2,110,23);drum(15,17,32,107,25);drum(20,24,49,65,6);
 for(const [x,y,z,r] of [[-61,128,18,24],[56,136,23,28],[-40,108,-13,17]]){
  tube(1.1,y,metal,x,y/2,z,dg);
  const c=mesh(new T.CylinderGeometry(r,r,1.2,32),mat(0xc39542,.26,.72),x,y,z,dg);c.rotation.z=x<0?.12:-.12;
  for(let k=0;k<3;k++)bar([x,6,z],[x+Math.cos(k*2.094)*16,1,z+Math.sin(k*2.094)*16],.8,metal,dg);
 }
 const sticks=[0,1].map(()=>mesh(new T.CylinderGeometry(.55,.65,31,8),mat(0xe2b986,.72),0,0,0,grp));
 instrument.drums={g:dg,sticks};

 // Volumetric concert light beams
 const beams=[];
 for(let i=0;i<5;i++){
  const x=-250+i*125;
  const top=new T.Vector3(x,249,-132),bottom=new T.Vector3(x*.72,15,105);
  const g=new T.ConeGeometry(64,top.distanceTo(bottom),22,1,true);
  const c=[0xe94a79,0x5a67ff,0x40c4e8,0xb34af1,0xffa748][i];
  const m=new T.MeshBasicMaterial({color:c,transparent:true,opacity:.042,depthWrite:false,side:T.DoubleSide,blending:T.AdditiveBlending});
  const beam=mesh(g,m);
  beam.position.copy(top).lerp(bottom,.5);
  beam.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),top.clone().sub(bottom).normalize());
  beams.push(beam);
 }
 return {grp,mesh,box,bar,mat,instrument,beams,sticks};
}

function targets(id,data,t,beat){
 const n=data?.note?.n??64,hit=data?.hit||0,energy=data?.energy||0;
 const [x,y,z]=locations[id],sin=Math.sin(beat*2*Math.PI);
 if(id==='vocal'){
  const sway=Math.sin(t*2.4),lift=energy*16+hit*4;
  return {
   l:[x+18+4*sway,114+lift+3*Math.sin(t*4.8),z+17+energy*6],
   r:[x-4,140+energy*2.5*Math.sin(t*6)+hit*1.8,z+18],
   lh:energy>.25?'open':'relaxed',
   rh:'grip'
  };
 }
 if(id==='guitar'||id==='bass'){
  const neck=20+((n%12+12)%12)*2.55;
  return {
   l:[x-9+neck*Math.cos(.23),100+neck*Math.sin(.23),z+30],
   r:[x-13,100+8*(energy?Math.sin(t*35)*.45+hit:sin*.08),z+31],
   lh:'grip',rh:'pinch'
  };
 }
 if(id==='keys'){
  const offset=(n-60)*2.1,q=Math.max(-38,Math.min(38,offset));
  return {
   l:[x-25+q*.35,115-(hit*1.3),z+37],
   r:[x+12+q*.62,115-(hit*2.3),z+36],
   lh:'relaxed',rh:'relaxed'
  };
 }
 const dx=x,dz=z+37,side=[38,40,37].includes(n),hihat=[42,44,46,49,51,52,53,55,57,59].includes(n);
 return {
  l:[dx-25,106+(side?8*(1-hit):5),dz+11],
  r:[dx+(hihat?(n===49?55:-50):18),hihat?135+(1-hit)*9:122+8*(1-hit),dz+13],
  lh:'grip',rh:'grip'
 };
}

function lowHuman(T,set,id){
 const [x,y,z]=locations[id],c=configs[id],g=new T.Group();g.position.set(x,0,z);set.grp.add(g);
 const m=set.mat,body=m(c.shirt,.88),pants=m(c.pants,.8),skin=m(c.skin,.74),hair=m(c.hair,.85),shoe=m(c.shoe||0x13131a),black=m(0x201918);
 const sc=c.height/178;g.scale.setScalar(sc);
 function ell(rx,ry,rz,mt,px,py,pz){const o=set.mesh(new T.SphereGeometry(1,12,8),mt,px,py,pz,g);o.scale.set(rx,ry,rz);return o}
 ell(c.sex==='f'?17:20,30,11,body,0,117,0);ell(15.5,15,10,pants,0,91,0);ell(6.2,7,6,skin,0,150,0);
 const head=ell(9.8,12.8,9.8,skin,0,163,1);
 const hairMesh=ell(10.5,c.sex==='f'?11:8,10.8,hair,0,c.sex==='f'?166:169,c.sex==='f'?-1.5:0);
 if(c.sex==='f')ell(10.2,16,7,hair,0,151,-6.5);
 for(const a of [-1,1]){ell(1.15,1.15,1.7,black,a*3.8,165,9.5);ell(2.3,3.2,2,skin,a*9,161,0)}
 ell(1.7,2.4,2.4,skin,0,162,9.9);ell(3.2,.65,1.2,m(c.sex==='f'?0xb05c60:0x86544e),0,156,9.1);
 function limb(r1,r2,mt){return set.mesh(new T.CylinderGeometry(r1,r2,1,10),mt,0,0,0,g)}
 function aim(mesh,a,b){const A=new T.Vector3(...a),B=new T.Vector3(...b);mesh.position.copy(A).lerp(B,.5);mesh.scale.y=A.distanceTo(B);mesh.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),B.sub(A).normalize())}
 const arms={};
 for(const s of [-1,1]){
  const u=limb(5.8,7.2,body),f=limb(4.0,5.0,c.top==='long'?body:skin),hand=ell(4.2,5.8,2.7,skin,0,0,0);
  arms[s]={u,f,hand};
  const hip=[s*8.8,92,0],knee=[s*10.5,49,4],foot=[s*11.5,7,2];
  aim(limb(7.8,9.8,pants),hip,knee);aim(limb(5.8,7.8,pants),knee,foot);ell(6.8,5,13,shoe,s*11.5,5,6);
 }
 function pose(data,t,beat){
  const tar=targets(id,data,t,beat),bump=data.energy*.7*Math.sin(t*11+z);
  for(const [side,point] of [[-1,tar.r],[1,tar.l]]){
   const a=arms[side],q=point.map((n,i)=>(n-[x,y,z][i])/sc),shoulder=[side*19,137,0],elbow=[side*(26+Math.abs(q[0])*.04),112+q[1]*.035,15];
   aim(a.u,shoulder,elbow);aim(a.f,elbow,q);a.hand.position.set(...q);a.hand.quaternion.copy(a.f.quaternion);
  }
  head.rotation.z=.12*bump;hairMesh.rotation.z=head.rotation.z;head.rotation.x=.05*Math.sin(t*12)*data.energy;g.rotation.z=.01*bump;
 }
 return {pose,g};
}

function moveSticks(T,set,data,t,beat){
 const q=targets('drums',data,t,beat),hit=data.hit||0;
 for(const [i,a] of [q.l,q.r].entries()){
  const s=set.sticks[i],start=new T.Vector3(...a),end=new T.Vector3(a[0]+(i?5:-3),a[1]-12-13*hit,a[2]+16);
  s.position.copy(start).lerp(end,.5);
  s.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.clone().sub(start).normalize());
 }
}

function camGoal(mode,time,playing){
 const seq=['wide','vocal','guitar','wide','bass','drums','keys','wide'];
 const r=mode==='auto'?(playing?seq[Math.floor(time/6)%seq.length]:'wide'):mode;
 if(r==='wide')return {p:[0,182,Math.max(595,950/Math.max(1.05,vp.clientWidth/vp.clientHeight))],look:[0,108,-16],label:'WIDE SHOT'};
 const p=picks[r]||picks.vocal;
 const dx=r==='vocal'?24:r==='guitar'?-66:r==='bass'?-48:55;
 const dz=r==='vocal'?235:325;
 const dy=r==='vocal'?26:66;
 return {p:[p[0]+dx,p[1]+dy,p[2]+dz],look:[p[0],p[1]+(r==='vocal'?10:12),p[2]],label:r.toUpperCase()+' CLOSE-UP'};
}

function cameraStep(T,camera,goal,delta){
 const p=new T.Vector3(...goal.p);
 camera.position.lerp(p,Math.min(1,delta*2.4));
 camera.userData.look??=new T.Vector3(...goal.look);
 camera.userData.look.lerp(new T.Vector3(...goal.look),Math.min(1,delta*2.4));
 camera.lookAt(camera.userData.look);
}

function ensureLow(){
 if(low)return low;
 const T=L;let renderer,software=false;
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.35;
 }catch(e){
  const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;
  renderer=makeSoftwareRenderer(canvas);software=true;softwareFallback=true;
 }
 const scene=new T.Scene();scene.background=new T.Color(0x080a15);scene.fog=new T.Fog(0x080a15,820,1650);
 const camera=new T.PerspectiveCamera(43,1,1,2400);camera.position.set(0,208,880);camera.lookAt(0,104,-16);
 scene.add(new T.HemisphereLight(0x969bd1,0x3c263c,1.65));
 const a=new T.DirectionalLight(0xffe1c2,2.8);a.position.set(-100,300,420);a.castShadow=true;a.shadow.mapSize.set(1024,1024);
 Object.assign(a.shadow.camera,{left:-420,right:420,top:240,bottom:-240,near:1,far:950});scene.add(a);
 const b=new T.DirectionalLight(0x7287ff,2.4);b.position.set(240,300,-340);scene.add(b);
 const set=stageSet(T,scene);
 if(software)for(const beam of set.beams)beam.userData.cpuSkip=true;
 const humans=Object.fromEntries(roleIds.map(id=>[id,lowHuman(T,set,id)]));
 low={
  resize(){const {width,height}=vp.getBoundingClientRect();renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();},
  draw(s,dt){
   for(const id of roleIds)humans[id].pose(s.roles[id]||{energy:0,note:null,hit:0},s.time,s.beatPhase);
   moveSticks(T,set,s.roles.drums||{energy:0,note:null,hit:0},s.time,s.beatPhase);
   for(let i=0;i<set.beams.length;i++)set.beams[i].material.opacity=.026+(s.playing?.04*(.5+.5*Math.sin(s.time*2+i)):0);
   const g=camGoal(R.value,s.time,s.playing);badge.textContent=g.label;cameraStep(T,camera,g,dt);renderer.render(scene,camera);
  }
 };
 low.resize();
 return low;
}

async function setupHi(){
 const {Stage,THREE:T}=await import('./human/js/gfx.js'),{Human}=await import('./human/js/human.js'),{HumanLab}=await import('./human/js/api.js'),{Measures,DEFAULT,setSex}=await import('./human/js/recipe.js');
 const stage=new Stage(hc,{webgl:true});
 await stage.init();
 stage.light('night');
 stage.exposure.value=1.32;
 stage.sssOn.value=.68;
 stage.camera.fov=43;
 stage.camera.position.set(0,208,880);
 stage.camera.lookAt(0,104,-16);
 stage.focus(0,110,-15,430);

 const set=stageSet(T,stage.scene);
 const humans={};
 const measures=new Measures(await (await fetch('./human/data/measures.json')).json());
 let first;
 const hex=x=>'#'+x.toString(16).padStart(6,'0');

 for(const id of roleIds){
  loadMsg.textContent='실사 한국식 밴드 모델 준비 중 · '+(Object.keys(humans).length+1)+'/'+roleIds.length;
  const h=new Human(stage,'./human/data/');
  if(!first){await h.loadAssets();first=h;}else{h.D=first.D;h.X=first.X;h.buf=first.buf;h.build();}
  const lab=new HumanLab();lab.human=h;lab.stage=stage;lab.measures=measures;lab.hairQ=.34;
  const c=configs[id];
  let r=structuredClone(DEFAULT);
  if(c.sex==='f')r=setSex(r,'f');
  r.name=id;
  r.light='night';
  r.mood=c.mood;
  r.scale.height=c.height;
  r.skin={...r.skin,tone:c.tone,redness:c.redness,freckles:c.freckles,stubble:0,lips:c.lips,relief:c.relief};
  r.eyes={...r.eyes,color:c.eye,inner:c.eyeInner,pupil:.38,ring:.84};
  r.clothes={
   ...r.clothes,
   top:c.top,bottom:c.bottom,feet:'trainers',pattern:c.pattern,
   tee:hex(c.shirt),tee2:hex(c.shirt2),jeans:hex(c.pants),wash:c.wash,
   shoe:hex(c.shoe),accent:hex(c.accent),base:'#16181c'
  };
  r.hair={
   ...r.hair,
   style:c.hairStyle,color:hex(c.hair),density:.40,length:c.hairLen,volume:c.hairVol,
   side:c.side,seed:c.seed,brows:c.sex==='f'?.82:1.05,lashes:c.sex==='f'?1.28:1.0
  };
  lab.load(r);await lab.ready;
  h.motion.teleport(locations[id][0],locations[id][2],0);
  h.motion.look=[locations[id][0],130,locations[id][2]+110];
  h.motion.fidget=.4;
  h.useCorrectives=true;
  humans[id]=h;
 }

 let lastPose=0;
 function draw(s,dt){
  const goal=camGoal(R.value,s.time,s.playing);
  badge.textContent=goal.label;
  cameraStep(T,stage.camera,goal,dt);
  for(let i=0;i<set.beams.length;i++){
   set.beams[i].material.opacity=.028+(s.playing?.042*(.5+.5*Math.sin(s.time*2+i)):0);
  }
  lastPose+=dt;
  if(lastPose>=.075){
   const step=Math.min(lastPose,.11);lastPose=0;
   for(const id of roleIds){
    const h=humans[id],d=s.roles[id]||{energy:0,note:null,hit:0},q=targets(id,d,s.time,s.beatPhase);
    h.motion.reach.l={pos:q.l,hand:q.lh,at:.55,w:1,rate:20};
    h.motion.reach.r={pos:q.r,hand:q.rh,at:.55,w:1,rate:20};
    h.motion.look=[locations[id][0]+(s.playing?10*Math.sin(s.time*1.6+roleIds.indexOf(id)):0),id==='vocal'?136:124,locations[id][2]+110];
    if(id==='vocal'){
     h.face.talk=s.playing?Math.min(1.2,d.energy*1.25+(d.hit||0)*.25):0;
    }
    h.motion.pre=(p)=>{
     const P=h.rig.P,groove=s.playing?Math.max(d.energy,.18):0;
     p[P.head_bend]+=.06*groove*Math.sin(s.time*10.5+roleIds.indexOf(id));
     p[P.spine_lean0]+=.035*groove*Math.sin(s.time*4.8+roleIds.indexOf(id));
    };
    h.update(step);
   }
  }
  moveSticks(T,set,s.roles.drums||{energy:0,note:null,hit:0},s.time,s.beatPhase);
  stage.render();
 }
 return {draw,resize(){const {width,height}=vp.getBoundingClientRect();stage.resize(width,height,Math.min(devicePixelRatio,1.0))}};
}

function switchToLite(msg){
 current='lite';
 hc.classList.add('hidden');
 canvas.classList.remove('hidden');
 quality.textContent='실사 모델';
 try{ensureLow().resize();}catch(e){window.riffError('3D 렌더러 초기화 오류: '+e.message);}
 if(msg)window.riffError(msg);
}

async function activateHigh(){
 if(highLoading)return;
 if(softwareFallback){
  window.riffError('현재 브라우저에서 WebGL2를 사용할 수 없어 라이트 무대로 재생합니다. 실사 모델은 WebGL2 지원 기기에서 사용할 수 있어요.');
  return;
 }
 if(!hi){
  highLoading=true;quality.disabled=true;loadMsg.hidden=false;loadMsg.textContent='실사 한국식 밴드 데이터 불러오는 중…';
  try{
   hi=await setupHi();
  }catch(e){
   console.error(e);
   switchToLite('실사 모델을 실행하지 못해 라이트 무대로 전환했습니다. '+e.message);
  }finally{
   quality.disabled=false;loadMsg.hidden=true;highLoading=false;
  }
 }
 if(hi){
  current='high';
  canvas.classList.add('hidden');
  hc.classList.remove('hidden');
  quality.textContent='라이트 모드';
  hi.resize();
 }
}

function resize(){low?.resize();hi?.resize();}
new ResizeObserver(resize).observe(vp);

quality.onclick=async()=>{
 if(highLoading)return;
 if(current==='high'){switchToLite();return;}
 await activateHigh();
};

// Realistic 5-piece Korean band is now the default on startup
activateHigh();

let last=performance.now();
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.12,(now-last)/1000);
 if(now-last<26)return;
 last=now;
 const s=window.riffState?.();
 if(!s)return;
 try{
  if(current==='high'&&hi)hi.draw(s,dt);
  else if(low)low.draw(s,dt);
 }catch(e){
  if(current==='high'){
   console.error(e);
   switchToLite('실사 렌더링 오류로 라이트 모드로 전환했습니다.');
  }else console.error(e);
 }
}
requestAnimationFrame(frame);
