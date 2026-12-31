'use strict';
let audioCtx=null,recordDest=null,player=null,score=null,audioMode=null,currentRawAudio=null,loadedName='NEON CIRCUIT',loaded=false,volume=.75;
function getRecordDest(){
 const ctx=resumeAudio();
 if(!ctx)return null;
 if(!recordDest&&ctx.createMediaStreamDestination)recordDest=ctx.createMediaStreamDestination();
 return recordDest;
}
window.riffRecordDest=getRecordDest;
window.riffAudioStream=()=>getRecordDest()?.stream||null;
window.riffSongName=()=>loadedName||'rockband';
const $=id=>document.getElementById(id);

const BASE_ROLES=[
 {id:'keys',name:'KEYBOARDS',ko:'키보드',glyph:'🎹',color:'#b393ff'},
 {id:'drums',name:'DRUMS',ko:'드럼',glyph:'🥁',color:'#e5b866'},
 {id:'vocal',name:'VOCAL',ko:'보컬',glyph:'🎤',color:'#ff7eb6'},
 {id:'guitar',name:'ELECTRIC GUITAR',ko:'일렉 기타',glyph:'🎸',color:'#ff695a'},
 {id:'bass',name:'BASS',ko:'베이스',glyph:'◉',color:'#55a2f6'}
];

const EXTRA_PALETTE={
 guitar:['#ff9466','#ff5e7e','#ffa84c','#ff7452'],
 keys:['#d38cff','#8da4ff','#6ed4c8','#f0c446','#a78bfa','#67e8f9'],
 bass:['#38bdf8','#60a5fa','#2dd4bf']
};
function makeExtraRole(base,num){
 const pal=EXTRA_PALETTE[base]||EXTRA_PALETTE.keys;
 const color=pal[(num-2)%pal.length];
 if(base==='guitar')return {id:'guitar'+num,name:'GUITAR '+num,ko:'기타 '+num,glyph:'🎸',color};
 if(base==='bass')return {id:'bass'+num,name:'BASS '+num,ko:'베이스 '+num,glyph:'◉',color};
 return {id:'keys'+num,name:'KEYBOARD '+num,ko:'키보드 '+num,glyph:'🎹',color};
}

let activeRoles=[...BASE_ROLES];
let partRoleMap=new Map();
let currentVocalSex='f';

// Estimate vocalist gender ('m' vs 'f') from MIDI vocal notes (median < MIDI 65 F4 => male)
function detectMidiVocalSex(parts,map){
 const vNotes=[];
 for(const p of parts){
  if(map.get(p.id)==='vocal')for(const n of p.notes)vNotes.push(n.n);
 }
 if(!vNotes.length)return 'f';
 vNotes.sort((a,b)=>a-b);
 const med=vNotes[Math.floor(vNotes.length/2)];
 return med<65?'m':'f';
}

// Improved vocal gender estimator using center-channel extraction (L+R)/2 + vocal-tract formant ratio + low-passed F0
function detectAudioVocalSex(audioBuffer,isIsolatedVocal=false){
 try{
  const sr=audioBuffer.sampleRate,L=audioBuffer.getChannelData(0),R=audioBuffer.numberOfChannels>1?audioBuffer.getChannelData(1):L,len=L.length;
  const win=2048,minLag=Math.floor(sr/420),maxLag=Math.min(win-1,Math.floor(sr/85));
  // Simple 1-pole low-pass (~340 Hz) to suppress guitar/cymbal/synth upper harmonics when finding vocal F0
  const alpha=1-Math.exp(-2*Math.PI*340/sr);
  const f0s=[];
  let maleBandE=0,femaleBandE=0;
  const lp=new Float32Array(win);
  for(let k=0;k<16;k++){
   const start=Math.floor(len*(.16+k*.044));
   if(start+win>=len)break;
   let rms=0,y=0;
   for(let i=0;i<win;i++){
    const m=(L[start+i]+R[start+i])*.5;
    rms+=m*m;
    y+=alpha*(m-y);
    lp[i]=y;
   }
   if(Math.sqrt(rms/win)<.02)continue;
   // Autocorrelation on low-passed center channel (prefer lowest strong fundamental, not 2nd harmonic)
   let maxC=0;const corrs=[];
   for(let lag=minLag;lag<=maxLag;lag+=2){
    let c=0;
    for(let i=0;i<win-lag;i+=2)c+=lp[i]*lp[i+lag];
    corrs.push([lag,c]);
    if(c>maxC)maxC=c;
   }
   // Pick the LONGEST lag (lowest fundamental Hz) that reaches >= 82% of peak correlation -> avoids octave-doubling error!
   let chosenLag=0;
   for(let i=corrs.length-1;i>=0;i--){
    if(corrs[i][1]>=maxC*.82){chosenLag=corrs[i][0];break;}
   }
   if(chosenLag>0){
    const hz=sr/chosenLag;
    f0s.push(hz);
    if(hz<215)maleBandE+=1;else femaleBandE+=1;
   }
  }
  if(!f0s.length)return 'f';
  f0s.sort((a,b)=>a-b);
  const medHz=f0s[Math.floor(f0s.length/2)];
  // Korean rock male tenors (e.g. 신해철) sit around 150-220Hz; female vocals typically > 225Hz
  const thresh=isIsolatedVocal?215:230;
  return (medHz<thresh||maleBandE>femaleBandE)?'m':'f';
 }catch{return 'f';}
}

function resolvedVocalSex(detected){
 const sel=$('vocalGender')?.value||'auto';
 return sel==='m'||sel==='f'?sel:detected;
}

function resumeAudio(){try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();return audioCtx}catch{return null}}

// -------------------- Human Studio Acoustic Formant Lip-Sync (adapted from human-studio-community/src/mouth.js, MPL-2.0) --------------------
function createFormantListener(){
 const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v));
 const smooth=v=>{v=clamp(v);return v*v*(3-2*v);};
 let level=0,peak=.2,front=0,mean=null,spread=6,hiss=0,shut=0;
 return (floatBins,hz,dt=1/60)=>{
  const band=(a,b)=>{
   let s=0,n=0;
   const lo=Math.max(1,Math.round(a/hz)),hi=Math.min(floatBins.length-1,Math.floor(b/hz));
   for(let i=lo;i<=hi;i++,n++)s+=10**(floatBins[i]/10);
   return 10*Math.log10(s/(n||1)+1e-12);
  };
  const voice=band(250,3400),low=band(300,950),high=band(1500,2900),sBand=band(4200,8000);
  const next=clamp((voice+72)/38);
  const k=r=>1-Math.exp(-dt/r);
  level+=(next-level)*k(next>level?.018:.05);
  peak=Math.max(level,peak-dt*.35);
  if(next>.15){
   const d=high-low;
   mean??=d;mean+=(d-mean)*k(2.5);
   spread+=(Math.abs(d-mean)*1.6-spread)*k(3);
   front+=(clamp((d-mean)/Math.max(3,spread),-1,1)-front)*k(.05);
  }
  hiss+=(clamp((sBand-Math.max(low,high)+2)/8)*(next>.08?1:0)-hiss)*k(.025);
  shut+=((level<.45*peak&&peak>.3?1:0)-shut)*k(.03);

  const o=smooth(level/.75)*(1-hiss);
  const r=Math.max(0,-front),i=Math.max(0,front);
  const A=o*(1-.75*r-.7*i)*(1-shut);
  const O=o*r*.55*(1-shut),U=o*r*.4*(1-shut);
  const E=o*i*.5*(1-shut),I=o*i*.35*(1-shut);
  const S=hiss*.9*(1-shut);

  // Map A/E/I/O/U/S/P vowel & consonant formants directly to Human Lab ARKit/FACS blendshapes
  return {
   level,
   expr:{
    jawDrop:clamp(A*.58+E*.36+O*.34+I*.12+U*.08+S*.04),
    lipFunneler:clamp(O*.52+U*.32),
    lipPucker:clamp(U*.55+O*.32),
    lipStretcher:clamp(E*.42+I*.48+S*.25),
    lipCornerPuller:clamp(I*.32+E*.12),
    upperLipRaiser:clamp(A*.24+E*.08),
    lowerLipDepressor:clamp(A*.30+E*.24+O*.15),
    lipPressor:clamp(shut*.45),
    innerBrowRaiser:clamp(level*.22),
    outerBrowRaiser:clamp(level*.18)
   }
  };
 };
}

