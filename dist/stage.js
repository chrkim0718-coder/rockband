import * as THREE from './vendor/three.module.js';
import {makeSoftwareRenderer} from './software-renderer.js';

let canvas=document.getElementById('lowCanvas');
const hc=document.getElementById('highCanvas'),vp=document.getElementById('viewport'),badge=document.getElementById('cameraBadge'),quality=document.getElementById('quality'),loadMsg=document.getElementById('loadMsg');
const L=(ko,en)=>window.riffI18n?window.riffI18n.L(ko,en):ko;
const setLoad=(txt,pct,sub)=>{if(window.riffSetLoading)window.riffSetLoading(txt,pct,sub);else if(loadMsg){loadMsg.hidden=false;loadMsg.textContent=txt;}};
const hideLoad=()=>{if(window.riffHideLoading)window.riffHideLoading();else if(loadMsg)loadMsg.hidden=true;};

const BASE_ROLES=['keys','drums','vocal','guitar','bass'];
let roleIds=[...BASE_ROLES],vocalSex='f';

const locations={
 keys:[205,0,22],
 drums:[88,0,-105],
 vocal:[0,0,66],
 guitar:[-205,0,28],
 bass:[-104,0,-32],
 // Dynamic extra band member positions when MIDI has additional parts
 guitar2:[-158,0,-98],
 brass:[-262,0,-58],
 strings:[152,0,-44],
 synth:[262,0,-58]
};

// Natural stage facing angles (yaw in radians, 0 = facing +Z audience) & rock-band wide stances
const stances={
 keys:{yaw:-.46,hips:[0,-2,0],feet:{l:[12,0,-3],r:[-12,0,5]}},
 drums:{yaw:-.08,hips:[0,-15,-4],feet:{l:[16,0,15],r:[-14,0,16]}},
 vocal:{yaw:.08,hips:[0,-1.5,0],feet:{l:[11,0,-5],r:[-11,0,8]}},
 guitar:{yaw:.24,hips:[0,-4,0],feet:{l:[17,0,-5],r:[-17,0,9]}},
 bass:{yaw:-.18,hips:[0,-3.5,0],feet:{l:[15,0,7],r:[-15,0,-5]}},
 guitar2:{yaw:.16,hips:[0,-3.5,0],feet:{l:[16,0,-4],r:[-16,0,8]}},
 brass:{yaw:.28,hips:[0,-2,0],feet:{l:[13,0,-4],r:[-13,0,6]}},
 strings:{yaw:-.22,hips:[0,-1.5,0],feet:{l:[11,0,-4],r:[-11,0,6]}},
 synth:{yaw:-.52,hips:[0,-2,0],feet:{l:[12,0,-3],r:[-12,0,5]}}
};

// Korean live-house band styling with clearly distinct individual Korean faces, hair, brows, and skin tones
const configs={
 keys:{
  sex:'f',height:165,mood:'happy',
  shirt:0x24343c,shirt2:0x1b252c,pants:0x282630,shoe:0xebe8e1,accent:0x58717d,
  top:'long',bottom:'chinos',pattern:'plain',wash:.18,
  skin:0xe7c5ac,tone:.70,redness:.75,freckles:.02,stubble:0,lips:.62,relief:.85,
  hair:0x462b1e,hairStyle:'bob',hairLen:.95,hairVol:1.05,side:1,seed:745,brows:.68,
  eye:'#2c1a0e',eyeInner:'#442815',
  face:{faceLength:.85,faceWidth:.95,jawWidth:-.75,chinOut:.80,eyeWidth:.85,eyeTilt:1.25,eyeHeight:-.45,noseLength:.65,noseOut:.75,mouthWidth:-.70,lipFullness:-.45}
 },
 drums:{
  sex:'m',height:177,mood:'happy',
  shirt:0x35262e,shirt2:0x1f2027,pants:0x262933,shoe:0xdcd9d2,accent:0x8e4552,
  top:'tee',bottom:'jeans',pattern:'block',wash:.35,
  skin:0xdcb699,tone:1.28,redness:.95,freckles:.08,stubble:.22,lips:.46,relief:1.25,
  hair:0x1c1715,hairStyle:'crop',hairLen:.92,hairVol:1.0,side:-1,seed:634,brows:1.22,
  eye:'#26170e',eyeInner:'#3a2415',
  face:{faceLength:-.65,faceWidth:.85,jawWidth:1.35,chinWidth:1.05,foreheadHeight:-.75,browRidge:.85,eyeWidth:-.65,noseWidth:.95,mouthWidth:.95,earOut:.55}
 },
 vocal:{
  sex:'f',height:167,mood:'neutral',
  shirt:0xeae7e1,shirt2:0x22232b,pants:0x1b1d24,shoe:0x1e1f24,accent:0xd8d4cc,
  top:'tee',bottom:'jeans',pattern:'plain',wash:.25,
  skin:0xebc8b0,tone:.78,redness:.88,freckles:.04,stubble:0,lips:.78,relief:.90,
  hair:0x141114,hairStyle:'long',hairLen:.98,hairVol:1.06,side:1,seed:301,brows:.78,
  eye:'#20130c',eyeInner:'#341e12',
  face:{faceLength:-.75,jawWidth:-1.15,chinWidth:-.85,eyeHeight:1.15,eyeTilt:.45,noseWidth:-.85,noseBridge:-.55,lipFullness:.95,browHeight:.75}
 },
 vocal_m:{
  sex:'m',height:178,mood:'neutral',
  shirt:0xe6e4de,shirt2:0x1e2028,pants:0x191b22,shoe:0x1d1f24,accent:0xd0ccc4,
  top:'tee',bottom:'jeans',pattern:'plain',wash:.22,
  skin:0xe3bfa4,tone:.88,redness:.82,freckles:.04,stubble:.08,lips:.52,relief:1.06,
  hair:0x1a1516,hairStyle:'swept',hairLen:1.08,hairVol:1.1,side:-1,seed:399,brows:1.08,
  eye:'#24160e',eyeInner:'#382214',
  face:{faceLength:.35,faceWidth:.25,jawWidth:.35,chinOut:.45,eyeHeight:.35,eyeTilt:.25,noseBridge:.45,lipFullness:.55,mouthWidth:.35}
 },
 guitar:{
  sex:'m',height:179,mood:'neutral',
  shirt:0x1f2029,shirt2:0x343646,pants:0x283344,shoe:0xe8e6e0,accent:0x363844,
  top:'tee',bottom:'jeans',pattern:'plain',wash:.4,
  skin:0xe1bc9f,tone:.86,redness:.78,freckles:.03,stubble:0,lips:.42,relief:1.05,
  hair:0x121116,hairStyle:'swept',hairLen:1.12,hairVol:1.08,side:1,seed:412,brows:1.15,
  eye:'#24160e',eyeInner:'#382214',
  face:{faceLength:1.15,faceWidth:-.55,jawWidth:.75,chinOut:.95,browRidge:1.05,browHeight:-.80,eyeHeight:-.75,eyeTilt:.45,noseBridge:.95,noseOut:.75,mouthWidth:.55}
 },
 bass:{
  sex:'m',height:181,mood:'neutral',
  shirt:0x2b2430,shirt2:0xd5d2cc,pants:0x22242c,shoe:0x25272e,accent:0x626675,
  top:'tee',bottom:'chinos',pattern:'stripes',wash:.2,
  skin:0xdfb89b,tone:1.05,redness:.84,freckles:.10,stubble:0,lips:.52,relief:1.10,
  hair:0x4a3426,hairStyle:'curly',hairLen:.95,hairVol:.92,side:-1,seed:523,brows:.92,
  eye:'#332012',eyeInner:'#4c311b',
  face:{faceLength:-.55,faceWidth:1.05,jawWidth:-.45,chinWidth:.75,eyeSpacing:1.05,eyeHeight:.65,eyeTilt:-.55,noseLength:-.75,noseWidth:.60,lipFullness:.75,browHeight:.65}
 },
 guitar2:{
  sex:'m',height:178,mood:'neutral',
  shirt:0x2e2a26,shirt2:0xcfc7bc,pants:0x1f2430,shoe:0xe4e0d8,accent:0x7a6552,
  top:'tee',bottom:'jeans',pattern:'wide',wash:.32,
  skin:0xe3bfa4,tone:.96,redness:.82,freckles:.05,stubble:.15,lips:.45,relief:1.08,
  hair:0x2c201b,hairStyle:'swept',hairLen:1.0,hairVol:1.0,side:-1,seed:856,brows:1.05,
  eye:'#271810',eyeInner:'#3b2517',
  face:{faceLength:.75,faceWidth:-.85,jawWidth:.45,browHeight:-.85,eyeSpacing:-.75,noseBridge:1.05,noseLength:.75,mouthWidth:-.45}
 },
 brass:{
  sex:'m',height:180,mood:'happy',
  shirt:0x222633,shirt2:0xd4c8b0,pants:0x1c1e24,shoe:0x1e2026,accent:0xb59148,
  top:'long',bottom:'chinos',pattern:'plain',wash:.16,
  skin:0xdeb79a,tone:1.18,redness:.88,freckles:.06,stubble:.20,lips:.48,relief:1.16,
  hair:0x181618,hairStyle:'crop',hairLen:1.05,hairVol:1.0,side:1,seed:967,brows:1.18,
  eye:'#281910',eyeInner:'#3c2516',
  face:{faceWidth:1.15,jawWidth:1.05,mouthWidth:.85,lipFullness:.85,eyeHeight:.45,noseWidth:.75}
 },
 strings:{
  sex:'f',height:166,mood:'happy',
  shirt:0xdfd8cf,shirt2:0x2b2930,pants:0x232129,shoe:0x252329,accent:0x9e8c7a,
  top:'long',bottom:'chinos',pattern:'plain',wash:.15,
  skin:0xebd0ba,tone:.68,redness:.80,freckles:.03,stubble:0,lips:.70,relief:.86,
  hair:0x2b1d17,hairStyle:'pony',hairLen:1.0,hairVol:1.0,side:1,seed:1078,brows:.72,
  eye:'#24160e',eyeInner:'#382214',
  face:{faceLength:.95,faceWidth:-.75,jawWidth:-.90,browHeight:.95,eyeSpacing:-.55,eyeHeight:.75,noseWidth:-.75,noseLength:.45,lipFullness:.45}
 },
 synth:{
  sex:'f',height:164,mood:'happy',
  shirt:0x2c243a,shirt2:0xe4dff0,pants:0x1f222c,shoe:0xebe8e1,accent:0x9874c9,
  top:'tee',bottom:'jeans',pattern:'plain',wash:.28,
  skin:0xe8c7ae,tone:.76,redness:.84,freckles:.05,stubble:0,lips:.68,relief:.88,
  hair:0x382328,hairStyle:'bob',hairLen:1.0,hairVol:1.06,side:-1,seed:1189,brows:.74,
  eye:'#25170f',eyeInner:'#392315',
  face:{faceLength:-1.05,faceWidth:.65,jawWidth:-1.05,chinWidth:-.95,eyeHeight:1.15,eyeSpacing:.75,noseLength:-.85,noseWidth:-.60,lipFullness:.75}
 }
};

const picks={
 keys:[205,104,54],
 drums:[88,100,-76],
 vocal:[0,134,68],
 guitar:[-205,106,54],
 bass:[-104,106,-6],
 guitar2:[-158,106,-70],
 brass:[-262,132,-38],
 strings:[152,130,-26],
 synth:[262,104,-22]
};

function roleBaseType(id){
 if(id==='synth')return 'keys';
 return id.replace(/\d+$/,'');
}

const EXTRA_GUITAR_SLOTS=[[-158,0,-98,.16],[-278,0,-48,.30],[-240,0,-138,.22],[-332,0,18,.38],[-315,0,-122,.28]];
const EXTRA_KEYS_SLOTS=[[268,0,-64,-.52],[168,0,-104,-.34],[326,0,10,-.66],[296,0,-148,-.52],[226,0,-166,-.40],[366,0,-82,-.62]];
const EXTRA_BASS_SLOTS=[[-48,0,-118,.08],[-195,0,-158,.18],[-118,0,-168,.12]];
const EXTRA_OUTFIT_COLORS=[0x2c243a,0x22303c,0x35252b,0x24332a,0x2e2a24,0x282738,0x382a22];
const EXTRA_HAIR_STYLES_F=['bob','long','pony'];
const EXTRA_HAIR_STYLES_M=['swept','crop','curly'];

function ensureRoleMeta(id){
 if(locations[id]&&stances[id]&&configs[id]&&picks[id]&&perf[id])return;
 const base=roleBaseType(id);
 const num=Math.max(2,parseInt(id.replace(/^\D+/,''),10)||2);
 const slotIdx=num-2;
 if(!locations[id]){
  const slots=base==='guitar'?EXTRA_GUITAR_SLOTS:base==='bass'?EXTRA_BASS_SLOTS:EXTRA_KEYS_SLOTS;
  const s=slots[slotIdx]||[
   (base==='keys'?1:-1)*(310+slotIdx*46),
   0,
   -80-(slotIdx%2)*68,
   base==='keys'?-.58:.32
  ];
  locations[id]=[s[0],s[1],s[2]];
  if(!stances[id]){
   stances[id]={
    yaw:s[3],
    hips:[0,base==='keys'?-2:-3.5,0],
    feet:base==='keys'?{l:[12,0,-3],r:[-12,0,5]}:{l:[16,0,-4],r:[-16,0,8]}
   };
  }
 }
 if(!stances[id])stances[id]={yaw:base==='keys'?-.48:.22,hips:[0,-2.5,0],feet:{l:[14,0,-4],r:[-14,0,6]}};
 if(!picks[id]){
  const [x,,z]=locations[id];
  picks[id]=[x,base==='keys'?104:106,z+28];
 }
 if(!configs[id]){
  const tpl=configs[base]||configs.keys;
  const isF=(base==='keys')?(num%2===0):(num%3===0);
  const cIdx=(num*3+(base==='keys'?1:2))%EXTRA_OUTFIT_COLORS.length;
  configs[id]={
   ...tpl,
   sex:isF?'f':'m',
   height:isF?164+(num%5):176+(num%6),
   shirt:EXTRA_OUTFIT_COLORS[cIdx],
   shirt2:0xd8d5ce,
   hairStyle:(isF?EXTRA_HAIR_STYLES_F:EXTRA_HAIR_STYLES_M)[num%3],
   seed:1200+num*113+(base==='keys'?17:41)
  };
 }
 if(!perf[id]){
  if(base==='guitar')perf[id]={fret:3,str:2,strumDir:1,lastTime:-1,lastStrumAt:-1,pickY:0};
  else if(base==='bass')perf[id]={fret:3,str:1,lastTime:-1,lastStrumAt:-1,pickY:0};
  else perf[id]={lx:0,lz:0,rx:0,rz:0,init:false};
 }
}

const R=document.getElementById('camera'),bgSelect=document.getElementById('bgTheme'),bandStyleSelect=document.getElementById('bandStyle'),vrmWrap=document.getElementById('vrmWrap'),vrmFile=document.getElementById('vrmFile');
let current='lite',hi=null,highLoading=false,low=null,vrmStage=null,vrmLoading=false,softwareFallback=false;
const HW_ACCEL=(typeof navigator!=='undefined')&&(!!navigator.gpu||(!/Android|iPhone|iPad|Mobile/i.test(navigator.userAgent)&&(navigator.hardwareConcurrency||4)>=4));
const BAND_STYLES={
 kband:{guitar:0xb8293d,bass:0x234c82,keys:0xaa1f26,extraGtr:[0xc97b36,0x2a6f8e,0x6e3580],metalness:.22,roughness:.24},
 qwer:{guitar:0xf58fb8,bass:0x78d6c6,keys:0xf4f1f8,extraGtr:[0x98b4ff,0xffc978,0xc39bff],metalness:.14,roughness:.22},
 metal:{guitar:0x14141a,bass:0x2b0b12,keys:0x17171f,extraGtr:[0x7a0c18,0x22242c,0x3c1020],metalness:.55,roughness:.20},
 visual:{guitar:0x5d2e8c,bass:0x172b4d,keys:0x201836,extraGtr:[0x1e7d8c,0x99266b,0x3c2c70],metalness:.46,roughness:.20},
 acoustic:{guitar:0xb5672c,bass:0x6b3e22,keys:0x4a2e1d,extraGtr:[0xc98a4a,0x7d4c2a,0x9e6334],metalness:.08,roughness:.36}
};
const BG_THEMES={
 rehearsal:{light:'studio',bgA:'#2c303a',bgB:'#14161b',exp:1.08,floor:0x3a2e25,apron:0x1f1915,wall:0x221d19,slatA:0x5c4432,slatB:0x3f3024,showWall:true},
 white:{light:'studio',bgA:'#f4f3ef',bgB:'#d9d7d0',exp:1.05,floor:0xe7e5df,apron:0xd0cec6,wall:0xf0eee8,slatA:0xe4e1d9,slatB:0xebe9e2,showWall:false},
 club:{light:'night',bgA:'#171d32',bgB:'#070910',exp:1.30,floor:0x181a24,apron:0x0f1018,wall:0x101321,slatA:0x2d2444,slatB:0x1a1e30,showWall:true},
 sunset:{light:'daylight',bgA:'#d97b54',bgB:'#2d2240',exp:.88,floor:0x343238,apron:0x222026,wall:0x2c2432,slatA:0x4a3444,slatB:0x362838,showWall:false},
 festival:{light:'night',bgA:'#0f1730',bgB:'#070a14',exp:1.24,floor:0x1b1d26,apron:0x101219,wall:0x121624,slatA:0x262e48,slatB:0x1a2033,showWall:false},
 minimal:{light:'studio',bgA:'#20222a',bgB:'#0e1015',exp:1.06,floor:0x1e2028,apron:0x14151c,wall:0x161820,slatA:0x262934,slatB:0x1d2029,showWall:true}
};
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const lerp=(a,b,t)=>a+(b-a)*t;

