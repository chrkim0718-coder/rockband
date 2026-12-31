// VRM Lite Mode Stage Engine (inspired by kaazu/vrm-piano & sanamiy/mv-maker, MIT)
// Uses @pixiv/three-vrm for lightweight, 60fps VRM 1.0/0.x band performance with 2-bone arm IK & vowel lip-sync.
const THREE_URL='https://esm.sh/three@0.175.0';
const GLTF_URL='https://esm.sh/three@0.175.0/examples/jsm/loaders/GLTFLoader.js';
const VRM_URL='https://esm.sh/@pixiv/three-vrm@3.4.2?deps=three@0.175.0';
const VRM_BASE='https://cdn.jsdelivr.net/gh/madjin/vrm-samples@master/';
const VROID_BASE=VRM_BASE+'vroid/';
const FALLBACK_VRM_URL='https://cdn.jsdelivr.net/gh/kaazu/vrm-piano@main/models/VRM1_Constraint_Twist_Sample.vrm';

// Curated open-source fully-dressed VRoid CC0 / VRM 1.0 band casts per Band Style theme
const BAND_STYLE_CASTS={
 kband:{
  roles:{
   vocal:VROID_BASE+'stable/AvatarSample_A.vrm',
   vocal_m:VROID_BASE+'stable/AvatarSample_C.vrm',
   guitar:VROID_BASE+'stable/AvatarSample_B.vrm',
   bass:VROID_BASE+'stable/AvatarSample_C.vrm',
   drums:VROID_BASE+'beta/Sendagaya_Shibu.vrm',
   keys:VROID_BASE+'beta/Vita.vrm'
  },
  pool:[VROID_BASE+'beta/Victoria_Rubin.vrm',VROID_BASE+'beta/Vivi.vrm',VROID_BASE+'beta/Sendagaya_Shino.vrm',VROID_BASE+'beta/Sakurada_Fumiriya.vrm',VRM_BASE+'Seed-san/vrm/Seed-san.vrm'],
  headbang:1.0,energy:1.0,rimColor:null,rimInt:null
 },
 qwer:{
  roles:{
   vocal:VROID_BASE+'beta/Sakurada_Fumiriya.vrm',
   vocal_m:VROID_BASE+'beta/Sakurada_Fumiriya.vrm',
   guitar:VROID_BASE+'beta/Vita.vrm',
   bass:VROID_BASE+'beta/Vivi.vrm',
   drums:VROID_BASE+'beta/Sendagaya_Shino.vrm',
   keys:VROID_BASE+'beta/Victoria_Rubin.vrm'
  },
  pool:[VROID_BASE+'stable/AvatarSample_A.vrm',VRM_BASE+'Seed-san/vrm/Seed-san.vrm',VROID_BASE+'beta/Vita.vrm',VROID_BASE+'beta/Vivi.vrm'],
  headbang:1.15,energy:1.18,rimColor:0xffb8e6,rimInt:1.55
 },
 metal:{
  roles:{
   vocal:VROID_BASE+'beta/Darkness_Shibu.vrm',
   vocal_m:VROID_BASE+'beta/Darkness_Shibu.vrm',
   guitar:VROID_BASE+'beta/Sendagaya_Shibu.vrm',
   bass:VROID_BASE+'stable/AvatarSample_C.vrm',
   drums:VROID_BASE+'stable/AvatarSample_B.vrm',
   keys:VROID_BASE+'beta/Victoria_Rubin.vrm'
  },
  pool:[VROID_BASE+'beta/Darkness_Shibu.vrm',VROID_BASE+'beta/Sendagaya_Shibu.vrm',VROID_BASE+'stable/AvatarSample_B.vrm',VROID_BASE+'stable/AvatarSample_C.vrm'],
  headbang:1.65,energy:1.35,rimColor:0xff3b2f,rimInt:2.1
 },
 visual:{
  roles:{
   vocal:VROID_BASE+'beta/Victoria_Rubin.vrm',
   vocal_m:VROID_BASE+'beta/Darkness_Shibu.vrm',
   guitar:VROID_BASE+'beta/Darkness_Shibu.vrm',
   bass:VROID_BASE+'beta/Vivi.vrm',
   drums:VROID_BASE+'stable/AvatarSample_B.vrm',
   keys:VROID_BASE+'beta/Sakurada_Fumiriya.vrm'
  },
  pool:[VROID_BASE+'beta/Vita.vrm',VROID_BASE+'beta/Sendagaya_Shibu.vrm',VROID_BASE+'stable/AvatarSample_A.vrm'],
  headbang:1.35,energy:1.22,rimColor:0x8e6bff,rimInt:1.95
 },
 acoustic:{
  roles:{
   vocal:VROID_BASE+'stable/AvatarSample_A.vrm',
   vocal_m:VROID_BASE+'beta/Sendagaya_Shibu.vrm',
   guitar:VROID_BASE+'beta/Sendagaya_Shino.vrm',
   bass:VROID_BASE+'stable/AvatarSample_C.vrm',
   drums:VROID_BASE+'stable/AvatarSample_B.vrm',
   keys:VRM_BASE+'Seed-san/vrm/Seed-san.vrm'
  },
  pool:[VROID_BASE+'beta/Vita.vrm',VROID_BASE+'beta/Vivi.vrm',VROID_BASE+'beta/Victoria_Rubin.vrm'],
  headbang:.68,energy:.82,rimColor:0xffd49e,rimInt:1.35
 }
};

function vrmUrlForRole(id,cfgKey,styleKey='kband'){
 const st=BAND_STYLE_CASTS[styleKey]||BAND_STYLE_CASTS.kband;
 if(st.roles[cfgKey])return st.roles[cfgKey];
 if(st.roles[id])return st.roles[id];
 let h=0;for(let i=0;i<id.length;i++)h=(h*31+id.charCodeAt(i))>>>0;
 return st.pool[h%st.pool.length]||FALLBACK_VRM_URL;
}
let depsPromise=null;
const vrmUrlCache=new Map();

