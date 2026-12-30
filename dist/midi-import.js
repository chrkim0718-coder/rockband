'use strict';
// Standard MIDI File parser; the imported bytes remain in the user's browser.
function parseMidi(buffer){
 const bytes=new Uint8Array(buffer);if(bytes.length<14||bytes.length>12*1024*1024)throw new Error('12MB 이하의 유효한 MIDI 파일을 선택하세요.');
 const v=new DataView(bytes.buffer,bytes.byteOffset,bytes.byteLength);let p=0;
 const ensure=n=>{if(p+n>bytes.length)throw new Error('MIDI 파일이 잘렸거나 손상됐습니다.');};
 const txt=n=>{ensure(n);const s=String.fromCharCode(...bytes.subarray(p,p+n));p+=n;return s;};
 const u8=()=>{ensure(1);return bytes[p++];},u16=()=>{ensure(2);const n=v.getUint16(p);p+=2;return n;},u32=()=>{ensure(4);const n=v.getUint32(p);p+=4;return n;};
 function vlq(limit){let n=0;for(let i=0;i<4;i++){if(p>=limit)throw new Error('잘못된 MIDI 이벤트입니다.');const b=u8();n=(n<<7)|(b&127);if(!(b&128))return n;}throw new Error('MIDI 이벤트 길이가 올바르지 않습니다.');}
 if(txt(4)!=='MThd')throw new Error('표준 .mid 또는 .midi 파일이 아닙니다.');
 const headLen=u32();if(headLen<6)throw new Error('MIDI 헤더가 올바르지 않습니다.');ensure(headLen);
 const format=u16(),trackCount=u16(),division=u16();p+=headLen-6;
 if(format>1)throw new Error('현재 표준 MIDI 형식 0과 1만 지원합니다.');
 if(!division||(division&0x8000))throw new Error('SMPTE 시간 코드 MIDI는 현재 지원하지 않습니다.');
 if(trackCount<1||trackCount>256)throw new Error('트랙 수가 지원 범위를 벗어났습니다.');
 const tempos=[],meters=[],keys=[],all=[],rawAll=[],trackInfo=[],programChanges=Array.from({length:16},()=>[]);let count=0,missingOff=0,ignoredRange=0;
 for(let tr=0;tr<trackCount;tr++){
  if(txt(4)!=='MTrk')throw new Error('MIDI 트랙을 찾을 수 없습니다.');const length=u32(),limit=p+length;ensure(length);
  let tick=0,runningStatus=0,name='',program=new Array(16).fill(0),volume=new Array(16).fill(100),expression=new Array(16).fill(127),pan=new Array(16).fill(64);
  const active=new Map(),sustain=Array(16).fill(false),pending=Array.from({length:16},()=>[]),notes=[];
  const closeSustain=(ch,t)=>{for(const n of pending[ch])n.soundEnd=Math.max(n.end,t);pending[ch]=[];};
  const noteOff=(ch,key,t)=>{
   const k=ch*128+key,q=active.get(k);if(!q?.length)return;
   const n=q.shift();if(!q.length)active.delete(k);
   n.end=Math.max(n.start+1,t);n.soundEnd=n.end;notes.push(n);if(sustain[ch])pending[ch].push(n);
  };
  while(p<limit){
   if(++count>450000)throw new Error('이 MIDI에는 너무 많은 이벤트가 있습니다.');
   tick+=vlq(limit);let status=u8(),a;
   if(status<128){if(!runningStatus)throw new Error('MIDI 러닝 상태가 올바르지 않습니다.');a=status;status=runningStatus;}else if(status<240)runningStatus=status;
   if(status===255){runningStatus=0;const type=u8(),len=vlq(limit);if(p+len>limit)throw new Error('MIDI 메타 이벤트가 잘렸습니다.');const data=bytes.subarray(p,p+len);p+=len;
    if(type===3&&len)try{name=new TextDecoder().decode(data).replace(/[\u0000-\u001f]/g,'').trim().slice(0,120);}catch{}
    else if(type===0x51&&len===3){const us=data[0]*65536+data[1]*256+data[2];if(us>0)tempos.push({tick,us});}
    else if(type===0x58&&len>=2&&data[0]>0&&data[0]<=32&&data[1]<=5)meters.push({tick,num:data[0],den:2**data[1]});
    else if(type===0x59&&len>=2){const sf=data[0]>127?data[0]-256:data[0];if(sf>=-7&&sf<=7)keys.push({tick,sf,minor:!!data[1]});}
    if(type===0x2f){p=limit;break;}
    continue;
   }
   if(status===0xf0||status===0xf7){runningStatus=0;const len=vlq(limit);if(p+len>limit)throw new Error('SysEx 이벤트가 잘렸습니다.');p+=len;continue;}
   if(status>=0xf0)throw new Error('지원하지 않는 MIDI 시스템 이벤트입니다.');
   const kind=status&0xf0,ch=status&15,one=kind===0xc0||kind===0xd0;
   if(a===undefined){if(p>=limit)throw new Error('MIDI 이벤트가 잘렸습니다.');a=u8();}
   const b=one?0:(p<limit?u8():-1);if(a>127||b<0||b>127)throw new Error('MIDI 이벤트 데이터가 올바르지 않습니다.');
   if(kind===0xc0){program[ch]=a;programChanges[ch].push({tick,track:tr,program:a,order:count});}
   else if(kind===0x90&&b>0){
    const k=ch*128+a,n={pitch:a,velocity:b,start:tick,track:tr,channel:ch,program:program[ch],volume:volume[ch],expression:expression[ch],pan:pan[ch],order:count};if(!active.has(k))active.set(k,[]);active.get(k).push(n);
   }else if(kind===0x80||(kind===0x90&&!b))noteOff(ch,a,tick);
   else if(kind===0xb0){
    if(a===7)volume[ch]=b;else if(a===10)pan[ch]=b;else if(a===11)expression[ch]=b;else if(a===64){const now=b>=64;if(sustain[ch]&&!now)closeSustain(ch,tick);sustain[ch]=now;}
    else if(a===120||a===123){for(const k of [...active.keys()])if(Math.floor(k/128)===ch)while(active.get(k)?.length)noteOff(ch,k%128,tick);closeSustain(ch,tick);}
    else if(a===121){closeSustain(ch,tick);sustain[ch]=false;}
   }
  }
  for(let ch=0;ch<16;ch++)closeSustain(ch,tick);
  for(const q of active.values())missingOff+=q.length;
  trackInfo.push({name,tick});for(const n of notes){rawAll.push(n);if(n.channel===9)continue;if(n.pitch<21||n.pitch>108){ignoredRange++;continue;}all.push(n);}
  p=limit;
 }
 if(!rawAll.length)throw new Error('연주할 음표가 없습니다.');
 if(rawAll.length>45000||all.length>45000)throw new Error('이 파일의 음표 수가 너무 많습니다. 피아노 부분을 분리해서 넣어주세요.');
 function mapEvents(list,initial){
  const m=new Map([[0,initial]]);list.sort((a,b)=>a.tick-b.tick).forEach(e=>m.set(e.tick,e));return [...m.values()].sort((a,b)=>a.tick-b.tick);
 }
 const tempo=mapEvents(tempos,{tick:0,us:500000}),meter=mapEvents(meters,{tick:0,num:4,den:4});
 let seconds=0;for(let i=0;i<tempo.length;i++){if(i)seconds+=(tempo[i].tick-tempo[i-1].tick)*tempo[i-1].us/(division*1000000);tempo[i].seconds=seconds;}
 function metaAt(list,t){let a=0,b=list.length;while(a+1<b){const m=(a+b)>>1;if(list[m].tick<=t)a=m;else b=m;}return list[a];}
 function sec(t){const m=metaAt(tempo,t);return m.seconds+(t-m.tick)*m.us/(division*1000000);}
 for(const changes of programChanges)changes.sort((a,b)=>a.tick-b.tick||a.order-b.order);
 for(const n of rawAll){if(n.channel===9)continue;const changes=programChanges[n.channel];let lo=0,hi=changes.length;while(lo<hi){const m=(lo+hi)>>1,e=changes[m];if(e.tick<n.start||(e.tick===n.start&&e.order<n.order))lo=m+1;else hi=m;}if(lo)n.program=changes[lo-1].program;}
 const concertMap=new Map();let concertDuration=0;
 for(const n of rawAll){const id=n.channel===9?'drums':('tr-'+n.track+'-gm-'+n.program);let part=concertMap.get(id);if(!part){part={id,program:n.channel===9?-1:n.program,drums:n.channel===9,track:n.track,name:trackInfo[n.track]?.name||'',notes:[],channels:[]};concertMap.set(id,part);}if(!part.channels.includes(n.channel))part.channels.push(n.channel);
  const start=sec(n.start),duration=Math.max(.015,sec(n.end)-start),soundDuration=Math.max(duration,sec(n.soundEnd)-start);part.notes.push({n:n.pitch,time:start,duration,soundDuration,velocity:n.velocity,volume:n.volume,expression:n.expression,pan:n.pan,channel:n.channel,track:n.track});concertDuration=Math.max(concertDuration,start+soundDuration);
 }
 const concertParts=[...concertMap.values()].sort((a,b)=>a.drums-b.drums||a.program-b.program);
 for(const part of concertParts)part.notes.sort((a,b)=>a.time-b.time||a.n-b.n);
 const concert={parts:concertParts,duration:concertDuration,noteCount:rawAll.length};
 const groups=new Map();for(const n of all){n.id=n.track+':'+n.channel;if(!groups.has(n.id))groups.set(n.id,{id:n.id,track:n.track,channel:n.channel,names:trackInfo[n.track]?.name||'',notes:[],programSet:new Set()});const g=groups.get(n.id);g.notes.push(n);g.programSet.add(n.program);}
 const tracks=[...groups.values()].map(g=>{const pitches=g.notes.map(n=>n.pitch).sort((a,b)=>a-b);return {...g,programs:[...g.programSet],piano:[...g.programSet].some(x=>x<8),min:pitches[0],max:pitches.at(-1),median:pitches[Math.floor(pitches.length/2)],count:pitches.length};});
 const key=keys.length?mapEvents(keys,{tick:0,sf:0,minor:false}):[];
 return {format,ppq:division,tracks,tempo,meter,key,sec,metaAt,missingOff,ignoredRange,noteCount:all.length,concert};
}
function defaultMidiTracks(parsed){
 const ps=parsed.tracks.filter(t=>t.piano);const selected=ps.length?ps:parsed.tracks.length===1?parsed.tracks:[parsed.tracks.reduce((a,b)=>a.count>b.count?a:b)];
 return new Set(selected.map(t=>t.id));
}
function inferMidiKey(notes){
 const hist=new Array(12).fill(0);for(const n of notes)hist[n.pitch%12]+=Math.min(n.end-n.start,1920);
 const profiles=[[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],[6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]];
 const major=[0,7,2,9,4,11,6,1,8,3,10,5],sf=[0,1,2,3,4,5,6,-5,-4,-3,-2,-1];let best={score:-Infinity,sf:0,minor:false};
 const mean=hist.reduce((a,b)=>a+b,0)/12;
 for(let mode=0;mode<2;mode++)for(let tonic=0;tonic<12;tonic++){
  const prof=profiles[mode],m=prof.reduce((a,b)=>a+b,0)/12;let cross=0,a=0,b=0;
  for(let i=0;i<12;i++){const x=hist[(i+tonic)%12]-mean,y=prof[i]-m;cross+=x*y;a+=x*x;b+=y*y;}
  const score=cross/Math.sqrt(a*b||1),relative=mode?(tonic+3)%12:tonic,ix=major.indexOf(relative);
  if(score>best.score)best={score,sf:sf[ix]||0,minor:!!mode};
 }
 return {tick:0,sf:best.sf,minor:best.minor,estimated:true};
}
function makeMidiBars(parsed,endTick){
 const bars=[];let tick=0;while(tick<endTick||!bars.length){
  if(bars.length>=600)throw new Error('600마디보다 긴 파일은 구간을 나누어 불러와 주세요.');
  const meter=parsed.metaAt(parsed.meter,tick),i=parsed.meter.indexOf(meter),length=parsed.ppq*4*meter.num/meter.den;
  const stop=Math.min(tick+length,parsed.meter[i+1]?.tick??Infinity);if(!(stop>tick))throw new Error('박자표를 해석할 수 없습니다.');
  bars.push({index:bars.length+1,start:tick,end:stop,num:meter.num,den:meter.den});tick=stop;
 }return bars;
}
function midiBarAt(bars,tick){
 let lo=0,hi=bars.length;while(lo+1<hi){let m=(lo+hi)>>1;if(bars[m].start<=tick)lo=m;else hi=m;}return bars[lo];
}
function assignMidiHands(groups,selected){
 const autoTracks=selected.filter(t=>t.side==='auto');const presets=new Map(selected.filter(t=>t.side!=='auto').map(t=>[t.id,t.side]));
 for(const t of autoTracks){
  const name=t.names.toLowerCase();
  if(/(^|[^a-z])(left|lh|l hand|lower|bass|down)([^a-z]|$)|왼손/.test(name))presets.set(t.id,'left');
  else if(/(^|[^a-z])(right|rh|r hand|upper|treble|up)([^a-z]|$)|오른손/.test(name))presets.set(t.id,'right');
 }
 const remaining=autoTracks.filter(t=>!presets.has(t.id));
 if(remaining.length===2){const pair=[...remaining].sort((a,b)=>a.median-b.median);if(pair[1].median-pair[0].median>=8&&pair[0].max<=pair[1].max-2&&pair[1].min>=pair[0].min+2){presets.set(pair[0].id,'left');presets.set(pair[1].id,'right');}}
 let lc=48,rc=67;
 for(const group of groups){
  const undecided=group.notes.filter(n=>!presets.has(n.id)).sort((a,b)=>a.pitch-b.pitch),fixedL=group.notes.filter(n=>presets.get(n.id)==='left'),fixedR=group.notes.filter(n=>presets.get(n.id)==='right');let winner=null;
  for(let k=0;k<=undecided.length;k++){
   const L=[...fixedL,...undecided.slice(0,k)],R=[...fixedR,...undecided.slice(k)];
   const costSide=(arr,center,side)=>{if(!arr.length)return 0;const p=arr.map(n=>n.pitch),m=p.reduce((a,b)=>a+b,0)/p.length,span=Math.max(...p)-Math.min(...p);return Math.abs(m-center)*.24+Math.max(0,span-13)**2*.16+Math.max(0,new Set(p).size-5)**2*36+p.reduce((s,x)=>s+(side==='left'?Math.max(0,x-64):Math.max(0,55-x))*.26,0);};
   let cost=costSide(L,lc,'left')+costSide(R,rc,'right');if(L.length&&R.length&&Math.max(...L.map(n=>n.pitch))>Math.min(...R.map(n=>n.pitch)))cost+=1.8;
   if(!winner||cost<winner.cost)winner={cost,L,R};
  }
  for(const [side,ns] of [['left',winner.L],['right',winner.R]]){for(const n of ns)n.side=side;if(ns.length){const mean=ns.reduce((a,n)=>a+n.pitch,0)/ns.length;if(side==='left')lc=.65*lc+.35*mean;else rc=.65*rc+.35*mean;}}
 }
}
function buildMidiSong(parsed,configuration,title){
 const selected=parsed.tracks.filter(t=>configuration[t.id]&&configuration[t.id]!=='none').map(t=>({...t,side:configuration[t.id]}));if(!selected.length)throw new Error('연주할 트랙을 한 개 이상 선택하세요.');
 const all=selected.flatMap(t=>t.notes.map(n=>({...n}))).sort((a,b)=>a.start-b.start||a.pitch-b.pitch);if(all.length>18000)throw new Error('선택한 트랙에는 18,000개가 넘는 음표가 있습니다. 구간을 나눠주세요.');
 const subdivision=Number(configuration.quantize)||4,grid=parsed.ppq/subdivision,endTick=Math.max(Math.max(...all.map(n=>n.soundEnd)),Math.max(...all.map(n=>n.start))+grid*.51);
 const bars=makeMidiBars(parsed,endTick);const q=tick=>{const b=midiBarAt(bars,tick);return Math.min(b.end,b.start+Math.round((tick-b.start)/grid)*grid);};
 const groups=[];
 for(const n of all){
  n.qStart=q(n.start);n.qEnd=Math.min(bars.at(-1).end,Math.max(n.qStart+grid,q(n.end)));
  let g=groups.at(-1);
  const duplicate=g?.notes.find(x=>x.pitch===n.pitch&&x.id===n.id&&Math.abs(parsed.sec(x.start)-parsed.sec(n.start))>.014);
  if(!g||Math.abs(g.tick-n.qStart)>1e-5||parsed.sec(n.start)-parsed.sec(g.rawStart)>.035||duplicate){g={tick:n.qStart,notes:[],rawStart:n.start};groups.push(g);}
  g.notes.push(n);
 }
 assignMidiHands(groups,selected);
 const keys=parsed.key.length?parsed.key:[inferMidiKey(all)];
 const score={title:title||'MIDI 연습곡',artist:'MIDI 파일 · 자동 생성 악보',imported:true,bpm:60000000/parsed.tempo[0].us,bars:bars.length,barStartSeconds:[...bars.map(b=>parsed.sec(b.start)),parsed.sec(bars.at(-1).end)],meters:bars.map(b=>({num:b.num,den:b.den})),systems:[],events:[],keyEstimated:!parsed.key.length,concert:parsed.concert,concertPracticeTracks:selected.map(t=>({track:t.track,channel:t.channel}))};
 const timing=[];
 for(const group of groups){
  const bar=midiBarAt(bars,group.tick);group.bar=bar.index;
  const e={bar:bar.index,system:0,x:0,right:[],left:[],grace:false},t={time:parsed.sec(group.rawStart),beat:group.rawStart/parsed.ppq,bpm:60000000/parsed.metaAt(parsed.tempo,group.rawStart).us,left:[],right:[]};
  for(const side of ['left','right']){
   const dedup=new Map();for(const n of group.notes.filter(n=>n.side===side)){
    const start=parsed.sec(n.start),duration=Math.max(.015,parsed.sec(n.end)-start),soundDuration=Math.max(duration,parsed.sec(n.soundEnd)-start),offset=Math.max(0,start-t.time);
    const a=dedup.get(n.pitch);if(a){a.duration=Math.max(a.duration,duration);a.soundDuration=Math.max(a.soundDuration,soundDuration);a.velocity=Math.max(a.velocity,n.velocity);a.offset=Math.min(a.offset,offset);}
    else dedup.set(n.pitch,{n:n.pitch,d:(n.end-n.start)/parsed.ppq,duration,soundDuration,velocity:n.velocity,offset});
   }e[side]=[...dedup.keys()].sort((a,b)=>a-b);t[side]=[...dedup.values()];
  }
  score.events.push(e);timing.push(t);group.event=e;
 }
 const notation=renderMidiNotation({bars,groups,notes:all,ppq:parsed.ppq,grid,keys,metaAt:parsed.metaAt,title});
 score.systems=notation.systems;score.pages=notation.systems.length;
 return {score,timing,stats:{tracks:selected.length,notes:all.length,bars:bars.length,tempoChanges:parsed.tempo.length,unplayable:groups.filter(g=>new Set(g.notes.map(n=>n.pitch)).size>10).length},notation};
}
