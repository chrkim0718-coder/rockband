'use strict';
let audioCtx=null,player=null,score=null,audioMode=null,loadedName='NEON CIRCUIT',loaded=false,volume=.75;
const $=id=>document.getElementById(id);

const BASE_ROLES=[
 {id:'keys',name:'KEYBOARDS',ko:'키보드',glyph:'🎹',color:'#b393ff'},
 {id:'drums',name:'DRUMS',ko:'드럼',glyph:'🥁',color:'#e5b866'},
 {id:'vocal',name:'VOCAL',ko:'보컬',glyph:'🎤',color:'#ff7eb6'},
 {id:'guitar',name:'ELECTRIC GUITAR',ko:'일렉 기타',glyph:'🎸',color:'#ff695a'},
 {id:'bass',name:'BASS',ko:'베이스',glyph:'◉',color:'#55a2f6'}
];

const EXTRA_ROLES={
 guitar2:{id:'guitar2',name:'RHYTHM GUITAR',ko:'리듬 기타',glyph:'🎸',color:'#ff9466'},
 brass:{id:'brass',name:'BRASS / SAX',ko:'브라스 · 색소폰',glyph:'🎷',color:'#f0c446'},
 strings:{id:'strings',name:'STRINGS',ko:'스트링 · 바이올린',glyph:'🎻',color:'#7cd6c9'},
 synth:{id:'synth',name:'SYNTH',ko:'세컨드 신스',glyph:'🎛️',color:'#d38cff'}
};

let activeRoles=[...BASE_ROLES];
let partRoleMap=new Map();

function resumeAudio(){try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();return audioCtx}catch{return null}}

function classifyParts(parts){
 const map=new Map();
 const extras=new Set();
 const guitarParts=[],keyParts=[],synthParts=[];

 for(const p of parts){
  if(p.drums){map.set(p.id,'drums');continue;}
  const pr=p.program;
  if(pr>=32&&pr<=39){map.set(p.id,'bass');}
  else if(pr>=24&&pr<=31){guitarParts.push(p);}
  else if((pr>=52&&pr<=54)||pr===85){map.set(p.id,'vocal');}
  else if(pr>=56&&pr<=79){map.set(p.id,'brass');extras.add('brass');}
  else if(pr>=40&&pr<=51){map.set(p.id,'strings');extras.add('strings');}
  else if(pr<=23){keyParts.push(p);}
  else if(pr>=80&&pr<=103){synthParts.push(p);}
  else {guitarParts.push(p);}
 }

 // Twin-guitar detection: 2+ distinct guitar programs -> add Rhythm Guitar (guitar2)
 guitarParts.sort((a,b)=>b.notes.length-a.notes.length);
 guitarParts.forEach((p,i)=>{
  if(i===0){map.set(p.id,'guitar');}
  else{map.set(p.id,'guitar2');extras.add('guitar2');}
 });

 // Dual-keyboard / Synth detection: piano/organ + synth, or 2+ synth/key parts -> add Synth
 if(keyParts.length&&synthParts.length){
  for(const p of keyParts)map.set(p.id,'keys');
  for(const p of synthParts)map.set(p.id,'synth');
  extras.add('synth');
 }else if(keyParts.length){
  keyParts.sort((a,b)=>b.notes.length-a.notes.length);
  keyParts.forEach((p,i)=>{
   if(i===0)map.set(p.id,'keys');
   else{map.set(p.id,'synth');extras.add('synth');}
  });
 }else if(synthParts.length){
  synthParts.sort((a,b)=>b.notes.length-a.notes.length);
  synthParts.forEach((p,i)=>{
   if(i===0)map.set(p.id,'keys');
   else{map.set(p.id,'synth');extras.add('synth');}
  });
 }

 const roles=[...BASE_ROLES];
 for(const id of ['guitar2','brass','strings','synth']){
  if(extras.has(id))roles.push(EXTRA_ROLES[id]);
 }
 return {roles,map};
}