async function loadDeps(){
 if(!depsPromise){
  depsPromise=Promise.all([import(THREE_URL),import(GLTF_URL),import(VRM_URL)]).then(([THREE,{GLTFLoader},VRM])=>({THREE,GLTFLoader,VRM}));
 }
 return depsPromise;
}

const VRM_L=(ko,en)=>window.riffI18n?window.riffI18n.L(ko,en):ko;
async function fetchVrmBytes(url,label,onStatus){
 if(vrmUrlCache.has(url))return vrmUrlCache.get(url);
 const p=(async()=>{
  const cacheName='rockband-vrm-models-v2';
  if('caches' in window){
   try{
    const cache=await caches.open(cacheName);
    const hit=await cache.match(url);
    if(hit)return await hit.arrayBuffer();
   }catch{}
  }
  onStatus?.(VRM_L('오픈 VRM 아바타 받는 중 · '+label+' (최초 1회 캐시)…','Downloading open VRM avatar · '+label+' (cached once)…'));
  let r=await fetch(url);
  if(!r.ok&&url!==FALLBACK_VRM_URL){
   r=await fetch(FALLBACK_VRM_URL);
  }
  if(!r.ok)throw new Error(VRM_L('VRM 다운로드 실패: HTTP ','VRM download failed: HTTP ')+r.status);
  const buf=await r.arrayBuffer();
  if('caches' in window){
   try{(await caches.open(cacheName)).put(url,new Response(buf.slice(0)));}catch{}
  }
  return buf;
 })().catch(e=>{vrmUrlCache.delete(url);throw e;});
 vrmUrlCache.set(url,p);
 return p;
}

// Analytical 2-bone world-space arm IK for VRM humanoid normalized bones
function solveVrmArmIK(THREE,vrm,side,targetWorld,poleHint){
 const hum=vrm.humanoid;if(!hum)return;
 const pfx=side==='l'?'left':'right';
 const upper=hum.getNormalizedBoneNode(pfx+'UpperArm');
 const lower=hum.getNormalizedBoneNode(pfx+'LowerArm');
 const hand=hum.getNormalizedBoneNode(pfx+'Hand');
 if(!upper||!lower||!hand)return;

 upper.updateWorldMatrix(true,false);
 lower.updateWorldMatrix(true,false);
 hand.updateWorldMatrix(true,false);

 const pS=new THREE.Vector3(),pE=new THREE.Vector3(),pH=new THREE.Vector3();
 upper.getWorldPosition(pS);
 lower.getWorldPosition(pE);
 hand.getWorldPosition(pH);

 const L1=Math.max(1,pS.distanceTo(pE));
 const L2=Math.max(1,pE.distanceTo(pH));
 const T=new THREE.Vector3(...targetWorld);
 const toT=T.clone().sub(pS);
 const dist=Math.max(Math.abs(L1-L2)+.5,Math.min(L1+L2-.5,toT.length()));
 const dir=toT.clone().normalize();

 // Law of cosines for shoulder angle
 const cosA=Math.max(-1,Math.min(1,(L1*L1+dist*dist-L2*L2)/(2*L1*dist)));
 const sinA=Math.sqrt(Math.max(0,1-cosA*cosA));

 // Build bend plane using natural outward/downward elbow pole
 const pole=new THREE.Vector3(...poleHint).normalize();
 const bendDir=pole.clone().addScaledVector(dir,-pole.dot(dir));
 if(bendDir.lengthSq()<1e-5)bendDir.set(0,-1,0);
 else bendDir.normalize();

 const desiredElbow=pS.clone().addScaledVector(dir,L1*cosA).addScaledVector(bendDir,L1*sinA);

 // Rotate upper arm so (pE - pS) aligns with (desiredElbow - pS)
 const curU=pE.clone().sub(pS).normalize();
 const desU=desiredElbow.clone().sub(pS).normalize();
 const qUWorld=new THREE.Quaternion().setFromUnitVectors(curU,desU);
 const parentUQ=new THREE.Quaternion();
 upper.parent.getWorldQuaternion(parentUQ);
 const uWorldQ=new THREE.Quaternion();
 upper.getWorldQuaternion(uWorldQ);
 upper.quaternion.copy(parentUQ.clone().invert().multiply(qUWorld).multiply(uWorldQ));
 upper.updateWorldMatrix(true,true);

 // Rotate lower arm so (pH - pE) aligns with (T - pE)
 lower.getWorldPosition(pE);
 hand.getWorldPosition(pH);
 const curL=pH.clone().sub(pE).normalize();
 const desL=T.clone().sub(pE).normalize();
 const qLWorld=new THREE.Quaternion().setFromUnitVectors(curL,desL);
 const parentLQ=new THREE.Quaternion();
 lower.parent.getWorldQuaternion(parentLQ);
 const lWorldQ=new THREE.Quaternion();
 lower.getWorldQuaternion(lWorldQ);
 lower.quaternion.copy(parentLQ.clone().invert().multiply(qLWorld).multiply(lWorldQ));
 lower.updateWorldMatrix(true,true);
}

// Per-member distinct VRM accent tint (keeps default VRM characters clearly distinguishable across the 5-9 piece band!)
const VRM_TINTS={
 vocal:0xffffff,
 vocal_m:0xe8eef8,
 guitar:0xffe2e2,
 guitar2:0xffebd6,
 bass:0xdce8ff,
 drums:0xf2e4df,
 keys:0xdfeeec,
 brass:0xfff3d4,
 strings:0xf7eaf2,
 synth:0xeadfff
};

