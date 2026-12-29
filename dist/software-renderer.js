// Lightweight CPU triangle renderer for browser devices without WebGL.
// Uses the same Three.js scene, skin joints and piano geometry; no external assets.
import * as T from './vendor/three.module.js';
const clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const toRgb=x=>Math.round(255*clamp(x<=.0031308?x*12.92:1.055*Math.pow(x,1/2.4)-.055,0,1));
export function makeSoftwareRenderer(canvas){
 const ctx=canvas.getContext('2d',{alpha:false});
 if(!ctx)throw Error('Canvas unavailable');
 const cache=new WeakMap(),textureCache=new WeakMap(),light=new T.Vector3(-.55,.85,.55).normalize();
 const v=new T.Vector3(),world=new T.Vector3(),mv=new T.Matrix4();
 let last=0,width=0,height=0;
 function texturePixels(map){
  if(!map?.image)return null;
  if(textureCache.has(map))return textureCache.get(map);
  try{const c=document.createElement('canvas');c.width=c.height=256;const c2=c.getContext('2d',{willReadFrequently:true});c2.drawImage(map.image,0,0,256,256);const data=c2.getImageData(0,0,256,256).data;textureCache.set(map,data);return data;}catch{return null;}
 }
 function prepare(o){
  const g=o.geometry,p=g.getAttribute('position'),col=g.getAttribute('color'),uv=g.getAttribute('uv'),idx=g.index,material=Array.isArray(o.material)?o.material[0]:o.material,tex=texturePixels(material.map);
  const n=idx?idx.count:p.count,colors=new Float32Array(n),tris=new Uint32Array(n),a=new T.Color(),tmp=new T.Color();
  for(let i=0;i<n;i+=3){
   const x=idx?idx.getX(i):i,y=idx?idx.getX(i+1):i+1,z=idx?idx.getX(i+2):i+2;tris.set([x,y,z],i);
   if(tex&&uv&&o.isSkinnedMesh){const u=clamp((uv.getX(x)+uv.getX(y)+uv.getX(z))/3,0,.9999),vv=clamp((uv.getY(x)+uv.getY(y)+uv.getY(z))/3,0,.9999),j=(Math.floor(vv*256)*256+Math.floor(u*256))*4;a.setRGB(tex[j]/255,tex[j+1]/255,tex[j+2]/255,T.SRGBColorSpace);}
   else if(col){a.setRGB((col.getX(x)+col.getX(y)+col.getX(z))/3,(col.getY(x)+col.getY(y)+col.getY(z))/3,(col.getZ(x)+col.getZ(y)+col.getZ(z))/3);}
   else a.copy(material.color||tmp.set(0x999999));
   colors.set([a.r,a.g,a.b],i);
  }
  const out={p,tris,colors,projected:new Float32Array(p.count*3),points:new Float32Array(p.count*3),material};
  cache.set(o,out);return out;
 }
 function render(scene,camera){
  const now=performance.now();if(now-last<65)return;last=now;
  if(!width||!height)return;
  scene.updateMatrixWorld(true);camera.updateMatrixWorld(true);camera.matrixWorldInverse.copy(camera.matrixWorld).invert();
  const grad=ctx.createRadialGradient(width*.5,height*.25,3,width*.52,height*.46,width*.76);grad.addColorStop(0,'#3c315c');grad.addColorStop(.45,'#17152d');grad.addColorStop(1,'#110f19');ctx.fillStyle=grad;ctx.fillRect(0,0,width,height);
  // Soft vertical hall panels behind the 3D geometry.
  for(let x=0;x<width;x+=width/18){const g=ctx.createLinearGradient(x,0,x+width/18,0);g.addColorStop(0,'#1a2033');g.addColorStop(.18,'#2f2b4e');g.addColorStop(.86,'#241b36');g.addColorStop(1,'#7a75bf48');ctx.fillStyle=g;ctx.fillRect(x,0,width/18+1,height*.72)}
  const vp=new T.Matrix4().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse),queue=[];
  scene.traverseVisible(o=>{
   if(!o.isMesh||!o.visible||!o.geometry||o.userData.cpuSkip)return;
   const d=cache.get(o)||prepare(o),{p,tris,colors,projected,points,material}=d;
   if(o.isSkinnedMesh)o.skeleton.update();
   for(let i=0;i<p.count;i++){
    v.fromBufferAttribute(p,i);
    if(o.isSkinnedMesh)o.applyBoneTransform(i,v);
    world.copy(v).applyMatrix4(o.matrixWorld);points.set([world.x,world.y,world.z],i*3);
    world.applyMatrix4(vp);projected.set([(world.x*.5+.5)*width,(.5-world.y*.5)*height,world.z],i*3);
   }
   for(let i=0;i<tris.length;i+=3){
    const ia=tris[i]*3,ib=tris[i+1]*3,ic=tris[i+2]*3;
    const az=projected[ia+2],bz=projected[ib+2],cz=projected[ic+2];
    if(Math.min(az,bz,cz)<-1||Math.max(az,bz,cz)>1)continue;
    const ax=projected[ia],ay=projected[ia+1],bx=projected[ib],by=projected[ib+1],cx=projected[ic],cy=projected[ic+1];
    if(Math.max(ax,bx,cx)<0||Math.min(ax,bx,cx)>width||Math.max(ay,by,cy)<0||Math.min(ay,by,cy)>height)continue;
    const area=(bx-ax)*(cy-ay)-(by-ay)*(cx-ax);
    if(Math.abs(area)<.1||(!o.isSkinnedMesh&&material.side!==T.DoubleSide&&area>0))continue;
    const ux=points[ib]-points[ia],uy=points[ib+1]-points[ia+1],uz=points[ib+2]-points[ia+2],vx=points[ic]-points[ia],vy=points[ic+1]-points[ia+1],vz=points[ic+2]-points[ia+2];
    const nx=uy*vz-uz*vy,ny=uz*vx-ux*vz,nz=ux*vy-uy*vx,normal=Math.hypot(nx,ny,nz)||1;
    const dot=clamp((nx*light.x+ny*light.y+nz*light.z)/normal,-1,1);
    const brightness=.59+.58*Math.max(0,dot),r=toRgb(colors[i]*brightness),g=toRgb(colors[i+1]*brightness*.95),b=toRgb(colors[i+2]*brightness*.90);
    queue.push([az+bz+cz,ax,ay,bx,by,cx,cy,'rgb('+r+' '+g+' '+b+')']);
   }
  });
  queue.sort((a,b)=>b[0]-a[0]);
  for(const q of queue){ctx.fillStyle=q[7];ctx.strokeStyle=q[7];ctx.lineWidth=.55;ctx.beginPath();ctx.moveTo(q[1],q[2]);ctx.lineTo(q[3],q[4]);ctx.lineTo(q[5],q[6]);ctx.closePath();ctx.fill();ctx.stroke()}
 }
 return {setSize(w,h){const scale=Math.min(1,950/w,720/h);width=Math.round(w*scale);height=Math.round(h*scale);canvas.width=width;canvas.height=height;last=0;},render};
}