// -------------------- Free Orbit / Pan / Zoom Camera Controller --------------------
const camCtrl={
 target:[0,108,-16],
 yaw:0,
 pitch:.13,
 dist:660,
 mode:null,
 pointers:new Map(),
 pinchDist:0,
 lastCenter:null
};

function syncOrbitFromPose(pos,look){
 const dx=pos[0]-look[0],dy=pos[1]-look[1],dz=pos[2]-look[2];
 const dist=Math.max(24,Math.hypot(dx,dy,dz));
 camCtrl.target=[look[0],look[1],look[2]];
 camCtrl.dist=dist;
 camCtrl.yaw=Math.atan2(dx,dz);
 camCtrl.pitch=clamp(Math.asin(clamp(dy/dist,-1,1)),-.25,1.38);
}

function orbitCameraGoal(){
 const cp=Math.cos(camCtrl.pitch),sp=Math.sin(camCtrl.pitch);
 const sy=Math.sin(camCtrl.yaw),cy=Math.cos(camCtrl.yaw);
 const [tx,ty,tz]=camCtrl.target;
 return {
  p:[tx+camCtrl.dist*cp*sy,ty+camCtrl.dist*sp,tz+camCtrl.dist*cp*cy],
  look:[tx,ty,tz],
  label:L('FREE CAM · 드래그 회전 · 휠 확대 · 우클릭 이동','FREE CAM · Drag to Orbit · Scroll to Zoom · Right-Drag Pan')
 };
}

function enterFreeCam(){if(R.value!=='free')R.value='free';}

vp.addEventListener('contextmenu',e=>e.preventDefault());
vp.addEventListener('pointerdown',e=>{
 if(e.target.closest('button,select,input,a'))return;
 vp.setPointerCapture?.(e.pointerId);
 camCtrl.pointers.set(e.pointerId,{x:e.clientX,y:e.clientY,btn:e.button});
 enterFreeCam();
 if(camCtrl.pointers.size===1){
  camCtrl.mode=(e.button===2||e.button===1||e.shiftKey)?'pan':'orbit';
 }else if(camCtrl.pointers.size===2){
  const pts=[...camCtrl.pointers.values()];
  camCtrl.pinchDist=Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y);
  camCtrl.lastCenter=[(pts[0].x+pts[1].x)/2,(pts[0].y+pts[1].y)/2];
  camCtrl.mode='pinch';
 }
});
vp.addEventListener('pointermove',e=>{
 if(!camCtrl.pointers.has(e.pointerId))return;
 const prev=camCtrl.pointers.get(e.pointerId);
 const dx=e.clientX-prev.x,dy=e.clientY-prev.y;
 prev.x=e.clientX;prev.y=e.clientY;
 if(camCtrl.pointers.size===2){
  const pts=[...camCtrl.pointers.values()];
  const nd=Math.hypot(pts[1].x-pts[0].x,pts[1].y-pts[0].y);
  const cx=(pts[0].x+pts[1].x)/2,cy=(pts[0].y+pts[1].y)/2;
  if(camCtrl.pinchDist>1&&nd>1)camCtrl.dist=clamp(camCtrl.dist*(camCtrl.pinchDist/nd),24,1650);
  if(camCtrl.lastCenter)panBy(cx-camCtrl.lastCenter[0],cy-camCtrl.lastCenter[1]);
  camCtrl.pinchDist=nd;camCtrl.lastCenter=[cx,cy];
  return;
 }
 if(camCtrl.mode==='orbit'){
  camCtrl.yaw-=dx*.0065;
  camCtrl.pitch=clamp(camCtrl.pitch+dy*.0055,-.25,1.38);
 }else if(camCtrl.mode==='pan'){
  panBy(dx,dy);
 }
});
function endPointer(e){
 camCtrl.pointers.delete(e.pointerId);
 if(camCtrl.pointers.size<2){camCtrl.pinchDist=0;camCtrl.lastCenter=null;}
 if(camCtrl.pointers.size===0)camCtrl.mode=null;
}
vp.addEventListener('pointerup',endPointer);
vp.addEventListener('pointercancel',endPointer);
vp.addEventListener('wheel',e=>{
 e.preventDefault();
 enterFreeCam();
 camCtrl.dist=clamp(camCtrl.dist*Math.exp(e.deltaY*.0011),24,1650);
},{passive:false});
vp.addEventListener('dblclick',()=>{R.value='wide';});

function panBy(dx,dy){
 const scale=camCtrl.dist*.00135;
 const sy=Math.sin(camCtrl.yaw),cy=Math.cos(camCtrl.yaw);
 const sp=Math.sin(camCtrl.pitch),cp=Math.cos(camCtrl.pitch);
 camCtrl.target[0]+=(-dx*cy-dy*sy*sp)*scale;
 camCtrl.target[1]+=clamp(dy*cp*scale,-200,200);
 camCtrl.target[2]+=(dx*sy-dy*cy*sp)*scale;
 camCtrl.target[1]=clamp(camCtrl.target[1],20,260);
}

// -------------------- Real Instrument Playing Solvers --------------------
const GUITAR_TUNING=[40,45,50,55,59,64];
const BASS_TUNING=[28,33,38,43];

const perf={
 guitar:{fret:5,str:2,strumDir:1,lastTime:-1,lastStrumAt:-1,pickY:0},
 guitar2:{fret:3,str:2,strumDir:1,lastTime:-1,lastStrumAt:-1,pickY:0},
 bass:{fret:3,str:1,lastTime:-1,lastStrumAt:-1,pickY:0},
 keys:{lx:0,lz:0,rx:0,rz:0,init:false},
 synth:{lx:0,lz:0,rx:0,rz:0,init:false},
 brass:{pitch:64},
 strings:{bowPhase:0,pitch:67},
 // Right-handed drum kit coordinates in kit-local space (+X = drummer's LEFT, -X = drummer's RIGHT):
 // Snare at +18 (left hand), Hi-Hat at +34 (right hand crossover or left), Ride at -40 (right hand)
 drums:{
  lTarget:[18,84,15],rTarget:[32,100,17],
  lHit:0,rHit:0,kickHit:0,hhOpen:0,
  cymTilt:{crashL:0,crashR:0,ride:0},
  cymVel:{crashL:0,crashR:0,ride:0}
 }
};

function solveFretboardVoicing(notes,tuning,prevFret){
 if(!notes||!notes.length)return {fret:prevFret,str:(tuning.length-1)/2,isChord:false,span:0};
 const unique=[...new Set(notes.map(x=>x.n))].sort((a,b)=>a-b);
 const maxFret=tuning.length===6?20:18;
 let best=null;
 for(let anchor=0;anchor<=maxFret-3;anchor++){
  const usedStr=new Set(),assigned=[];
  for(const pitch of unique){
   let bestCand=null;
   for(let s=0;s<tuning.length;s++){
    if(usedStr.has(s))continue;
    const f=pitch-tuning[s];
    if(f<0||f>maxFret)continue;
    const inBox=f===0?0:Math.max(0,anchor-f,f-(anchor+3));
    const cost=inBox*6+Math.abs(f-anchor)*.6+Math.abs(f-prevFret)*.15;
    if(!bestCand||cost<bestCand.cost)bestCand={s,f,cost};
   }
   if(bestCand){usedStr.add(bestCand.s);assigned.push(bestCand);}
  }
  if(!assigned.length)continue;
  const fretted=assigned.filter(a=>a.f>0);
  const avgFret=fretted.length?fretted.reduce((a,b)=>a+b.f,0)/fretted.length:0;
  const avgStr=assigned.reduce((a,b)=>a+b.s,0)/assigned.length;
  const span=fretted.length?Math.max(...fretted.map(a=>a.f))-Math.min(...fretted.map(a=>a.f)):0;
  const score=assigned.length*20-Math.max(0,span-4)*8-Math.abs(avgFret-prevFret)*.55-assigned.reduce((a,b)=>a+b.cost,0)*.4;
  if(!best||score>best.score)best={score,fret:avgFret,str:avgStr,isChord:assigned.length>=2,span};
 }
 return best||{fret:clamp(unique[0]-tuning[0],0,maxFret),str:0,isChord:unique.length>=2,span:0};
}