// Detailed VRM 1.0 normalized finger pose presets.
// Each finger: [proximalCurl, intermediateCurl, distalCurl, splay] in radians.
// Thumb: [metacarpalAcross, proximalCurl, distalCurl, splayY].
const VRM_HAND_POSES={
 relaxed:{
  index:[.28,.34,.22,.03],middle:[.34,.40,.26,0],ring:[.40,.46,.30,-.03],little:[.46,.52,.34,-.06],
  thumb:[.26,.22,.18,.18]
 },
 grip:{
  index:[1.05,1.25,.85,.02],middle:[1.12,1.30,.90,0],ring:[1.15,1.30,.90,-.02],little:[1.10,1.22,.82,-.04],
  thumb:[.68,.55,.45,.32]
 },
 pick:{
  index:[.92,1.12,.72,.04],middle:[.68,.84,.54,-.02],ring:[.82,.96,.62,-.04],little:[.92,1.02,.66,-.06],
  thumb:[.62,.42,.36,.24]
 },
 bass_pluck:{
  index:[.48,.62,.42,.06],middle:[.52,.66,.44,-.02],ring:[.92,1.06,.72,-.05],little:[1.00,1.12,.76,-.08],
  thumb:[.42,.24,.18,.26]
 },
 pinch:{
  index:[.76,.98,.72,.08],middle:[.46,.58,.38,.01],ring:[.54,.68,.44,-.04],little:[.60,.72,.46,-.08],
  thumb:[.54,.36,.28,.22]
 },
 chord_barre_maj:{
  index:[.16,.14,.10,.12],middle:[.72,1.05,.74,.02],ring:[.86,1.16,.84,-.05],little:[.90,1.12,.80,-.11],
  thumb:[.52,.24,.18,.24]
 },
 chord_barre_min:{
  index:[.16,.14,.10,.12],middle:[.30,.36,.22,.02],ring:[.88,1.18,.84,-.05],little:[.92,1.14,.80,-.11],
  thumb:[.52,.24,.18,.24]
 },
 chord_power:{
  index:[.64,.90,.66,.12],middle:[.22,.26,.16,.02],ring:[.82,1.08,.78,-.08],little:[.86,1.04,.74,-.16],
  thumb:[.48,.22,.16,.22]
 },
 chord_open_c:{
  index:[.84,1.14,.86,.12],middle:[.68,.98,.72,.02],ring:[.54,.84,.64,-.10],little:[.26,.34,.22,-.14],
  thumb:[.46,.24,.18,.20]
 },
 chord_open_g:{
  index:[.74,1.02,.76,.14],middle:[.52,.82,.64,.05],ring:[.86,1.14,.84,-.07],little:[.90,1.12,.80,-.15],
  thumb:[.48,.24,.18,.22]
 },
 chord_open_em:{
  index:[.28,.36,.22,.08],middle:[.84,1.14,.86,.02],ring:[.86,1.16,.86,-.02],little:[.32,.40,.24,-.10],
  thumb:[.46,.22,.16,.20]
 },
 piano_play:{
  index:[.36,.62,.46,.05],middle:[.40,.66,.48,0],ring:[.44,.68,.50,-.05],little:[.38,.58,.42,-.10],
  thumb:[.18,.14,.16,.12]
 },
 piano_wide:{
  index:[.26,.48,.36,.14],middle:[.30,.52,.38,.02],ring:[.32,.54,.40,-.10],little:[.28,.48,.36,-.20],
  thumb:[.06,.08,.10,.04]
 },
 vocal_express:{
  index:[.18,.24,.16,.08],middle:[.24,.30,.20,.02],ring:[.32,.40,.26,-.04],little:[.38,.46,.30,-.09],
  thumb:[.20,.16,.12,.14]
 }
};

const FINGER_NAMES=['index','middle','ring','little'];
const FINGER_SEGS=['Proximal','Intermediate','Distal'];