function updateCameraOptions(roles){
 const sel=$('camera');
 if(!sel)return;
 const prev=sel.value;
 const opts=[
  ['auto','자동 카메라'],
  ['free','자유 시점'],
  ['wide','전체 무대'],
  ...roles.map(r=>[r.id,r.ko+' 클로즈업'])
 ];
 sel.replaceChildren(...opts.map(([v,t])=>{const o=document.createElement('option');o.value=v;o.textContent=t;return o;}));
 sel.value=opts.some(([v])=>v===prev)?prev:'auto';
}

function error(msg){$('error').textContent=msg}
function format(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}

function setScore(buffer,name){
 const parsed=parseMidi(buffer),c=parsed.concert;
 if(!c.parts.length||!c.duration)throw Error('연주할 음표가 없습니다.');
 player?.dispose();audioMode=null;score=parsed;loadedName=name;
 player=concertPlayer(c,{volume:()=>volume,backingMix:true});
 loaded=true;player.setRate(+$('rate').value);

 const analysis=classifyParts(c.parts);
 activeRoles=analysis.roles;
 partRoleMap=analysis.map;
 window.riffRoles=activeRoles;

 const extraCount=activeRoles.length-BASE_ROLES.length;
 const bandLabel=extraCount>0?activeRoles.length+'인조 자동 확장':activeRoles.length+'인조 밴드';
 $('songTitle').textContent=name;
 $('songInfo').textContent=bandLabel+' · '+c.parts.length+' 파트 · '+Math.round(60e6/parsed.tempo[0].us)+' BPM · '+c.noteCount+' 음표';
 $('play').disabled=false;

 const row=$('instruments');
 row.style.gridTemplateColumns=activeRoles.length<=5?'repeat('+activeRoles.length+',1fr)':'repeat(auto-fit,minmax(170px,1fr))';
 row.replaceChildren(...activeRoles.map(r=>{
  const p=document.createElement('div'),n=c.parts.filter(x=>partRoleMap.get(x.id)===r.id);
  p.className='part';p.style.setProperty('--color',r.color);
  p.innerHTML='<span class="glyph">'+r.glyph+'</span><div class="data"><b>'+r.name+'</b><small>'+r.ko+' · '+n.length+' 파트</small><div class="meter"><span id="meter-'+r.id+'"></span></div></div>';
  return p;
 }));

 updateCameraOptions(activeRoles);
 window.dispatchEvent(new CustomEvent('riff-lineup',{detail:{roleIds:activeRoles.map(r=>r.id)}}));
 error('');updateUI();
}

function state(){return player?.state()||{playing:false,preparing:false,time:0,finished:false}}
function latestIdx(notes,t){let a=0,b=notes.length;while(a<b){let m=(a+b)>>1;if(notes[m].time<=t+.025)a=m+1;else b=m}return a}