// -------------------- Stage & Realistic Instruments Builder --------------------
function stageSet(T,scene){
 const grp=new T.Group();scene.add(grp);
 const mat=(color,roughness=.65,metalness=.05,emissive=0)=>new T.MeshStandardMaterial({color,roughness,metalness,emissive,emissiveIntensity:emissive?1.0:0});
 const mesh=(g,m,x=0,y=0,z=0,parent=grp)=>{const o=new T.Mesh(g,m);o.position.set(x,y,z);parent.add(o);o.castShadow=true;o.receiveShadow=true;return o};
 const box=(w,h,d,m,x,y,z,p)=>mesh(new T.BoxGeometry(w,h,d),m,x,y,z,p);
 const tube=(r,h,m,x,y,z,p,segs=16)=>mesh(new T.CylinderGeometry(r,r,h,segs),m,x,y,z,p);
 const bar=(a,b,r,m,p=grp)=>{const av=new T.Vector3(...a),bv=new T.Vector3(...b);const q=mesh(new T.CylinderGeometry(r,r,av.distanceTo(bv),10),m,0,0,0,p);q.position.copy(av).lerp(bv,.5);q.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),bv.sub(av).normalize());return q};

 const chrome=mat(0xd7dae2,.18,.88),metal=mat(0x8c909c,.32,.75),dark=mat(0x16171d,.75,.12),black=mat(0x0c0d12,.45,.15),gray=mat(0x2b2d36,.6,.1),white=mat(0xefeee8,.26,.04),ivory=mat(0xf5f3eb,.22,.02),ebony=mat(0x111216,.28,.08),walnut=mat(0x4b2c1a,.48,.06),brass=mat(0xcfa34c,.22,.82);

 // Clean warm wooden studio stage floor (dynamic theme materials)
 const floorMat=mat(0x3a2e25,.76,.05),apronMat=mat(0x1f1915,.68,.08);
 box(760,16,360,floorMat,0,-8,-4);
 box(760,8,12,apronMat,0,-4,172);
 // Drum rug under drum kit
 box(165,.8,125,mat(0x282930,.92,.02),locations.drums[0],.4,locations.drums[2]+16);

 // Warm acoustic wood-slat back wall (toggleable per background theme)
 const wallGroup=new T.Group();grp.add(wallGroup);
 const wallMat=mat(0x221d19,.88),slatMatA=mat(0x5c4432,.82),slatMatB=mat(0x3f3024,.82);
 box(700,220,7,wallMat,0,110,-174,wallGroup);
 for(let i=0;i<24;i++){
  const x=-325+i*28.2;
  box(3.2,186,2.6,i%3===0?slatMatA:slatMatB,x,112,-167,wallGroup);
 }

 // Seoul Rooftop Sunset 3D environment (sky gradient + sun + skyline + rooftop railing + warm string lights)
 const rooftopGroup=new T.Group();rooftopGroup.visible=false;grp.add(rooftopGroup);
 {
  const skyC=document.createElement('canvas');skyC.width=512;skyC.height=512;
  const sctx=skyC.getContext('2d');
  const grad=sctx.createLinearGradient(0,0,0,512);
  grad.addColorStop(0.00,'#171633');
  grad.addColorStop(0.24,'#38264f');
  grad.addColorStop(0.46,'#7e3a5b');
  grad.addColorStop(0.66,'#d96248');
  grad.addColorStop(0.82,'#f79a52');
  grad.addColorStop(0.95,'#ffd27d');
  grad.addColorStop(1.00,'#ffe3a3');
  sctx.fillStyle=grad;sctx.fillRect(0,0,512,512);
  // Glowing sunset sun & halo near the horizon
  const sunHalo=sctx.createRadialGradient(256,396,8,256,396,150);
  sunHalo.addColorStop(0,'rgba(255,248,214,0.95)');
  sunHalo.addColorStop(0.22,'rgba(255,204,128,0.68)');
  sunHalo.addColorStop(0.55,'rgba(247,120,76,0.22)');
  sunHalo.addColorStop(1,'rgba(247,120,76,0)');
  sctx.fillStyle=sunHalo;sctx.fillRect(0,220,512,292);
  // Soft warm sunset cloud streaks
  for(const [cx,cy,rx,ry,a] of [[110,275,92,14,.28],[385,250,108,16,.24],[210,315,120,12,.32],[420,335,88,10,.26],[85,345,76,9,.22]]){
   const cg=sctx.createRadialGradient(cx,cy,4,cx,cy,rx);
   cg.addColorStop(0,`rgba(255,198,142,${a})`);
   cg.addColorStop(1,'rgba(255,160,110,0)');
   sctx.save();sctx.scale(1,ry/rx);sctx.fillStyle=cg;sctx.beginPath();sctx.arc(cx,cy*(rx/ry),rx,0,Math.PI*2);sctx.fill();sctx.restore();
  }
  const skyTex=new T.CanvasTexture(skyC);
  if(T.SRGBColorSpace)skyTex.colorSpace=T.SRGBColorSpace;
  const skyDome=new T.Mesh(
   new T.SphereGeometry(1450,32,20),
   new T.MeshBasicMaterial({map:skyTex,side:T.BackSide,depthWrite:false,fog:false})
  );
  skyDome.position.set(0,180,0);
  rooftopGroup.add(skyDome);

  // Rooftop concrete parapet & steel safety railing along back edge
  const concreteMat=mat(0x3b353b,.88,.04);
  const railMat=mat(0x232129,.42,.68);
  box(780,32,14,concreteMat,0,16,-184,rooftopGroup);
  box(784,4,18,mat(0x52484e,.78,.06),0,33,-184,rooftopGroup);
  for(const ry of [62,88])box(772,2.4,2.4,railMat,0,ry,-184,rooftopGroup);
  for(let px=-370;px<=370;px+=74)box(2.8,58,2.8,railMat,px,62,-184,rooftopGroup);

  // Warm rooftop cafe string lights (poles + sagging cable + glowing Edison bulbs)
  const bulbMat=mat(0xffd27d,.2,.05,0xffb44c);
  for(const px of [-360,0,360])tube(2.2,235,railMat,px,118,-182,rooftopGroup,10);
  const bulbCount=18;
  for(let i=0;i<=bulbCount;i++){
   const t=i/bulbCount,bx=-360+t*720;
   const spanT=(t*2)%1;
   const sag=Math.sin(spanT*Math.PI)*24;
   const by=228-sag;
   if(i>0){
    const pt=(i-1)/bulbCount,pbx=-360+pt*720,pSpanT=(pt*2)%1,pby=228-Math.sin(pSpanT*Math.PI)*24;
    bar([pbx,pby,-182],[bx,by,-182],.55,dark,rooftopGroup);
   }
   if(i>0&&i<bulbCount){
    const bulb=new T.Mesh(new T.SphereGeometry(2.6,10,8),bulbMat);
    bulb.position.set(bx,by-4.5,-182);
    rooftopGroup.add(bulb);
   }
  }

  // City skyline silhouette & warm glowing building windows behind rooftop
  const bldgMatA=mat(0x211b2c,.92,.04),bldgMatB=mat(0x2b2236,.9,.05);
  const winMat=new T.MeshBasicMaterial({color:0xffca7a});
  const skyline=[
   [-780,155,95,-540],[-650,235,105,-580],[-520,180,88,-520],[-410,295,112,-600],
   [-285,175,92,-530],[-175,245,98,-570],[-55,150,86,-520],[65,215,96,-560],
   [190,320,118,-620],[325,195,92,-535],[445,265,106,-580],[575,165,94,-525],
   [705,225,108,-570],[835,170,96,-540]
  ];
  skyline.forEach(([bx,bh,bw,bz],idx)=>{
   const m=idx%2===0?bldgMatA:bldgMatB;
   const bm=new T.Mesh(new T.BoxGeometry(bw,bh,70),m);
   bm.position.set(bx,bh/2-80,bz);
   rooftopGroup.add(bm);
   const cols=Math.max(2,Math.floor(bw/24)),rows=Math.max(3,Math.floor(bh/32));
   for(let r=0;r<rows;r++){
    for(let c=0;c<cols;c++){
     if(((idx*13+r*7+c*5)%5)!==0)continue;
     const wm=new T.Mesh(new T.PlaneGeometry(7,9),winMat);
     wm.position.set(bx-bw/2+16+c*((bw-32)/Math.max(1,cols-1)),bh-96-r*28,bz+35.6);
     rooftopGroup.add(wm);
    }
   }
  });
  // Iconic Namsan-style Seoul tower silhouette on the right horizon
  const tx=310,tz=-680;
  const towerMat=mat(0x1f192b,.85,.1);
  const tShaft=new T.Mesh(new T.CylinderGeometry(5,9,240,12),towerMat);tShaft.position.set(tx,110,tz);rooftopGroup.add(tShaft);
  const tDeck=new T.Mesh(new T.CylinderGeometry(24,18,22,16),towerMat);tDeck.position.set(tx,220,tz);rooftopGroup.add(tDeck);
  const tSpire=new T.Mesh(new T.CylinderGeometry(1.2,3.5,85,8),towerMat);tSpire.position.set(tx,272,tz);rooftopGroup.add(tSpire);
  const tBeacon=new T.Mesh(new T.SphereGeometry(4,10,8),new T.MeshBasicMaterial({color:0xff7256}));tBeacon.position.set(tx,315,tz);rooftopGroup.add(tBeacon);
 }

 // Outdoor Rock Festival 3D Stage (starry night sky + truss towers & roof + LED screen + line-array speakers + stage beams)
 const festivalGroup=new T.Group();festivalGroup.visible=false;grp.add(festivalGroup);
 {
  const fSkyC=document.createElement('canvas');fSkyC.width=512;fSkyC.height=512;
  const fsctx=fSkyC.getContext('2d');
  const fgrad=fsctx.createLinearGradient(0,0,0,512);
  fgrad.addColorStop(0.00,'#060916');
  fgrad.addColorStop(0.35,'#0e1633');
  fgrad.addColorStop(0.68,'#1c254a');
  fgrad.addColorStop(0.88,'#31294f');
  fgrad.addColorStop(1.00,'#1b2430');
  fsctx.fillStyle=fgrad;fsctx.fillRect(0,0,512,512);
  // Crisp stars in upper night sky
  for(let i=0;i<90;i++){
   const sx=(i*173)%512,sy=(i*97)%260,sr=(i%3===0)?1.6:0.9;
   fsctx.fillStyle=`rgba(235,242,255,${0.35+(i%5)*0.14})`;
   fsctx.beginPath();fsctx.arc(sx,sy,sr,0,Math.PI*2);fsctx.fill();
  }
  // Subtle festival horizon glow
  const hGlow=fsctx.createRadialGradient(256,420,10,256,420,210);
  hGlow.addColorStop(0,'rgba(110,145,255,0.28)');
  hGlow.addColorStop(0.5,'rgba(255,95,155,0.14)');
  hGlow.addColorStop(1,'rgba(20,25,45,0)');
  fsctx.fillStyle=hGlow;fsctx.fillRect(0,220,512,292);
  const fSkyTex=new T.CanvasTexture(fSkyC);
  if(T.SRGBColorSpace)fSkyTex.colorSpace=T.SRGBColorSpace;
  const fSkyDome=new T.Mesh(
   new T.SphereGeometry(1500,32,20),
   new T.MeshBasicMaterial({map:fSkyTex,side:T.BackSide,depthWrite:false,fog:false})
  );
  fSkyDome.position.set(0,180,0);
  festivalGroup.add(fSkyDome);

  // Outdoor festival grass/ground plane extending around the stage
  const field=new T.Mesh(new T.PlaneGeometry(2800,2400),mat(0x16221b,.96,.02));
  field.rotation.x=-Math.PI/2;field.position.set(0,-16,-200);
  festivalGroup.add(field);

  // Heavy steel festival truss towers (4 corners) + overhead truss frame + roof canopy
  const trussMat=mat(0x2d323e,.38,.78);
  const roofMat=mat(0x141720,.82,.12);
  for(const [tx,tz] of [[-370,-176],[370,-176],[-370,136],[370,136]]){
   for(const ox of [-6,6])for(const oz of [-6,6])box(2.2,290,2.2,trussMat,tx+ox,145,tz+oz,festivalGroup);
   for(let ty=24;ty<=276;ty+=36)box(14,2,14,trussMat,tx,ty,tz,festivalGroup);
  }
  // Overhead horizontal trusses (front, back, left, right)
  for(const tz of [-176,136]){
   for(const oy of [276,288])box(754,2.8,14,trussMat,0,oy,tz,festivalGroup);
  }
  for(const tx of [-370,370]){
   for(const oy of [276,288])box(14,2.8,326,trussMat,tx,oy,-20,festivalGroup);
  }
  // Arched festival canopy roof + front header fascia
  box(768,6,336,roofMat,0,295,-20,festivalGroup);
  box(768,18,6,mat(0x1c2030,.6,.2),0,286,146,festivalGroup);

  // Backstage widescreen LED concert screen with glowing festival graphic
  const ledC=document.createElement('canvas');ledC.width=512;ledC.height=256;
  const lctx=ledC.getContext('2d');
  const lg=lctx.createLinearGradient(0,0,512,256);
  lg.addColorStop(0,'#131736');lg.addColorStop(.5,'#2c1642');lg.addColorStop(1,'#10263f');
  lctx.fillStyle=lg;lctx.fillRect(0,0,512,256);
  for(let i=0;i<32;i++){
   const bh=36+Math.abs(Math.sin(i*.45)*110)+((i*29)%42);
   const col=i%3===0?'rgba(255,100,90,.42)':i%3===1?'rgba(105,190,255,.38)':'rgba(186,120,255,.38)';
   lctx.fillStyle=col;
   lctx.fillRect(8+i*15.5,244-bh,11,bh);
  }
  lctx.fillStyle='rgba(255,255,255,0.88)';
  lctx.font='900 44px sans-serif';lctx.textAlign='center';
  lctx.fillText('LIVE FEST',256,118);
  lctx.fillStyle='rgba(255,165,130,0.85)';
  lctx.font='700 18px monospace';
  lctx.fillText('OUTDOOR ROCK STAGE',256,152);
  const ledTex=new T.CanvasTexture(ledC);
  if(T.SRGBColorSpace)ledTex.colorSpace=T.SRGBColorSpace;
  box(436,196,6,dark,0,126,-184,festivalGroup);
  const ledPanel=new T.Mesh(new T.PlaneGeometry(424,184),new T.MeshBasicMaterial({map:ledTex}));
  ledPanel.position.set(0,126,-180.5);
  festivalGroup.add(ledPanel);

  // Hanging Line-Array PA speakers on left & right truss
  for(const sx of [-318,318]){
   for(let i=0;i<5;i++){
    const sp=box(44,14,24,black,sx,238-i*16,120,festivalGroup);
    sp.rotation.x=i*.05;
   }
  }

  // Glowing overhead truss par-can lights + subtle volumetric stage beams
  const beamColors=[0x58c4ff,0xff6484,0xffd17a,0x9d7bff,0x58c4ff,0xff6484];
  beamColors.forEach((col,i)=>{
   const lx=-275+i*110;
   const lamp=new T.Mesh(new T.CylinderGeometry(5,6.5,12,12),dark);lamp.position.set(lx,268,128);lamp.rotation.x=.38;festivalGroup.add(lamp);
   const lens=new T.Mesh(new T.SphereGeometry(4.2,10,8),new T.MeshBasicMaterial({color:col}));lens.position.set(lx,263,126);festivalGroup.add(lens);
   const cone=new T.Mesh(
    new T.ConeGeometry(42,215,18,1,true),
    new T.MeshBasicMaterial({color:col,transparent:true,opacity:.09,side:T.DoubleSide,depthWrite:false})
   );
   cone.position.set(lx,165,86);
   cone.rotation.x=.36;
   festivalGroup.add(cone);
  });

  // Glowing front stage apron LED accent bar
  box(748,2.2,2.2,mat(0x58c4ff,.2,.1,0x3ca8ff),0,0.5,177.5,festivalGroup);
 }

 // Marshall-style guitar & bass combo amps behind players (Korean band studio look!)
 for(const [ax,az,ry] of [[-215,-48,.22],[-108,-92,-.15]]){
  const amp=new T.Group();amp.position.set(ax,0,az);amp.rotation.y=ry;grp.add(amp);
  box(58,48,28,black,0,28,0,amp);
  box(52,32,1.5,mat(0x262421,.9,.05),0,24,14.2,amp);
  box(52,7,1.6,brass,0,46,14.2,amp);
  for(let k=0;k<6;k++)tube(.9,1.4,black,-18+k*7,46,15.4,amp,8);
 }

 // Left/Right PA speaker stacks
 for(const x of [-315,315]){
  box(74,116,40,black,x,58,52);
  for(const y of [28,82]){
   const s=mesh(new T.CylinderGeometry(23,23,2,32),gray,x,y,73);s.rotation.x=Math.PI/2;
   const a=mesh(new T.CylinderGeometry(12,12,3,24),black,x,y,75);a.rotation.x=Math.PI/2;
  }
 }

 // 5 floor monitors
 for(const x of [-205,-105,0,105,208]){
  const a=box(44,13,25,black,x,7.5,138);a.rotation.x=-.17;
 }

 const instrument={};

 function buildGuitar(id,bodyColor,isBass=false){
  const [x,y,z]=locations[id],yaw=stances[id]?.yaw||0;
  const g=new T.Group();
  // Position guitar with clean chest clearance for both Realistic Human Lab and VRM avatars
  const fwdX=Math.sin(yaw),fwdZ=Math.cos(yaw),rtX=Math.cos(yaw),rtZ=-Math.sin(yaw);
  g.position.set(x+fwdX*22.5-rtX*6.0,95,z+fwdZ*22.5-rtZ*6.0);
  g.rotation.set(-.04,yaw,isBass?.36:.32);
  grp.add(g);

  // Authentic sleek Stratocaster / Jazz-Bass double-cutaway body silhouette (~44cm x 31cm)
  const sc=isBass?1.05:1.0;
  const shape=new T.Shape();
  shape.moveTo(-24*sc,0);
  // Upper rear bout -> contoured waist -> long sleek upper cutaway horn -> neck pocket
  shape.bezierCurveTo(-24*sc,12*sc,-14*sc,16.5*sc,-5*sc,13.5*sc);
  shape.bezierCurveTo(1*sc,11.5*sc,3*sc,9.5*sc,6*sc,12*sc);
  shape.bezierCurveTo(10*sc,15.5*sc,16.5*sc,16*sc,18.5*sc,12.5*sc);
  shape.bezierCurveTo(19.5*sc,10*sc,15*sc,8*sc,11.5*sc,5.5*sc);
  shape.lineTo(10.5*sc,3.2*sc);
  shape.lineTo(10.5*sc,-3.2*sc);
  // Lower cutaway horn -> lower waist -> lower rear bout
  shape.lineTo(11.5*sc,-5.5*sc);
  shape.bezierCurveTo(14*sc,-7.2*sc,15.5*sc,-9.5*sc,13.8*sc,-11.8*sc);
  shape.bezierCurveTo(11.5*sc,-14.5*sc,6.5*sc,-13.5*sc,3*sc,-10.5*sc);
  shape.bezierCurveTo(-1*sc,-9*sc,-5*sc,-14.5*sc,-13*sc,-15.5*sc);
  shape.bezierCurveTo(-20.5*sc,-16*sc,-24*sc,-10*sc,-24*sc,0);

  const bodyMat=mat(bodyColor,.22,.24),neckMat=mat(0xd2ad7c,.42,.05),fretboardMat=mat(0x281c16,.52,.06);
  mesh(new T.ExtrudeGeometry(shape,{depth:3.2,bevelEnabled:true,bevelThickness:.9,bevelSize:.95,bevelSegments:3,steps:1}),bodyMat,0,0,-1.6,g);

  // Contoured Strat/Jazz-Bass pickguard (matches body curves cleanly, no boxy rectangle!)
  const pg=new T.Shape();
  pg.moveTo(-12*sc,-10.5*sc);
  pg.bezierCurveTo(-15*sc,-4*sc,-14*sc,6*sc,-7*sc,9.5*sc);
  pg.bezierCurveTo(-1*sc,11.5*sc,5*sc,8.5*sc,9.5*sc,10.5*sc);
  pg.bezierCurveTo(12.5*sc,11.2*sc,13.5*sc,8.5*sc,10.2*sc,4.5*sc);
  pg.lineTo(10.2*sc,-4.2*sc);
  pg.bezierCurveTo(11.5*sc,-7.5*sc,8.5*sc,-10.8*sc,3*sc,-9.5*sc);
  pg.bezierCurveTo(-2*sc,-8.8*sc,-7*sc,-12.2*sc,-12*sc,-10.5*sc);
  mesh(new T.ExtrudeGeometry(pg,{depth:.45,bevelEnabled:false}),ivory,0,0,2.15,g);

  const scale=isBass?66:58.5;
  const bridgeX=-11.5,nutX=bridgeX+scale;
  const neckStart=10.5,neckLen=nutX-neckStart,nStrings=isBass?4:6,neckW=isBass?3.9:4.5;
  // Tapered slim neck & rosewood fretboard
  box(neckLen,neckW,2.0,neckMat,neckStart+neckLen/2,0,.7,g);
  box(neckLen+6,neckW-.35,.9,fretboardMat,neckStart+neckLen/2-3,0,2.2,g);
  box(.8,neckW,1.3,ivory,nutX,0,2.6,g);

  // Classic curved Fender-style headstock (not a rectangular brick!)
  const hs=new T.Shape();
  hs.moveTo(0,-neckW/2);
  hs.lineTo(11,-neckW/2-.4);
  hs.bezierCurveTo(15,-neckW/2-.2,16.5,1.2,14.5,3.8);
  hs.bezierCurveTo(12.5,6.2,7.5,5.5,3.5,4.2);
  hs.bezierCurveTo(1.2,3.4,.5,neckW/2,0,neckW/2);
  hs.closePath();
  mesh(new T.ExtrudeGeometry(hs,{depth:1.6,bevelEnabled:true,bevelThickness:.25,bevelSize:.25,bevelSegments:2,steps:1}),neckMat,nutX,0,.1,g);
  // Tuning pegs along upper headstock edge
  for(let i=0;i<nStrings;i++){
   const px=nutX+2.4+i*(isBass?2.7:1.95);
   tube(.55,2.2,chrome,px,4.5+i*.15,.9,g,8);
   mesh(new T.CylinderGeometry(.95,.95,.55,10),chrome,px,5.6+i*.15,.9,g);
  }

  // Chrome tremolo bridge + pickups + whammy bar + tone/volume knobs
  box(4.8,9.8,1.5,chrome,bridgeX,0,2.7,g);
  if(!isBass){
   // Bridge humbucker + mid & neck single-coil pickups
   box(3.4,9.2,1.3,black,-5.8,0,2.7,g);
   box(2.2,8.8,1.2,ivory,0.8,0,2.7,g);
   box(2.2,8.8,1.2,ivory,6.2,0,2.7,g);
   bar([bridgeX-1,-4.2,3.5],[bridgeX-7.5,-8.5,5.2],.22,chrome,g);
  }else{
   // Dual Jazz Bass pickups
   box(2.8,8.6,1.3,black,-4.2,0,2.7,g);
   box(2.8,8.6,1.3,black,4.2,0,2.7,g);
  }
  const numFrets=isBass?20:22;
  for(let n=1;n<=numFrets;n++){
   const fx=bridgeX+scale/Math.pow(2,n/12);
   box(.34,neckW-.3,.4,chrome,fx,0,2.8,g);
   if([3,5,7,9,12,15,17].includes(n)){
    const prevFx=bridgeX+scale/Math.pow(2,(n-1)/12),mx=(fx+prevFx)/2;
    if(n===12){box(.75,.75,.2,ivory,mx,.9,2.75,g);box(.75,.75,.2,ivory,mx,-.9,2.75,g);}
    else box(.75,.75,.2,ivory,mx,0,2.75,g);
   }
  }
  const stringMeshes=[];
  for(let i=0;i<nStrings;i++){
   const sy=((nStrings-1)/2-i)*(neckW*.72/(nStrings-1));
   const sm=bar([bridgeX,sy,3.35],[nutX,sy,3.35],isBass?.15:.09,mat(0xd7dae2,.18,.88),g);
   sm.userData.baseY=sy;
   stringMeshes.push(sm);
  }
  for(let i=0;i<3;i++){const knob=mesh(new T.CylinderGeometry(1.0,1.0,1.0,10),ivory,-8.5+i*3.4,-9.2,3.1,g);knob.rotation.x=Math.PI/2;}
  // Clean shoulder strap hugging the torso
  const strap=bar([x-rtX*12+fwdX*6,133,z-rtZ*12+fwdZ*6],[x+rtX*5+fwdX*21.5,97,z+rtZ*5+fwdZ*21.5],1.7,dark);
  g.updateMatrixWorld(true);
  return {g,strap,bodyMat,stringMeshes,scale,bridgeX,nutX,neckW,nStrings};
 }

 function buildKeyboard(id,minKey,maxKey,is88){
  const [kx,ky,kz]=locations[id],yaw=stances[id]?.yaw||-.46;
  const fwdX=Math.sin(yaw),fwdZ=Math.cos(yaw);
  const kg=new T.Group();
  // Rotate piano by (yaw + Math.PI) so the KEYBED faces the pianist (-Z in pianist frame = local +Z of piano),
  // meaning low keys (local -X) are on the pianist's LEFT hand (+X in pianist frame) and high keys (local +X) on her RIGHT hand!
  kg.position.set(kx+fwdX*30.5,91,kz+fwdZ*30.5);
  kg.rotation.y=yaw+Math.PI;
  grp.add(kg);

  const isBlackNote=m=>[1,3,6,8,10].includes(m%12);
  let whiteCount=0;for(let m=minKey;m<=maxKey;m++)if(!isBlackNote(m))whiteCount++;
  const whiteW=is88?2.35:2.25,totalW=whiteCount*whiteW,chassisW=totalW+10;

  // Iconic red Nord-style stage piano body & walnut wooden cheek blocks
  const chassisMat=is88?mat(0xaa1f26,.32,.24):mat(0x16171d,.75,.12);
  box(chassisW,9.5,35,chassisMat,0,-2.5,-4,kg);
  box(4.2,11.5,36,walnut,-chassisW/2-1.8,-1.5,-4,kg);
  box(4.2,11.5,36,walnut,chassisW/2+1.8,-1.5,-4,kg);
  box(chassisW-2,3.5,14,black,0,4.0,-14.5,kg);
  // Glowing OLED screen + Nord-style drawbar/button LEDs + pitch/mod wheels
  box(15,1.2,5.8,mat(0x22a6c9,.2,.1,0x187c99),-4,5.5,-14.5,kg);
  for(let i=0;i<(is88?10:5);i++){
   tube(1.0,1.8,chrome,-totalW*.42+i*4.8,6.2,-14.5,kg,10);
   if(is88&&i%2===0)box(1.1,.8,1.1,mat(0xff4c3b,.3,0,0xff3b2b),-totalW*.42+i*4.8,5.9,-11.0,kg);
  }
  if(is88){
   for(let i=0;i<9;i++){
    const lx=16+i*3.4;
    box(1.4,1.2,4.6,chrome,lx,5.8,-14.5,kg);
    box(.9,.8,.9,mat(0xffb830,.3,0,0xffa61a),lx,5.9,-11.2,kg);
   }
   // Pitch stick & mod wheel
   box(2.0,2.8,6.5,ebony,-totalW*.47,5.2,-10,kg);
   box(2.0,2.8,6.5,ebony,-totalW*.44,5.2,-10,kg);
   // Music rest with white sheet music pages
   const rest=box(48,21,1.2,dark,0,15,-21,kg);rest.rotation.x=-.22;
   const sheetL=box(20,17,.4,white,-10.5,15.5,-20.2,kg);sheetL.rotation.x=-.22;
   const sheetR=box(20,17,.4,white,10.5,15.5,-20.2,kg);sheetR.rotation.x=-.22;
   // 2nd-tier angled upper lead synth (pro K-band 2-tier live keyboard rig!)
   for(const tx of [-38,38])bar([tx,3,-19],[tx,25,-25],1.4,chrome,kg);
   const upper=new T.Group();upper.position.set(0,25,-22);upper.rotation.x=.22;kg.add(upper);
   box(86,5.5,24,mat(0x1b1d25,.4,.35),0,0,0,upper);
   box(2.6,6.5,25,walnut,-43.5,0,0,upper);box(2.6,6.5,25,walnut,43.5,0,0,upper);
   box(12,.8,4,mat(0x7c5cff,.2,0,0x5e3ee8),-14,3.1,-7,upper);
   for(let i=0;i<22;i++)box(3.4,1.4,10.5,ivory,-36+i*3.45,3.2,4.5,upper);
   for(let i=0;i<21;i++)if([0,1,3,4,5].includes(i%7))box(1.9,1.8,6.2,ebony,-34.3+i*3.45,4.1,2.2,upper);
   // 3-pedal sustain/damper unit on floor (rightmost damper pedal animated!)
   box(24,3.5,14,dark,0,-87.2,8,kg);
   let sustainPedal=null;
   for(const px of [-6,0,6]){
    const pm=box(2.6,1.2,8,brass,px,-86.2,14,kg);
    if(px===6)sustainPedal=pm;
   }
   kg.userData.sustainPedal=sustainPedal;
  }
  const standW=totalW*.38;
  for(const sx of [-standW,standW]){
   box(3.5,3.5,30,black,sx,-8.5,-4,kg);
   bar([sx,-8.5,-15],[sx,-88,12],2.2,black,kg);
   box(3.5,3.5,38,black,sx,-87.5,-2,kg);
  }
  bar([-standW,-52,0],[standW,-52,0],1.8,black,kg);

  const keyMap={};let wIdx=0;
  for(let m=minKey;m<=maxKey;m++){
   if(!isBlackNote(m)){
    const x=-totalW/2+(wIdx+.5)*whiteW;
    const pivot=new T.Group();pivot.position.set(x,3.2,-7.5);kg.add(pivot);
    box(whiteW-.18,2.2,14.8,ivory,0,0,7.4,pivot);
    keyMap[m]={pivot,x,z:5.0,isBlack:false,press:0};
    wIdx++;
   }else{
    const x=-totalW/2+wIdx*whiteW;
    const pivot=new T.Group();pivot.position.set(x,4.4,-7.5);kg.add(pivot);
    box(1.37,2.4,9.2,ebony,0,0,4.6,pivot);
    keyMap[m]={pivot,x,z:1.2,isBlack:true,press:0};
   }
  }
  kg.updateMatrixWorld(true);
  return {g:kg,chassisMat,keyMap,minKey,maxKey};
 }

 // 1. Vocal boom mic stand (base planted on floor; telescoping upper boom adjusts smoothly for male/female height!)
 {
  const [vx,vy,vz]=locations.vocal;
  const mg=new T.Group();mg.position.set(vx-3,0,vz+33);grp.add(mg);
  tube(14,2.6,black,0,1.3,0,mg,24);
  tube(1.25,112,dark,0,56,0,mg,12);
  const boom=new T.Group();mg.add(boom);
  tube(.95,30,chrome,0,120,0,boom,12);
  tube(1.9,5,chrome,0,132,0,boom,12);
  bar([0,132,4],[0,145,-14],.85,chrome,boom);
  bar([0,144,-11],[0,146.5,-16],1.45,dark,boom);
  mesh(new T.SphereGeometry(2.35,16,12),chrome,0,147,-17,boom);
  instrument.vocal={g:mg,boom};
 }

 // 2. Lead Guitar & Bass
 instrument.guitar=buildGuitar('guitar',0xb8293d,false);
 instrument.bass=buildGuitar('bass',0x234c82,true);

 // 3. 88-Key Stage Piano (real orientation: low keys on pianist's LEFT, high keys on pianist's RIGHT!)
 instrument.keys=buildKeyboard('keys',21,108,true);

 // 4. Real Right-Handed 5-Piece Acoustic Drum Kit
 // Remember: drummer faces +Z -> drummer's LEFT is +X (Hi-Hat, Snare, High Tom, Left Crash),
 // drummer's RIGHT is -X (Mid Tom, Floor Tom, Ride, Right Crash)!
 {
  const [dx,dy,dz]=locations.drums;
  const dg=new T.Group();dg.position.set(dx,0,dz+24);dg.rotation.y=stances.drums.yaw;grp.add(dg);

  // Drum throne directly under drummer
  tube(17,7,black,0,52,-25,dg,24);
  tube(1.8,42,chrome,0,28,-25,dg,12);
  for(let k=0;k<3;k++)bar([0,13,-25],[Math.cos(k*2.094)*22,1,-25+Math.sin(k*2.094)*22],1.2,chrome,dg);

  const shellMaple=mat(0x7e252e,.26,.18),shellSnare=mat(0xd2d5dc,.2,.85),headMat=mat(0xf2efe6,.42,.04),resoBlack=mat(0x14151a,.38,.12);
  function makeDrum(r,h,x,y,z,shellMat,sideways=false,tiltX=0){
   const sub=new T.Group();sub.position.set(x,y,z);sub.rotation.x=tiltX;dg.add(sub);
   const sh=tube(r,h,shellMat,0,0,0,sub,28);
   if(sideways)sh.rotation.x=Math.PI/2;
   for(const k of [-1,1]){
    const rim=tube(r+.9,1.8,chrome,0,sideways?0:k*h/2,sideways?k*h/2:0,sub,28);
    if(sideways)rim.rotation.x=Math.PI/2;
    const hd=tube(r-.4,.9,sideways&&k===1?resoBlack:headMat,0,sideways?0:k*(h/2+.7),sideways?k*(h/2+.7):0,sub,28);
    if(sideways)hd.rotation.x=Math.PI/2;
   }
   const lugs=r>22?10:8;
   for(let i=0;i<lugs;i++){
    const a=i/lugs*Math.PI*2,lx=Math.cos(a)*(r+.6),lz=Math.sin(a)*(r+.6);
    if(sideways)bar([lx,lz,-h/2],[lx,lz,h/2],.35,chrome,sub);
    else bar([lx,-h/2,lz],[lx,h/2,lz],.35,chrome,sub);
   }
   return sub;
  }

  // 22" Bass Drum + spurs + animated beater
  makeDrum(28,40,0,29,34,shellMaple,true);
  for(const s of [-1,1])bar([s*26,20,42],[s*36,1,52],1.0,chrome,dg);
  box(10,2,24,metal,0,1,4,dg);
  const beaterPivot=new T.Group();beaterPivot.position.set(0,12,11);dg.add(beaterPivot);
  bar([0,0,0],[0,17,0],.55,chrome,beaterPivot);
  mesh(new T.CylinderGeometry(2.2,2.2,3.4,12),white,0,18,0,beaterPivot);

  // 14" Snare on drummer's LEFT (+X)
  makeDrum(17.5,14,18,74,14,shellSnare,false,.10);
  tube(1.3,60,chrome,18,37,14,dg,10);
  for(let k=0;k<3;k++)bar([18,12,14],[18+Math.cos(k*2.094)*18,1,14+Math.sin(k*2.094)*18],.9,chrome,dg);

  // 10" High Tom (+X left) & 12" Mid Tom (-X right)
  makeDrum(13,19,13,96,31,shellMaple,false,-.36);
  makeDrum(15,21,-15,95,31,shellMaple,false,-.34);
  bar([0,57,34],[0,90,34],1.4,chrome,dg);
  bar([0,88,34],[13,90,31],1.0,chrome,dg);
  bar([0,88,34],[-15,90,31],1.0,chrome,dg);

  // 16" Floor Tom on drummer's RIGHT (-X)
  makeDrum(20,38,-36,56,10,shellMaple,false,.05);
  for(let k=0;k<3;k++){
   const a=k*2.094+.5;
   bar([-36+Math.cos(a)*20.5,52,10+Math.sin(a)*20.5],[-36+Math.cos(a)*23,1,10+Math.sin(a)*23],.9,chrome,dg);
  }

  // 14" Hi-Hat on drummer's FAR LEFT (+X)
  const hhX=36,hhY=95,hhZ=17;
  tube(1.1,hhY+12,chrome,hhX,(hhY+12)/2,hhZ,dg,10);
  for(let k=0;k<3;k++)bar([hhX,12,hhZ],[hhX+Math.cos(k*2.094)*18,1,hhZ+Math.sin(k*2.094)*18],.9,chrome,dg);
  mesh(new T.CylinderGeometry(16.5,17,.8,32),brass,hhX,hhY,hhZ,dg);
  const hhTop=new T.Group();hhTop.position.set(hhX,hhY+1.4,hhZ);dg.add(hhTop);
  mesh(new T.CylinderGeometry(16,16.5,.8,32),brass,0,0,0,hhTop);
  mesh(new T.CylinderGeometry(3.6,4.5,1.4,18),brass,0,.7,0,hhTop);

  // Cymbals: Left Crash (+X), Right Crash (-X), Ride (-X)
  function makeCymbal(x,y,z,r,tiltZ,tiltX){
   tube(1.1,y-10,chrome,x-Math.sign(x)*8,(y-10)/2,z+6,dg,10);
   bar([x-Math.sign(x)*8,y-12,z+6],[x,y,z],.85,chrome,dg);
   for(let k=0;k<3;k++)bar([x-Math.sign(x)*8,12,z+6],[x-Math.sign(x)*8+Math.cos(k*2.094)*20,1,z+6+Math.sin(k*2.094)*20],.9,chrome,dg);
   const piv=new T.Group();piv.position.set(x,y,z);piv.rotation.set(tiltX,0,tiltZ);dg.add(piv);
   mesh(new T.CylinderGeometry(r*.96,r,.9,36),brass,0,0,0,piv);
   mesh(new T.CylinderGeometry(r*.18,r*.24,2.0,18),brass,0,.9,0,piv);
   mesh(new T.CylinderGeometry(1.1,1.1,2.2,10),dark,0,1.6,0,piv);
   return piv;
  }
  const crashL=makeCymbal(45,121,34,20,-.14,-.18);
  const crashR=makeCymbal(-45,124,33,22,.14,-.18);
  const ride=makeCymbal(-42,106,22,24,.16,-.14);

  const stickMat=mat(0xe6c38d,.58,.04);
  const sticks=[0,1].map(()=>mesh(new T.CylinderGeometry(.38,.66,34,10),stickMat,0,0,0,grp));

  dg.updateMatrixWorld(true);
  instrument.drums={g:dg,sticks,beaterPivot,hhTop,hhBaseY:hhY+1.4,cymbals:{crashL,crashR,ride},baseRot:{crashL:[-.18,-.14],crashR:[-.18,.14],ride:[-.14,.16]}};
 }

 // Dynamic instrument factory for MIDI-expanded roles
 const EXTRA_GUITAR_COLORS=[0xc97b36,0x2a6f8e,0x6e3580,0x2f7a4d,0xb84a29];
 const EXTRA_BASS_COLORS=[0x2e6478,0x4c2d5e,0x285943];
 function ensureInstrument(id){
  ensureRoleMeta(id);
  if(instrument[id])return instrument[id];
  const [x,y,z]=locations[id];
  const base=roleBaseType(id);
  const num=Math.max(2,parseInt(id.replace(/^\D+/,''),10)||2);
  if(base==='guitar'){
   instrument[id]=buildGuitar(id,EXTRA_GUITAR_COLORS[(num-2)%EXTRA_GUITAR_COLORS.length],false);
  }else if(base==='bass'){
   instrument[id]=buildGuitar(id,EXTRA_BASS_COLORS[(num-2)%EXTRA_BASS_COLORS.length],true);
  }else if(base==='keys'){
   instrument[id]=buildKeyboard(id,36,84,false);
  }else if(id==='brass'){
   const bg=new T.Group();bg.position.set(x+4,124,z+22);grp.add(bg);
   bar([0,24,-10],[0,18,0],1.2,brass,bg);
   bar([0,18,0],[0,-16,6],2.6,brass,bg);
   bar([0,-16,6],[0,-14,17],3.4,brass,bg);
   const bell=mesh(new T.CylinderGeometry(8.5,3.2,24,20,1,true),brass,0,-2,19,bg);bell.rotation.x=-.12;
   for(let i=0;i<6;i++)mesh(new T.CylinderGeometry(1.1,1.1,.8,10),ivory,2.4,10-i*4.2,2+i*.5,bg);
   instrument.brass={g:bg};
  }else if(id==='strings'){
   const vg=new T.Group();vg.position.set(x+8,132,z+14);vg.rotation.set(.18,.42,-.28);grp.add(vg);
   const vWood=mat(0x8e3b1b,.28,.12);
   mesh(new T.CylinderGeometry(7.2,8.4,3.4,18),vWood,-6,0,0,vg);
   mesh(new T.CylinderGeometry(6.0,6.5,3.4,18),vWood,4,0,0,vg);
   box(28,2.6,1.6,ebony,18,0,1.2,vg);
   box(4,1.2,2.2,ivory,-2,0,2.2,vg);
   for(let i=0;i<4;i++)bar([-10,(i-1.5)*.45,2.6],[32,(i-1.5)*.45,2.6],.08,chrome,vg);
   const bow=mesh(new T.CylinderGeometry(.28,.34,62,8),mat(0x6b3a1d,.45,.05),0,0,0,grp);
   vg.updateMatrixWorld(true);
   instrument.strings={g:vg,bow};
  }
  return instrument[id];
 }

 function setInstrumentVisible(id,vis){
  const inst=instrument[id];if(!inst)return;
  if(inst.g)inst.g.visible=vis;
  if(inst.strap)inst.strap.visible=vis;
  if(inst.bow)inst.bow.visible=vis;
 }

 function applyTheme(themeKey){
  const th=BG_THEMES[themeKey]||BG_THEMES.rehearsal;
  floorMat.color.setHex(th.floor);
  apronMat.color.setHex(th.apron);
  wallMat.color.setHex(th.wall);
  slatMatA.color.setHex(th.slatA);
  slatMatB.color.setHex(th.slatB);
  wallGroup.visible=th.showWall;
  rooftopGroup.visible=(themeKey==='sunset');
  festivalGroup.visible=(themeKey==='festival');
  return th;
 }

 function applyBandStyle(styleKey){
  const bs=BAND_STYLES[styleKey]||BAND_STYLES.kband;
  for(const [id,inst] of Object.entries(instrument)){
   const base=roleBaseType(id);
   if(base==='guitar'&&inst.bodyMat){
    const num=Math.max(1,parseInt(id.replace(/^\D+/,''),10)||1);
    const col=num===1?bs.guitar:bs.extraGtr[(num-2)%bs.extraGtr.length];
    inst.bodyMat.color.setHex(col);
    inst.bodyMat.metalness=bs.metalness;
    inst.bodyMat.roughness=bs.roughness;
   }else if(base==='bass'&&inst.bodyMat){
    inst.bodyMat.color.setHex(bs.bass);
    inst.bodyMat.metalness=bs.metalness;
    inst.bodyMat.roughness=bs.roughness;
   }else if(base==='keys'&&inst.chassisMat&&id==='keys'){
    inst.chassisMat.color.setHex(bs.keys);
   }
  }
  return bs;
 }

 // Guitar Solo Hero Spotlight Rig (volumetric overhead beam + warm stage floor pool)
 const soloSpotGroup=new T.Group();soloSpotGroup.visible=false;grp.add(soloSpotGroup);
 const soloConeMat=new T.MeshBasicMaterial({color:0xffd89c,transparent:true,opacity:0,side:T.DoubleSide,depthWrite:false});
 const soloCone=new T.Mesh(new T.ConeGeometry(88,340,24,1,true),soloConeMat);
 soloCone.position.set(0,170,0);
 soloSpotGroup.add(soloCone);
 const soloPoolMat=new T.MeshBasicMaterial({color:0xffc978,transparent:true,opacity:0,depthWrite:false});
 const soloPool=new T.Mesh(new T.CircleGeometry(78,28),soloPoolMat);
 soloPool.rotation.x=-Math.PI/2;soloPool.position.set(0,1.2,0);
 soloSpotGroup.add(soloPool);
 let soloSpotAlpha=0;

 function updateSoloSpotlight(soloRoleId,dt){
  const target=soloRoleId&&HW_ACCEL?1:0;
  soloSpotAlpha=lerp(soloSpotAlpha,target,1-Math.exp(-dt*4.5));
  if(soloSpotAlpha<.01){soloSpotGroup.visible=false;return 0;}
  soloSpotGroup.visible=true;
  if(soloRoleId&&locations[soloRoleId]){
   const [sx,,sz]=locations[soloRoleId];
   soloSpotGroup.position.x=lerp(soloSpotGroup.position.x,sx,1-Math.exp(-dt*6));
   soloSpotGroup.position.z=lerp(soloSpotGroup.position.z,sz+10,1-Math.exp(-dt*6));
  }
  soloConeMat.opacity=soloSpotAlpha*.14;
  soloPoolMat.opacity=soloSpotAlpha*.22;
  return soloSpotAlpha;
 }

 return {grp,mesh,box,bar,mat,instrument,ensureInstrument,setInstrumentVisible,applyTheme,applyBandStyle,updateSoloSpotlight};
}