// Smoothly apply per-finger & wrist articulation in VRM normalized bone space.
// Note: in @pixiv/three-vrm normalized space, +Z curls left fingers toward palm, -Z curls right fingers toward palm.
function applyVrmHandArticulation(entry,hum,id,side,poseName,d,s,dt,playE,tar=null){
 const isL=side==='l';
 const pfx=isL?'left':'right';
 const sgn=isL?1:-1;
 const base=VRM_HAND_POSES[poseName]||VRM_HAND_POSES.relaxed;
 const notes=d?.notes||[];
 const hit=d?.hit||0;
 const t=s.time||0;
 const playing=s.playing&&playE>.08;

 // Clone base curls so we can add real-time per-note finger presses, plucking, & vibrato
 const fCurls={
  index:[...base.index],
  middle:[...base.middle],
  ring:[...base.ring],
  little:[...base.little]
 };
 const thumb=[...base.thumb];

 // Dynamic per-instrument finger articulation
 if((id==='guitar'||id==='guitar2'||id==='bass')&&isL){
  // Left fretting hand: animate exact fretting finger pressing the fretboard on riffs/solos + vibrato
  if(playing&&notes.length){
   const activeIdx=tar?.soloFinger!=null?tar.soloFinger:(Math.abs(notes[0].n)%4);
   const vib=Math.sin(t*(tar?.vibrato?34:24))*(tar?.vibrato?.15:.07)*Math.min(1,playE);
   if(poseName==='pinch'||poseName==='grip'){
    for(let fi=0;fi<4;fi++){
     const fn=FINGER_NAMES[fi];
     if(fi===activeIdx){
      fCurls[fn][0]=.86+hit*.16+vib;
      fCurls[fn][1]=1.12+hit*.14;
      fCurls[fn][2]=.84;
     }else{
      fCurls[fn][0]=.30+(fi>activeIdx?.10:.04);
      fCurls[fn][1]=.42;
      fCurls[fn][2]=.26;
     }
    }
   }else{
    // Chord form: slight rhythmic pressure pulse + subtle vibrato
    const press=hit*.10+vib*.4;
    for(const fn of FINGER_NAMES){
     if(fCurls[fn][0]>.4){
      fCurls[fn][0]+=press;
      fCurls[fn][1]+=press*.8;
     }
    }
   }
  }
 }else if(id==='bass'&&!isL){
  // Bass right hand: alternating index / middle fingerstyle plucking!
  if(playing){
   const pluckRate=(s.bpm||116)/60*Math.PI*2;
   const p1=Math.max(0,Math.sin(t*pluckRate));
   const p2=Math.max(0,Math.sin(t*pluckRate+Math.PI));
   fCurls.index[0]+=(p1*.55)*playE;
   fCurls.index[1]+=(p1*.50)*playE;
   fCurls.middle[0]+=(p2*.55)*playE;
   fCurls.middle[1]+=(p2*.50)*playE;
  }
 }else if((id==='keys'||id==='synth')&&playing){
  // Piano / Synth: exact 5-finger per-key strike from stage.js note-offset masks!
  const tarMask=isL?tar?.lFingers:tar?.rFingers;
  const pressed=tarMask&&tarMask.some(Boolean)?tarMask:[false,false,false,false,false];
  if(!pressed.some(Boolean)){
   const handNotes=notes.filter(n=>isL?n.n<60:n.n>=60);
   const activeNotes=handNotes.length?handNotes:notes;
   if(activeNotes.length){
    const minN=activeNotes[0].n;
    for(const n of activeNotes){
     const rel=Math.max(0,Math.min(12,n.n-minN));
     const slot=rel===0?0:rel<=2?1:rel<=4?2:rel<=7?3:4;
     pressed[isL?(4-slot):slot]=true;
    }
   }else{
    pressed[Math.floor(t*((s.bpm||116)/60)*4)%5]=true;
   }
  }
  if(pressed[0]){thumb[1]+=.26;thumb[2]+=.22;}
  for(let fi=0;fi<4;fi++){
   const fn=FINGER_NAMES[fi];
   if(pressed[fi+1]){
    fCurls[fn][0]+=.32;
    fCurls[fn][1]+=.18;
    fCurls[fn][2]-=.08;
   }else{
    fCurls[fn][0]=Math.max(.12,fCurls[fn][0]-.16);
    fCurls[fn][1]=Math.max(.24,fCurls[fn][1]-.12);
   }
  }
 }else if(id==='vocal'&&isL&&playing){
  // Expressive left hand phrasing while singing
  const wave=Math.sin(t*3.2)*.10*playE;
  for(const fn of FINGER_NAMES){
   fCurls[fn][0]+=wave;
   fCurls[fn][1]+=wave*.8;
  }
 }

 // Wrist orientation per instrument so palms & fingers face the instrument naturally
 let wx=0,wy=0,wz=0;
 if(id==='guitar'||id==='guitar2'||id==='bass'){
  if(isL){
   // Supinate left wrist under the guitar neck + live 5.5Hz vibrato wrist shake on sustained solos!
   const vibW=tar?.vibrato&&playing?Math.sin(t*34)*.14:0;
   wx=.62;wy=.14;wz=-.22+vibW;
  }else{
   // Fast alternate wrist picking on solos vs smooth rhythmic strum flick on chords
   if(tar?.pickingFast&&playing&&id!=='bass'){
    wx=-.20+Math.sin(t*30)*.22*playE;wy=.10;wz=.16+Math.cos(t*30)*.14*playE;
   }else{
    const strumFlick=playing&&id!=='bass'?Math.sin(t*((s.bpm||116)/60)*Math.PI*2)*.18*playE:0;
    wx=-.24;wy=.10;wz=.18+strumFlick;
   }
  }
 }else if(id==='keys'||id==='synth'){
  // Level piano wrists with gentle bounce
  wx=.06;wy=0;wz=sgn*(-.08+hit*.14);
 }else if(id==='drums'){
  // Drumstick wrist snap on hits
  const snap=playing?hit*.42*playE:0;
  wx=-.16;wy=sgn*.10;wz=sgn*(-.26+snap);
 }else if(id==='vocal'){
  if(!isL){
   // Right hand angled to hold microphone stand/handle cleanly
   wx=.35;wy=-.18;wz=-.12;
  }else{
   wx=.08;wy=.06;wz=.08;
  }
 }

 const k=1-Math.exp(-dt*22);
 entry.fingerState??=new Map();
 const lerpBone=(boneName,tx,ty,tz)=>{
  const node=hum.getNormalizedBoneNode(boneName);
  if(!node)return;
  let cur=entry.fingerState.get(boneName);
  if(!cur){cur={x:tx,y:ty,z:tz};entry.fingerState.set(boneName,cur);}
  else{cur.x+=(tx-cur.x)*k;cur.y+=(ty-cur.y)*k;cur.z+=(tz-cur.z)*k;}
  node.rotation.set(cur.x,cur.y,cur.z);
 };

 // Apply wrist
 lerpBone(pfx+'Hand',wx,wy,wz);

 // Apply 4 fingers (Index, Middle, Ring, Little)
 for(const fn of FINGER_NAMES){
  const cap=fn[0].toUpperCase()+fn.slice(1);
  const [c0,c1,c2,splay]=fCurls[fn];
  lerpBone(pfx+cap+FINGER_SEGS[0],0,sgn*splay,sgn*c0);
  lerpBone(pfx+cap+FINGER_SEGS[1],0,0,sgn*c1);
  lerpBone(pfx+cap+FINGER_SEGS[2],0,0,sgn*c2);
 }

 // Apply thumb (metacarpal / proximal / distal)
 lerpBone(pfx+'ThumbMetacarpal',.18,sgn*thumb[0],sgn*(thumb[3]*.5));
 lerpBone(pfx+'ThumbProximal',0,sgn*(thumb[3]*.4),sgn*thumb[1]);
 lerpBone(pfx+'ThumbDistal',0,0,sgn*thumb[2]);
}

