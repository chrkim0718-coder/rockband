'use strict';
let audioCtx=null,player=null,score=null,loadedName='NEON CIRCUIT',loaded=false,volume=.75;
const $=id=>document.getElementById(id);
const ROLES=[
 {id:'keys',name:'KEYBOARDS',ko:'키보드',glyph:'🎹',color:'#b393ff'},
 {id:'drums',name:'DRUMS',ko:'드럼',glyph:'🥁',color:'#e5b866'},
 {id:'vocal',name:'VOCAL',ko:'보컬',glyph:'🎤',color:'#ff7eb6'},
 {id:'guitar',name:'ELECTRIC GUITAR',ko:'일렉 기타',glyph:'🎸',color:'#ff695a'},
 {id:'bass',name:'BASS',ko:'베이스',glyph:'◉',color:'#55a2f6'}
];
function resumeAudio(){try{audioCtx??=new(window.AudioContext||window.webkitAudioContext)();if(audioCtx.state==='suspended')audioCtx.resume();return audioCtx}catch{return null}}
function roleOf(p){if(p.drums)return 'drums';if((p.program>=52&&p.program<=54)||p.program===85||(p.program>=56&&p.program<=79))return 'vocal';if(p.program>=32&&p.program<=39)return 'bass';if(p.program>=24&&p.program<=31)return 'guitar';if(p.program<=23||(p.program>=80&&p.program<=103))return 'keys';return 'guitar'}
function error(msg){$('error').textContent=msg}
function format(t){t=Math.max(0,Math.floor(t||0));return Math.floor(t/60)+':'+String(t%60).padStart(2,'0')}
function setScore(buffer,name){const parsed=parseMidi(buffer),c=parsed.concert;if(!c.parts.length||!c.duration)throw Error('연주할 음표가 없습니다.');player?.dispose();score=parsed;loadedName=name;player=concertPlayer(c,{volume:()=>volume,backingMix:true});loaded=true;player.setRate(+$('rate').value);$('songTitle').textContent=name;$('songInfo').textContent=c.parts.length+' 파트 · '+Math.round(60e6/parsed.tempo[0].us)+' BPM · '+c.noteCount+' 음표';$('play').disabled=false;$('instruments').replaceChildren(...ROLES.map(r=>{const p=document.createElement('div'), n=c.parts.filter(x=>roleOf(x)===r.id);p.className='part';p.style.setProperty('--color',r.color);p.innerHTML='<span class="glyph">'+r.glyph+'</span><div class="data"><b>'+r.name+'</b><small>'+r.ko+' · '+n.length+' 파트</small><div class="meter"><span id="meter-'+r.id+'"></span></div></div>';return p}));error('');updateUI();}
function state(){return player?.state()||{playing:false,preparing:false,time:0,finished:false}}
function latest(notes,t){let a=0,b=notes.length;while(a<b){let m=(a+b)>>1;if(notes[m].time<=t+.025)a=m+1;else b=m}return a?notes[a-1]:null}
function snapshot(){const s=state(),roles={};let beatPhase=0,bpm=116;if(score){const te=score.tempo;let i=0;while(i+1<te.length&&te[i+1].seconds<=s.time)i++;bpm=60e6/te[i].us;beatPhase=((te[i].tick/score.ppq)+(s.time-te[i].seconds)*bpm/60)%1}
for(const r of ROLES)roles[r.id]={energy:0,note:null,hit:0};if(s.playing&&score){for(const p of score.concert.parts){const data=roles[roleOf(p)],n=latest(p.notes,s.time);if(n){const age=s.time-n.time,hit=Math.max(0,1-Math.max(0,age)/.22),energy=age<n.duration?.65:0;data.energy=Math.max(data.energy,energy,hit);if(!data.note||data.note.time<n.time){data.note=n;data.hit=hit}}}}return {...s,roles,bpm,beatPhase,duration:score?.concert.duration||0}}
function updateUI(){const s=snapshot();document.body.classList.toggle('playing',s.playing);$('stageStatus').textContent=s.preparing?'LOADING AUDIO':s.playing?'LIVE · '+Math.round(s.bpm)+' BPM':s.finished?'SET COMPLETE':'STANDBY';$('play').innerHTML=s.preparing?'■ 취소':s.playing?'Ⅱ 일시정지':'▶ 공연 시작';$('time').textContent=format(s.time)+' / '+format(s.duration);if(!seeking)$('seek').value=s.duration?1000*s.time/s.duration:0;for(const r of ROLES){const m=$('meter-'+r.id);if(m)m.style.width=Math.min(100,s.roles[r.id].energy*100)+'%'}}
let seeking=false,wasPlaying=false;
$('play').onclick=async()=>{try{if(!player)return;await player.play();updateUI()}catch(e){error('재생 오류: '+e.message)}};
$('reset').onclick=()=>{if(player){player.seek(0);updateUI()}};
$('seek').addEventListener('pointerdown',()=>{seeking=true;wasPlaying=state().playing});
$('seek').oninput=e=>{if(player){const t=player.duration*+e.target.value/1000;player.seek(t);$('time').textContent=format(t)+' / '+format(player.duration)}};
$('seek').onchange=()=>{seeking=false;if(wasPlaying)player?.play().catch(e=>error(e.message));wasPlaying=false;updateUI()};
$('rate').onchange=e=>player?.setRate(+e.target.value);
$('volume').oninput=e=>{volume=+e.target.value/100;player?.setVolume()};
$('file').onchange=async e=>{const f=e.target.files[0];if(!f)return;try{setScore(await f.arrayBuffer(),f.name.replace(/\.midi?$/i,''))}catch(err){error('파일을 읽지 못했어요: '+err.message)}e.target.value=''};
$('fullscreen').onclick=()=>{const el=document.querySelector('.stage-wrap');if(document.fullscreenElement)document.exitFullscreen?.();else el.requestFullscreen?.().catch(()=>{})};
window.riffState=snapshot;window.riffRoles=ROLES;window.riffError=error;
fetch('neon-circuit.mid').then(r=>{if(!r.ok)throw Error('MIDI 다운로드 실패');return r.arrayBuffer()}).then(b=>setScore(b,'NEON CIRCUIT')).catch(e=>error(e.message));
setInterval(updateUI,80);