// -------------------- Real Instrument World-Space Target Calculation --------------------
function localToWorld(T,obj,lx,ly,lz){
 const v=new T.Vector3(lx,ly,lz);
 obj.localToWorld(v);
 return [v.x,v.y,v.z];
}

function updateAndGetTargets(T,set,id,data,t,beat,dt,playing){
 ensureRoleMeta(id);
 const base=roleBaseType(id);
 const [x,y,z]=locations[id],hit=data?.hit||0,energy=data?.energy||0;
 const notes=data?.notes||[],recent=data?.recent||[];

 if(base==='vocal'){
  // Telescope upper mic boom for male (178cm) vs female (167cm) vocalist while keeping stand base planted on floor!
  const micYOff=vocalSex==='m'?8:0;
  if(set.instrument.vocal?.boom)set.instrument.vocal.boom.position.y=micYOff;
  return {
   l:null,
   r:[x-3.5,142.5+micYOff+energy*.6,z+20],
   lh:playing&&energy>.14?'vocal_express':'relaxed',rh:'grip'
  };
 }

 if(base==='guitar'||base==='bass'){
  const inst=set.ensureInstrument(id),st=perf[id];
  const isBass=base==='bass';
  const tuning=isBass?BASS_TUNING:GUITAR_TUNING;
  const v=solveFretboardVoicing(notes,tuning,st.fret);
  const targetFret=(!isBass&&v.isChord&&data?.chord)?data.chord.fret:v.fret;
  const k=1-Math.exp(-dt*(HW_ACCEL?22:18));
  st.fret=lerp(st.fret,targetFret,k);
  st.str=lerp(st.str,v.str,k);

  // Detect lead solo / high-register expressive playing
  const newest=notes[0]||null;
  const isHighLead=!isBass&&playing&&energy>.28&&((newest&&newest.n>=66)||camDir.soloActive===id);
  const isSustainedLead=isHighLead&&!v.isChord&&newest&&newest.age>.22;
  const vibAmt=isSustainedLead?Math.sin(t*34)*.85*Math.min(1,energy):0;

  // Dramatic Neck-Up Solo Tilt during guitar solos + subtle rock bounce otherwise
  const baseZ=isBass?.36:.32;
  const soloLift=isHighLead?(.12+Math.sin(t*2.1)*.03)*Math.min(1,energy):0;
  const rockTilt=playing&&energy>.10?Math.sin(beat*Math.PI*2)*.035*energy:0;
  inst.g.rotation.z=lerp(inst.g.rotation.z,baseZ+soloLift+rockTilt,1-Math.exp(-dt*9));
  inst.g.updateMatrixWorld(true);

  const fretX=inst.bridgeX+inst.scale/Math.pow(2,st.fret/12);
  const strY=((inst.nStrings-1)/2-st.str)*(inst.neckW*.72/(inst.nStrings-1));
  // Place left wrist slightly behind/up on the neck so fingertips wrap cleanly OVER the fretboard (never hanging below!)
  const lWorld=localToWorld(T,inst.g,fretX,strY+1.8+vibAmt,2.4);

  let targetPickY=strY,pickX=isBass?0:-4.5,pickingFast=false;
  if(playing&&energy>.10&&notes.length){
   const minInterval=v.isChord?.20:.09;
   if(newest.time!==st.lastTime&&(t-st.lastStrumAt)>=minInterval){
    st.lastTime=newest.time;st.lastStrumAt=t;st.strumDir*=-1;
   }
   if(v.isChord){
    // Wide arm/wrist down-up chord strum synced to beat
    const strumAge=Math.max(0,t-st.lastStrumAt);
    const sweep=Math.sin(Math.min(1,strumAge/.16)*Math.PI)*st.strumDir*5.6;
    targetPickY=sweep;
   }else{
    // Tight fast alternate wrist picking on single-note solos/riffs!
    pickingFast=!isBass&&energy>.25;
    const altSpeed=isHighLead?26:16;
    targetPickY=strY+Math.sin(t*altSpeed)*(isHighLead?1.65:1.25)*Math.max(.3,hit);
   }
  }else{
   targetPickY=0;
  }
  st.pickY=lerp(st.pickY??0,targetPickY,1-Math.exp(-dt*(pickingFast?24:14)));
  const rWorld=localToWorld(T,inst.g,pickX,st.pickY+1.5,5.2);

  // Hardware-accelerated live string vibration & subtle highlight on struck strings!
  if(HW_ACCEL&&inst.stringMeshes){
   const activeStrIdx=Math.round(clamp(st.str,0,inst.nStrings-1));
   for(let si=0;si<inst.stringMeshes.length;si++){
    const sm=inst.stringMeshes[si];
    const isHit=playing&&energy>.12&&(v.isChord||Math.abs(si-activeStrIdx)<=0);
    const vib=isHit?Math.sin(t*95+si*1.7)*.28*Math.max(.25,hit):0;
    sm.position.y=sm.userData.baseY+vib;
    if(sm.material?.emissive){
     sm.material.emissive.setHex(isHit&&isHighLead?0xffb86c:isHit?0x88b4ff:0x000000);
     sm.material.emissiveIntensity=isHit?Math.min(.9,hit*.85):0;
    }
   }
  }

  // Exact per-fret finger index (0=index, 1=middle, 2=ring, 3=pinky) for single-note solos
  const soloFinger=newest?clamp(Math.round(st.fret)%4,0,3):0;
  const lhPose=isBass?'grip':(v.isChord&&data?.chord?.form)?data.chord.form:(v.isChord?'chord_power':'pinch');
  return {
   l:lWorld,r:rWorld,
   lh:lhPose,rh:isBass?'relaxed':'pinch',
   lPalm:[0,1,.2],rPalm:[0,0,-1],
   isSolo:isHighLead,vibrato:isSustainedLead?1:0,soloFinger,pickingFast
  };
 }

 if(id==='brass'){
  const inst=set.ensureInstrument('brass'),st=perf.brass;
  const pitch=notes.length?notes[0].n:64;
  st.pitch=lerp(st.pitch,pitch,1-Math.exp(-dt*12));
  const lift=clamp((st.pitch-58)/18,0,1)*6*energy;
  inst.g.position.set(x+4,124+lift*.4,z+22);
  inst.g.rotation.x=-.08-lift*.035;
  return {
   l:[x+10,134+lift*.5,z+23],
   r:[x-2,118+lift*.4,z+25],
   lh:'pinch',rh:'pinch',lPalm:[-1,0,0],rPalm:[1,0,0]
  };
 }

 if(id==='strings'){
  const inst=set.ensureInstrument('strings'),st=perf.strings;
  const pitch=notes.length?notes[0].n:67;
  st.pitch=lerp(st.pitch,pitch,1-Math.exp(-dt*14));
  const fingerPos=clamp((st.pitch-55)/24,0,1)*18;
  const lWorld=localToWorld(T,inst.g,8+fingerPos,0,3.2);
  if(playing&&energy>.05)st.bowPhase+=dt*(3.4+energy*3.2);
  const bowStroke=Math.sin(st.bowPhase)*18*Math.max(.2,energy);
  const bowPt=localToWorld(T,inst.g,-2,bowStroke,4.5);
  const rWorld=[bowPt[0]-14,bowPt[1]-4,bowPt[2]+10];
  const A=new T.Vector3(...rWorld),B=new T.Vector3(...bowPt);
  const dir=B.clone().sub(A).normalize();
  inst.bow.position.copy(A.clone().addScaledVector(dir,26));
  inst.bow.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
  return {l:lWorld,r:rWorld,lh:'grip',rh:'pinch',lPalm:[0,1,0],rPalm:[0,-1,0]};
 }

 if(base==='keys'){
  const inst=set.ensureInstrument(id),st=perf[id];
  const minKey=inst.minKey,maxKey=inst.maxKey;
  const activeSet=new Set(notes.map(n=>clamp(n.n,minKey,maxKey)));

  const pk=1-Math.exp(-dt*30);
  for(let m=minKey;m<=maxKey;m++){
   const km=inst.keyMap[m];if(!km)continue;
   km.press=lerp(km.press,activeSet.has(m)?1:0,pk);
   km.pivot.rotation.x=km.press*.098;
  }

  // Because piano is rotated (yaw + Math.PI), local -X (low notes) is on the pianist's LEFT hand,
  // and local +X (high notes) is on her RIGHT hand -> ZERO ARM CROSSING!
  const valid=notes.map(n=>({...n,n:clamp(n.n,minKey,maxKey)})).filter(n=>inst.keyMap[n.n]).sort((a,b)=>a.n-b.n);
  let leftNotes=valid.filter(n=>n.n<60),rightNotes=valid.filter(n=>n.n>=60);
  if(!leftNotes.length&&rightNotes.length>=2){leftNotes=[rightNotes[0]];rightNotes=rightNotes.slice(1);}
  if(!rightNotes.length&&leftNotes.length>=2){rightNotes=[leftNotes.at(-1)];leftNotes=leftNotes.slice(0,-1);}

  if(!st.init){
   st.lx=inst.keyMap[48].x;st.lz=4.8;
   st.rx=inst.keyMap[67].x;st.rz=4.8;
   st.init=true;
  }
  const hk=1-Math.exp(-dt*18);
  let lSpan=0,rSpan=0,lHit=0,rHit=0;
  // Expressive arpeggio/octave sweep ONLY when keys are actually playing!
  const keysActive=playing&&energy>.10&&valid.length>0;
  const arpSweep=keysActive?Math.sin(t*7.5)*5.5*energy:0;
  const beatLift=keysActive?Math.max(0,Math.sin(beat*Math.PI*2))*3.8*energy:0;

  if(leftNotes.length){
   const lx=leftNotes.reduce((s,n)=>s+inst.keyMap[n.n].x,0)/leftNotes.length;
   const lz=leftNotes.reduce((s,n)=>s+inst.keyMap[n.n].z,0)/leftNotes.length;
   st.lx=lerp(st.lx,clamp(lx,-38,2),hk);st.lz=lerp(st.lz,lzClamp(lz),hk);
   lSpan=leftNotes.at(-1).n-leftNotes[0].n;
   lHit=Math.max(...leftNotes.map(n=>n.hit));
  }
  if(rightNotes.length){
   const rx=rightNotes.reduce((s,n)=>s+inst.keyMap[n.n].x,0)/rightNotes.length+arpSweep;
   const rz=rightNotes.reduce((s,n)=>s+inst.keyMap[n.n].z,0)/rightNotes.length;
   st.rx=lerp(st.rx,clamp(rx,-2,38),hk);st.rz=lerp(st.rz,lzClamp(rz),hk);
   rSpan=rightNotes.at(-1).n-rightNotes[0].n;
   rHit=Math.max(...rightNotes.map(n=>n.hit));
  }
  function lzClamp(v){return clamp(v,0,6);}
  if(st.lx>st.rx-14){const mid=(st.lx+st.rx)/2;st.lx=mid-7;st.rx=mid+7;}

  // Animate sustain damper pedal on floor when holding chords / playing actively
  if(inst.g.userData.sustainPedal){
   const pedalDown=playing&&(valid.length>=2||energy>.25)?1:0;
   inst.g.userData.sustainPedal.rotation.x=lerp(inst.g.userData.sustainPedal.rotation.x,pedalDown*.22,1-Math.exp(-dt*14));
  }

  // Exact 5-finger active press masks [thumb, index, middle, ring, pinky] mapped from active MIDI notes
  const mapHandFingers=(arr,isL)=>{
   const mask=[false,false,false,false,false];
   if(!arr.length)return mask;
   const center=arr.reduce((s,n)=>s+n.n,0)/arr.length;
   for(const n of arr){
    const dSemi=n.n-center;
    const slot=isL
     ?(dSemi>=3?0:dSemi>=1?1:dSemi>=-1.5?2:dSemi>=-4?3:4)
     :(dSemi<=-3?0:dSemi<=-1?1:dSemi<=1.5?2:dSemi<=4?3:4);
    mask[slot]=true;
   }
   return mask;
  };
  const lFingers=mapHandFingers(leftNotes,true);
  const rFingers=mapHandFingers(rightNotes,false);

  // Natural piano wrist height so fingertips land directly ON the white & black keys (no high floating wrists!)
  const lY=4.8+beatLift*.7*(1-lHit)-lHit*1.8;
  // On high-register melodies (>= D5) or high-energy peaks, right hand glides up to the 2nd-tier lead synth!
  const highLeadKeys=rightNotes.some(n=>n.n>=74);
  const playUpper=id==='keys'&&playing&&((highLeadKeys&&energy>.35)||(energy>.62&&Math.sin(t*.7)>.35));
  const rY=playUpper?27.8-rHit*1.6:4.8+beatLift*.8*(1-rHit)-rHit*1.9;
  const rZ=playUpper?-14:st.rz+5.2;

  const lWorld=localToWorld(T,inst.g,st.lx,lY,st.lz+5.2);
  const rWorld=localToWorld(T,inst.g,playUpper?clamp(st.rx*.7,-28,28):st.rx,rY,rZ);
  return {
   l:lWorld,r:rWorld,
   lh:lSpan>=5?'piano_wide':'piano_play',rh:rSpan>=5?'piano_wide':'piano_play',
   lPalm:[0,-1,0],rPalm:[0,-1,0],
   lFingers,rFingers,playUpper
  };
 }

 // Drums (Dynamic Rock Drumming: big stick wind-ups, backbeat snare whips, continuous 8th-note hi-hat/ride drive, tom fills & crash slashes!)
 const inst=set.instrument.drums,st=perf.drums,dg=inst.g;
 const kitPt=(lx,ly,lz)=>localToWorld(T,dg,lx,ly,lz);

 let lHit=0,rHit=0,kickHit=0,openHH=false,crashHit=0;
 // Only play dynamic drumming when drums are ACTUALLY active (stay poised & calm during synth/guitar/vocal intros!)
 const drumsActive=playing&&(recent.length>0||energy>.28);
 const beat8=(beat*2)%1;
 const grooveDrive=drumsActive?Math.max(energy,.38):0;
 // Default rock stance: Left hand poised for Snare (+18), Right hand over Hi-Hat (+30)
 let lDest=[18,82,14],rDest=[30,98,17];

 for(const ev of recent){
  const n=ev.n,h=ev.hit;
  if(n===35||n===36){kickHit=Math.max(kickHit,h);}
  else if(n===37||n===38||n===40){
   if(h>=lHit){lHit=h;lDest=[18,80,14];}
  }else if(n===42||n===44||n===46){
   if(n===46)openHH=true;
   if(h>=rHit){rHit=h;rDest=[34,98,17];}
  }else if(n===51||n===53||n===59){
   if(h>=rHit){rHit=h;rDest=[-40,109,22];}
   st.cymVel.ride=Math.max(st.cymVel.ride,h*.36);
  }else if(n===49){
   if(h>=lHit){lHit=h;lDest=[44,124,33];}
   crashHit=Math.max(crashHit,h);
   st.cymVel.crashL=Math.max(st.cymVel.crashL,h*.72);
  }else if(n===57){
   if(h>=rHit){rHit=h;rDest=[-44,127,32];}
   crashHit=Math.max(crashHit,h);
   st.cymVel.crashR=Math.max(st.cymVel.crashR,h*.72);
  }else if(n===48||n===50){
   if(h>=lHit){lHit=h;lDest=[13,103,30];}
  }else if(n===45||n===47){
   if(h>=rHit){rHit=h;rDest=[-15,102,30];}
  }else if(n===41||n===43){
   if(h>=rHit){rHit=h;rDest=[-34,78,10];}
  }
 }

 // Add natural continuous rock drumming motion ONLY while drums are actually active in the song
 if(drumsActive&&rHit<.15){
  rHit=Math.max(rHit,Math.pow(1-beat8,3)*grooveDrive*.75);
  if(Math.floor(t/8)%2===1)rDest=[-38,109,22];
 }
 if(drumsActive&&lHit<.15){
  const backbeat=(beat+.5)%1;
  lHit=Math.max(lHit,Math.pow(1-backbeat,4)*grooveDrive*.65);
 }

 const dk=1-Math.exp(-dt*24);
 for(let i=0;i<3;i++){
  st.lTarget[i]=lerp(st.lTarget[i],lDest[i],dk);
  st.rTarget[i]=lerp(st.rTarget[i],rDest[i],dk);
 }
 st.lHit=lHit;st.rHit=rHit;st.kickHit=lerp(st.kickHit,kickHit,1-Math.exp(-dt*30));
 st.hhOpen=lerp(st.hhOpen,openHH?1:0,1-Math.exp(-dt*20));

 inst.beaterPivot.rotation.x=st.kickHit*.52;
 inst.hhTop.position.y=inst.hhBaseY+st.hhOpen*2.2;
 for(const k of ['crashL','crashR','ride']){
  st.cymTilt[k]=lerp(st.cymTilt[k],Math.sin(t*24)*st.cymVel[k],1-Math.exp(-dt*22));
  st.cymVel[k]*=Math.exp(-dt*2.8);
  const [bx,bz]=inst.baseRot[k];
  inst.cymbals[k].rotation.x=bx+st.cymTilt[k];
  inst.cymbals[k].rotation.z=bz+st.cymTilt[k]*.55;
 }

 // Crisp seated rock drummer wrist-snap & controlled rebound (hands stay naturally at waist/chest level, never flailing above head!)
 const lStroke=Math.pow(clamp(lHit,0,1),.65);
 const rStroke=Math.pow(clamp(rHit,0,1),.65);
 const lWindUp=drumsActive?(1-lStroke)*(7+7*grooveDrive)+crashHit*6:1.5;
 const rWindUp=drumsActive?(1-rStroke)*(6+6*grooveDrive)+crashHit*6:1.5;

 // Natural seated hand positions forward of torso (+Z = 10..24) at comfortable snare/hi-hat height (80..108)
 const lHand=kitPt(clamp(st.lTarget[0]*.72+8,10,34),clamp(82+lWindUp+(st.lTarget[1]-82)*.35,80,108),clamp(st.lTarget[2]-6,10,24));
 const rHand=kitPt(clamp(st.rTarget[0]*.68-8,-32,8),clamp(84+rWindUp+(st.rTarget[1]-84)*.35,82,110),clamp(st.rTarget[2]-6,10,24));

 // Stick tips cock up cleanly on rebound and strike right onto the drumhead/cymbal surface on impact!
 const lTipY=st.lTarget[1]+(drumsActive?(1-lStroke)*(14+8*grooveDrive):3);
 const rTipY=st.rTarget[1]+(drumsActive?(1-rStroke)*(13+8*grooveDrive):3);
 const lTip=kitPt(st.lTarget[0],lTipY,st.lTarget[2]);
 const rTip=kitPt(st.rTarget[0],rTipY,st.rTarget[2]);

 for(const [i,hand,tip] of [[0,lHand,lTip],[1,rHand,rTip]]){
  const s=inst.sticks[i],A=new T.Vector3(...hand),B=new T.Vector3(...tip);
  const dir=B.clone().sub(A).normalize();
  s.position.copy(A.clone().addScaledVector(dir,13));
  s.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir);
 }

 return {l:lHand,r:rHand,lh:'grip',rh:'grip'};
}

