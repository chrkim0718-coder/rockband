// VRM Lite Mode Stage Engine (inspired by kaazu/vrm-piano & sanamiy/mv-maker, MIT)
// Uses @pixiv/three-vrm for lightweight, 60fps VRM 1.0/0.x band performance with 2-bone arm IK & vowel lip-sync.
const THREE_URL='https://esm.sh/three@0.175.0';
const GLTF_URL='https://esm.sh/three@0.175.0/examples/jsm/loaders/GLTFLoader.js';
const VRM_URL='https://esm.sh/@pixiv/three-vrm@3.4.2?deps=three@0.175.0';
const VROID_BASE='https://cdn.jsdelivr.net/gh/madjin/vrm-samples@master/vroid/';
const FALLBACK_VRM_URL='https://cdn.jsdelivr.net/gh/kaazu/vrm-piano@main/models/VRM1_Constraint_Twist_Sample.vrm';

// 5+ distinct, fully-dressed open-source VRoid Studio CC0 / VRM 1.0 avatars (no robot arms, no blank mannequins!)
const ROLE_VRM_URLS={
 vocal:VROID_BASE+'stable/AvatarSample_A.vrm',
 vocal_m:VROID_BASE+'stable/AvatarSample_C.vrm',
 guitar:VROID_BASE+'stable/AvatarSample_B.vrm',
 bass:VROID_BASE+'stable/AvatarSample_C.vrm',
 drums:VROID_BASE+'beta/Sendagaya_Shibu.vrm',
 keys:FALLBACK_VRM_URL,
 guitar2:VROID_BASE+'beta/Vita.vrm',
 brass:VROID_BASE+'beta/Sendagaya_Shino.vrm',
 strings:VROID_BASE+'beta/Vivi.vrm',
 synth:VROID_BASE+'beta/Victoria_Rubin.vrm'
};

let depsPromise=null;
const vrmUrlCache=new Map();

async function loadDeps(){
 if(!depsPromise){
  depsPromise=Promise.all([import(THREE_URL),import(GLTF_URL),import(VRM_URL)]).then(([THREE,{GLTFLoader},VRM])=>({THREE,GLTFLoader,VRM}));
 }
 return depsPromise;
}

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
  onStatus?.('오픈 VRM 아바타 받는 중 · '+label+' (최초 1회 캐시)…');
  let r=await fetch(url);
  if(!r.ok&&url!==FALLBACK_VRM_URL){
   r=await fetch(FALLBACK_VRM_URL);
  }
  if(!r.ok)throw new Error('VRM 다운로드 실패: HTTP '+r.status);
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