// -------------------- 12-Semitone Chroma Chord Detector & Real Guitar Chord Voicings --------------------
const NOTE_NAMES=['C','C#','D','Eb','E','F','F#','G','Ab','A','Bb','B'];
const CHORD_TEMPLATES=[];
for(let r=0;r<12;r++){
 const mk=(ivs,q)=>{const v=new Float32Array(12);for(const [iv,w] of ivs)v[(r+iv)%12]=w;return {root:r,quality:q,name:NOTE_NAMES[r]+(q==='min'?'m':q==='5'?'5':''),vec:v};};
 CHORD_TEMPLATES.push(mk([[0,1.25],[4,1.0],[7,.95]],'maj'));
 CHORD_TEMPLATES.push(mk([[0,1.25],[3,1.0],[7,.95]],'min'));
 CHORD_TEMPLATES.push(mk([[0,1.3],[7,1.05]],'5'));
}

// Standard real guitar chord dictionary: exact fret position, 6-string voicing, and Human Lab finger pose!
function guitarChordInfo(root,quality){
 const name=NOTE_NAMES[root]+(quality==='min'?'m':quality==='5'?'5':'');
 // Open chords (first position)
 if(quality==='maj'){
  if(root===0)return {name,root,quality,fret:1.5,form:'chord_open_c',notes:[48,52,55,60,64]}; // C
  if(root===7)return {name,root,quality,fret:2.5,form:'chord_open_g',notes:[43,47,50,55,59,67]}; // G
  if(root===2)return {name,root,quality,fret:2.3,form:'chord_open_g',notes:[50,57,62,66]}; // D
  if(root===9)return {name,root,quality,fret:2.0,form:'chord_open_em',notes:[45,52,57,61,64]}; // A
  if(root===4)return {name,root,quality,fret:1.5,form:'chord_open_c',notes:[40,47,52,56,59,64]}; // E
  // E-shape Major Barre chord (F=1F, F#=2F, Ab=4F, Bb=6F, B=7F, C#=9F, Eb=11F)
  const f=((root-4)+12)%12||12;
  return {name,root,quality,fret:f,form:'chord_barre_maj',notes:[40+f,47+f,52+f,56+f,59+f]};
 }
 if(quality==='min'){
  if(root===4)return {name,root,quality,fret:2.0,form:'chord_open_em',notes:[40,47,52,55,59,64]}; // Em
  if(root===9)return {name,root,quality,fret:1.5,form:'chord_open_c',notes:[45,52,57,60,64]}; // Am
  if(root===2)return {name,root,quality,fret:2.0,form:'chord_open_c',notes:[50,57,62,65]}; // Dm
  const f=((root-4)+12)%12||12;
  return {name,root,quality,fret:f,form:'chord_barre_min',notes:[40+f,47+f,52+f,55+f,59+f]};
 }
 // Power chord (5th) on 6th or 5th string
 const f6=((root-4)+12)%12;
 const f=f6<=9?f6:((root-9)+12)%12;
 const base=f6<=9?40+f:45+f;
 return {name,root,quality:'5',fret:Math.max(1,f),form:'chord_power',notes:[base,base+7,base+12]};
}

function createChromaDetector(){
 const smooth=new Float32Array(12);
 let current=null,holdTimer=0,candidate=null,candCount=0;
 function match(chroma,dt){
  let sum=0;for(let i=0;i<12;i++)sum+=chroma[i];
  if(sum<.06)return current;
  const k=1-Math.exp(-dt*9);
  for(let i=0;i<12;i++)smooth[i]+=(chroma[i]/sum-smooth[i])*k;
  let best=null,bestScore=-1;
  for(const tpl of CHORD_TEMPLATES){
   let dot=0,normT=0;
   for(let i=0;i<12;i++){dot+=smooth[i]*tpl.vec[i];normT+=tpl.vec[i]*tpl.vec[i];}
   const score=dot/Math.sqrt(normT);
   if(score>bestScore){bestScore=score;best=tpl;}
  }
  if(!best||bestScore<.22)return current;
  holdTimer=Math.max(0,holdTimer-dt);
  if(!current){current=guitarChordInfo(best.root,best.quality);holdTimer=.22;return current;}
  if(best.name===current.name){candCount=0;return current;}
  if(candidate===best.name)candCount++;else{candidate=best.name;candCount=1;}
  if(candCount>=3&&holdTimer<=0){
   current=guitarChordInfo(best.root,best.quality);
   holdTimer=.24;candCount=0;
  }
  return current;
 }
 function fromSpectrum(u8,binHz,dt,loHz=85,hiHz=2200){
  const chroma=new Float32Array(12);
  const a=Math.max(1,Math.floor(loHz/binHz)),b=Math.min(u8.length-1,Math.ceil(hiHz/binHz));
  for(let i=a;i<=b;i++){
   const v=u8[i]/255;if(v<.08)continue;
   const hz=i*binHz;
   const midi=69+12*Math.log2(hz/440);
   const pc=((Math.round(midi)%12)+12)%12;
   chroma[pc]+=v*v;
  }
  return match(chroma,dt);
 }
 function fromNotes(noteList,bassRoot,dt){
  const chroma=new Float32Array(12);
  for(const n of noteList)chroma[((n%12)+12)%12]+=1;
  if(bassRoot!=null)chroma[((bassRoot%12)+12)%12]+=1.35;
  return match(chroma,dt);
 }
 return {fromSpectrum,fromNotes};
}

let midiChroma=createChromaDetector();