// -------------------- Lite Mode Human Fallback --------------------
function lowHuman(T,set,id){
 const [x,y,z]=locations[id],c=configs[id],g=new T.Group();
 g.position.set(x,0,z);g.rotation.y=stances[id]?.yaw||0;set.grp.add(g);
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
  const hip=[s*9.5,92,0],knee=[s*13,49,4],foot=[s*15,7,s>0?-3:5];
  aim(limb(7.8,9.8,pants),hip,knee);aim(limb(5.8,7.8,pants),knee,foot);ell(6.8,5,13,shoe,s*15,5,s>0?1:9);
 }
 function pose(tar,data,t){
  const bump=(data?.energy||0)*.7*Math.sin(t*11+z);
  const yaw=stances[id]?.yaw||0,cy=Math.cos(-yaw),sy=Math.sin(-yaw);
  for(const [side,point] of [[-1,tar.r],[1,tar.l]]){
   const a=arms[side];
   const pt=point||[x+side*20*sc,y+86*sc,z+4*sc];
   const dx=(pt[0]-x)/sc,dy=(pt[1]-y)/sc,dz=(pt[2]-z)/sc;
   const q=[dx*cy+dz*sy,dy,-dx*sy+dz*cy];
   const shoulder=[side*19,137,0],elbow=[side*(28+Math.abs(q[0])*.05),112+q[1]*.035,14];
   aim(a.u,shoulder,elbow);aim(a.f,elbow,q);a.hand.position.set(...q);a.hand.quaternion.copy(a.f.quaternion);
  }
  head.rotation.z=.12*bump;hairMesh.rotation.z=head.rotation.z;head.rotation.x=.05*Math.sin(t*12)*(data?.energy||0);g.rotation.z=.01*bump;
 }
 return {pose,g};
}

