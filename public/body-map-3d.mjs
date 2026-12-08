// A turnable 3D body for marking where a symptom is felt.
// One smooth figure, painted by region. The figure faces the camera at the start:
// the patient's right is on the viewer's left (negative x). The labels "Your right"
// and "Your left" are attached to the body, so they stay correct when it is turned.
import * as THREE from './vendor/three.module.min.js';

const SKIN=new THREE.Color(0xe6e0d6),ON=new THREE.Color(0x2f8f8b),PALE=new THREE.Color(0xc2e2de),HOVER=new THREE.Color(0x93cbc6),HAIR=new THREE.Color(0xb8a58f),LABEL='#2f3f36';
let lastYaw=0;
const live=new Set();

export function supported(){
 try{const c=document.createElement('canvas');return !!(window.WebGLRenderingContext&&(c.getContext('webgl2')||c.getContext('webgl')));}catch{return false;}
}

// ---- which region a point on the body belongs to -------------------------------
const sideOf=x=>x<0?'right':'left';
export function regionAt(kind,p){
 const {x,y,z}=p,ax=Math.abs(x),side=sideOf(x);
 switch(kind){
  case 'head':return z<-0.05&&y>1.53?'headBack':'head-'+side;
  case 'neck':return z>=0?'neckFront':'neckBack';
  case 'hand':return 'hand-'+side;
  case 'foot':return 'foot-'+side;
  case 'arm':return y>1.315?'shoulder-'+side:y>1.08?'upperArm-'+side:'forearm-'+side;
  case 'leg':return y>0.56?'thigh-'+side:y>0.41?'knee-'+side:'lowerLeg-'+side;
  default:{
   if(y>1.33&&ax>0.12)return 'shoulder-'+side;
   if(y>1.17&&y<=1.33&&ax>0.15&&Math.abs(z)<0.05)return 'underarm-'+side;
   if(y<0.95&&ax>0.15&&Math.abs(z)<0.05)return 'hip-'+side;
   if(z>0.012){
    if(y>1.15)return ax<0.022?'breastbone':'breast-'+side;
    if(y>0.99)return 'abdomenUpper-'+side;
    if(y>0.86)return 'abdomenLower-'+side;
    return ax>0.115?'hip-'+side:'abdomenLower-'+side;
   }
   if(y>1.18)return 'upperBack-'+side;
   if(y>0.97)return 'lowerBack-'+side;
   return 'buttock-'+side;
  }
 }
}

