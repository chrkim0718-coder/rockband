// Same-origin Web Worker for WebM -> MP4 (H.264 + AAC) conversion using single-threaded FFmpeg.wasm.
// No SharedArrayBuffer / COOP / COEP headers required.
const CORE_BASE='https://cdn.jsdelivr.net/npm/@ffmpeg/core@0.12.6/dist/esm';
let core=null;

async function loadCore(){
 if(core)return core;
 self.postMessage({type:'status',text:'MP4 변환 엔진 불러오는 중 (최초 1회)…'});
 const mod=await import(CORE_BASE+'/ffmpeg-core.js');
 const createFFmpegCore=mod.default;
 core=await createFFmpegCore({
  mainScriptUrlOrBlob:CORE_BASE+'/ffmpeg-core.js',
  locateFile:path=>CORE_BASE+'/'+path
 });
 return core;
}

self.onmessage=async e=>{
 const {id,webmBytes}=e.data;
 try{
  const ff=await loadCore();
  ff.setProgress(({progress})=>{
   if(Number.isFinite(progress)&&progress>=0&&progress<=1){
    self.postMessage({type:'progress',pct:Math.round(progress*100)});
   }
  });
  self.postMessage({type:'status',text:'MP4 변환 중 (H.264 + AAC)…'});
  ff.FS.writeFile('in.webm',new Uint8Array(webmBytes));
  try{ff.FS.unlink('out.mp4');}catch{}
  const ret=ff.exec(
   '-i','in.webm',
   '-c:v','libx264','-preset','ultrafast','-crf','23','-pix_fmt','yuv420p',
   '-c:a','aac','-b:a','192k',
   '-movflags','+faststart',
   'out.mp4'
  );
  if(ret!==0)throw new Error('FFmpeg exit code '+ret);
  const out=ff.FS.readFile('out.mp4');
  try{ff.FS.unlink('in.webm');ff.FS.unlink('out.mp4');}catch{}
  const copy=new Uint8Array(out.byteLength);
  copy.set(out);
  self.postMessage({id,type:'done',mp4Bytes:copy.buffer},[copy.buffer]);
 }catch(err){
  self.postMessage({id,type:'error',error:err instanceof Error?err.message:String(err)});
 }
};