// -------------------- Camera Presets & Stepping --------------------
// -------------------- Smart Concert-Director Auto Camera (Guitar/Drum/Keys Solo Detection) --------------------
const camDir={
 current:'wide',
 label:L('WIDE SHOT · 마우스로 회전·확대 가능','WIDE SHOT · Drag to Orbit · Scroll to Zoom'),
 hold:0,
 rotIdx:0,
 smooth:{}
};

function updateAutoCamera(s,dt){
 if(!s.playing){
  camDir.current='wide';camDir.hold=0;
  return {role:'wide',tag:null};
 }
 // Smooth per-role energies over ~0.55s to detect real solos without jittery cuts
 const k=1-Math.exp(-dt*2.4);
 for(const id of roleIds){
  const e=s.roles[id]?.energy||0;
  camDir.smooth[id]=(camDir.smooth[id]??0)+(e-(camDir.smooth[id]??0))*k;
 }
 const vE=camDir.smooth.vocal||0;
 const gE=camDir.smooth.guitar||0;
 const g2E=camDir.smooth.guitar2||0;
 const dE=camDir.smooth.drums||0;
 const kE=camDir.smooth.keys||0;
 const gNotes=s.roles.guitar?.notes||[];
 const gHighSolo=gNotes.some(n=>n.n>=67)&&gE>.38;

 // Detect instrument solos / featured moments
 let soloRole=null,soloTag=null;
 // 1. Electric Guitar Solo (high lead notes OR guitar dominating while vocal rests)
 if((gHighSolo&&vE<.22)||(gE>.34&&vE<.14&&gE>=dE*.95&&gE>=kE*.95)){
  soloRole='guitar';soloTag='GUITAR SOLO';
 }else if(g2E>.38&&vE<.14&&g2E>gE){
  soloRole='guitar2';soloTag='GUITAR SOLO';
 }
 // 2. Drum Solo / Drum Break (drums dominating while vocal & guitar rest)
 else if(dE>.38&&vE<.14&&dE>gE+.10&&dE>kE+.10){
  soloRole='drums';soloTag='DRUM SOLO';
 }
 // 3. Keyboard / Synth Solo or Intro (keys active while vocal, guitar & drums rest)
 else if(kE>.22&&vE<.12&&gE<.16&&dE<.16){
  soloRole='keys';soloTag='KEYS SOLO';
 }

 camDir.hold+=dt;
 if(soloRole){
  if(camDir.current!==soloRole&&camDir.hold>=1.6){
   camDir.current=soloRole;camDir.hold=0;
  }
  if(camDir.current===soloRole){
   camDir.soloActive=(soloTag==='GUITAR SOLO')?soloRole:null;
   return {role:soloRole,tag:soloTag};
  }
 }
 camDir.soloActive=null;

 // Standard broadcast rotation (~5.5s per shot), skipping completely silent members
 if(camDir.hold>=5.5){
  camDir.hold=0;
  const active=roleIds.filter(id=>(camDir.smooth[id]||0)>.10);
  const seq=['wide',...(active.length?active:roleIds).flatMap((id,i)=>i%2===1?[id,'wide']:[id])];
  camDir.rotIdx=(camDir.rotIdx+1)%seq.length;
  camDir.current=seq[camDir.rotIdx];
 }
 return {role:camDir.current,tag:null};
}

function camGoal(mode,s,dt){
 if(mode==='free')return orbitCameraGoal();
 let r=mode,tag=null;
 if(mode==='auto'){
  const pick=updateAutoCamera(s,dt);
  r=pick.role;tag=pick.tag;
 }
 if(r==='wide'){
  const extra=Math.max(0,roleIds.length-5);
  return {p:[0,184+extra*6,Math.max(595+extra*35,(950+extra*45)/Math.max(1.05,vp.clientWidth/vp.clientHeight))],look:[0,108,-16],label:L('WIDE SHOT · 마우스로 회전·확대 가능','WIDE SHOT · Drag to Orbit · Scroll to Zoom')};
 }
 const p=picks[r]||picks.vocal;
 const rBase=roleBaseType(r);
 const isSolo=!!tag;
 // Cinematic Hero Orbit Camera during Guitar Solo (sweeps low-angle across fretboard & guitarist!)
 if(isSolo&&tag==='GUITAR SOLO'&&rBase==='guitar'){
  const sweep=Math.sin((s.time||0)*.52);
  const sweepC=Math.cos((s.time||0)*.52);
  const sx=p[0]-22+sweep*76;
  const sy=p[1]+16+sweepC*14;
  const sz=p[2]+172+sweepC*26;
  return {
   p:[sx,sy,sz],
   look:[p[0]+8,p[1]+12,p[2]+4],
   label:'★ GUITAR SOLO · HERO CAM',
   soloRole:r
  };
 }
 const dx=rBase==='vocal'?20:rBase==='guitar'||r==='brass'?(isSolo?-42:-52):rBase==='bass'?-44:rBase==='drums'?(isSolo?-24:-30):48;
 const dz=r==='vocal'||r==='brass'||r==='strings'?215:r==='keys'||r==='synth'?(isSolo?215:240):r==='drums'?(isSolo?215:250):(isSolo?210:260);
 const dy=r==='vocal'||r==='brass'||r==='strings'?24:r==='keys'||r==='synth'?54:r==='drums'?48:46;
 return {p:[p[0]+dx,p[1]+dy,p[2]+dz],look:[p[0],p[1]+(r==='vocal'||r==='brass'||r==='strings'?10:6),p[2]],label:tag?(tag+' · CLOSE-UP'):(r.toUpperCase()+' CLOSE-UP'),soloRole:null};
}

function cameraStep(T,camera,goal,delta,immediate=false){
 const p=new T.Vector3(...goal.p),lk=new T.Vector3(...goal.look);
 camera.userData.look??=lk.clone();
 if(immediate){
  camera.position.copy(p);
  camera.userData.look.copy(lk);
 }else{
  const k=Math.min(1,delta*3.0);
  camera.position.lerp(p,k);
  camera.userData.look.lerp(lk,k);
  syncOrbitFromPose([camera.position.x,camera.position.y,camera.position.z],[camera.userData.look.x,camera.userData.look.y,camera.userData.look.z]);
 }
 camera.lookAt(camera.userData.look);
}

// -------------------- Lite Renderer Setup --------------------
function ensureLow(){
 if(low)return low;
 const T=THREE;let renderer,software=false;
 try{
  renderer=new T.WebGLRenderer({canvas,antialias:true,powerPreference:'low-power'});
  renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
  renderer.shadowMap.enabled=true;renderer.shadowMap.type=T.PCFSoftShadowMap;
  renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.2;
 }catch(e){
  const replacement=canvas.cloneNode();canvas.replaceWith(replacement);canvas=replacement;
  renderer=makeSoftwareRenderer(canvas);software=true;softwareFallback=true;
 }
 const scene=new T.Scene();scene.background=new T.Color(0x1b1d24);
 const camera=new T.PerspectiveCamera(43,1,1,3000);camera.position.set(0,182,660);camera.lookAt(0,108,-16);
 scene.add(new T.HemisphereLight(0xf2f4fa,0x3a3b42,1.5));
 const a=new T.DirectionalLight(0xfff5e8,2.3);a.position.set(-140,340,380);a.castShadow=true;a.shadow.mapSize.set(1024,1024);
 Object.assign(a.shadow.camera,{left:-440,right:440,top:240,bottom:-240,near:1,far:1000});scene.add(a);
 const b=new T.DirectionalLight(0xdce6ff,1.2);b.position.set(240,280,-300);scene.add(b);
 const set=stageSet(T,scene);
 const humans={};
 function syncLineup(ids){
  for(const id of ids){
   set.ensureInstrument(id);
   if(!humans[id])humans[id]=lowHuman(T,set,id);
  }
  for(const id of Object.keys(humans)){
   const on=ids.includes(id);
   humans[id].g.visible=on;
   set.setInstrumentVisible(id,on);
  }
 }
 syncLineup(roleIds);
 low={
  syncLineup,
  setTheme(k){const th=set.applyTheme(k);scene.background.set(th.bgA);},
  setBandStyle(k){set.applyBandStyle(k);},
  resize(){const {width,height}=vp.getBoundingClientRect();renderer.setSize(width,height,false);camera.aspect=width/height;camera.updateProjectionMatrix();},
  draw(s,dt){
   for(const id of roleIds){
    if(!humans[id])continue;
    const d=s.roles[id]||{energy:0,note:null,hit:0,notes:[],recent:[]};
    const tar=updateAndGetTargets(T,set,id,d,s.time,s.beatPhase,dt,s.playing);
    humans[id].pose(tar,d,s.time);
   }
   const g=camGoal(R.value,s,dt);badge.textContent=g.label;
   cameraStep(T,camera,g,dt,R.value==='free');
   renderer.render(scene,camera);
  }
 };
 low.resize();
 return low;
}

