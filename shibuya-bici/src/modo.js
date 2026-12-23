// Día/noche y lluvia: valores comunes a todos los materiales, y el mapa de luz de la calle (neones, tiendas y farolas).
import * as THREE from 'three';import {uniform,uniformArray,normalWorld,select,texture,vec2,vec3,float,exp,Loop,Fn,int,smoothstep,dot,length,normalize,max} from 'three/tsl';
export const N=uniform(0),L=uniform(0),cae=uniform(0),reloj=uniform(0);// noche, mojado, lluvia cayendo; segundos de juego, para los semáforos
const T=720,mapa=new Float32Array(T*T*3),datos=new Uint8Array(T*T*4),tx=new THREE.DataTexture(datos,T,T);tx.minFilter=tx.magFilter=THREE.LinearFilter;tx.generateMipmaps=false;
export function luzEn(x,z,r,g,b,s){const c=(x+720)/2,d=(z+720)/2,q=s/2,R=Math.ceil(q*3);for(let j=Math.max(0,Math.floor(d-R));j<=Math.min(T-1,d+R);j++)for(let i=Math.max(0,Math.floor(c-R));i<=Math.min(T-1,c+R);i++){const e=Math.exp(-((i+.5-c)**2+(j+.5-d)**2)/(2*q*q)),k=(j*T+i)*3;mapa[k]+=r*e;mapa[k+1]+=g*e;mapa[k+2]+=b*e}}
export function cierraLuz(){for(let k=0;k<T*T;k++){const v=[mapa[k*3],mapa[k*3+1],mapa[k*3+2]],m=Math.max(...v),g=(v[0]+v[1]+v[2])/3,q=1/(1+m*.55);/* comprime lo que suma mucho */for(let d=0;d<3;d++)datos[k*4+d]=Math.sqrt(Math.min(1,Math.max(0,g+(v[d]-g)*.85)*q/1.8))*255;datos[k*4+3]=255}tx.needsUpdate=true}
// luz que llega a un punto a `h` metros del suelo
export const luz=(xz,h=float(0),alcance=7)=>{const c=texture(tx,xz.add(720).div(1440)).level(0).rgb;return c.mul(c).mul(vec3(.55,.62,.8)).add(vec3(.05,.052,.06)).mul(exp(max(h,0).div(-alcance))).mul(N)};
// lo mismo para algo con volumen: la cara que mira a los letreros recibe más que la de atrás
export const luzDe=(xz,h,alcance)=>{const n=normalWorld.xz.mul(2.4);return max(luz(xz.add(n),h,alcance).mul(1.7).sub(luz(xz.sub(n),h,alcance).mul(.7)),luz(xz,h,alcance).mul(.3))};
// faros: los coches más cercanos y la bici (x, z, dirección)
export const NF=10,faros=uniformArray(Array.from({length:NF},()=>new THREE.Vector4(1e5,1e5,0,1)));
export const luzFaros=Fn(([xz])=>{const s=float(0).toVar();Loop({start:int(0),end:int(NF),type:'int'},({i})=>{const f=faros.element(i),d=xz.sub(f.xy),a=dot(d,f.zw),b=length(d.sub(f.zw.mul(a)));/* el 0 es la bici: óvalo corto en el suelo */const bi=smoothstep(1,.25,length(vec2(a.sub(5.2).div(4.4),b.div(a.max(0).mul(.14).add(.65))))).mul(.38),co=smoothstep(0,2.5,a).mul(exp(a.max(0).div(-9))).mul(exp(b.div(a.max(0).mul(.22).add(.7)).pow(2).negate()));s.addAssign(select(i.equal(0),bi,co))});return s.mul(N)});