function classifyParts(parts){
 const map=new Map(),vocalParts=[],guitarParts=[],bassParts=[],keyParts=[];
 const isVocalName=s=>/vocal|voice|sing|melody|lyric|choir|vox|lead\s*mel|보컬|노래|멜로디|가창/i.test(s||'');
 const isGuitarName=s=>/guitar|gtr|기타/i.test(s||'');
 const isBassName=s=>/bass|베이스/i.test(s||'');

 for(const p of parts){
  if(p.drums){map.set(p.id,'drums');continue;}
  const pr=p.program,nm=p.name||'';
  if(isVocalName(nm)||(pr>=52&&pr<=54)||pr===85)vocalParts.push(p);
  else if((pr>=32&&pr<=39)||isBassName(nm))bassParts.push(p);
  else if((pr>=24&&pr<=31)||isGuitarName(nm))guitarParts.push(p);
  else keyParts.push(p);
 }

 // If MIDI has no explicit vocal track, promote the most vocal-like monophonic melody track so the vocalist sings!
 if(!vocalParts.length){
  const pool=[...keyParts,...guitarParts];
  if(pool.length>=2){
   let best=null,bestScore=-1;
   for(const p of pool){
    if(p.notes.length<12)continue;
    const pitches=p.notes.map(n=>n.n).sort((a,b)=>a-b);
    const med=pitches[Math.floor(pitches.length/2)];
    if(med<54||med>84)continue;
    // Measure monophony (ratio of unique onset times to total notes; 1.0 = pure single-line melody)
    let soloOnsets=0,prevT=-1;
    for(const n of p.notes){if(n.time-prevT>.03){soloOnsets++;prevT=n.time;}}
    const mono=soloOnsets/Math.max(1,p.notes.length);
    if(mono<.72)continue;
    // Prefer lead/wind/synth-lead/melodic programs (56-87) or vocal-range monophonic lines
    const prBonus=(p.program>=56&&p.program<=87)?2.0:(p.program<=7?1.2:0.8);
    const pitchFit=1-Math.abs(med-68)/22;
    const score=mono*2.5+prBonus+pitchFit+Math.min(1,p.notes.length/120);
    if(score>bestScore){bestScore=score;best=p;}
   }
   if(best){
    vocalParts.push(best);
    const ki=keyParts.indexOf(best);if(ki>=0)keyParts.splice(ki,1);
    const gi=guitarParts.indexOf(best);if(gi>=0)guitarParts.splice(gi,1);
   }
  }
 }

 for(const p of vocalParts)map.set(p.id,'vocal');

 const MAX_STAGE_MEMBERS=12;
 const extras=[];
 const assignGroup=(list,baseId)=>{
  list.sort((a,b)=>b.notes.length-a.notes.length);
  list.forEach((p,i)=>{
   if(i===0){map.set(p.id,baseId);return;}
   if(BASE_ROLES.length+extras.length<MAX_STAGE_MEMBERS){
    const role=makeExtraRole(baseId,i+1);
    extras.push(role);
    map.set(p.id,role.id);
   }else{
    const sameExtras=extras.filter(r=>r.id.startsWith(baseId));
    map.set(p.id,sameExtras.length?sameExtras[(i-1)%sameExtras.length].id:baseId);
   }
  });
 };

 assignGroup(guitarParts,'guitar');
 assignGroup(keyParts,'keys');
 assignGroup(bassParts,'bass');

 const roles=[...BASE_ROLES,...extras];
 return {roles,map};
}

const L=(ko,en)=>window.riffI18n?window.riffI18n.L(ko,en):ko;
const roleLabel=r=>window.riffI18n?.isEn?r.name:r.ko;

function updateCameraOptions(roles){
 const sel=$('camera');if(!sel)return;
 const prev=sel.value;
 const opts=[['auto',L('자동 카메라','Auto Camera')],['free',L('자유 시점','Free Cam')],['wide',L('전체 무대','Wide Stage')],...roles.map(r=>[r.id,L(r.ko+' 클로즈업',r.name+' Close-Up')])];
 sel.replaceChildren(...opts.map(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o;}));
 sel.value=opts.some(([v])=>v===prev)?prev:'auto';
}

function error(msg){$('error').textContent=msg}
function format(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}

function setStemButtonVisible(show){
 const btn=$('stemBtn');if(!btn)return;
 btn.hidden=!show;
 btn.disabled=false;
 btn.textContent=window.DemucsBridge?.supported()?L('✨ AI 6-Stem 분리 (WebGPU)','✨ AI 6-Stem Split (WebGPU)'):L('✨ AI 6-Stem 분리 (WebGPU 미지원)','✨ AI 6-Stem Split (No WebGPU)');
}

function renderInstrumentCards(roles,subtitleFn,mixerCtrl=null){
 const row=$('instruments');
 row.style.gridTemplateColumns=roles.length<=5?'repeat('+roles.length+',1fr)':'repeat(auto-fit,minmax(175px,1fr))';
 row.replaceChildren(...roles.map(r=>{
  const p=document.createElement('div');
  p.className='part';p.style.setProperty('--color',r.color);
  p.innerHTML='<span class="glyph">'+r.glyph+'</span><div class="data"><b>'+r.name+'</b><small>'+subtitleFn(r)+'</small><div class="meter"><span id="meter-'+r.id+'"></span></div></div>';
  if(mixerCtrl){
   const mix=document.createElement('div');mix.className='mixer';
   const sBtn=document.createElement('button');sBtn.textContent='S';sBtn.title=L('솔로 (이 악기만 듣기)','Solo (listen only to this part)');
   const mBtn=document.createElement('button');mBtn.textContent='M';mBtn.title=L('음소거','Mute');
   const vol=document.createElement('input');vol.type='range';vol.min='0';vol.max='100';vol.value='100';vol.ariaLabel=L(r.ko+' 볼륨',r.name+' volume');
   const syncButtons=()=>{
    sBtn.classList.toggle('on',mixerCtrl.isSolo(r.id));
    mBtn.classList.toggle('on',mixerCtrl.isMuted(r.id));
   };
   sBtn.onclick=()=>{mixerCtrl.toggleSolo(r.id);document.querySelectorAll('.part .mixer').forEach(el=>el._sync?.());};
   mBtn.onclick=()=>{mixerCtrl.toggleMute(r.id);syncButtons();};
   vol.oninput=()=>{mixerCtrl.setGain(r.id,+vol.value/100);};
   mix._sync=syncButtons;
   mix.append(sBtn,mBtn,vol);
   p.querySelector('.data').appendChild(mix);
  }
  return p;
 }));
}

function setScore(buffer,name){
 const parsed=parseMidi(buffer),c=parsed.concert;
 if(!c.parts.length||!c.duration)throw Error(L('연주할 음표가 없습니다.','No playable notes found.'));
 player?.dispose();audioMode=null;currentRawAudio=null;score=parsed;loadedName=name;
 setStemButtonVisible(false);
 player=concertPlayer(c,{volume:()=>volume,backingMix:true});
 loaded=true;player.setRate(+$('rate').value);

 const analysis=classifyParts(c.parts);
 activeRoles=analysis.roles;partRoleMap=analysis.map;window.riffRoles=activeRoles;
 currentVocalSex=resolvedVocalSex(detectMidiVocalSex(c.parts,partRoleMap));
 const extraCount=activeRoles.length-BASE_ROLES.length;
 const bandLabel=extraCount>0?L(activeRoles.length+'인조 자동 확장',activeRoles.length+'-Piece Auto Expanded'):L(activeRoles.length+'인조 밴드',activeRoles.length+'-Piece Band');
 const vSexTag=currentVocalSex==='m'?L('보컬(남)','Vocal (M)'):L('보컬(여)','Vocal (F)');
 $('songTitle').textContent=name;
 $('songInfo').textContent=bandLabel+' · '+vSexTag+' · '+c.parts.length+L(' 파트 · ',' parts · ')+Math.round(60e6/parsed.tempo[0].us)+' BPM · '+c.noteCount+L(' 음표',' notes');
 $('play').disabled=false;if($('playRecord'))$('playRecord').disabled=false;

 renderInstrumentCards(activeRoles,r=>{
  const n=c.parts.filter(x=>partRoleMap.get(x.id)===r.id);
  return roleLabel(r)+' · '+n.length+L(' 파트',' parts');
 });
 updateCameraOptions(activeRoles);
 window.dispatchEvent(new CustomEvent('riff-lineup',{detail:{roleIds:activeRoles.map(r=>r.id),vocalSex:currentVocalSex}}));
 error('');updateUI();
}