// -------------------- Realistic Human Lab Renderer Setup (Default) --------------------
async function setupHi(){
 const {Stage,THREE:T}=await import('./human/js/gfx.js'),{Human}=await import('./human/js/human.js'),{HumanLab}=await import('./human/js/api.js'),{Measures,DEFAULT,setSex}=await import('./human/js/recipe.js'),{expand:expandFace}=await import('./human/js/face.js'),{HANDS}=await import('./human/js/hands.js');
 // Register real guitar chord individual-finger poses into Human Lab's HANDS dictionary
 Object.assign(HANDS,{
  chord_barre_maj:{index:[.12,.10,.06,.14],middle:[.62,.95,.65,.02],ring:[.76,1.06,.76,-.05],pinky:[.82,1.02,.72,-.12],thumb:[.52,.12,.18,.14,.32,.38]},
  chord_barre_min:{index:[.12,.10,.06,.14],middle:[.26,.32,.18,.02],ring:[.78,1.08,.78,-.05],pinky:[.84,1.04,.74,-.12],thumb:[.52,.12,.18,.14,.32,.38]},
  chord_power:{index:[.52,.78,.55,.14],middle:[.18,.22,.12,.02],ring:[.68,.92,.68,-.10],pinky:[.72,.88,.64,-.20],thumb:[.48,.10,.16,.12,.28,.35]},
  chord_open_c:{index:[.72,1.05,.80,.14],middle:[.58,.88,.65,.02],ring:[.46,.76,.58,-.12],pinky:[.24,.30,.18,-.16],thumb:[.46,.14,.16,.12,.30,.36]},
  chord_open_g:{index:[.64,.92,.70,.16],middle:[.44,.74,.58,.06],ring:[.76,1.04,.78,-.08],pinky:[.80,1.02,.74,-.18],thumb:[.48,.12,.16,.12,.28,.36]},
  chord_open_em:{index:[.24,.32,.18,.10],middle:[.72,1.05,.78,.02],ring:[.76,1.06,.78,-.02],pinky:[.28,.36,.20,-.12],thumb:[.45,.12,.15,.12,.28,.34]},
  piano_play:{index:[.32,.56,.42,.08],middle:[.38,.60,.45,.0],ring:[.42,.62,.46,-.06],pinky:[.36,.54,.40,-.14],thumb:[.10,.08,.12,.06,.18,.20]},
  piano_wide:{index:[.22,.44,.34,.18],middle:[.26,.46,.35,.02],ring:[.28,.48,.36,-.12],pinky:[.24,.44,.34,-.28],thumb:[-.18,-.08,.04,.02,.12,.14]}
 });
 const stage=new Stage(hc,{webgl:true});
 await stage.init();
 stage.light('studio');
 stage.bgA.value.set('#2c303a');
 stage.bgB.value.set('#14161b');
 stage.exposure.value=1.08;
 stage.sssOn.value=.72;
 stage.camera.fov=43;
 stage.camera.near=5;
 stage.camera.far=3200;
 stage.camera.position.set(0,182,660);
 stage.camera.lookAt(0,108,-16);
 stage.focus(0,110,-15,440);

 const set=stageSet(T,stage.scene);
 const humans={};
 const measures=new Measures(await (await fetch('./human/data/measures.json')).json());
 let first=null,spawning=false;
 const hex=x=>'#'+x.toString(16).padStart(6,'0');

 async function spawnMember(id,idx,total,cfgKey=id){
  const storeKey=id==='vocal'?('vocal_'+vocalSex):id;
  if(humans[storeKey])return humans[storeKey];
  setLoad(L('실사 한국식 락밴드 모델 준비 중 · ','Preparing realistic band models · ')+idx+'/'+total,Math.round(10+((idx-1)/total)*85),L('실사 5인조 밴드 에셋을 불러오는 중입니다 (최초 1회)','Loading realistic 5-piece band assets (first time only)'));
  const h=new Human(stage,'./human/data/');
  if(!first){await h.loadAssets();first=h;}else{h.D=first.D;h.X=first.X;h.buf=first.buf;h.build();}
  const lab=new HumanLab();lab.human=h;lab.stage=stage;lab.measures=measures;lab.hairQ=.32;
  const c=configs[cfgKey]||configs[id],st=stances[id]||{yaw:0,hips:[0,-2,0],feet:{l:[14,0,-4],r:[-14,0,6]}};
  let r=structuredClone(DEFAULT);
  if(c.sex==='f')r=setSex(r,'f');
  if(c.face){
   for(const [metric,sdDelta] of Object.entries(c.face)){
    if(measures.d[metric]){
     r.coef=measures.set(metric,measures.get(metric,r.coef)+sdDelta*measures.sd(metric),r.coef);
    }
   }
  }
  r.name=id;r.light='studio';r.mood=c.mood;r.scale.height=c.height;
  r.skin={...r.skin,tone:c.tone,redness:c.redness,freckles:c.freckles,stubble:c.stubble||0,lips:c.lips,relief:c.relief};
  r.eyes={...r.eyes,color:c.eye,inner:c.eyeInner,pupil:.38,ring:.84};
  r.clothes={
   ...r.clothes,
   top:c.top,bottom:c.bottom,feet:'trainers',pattern:c.pattern,
   tee:hex(c.shirt),tee2:hex(c.shirt2),jeans:hex(c.pants),wash:c.wash,
   shoe:hex(c.shoe),accent:hex(c.accent),base:'#16181c'
  };
  r.hair={
   ...r.hair,
   style:c.hairStyle,color:hex(c.hair),density:.38,length:c.hairLen,volume:c.hairVol,
   side:c.side,seed:c.seed,brows:c.brows??(c.sex==='f'?.82:1.05),lashes:c.sex==='f'?1.28:1.0
  };
  lab.load(r);await lab.ready;
  h.motion.teleport(locations[id][0],locations[id][2],st.yaw);
  // Apply real rock-band wide stance via Human Lab's native user foot/hip offsets!
  h.motion.user={hips:[...st.hips],feet:{l:[...st.feet.l],r:[...st.feet.r]}};
  h.motion.armOut=.18;
  h.motion.look=[locations[id][0]+Math.sin(st.yaw)*110,130,locations[id][2]+Math.cos(st.yaw)*110];
  h.motion.fidget=.35;
  h.useCorrectives=true;
  humans[storeKey]=h;
  if(id==='vocal')humans.vocal=h;
  return h;
 }

 async function syncLineup(ids,vSex=vocalSex){
  if(spawning)return;
  vocalSex=vSex==='m'?'m':'f';
  const vocalStoreKey='vocal_'+vocalSex;
  const missing=ids.filter(id=>id==='vocal'?!humans[vocalStoreKey]:!humans[id]);
  if(missing.length){
   spawning=true;
   setLoad(L('실사 한국식 락밴드 모델 준비 중…','Preparing realistic band models…'),5,L('실사 5인조 밴드 에셋을 불러오는 중입니다 (최초 1회)','Loading realistic 5-piece band assets (first time only)'));
   try{
    for(let i=0;i<missing.length;i++){
     const id=missing[i];
     set.ensureInstrument(id);
     const cfgKey=id==='vocal'?(vocalSex==='m'?'vocal_m':'vocal'):id;
     await spawnMember(id,i+1,missing.length,cfgKey);
    }
    setLoad(L('실사 밴드 무대 준비 완료','Realistic band stage ready'),100,L('실사 5인조 밴드 에셋을 불러오는 중입니다 (최초 1회)','Loading realistic 5-piece band assets (first time only)'));
   }finally{
    spawning=false;
    hideLoad();
   }
  }
  if(humans[vocalStoreKey])humans.vocal=humans[vocalStoreKey];
  for(const k of Object.keys(humans)){
   if(k==='vocal')continue;
   if(k==='vocal_f'||k==='vocal_m'){
    humans[k].group.visible=ids.includes('vocal')&&k===vocalStoreKey;
   }else{
    const on=ids.includes(k);
    humans[k].group.visible=on;
    set.setInstrumentVisible(k,on);
   }
  }
 }

 await syncLineup(roleIds);

 let lastPose=0;
 function draw(s,dt){
  const goal=camGoal(R.value,s,dt);
  badge.textContent=goal.label;
  cameraStep(T,stage.camera,goal,dt,R.value==='free');
  set.updateSoloSpotlight?.(goal.soloRole||camDir.soloActive,dt);

  const frameTargets={};
  for(const id of roleIds){
   if(!humans[id])continue;
   const d=s.roles[id]||{energy:0,note:null,hit:0,notes:[],recent:[]};
   frameTargets[id]=updateAndGetTargets(T,set,id,d,s.time,s.beatPhase,dt,s.playing);
  }

  lastPose+=dt;
  if(lastPose>=(HW_ACCEL?.028:.06)){
   const step=Math.min(lastPose,.10);lastPose=0;
   const bandE=roleIds.reduce((acc,k)=>acc+(s.roles[k]?.energy||0),0)/Math.max(1,roleIds.length);
   const beatRad=s.beatPhase*Math.PI*2;
   const beatSin=Math.sin(beatRad),beatBounce=Math.max(0,Math.sin(beatRad));
   const halfSin=Math.sin(s.time*(s.bpm/60)*Math.PI);
   const kickP=perf.drums.kickHit;

   for(const id of roleIds){
    const h=humans[id];if(!h||!frameTargets[id])continue;
    const d=s.roles[id]||{energy:0,note:null,hit:0,notes:[],recent:[]},q=frameTargets[id];
    const idx=roleIds.indexOf(id),st=stances[id]||{yaw:0};
    // Strict per-instrument activity: silent members stay calm & poised, ONLY active instruments rock out!
    const playE=s.playing?d.energy:0;
    const isPlayingPart=playE>.10;
    const activeE=isPlayingPart?playE:0;
    const idleNod=s.playing&&!isPlayingPart?Math.min(.04,bandE*.05)*beatSin:0;
    const highPitch=d.notes?.length?clamp((d.notes[0].n-62)/18,0,1):0;

    h.motion.reach.l=q.l?{pos:q.l,hand:q.lh,palm:q.lPalm,at:.55,w:1,rate:24}:null;
    h.motion.reach.r=q.r?{pos:q.r,hand:q.rh,palm:q.rPalm,at:.55,w:1,rate:24}:null;

    const lookCrowd=s.playing&&Math.sin(s.time*.55+idx*1.7)>0;
    h.motion.look=[
     id==='keys'||id==='synth'?(lookCrowd?locations[id][0]-45:q.r[0]):
     id==='guitar'||id==='guitar2'||id==='bass'?(lookCrowd?locations[id][0]+35:q.l[0]):
     locations[id][0]+Math.sin(st.yaw)*90+(s.playing?20*Math.sin(s.time*.9+idx):0),
     id==='vocal'?140+(isPlayingPart?highPitch*10:0):id==='keys'||id==='synth'?(lookCrowd?130:96):124,
     locations[id][2]+Math.cos(st.yaw)*110
    ];

    if(id==='vocal'){
     // Strictly closed mouth when STANDBY or silent intro; expressive formant lip-sync ONLY when singing!
     if(!s.playing||playE<=.12){
      h.face.talk=0;
      if(!s.playing)h.face.extra.fill(0);
      else for(let i=0;i<72;i++)h.face.extra[i]*=.65;
     }else if(d.mouth){
      h.face.talk=0;
      const boosted={
       ...d.mouth,
       jawDrop:clamp((d.mouth.jawDrop||0)*1.35+playE*.16,0,.88),
       lowerLipDepressor:clamp((d.mouth.lowerLipDepressor||0)*1.2+playE*.10,0,.78)
      };
      const ex=expandFace(boosted);
      for(let i=0;i<72;i++)h.face.extra[i]=lerp(h.face.extra[i],ex[i],.52);
     }else{
      for(let i=0;i<72;i++)h.face.extra[i]*=.7;
      h.face.talk=Math.min(1.25,playE*1.3+(d.hit||0)*.22);
     }
    }

    h.motion.pre=(p)=>{
     const P=h.rig.P;
     if(id==='vocal'){
      if(P.l_uparm_rz!==undefined)p[P.l_uparm_rz]+=.16;
      if(P.l_elbow_bend!==undefined)p[P.l_elbow_bend]+=.22;
      if(P.r_uparm_rz!==undefined)p[P.r_uparm_rz]+=.10;
     }else if(id==='drums'){
      if(P.l_uparm_rz!==undefined)p[P.l_uparm_rz]+=.16;
      if(P.r_uparm_rz!==undefined)p[P.r_uparm_rz]+=.16;
     }
     if(!s.playing)return;
     // Silent member: stay calm & poised, only a tiny subtle listening head-nod
     if(!isPlayingPart){
      p[P.head_bend]+=idleNod;
      return;
     }

     if(id==='vocal'){
      // Pitch-reactive live vocalist body language (Low: intimate lean-in, Mid: soulful groove, High: passionate belting!)
      const vPitch=d.notes?.length?d.notes[0].n:64;
      const lowReg=clamp((63-vPitch)/10,0,1)*d.energy;
      const highReg=clamp((vPitch-69)/11,0,1)*d.energy;
      const midReg=clamp(1-lowReg-highReg,0,1)*activeE;
      const sway=Math.sin(s.time*1.25)*(.04+.06*activeE);

      p[0]+=sway*2.8;
      p[1]-=beatBounce*(.12+.18*bandE)+lowReg*.16;
      p[P.spine_lean0]+=sway+Math.sin(s.time*.85)*.05*highReg;
      p[P.spine_twist1]+=Math.sin(s.time*1.05)*(.07*midReg+.11*highReg);
      // Low notes: lean gently forward into mic; High notes: open chest & lean back slightly with chin lifted!
      p[P.spine_bend0]+=.09*lowReg+.03*midReg-.10*highReg;
      p[P.spine_bend1]+=.05*lowReg-.06*highReg;
      p[P.neck_bend]+=.06*lowReg-.11*highReg;
      p[P.head_bend]+=.07*beatSin*activeE+.06*lowReg-.16*highReg;

      // Natural pitch-reactive left-arm expressive motion (no awkward forced wrist IK — pure natural joint articulation!)
      if(P.l_uparm_rx!==undefined)p[P.l_uparm_rx]-=.12*midReg+.36*highReg;
      if(P.l_uparm_rz!==undefined)p[P.l_uparm_rz]+=.06*midReg+.16*highReg;
      if(P.l_elbow_bend!==undefined)p[P.l_elbow_bend]+=.18*midReg+.52*highReg+.10*Math.sin(s.time*2.2)*d.energy;
     }else if(id==='guitar'){
      // Lead Guitarist: aggressive rock attitude — forward riff lunge, sharp headbanging, dramatic lean-back on high solos!
      const soloFeel=d.energy>.58&&highPitch>.36?1:0;
      const heavyLean=soloFeel?-.18:(.15+.16*activeE);
      const headBang=(.24+.12*bandE)*beatSin*activeE;
      p[0]+=halfSin*(.65+.70*activeE);
      p[1]-=(beatBounce*.46+kickP*.32)*activeE;
      p[P.spine_bend0]+=heavyLean+.10*beatSin*activeE;
      p[P.spine_bend1]+=(soloFeel?-.09:.08)*activeE+.06*beatSin*activeE;
      p[P.spine_lean0]+=halfSin*.15*activeE;
      p[P.spine_twist1]+=(soloFeel?.26:-.14)*Math.sin(s.time*1.85)*activeE;
      p[P.neck_bend]+=.14*beatSin*activeE+(soloFeel?-.08:.06)*activeE;
      p[P.head_bend]+=headBang+(d.hit||0)*.08;
     }else if(id!=='guitar'&&roleBaseType(id)==='guitar'){
      // Rhythm / Extra Guitarist: distinct opposite-phase groove, upbeat shoulder strum bounce & casual lean
      const altPhase=Math.sin(s.time*(s.bpm/60)*Math.PI+2.1+idx);
      const altBeat=Math.sin(beatRad+1.4+idx*.5);
      p[0]+=altPhase*.48*activeE;
      p[1]-=beatBounce*.30*activeE;
      p[P.spine_bend0]+=.06*activeE+.05*altBeat*activeE;
      p[P.spine_lean0]+=altPhase*.11*activeE;
      p[P.spine_twist1]+=.16*Math.sin(s.time*1.25+2.0+idx)*activeE;
      p[P.head_bend]+=.13*altBeat*activeE;
      if(P.head_lean!==undefined)p[P.head_lean]+=altPhase*.08*activeE;
     }else if(roleBaseType(id)==='bass'){
      // Bassist: laid-back, tall, deep-pocket cool groove — OPPOSITE phase & half-speed sway from guitarist (never mirrored!)
      const slowGroove=Math.sin(s.time*(s.bpm/120)*Math.PI+1.9+idx*.4);
      const pocketKick=Math.max(kickP,Math.pow(Math.max(0,-beatSin),2)*activeE*.7);
      p[0]+=-slowGroove*.55*activeE;
      p[1]-=pocketKick*.52*activeE;
      // Stands tall / slightly leaned back cool posture (contrasts guitarist's forward hunch!)
      p[P.spine_bend0]+=-.05*activeE+.06*pocketKick;
      p[P.spine_lean0]+=-slowGroove*.13*activeE;
      p[P.spine_twist1]+=.15*Math.sin(s.time*.9+1.5)*activeE;
      p[P.neck_bend]+=.05*pocketKick;
      p[P.head_bend]+=.12*pocketKick;
      if(P.head_lean!==undefined)p[P.head_lean]+=-slowGroove*.10*activeE;
     }else if(roleBaseType(id)==='keys'){
      // Expressive virtuoso keyboardist: wide musical body sway across octaves, head-groove & shoulder bounce!
      const regLean=clamp((perf[id].rx+perf[id].lx)/100,-.6,.6);
      p[0]+=halfSin*.35*activeE;
      p[1]-=(beatBounce*.34+kickP*.20)*activeE;
      p[P.spine_lean0]+=-regLean*.22+halfSin*.12*activeE;
      p[P.spine_twist1]+=-regLean*.24+Math.sin(s.time*1.6)*.08*activeE;
      p[P.spine_bend0]+=.09+.08*beatSin*activeE;
      p[P.spine_bend1]+=.05*activeE+.04*beatSin*activeE;
      p[P.neck_bend]+=.09*beatSin*activeE;
      p[P.head_bend]+=.18*beatSin*activeE+(d.hit||0)*.07;
     }else if(id==='drums'){
      // Energetic rock drummer: big shoulder/torso twist toward active kit piece, dynamic headbanging & upper-body pump!
      const kitAim=clamp((perf.drums.rTarget[0]+perf.drums.lTarget[0])/85,-.55,.55);
      const hitPulse=Math.max(perf.drums.lHit,perf.drums.rHit);
      p[P.spine_twist1]+=kitAim*.36+halfSin*.08*activeE;
      p[P.spine_lean0]+=kitAim*.16+halfSin*.09*activeE;
      p[P.spine_bend0]+=.09+.11*hitPulse+.07*beatSin*activeE;
      p[P.neck_bend]+=.10*beatSin*activeE+.06*hitPulse;
      p[P.head_bend]+=.22*beatSin*activeE+perf.drums.lHit*.15;
     }else if(id==='brass'||id==='strings'){
      p[0]+=halfSin*.35*activeE;
      p[1]-=beatBounce*.22*activeE;
      p[P.spine_lean0]+=halfSin*.09*activeE;
      p[P.spine_bend0]+=(id==='brass'?-.08*highPitch:.05)*activeE;
      p[P.head_bend]+=.08*beatSin*activeE;
     }
    };
    h.update(step);
   }
  }
  stage.render();
 }
 function setTheme(k){
  const th=set.applyTheme(k);
  stage.light(th.light);
  stage.bgA.value.set(th.bgA);
  stage.bgB.value.set(th.bgB);
  stage.exposure.value=th.exp;
 }
 setTheme(bgSelect?.value||'rehearsal');
 set.applyBandStyle(bandStyleSelect?.value||'kband');
 return {draw,syncLineup,setTheme,setBandStyle(k){set.applyBandStyle(k);},resize(){const {width,height}=vp.getBoundingClientRect();stage.resize(width,height,Math.min(devicePixelRatio,1.0))}};
}