// -------------------- MP3 / WAV / Audio File Real-Time Band Analyzer --------------------
function createAudioBandPlayer(audioBuffer){
 let offset=0,startedAt=0,rate=1,playing=false,finished=false,source=null,gain=null,analyser=null;
 const dur=audioBuffer.duration;
 const fftSize=2048;
 let freqData=null,prevBins=null;
 const recentDrums=[],recentVocal=[],recentGuitar=[],recentBass=[],recentKeys=[];
 let estBpm=118,lastKickAt=-1,beatAcc=0,lastSampleAt=0;

 function stopNode(){
  if(source){try{source.onended=null;source.stop();source.disconnect();}catch{}source=null;}
 }
 function state(){
  const t=playing?Math.min(dur,offset+Math.max(0,(audioCtx?.currentTime||0)-startedAt)*rate):offset;
  if(playing&&t>=dur){playing=false;finished=true;offset=dur;stopNode();}
  return {playing,preparing:false,finished,time:t};
 }
 function setVolume(){
  if(gain&&audioCtx)gain.gain.setTargetAtTime(Math.max(0,Math.min(1.5,volume)),audioCtx.currentTime,.03);
 }
 async function play(){
  if(playing){pause();return;}
  if(finished||offset>=dur){offset=0;finished=false;}
  const ctx=resumeAudio();if(!ctx)throw Error('오디오를 사용할 수 없습니다.');
  if(!gain){
   gain=ctx.createGain();gain.gain.value=volume;
   analyser=ctx.createAnalyser();analyser.fftSize=fftSize;analyser.smoothingTimeConstant=.72;
   gain.connect(analyser).connect(ctx.destination);
   freqData=new Uint8Array(analyser.frequencyBinCount);
   prevBins=new Float32Array(analyser.frequencyBinCount);
  }
  stopNode();
  source=ctx.createBufferSource();
  source.buffer=audioBuffer;
  source.playbackRate.value=rate;
  source.connect(gain);
  startedAt=ctx.currentTime;
  source.start(startedAt,offset);
  playing=true;finished=false;
  setVolume();
 }
 function pause(){offset=state().time;playing=false;stopNode();}
 function seek(t){const was=playing;pause();offset=Math.max(0,Math.min(dur,t));finished=false;if(was)play();}
 function setRate(r){const was=playing;pause();rate=r;if(was)play();}
 function dispose(){pause();try{gain?.disconnect();analyser?.disconnect();}catch{}}

 function analyzeRoles(t){
  const roles={};
  for(const r of activeRoles)roles[r.id]={energy:0,note:null,hit:0,notes:[],recent:[]};
  if(!playing||!analyser||!freqData)return {roles,bpm:estBpm,beatPhase:(t*estBpm/60)%1};

  analyser.getByteFrequencyData(freqData);
  const sr=audioCtx.sampleRate,binHz=sr/fftSize;
  const band=(lo,hi)=>{
   const a=Math.max(1,Math.floor(lo/binHz)),b=Math.min(freqData.length-1,Math.ceil(hi/binHz));
   let sum=0,flux=0,peakVal=0,peakBin=a;
   for(let i=a;i<=b;i++){
    const v=freqData[i]/255;
    sum+=v;
    if(v>peakVal){peakVal=v;peakBin=i;}
    const d=v-prevBins[i];if(d>0)flux+=d;
   }
   return {avg:sum/Math.max(1,b-a+1),flux:flux/Math.max(1,b-a+1),peakVal,peakHz:peakBin*binHz};
  };

  const sub=band(35,115),bassB=band(55,230),snareB=band(170,380),gtrB=band(260,2400),vocB=band(320,2800),keyB=band(220,3800),hiB=band(6000,13500);
  for(let i=0;i<freqData.length;i++)prevBins[i]=freqData[i]/255;

  const hzToMidi=(hz,lo,hi)=>hz>20?Math.max(lo,Math.min(hi,Math.round(69+12*Math.log2(hz/440)))):Math.round((lo+hi)/2);

  // Drums onset detection (Kick 36, Snare 38, Hi-Hat 42/46, Crash 49)
  if(sub.flux>.045&&sub.avg>.28){
   recentDrums.push({n:36,time:t,duration:.14,velocity:115});
   if(lastKickAt>0&&t-lastKickAt>.26&&t-lastKickAt<1.1){
    const instBpm=60/(t-lastKickAt);
    if(instBpm>=65&&instBpm<=185)estBpm=estBpm*.88+instBpm*.12;
   }
   lastKickAt=t;
  }
  if(snareB.flux>.042&&snareB.avg>.22)recentDrums.push({n:38,time:t,duration:.15,velocity:110});
  if(hiB.flux>.032&&hiB.avg>.10)recentDrums.push({n:hiB.avg>.32?49:hiB.flux>.07?46:42,time:t,duration:.12,velocity:95});
  while(recentDrums.length&&t-recentDrums[0].time>.24)recentDrums.shift();
  for(const ev of recentDrums){
   const age=t-ev.time,hit=Math.max(0,1-age/.22);
   roles.drums.recent.push({...ev,age,hit});
   roles.drums.notes.push({...ev,age,hit});
   roles.drums.energy=Math.max(roles.drums.energy,hit,sub.avg);
   roles.drums.note=ev;roles.drums.hit=Math.max(roles.drums.hit,hit);
  }
  roles.drums.energy=Math.max(roles.drums.energy,Math.min(1,sub.avg*1.15));

  // Bass Guitar (real pitch -> fret!)
  const bNote=hzToMidi(bassB.peakHz,28,55);
  const bE=Math.min(1,bassB.avg*1.35);
  if(bE>.14){
   const ev={n:bNote,time:t,duration:.2,velocity:100,age:0,hit:Math.min(1,bassB.flux*8+.25)};
   roles.bass.notes.push(ev);roles.bass.note=ev;roles.bass.hit=ev.hit;roles.bass.energy=bE;
  }

  // Electric Guitar (extracts chord/triad from mid-band peak)
  const gRoot=hzToMidi(gtrB.peakHz,40,76);
  const gE=Math.min(1,gtrB.avg*1.55);
  if(gE>.12){
   const hit=Math.min(1,gtrB.flux*10+.25);
   const ev1={n:gRoot,time:t,duration:.22,velocity:100,age:0,hit};
   roles.guitar.notes.push(ev1);
   if(gE>.32)roles.guitar.notes.push({n:Math.min(79,gRoot+7),time:t,duration:.22,velocity:95,age:0,hit});
   roles.guitar.note=ev1;roles.guitar.hit=hit;roles.guitar.energy=gE;
  }

  // Vocal (formant energy + pitch -> lip-sync & expressive stage motion)
  const vNote=hzToMidi(vocB.peakHz,55,81);
  const vE=Math.min(1,Math.max(0,(vocB.avg-.08)*1.75));
  if(vE>.08){
   const ev={n:vNote,time:t,duration:.2,velocity:105,age:0,hit:Math.min(1,vocB.flux*9+.2)};
   roles.vocal.notes.push(ev);roles.vocal.note=ev;roles.vocal.hit=ev.hit;roles.vocal.energy=vE;
  }

  // Keyboards (two-hand chord voicing from spectral energy)
  const kRoot=hzToMidi(keyB.peakHz,48,79);
  const kE=Math.min(1,keyB.avg*1.5);
  if(kE>.12){
   const hit=Math.min(1,keyB.flux*9+.2);
   const lowK=Math.max(36,kRoot-12),midK=kRoot,highK=Math.min(88,kRoot+4);
   roles.keys.notes.push(
    {n:lowK,time:t,duration:.22,velocity:90,age:0,hit},
    {n:midK,time:t,duration:.22,velocity:95,age:0,hit},
    {n:highK,time:t,duration:.22,velocity:90,age:0,hit}
   );
   roles.keys.note=roles.keys.notes[1];roles.keys.hit=hit;roles.keys.energy=kE;
  }

  const dt=Math.max(0,Math.min(.1,t-lastSampleAt));lastSampleAt=t;
  beatAcc=(beatAcc+dt*(estBpm/60))%1;
  return {roles,bpm:estBpm,beatPhase:beatAcc};
 }

 return {play,pause,seek,setRate,setVolume,state,analyzeRoles,duration:dur,dispose};
}

