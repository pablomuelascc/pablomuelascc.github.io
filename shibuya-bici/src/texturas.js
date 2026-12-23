// Texturas hechas al vuelo: asfalto con grietas, ruido, hojas y fachadas.
import * as THREE from 'three';
export const azar=s=>()=>{s|=0;s=s+0x6D2B79F5|0;let t=Math.imul(s^s>>>15,1|s);t=t+Math.imul(t^t>>>7,61|t)^t;return((t^t>>>14)>>>0)/4294967296};
const cv=(w,h)=>{const c=document.createElement('canvas');c.width=w;c.height=h;return[c,c.getContext('2d',{willReadFrequently:true})]};
const tx=(c,srgb,rep=true)=>{const t=new THREE.CanvasTexture(c);t.colorSpace=srgb?THREE.SRGBColorSpace:THREE.NoColorSpace;if(rep)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.anisotropy=16;return t};
// ruido repetible en mosaico
export function ruido(n,cel,sem){const r=azar(sem),g=Float32Array.from({length:cel*cel},r),o=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const x=i/n*cel,y=j/n*cel,a=x|0,b=y|0,u=x-a,v=y-b,U=u*u*(3-2*u),V=v*v*(3-2*v),A=(a+1)%cel,B=(b+1)%cel;o[j*n+i]=(g[b*cel+a]*(1-U)+g[b*cel+A]*U)*(1-V)+(g[B*cel+a]*(1-U)+g[B*cel+A]*U)*V}return o}
export function asfalto(){const n=1024,[c,x]=cv(n,n),r=azar(5);x.fillStyle='#000';x.fillRect(0,0,n,n);
 // grietas quebradas, de grosor desigual y con ramas; en mosaico
 const raja=(a,b,t,l,w,ram)=>{for(let i=0;i<l;i++){t+=(r()-.5)*(r()<.2?2.2:.7);const e=5+r()*9,p=a+Math.cos(t)*e,q=b+Math.sin(t)*e;x.strokeStyle=`rgba(255,255,255,${.6+r()*.4})`;x.lineWidth=w*(.5+r())*(1-i/l*.6);for(const X of[-n,0,n])for(const Y of[-n,0,n]){x.beginPath();x.moveTo(a+X,b+Y);x.lineTo(p+X,q+Y);x.stroke()}a=p;b=q;if(ram&&r()<.1)raja(a,b,t+(r()<.5?1:-1)*(.6+r()*.8),5+r()*12,w*.6,0)}};for(let k=0;k<7;k++)raja(r()*n,r()*n,r()*6.3,22+r()*34,1.6+r()*1.6,1);
 // rojo: moteado a 5 m; verde: grietas; azul: chicles y gotas secas
 const d=x.getImageData(0,0,n,n),A=ruido(n,6,1),B=ruido(n,37,2),C=ruido(n,256,3);for(let k=0;k<n*n;k++){const g=r();d.data[k*4+1]=d.data[k*4];d.data[k*4]=150+A[k]*38+B[k]*22+(g-.5)*62+(g>.985?60:0);d.data[k*4+2]=0}for(let k=0;k<46;k++){const a=r()*n|0,b=r()*n|0,R=3+r()*4.5;for(let j=-8;j<9;j++)for(let i=-8;i<9;i++)if(Math.hypot(i,j)<R)d.data[(((b+j+n)%n)*n+(a+i+n)%n)*4+2]=255}x.putImageData(d,0,0);
 // árido: piedras de ~1 cm repartidas al azar entre betún. Normal (rg), claridad (b) y altura (a)
 const G=104,o=new Uint8Array(n*n*4),px=new Float32Array(G*G),py=px.slice(),cl=px.slice(),ta=px.slice(),h=new Float32Array(n*n);for(let k=0;k<G*G;k++){px[k]=r();py[k]=r();cl[k]=r();ta[k]=.5+r()*.5}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const u=i/n*G,v=j/n*G,a=u|0,b=v|0;let m=9,q=0;for(let y=-1;y<2;y++)for(let z=-1;z<2;z++){const k=((b+y+G)%G)*G+(a+z+G)%G,e=((a+z+px[k]-u)**2+(b+y+py[k]-v)**2)/ta[k]**2;if(e<m){m=e;q=k}}const k=j*n+i,pi=Math.max(0,1-m*1.5);h[k]=Math.sqrt(pi)*(.6+cl[q]*.4)+C[k]*.25;const f=cl[q]>.93?1.5:cl[q]>.5?.95:.62;o[k*4+2]=Math.min(255,(pi>.12?f*(.75+r()*.35):.34+r()*.12)*150);o[k*4+3]=h[k]*200}
 for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,a=(h[j*n+(i+1)%n]-h[j*n+(i+n-1)%n])*1.1,b=(h[((j+1)%n)*n+i]-h[((j+n-1)%n)*n+i])*1.1,l=Math.hypot(a,b,1);o[k*4]=127.5-a/l*127;o[k*4+1]=127.5-b/l*127}
 const t=new THREE.DataTexture(o,n,n);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=16;t.needsUpdate=true;return{color:tx(c,false),arido:t}}
export function manchas(){const n=512,[c,x]=cv(n,n),d=x.createImageData(n,n),A=ruido(n,5,11),B=ruido(n,19,12),C=ruido(n,90,13),D=ruido(n,8,14);for(let k=0;k<n*n;k++){d.data[k*4]=A[k]*150+B[k]*70+C[k]*35;d.data[k*4+1]=B[k]*120+C[k]*135;d.data[k*4+2]=D[k]*255;d.data[k*4+3]=255}x.putImageData(d,0,0);return tx(c,false)}