// ---- building the body --------------------------------------------------------
function fromRings(rings,capStart,capEnd){
 const M=rings[0].length,pos=[],idx=[];
 for(const ring of rings)for(const v of ring)pos.push(v.x,v.y,v.z);
 for(let i=0;i<rings.length-1;i++)for(let j=0;j<M;j++){
  const a=i*M+j,b=i*M+(j+1)%M,c=(i+1)*M+j,d=(i+1)*M+(j+1)%M;
  idx.push(a,c,b,b,c,d);
 }
 const centre=(ring,toward)=>{const c=new THREE.Vector3();ring.forEach(v=>c.add(v));return c.multiplyScalar(1/M).add(toward);};
 if(capStart){const ci=pos.length/3,c=centre(rings[0],new THREE.Vector3(0,-0.002,0));pos.push(c.x,c.y,c.z);for(let j=0;j<M;j++)idx.push(ci,j,(j+1)%M);}
 if(capEnd){const base=(rings.length-1)*M,ci=pos.length/3,c=centre(rings[rings.length-1],new THREE.Vector3(0,0.002,0));pos.push(c.x,c.y,c.z);for(let j=0;j<M;j++)idx.push(ci,base+(j+1)%M,base+j);}
 const g=new THREE.BufferGeometry();g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(idx);g.computeVertexNormals();return g;
}
// Breasts are part of the chest surface: a soft, slightly fuller-below swelling on each side.
function breast(x,y){
 let out=0;
 for(const cx of [-0.083,0.083]){
  const dx=(x-cx)/0.062,dy=(y-1.228)/(y<1.228?0.062:0.048);
  out+=0.05*Math.exp(-(dx*dx+dy*dy));
 }
 return out;
}
function torsoGeometry(){
 // [half width, height, half depth] — a slim, softly curved torso from hips to shoulders
 const key=[[0.150,0.80,0.092],[0.183,0.87,0.104],[0.172,0.94,0.100],[0.142,1.04,0.086],[0.138,1.10,0.086],[0.150,1.19,0.092],[0.164,1.27,0.094],[0.178,1.34,0.086],[0.150,1.405,0.070],[0.098,1.435,0.062],[0.062,1.462,0.055]];
 const curve=new THREE.CatmullRomCurve3(key.map(([a,y,b])=>new THREE.Vector3(a,y,b)),false,'catmullrom',0.5);
 const N=120,M=128,rings=[],n=2.5;
 for(let i=0;i<=N;i++){
  const t=i/N,{x:a,y,z:b}=curve.getPoint(t),ring=[];
  for(let j=0;j<M;j++){
   const th=(j/M)*Math.PI*2,c=Math.cos(th),s=Math.sin(th);
   const x=a*Math.sign(c)*Math.pow(Math.abs(c),2/n);let z=b*Math.sign(s)*Math.pow(Math.abs(s),2/n)+0.006;
   if(z>0)z+=breast(x,y);
   ring.push(new THREE.Vector3(x,y,z));
  }
  rings.push(ring);
 }
 return fromRings(rings,true,true);
}
function tubeGeometry(points,radii,{depth=0.88,rings=90,M=48,roundEnd=true}={}){
 const curve=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)),false,'catmullrom',0.5);
 const radiusAt=t=>{const f=t*(radii.length-1),i=Math.min(Math.floor(f),radii.length-2),u=f-i,s=u*u*(3-2*u);return radii[i]*(1-s)+radii[i+1]*s;};
 const out=[],eps=0.07;
 for(let i=0;i<=rings;i++){
  const t=i/rings,c=curve.getPoint(t);let r=radiusAt(t);
  const edge=roundEnd?Math.min(t,1-t):t;if(edge<eps){const u=edge/eps;r*=Math.sqrt(Math.max(0,1-(1-u)*(1-u)));}
  const ring=[];for(let j=0;j<M;j++){const th=(j/M)*Math.PI*2;ring.push(new THREE.Vector3(c.x+r*Math.cos(th),c.y,c.z+r*depth*Math.sin(th)));}
  out.push(ring);
 }
 return fromRings(out,false,false);
}
function ellipsoid(center,scale,seg=[40,28]){
 const g=new THREE.SphereGeometry(1,seg[0],seg[1]);g.applyMatrix4(new THREE.Matrix4().compose(new THREE.Vector3(...center),new THREE.Quaternion(),new THREE.Vector3(...scale)));return g;
}
function labelSprite(text,x,y){
 const canvas=document.createElement('canvas');canvas.width=256;canvas.height=64;
 const g=canvas.getContext('2d');g.font='600 34px system-ui,sans-serif';g.textAlign='center';g.textBaseline='middle';
 g.fillStyle='rgba(255,254,249,.94)';const w=g.measureText(text).width+28;g.beginPath();g.roundRect?g.roundRect(128-w/2,10,w,44,18):g.rect(128-w/2,10,w,44);g.fill();
 g.fillStyle=LABEL;g.fillText(text,128,33);
 const tex=new THREE.CanvasTexture(canvas);tex.colorSpace=THREE.SRGBColorSpace;
 const sprite=new THREE.Sprite(new THREE.SpriteMaterial({map:tex,depthTest:false,transparent:true}));
 sprite.scale.set(0.5,0.125,1);sprite.position.set(x,y,0.05);sprite.renderOrder=10;return sprite;
}
function bodyParts(){
 const parts=[{kind:'torso',geometry:torsoGeometry()}];
 for(const s of [-1,1]){
  // breast contour, hips and legs, arms, hands, feet
  parts.push({kind:'arm',geometry:tubeGeometry([[s*0.205,1.385,0],[s*0.262,1.10,-0.004],[s*0.296,0.83,0.032]],[0.052,0.041,0.031],{roundEnd:false})});
  parts.push({kind:'hand',geometry:ellipsoid([s*0.302,0.775,0.034],[0.034,0.072,0.024])});
  parts.push({kind:'leg',geometry:tubeGeometry([[s*0.086,0.86,0],[s*0.092,0.46,0.008],[s*0.09,0.06,0]],[0.088,0.056,0.038],{depth:0.95,roundEnd:false})});
  parts.push({kind:'foot',geometry:ellipsoid([s*0.09,0.04,0.058],[0.042,0.042,0.112])});
 }
 parts.push({kind:'neck',geometry:tubeGeometry([[0,1.39,0.002],[0,1.53,0.012]],[0.052,0.046],{depth:0.95,rings:24,M:40})});
 parts.push({kind:'head',geometry:ellipsoid([0,1.64,0.008],[0.087,0.114,0.1],[72,52])});
 return parts;
}

