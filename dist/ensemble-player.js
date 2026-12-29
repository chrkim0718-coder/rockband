'use strict';
// Local Standard MIDI playback for the Pawchestra concert. TimGM6mb is already bundled.
// A small SF2 reader uses the original GM programs, sample loops, pitch and amplitude envelopes.
const GM_NAMES=('그랜드 피아노|브라이트 피아노|일렉트릭 그랜드|홍키통크 피아노|전자 피아노|FM 피아노|하프시코드|클라비넷|첼레스타|글로켄슈필|오르골|비브라폰|마림바|실로폰|튜블러 벨|덜시머|재즈 오르간|퍼커시브 오르간|록 오르간|파이프 오르간|리드 오르간|아코디언|하모니카|반도네온|나일론 기타|스틸 기타|재즈 기타|클린 기타|뮤트 기타|오버드라이브 기타|디스토션 기타|기타 하모닉스|어쿠스틱 베이스|핑거 베이스|피크 베이스|프렛리스 베이스|슬랩 베이스 1|슬랩 베이스 2|신스 베이스 1|신스 베이스 2|바이올린|비올라|첼로|콘트라베이스|트레몰로 현악|피치카토 현악|하프|팀파니|현악 앙상블|느린 현악 앙상블|신스 스트링 1|신스 스트링 2|합창|보컬|신스 보이스|오케스트라 히트|트럼펫|트롬본|튜바|뮤트 트럼펫|프렌치 호른|브라스 앙상블|신스 브라스 1|신스 브라스 2|소프라노 색소폰|알토 색소폰|테너 색소폰|바리톤 색소폰|오보에|잉글리시 호른|바순|클라리넷|피콜로|플루트|리코더|팬플루트|병 플루트|샤쿠하치|휘슬|오카리나|스퀘어 리드|소프트 신스 리드|칼리오페 리드|치프 리드|차랑 리드|보이스 리드|피프스 리드|베이스 리드|뉴에이지 패드|웜 패드|폴리신스 패드|합창 패드|보잉 패드|메탈 패드|헤일로 패드|스윕 패드|레인|사운드트랙|크리스털|애트모스피어|브라이트니스|고블린|에코|사이파이|시타르|반조|샤미센|고토|칼림바|백파이프|피들|샤나이|팅클 벨|아고고|스틸 드럼|우드블록|타이코|멜로딕 톰|신스 드럼|리버스 심벌|기타 프렛 노이즈|숨소리|파도|새소리|전화벨|헬리콥터|박수|효과음').split('|');
const gmName=p=>p<0?'드럼 · 타악기':GM_NAMES[p]||'GM '+(p+1);
const ensembleNeeded=c=>!!c?.parts?.length&&(c.parts.length>1||c.parts[0].program>=8||c.parts[0].drums);
const ecClamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const sfTime=(n,def=-12000)=>n===-32768?0:ecClamp(2**((n??def)/1200),.001,25);
function parseSoundFont(buffer){
 const v=new DataView(buffer),u=(p)=>v.getUint16(p,true),i=(p)=>v.getInt16(p,true),d=p=>v.getUint32(p,true);
 const tag=(p,len=4)=>String.fromCharCode(...new Uint8Array(buffer,p,len));const chunks={};
 function scan(start,end){for(let p=start;p+8<=end;){const k=tag(p),size=d(p+4),a=p+8,z=a+size;if(z>end||z>buffer.byteLength)throw Error('잘못된 SF2 청크');if(k==='LIST'||k==='RIFF')scan(a+4,z);else chunks[k]={a,size};p=z+(size%2);}}
 if(tag(0)!=='RIFF'||tag(8)!=='sfbk')throw Error('SoundFont 파일 오류');scan(12,Math.min(buffer.byteLength,d(4)+8));
 for(const k of ['phdr','pbag','pgen','inst','ibag','igen','shdr','smpl'])if(!chunks[k])throw Error('SoundFont 테이블 없음: '+k);
 const records=(k,n,fn)=>{let a=[];const {a:start,size}=chunks[k];for(let p=start;p+n<=start+size;p+=n)a.push(fn(p));return a};
 const name=p=>tag(p,20).split('\0')[0].trim();
 const ph=records('phdr',38,p=>({name:name(p),program:u(p+20),bank:u(p+22),bag:u(p+24)}));
 const inst=records('inst',22,p=>({name:name(p),bag:u(p+20)}));
 const bags=k=>records(k,4,p=>u(p));const gens=k=>records(k,4,p=>({op:u(p),val:i(p+2),raw:u(p+2)}));
 const pb=bags('pbag'),ib=bags('ibag'),pg=gens('pgen'),ig=gens('igen');
 const sh=records('shdr',46,p=>({name:name(p),start:d(p+20),end:d(p+24),loopStart:d(p+28),loopEnd:d(p+32),rate:d(p+36),pitch:v.getUint8(p+40),correction:v.getInt8(p+41),link:u(p+42),type:u(p+44)}));
 const sample=new Int16Array(buffer,chunks.smpl.a,Math.floor(chunks.smpl.size/2));
 const zone=(b,g,p)=>{const z=new Map();for(let j=b[p];j<b[p+1];j++){const e=g[j];if(e)z.set(e.op,[e.val,e.raw]);}return z};
 const merge=(a,b)=>new Map([...a,...b]),within=(z,op,n)=>{const raw=z.get(op)?.[1];return raw==null||n>=(raw&255)&&n<=(raw>>8)};
 const presets=new Map(),instruments=new Map();
 for(let k=0;k<ph.length-1;k++){
  const p=ph[k],zones=[];let global=new Map();
  for(let b=p.bag;b<ph[k+1].bag;b++){const z=zone(pb,pg,b);if(!z.has(41)){global=merge(global,z);continue;}zones.push({preset:merge(global,z),instrument:z.get(41)[1]});}
  presets.set(p.bank+':'+p.program,zones);
 }
 for(let k=0;k<inst.length-1;k++){let global=new Map(),zones=[];for(let b=inst[k].bag;b<inst[k+1].bag;b++){const z=zone(ib,ig,b);if(!z.has(53)){global=merge(global,z);continue;}zones.push(merge(global,z));}instruments.set(k,zones);}
 const lookup=new Map();
 function voices(program,pitch,velocity){
  const bank=program<0?128:0,preset=program<0?0:program,key=bank+':'+preset+':'+pitch+':'+velocity;
  if(lookup.has(key))return lookup.get(key);
  const zs=presets.get(bank+':'+preset)||presets.get(bank+':0')||[],out=[];
  for(const {preset:p,instrument} of zs){if(!within(p,43,pitch)||!within(p,44,velocity))continue;
   for(const z of instruments.get(instrument)||[]){if(!within(z,43,pitch)||!within(z,44,velocity))continue;
    const id=z.get(53)[1],s=sh[id];if(!s||!s.rate)continue;
    const g=(op,def=0)=>(z.get(op)?.[0]??def)+(p.get(op)?.[0]??0),local=(op,def=0)=>z.get(op)?.[0]??def;
    const start=ecClamp(s.start+g(0)+32768*g(4),0,sample.length),end=ecClamp(s.end+g(1)+32768*g(12),start,sample.length);if(end-start<8)continue;
    const loopStart=ecClamp(s.loopStart+g(2)+32768*g(45),start,end),loopEnd=ecClamp(s.loopEnd+g(3)+32768*g(50),loopStart,end);
    const root=local(58,s.pitch===255?60:s.pitch),pitchKey=local(46,pitch),cents=(pitchKey-root)*g(56,100)+g(51)*100+g(52)+s.correction;
    out.push({id,start,end,loopStart,loopEnd,mode:local(54)&3,sampleRate:s.rate,rate:2**(cents/1200),atten:g(48),attack:sfTime(g(34,-12000)),decay:sfTime(g(36,-12000)),sustain:ecClamp(10**(-g(37)/200),.0001,1),release:sfTime(g(38,-12000)),pan:g(17),cutoff:ecClamp(8.176*2**(g(8,13500)/1200),70,18000)});
   }
  }if(lookup.size>4096)lookup.clear();lookup.set(key,out);return out;
 }
 return {sample,voices,presetCount:presets.size};
}
let concertFontPromise=null;
function loadConcertFont(){return concertFontPromise??=fetch('audio/TimGM6mb.sf2').then(r=>{if(!r.ok)throw Error('음색 다운로드 실패');return r.arrayBuffer()}).then(parseSoundFont).catch(e=>{concertFontPromise=null;throw e;});}
function concertPlayer(concert,{gainScale=.72,backingMix=false,volume=null}={}){
 let next=0,offset=0,startedAt=0,rate=1,playing=false,preparing=false,finished=false,generation=0,interval=null,font=null,context=null,master=null,limiter=null,analyser=null,meterData=null;
 let sampleBuffers=new Map(),voices=new Set();const eventList=concert.parts.flatMap(p=>p.notes.map(n=>({...n,part:p.id,program:p.program}))).sort((a,b)=>a.time-b.time);
 const partCursors=concert.parts.map(p=>({part:p,index:0,active:[],last:-1}));
 const state=()=>({playing,preparing,finished,time:playing?ecClamp(offset+Math.max(0,context.currentTime-startedAt)*rate,0,concert.duration):offset});
 function kill(){clearInterval(interval);interval=null;for(const v of voices){try{v.g.gain.cancelScheduledValues(context.currentTime);v.g.gain.setTargetAtTime(.00001,context.currentTime,.012);v.source.stop(context.currentTime+.05);}catch{}}voices.clear();}
 function pause(){offset=state().time;playing=false;preparing=false;generation++;kill();}
 function seek(t){pause();offset=ecClamp(t,0,concert.duration);finished=false;}
 function setRate(r){const resume=playing||preparing;pause();rate=r;if(resume)play();}
 function setVolume(){if(master&&context)master.gain.setTargetAtTime(ecClamp(volume?volume():toneGain()*gainScale,0,1.5),context.currentTime,.03);}
 function level(){if(!analyser)return 0;analyser.getFloatTimeDomainData(meterData);let peak=0;for(const n of meterData)peak=Math.max(peak,Math.abs(n));return peak;}
 function trackVoice(source,g,cleanup){const entry={source,g};voices.add(entry);const prior=source.onended;source.onended=()=>{voices.delete(entry);prior?.();cleanup?.();};}
 function setGainScale(value){gainScale=ecClamp(value,0,1.5);setVolume();}
 function audioBuffer(z){
  const k=z.id+':'+z.start+':'+z.end;if(sampleBuffers.has(k))return sampleBuffers.get(k);
  const b=context.createBuffer(1,z.end-z.start,z.sampleRate),out=b.getChannelData(0);
  let squares=0,peak=0;for(let j=0;j<out.length;j++){out[j]=font.sample[z.start+j]/32768;squares+=out[j]*out[j];peak=Math.max(peak,Math.abs(out[j]));}
  if(backingMix&&peak>0){const factor=Math.min(3.5,1/peak,Math.max(.85,.24/Math.sqrt(squares/out.length)));for(let j=0;j<out.length;j++)out[j]*=factor;}
  sampleBuffers.set(k,b);return b;
 }
 function note(n,at,remaining){
  if(voices.size>=160)return;
  const velocity=ecClamp(n.velocity??85,1,127),channelVolume=ecClamp(n.volume??100,0,127)/127*ecClamp(n.expression??127,0,127)/127;
  // In keyboard practice, use the same full-quality piano bank on the separate backing bus.
  if(backingMix&&n.program===0&&channelVolume>0&&typeof sampledVoice==='function'){
   const v=sampledVoice(n.n,velocity,at,Math.max(.035,remaining/rate),2,'salamander',{destination:master,gain:1.35*channelVolume,releaseTail:.62});
   if(v){trackVoice(v.oscs[0],v.voice);return;}
  }
  for(const z of font.voices(n.program,n.n,velocity)){
   if(voices.size>=160)break;
   const source=context.createBufferSource(),g=context.createGain(),filter=context.createBiquadFilter(),panner=context.createStereoPanner?.();
   source.buffer=audioBuffer(z);source.playbackRate.value=z.rate;
   if(z.mode&&z.loopEnd-z.loopStart>4){source.loop=true;source.loopStart=(z.loopStart-z.start)/z.sampleRate;source.loopEnd=(z.loopEnd-z.start)/z.sampleRate;}
   filter.type='lowpass';filter.frequency.value=Math.min(backingMix?Math.max(z.cutoff,n.program<0?1800:2800):z.cutoff,context.sampleRate*.45);
   source.connect(filter).connect(g);if(panner){panner.pan.value=ecClamp(((n.pan??64)-64)/64*.75+z.pan/500,-1,1);g.connect(panner).connect(master);}else g.connect(master);
   const amplitude=backingMix
    ? .88*(velocity/127)**1.15*channelVolume*10**(-ecClamp(z.atten,0,65)/200)
    : .34*(velocity/127)**1.65*channelVolume*10**(-Math.max(0,z.atten)/200);
   const start=Math.max(context.currentTime+.004,at),hold=Math.max(.018,remaining/rate),attack=Math.min(hold*.7,Math.max(.003,z.attack)),decay=Math.max(.01,z.decay),peak=Math.max(.00002,amplitude),sus=Math.max(.00001,peak*z.sustain);
   g.gain.setValueAtTime(.00001,start);g.gain.linearRampToValueAtTime(peak,start+attack);g.gain.setTargetAtTime(sus,start+attack,decay/3);
   const rel=ecClamp(z.release,.03,1.8);g.gain.setTargetAtTime(.00001,start+hold,rel/3);
   source.start(start);source.stop(start+hold+rel+.025);
   trackVoice(source,g,()=>{source.disconnect();filter.disconnect();g.disconnect();panner?.disconnect();});
  }
 }
 function scheduler(){
  if(!playing)return;const t=state().time,until=t+.17*rate;
  while(next<eventList.length&&eventList[next].time<=until){const n=eventList[next++];const pos=Math.max(t,n.time),remain=n.time+n.soundDuration-pos;if(remain>.01)note(n,startedAt+(pos-offset)/rate,remain);}
  if(t>=concert.duration){offset=concert.duration;playing=false;finished=true;clearInterval(interval);interval=null;}
 }
 async function play(){
  if(playing||preparing){pause();return;}if(finished||offset>=concert.duration){offset=0;finished=false;}
  context=resumeAudio();if(!context)throw Error('오디오를 사용할 수 없습니다.');preparing=true;const ticket=++generation;
  try{font=await loadConcertFont();if(ticket!==generation)return;
   if(!master){master=context.createGain();master.gain.value=0;limiter=context.createDynamicsCompressor();limiter.threshold.value=-16;limiter.ratio.value=4;master.connect(limiter);
    if(backingMix){analyser=context.createAnalyser();analyser.fftSize=1024;meterData=new Float32Array(analyser.fftSize);limiter.connect(analyser).connect(context.destination);}else limiter.connect(context.destination);
    const rec=window.riffRecordDest?.();if(rec)limiter.connect(rec);
   }
   setVolume();next=0;while(next<eventList.length&&eventList[next].time<offset)next++;preparing=false;startedAt=context.currentTime+.055;playing=true;
   // Resume/seek restores sustained notes which started before the playhead.
   for(let k=0;k<next;k++){const n=eventList[k];if(n.time+n.soundDuration>offset+.015)note(n,startedAt,n.time+n.soundDuration-offset);}
   scheduler();interval=setInterval(scheduler,34);
  }catch(e){if(ticket===generation){preparing=false;playing=false;throw e;}}
 }
 function active(){
  const t=state().time,map=new Map();
  for(const c of partCursors){
   if(c.last>t||t-c.last>.5){c.index=0;c.active=[];}
   while(c.index<c.part.notes.length&&c.part.notes[c.index].time<=t+.018)c.active.push(c.part.notes[c.index++]);
   c.active=c.active.filter(n=>n.time+n.duration>t);c.last=t;
   map.set(c.part.id,playing?c.active:[]);
  }return map;
 }
 return {play,pause,seek,setRate,setVolume,setGainScale,state,active,level,duration:concert.duration,dispose(){pause();sampleBuffers.clear();master?.disconnect();limiter?.disconnect();analyser?.disconnect();}};
}
if(typeof module!=='undefined')module.exports={parseSoundFont,gmName,ensembleNeeded};