// -------------------- Single MP3 / Audio Real-Time Band Analyzer (with Mid/Side Vocal vs Stereo Instrument Separation) --------------------
function createAudioBandPlayer(audioBuffer){
 let offset=0,startedAt=0,rate=1,playing=false,finished=false,source=null,gain=null,analyser=null,sideAnalyser=null;
 const dur=audioBuffer.duration,fftSize=2048;
 let freqData=null,sideData=null,floatData=null,prevBins=null;
 const recentDrums=[],formant=createFormantListener(),chromaDet=createChromaDetector();
 let estBpm=118,lastKickAt=-1,beatAcc=0,lastSampleAt=0,vocSmooth=0;

 function stopNode(){if(source){try{source.onended=null;source.stop();source.disconnect();}catch{}source=null;}}
 function state(){
  const t=playing?Math.min(dur,offset+Math.max(0,(audioCtx?.currentTime||0)-startedAt)*rate):offset;
  if(playing&&t>=dur){playing=false;finished=true;offset=dur;stopNode();}
  return {playing,preparing:false,finished,time:t};
 }
 function setVolume(){if(gain&&audioCtx)gain.gain.setTargetAtTime(Math.max(0,Math.min(1.5,volume)),audioCtx.currentTime,.03);}
 async function play(){
  if(playing){pause();return;}
  if(finished||offset>=dur){offset=0;finished=false;}
  const ctx=resumeAudio();if(!ctx)throw Error('오디오를 사용할 수 없습니다.');
  if(!gain){
   gain=ctx.createGain();gain.gain.value=volume;
   gain.connect(ctx.destination);
   const rec=getRecordDest();if(rec)gain.connect(rec);
   // Pre-fader analysers so turning down the volume slider never kills vocal/instrument detection!
   analyser=ctx.createAnalyser();analyser.fftSize=fftSize;analyser.smoothingTimeConstant=.72;
   const split=ctx.createChannelSplitter(2),inv=ctx.createGain();inv.gain.value=-1;
   sideAnalyser=ctx.createAnalyser();sideAnalyser.fftSize=fftSize;sideAnalyser.smoothingTimeConstant=.72;
   split.connect(sideAnalyser,0);split.connect(inv,1);inv.connect(sideAnalyser);
   analyser._split=split;
   freqData=new Uint8Array(analyser.frequencyBinCount);
   sideData=new Uint8Array(sideAnalyser.frequencyBinCount);
   floatData=new Float32Array(analyser.frequencyBinCount);
   prevBins=new Float32Array(analyser.frequencyBinCount);
  }
  stopNode();
  source=ctx.createBufferSource();source.buffer=audioBuffer;source.playbackRate.value=rate;
  source.connect(gain);
  source.connect(analyser);
  source.connect(analyser._split);
  startedAt=ctx.currentTime;source.start(startedAt,offset);playing=true;finished=false;setVolume();
 }
 function pause(){offset=state().time;playing=false;stopNode();}
 function seek(t){const was=playing;pause();offset=Math.max(0,Math.min(dur,t));finished=false;if(was)play();}
 function setRate(r){const was=playing;pause();rate=r;if(was)play();}
 function dispose(){pause();try{gain?.disconnect();analyser?.disconnect();sideAnalyser?.disconnect();}catch{}}

 function analyzeRoles(t){
  const roles={};
  for(const r of activeRoles)roles[r.id]={energy:0,note:null,hit:0,notes:[],recent:[],mouth:null};
  if(!playing||!analyser||!freqData)return {roles,bpm:estBpm,beatPhase:(t*estBpm/60)%1};

  analyser.getByteFrequencyData(freqData);
  sideAnalyser?.getByteFrequencyData(sideData);
  analyser.getFloatFrequencyData(floatData);
  const sr=audioCtx.sampleRate,binHz=sr/fftSize;
  const dt=Math.max(.008,Math.min(.1,t-lastSampleAt));lastSampleAt=t;

  const band=(arr,lo,hi,withFlux=false)=>{
   const a=Math.max(1,Math.floor(lo/binHz)),b=Math.min(arr.length-1,Math.ceil(hi/binHz));
   let sum=0,flux=0,peakVal=0,peakBin=a;
   for(let i=a;i<=b;i++){const v=arr[i]/255;sum+=v;if(v>peakVal){peakVal=v;peakBin=i;}if(withFlux){const d=v-prevBins[i];if(d>0)flux+=d;}}
   return {avg:sum/Math.max(1,b-a+1),flux:flux/Math.max(1,b-a+1),peakVal,peakHz:peakBin*binHz};
  };
  const sub=band(freqData,35,115,true),bassB=band(freqData,50,180,true),snareB=band(freqData,180,380,true);
  const gtrB=band(freqData,260,1800,true),vocMid=band(freqData,340,2600,true),vocSide=band(sideData,340,2600,false);
  const keyB=band(freqData,240,4200,true),hiB=band(freqData,6500,13500,true);
  for(let i=0;i<freqData.length;i++)prevBins[i]=freqData[i]/255;
  const hzToMidi=(hz,lo,hi)=>hz>20?Math.max(lo,Math.min(hi,Math.round(69+12*Math.log2(hz/440)))):Math.round((lo+hi)/2);

  // 1. Drums: STRICT percussive transient gate only (silent during synth/guitar intros!)
  if(sub.flux>.062&&sub.avg>.34){
   recentDrums.push({n:36,time:t,duration:.14,velocity:115});
   if(lastKickAt>0&&t-lastKickAt>.26&&t-lastKickAt<1.1){const inst=60/(t-lastKickAt);if(inst>=65&&inst<=185)estBpm=estBpm*.88+inst*.12;}
   lastKickAt=t;
  }
  if(snareB.flux>.058&&snareB.avg>.28)recentDrums.push({n:38,time:t,duration:.15,velocity:110});
  if(hiB.flux>.045&&hiB.avg>.15)recentDrums.push({n:hiB.avg>.34?49:hiB.flux>.08?46:42,time:t,duration:.12,velocity:95});
  while(recentDrums.length&&t-recentDrums[0].time>.24)recentDrums.shift();
  for(const ev of recentDrums){
   const age=t-ev.time,hit=Math.max(0,1-age/.22);
   roles.drums.recent.push({...ev,age,hit});roles.drums.notes.push({...ev,age,hit});
   roles.drums.energy=Math.max(roles.drums.energy,hit);roles.drums.note=ev;roles.drums.hit=Math.max(roles.drums.hit,hit);
  }

  // 2. Bass: requires clear low-end energy (doesn't trigger on light high synth intros)
  const bNote=hzToMidi(bassB.peakHz,28,55),bE=bassB.avg>.28?Math.min(1,(bassB.avg-.22)*1.6):0;
  if(bE>.08){const ev={n:bNote,time:t,duration:.2,velocity:100,age:0,hit:Math.min(1,bassB.flux*8+.2)};roles.bass.notes.push(ev);roles.bass.note=ev;roles.bass.hit=ev.hit;roles.bass.energy=bE;}

  // 3. 12-semitone Chroma chord detection
  const chord=chromaDet.fromSpectrum(freqData,binHz,dt,82,2200);

  // 4. Electric Guitar: active when mid-range has guitar crunch/density (higher threshold so clean solo keys don't trigger guitar)
  const gE=(gtrB.avg>.26&&gtrB.flux>.014)||gtrB.avg>.36?Math.min(1,(gtrB.avg-.20)*1.7):0;
  if(gE>.08){
   const hit=Math.min(1,gtrB.flux*10+.22);
   const notesToPlay=chord?chord.notes:[hzToMidi(gtrB.peakHz,40,76)];
   for(const p of notesToPlay)roles.guitar.notes.push({n:p,time:t,duration:.22,velocity:100,age:0,hit});
   roles.guitar.note=roles.guitar.notes[0];roles.guitar.hit=hit;roles.guitar.energy=gE;
   if(chord)roles.guitar.chord=chord;
  }

  // 5. Vocal: balanced Mid/Side + formant gate (stays closed in STANDBY & quiet intros, opens cleanly when singing!)
  const fm=formant(floatData,binHz,dt);
  const centerRatio=vocMid.avg/(vocSide.avg+.03);
  const vocRaw=(vocMid.avg>.11&&centerRatio>.75&&fm.level>.14)?Math.min(1,Math.max(fm.level*.95,(vocMid.avg-.09)*2.5)):0;
  vocSmooth+=(vocRaw-vocSmooth)*(1-Math.exp(-dt*(vocRaw>vocSmooth?12:16)));
  if(vocSmooth>.07){
   roles.vocal.mouth=fm.expr;
   const vNote=hzToMidi(vocMid.peakHz,55,81);
   const ev={n:vNote,time:t,duration:.2,velocity:105,age:0,hit:Math.min(1,vocMid.flux*9+.25)};
   roles.vocal.notes.push(ev);roles.vocal.note=ev;roles.vocal.hit=ev.hit;roles.vocal.energy=vocSmooth;
  }

  // 6. Keyboards / Synth
  const kE=keyB.avg>.15?Math.min(1,(keyB.avg-.12)*1.7):0;
  if(kE>.08){
   const hit=Math.min(1,keyB.flux*9+.2);
   const kNotes=chord?[48+chord.root,60+chord.root,60+chord.root+(chord.quality==='min'?3:4),67+chord.root]:[hzToMidi(keyB.peakHz,48,79)];
   for(const p of kNotes)roles.keys.notes.push({n:Math.min(92,p),time:t,duration:.22,velocity:94,age:0,hit});
   roles.keys.note=roles.keys.notes[1]||roles.keys.notes[0];roles.keys.hit=hit;roles.keys.energy=kE;
  }

  beatAcc=(beatAcc+dt*(estBpm/60))%1;
  return {roles,chord,bpm:estBpm,beatPhase:beatAcc};
 }
 return {play,pause,seek,setRate,setVolume,state,analyzeRoles,duration:dur,dispose};
}

