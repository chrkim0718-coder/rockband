'use strict';
// Browser-local WebGPU 6-stem audio separation powered by Demucs-RS (HTDemucs v4, Apache-2.0).
// Runs entirely in a Web Worker + WebGPU; model weights are cached locally in Cache Storage.
window.DemucsBridge=(()=>{
 let worker=null,registry=null,reqId=0;
 const pending=new Map();
 let progressCb=null;

 function supported(){return typeof Worker!=='undefined'&&!!navigator.gpu;}

 function ensureWorker(){
  if(worker)return worker;
  worker=new Worker('./demucs/worker.js');
  worker.onmessage=e=>{
   const msg=e.data;
   if(msg.type==='progress'){progressCb?.(msg.event);return;}
   const p=pending.get(msg.id);
   if(!p)return;
   pending.delete(msg.id);
   if(msg.type==='error')p.reject(new Error(msg.error||'Demucs WebGPU error'));
   else p.resolve(msg);
  };
  worker.onerror=e=>{
   for(const p of pending.values())p.reject(new Error(e.message||'Worker error'));
   pending.clear();
  };
  return worker;
 }

 function callWorker(payload,transfers=[]){
  const id=++reqId;
  return new Promise((resolve,reject)=>{
   pending.set(id,{resolve,reject});
   ensureWorker().postMessage({...payload,id},transfers);
  });
 }

 async function init(onStatus){
  if(registry)return registry;
  onStatus?.('Demucs-RS WebGPU 엔진 초기화 중…',5);
  const wasmUrl=new URL('./demucs/demucs_wasm_bg.wasm',location.href).href;
  const res=await callWorker({type:'init',wasmUrl});
  registry=res.registry||[];
  return registry;
 }

 async function loadModelBytes(model,onStatus){
  const cacheName='rockband-demucs-models-v1';
  if('caches' in window){
   try{
    const cache=await caches.open(cacheName);
    const cached=await cache.match(model.download_url);
    if(cached){
     onStatus?.('캐시된 AI 모델 불러오는 중 ('+model.label+')…',18);
     return new Uint8Array(await cached.arrayBuffer());
    }
   }catch{}
  }
  onStatus?.('AI 6-Stem 모델 다운로드 중 ('+Math.round(model.size_mb||90)+'MB, 최초 1회)…',10);
  const resp=await fetch(model.download_url);
  if(!resp.ok)throw new Error('모델 다운로드 실패: HTTP '+resp.status);
  const total=Number(resp.headers.get('content-length')||0);
  if(!resp.body){
   const buf=await resp.arrayBuffer();
   if('caches' in window)try{(await caches.open(cacheName)).put(model.download_url,new Response(buf.slice(0)));}catch{}
   return new Uint8Array(buf);
  }
  const reader=resp.body.getReader(),chunks=[];let got=0;
  while(true){
   const {done,value}=await reader.read();
   if(done)break;
   chunks.push(value);got+=value.byteLength;
   if(total>0){
    const pct=Math.min(100,Math.max(0,Math.round(got/total*100)));
    onStatus?.('AI 6-Stem 모델 다운로드 중 · '+pct+'%',pct);
   }
  }
  const out=new Uint8Array(got);let off=0;
  for(const c of chunks){out.set(c,off);off+=c.byteLength;}
  if('caches' in window){
   try{(await caches.open(cacheName)).put(model.download_url,new Response(out.slice().buffer));}catch{}
  }
  return out;
 }

 async function separateBuffer(audioBuffer,audioCtx,onStatus){
  if(!supported())throw new Error('이 브라우저는 WebGPU를 지원하지 않아 AI 스템 분리를 실행할 수 없습니다.');
  const models=await init(onStatus);
  // Prefer 6-stem model (vocals, drums, bass, guitar, piano, other)
  const model=models.find(m=>m.id==='htdemucs_6s'||(m.stems?.includes('guitar')&&m.stems?.includes('piano')))||models[0];
  if(!model)throw new Error('사용 가능한 Demucs 모델을 찾을 수 없습니다.');

  const modelBytes=await loadModelBytes(model,onStatus);
  const left=new Float32Array(audioBuffer.getChannelData(0));
  const right=new Float32Array(audioBuffer.numberOfChannels>1?audioBuffer.getChannelData(1):left);

  onStatus?.('WebGPU AI 6-Stem 분리 실행 중 (보컬·드럼·베이스·기타·피아노)…',0);
  progressCb=ev=>{
   const pct=ev?.progress!=null?Math.round(ev.progress*100):ev?.percent!=null?Math.round(ev.percent):null;
   if(pct!=null){
    const clamped=Math.min(100,Math.max(0,pct));
    onStatus?.('WebGPU AI 6-Stem 분리 중 · '+clamped+'%',clamped);
   }
   else if(ev?.stage)onStatus?.('WebGPU AI 분리: '+ev.stage);
  };
  let res;
  try{
   res=await callWorker({
    type:'separate',
    modelBytes,
    modelId:model.id,
    stems:model.stems,
    left,
    right,
    sampleRate:audioBuffer.sampleRate
   },[left.buffer,right.buffer]);
  }finally{
   progressCb=null;
  }

  // Flat planar buffer: per stem, L then R channel at 44100 Hz
  const stems={};
  const n=res.nSamples,names=res.stemNames||model.stems,flat=res.audio;
  for(let i=0;i<names.length;i++){
   const sb=audioCtx.createBuffer(2,n,44100);
   sb.copyToChannel(flat.subarray((i*2)*n,(i*2+1)*n),0);
   sb.copyToChannel(flat.subarray((i*2+1)*n,(i*2+2)*n),1);
   stems[names[i]]=sb;
  }
  return {stems,model:model.label||model.id};
 }

 return {supported,separateBuffer};
})();