// ---- materiales de fachada, cada uno en una capa: normal (rg), claridad (b) y brillo (a)
// 0 azulejo alargado (nichogake), 1 mosaico, 2 hormigón encofrado, 3 enfoscado, 4 chapa, 5 panel
export const ESCALA=[1.866,.8,3.6,2,2.4,3.6];
export const PALETA=['#8f5a46','#a98a70','#c4ab8c','#d9ccb4','#6b5245','#b39a80', '#e9e5da','#f2efe6','#cfd9dc','#e6d9bf','#b8c4bd','#8fa3ad', '#9c9a94','#b3b0a8','#87857f','#a69f93','#bdb9ae','#939698', '#efe6d2','#e6d8bd','#f1ede4','#d8c3a6','#dccfc2','#c9cdbd', '#4b5259','#343b43','#c9ccca','#6f5549','#666d62','#e2dfd6', '#ece9e1','#c8bfae','#d8d9d6','#7d7a74','#b0a28e','#575c60'];
// edificio (número de 0 a 1) y uso → material y color; la misma cuenta está en ciudad.js
const fr=v=>v-Math.floor(v);export const materialDe=(sd,us)=>{const a=fr(sd*17.3+.13),k=us<=.35?(a<.28?0:a<.55?1:a<.88?3:2):(a<.2?0:a<.4?1:a<.6?2:a<.72?3:a<.83?4:5);return[k,k*6+Math.floor(fr(sd*71.9+.57)*6)]};
export function fachadas(){const n=512,D=new Uint8Array(n*n*4*6),r=azar(61),R2=ruido(n,64,71),R1=ruido(n,9,72),R3=ruido(n,200,73);
 const capa=[(x,y)=>{const f=y*28,j=Math.floor(f),u=(x*8+(j%2)*.5)%8,i=Math.floor(u),a=u-i,b=f-j,h=fr(Math.sin(i*12.9+j*78.2)*43758.5),e=Math.min(a*233,(1-a)*233,b*66.6,(1-b)*66.6);return e<3?[0,.62,.05]:[Math.min(1,(e-3)/3.5)*.8+(a-.5)*(h-.5)*.5+(b-.5)*(fr(h*7)-.5)*.35,.8+h*.36,.5]},
 (x,y)=>{const f=y*16,g=x*16,j=Math.floor(f),i=Math.floor(g),a=g-i,b=f-j,h=fr(Math.sin(i*12.9+j*78.2)*43758.5),e=Math.min(a,1-a,b,1-b)*50;return e<2.4?[0,.7,.05]:[Math.min(1,(e-2.4)/4)*.7+(a-.5)*(h-.5)*.4,.92+h*.13,.7]},
 (x,y,k)=>{const a=x*4%1,b=y*2%1,e=Math.min(a*900,(1-a)*900,b*1800,(1-b)*1800),q=[[.22,.17],[.78,.17],[.22,.5],[.78,.5],[.22,.83],[.78,.83]].reduce((m,[u,v])=>Math.min(m,Math.hypot((a-u)*900,(b-v)*1800)),1e9),i=Math.floor(x*4)+4*Math.floor(y*2),h=fr(Math.sin(i*12.9)*43758.5);return e<6?[.1,.7,.05]:q<16?[q<13?-.6:.2,.6,.05]:[.6+R2[k]*.22,.84+h*.12+R1[k]*.16-R3[k]*.08,.18]},
 (x,y,k)=>[R3[k]*.9+R2[k]*.5,.9+R1[k]*.1+R3[k]*.06,.02],
 (x,y)=>{const f=y*16%1,g=x*2%1;return[f<.12?.1:f<.22?.1+(f-.12)*8:f<.8?.9:.9-(f-.8)*4,g<.012?.55:f<.12?.72:.95+R1[(y*n|0)*n+(x*n|0)]*.08,.75]},
 (x,y,k)=>{const a=x*3%1,b=y*6%1,e=Math.min(a*1200,(1-a)*1200,b*600,(1-b)*600),i=Math.floor(x*3)+3*Math.floor(y*6),h=fr(Math.sin(i*12.9+4)*43758.5);return e<7?[0,.5,.05]:[.7+Math.min(1,(e-7)/8)*.3+R3[k]*.05,.9+h*.1+R2[k]*.05,.45]}];
 capa.forEach((f,c)=>{const H=new Float32Array(n*n);for(let j=0;j<n;j++)for(let i=0;i<n;i++){const k=j*n+i,[h,v,b]=f((i+.5)/n,(j+.5)/n,k),q=(c*n*n+k)*4;H[k]=h;D[q+2]=Math.min(255,v*200);D[q+3]=b*255}const F=[1.5,1.2,1.1,1.3,1.6,1.4][c];for(let j=0;j<n;j++)for(let i=0;i<n;i++){const q=(c*n*n+j*n+i)*4,a=(H[j*n+(i+1)%n]-H[j*n+(i+n-1)%n])*F,b=(H[((j+1)%n)*n+i]-H[((j+n-1)%n)*n+i])*F,l=Math.hypot(a,b,1);D[q]=127.5-a/l*127;D[q+1]=127.5-b/l*127}});
 const t=new THREE.DataArrayTexture(D,n,n,6);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t}