// -------------------- Multi-Stem 1:1 Isolated Player (Demucs-RS 6-Stem or User Stems) + Solo/Mute/Volume Mixer --------------------
function createMultiStemPlayer(stemBuffers){
 // stemBuffers: { vocal, drums, bass, guitar, keys, other? }
 let offset=0,startedAt=0,rate=1,playing=false,finished=false,masterGain=null;
 const stemKeys=Object.keys(stemBuffers);
 const dur=Math.max(...stemKeys.map(k=>stemBuffers[k].duration));
 const fftSize=2048;
 const nodes={},sources={};
 const mixerState={};
 for(const k of stemKeys)mixerState[k]={gain:1,muted:false,solo:false};
 const recentDrums=[],formant=createFormantListener(),chromaDet=createChromaDetector();
 let estBpm=118,lastKickAt=-1,beatAcc=0,lastSampleAt=0;

 function effectiveGain(k){
  const anySolo=stemKeys.some(x=>mixerState[x].solo);
  if(mixerState[k].muted)return 0;
  if(anySolo&&!mixerState[k].solo)return 0;
  return mixerState[k].gain;
 }
 function applyMixer(){
  if(!audioCtx)return;
  for(const k of stemKeys){
   if(nodes[k])nodes[k].gain.gain.setTargetAtTime(effectiveGain(k),audioCtx.currentTime,.02);
  }
 }
 const mixerCtrl={
  isSolo:id=>!!mixerState[id]?.solo,
  isMuted:id=>!!mixerState[id]?.muted,
  toggleSolo(id){if(!mixerState[id])return;mixerState[id].solo=!mixerState[id].solo;applyMixer();},
  toggleMute(id){if(!mixerState[id])return;mixerState[id].muted=!mixerState[id].muted;applyMixer();},
  setGain(id,v){if(!mixerState[id])return;mixerState[id].gain=Math.max(0,Math.min(1.5,v));applyMixer();}
 };

 function stopSources(){
  for(const k of Object.keys(sources)){
   try{sources[k].stop();sources[k].disconnect();}catch{}
   delete sources[k];
  }
 }
 function state(){
  const t=playing?Math.min(dur,offset+Math.max(0,(audioCtx?.currentTime||0)-startedAt)*rate):offset;
  if(playing&&t>=dur){playing=false;finished=true;offset=dur;stopSources();}
  return {playing,preparing:false,finished,time:t};
 }
 function setVolume(){if(masterGain&&audioCtx)masterGain.gain.setTargetAtTime(Math.max(0,Math.min(1.5,volume)),audioCtx.currentTime,.03);}

 async function play(){
  if(playing){pause();return;}
  if(finished||offset>=dur){offset=0;finished=false;}
  const ctx=resumeAudio();if(!ctx)throw Error('오디오를 사용할 수 없습니다.');
  if(!masterGain){
   masterGain=ctx.createGain();masterGain.gain.value=volume;masterGain.connect(ctx.destination);
   const rec=getRecordDest();if(rec)masterGain.connect(rec);
   for(const k of stemKeys){
    const g=ctx.createGain(),an=ctx.createAnalyser();
    an.fftSize=fftSize;an.smoothingTimeConstant=.68;
    // Connect analyser BEFORE gain? Wait: if muted, we still want mute to silence audio, and analyser after gain reflects what's heard (or before gain keeps member playing). Connect analyser -> gain -> master so muted stems still visually play if desired, OR gain -> analyser -> master. Better: source -> analyser -> gain -> master so Mute silences audio while member keeps playing cleanly!
    an.connect(g).connect(masterGain);
    nodes[k]={gain:g,analyser:an,u8:new Uint8Array(an.frequencyBinCount),f32:new Float32Array(an.frequencyBinCount),prev:new Float32Array(an.frequencyBinCount)};
   }
  }
  stopSources();
  startedAt=ctx.currentTime+.04;
  for(const k of stemKeys){
   const s=ctx.createBufferSource();
   s.buffer=stemBuffers[k];s.playbackRate.value=rate;
   s.connect(nodes[k].analyser);
   s.start(startedAt,offset);
   sources[k]=s;
  }
  playing=true;finished=false;setVolume();applyMixer();
 }
 function pause(){offset=state().time;playing=false;stopSources();}
 function seek(t){const was=playing;pause();offset=Math.max(0,Math.min(dur,t));finished=false;if(was)play();}
 function setRate(r){const was=playing;pause();rate=r;if(was)play();}
 function dispose(){pause();for(const k of Object.keys(nodes)){try{nodes[k].analyser.disconnect();nodes[k].gain.disconnect();}catch{}}try{masterGain?.disconnect();}catch{}}

 function analyzeRoles(t){
  const roles={};
  for(const r of activeRoles)roles[r.id]={energy:0,note:null,hit:0,notes:[],recent:[],mouth:null};
  if(!playing||!masterGain)return {roles,bpm:estBpm,beatPhase:(t*estBpm/60)%1};
  const sr=audioCtx.sampleRate,binHz=sr/fftSize;
  const dt=Math.max(.008,Math.min(.1,t-lastSampleAt));lastSampleAt=t;
  const hzToMidi=(hz,lo,hi)=>hz>20?Math.max(lo,Math.min(hi,Math.round(69+12*Math.log2(hz/440)))):Math.round((lo+hi)/2);

  function readBand(node,lo,hi){
   const a=Math.max(1,Math.floor(lo/binHz)),b=Math.min(node.u8.length-1,Math.ceil(hi/binHz));
   let sum=0,flux=0,peakVal=0,peakBin=a;
   for(let i=a;i<=b;i++){const v=node.u8[i]/255;sum+=v;if(v>peakVal){peakVal=v;peakBin=i;}const d=v-node.prev[i];if(d>0)flux+=d;}
   return {avg:sum/Math.max(1,b-a+1),flux:flux/Math.max(1,b-a+1),peakVal,peakHz:peakBin*binHz};
  }
  for(const k of stemKeys){
   const n=nodes[k];
   n.analyser.getByteFrequencyData(n.u8);
   if(k==='vocal')n.analyser.getFloatFrequencyData(n.f32);
  }

  // 1. Isolated VOCAL stem -> exact Human Studio formant lip-sync ONLY when actually singing!
  if(nodes.vocal){
   const n=nodes.vocal,vb=readBand(n,220,3400);
   if(vb.avg>.032){
    const fm=formant(n.f32,binHz,dt);
    const vE=Math.max(fm.level,Math.min(1,(vb.avg-.025)*2.8));
    if(vE>.07){
     roles.vocal.mouth=fm.expr;
     const ev={n:hzToMidi(vb.peakHz,54,84),time:t,duration:.2,velocity:105,age:0,hit:Math.min(1,vb.flux*10+.25)};
     roles.vocal.notes.push(ev);roles.vocal.note=ev;roles.vocal.hit=ev.hit;roles.vocal.energy=vE;
    }
   }
  }

  // 2. Isolated DRUMS stem -> pure kick / snare / hi-hat / crash onset detection
  if(nodes.drums){
   const n=nodes.drums,sub=readBand(n,35,125),sn=readBand(n,160,420),hi=readBand(n,5500,14000);
   if(sub.flux>.04&&sub.avg>.20){
    recentDrums.push({n:36,time:t,duration:.14,velocity:118});
    if(lastKickAt>0&&t-lastKickAt>.26&&t-lastKickAt<1.1){const inst=60/(t-lastKickAt);if(inst>=65&&inst<=185)estBpm=estBpm*.88+inst*.12;}
    lastKickAt=t;
   }
   if(sn.flux>.038&&sn.avg>.16)recentDrums.push({n:38,time:t,duration:.15,velocity:112});
   if(hi.flux>.026&&hi.avg>.07)recentDrums.push({n:hi.avg>.26?49:hi.flux>.06?46:42,time:t,duration:.12,velocity:96});
   while(recentDrums.length&&t-recentDrums[0].time>.24)recentDrums.shift();
   for(const ev of recentDrums){
    const age=t-ev.time,hit=Math.max(0,1-age/.22);
    roles.drums.recent.push({...ev,age,hit});roles.drums.notes.push({...ev,age,hit});
    roles.drums.energy=Math.max(roles.drums.energy,hit,sub.avg*1.2);roles.drums.note=ev;roles.drums.hit=Math.max(roles.drums.hit,hit);
   }
   roles.drums.energy=Math.max(roles.drums.energy,Math.min(1,sub.avg*1.3+sn.avg*.8));
  }

  // 3. Isolated BASS stem -> exact bass pitch & fret
  if(nodes.bass){
   const n=nodes.bass,bb=readBand(n,40,260),bE=Math.min(1,bb.avg*1.8);
   if(bE>.09){
    const ev={n:hzToMidi(bb.peakHz,28,56),time:t,duration:.2,velocity:105,age:0,hit:Math.min(1,bb.flux*9+.25)};
    roles.bass.notes.push(ev);roles.bass.note=ev;roles.bass.hit=ev.hit;roles.bass.energy=bE;
   }
  }

  // 4. Isolated GUITAR stem + Chroma chord recognition!
  const chordSrc=nodes.guitar||nodes.keys||nodes.other;
  const chord=chordSrc?chromaDet.fromSpectrum(chordSrc.u8,binHz,dt,82,2200):null;
  if(nodes.guitar){
   const n=nodes.guitar,gb=readBand(n,110,2800),gE=Math.min(1,gb.avg*2.1);
   if(gE>.08){
    const hit=Math.min(1,gb.flux*11+.25);
    const notesToPlay=chord?chord.notes:[hzToMidi(gb.peakHz,40,78)];
    for(const p of notesToPlay)roles.guitar.notes.push({n:p,time:t,duration:.22,velocity:102,age:0,hit});
    roles.guitar.note=roles.guitar.notes[0];roles.guitar.hit=hit;roles.guitar.energy=gE;
    if(chord)roles.guitar.chord=chord;
   }
  }

  // 5. Isolated PIANO/KEYS stem -> exact 88-key depressions & two-hand voicing
  const keyNode=nodes.keys||nodes.other;
  if(keyNode){
   const kb=readBand(keyNode,110,3600),kE=Math.min(1,kb.avg*2.1);
   if(kE>.08){
    const hit=Math.min(1,kb.flux*10+.22);
    const kNotes=chord?[48+chord.root,60+chord.root,60+chord.root+(chord.quality==='min'?3:4),67+chord.root]:[hzToMidi(kb.peakHz,42,84)];
    for(const p of kNotes)roles.keys.notes.push({n:Math.min(92,p),time:t,duration:.22,velocity:94,age:0,hit});
    roles.keys.note=roles.keys.notes[1]||roles.keys.notes[0];roles.keys.hit=hit;roles.keys.energy=kE;
   }
  }

  for(const k of stemKeys){const n=nodes[k];for(let i=0;i<n.u8.length;i++)n.prev[i]=n.u8[i]/255;}
  beatAcc=(beatAcc+dt*(estBpm/60))%1;
  return {roles,chord,bpm:estBpm,beatPhase:beatAcc};
 }

 return {play,pause,seek,setRate,setVolume,state,analyzeRoles,mixerCtrl,duration:dur,dispose};
}