async function setAudioFile(buffer,name){
 const ctx=resumeAudio();
 if(!ctx)throw Error('브라우저 오디오를 초기화할 수 없습니다.');
 $('stageStatus').textContent='DECODING AUDIO';
 const audioBuffer=await ctx.decodeAudioData(buffer.slice(0));
 player?.dispose();score=null;loadedName=name;
 const ap=createAudioBandPlayer(audioBuffer);
 player=ap;audioMode=ap;loaded=true;
 player.setRate(+$('rate').value);

 activeRoles=[...BASE_ROLES];
 partRoleMap=new Map();
 window.riffRoles=activeRoles;

 $('songTitle').textContent=name;
 $('songInfo').textContent='오디오 실시간 분석 · 5인조 밴드 · '+format(audioBuffer.duration);
 $('play').disabled=false;

 const row=$('instruments');
 row.style.gridTemplateColumns='repeat(5,1fr)';
 row.replaceChildren(...activeRoles.map(r=>{
  const p=document.createElement('div');
  p.className='part';p.style.setProperty('--color',r.color);
  p.innerHTML='<span class="glyph">'+r.glyph+'</span><div class="data"><b>'+r.name+'</b><small>'+r.ko+' · 실시간 오디오 분석</small><div class="meter"><span id="meter-'+r.id+'"></span></div></div>';
  return p;
 }));

 updateCameraOptions(activeRoles);
 window.dispatchEvent(new CustomEvent('riff-lineup',{detail:{roleIds:activeRoles.map(r=>r.id)}}));
 error('');updateUI();
}

