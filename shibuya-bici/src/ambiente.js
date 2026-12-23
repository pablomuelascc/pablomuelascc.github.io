// Cuánto cielo se ve desde cada punto de la calle: oscurece solo la luz ambiente en callejones, bajo los puentes y al pie de las fachadas. Se calcula una vez al cargar.
import * as THREE from 'three';import {Fn,Loop,abs,cos,exp,float,int,max,min,mix,normalWorldGeometry,positionWorld,select,sin,smoothstep,texture,uniform,uv,vec2,vec4} from 'three/tsl';import {alt} from './suelo.js';
const M=720;
export function creaAmbiente(R,E,movil,dSol){
 const ne=(n,o)=>new THREE.RenderTarget(n,n,{type:THREE.HalfFloatType,...o}),n=movil?720:1440,T=ne(n,{}),A=ne(movil?512:1024,{depthBuffer:false});T.texture.minFilter=T.texture.magFilter=THREE.NearestFilter;T.texture.generateMipmaps=A.texture.generateMipmaps=false;
 // altura de lo más alto en cada metro, vista desde arriba
 const c=new THREE.OrthographicCamera(-M,M,M,-M,1,1500);c.position.set(0,900,0);c.up.set(0,0,-1);c.lookAt(0,0,0);c.layers.enable(2);c.updateMatrixWorld();const m=new THREE.MeshBasicNodeMaterial({side:THREE.DoubleSide,fog:false});m.colorNode=vec4(positionWorld.y,0,0,1);
 const a0=R.getRenderTarget(),o0=E.overrideMaterial,s0=R.shadowMap.enabled;R.shadowMap.enabled=false;E.overrideMaterial=m;R.setRenderTarget(T);R.clear();R.render(E,c);E.overrideMaterial=o0;R.shadowMap.enabled=s0;
 const G=new Uint16Array(M*M);for(let j=0;j<M;j++)for(let i=0;i<M;i++)G[j*M+i]=THREE.DataUtils.toHalfFloat(alt(i*2+1-M,j*2+1-M));const g=new THREE.DataTexture(G,M,M,THREE.RedFormat,THREE.HalfFloatType);g.minFilter=g.magFilter=THREE.LinearFilter;g.needsUpdate=true;
 // r: cielo visible; g: altura a la que ya se ve entero; b: techo que hay encima; a: luz que entra por los lados si está cubierto
 const q=new THREE.MeshBasicNodeMaterial(),al=p=>texture(T.texture,p).level(0).r,su=p=>texture(g,p).level(0).r;q.fragmentNode=Fn(()=>{const u=uv(),t=al(u).toVar(),s=su(u).toVar(),cu=t.sub(s).greaterThan(2.6).toVar(),b=select(cu,t,s).toVar(),V=float(0).toVar(),H=float(0).toVar(),C=float(0).toVar();
  Loop(12,({i})=>{const w=float(i).mul(6.28318/12).add(.13),d=vec2(cos(w),sin(w)).toVar(),tg=float(0).toVar(),hm=b.toVar(),sal=float(60).toVar(),r=float(1.5).toVar();Loop({start:int(0),end:int(11),type:'int',name:'k'},()=>{const p=u.add(d.mul(r).div(2*M)),h=al(p).toVar();tg.assign(max(tg,h.sub(b).div(r)));sal.assign(min(sal,select(h.sub(su(p)).lessThan(2.6),r,float(60))));hm.assign(max(hm,h));r.mulAssign(1.42)});V.addAssign(float(1).div(tg.mul(tg).add(1)));H.addAssign(hm);C.addAssign(exp(sal.div(-6)))});
  const bo=smoothstep(.46,.499,max(abs(u.x.sub(.5)),abs(u.y.sub(.5))));return vec4(mix(V.div(12),1,bo),H.div(12),t,select(cu,min(C.div(12).mul(1.25),1),float(1)).max(bo))})();
 const Q=new THREE.QuadMesh(q);R.setRenderTarget(A);Q.render(R);R.setRenderTarget(a0);m.dispose();q.dispose();g.dispose();T.dispose();
 // para la adaptación del ojo: parte de la calzada que da al sol en los 25 m de delante
 let H=null;const N=A.width;R.readRenderTargetPixelsAsync(A,0,0,N,N).then(p=>{H=new Float32Array(N*N);for(let i=0;i<N*N;i++)H[i]=THREE.DataUtils.fromHalfFloat(p[i*4+2])});
 const claro=(x,z,fx,fz)=>{if(!H)return 1;let n=0;for(let k=1;k<6;k++){const X=x+fx*k*5,Z=z+fz*k*5,y=alt(X,Z);let l=1;for(let s=2;s<160&&l;s+=4){const i=Math.floor((X+dSol.x*s+M)/(2*M)*N),j=Math.floor((Z+dSol.z*s+M)/(2*M)*N);if(i>=0&&j>=0&&i<N&&j<N&&H[j*N+i]>y+.5+dSol.y*s)l=0}n+=l}return n/5};
 const fu=uniform(1),P=positionWorld,k=texture(A.texture,P.xz.add(normalWorldGeometry.xz.mul(2.2)).div(2*M).add(.5)).level(0);
 // las paredes de enfrente también rebotan luz: nunca baja a cero
 const v=mix(k.r,1,smoothstep(0,1,P.y.sub(1).div(k.g.max(3)).clamp(0,1))).mul(mix(k.a,1,smoothstep(k.b.sub(1.4),k.b.sub(.5),P.y)));return{nodo:mix(float(1),v.mul(.78).add(.22),fu),fu,claro}}