function activateMultiStems(stemBuffers,name,labelText){
 player?.dispose();score=null;loadedName=name;
 const mp=createMultiStemPlayer(stemBuffers);
 player=mp;audioMode=mp;loaded=true;
 player.setRate(+$('rate').value);
 setStemButtonVisible(false);

 activeRoles=[...BASE_ROLES];partRoleMap=new Map();window.riffRoles=activeRoles;
 currentVocalSex=resolvedVocalSex(stemBuffers.vocal?detectAudioVocalSex(stemBuffers.vocal,true):'f');
 $('songTitle').textContent=name;
 $('songInfo').textContent=labelText+' · '+(currentVocalSex==='m'?L('보컬(남)','Vocal (M)'):L('보컬(여)','Vocal (F)'))+' · '+Object.keys(stemBuffers).length+L(' 스템 · ',' stems · ')+format(mp.duration);
 $('play').disabled=false;if($('playRecord'))$('playRecord').disabled=false;

 renderInstrumentCards(activeRoles,r=>roleLabel(r)+(stemBuffers[r.id]?L(' · 전용 스템 1:1',' · Isolated Stem 1:1'):L(' · 대기',' · Standby')),mp.mixerCtrl);
 updateCameraOptions(activeRoles);
 window.dispatchEvent(new CustomEvent('riff-lineup',{detail:{roleIds:activeRoles.map(r=>r.id),vocalSex:currentVocalSex}}));
 error('');updateUI();
}