// Listen for dynamic MIDI/MP3 lineup & vocal gender changes from player.js
window.addEventListener('riff-lineup',e=>{
 const ids=e.detail?.roleIds;
 const vSex=e.detail?.vocalSex||vocalSex;
 if(!ids||!ids.length)return;
 roleIds=[...ids];
 vocalSex=vSex;
 for(const id of roleIds)ensureRoleMeta(id);
 if(hi)hi.syncLineup(roleIds,vocalSex).catch(err=>console.error(err));
 if(vrmStage)vrmStage.syncLineup(roleIds,vocalSex).catch(err=>console.error(err)).finally(()=>{if(!vrmLoading&&!highLoading)hideLoad();});
 if(low)low.syncLineup(roleIds);
});

async function switchToLite(msg){
 if(vrmLoading)return;
 current='lite';
 hc.classList.add('hidden');
 canvas.classList.remove('hidden');
 quality.textContent=L('실사 모델 (사람형)','Realistic Human');
 if(msg)window.riffError(msg);
 // Use VRM (@pixiv/three-vrm) as Lite Mode when WebGL is available; fall back to procedural lowHuman if offline/error
 if(!softwareFallback&&!vrmStage){
  const vrmSub=L('가벼운 VRM 5인조 무대를 준비하고 있습니다 (최초 1회 캐시)','Preparing lightweight VRM 5-piece stage (cached once)');
  vrmLoading=true;quality.disabled=true;setLoad(L('VRM 라이트 무대 준비 중…','Preparing VRM Lite stage…'),8,vrmSub);
  try{
   const {createVrmLiteStage}=await import('./vrm-stage.js');
   vrmStage=await createVrmLiteStage({
    canvas,vp,stageSet,locations,stances,configs,ensureRoleMeta,roleBaseType,updateAndGetTargets,camGoal,cameraStep,badge,camSelect:R,
    themeKey:bgSelect?.value||'rehearsal',
    bandStyleKey:bandStyleSelect?.value||'kband',
    onStatus:(txt,pct)=>{setLoad(txt,pct,vrmSub);}
   });
   await vrmStage.syncLineup(roleIds,vocalSex);
   setLoad(L('무대 준비 완료','Stage ready'),100,vrmSub);
   vrmStage.resize();
   if(vrmWrap)vrmWrap.hidden=false;
  }catch(e){
   console.error(e);
   vrmStage=null;
   try{ensureLow().resize();}catch(err){window.riffError(L('3D 렌더러 초기화 오류: ','3D renderer init error: ')+err.message);}
  }finally{
   quality.disabled=false;hideLoad();vrmLoading=false;
  }
 }else if(vrmStage){
  vrmStage.resize();
  if(vrmWrap)vrmWrap.hidden=false;
 }else{
  try{ensureLow().resize();}catch(e){window.riffError(L('3D 렌더러 초기화 오류: ','3D renderer init error: ')+e.message);}
 }
}

async function activateHigh(){
 if(highLoading)return;
 if(softwareFallback){
  window.riffError(L('현재 브라우저에서 WebGL2를 사용할 수 없어 라이트 무대로 재생합니다.','WebGL2 is unavailable in this browser; playing in Lite stage.'));
  return;
 }
 if(!hi){
  highLoading=true;quality.disabled=true;setLoad(L('실사 한국식 락밴드 데이터 불러오는 중…','Loading realistic band assets…'),5,L('실사 5인조 밴드 에셋을 불러오는 중입니다 (최초 1회)','Loading realistic 5-piece band assets (first time only)'));
  try{
   hi=await setupHi();
  }catch(e){
   console.error(e);
   switchToLite(L('실사 모델을 실행하지 못해 VRM 라이트 무대로 전환했습니다. ','Switched to VRM Lite stage because realistic mode failed. ')+e.message);
  }finally{
   quality.disabled=false;hideLoad();highLoading=false;
  }
 }
 if(hi){
  current='high';
  canvas.classList.add('hidden');
  hc.classList.remove('hidden');
  if(vrmWrap)vrmWrap.hidden=true;
  quality.textContent=L('VRM 라이트','VRM Lite');
  hi.resize();
 }
}

function resize(){low?.resize();vrmStage?.resize();hi?.resize();}
new ResizeObserver(resize).observe(vp);

bgSelect?.addEventListener('change',()=>{
 const k=bgSelect.value;
 hi?.setTheme(k);
 vrmStage?.setTheme(k);
 low?.setTheme(k);
});

bandStyleSelect?.addEventListener('change',async()=>{
 const k=bandStyleSelect.value;
 hi?.setBandStyle?.(k);
 low?.setBandStyle?.(k);
 if(vrmStage){
  const stSub=L('선택한 밴드 스타일 VRM 아바타를 불러오는 중입니다 (최초 1회 캐시)','Loading VRM cast for selected band style (cached once)');
  setLoad(L('밴드 스타일 전환 중…','Switching band style…'),15,stSub);
  try{await vrmStage.setBandStyle(k);}
  catch(err){window.riffError(L('밴드 스타일 변경 오류: ','Failed to switch band style: ')+err.message);}
  finally{hideLoad();}
 }
});

vrmFile?.addEventListener('change',async e=>{
 const files=e.target.files;if(!files?.length||!vrmStage)return;
 setLoad(L('커스텀 VRM 캐릭터 불러오는 중…','Loading custom VRM avatar…'),20,L('로컬 브라우저에서 VRM 모델을 적용 중입니다','Applying VRM model locally in your browser'));
 try{await vrmStage.loadCustomVrm(files);}
 catch(err){window.riffError(L('VRM 파일을 불러오지 못했어요: ','Failed to load VRM file: ')+err.message);}
 finally{hideLoad();e.target.value='';}
});

quality.onclick=async()=>{
 if(highLoading||vrmLoading)return;
 if(current==='high'){await switchToLite();return;}
 await activateHigh();
};

// -------------------- Play & Record: Reliable WebM Capture -> Auto MP4 (H.264+AAC) Conversion --------------------
const playRecBtn=document.getElementById('playRecord');
let mediaRec=null,recChunks=[],recTimer=null,recStart=0,mp4Worker=null,mp4JobId=0;

function downloadBlob(blob,filename){
 if(window.AndroidRockband?.saveBase64File){
  const fr=new FileReader();
  fr.onloadend=()=>{
   const dataUrl=String(fr.result||'');
   const idx=dataUrl.indexOf(',');
   if(idx>0)window.AndroidRockband.saveBase64File(filename,blob.type||'application/octet-stream',dataUrl.slice(idx+1));
  };
  fr.readAsDataURL(blob);
  return;
 }
 const url=URL.createObjectURL(blob);
 const a=document.createElement('a');
 a.href=url;a.download=filename;
 document.body.appendChild(a);a.click();a.remove();
 setTimeout(()=>URL.revokeObjectURL(url),4000);
}

function convertWebmToMp4(webmBlob,onStatus){
 return new Promise((resolve,reject)=>{
  mp4Worker??=new Worker('./mp4-worker.js',{type:'module'});
  const id=++mp4JobId;
  const onMsg=e=>{
   const m=e.data;
   if(m.type==='status'){onStatus?.(m.text);return;}
   if(m.type==='progress'){onStatus?.(L('MP4 변환 중 · ','Converting to MP4 · ')+m.pct+'%',m.pct);return;}
   if(m.id!==id)return;
   mp4Worker.removeEventListener('message',onMsg);
   mp4Worker.removeEventListener('error',onErr);
   if(m.type==='error')reject(new Error(m.error));
   else resolve(new Blob([m.mp4Bytes],{type:'video/mp4'}));
  };
  const onErr=err=>{
   mp4Worker.removeEventListener('message',onMsg);
   mp4Worker.removeEventListener('error',onErr);
   reject(new Error(err.message||'MP4 worker error'));
  };
  mp4Worker.addEventListener('message',onMsg);
  mp4Worker.addEventListener('error',onErr);
  webmBlob.arrayBuffer().then(buf=>{
   mp4Worker.postMessage({id,webmBytes:buf},[buf]);
  }).catch(reject);
 });
}

function stopRecording(pausePlayback=true){
 if(pausePlayback)window.riffPause?.();
 if(mediaRec&&mediaRec.state!=='inactive')mediaRec.stop();
}

async function startPlayAndRecord(){
 const activeCanvas=current==='high'?hc:canvas;
 if(!activeCanvas?.captureStream||typeof MediaRecorder==='undefined'){
  window.riffError(L('이 브라우저는 캔버스 동영상 녹화(MediaRecorder)를 지원하지 않습니다.','This browser does not support canvas video recording (MediaRecorder).'));
  return;
 }
 try{
  await window.riffPlay?.();
  const vStream=activeCanvas.captureStream(30);
  const aStream=window.riffAudioStream?.();
  const tracks=[...vStream.getVideoTracks(),...(aStream?aStream.getAudioTracks():[])];
  const combined=new MediaStream(tracks);
  // Record in rock-solid WebM (never drops mid-recording), then convert cleanly to MP4!
  const mime=[
   'video/webm;codecs=vp8,opus',
   'video/webm;codecs=vp9,opus',
   'video/webm'
  ].find(t=>MediaRecorder.isTypeSupported(t))||'';
  mediaRec=new MediaRecorder(combined,mime?{mimeType:mime,videoBitsPerSecond:5000000,audioBitsPerSecond:192000}:{videoBitsPerSecond:5000000});
  recChunks=[];
  mediaRec.ondataavailable=e=>{if(e.data?.size>0)recChunks.push(e.data);};
  mediaRec.onstop=async()=>{
   clearInterval(recTimer);recTimer=null;
   if(playRecBtn){playRecBtn.classList.remove('recording');playRecBtn.disabled=true;playRecBtn.textContent=L('⏳ MP4 변환 중…','⏳ Converting MP4…');}
   if(!recChunks.length){
    if(playRecBtn){playRecBtn.disabled=false;playRecBtn.innerHTML='⏺ <span>'+L('연주 및 녹화','Play & Record')+'</span>';}
    return;
   }
   const webmBlob=new Blob(recChunks,{type:mediaRec.mimeType||'video/webm'});
   recChunks=[];
   const safeName=(window.riffSongName?.()||'rockband').replace(/[^\w가-힣-]+/g,'_');
   setLoad(L('녹화 완료 · MP4 변환 준비 중…','Recording done · Preparing MP4…'),5,L('브라우저 로컬에서 MP4(H.264)로 변환 중입니다','Converting to MP4 (H.264) locally in your browser'));
   try{
    const mp4Blob=await convertWebmToMp4(webmBlob,(txt,pct)=>{setLoad(txt,pct,L('브라우저 로컬에서 MP4(H.264)로 변환 중입니다','Converting to MP4 (H.264) locally in your browser'));});
    downloadBlob(mp4Blob,safeName+'-rockband.mp4');
   }catch(err){
    console.error(err);
    window.riffError(L('MP4 변환에 실패해 원본 WebM으로 저장했습니다: ','MP4 conversion failed; saved original WebM instead: ')+err.message);
    downloadBlob(webmBlob,safeName+'-rockband.webm');
   }finally{
    hideLoad();
    if(playRecBtn){playRecBtn.disabled=false;playRecBtn.innerHTML='⏺ <span>'+L('연주 및 녹화','Play & Record')+'</span>';}
   }
  };
  mediaRec.start(1000);
  recStart=Date.now();
  if(playRecBtn){
   playRecBtn.classList.add('recording');
   const updateRec=()=>{
    const sec=Math.floor((Date.now()-recStart)/1000);
    playRecBtn.textContent=L('⏹ 녹화 중지 ','⏹ Stop Rec ')+Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0');
   };
   updateRec();
   recTimer=setInterval(updateRec,500);
  }
 }catch(e){
  console.error(e);
  window.riffError(L('연주 및 녹화를 시작하지 못했어요: ','Could not start Play & Record: ')+e.message);
 }
}

if(playRecBtn){
 playRecBtn.onclick=()=>{
  if(mediaRec&&mediaRec.state==='recording')stopRecording(true);
  else startPlayAndRecord();
 };
}

// VRM Lite 5-piece band is the default on startup; user can switch to Realistic Human Lab anytime!
switchToLite();

let last=performance.now();
function frame(now){
 requestAnimationFrame(frame);
 const dt=Math.min(.12,(now-last)/1000);
 if(now-last<(HW_ACCEL?14:26))return;
 last=now;
 const s=window.riffState?.();
 if(!s)return;
 if(s.finished&&mediaRec&&mediaRec.state==='recording')stopRecording(false);
 try{
  if(current==='high'&&hi)hi.draw(s,dt);
  else if(vrmStage)vrmStage.draw(s,dt);
  else if(low)low.draw(s,dt);
 }catch(e){
  if(current==='high'){
   console.error(e);
   switchToLite(L('실사 렌더링 오류로 라이트 모드로 전환했습니다.','Switched to Lite mode due to a realistic rendering error.'));
  }else console.error(e);
 }
}
requestAnimationFrame(frame);