function snapshot(){
 const s=state();
 if(audioMode){
  const a=audioMode.analyzeRoles(s.time);
  return {...s,roles:a.roles,roleIds:activeRoles.map(r=>r.id),bpm:a.bpm,beatPhase:a.beatPhase,duration:audioMode.duration};
 }
 const roles={};
 let beatPhase=0,bpm=116;
 if(score){
  const te=score.tempo;let i=0;
  while(i+1<te.length&&te[i+1].seconds<=s.time)i++;
  bpm=60e6/te[i].us;
  beatPhase=((te[i].tick/score.ppq)+(s.time-te[i].seconds)*bpm/60)%1;
 }
 for(const r of activeRoles)roles[r.id]={energy:0,note:null,hit:0,notes:[],recent:[]};
 if(s.playing&&score){
  for(const p of score.concert.parts){
   const rid=partRoleMap.get(p.id)||'guitar';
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
 return {...s,roles,roleIds:activeRoles.map(r=>r.id),bpm,beatPhase,duration:score?.concert.duration||0};
}

function updateUI(){
 const s=snapshot();
 document.body.classList.toggle('playing',s.playing);
 $('stageStatus').textContent=s.preparing?'LOADING AUDIO':s.playing?'LIVE · '+Math.round(s.bpm)+' BPM':s.finished?'SET COMPLETE':'STANDBY';
 $('play').innerHTML=s.preparing?'■ 취소':s.playing?'Ⅱ 일시정지':'▶ 공연 시작';
 $('time').textContent=format(s.time)+' / '+format(s.duration);
 if(!seeking)$('seek').value=s.duration?1000*s.time/s.duration:0;
 for(const r of activeRoles){
  const m=$('meter-'+r.id);
  if(m)m.style.width=Math.min(100,(s.roles[r.id]?.energy||0)*100)+'%';
 }
}

let seeking=false,wasPlaying=false;
$('play').onclick=async()=>{try{if(!player)return;await player.play();updateUI()}catch(e){error('재생 오류: '+e.message)}};
$('reset').onclick=()=>{if(player){player.seek(0);updateUI()}};
$('seek').addEventListener('pointerdown',()=>{seeking=true;wasPlaying=state().playing});
$('seek').oninput=e=>{if(player){const t=player.duration*+e.target.value/1000;player.seek(t);$('time').textContent=format(t)+' / '+format(player.duration)}};
$('seek').onchange=()=>{seeking=false;if(wasPlaying)player?.play().catch(e=>error(e.message));wasPlaying=false;updateUI()};
$('rate').onchange=e=>player?.setRate(+e.target.value);
$('volume').oninput=e=>{volume=+e.target.value/100;player?.setVolume()};
$('file').onchange=async e=>{
 const f=e.target.files[0];if(!f)return;
 try{
  const buf=await f.arrayBuffer();
  const cleanName=f.name.replace(/\.(midi?|mp3|wav|m4a|ogg|flac)$/i,'');
  if(/\.(midi?)$/i.test(f.name)||f.type==='audio/midi'){
   setScore(buf,cleanName);
  }else{
   await setAudioFile(buf,cleanName);
  }
 }catch(err){error('파일을 읽지 못했어요: '+err.message)}
 e.target.value='';
};
$('fullscreen').onclick=()=>{const el=document.querySelector('.stage-wrap');if(document.fullscreenElement)document.exitFullscreen?.();else el.requestFullscreen?.().catch(()=>{})};

window.riffState=snapshot;window.riffRoles=activeRoles;window.riffError=error;
fetch('neon-circuit.mid').then(r=>{if(!r.ok)throw Error('MIDI 다운로드 실패');return r.arrayBuffer()}).then(b=>setScore(b,'NEON CIRCUIT')).catch(e=>error(e.message));
setInterval(updateUI,80);