async function setAudioFile(buffer,name){
 const ctx=resumeAudio();if(!ctx)throw Error(L('브라우저 오디오를 초기화할 수 없습니다.','Failed to initialize browser audio.'));
 $('stageStatus').textContent='DECODING AUDIO';
 const audioBuffer=await ctx.decodeAudioData(buffer.slice(0));
 currentRawAudio={buffer:audioBuffer,name};
 player?.dispose();score=null;loadedName=name;
 const ap=createAudioBandPlayer(audioBuffer);
 player=ap;audioMode=ap;loaded=true;
 player.setRate(+$('rate').value);
 setStemButtonVisible(true);

 activeRoles=[...BASE_ROLES];partRoleMap=new Map();window.riffRoles=activeRoles;
 currentVocalSex=resolvedVocalSex(detectAudioVocalSex(audioBuffer,false));
 $('songTitle').textContent=name;
 $('songInfo').textContent=L('MP3 실시간 분석 · 보컬('+(currentVocalSex==='m'?'남':'여')+') · '+format(audioBuffer.duration)+' (AI 6-Stem 분리 가능)','MP3 Real-Time Analysis · Vocal ('+(currentVocalSex==='m'?'M':'F')+') · '+format(audioBuffer.duration)+' (AI 6-Stem Available)');
 $('play').disabled=false;if($('playRecord'))$('playRecord').disabled=false;

 renderInstrumentCards(activeRoles,r=>roleLabel(r)+L(' · 실시간 오디오 분석',' · Real-Time Audio'));
 updateCameraOptions(activeRoles);
 window.dispatchEvent(new CustomEvent('riff-lineup',{detail:{roleIds:activeRoles.map(r=>r.id),vocalSex:currentVocalSex}}));
 error('');updateUI();
}

async function setMultipleStemFiles(fileList){
 const ctx=resumeAudio();if(!ctx)throw Error(L('브라우저 오디오를 초기화할 수 없습니다.','Failed to initialize browser audio.'));
 $('stageStatus').textContent='LOADING STEMS';
 const stemBuffers={};
 const matchRole=fn=>{
  const s=fn.toLowerCase();
  if(/vocal|voice|sing|보컬/.test(s))return 'vocal';
  if(/drum|perc|kick|snare|드럼/.test(s))return 'drums';
  if(/bass|베이스/.test(s))return 'bass';
  if(/guitar|gtr|기타/.test(s))return 'guitar';
  if(/piano|key|synth|organ|키보드|피아노/.test(s))return 'keys';
  return 'other';
 };
 for(const f of fileList){
  const ab=await f.arrayBuffer();
  const decoded=await ctx.decodeAudioData(ab.slice(0));
  const role=matchRole(f.name);
  stemBuffers[role]=decoded;
 }
 const baseName=fileList[0].name.replace(/[-_ ]?(vocals?|drums?|bass|guitar|piano|keys?|other)\.[^.]+$/i,'').replace(/\.[^.]+$/,'')||'MULTI-STEM SESSION';
 currentRawAudio=null;
 activateMultiStems(stemBuffers,baseName,L('멀티 스템 1:1 모드','Multi-Stem 1:1 Mode'));
}

// Demucs-RS WebGPU 6-Stem button handler
$('stemBtn')?.addEventListener('click',async()=>{
 if(!currentRawAudio||!window.DemucsBridge)return;
 const btn=$('stemBtn'),loadMsg=$('loadMsg');
 btn.disabled=true;
 const stemSub=L('고음질 AI 6-Stem 분리 엔진을 불러오는 중입니다 (최초 1회)','Loading high-quality AI 6-Stem separation engine (first time only)');
 if(window.riffSetLoading)window.riffSetLoading(L('Demucs-RS WebGPU 준비 중…','Preparing Demucs-RS WebGPU…'),5,stemSub);
 else if(loadMsg){loadMsg.hidden=false;loadMsg.textContent=L('Demucs-RS WebGPU 준비 중…','Preparing Demucs-RS WebGPU…');}
 try{
  const ctx=resumeAudio();
  const {stems,model}=await window.DemucsBridge.separateBuffer(currentRawAudio.buffer,ctx,(msg,pct)=>{
   if(window.riffSetLoading)window.riffSetLoading(msg,pct,stemSub);
   else if(loadMsg)loadMsg.textContent=msg;
   btn.textContent=msg;
  });
  const mapped={};
  if(stems.vocals)mapped.vocal=stems.vocals;
  if(stems.drums)mapped.drums=stems.drums;
  if(stems.bass)mapped.bass=stems.bass;
  if(stems.guitar)mapped.guitar=stems.guitar;
  if(stems.piano)mapped.keys=stems.piano;
  if(stems.other)mapped.other=stems.other;
  activateMultiStems(mapped,currentRawAudio.name,'Demucs-RS WebGPU ('+model+')');
 }catch(e){
  console.error(e);
  error(L('AI 스템 분리 실패: ','AI stem separation failed: ')+e.message);
  setStemButtonVisible(true);
 }finally{
  if(window.riffHideLoading)window.riffHideLoading();
  else if(loadMsg)loadMsg.hidden=true;
 }
});

function state(){return player?.state()||{playing:false,preparing:false,time:0,finished:false}}
function latestIdx(notes,t){let a=0,b=notes.length;while(a<b){let m=(a+b)>>1;if(notes[m].time<=t+.025)a=m+1;else b=m}return a}