export async function createVrmLiteStage({canvas,vp,stageSet,locations,stances,configs,updateAndGetTargets,camGoal,cameraStep,badge,camSelect,themeKey,onStatus}){
 onStatus?.('3D VRM 엔진 모듈 불러오는 중…',12);
 const {THREE,GLTFLoader,VRM}=await loadDeps();
 onStatus?.('3D VRM 무대 초기화 중…',20);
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

 const set=stageSet(THREE,scene);
 const members={}; // key -> { vrm, root, blinkT, nextBlink }
 const customVrmBuffers={}; // roleId -> ArrayBuffer
 let activeIds=[],vocalSex='f',spawning=false;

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
  const storeKey=id==='vocal'?('vocal_'+vocalSex):id;
  if(members[storeKey])return members[storeKey];
  const url=ROLE_VRM_URLS[cfgKey]||ROLE_VRM_URLS[id]||FALLBACK_VRM_URL;
  const startPct=Math.round(22+((idx-1)/total)*74);
  const endPct=Math.round(22+(idx/total)*76);
  onStatus?.('VRM 라이트 밴드 준비 중 · '+idx+'/'+total,startPct);
  const buf=(customVrmBuffers[id]||await fetchVrmBytes(url,idx+'/'+total,txt=>onStatus?.(txt,startPct))).slice(0);
  const entry=await loadVrmFromBuffer(buf,id,cfgKey);
  onStatus?.('VRM 라이트 밴드 준비 중 · '+idx+'/'+total,endPct);
  members[storeKey]=entry;
  if(id==='vocal')members.vocal=entry;
  return entry;
 }

 async function syncLineup(ids,vSex=vocalSex){
  activeIds=[...ids];
  vocalSex=vSex==='m'?'m':'f';
  if(spawning)return;
  const vocalStoreKey='vocal_'+vocalSex;
  const missing=ids.filter(id=>id==='vocal'?!members[vocalStoreKey]:!members[id]);
  if(missing.length){
   spawning=true;
   try{
    for(let i=0;i<missing.length;i++){
     const id=missing[i];
     set.ensureInstrument(id);
     const cfgKey=id==='vocal'?(vocalSex==='m'?'vocal_m':'vocal'):id;
     await spawnVrmMember(id,i+1,missing.length,cfgKey);
    }
   }finally{spawning=false;}
  }
  if(members[vocalStoreKey])members.vocal=members[vocalStoreKey];
  for(const k of Object.keys(members)){
   if(k==='vocal')continue;
   if(k==='vocal_f'||k==='vocal_m'){
    members[k].root.visible=ids.includes('vocal')&&k===vocalStoreKey;
   }else{
    const on=ids.includes(k);
    members[k].root.visible=on;
    set.setInstrumentVisible(k,on);
   }
  }
 }

 // Allow user to replace a band member (or vocalist) with their own .vrm file!
 async function loadCustomVrm(fileList){
  const files=[...fileList];if(!files.length)return;
  const targetsOrder=files.length===1?['vocal']:['vocal','guitar','bass','drums','keys'];
  for(let i=0;i<Math.min(files.length,targetsOrder.length);i++){
   const roleId=targetsOrder[i];
   const buf=await files[i].arrayBuffer();
   customVrmBuffers[roleId]=buf;
   const storeKey=roleId==='vocal'?('vocal_'+vocalSex):roleId;
   if(members[storeKey]){
    scene.remove(members[storeKey].root);
    delete members[storeKey];
   }
   await spawnVrmMember(roleId,i+1,files.length,roleId==='vocal'?(vocalSex==='m'?'vocal_m':'vocal'):roleId);
  }
 }

 function setTheme(k){
  const th=set.applyTheme(k);
  scene.background.set(th.bgA);
  keyL.intensity=th.light==='night'?1.4:th.light==='daylight'?2.5:2.2;
  hemi.intensity=th.light==='night'?.85:1.55;
 }
 setTheme(themeKey||'rehearsal');

 function poseVrm(id,entry,tar,d,s,dt,bandE){
  const {vrm}=entry,hum=vrm.humanoid;if(!hum)return;
  const b=n=>hum.getNormalizedBoneNode(n);
  const st=stances[id]||{yaw:0};
  // Smooth energy to prevent jerky VRM head/hair snapping on rapid MP3 fluctuations
  const rawE=s.playing?(d?.energy||0):0;
  entry.smoothE=(entry.smoothE??0)+(rawE-(entry.smoothE??0))*(1-Math.exp(-dt*6));
  const playE=entry.smoothE;
  const isPlayingPart=playE>.10;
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

  if(id==='drums'){
   // Seated behind drum kit
   if(hips)hips.position.y=.72;
   if(lUL){lUL.rotation.x=1.25;lUL.rotation.z=.22;}
   if(rUL){rUL.rotation.x=1.25;rUL.rotation.z=-.22;}
   if(lLL)lLL.rotation.x=-1.30;
   if(rLL)rLL.rotation.x=-1.30;
  }else{
   // Wide rock-band standing stance
   const spread=id==='guitar'||id==='bass'?.16:.10;
   if(lUL)lUL.rotation.z=spread;
   if(rUL)rUL.rotation.z=-spread;
  }

  // Smooth, stylish live motions (strictly active-only, damped so hair & torso never jitter!)
  if(s.playing&&isPlayingPart){
   if(id==='guitar'){
    if(spine){spine.rotation.x=.09*playE+.04*beatSin*playE;spine.rotation.z=halfSin*.055*playE;}
    if(head)head.rotation.x=.11*beatSin*playE;
   }else if(id==='bass'){
    const slow=Math.sin(s.time*(s.bpm/120)*Math.PI+1.9);
    if(spine){spine.rotation.x=-.03*playE;spine.rotation.z=-slow*.06*playE;}
    if(head)head.rotation.x=.08*beatBounce*playE;
   }else if(id==='drums'){
    if(spine){spine.rotation.x=.08+.06*beatSin*playE;spine.rotation.y=halfSin*.10*playE;}
    if(head)head.rotation.x=.14*beatSin*playE;
   }else if(id==='keys'||id==='synth'){
    if(spine){spine.rotation.x=.06+.04*beatSin*playE;spine.rotation.z=halfSin*.07*playE;}
    if(head)head.rotation.x=.10*beatSin*playE;
   }else if(id==='vocal'){
    const vPitch=d.notes?.length?d.notes[0].n:64;
    const highReg=Math.max(0,Math.min(1,(vPitch-69)/11))*playE;
    if(spine){spine.rotation.x=.03*playE-.07*highReg;spine.rotation.z=Math.sin(s.time*1.2)*.04*playE;}
    if(head)head.rotation.x=.05*beatSin*playE-.11*highReg;
   }
  }else if(s.playing){
   if(head)head.rotation.x=Math.min(.03,bandE*.04)*beatSin;
  }

  entry.root.updateMatrixWorld(true);

  // Solve 2-bone arm IK to reach exact instrument world positions!
  const yaw=st.yaw||0,cy=Math.cos(yaw),sy=Math.sin(yaw);
  const lPole=[cy*.6-sy*.3,-.7,-sy*.6-cy*.3]; // outward-down-back for left elbow
  const rPole=[-cy*.6-sy*.3,-.7,sy*.6-cy*.3]; // outward-down-back for right elbow
  if(tar?.l)solveVrmArmIK(THREE,vrm,'l',tar.l,lPole);
  if(tar?.r)solveVrmArmIK(THREE,vrm,'r',tar.r,rPole);

  // VRM Expressions: natural blinking + vocal formant lip-sync (aa, ih, ou, ee, oh)
  const em=vrm.expressionManager;
  if(em){
   // Blink
   if(entry.blinkT<0){entry.nextBlink-=dt;if(entry.nextBlink<=0){entry.blinkT=0;entry.nextBlink=2.2+Math.random()*3.5;}}
   let bl=0;
   if(entry.blinkT>=0){entry.blinkT+=dt;bl=entry.blinkT<.08?entry.blinkT/.08:entry.blinkT<.12?1:Math.max(0,1-(entry.blinkT-.12)/.14);if(entry.blinkT>.26)entry.blinkT=-1;}
   em.setValue('blink',bl);

   if(id==='vocal'){
    if(!s.playing||playE<=.12){
     for(const v of ['aa','ih','ou','ee','oh'])em.setValue(v,0);
    }else if(d?.mouth){
     em.setValue('aa',Math.min(1,(d.mouth.jawDrop||0)*1.45+playE*.15));
     em.setValue('ou',Math.min(1,(d.mouth.lipPucker||0)*1.2));
     em.setValue('oh',Math.min(1,(d.mouth.lipFunneler||0)*1.2));
     em.setValue('ee',Math.min(1,(d.mouth.lipStretcher||0)*1.1));
     em.setValue('ih',Math.min(1,(d.mouth.lipCornerPuller||0)*1.0));
    }else{
     em.setValue('aa',Math.min(1,playE*.85*(.5+.5*Math.sin(s.time*14))));
     em.setValue('oh',Math.min(1,playE*.35*(.5+.5*Math.cos(s.time*9))));
    }
   }
  }
  vrm.update(dt);
 }

 return {
  syncLineup,
  loadCustomVrm,
  setTheme,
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
   const bandE=activeIds.reduce((a,k)=>a+(s.roles[k]?.energy||0),0)/Math.max(1,activeIds.length);
   for(const id of activeIds){
    const entry=id==='vocal'?members.vocal:members[id];
    if(!entry)continue;
    const d=s.roles[id]||{energy:0,note:null,hit:0,notes:[],recent:[],mouth:null};
    const tar=updateAndGetTargets(THREE,set,id,d,s.time,s.beatPhase,dt,s.playing);
    poseVrm(id,entry,tar,d,s,dt,bandE);
   }
   renderer.render(scene,camera);
  }
 };
}