export function mount(stage,{sites=[],marks=[],fill=true,brush=0.055,mode='mark',onPaint=()=>{},onErase=()=>{}}={}){
 const renderer=new THREE.WebGLRenderer({antialias:true,alpha:true});
 renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,2));
 const dom=renderer.domElement;dom.className='bm-canvas';dom.setAttribute('role','img');
 dom.setAttribute('aria-label','Turnable 3D body. Drag on the body to shade a spot; drag the empty space beside it to turn it. The same places are available on the flat map.');
 stage.replaceChildren(dom);
 const scene=new THREE.Scene();
 const camera=new THREE.PerspectiveCamera(30,3/4,0.1,20);camera.position.set(0,1.0,4.1);camera.lookAt(0,0.92,0);
 scene.add(new THREE.HemisphereLight(0xffffff,0xb9b3a8,1.5));
 const key=new THREE.DirectionalLight(0xffffff,1.5);key.position.set(1.5,2.5,3);scene.add(key);
 const fillLight=new THREE.DirectionalLight(0xffffff,0.7);fillLight.position.set(-2,1.2,-3);scene.add(fillLight);
 const body=new THREE.Group();scene.add(body);
 const material=new THREE.MeshStandardMaterial({vertexColors:true,roughness:0.82,metalness:0});
 const meshes=[];
 for(const part of bodyParts()){
  const g=part.geometry,count=g.attributes.position.count,ids=new Array(count),p=new THREE.Vector3();
  for(let i=0;i<count;i++){p.fromBufferAttribute(g.attributes.position,i);ids[i]=regionAt(part.kind,p);}
  g.setAttribute('color',new THREE.BufferAttribute(new Float32Array(count*3),3));
  const mesh=new THREE.Mesh(g,material);mesh.userData={kind:part.kind,ids};body.add(mesh);meshes.push(mesh);
 }
 const skinMat=new THREE.MeshStandardMaterial({color:SKIN,roughness:0.85}),darkMat=new THREE.MeshStandardMaterial({color:0x5b4f47,roughness:0.6}),lipMat=new THREE.MeshStandardMaterial({color:0xc0948a,roughness:0.7});
 const deco=(geo,mat)=>{const m=new THREE.Mesh(geo,mat);m.raycast=()=>{};body.add(m);};
 deco(ellipsoid([0,1.632,0.1],[0.011,0.017,0.016],[18,12]),skinMat); // nose
 for(const s of [-1,1]){
  deco(ellipsoid([s*0.032,1.662,0.0945],[0.0075,0.0075,0.004],[12,10]),darkMat); // eyes
  deco(ellipsoid([s*0.088,1.64,0.0],[0.009,0.024,0.017],[14,10]),skinMat); // ears
 }
 const smile=new THREE.Mesh(new THREE.TorusGeometry(0.02,0.0028,8,20,Math.PI*0.7),lipMat);smile.rotation.z=Math.PI*1.15;smile.position.set(0,1.607,0.1);smile.scale.set(1,0.8,0.5);smile.raycast=()=>{};body.add(smile);
 body.add(labelSprite('Your right',-0.58,1.0),labelSprite('Your left',0.58,1.0));
 let selected=new Set(sites),spots=marks.map(m=>({...m})),showFill=fill,size=brush,hover=null,tool=mode;
 const c=new THREE.Color(),v=new THREE.Vector3();
 const blend=(from,to,w)=>from.lerp(to,w);
 const falloff=d=>{if(d>=1)return 0;const u=1-d*d;return u*u;};
 function paint(){
  for(const mesh of meshes){
   const {ids,kind}=mesh.userData,pos=mesh.geometry.attributes.position,col=mesh.geometry.attributes.color;
   const mine=spots.filter(m=>m.kind===kind),h=hover&&hover.kind===kind?hover:null;
   for(let i=0;i<ids.length;i++){
    v.fromBufferAttribute(pos,i);
    c.copy(showFill&&selected.has(ids[i])?PALE:(kind==='head'&&(v.z<0.015||(v.y>1.71&&v.z<0.07))?HAIR:SKIN));
    if(mine.length||h){
     let rest=1;
     for(const m of mine){const dx=(v.x-m.x)/m.r;if(dx>1||dx<-1)continue;const dy=(v.y-m.y)/m.r;if(dy>1||dy<-1)continue;const dz=(v.z-m.z)/m.r;if(dz>1||dz<-1)continue;const w=falloff(Math.sqrt(dx*dx+dy*dy+dz*dz));if(w>0)rest*=1-0.42*w;}
     const strength=1-rest;if(strength>0.002)blend(c,ON,Math.min(1,strength*1.15));
     if(h){const d=Math.hypot(v.x-h.x,v.y-h.y,v.z-h.z)/size;const w=falloff(d)*0.55*(1-strength);if(w>0)blend(c,HOVER,w);}
    }
    col.setXYZ(i,c.r,c.g,c.b);
   }
   col.needsUpdate=true;
  }
 }
 let yaw=lastYaw,target=null,raf=0,disposed=false;
 const render=()=>{raf=0;if(disposed)return;
  if(target!==null){const d=target-yaw;if(Math.abs(d)<0.003){yaw=target;target=null;}else yaw+=d*0.18;}
  body.rotation.y=yaw;lastYaw=yaw;renderer.render(scene,camera);if(target!==null)raf=requestAnimationFrame(render);};
 const request=()=>{if(!raf&&!disposed)raf=requestAnimationFrame(render);};
 function resize(){const w=Math.max(160,stage.clientWidth||240);renderer.setSize(w,Math.round(w*4/3),false);dom.style.width='100%';dom.style.height='auto';dom.style.aspectRatio='3 / 4';request();}
 const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;ro?.observe(stage);resize();paint();request();
 // pointer: drag to turn, tap to place or remove a small spot
 const ray=new THREE.Raycaster(),ndc=new THREE.Vector2(),local=new THREE.Vector3();
 const pick=e=>{
  const r=dom.getBoundingClientRect();ndc.set(((e.clientX-r.left)/r.width)*2-1,-((e.clientY-r.top)/r.height)*2+1);ray.setFromCamera(ndc,camera);
  const hit=ray.intersectObjects(meshes,false)[0];if(!hit)return null;
  local.copy(hit.point);body.worldToLocal(local);const kind=hit.object.userData.kind;
  return {kind,x:+local.x.toFixed(4),y:+local.y.toFixed(4),z:+local.z.toFixed(4),region:regionAt(kind,local)};
 };
 let down=null,pending=null,lastPaint=null,stroke=0;
 const near=(a,b,d)=>a&&b&&a.kind===b.kind&&Math.hypot(a.x-b.x,a.y-b.y,a.z-b.z)<d;
 const applyTool=()=>{dom.style.touchAction=tool==='turn'?'pan-y':'none';dom.style.cursor=tool==='turn'?'grab':'crosshair';};
 dom.addEventListener('pointerdown',e=>{
  down={x:e.clientX,y:e.clientY,yaw,moved:false,spin:tool==='turn'};dom.setPointerCapture?.(e.pointerId);
  if(tool!=='turn'){const h=(e.shiftKey||e.button===2)?null:pick(e);if(h){stroke=Date.now();lastPaint=h;(tool==='erase'?onErase:onPaint)(h,{stroke});}else{lastPaint=null;down.spin=true;}}
 });
 dom.addEventListener('pointermove',e=>{
  if(down){
   if(!down.spin){const h=pick(e);if(h&&!near(h,lastPaint,size*0.45)){lastPaint=h;(tool==='erase'?onErase:onPaint)(h,{stroke});}return;}
   const dx=e.clientX-down.x;if(Math.abs(dx)>5||Math.abs(e.clientY-down.y)>5)down.moved=true;if(down.moved){target=null;yaw=down.yaw+dx*0.012;request();}return;
  }
  const h=pick(e);dom.style.cursor=h?(tool==='turn'?'pointer':'crosshair'):'grab';
  if(tool!=='mark')return;
  if(!!h!==!!hover||(h&&hover&&Math.hypot(h.x-hover.x,h.y-hover.y,h.z-hover.z)>0.006)){hover=h;if(!pending)pending=requestAnimationFrame(()=>{pending=null;if(!disposed){paint();request();}});}
 });
 const end=()=>{down=null;lastPaint=null;};
 dom.addEventListener('contextmenu',e=>e.preventDefault());
 dom.addEventListener('wheel',e=>{if(Math.abs(e.deltaX)>Math.abs(e.deltaY)){e.preventDefault();target=null;yaw+=e.deltaX*0.01;request();}},{passive:false});
 dom.addEventListener('pointerup',end);dom.addEventListener('pointercancel',end);
 dom.addEventListener('pointerleave',()=>{if(hover&&!down){hover=null;paint();request();}});
 applyTool();
 const handle={
  update(next={}){if(next.sites)selected=new Set(next.sites);if(next.marks)spots=next.marks.map(m=>({...m}));if('fill' in next)showFill=!!next.fill;paint();request();},
  setBrush(r){size=r;},
  setMode(m){tool=m==='turn'?'turn':m==='erase'?'erase':'mark';hover=null;applyTool();paint();request();},
  turnTo(deg){target=deg*Math.PI/180;request();},
  turnBy(deg){const base=target!==null?target:yaw;target=base+deg*Math.PI/180;request();},
  get yaw(){return yaw;},
  dispose(){if(disposed)return;disposed=true;cancelAnimationFrame(raf);if(pending)cancelAnimationFrame(pending);ro?.disconnect();live.delete(handle);
   scene.traverse(o=>{o.geometry?.dispose?.();const m=o.material;if(m){m.map?.dispose?.();m.dispose?.();}});
   renderer.dispose();renderer.forceContextLoss?.();dom.remove();}
 };
 live.add(handle);return handle;
}
export function disposeAll(){for(const h of [...live])h.dispose();}