function snapshot(){
 const s=state();
 if(audioMode){
  const a=audioMode.analyzeRoles(s.time);
  return {...s,roles:a.roles,chord:a.chord||null,roleIds:activeRoles.map(r=>r.id),bpm:a.bpm,beatPhase:a.beatPhase,duration:audioMode.duration};
 }
 const roles={};
 let beatPhase=0,bpm=116;
 if(score){
  const te=score.tempo;let i=0;
  while(i+1<te.length&&te[i+1].seconds<=s.time)i++;
  bpm=60e6/te[i].us;
  beatPhase=((te[i].tick/score.ppq)+(s.time-te[i].seconds)*bpm/60)%1;
 }
 for(const r of activeRoles)roles[r.id]={energy:0,note:null,hit:0,notes:[],recent:[],mouth:null};
 if(s.playing&&score){
  for(const p of score.concert.parts){
   const rid=partRoleMap.get(p.id)||'keys';
   const data=roles[rid];if(!data)continue;
   const idx=latestIdx(p.notes,s.time);
   for(let k=idx-1;k>=0&&k>=idx-36;k--){
    const n=p.notes[k],age=s.time-n.time;
    if(age>Math.max(n.duration+.06,.26)&&age>2.5)break;
    const hit=Math.max(0,1-Math.max(0,age)/.22),active=age>=-.025&&age<=Math.max(n.duration,.06);
    if(active)data.notes.push({n:n.n,time:n.time,duration:n.duration,velocity:n.velocity,age,hit});
    if(age>=-.025&&age<=.24)data.recent.push({n:n.n,time:n.time,duration:n.duration,velocity:n.velocity,age,hit});
    if(active||hit>0){
     const energy=active?.65:0;
     data.energy=Math.max(data.energy,energy,hit);
     if(!data.note||data.note.time<n.time){data.note=n;data.hit=hit;}
    }
   }
  }
 }
 let chord=null;
 if(s.playing){
  const harmNotes=activeRoles.filter(r=>r.id.startsWith('guitar')||r.id.startsWith('keys')).flatMap(r=>roles[r.id]?.notes||[]).map(x=>x.n);
  const bassRoot=roles.bass?.note?.n??null;
  if(harmNotes.length||bassRoot!=null){
   chord=midiChroma.fromNotes(harmNotes,bassRoot,.05);
   if(chord){for(const r of activeRoles)if(r.id.startsWith('guitar')&&roles[r.id])roles[r.id].chord=chord;}
  }
 }
 return {...s,roles,chord,roleIds:activeRoles.map(r=>r.id),bpm,beatPhase,duration:score?.concert.duration||0};
}

function updateUI(){
 const s=snapshot();
 document.body.classList.toggle('playing',s.playing);
 $('stageStatus').textContent=s.preparing?'LOADING AUDIO':s.playing?'LIVE · '+Math.round(s.bpm)+' BPM':s.finished?'SET COMPLETE':'STANDBY';
 $('play').innerHTML=s.preparing?L('■ 취소','■ Cancel'):s.playing?L('Ⅱ 일시정지','Ⅱ Pause'):L('▶ 연주','▶ Play');
 $('time').textContent=format(s.time)+' / '+format(s.duration);
 if(!seeking)$('seek').value=s.duration?1000*s.time/s.duration:0;
 const cb=$('chordBadge');
 if(cb){
  if(s.playing&&s.chord){cb.hidden=false;cb.textContent='CHORD · '+s.chord.name+' ('+Math.round(s.chord.fret)+'F)';}
  else cb.hidden=true;
 }
 for(const r of activeRoles){
  const m=$('meter-'+r.id);
  if(m)m.style.width=Math.min(100,(s.roles[r.id]?.energy||0)*100)+'%';
 }
}

let seeking=false,wasPlaying=false;
$('play').onclick=async()=>{try{if(!player)return;await player.play();updateUI()}catch(e){error(L('재생 오류: ','Playback error: ')+e.message)}};
$('reset').onclick=()=>{if(player){player.seek(0);updateUI()}};
$('seek').addEventListener('pointerdown',()=>{seeking=true;wasPlaying=state().playing});
$('seek').oninput=e=>{if(player){const t=player.duration*+e.target.value/1000;player.seek(t);$('time').textContent=format(t)+' / '+format(player.duration)}};
$('seek').onchange=()=>{seeking=false;if(wasPlaying)player?.play().catch(e=>error(e.message));wasPlaying=false;updateUI()};
$('rate').onchange=e=>player?.setRate(+e.target.value);
$('volume').oninput=e=>{volume=+e.target.value/100;player?.setVolume()};
$('file').onchange=async e=>{
 const files=[...e.target.files];if(!files.length)return;
 try{
  if(files.length>1){
   await setMultipleStemFiles(files);
  }else{
   const f=files[0],buf=await f.arrayBuffer();
   const cleanName=f.name.replace(/\.(midi?|mp3|wav|m4a|ogg|flac)$/i,'');
   if(/\.(midi?)$/i.test(f.name)||f.type==='audio/midi')setScore(buf,cleanName);
   else await setAudioFile(buf,cleanName);
  }
 }catch(err){error(L('파일을 읽지 못했어요: ','Could not read file: ')+err.message)}
 e.target.value='';
};
$('vocalGender')?.addEventListener('change',()=>{
 const v=$('vocalGender').value;
 if(v==='m'||v==='f'){
  currentVocalSex=v;
 }else if(score){
  currentVocalSex=detectMidiVocalSex(score.concert.parts,partRoleMap);
 }else if(currentRawAudio?.buffer){
  currentVocalSex=detectAudioVocalSex(currentRawAudio.buffer,false);
 }
 $('songInfo').textContent=$('songInfo').textContent
  .replace(/보컬\([남여]\)/,'보컬('+(currentVocalSex==='m'?'남':'여')+')')
  .replace(/Vocal \([MF]\)/,'Vocal ('+(currentVocalSex==='m'?'M':'F')+')');
 window.dispatchEvent(new CustomEvent('riff-lineup',{detail:{roleIds:activeRoles.map(r=>r.id),vocalSex:currentVocalSex}}));
});
window.addEventListener('riff-lang-change',()=>{
 updateCameraOptions(activeRoles);
 updateUI();
});
$('fullscreen').onclick=()=>{const el=document.querySelector('.stage-wrap');if(document.fullscreenElement)document.exitFullscreen?.();else el.requestFullscreen?.().catch(()=>{})};

window.riffState=snapshot;window.riffRoles=activeRoles;window.riffError=error;
window.riffPlay=async()=>{if(!player)return false;if(!state().playing){await player.play();updateUI();}return true;};
window.riffPause=()=>{if(player&&state().playing){player.pause();updateUI();}};
window.riffLoadExternalAudio=async(url,title,autoPlay=true)=>{
 try{
  if(window.riffSetLoading)window.riffSetLoading(L('다운로드한 음악 불러오는 중…','Loading downloaded music…'),25,title||'');
  const r=await fetch(url);
  if(!r.ok)throw Error('HTTP '+r.status);
  const buf=await r.arrayBuffer();
  const cleanName=(title||'TRACK').replace(/\.(midi?|mp3|wav|m4a|ogg|flac|opus|webm|mp4|aac)$/i,'');
  if(/\.(midi?)($|\?)/i.test(url)||/\.(midi?)$/i.test(title||'')){
   setScore(buf,cleanName);
  }else{
   await setAudioFile(buf,cleanName);
  }
  if(window.riffHideLoading)window.riffHideLoading();
  if(autoPlay&&player){
   try{await player.play();updateUI();}catch{}
  }
  return true;
 }catch(e){
  if(window.riffHideLoading)window.riffHideLoading();
  error(L('음악 파일을 불러오지 못했어요: ','Could not load audio file: ')+e.message);
  return false;
 }
};
fetch('neon-circuit.mid').then(r=>{if(!r.ok)throw Error(L('MIDI 다운로드 실패','Failed to download sample MIDI'));return r.arrayBuffer()}).then(b=>setScore(b,'NEON CIRCUIT')).catch(e=>error(e.message));
setInterval(updateUI,80);