export async function createVrmLiteStage({canvas,vp,stageSet,locations,stances,configs,ensureRoleMeta,roleBaseType,updateAndGetTargets,camGoal,cameraStep,badge,camSelect,themeKey,bandStyleKey='kband',onStatus}){
 const baseOf=id=>roleBaseType?roleBaseType(id):(id==='synth'?'keys':id.replace(/\d+$/,''));
 onStatus?.(VRM_L('3D VRM 엔진 모듈 불러오는 중…','Loading 3D VRM engine modules…'),12);
 const {THREE,GLTFLoader,VRM}=await loadDeps();
 onStatus?.(VRM_L('3D VRM 무대 초기화 중…','Initializing 3D VRM stage…'),20);
 const {VRMLoaderPlugin,VRMUtils}=VRM;

 const renderer=new THREE.WebGLRenderer({canvas,antialias:true,powerPreference:'default',preserveDrawingBuffer:true});
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.5));
 renderer.shadowMap.enabled=true;
 renderer.shadowMap.type=THREE.PCFSoftShadowMap;
 renderer.outputColorSpace=THREE.SRGBColorSpace;
 renderer.toneMapping=THREE.ACESFilmicToneMapping;
 renderer.toneMappingExposure=1.18;

 const scene=new THREE.Scene();
 scene.background=new THREE.Color(0x2c303a);
 const camera=new THREE.PerspectiveCamera(43,1,5,3200);
 camera.position.set(0,182,660);
 camera.lookAt(0,108,-16);

 const hemi=new THREE.HemisphereLight(0xf6f8ff,0x3a3842,1.55);scene.add(hemi);
 const keyL=new THREE.DirectionalLight(0xfff5e8,2.2);keyL.position.set(-140,340,380);keyL.castShadow=true;
 keyL.shadow.mapSize.set(1024,1024);
 Object.assign(keyL.shadow.camera,{left:-440,right:440,top:240,bottom:-240,near:1,far:1000});
 scene.add(keyL);
 const rimL=new THREE.DirectionalLight(0xd8e4ff,1.1);rimL.position.set(240,280,-300);scene.add(rimL);
 const soloSpot=new THREE.SpotLight(0xffe0a8,0,900,Math.PI/5.2,.55,1.1);
 soloSpot.position.set(-205,360,60);
 scene.add(soloSpot);scene.add(soloSpot.target);
 let baseKeyInt=2.2,baseHemiInt=1.55;

 const set=stageSet(THREE,scene);
 const members={}; // cacheKey (bandStyle:roleKey) -> { vrm, root, blinkT, nextBlink }
 const customVrmBuffers={}; // roleId -> ArrayBuffer
 let activeIds=[],vocalSex='f',bandStyle=bandStyleKey||'kband',currentTheme=themeKey||'rehearsal',spawning=false;
 const memberKey=id=>bandStyle+':'+(id==='vocal'?('vocal_'+vocalSex):id);

 async function loadVrmFromBuffer(arrayBuffer,roleId,cfgKey){
  const loader=new GLTFLoader();
  loader.register(parser=>new VRMLoaderPlugin(parser));
  const gltf=await loader.parseAsync(arrayBuffer,'');
  const vrm=gltf.userData.vrm;
  if(!vrm)throw new Error('유효한 VRM 파일이 아닙니다.');
  VRMUtils.removeUnnecessaryVertices(gltf.scene);
  VRMUtils.combineSkeletons(gltf.scene);
  // Rotate VRM 0.x models by 180 deg to face +Z; wrap in outer root so stage yaw NEVER overwrites rotateVRM0!
  if(vrm.meta?.metaVersion==='0')VRMUtils.rotateVRM0(vrm);

  const c=configs[cfgKey]||configs[roleId]||{height:172};
  const st=stances[roleId]||{yaw:0};
  const loc=locations[roleId]||[0,0,0];

  const root=new THREE.Group();
  const baseScale=(c.height||172)/1.62;
  root.scale.setScalar(baseScale);
  root.position.set(loc[0],0,loc[2]);
  root.rotation.y=st.yaw;
  root.add(vrm.scene);

  vrm.scene.traverse(o=>{
   if(!o.isMesh)return;
   o.castShadow=true;o.receiveShadow=true;o.frustumCulled=false;
  });

  scene.add(root);
  return {vrm,root,blinkT:-1,nextBlink:1.5+Math.random()*2.5,baseScale};
 }

 async function spawnVrmMember(id,idx,total,cfgKey=id){
  ensureRoleMeta?.(id);
  const storeKey=memberKey(id);
  if(members[storeKey])return members[storeKey];
  const url=vrmUrlForRole(id,cfgKey,bandStyle);
  const startPct=Math.round(22+((idx-1)/total)*74);
  const endPct=Math.round(22+(idx/total)*76);
  onStatus?.(VRM_L('VRM 라이트 밴드 준비 중 · ','Preparing VRM Lite band · ')+idx+'/'+total,startPct);
  const buf=(customVrmBuffers[id]||await fetchVrmBytes(url,idx+'/'+total,txt=>onStatus?.(txt,startPct))).slice(0);
  const entry=await loadVrmFromBuffer(buf,id,cfgKey);
  onStatus?.(VRM_L('VRM 라이트 밴드 준비 중 · ','Preparing VRM Lite band · ')+idx+'/'+total,endPct);
  members[storeKey]=entry;
  return entry;
 }

 function updateVisibility(){
  const visibleKeys=new Set(activeIds.map(id=>memberKey(id)));
  for(const [k,entry] of Object.entries(members)){
   entry.root.visible=visibleKeys.has(k);
  }
  for(const id of Object.keys(set.instrument)){
   if(id==='vocal')continue;
   set.setInstrumentVisible(id,activeIds.includes(id));
  }
 }

 async function syncLineup(ids,vSex=vocalSex){
  activeIds=[...ids];
  vocalSex=vSex==='m'?'m':'f';
  if(spawning)return;
  const missing=ids.filter(id=>!members[memberKey(id)]);
  if(missing.length){
   spawning=true;
   try{
    let fetchedCount=0;
    const total=missing.length;
    onStatus?.(VRM_L('VRM 아바타 불러오는 중 · 0/','Loading VRM avatars · 0/')+total,24);
    const prefetched=await Promise.all(missing.map(async id=>{
     ensureRoleMeta?.(id);
     set.ensureInstrument(id);
     const cfgKey=id==='vocal'?(vocalSex==='m'?'vocal_m':'vocal'):id;
     const url=vrmUrlForRole(id,cfgKey,bandStyle);
     const buf=customVrmBuffers[id]||await fetchVrmBytes(url,id);
     fetchedCount++;
     onStatus?.(VRM_L('VRM 아바타 준비 중 · ','Preparing VRM avatars · ')+fetchedCount+'/'+total,Math.round(24+(fetchedCount/total)*36));
     return {id,cfgKey,buf};
    }));
    for(let i=0;i<prefetched.length;i++){
     const {id,cfgKey,buf}=prefetched[i];
     const storeKey=memberKey(id);
     if(!members[storeKey]){
      onStatus?.(VRM_L('VRM 밴드 무대 배치 중 · ','Placing VRM band on stage · ')+(i+1)+'/'+total,Math.round(62+((i+1)/total)*34));
      const entry=await loadVrmFromBuffer(buf.slice(0),id,cfgKey);
      members[storeKey]=entry;
     }
    }
   }finally{spawning=false;}
  }
  set.applyBandStyle?.(bandStyle);
  updateVisibility();
 }

 // Allow user to replace a band member (or vocalist) with their own .vrm file!
 async function loadCustomVrm(fileList){
  const files=[...fileList];if(!files.length)return;
  const targetsOrder=files.length===1?['vocal']:['vocal','guitar','bass','drums','keys'];
  for(let i=0;i<Math.min(files.length,targetsOrder.length);i++){
   const roleId=targetsOrder[i];
   const buf=await files[i].arrayBuffer();
   customVrmBuffers[roleId]=buf;
   const storeKey=memberKey(roleId);
   if(members[storeKey]){
    scene.remove(members[storeKey].root);
    delete members[storeKey];
   }
   await spawnVrmMember(roleId,i+1,files.length,roleId==='vocal'?(vocalSex==='m'?'vocal_m':'vocal'):roleId);
  }
  updateVisibility();
 }

 function applyLighting(){
  const th=set.applyTheme(currentTheme);
  scene.background.set(th.bgA);
  const st=BAND_STYLE_CASTS[bandStyle]||BAND_STYLE_CASTS.kband;
  if(currentTheme==='sunset'){
   keyL.color.setHex(0xffb580);baseKeyInt=2.4;
   hemi.color.setHex(0xffc9a8);hemi.groundColor.setHex(0x3a2844);baseHemiInt=1.45;
   rimL.color.setHex(st.rimColor||0xff8c5a);rimL.intensity=st.rimInt||1.6;
  }else if(currentTheme==='festival'){
   keyL.color.setHex(0xeef5ff);baseKeyInt=2.35;
   hemi.color.setHex(0x98b8ff);hemi.groundColor.setHex(0x281e38);baseHemiInt=1.2;
   rimL.color.setHex(st.rimColor||0xff6488);rimL.intensity=st.rimInt||2.0;
  }else{
   keyL.color.setHex(bandStyle==='metal'?0xffe4d6:0xfff5e8);
   baseKeyInt=th.light==='night'?1.4:th.light==='daylight'?2.5:2.2;
   hemi.color.setHex(0xf6f8ff);hemi.groundColor.setHex(0x3a3842);baseHemiInt=th.light==='night'?.85:1.55;
   rimL.color.setHex(st.rimColor||0xd8e4ff);
   rimL.intensity=st.rimInt||1.1;
  }
  keyL.intensity=baseKeyInt;hemi.intensity=baseHemiInt;
 }

 function setTheme(k){
  currentTheme=k||'rehearsal';
  applyLighting();
 }

 async function setBandStyle(k){
  bandStyle=BAND_STYLE_CASTS[k]?k:'kband';
  set.applyBandStyle?.(bandStyle);
  applyLighting();
  if(activeIds.length)await syncLineup(activeIds,vocalSex);
 }
 setTheme(currentTheme);
 set.applyBandStyle?.(bandStyle);

 function poseVrm(id,entry,tar,d,s,dt,bandE,soloRole=null){
  const {vrm}=entry,hum=vrm.humanoid;if(!hum)return;
  const b=n=>hum.getNormalizedBoneNode(n);
  const base=baseOf(id);
  const st=stances[id]||{yaw:0};
  // Smooth energy to prevent jerky VRM head/hair snapping on rapid MP3 fluctuations
  const rawE=s.playing?(d?.energy||0):0;
  entry.smoothE=(entry.smoothE??0)+(rawE-(entry.smoothE??0))*(1-Math.exp(-dt*8));
  const playE=entry.smoothE;
  const isPlayingPart=playE>.06;
  const beatRad=s.beatPhase*Math.PI*2;
  const beatSin=Math.sin(beatRad),beatBounce=Math.max(0,beatSin);
  const halfSin=Math.sin(s.time*(s.bpm/60)*Math.PI);

  // Reset core upper/lower body bones each frame before applying rock stance & IK
  for(const n of ['hips','spine','chest','neck','head','leftUpperArm','leftLowerArm','rightUpperArm','rightLowerArm','leftUpperLeg','leftLowerLeg','rightUpperLeg','rightLowerLeg']){
   const node=b(n);if(node)node.rotation.set(0,0,0);
  }

  // Natural rock-band stance & seated drummer posture
  const hips=b('hips'),spine=b('spine'),chest=b('chest'),neck=b('neck'),head=b('head');
  const lUL=b('leftUpperLeg'),rUL=b('rightUpperLeg'),lLL=b('leftLowerLeg'),rLL=b('rightLowerLeg');
  const lUA=b('leftUpperArm'),rUA=b('rightUpperArm'),lLA=b('leftLowerArm'),rLA=b('rightLowerArm');

  // Natural arms-down base pose in VRM normalized bone space (+Z lowers left arm, -Z lowers right arm!)
  if(lUA)lUA.rotation.z=1.24;
  if(rUA)rUA.rotation.z=-1.24;
  if(lLA)lLA.rotation.y=.18;
  if(rLA)rLA.rotation.y=-.18;

  if(base==='drums'){
   // Seated behind drum kit (negative Z spreads left leg outward, positive Z spreads right leg outward)
   if(hips)hips.position.y=.72;
   if(lUL){lUL.rotation.x=1.25;lUL.rotation.z=-.18;}
   if(rUL){rUL.rotation.x=1.25;rUL.rotation.z=.18;}
   if(lLL)lLL.rotation.x=-1.30;
   if(rLL)rLL.rotation.x=-1.30;
  }else{
   // Wide rock-band standing stance (flip Z sign so legs spread OUTWARD, never crossed!)
   const spread=base==='guitar'||base==='bass'?.14:.08;
   if(lUL)lUL.rotation.z=-spread;
   if(rUL)rUL.rotation.z=spread;
  }

  // Smooth, stylish live motions scaled by Band Style (Metal = aggressive headbang, QWER = bouncy, Acoustic = smooth)
  const styleCfg=BAND_STYLE_CASTS[bandStyle]||BAND_STYLE_CASTS.kband;
  const hb=styleCfg.headbang||1.0,en=styleCfg.energy||1.0;
  if(s.playing&&isPlayingPart){
   if(base==='guitar'){
    const soloMode=!!(tar?.isSolo||soloRole===id);
    if(soloMode){
     // Heroic Guitar Solo rockstar lean-back & passionate sway!
     if(spine){spine.rotation.x=-.11*playE+.05*beatSin*playE;spine.rotation.z=halfSin*.085*playE;spine.rotation.y=Math.sin(s.time*1.3)*.12*playE;}
     if(head){head.rotation.x=-.15*playE+.10*beatSin*playE*hb;}
    }else{
     if(spine){spine.rotation.x=(.09+.04*beatSin)*playE*en;spine.rotation.z=halfSin*.055*playE*en;}
     if(head)head.rotation.x=.11*beatSin*playE*hb;
    }
   }else if(base==='bass'){
    const slow=Math.sin(s.time*(s.bpm/120)*Math.PI+1.9);
    if(spine){spine.rotation.x=-.03*playE*en;spine.rotation.z=-slow*.06*playE*en;}
    if(head)head.rotation.x=.08*beatBounce*playE*hb;
   }else if(base==='drums'){
    if(spine){spine.rotation.x=(.08+.06*beatSin*playE)*en;spine.rotation.y=halfSin*.10*playE*en;}
    if(head)head.rotation.x=.14*beatSin*playE*hb;
   }else if(base==='keys'){
    if(spine){spine.rotation.x=(.06+.04*beatSin*playE)*en;spine.rotation.z=halfSin*.07*playE*en;}
    if(head)head.rotation.x=.10*beatSin*playE*hb;
   }else if(base==='vocal'){
    const vPitch=d.notes?.length?d.notes[0].n:64;
    const highReg=Math.max(0,Math.min(1,(vPitch-69)/11))*playE;
    const sway=Math.sin(s.time*1.35);
    if(spine){
     spine.rotation.x=.04*playE*en-.08*highReg;
     spine.rotation.z=sway*.055*playE*en;
     spine.rotation.y=Math.sin(s.time*.95)*.08*playE;
    }
    if(head){
     head.rotation.x=.05*beatSin*playE*hb-.13*highReg;
     head.rotation.z=sway*.06*playE;
    }
    // Natural expressive left-arm singing gestures (lifts on choruses/belting, sways gently on verses!)
    const gesture=Math.min(1,playE*.85+highReg*.6);
    if(lUA){
     lUA.rotation.z=1.24-.34*gesture-.22*highReg;
     lUA.rotation.x=-.28*gesture-.24*highReg+Math.sin(s.time*2.1)*.08*playE;
     lUA.rotation.y=.18*gesture;
    }
    if(lLA){
     lLA.rotation.y=.18+.62*gesture+.28*highReg;
     lLA.rotation.x=-.15*gesture-.12*highReg+Math.sin(s.time*2.6)*.09*playE;
    }
   }
  }else if(s.playing){
   if(head)head.rotation.x=Math.min(.03,bandE*.04)*beatSin*hb;
  }

  // Band Look-At during Guitar Solo: non-soloing members turn head gently toward the soloing guitarist!
  if(s.playing&&soloRole&&soloRole!==id&&locations[soloRole]&&locations[id]&&head){
   const dx=locations[soloRole][0]-locations[id][0];
   const dz=locations[soloRole][2]-locations[id][2];
   const targetYaw=Math.atan2(dx,dz)-(st.yaw||0);
   const clampedYaw=Math.max(-.48,Math.min(.48,targetYaw));
   head.rotation.y+=clampedYaw*.65;
   if(neck)neck.rotation.y+=clampedYaw*.35;
  }

  entry.root.updateMatrixWorld(true);

  // Solve 2-bone arm IK to reach exact instrument world positions!
  const yaw=st.yaw||0,cy=Math.cos(yaw),sy=Math.sin(yaw);
  const lPole=[cy*.6-sy*.3,-.7,-sy*.6-cy*.3]; // outward-down-back for left elbow
  const rPole=[-cy*.6-sy*.3,-.7,sy*.6-cy*.3]; // outward-down-back for right elbow
  if(tar?.l)solveVrmArmIK(THREE,vrm,'l',tar.l,lPole);
  if(tar?.r)solveVrmArmIK(THREE,vrm,'r',tar.r,rPole);

  // Detailed per-instrument wrist & 5-finger articulation (guitar chords/riffs, bass pluck, piano keys, drum grip, vocal mic)
  const lhPose=tar?.lh||(base==='vocal'&&isPlayingPart?'vocal_express':'relaxed');
  const rhPose=base==='bass'?'bass_pluck':base==='guitar'?'pick':(tar?.rh||'relaxed');
  applyVrmHandArticulation(entry,hum,base,'l',lhPose,d,s,dt,playE,tar);
  applyVrmHandArticulation(entry,hum,base,'r',rhPose,d,s,dt,playE,tar);

  // VRM Expressions: natural blinking + vocal formant/MIDI lip-sync + passionate guitar solo face
  const em=vrm.expressionManager;
  if(em){
   // Blink
   if(entry.blinkT<0){entry.nextBlink-=dt;if(entry.nextBlink<=0){entry.blinkT=0;entry.nextBlink=2.2+Math.random()*3.5;}}
   let bl=0;
   if(entry.blinkT>=0){entry.blinkT+=dt;bl=entry.blinkT<.08?entry.blinkT/.08:entry.blinkT<.12?1:Math.max(0,1-(entry.blinkT-.12)/.14);if(entry.blinkT>.26)entry.blinkT=-1;}
   if(base==='guitar'&&s.playing&&(tar?.isSolo||soloRole===id)&&playE>.35){
    // Passionate solo feel: eyes gently closed/squinting on high bent notes
    em.setValue('blink',Math.max(bl,tar?.vibrato?.68:.35));
    em.setValue('oh',tar?.vibrato?.24:0);
   }else{
    em.setValue('blink',bl);
    if(base==='guitar')em.setValue('oh',0);
   }

   if(base==='vocal'){
    const activeSing=s.playing&&(playE>.05||(d?.notes?.length>0));
    const vPitch=d?.notes?.[0]?.n??64;
    const highBelting=activeSing&&vPitch>=71&&playE>.42;
    if(!activeSing){
     for(const v of ['aa','ih','ou','ee','oh'])em.setValue(v,0);
     em.setValue('happy',0);
    }else if(d?.mouth){
     const eBoost=Math.max(playE,.25);
     em.setValue('aa',Math.min(1,(d.mouth.jawDrop||0)*1.65+eBoost*.25));
     em.setValue('ou',Math.min(1,(d.mouth.lipPucker||0)*1.3));
     em.setValue('oh',Math.min(1,(d.mouth.lipFunneler||0)*1.3));
     em.setValue('ee',Math.min(1,(d.mouth.lipStretcher||0)*1.2));
     em.setValue('ih',Math.min(1,(d.mouth.lipCornerPuller||0)*1.1));
     if(highBelting)em.setValue('blink',Math.max(bl,.42));
     em.setValue('happy',Math.min(.35,playE*.28));
    }else{
     const syl=Math.sin(s.time*12+(vPitch%5)*.8);
     const open=Math.min(1,Math.max(.38,playE*1.05)*(.65+.35*syl));
     const vIdx=(vPitch+Math.floor(s.time*3))%4;
     em.setValue('aa',vIdx===0||vIdx===1?open:open*.35);
     em.setValue('oh',vIdx===2?open*.85:open*.22);
     em.setValue('ee',vIdx===3?open*.75:0);
     em.setValue('ou',vIdx===2?open*.3:0);
     em.setValue('ih',vIdx===3?open*.35:0);
     if(highBelting)em.setValue('blink',Math.max(bl,.42));
     em.setValue('happy',Math.min(.35,playE*.28));
    }
   }
  }
  vrm.update(dt);
 }

 return {
  syncLineup,
  loadCustomVrm,
  setTheme,
  setBandStyle,
  resize(){
   const {width,height}=vp.getBoundingClientRect();
   renderer.setSize(width,height,false);
   camera.aspect=width/height;
   camera.updateProjectionMatrix();
  },
  draw(s,dt){
   const g=camGoal(camSelect.value,s,dt);
   badge.textContent=g.label;
   cameraStep(THREE,camera,g,dt,camSelect.value==='free');
   const soloRole=g.soloRole||null;
   const soloAlpha=set.updateSoloSpotlight?set.updateSoloSpotlight(soloRole,dt):0;
   // Dynamically dim stage lights & shine hero spotlight on soloing guitarist!
   keyL.intensity=baseKeyInt*(1-soloAlpha*.36);
   hemi.intensity=baseHemiInt*(1-soloAlpha*.32);
   soloSpot.intensity=soloAlpha*4.8;
   if(soloRole&&locations[soloRole]){
    const [sx,,sz]=locations[soloRole];
    soloSpot.position.set(sx,350,sz+70);
    soloSpot.target.position.set(sx,105,sz+10);
    soloSpot.target.updateMatrixWorld();
   }
   const bandE=activeIds.reduce((a,k)=>a+(s.roles[k]?.energy||0),0)/Math.max(1,activeIds.length);
   for(const id of activeIds){
    const entry=members[memberKey(id)];
    if(!entry)continue;
    const d=s.roles[id]||{energy:0,note:null,hit:0,notes:[],recent:[],mouth:null};
    const tar=updateAndGetTargets(THREE,set,id,d,s.time,s.beatPhase,dt,s.playing);
    poseVrm(id,entry,tar,d,s,dt,bandE,soloRole);
   }
   renderer.render(scene,camera);
  }
 };
}
