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
// ---- piel: media cara de frente (la otra es su espejo), 10 x 20 cm desde y=1,48 m, a 0,13 mm por punto, y un mosaico de 3 cm de poros. Los relieves van como pendientes, que se apagan solas de lejos
export function pieles(){const w=768,h=1536,E=w/.1,r=azar(31),campo=()=>new Float32Array(w*h),
 // trazo de grosor y fuerza variables; donde se pisan manda el más fuerte
 raya=(F,ps,g,k,g1=g,k1=k)=>{for(let s=0;s<ps.length-1;s++){const[a,b]=ps[s],[c,d]=ps[s+1],n=Math.ceil(Math.hypot(c-a,d-b)*E/1.2)+1;for(let i=0;i<=n;i++){const t=i/n,u=(s+t)/(ps.length-1),G=(g+(g1-g)*u)*E,K=(k+(k1-k)*u)*(g>.0004?Math.min(1,u*5):1),X=(a+(c-a)*t)*E,Y=(b+(d-b)*t-1.48)*E,q=Math.ceil(G*2.2);for(let y=Math.max(0,Y-q|0);y<=Math.min(h-1,Y+q);y++)for(let x=Math.max(0,X-q|0);x<=Math.min(w-1,X+q);x++){const v=K*Math.exp(-((x-X)**2+(y-Y)**2)/(G*G));if(v>F[y*w+x])F[y*w+x]=v}}}},
 curva=(...p)=>{const o=[],n=p.length-1;for(let s=0;s<n;s++)for(let i=0;i<8;i++){const t=i/8,g=k=>p[Math.max(0,Math.min(n,k))],a=g(s-1),b=g(s),c=g(s+1),d=g(s+2);o.push([0,1].map(j=>b[j]+.5*t*(c[j]-a[j]+t*(2*a[j]-5*b[j]+4*c[j]-d[j]+t*(3*(b[j]-c[j])+d[j]-a[j])))))}o.push(p[n]);return o},
 pest=campo(),ceja=campo(),comun=campo(),edad=campo(),borde=x=>1.6102-((x-.033)/.0112)**2*.0035;
 // pestañas en abanico; las de abajo, cortas y claras
 for(let k=0;k<74;k++){const x=.0205+k/73*.0232+(r()-.5)*.0003,f=(x-.0315)/.0112,l=.0019+r()*.0013+Math.max(0,f)*.0012,y=borde(x)-.0003;raya(pest,[[x,y],[x+f*.0007,y+l*.55],[x+f*.0019+.0002,y+l]],.00013,.95,.00006,.35)}
 for(let k=0;k<34;k++){const x=.024+k/33*.019,f=(x-.0325)/.0105,y=1.6021+f*f*.0022;raya(pest,[[x,y],[x+f*.0008+.0002,y-.0011-r()*.0006]],.0001,.5,.00006,.2)}
 // cejas: pelillos que arrancan hacia arriba junto a la nariz y se tumban hacia la sien
 raya(ceja,curva([.019,1.6243],[.031,1.6262],[.042,1.6255],[.05,1.6222]),.002,.8,.0008,.6);for(let k=0;k<520;k++){const u=r()**.9,x=.0165+u*.0365,al=(.0029-.0021*u**1.6)*(u<.12?.55+u*3.7:1),v=(r()*2-1),y=1.6236+Math.sin(Math.min(1,u*1.25)*1.9)*.0024-u*u*.0014+v*al,a=(1.25-Math.min(1,u*2.6)*.95)-v*.35-(u>.7?.25:0)+(r()-.5)*.25,l=.0032+r()*.0022;raya(ceja,[[x,y],[x+Math.cos(a)*l*.6,y+Math.sin(a)*l*.6],[x+Math.cos(a-.2)*l,y+Math.sin(a-.25)*l]],.00015,.75+r()*.25,.00007,.35)}
 // labios: arco de Cupido, estrías verticales; pliegue del párpado
 const la=x=>1.5302+.0067*Math.max(0,1-(x/.0238)**2)**.8-.0011*Math.exp(-((x/.0032)**2)),lb=x=>1.5302-.0086*Math.max(0,1-(x/.0222)**2)**.62;
 for(let k=0;k<30;k++){const x=k*.00076+r()*.0004,i=x*.16;raya(comun,[[x,1.5308],[x+i,la(x)-.0006]],.00024,.5+r()*.5,.0002,.1);raya(comun,[[x+.0003,1.5297],[x+i*.7,1.5297+(lb(x)-1.5297)*(.5+r()*.4)]],.00026,.6+r()*.4,.0002,.1)}
 raya(comun,curva([.0215,1.6088],[.026,1.6121],[.0325,1.6132],[.039,1.6117],[.0445,1.6072]),.0006,1.5,.0005,.7);
 // edad: frente, entrecejo, patas de gallo, bolsas, surco de la nariz a la boca y comisuras
 [1.6385,1.6465,1.6545,1.6625].forEach((y,k)=>raya(edad,curva([0,y-.0012],[.012,y+r()*.001],[.026,y+.0014],[.036,y-.0004],[.046,y-.004]),.001,.75,.0006,.15));raya(edad,curva([.0075,1.613],[.0066,1.621],[.0082,1.63]),.0009,.7,.0006,.1);
 [[.0125,.0075],[.0145,.003],[.0145,-.002],[.013,-.007],[.01,-.0115]].forEach(([a,b])=>raya(edad,curva([.0475,1.6062+b*.18],[.0475+a*.5,1.6062+b*.52],[.0475+a,1.6062+b]),.0006,.85,.0004,.1));
 raya(edad,curva([.0185,1.5985],[.026,1.5925],[.035,1.5915],[.0445,1.5975]),.0012,.95,.0007,.15);raya(edad,curva([.0205,1.601],[.028,1.5976],[.038,1.5985]),.0006,.5,.0004,.1);raya(edad,curva([.0195,1.571],[.0255,1.558],[.0315,1.542],[.0325,1.53]),.0014,1.1,.0009,.2);raya(edad,curva([.0255,1.527],[.0285,1.517],[.029,1.504]),.001,.8,.0007,.1);for(let k=0;k<7;k++){const x=.002+k*.0031;raya(edad,[[x,la(x)+.001],[x*1.06,la(x)+.0055+r()*.002]],.0005,.4,.0003,.1)}
 const n=w*h,A=new Uint8Array(n*4),B=new Uint8Array(n*4),b8=v=>Math.max(0,Math.min(255,v)),suave=(a,b,v)=>{const t=Math.max(0,Math.min(1,(v-a)/(b-a)));return t*t*(3-2*t)};
 for(let j=0;j<h;j++)for(let i=0;i<w;i++){const k=j*w+i,q=k*4,x=i/E,y=1.48+j/E,pen=(F,f)=>[(F[k-(i>0)]-F[k+(i<w-1)])*f*E/2,(F[j?k-w:k]-F[j<h-1?k+w:k])*f*E/2];const c=pen(comun,.00012),e=pen(edad,.00085);A[q]=b8(pest[k]*255);A[q+1]=b8(ceja[k]*255);A[q+2]=b8(128+c[0]*127);A[q+3]=b8(128+c[1]*127);B[q]=b8(128+e[0]*127);B[q+1]=b8(128+e[1]*127);B[q+2]=b8(edad[k]*230);B[q+3]=255*(x<.0238?suave(.0011,-.0015,Math.max(y-la(x),lb(x)-y))*suave(.0236,.0205,x):0)}
 // poros, surcos finísimos y bultitos de unos milímetros
 const m=512,H=new Float32Array(m*m),Ra=ruido(m,14,41),Rb=ruido(m,64,42),Rc=ruido(m,128,43),P=new Uint8Array(m*m*4),L=m/.03;for(let k=0;k<m*m;k++)H[k]=Ra[k]*.00013+Rb[k]*.00003+Rc[k]*.000018;
 for(let k=0;k<1500;k++){const X=r()*m,Y=r()*m,g=1.7+r()*1.5,f=.00002+r()*.00004,q=Math.ceil(g*2);for(let y=-q;y<=q;y++)for(let x=-q;x<=q;x++)H[((Y+y+m|0)%m)*m+(X+x+m|0)%m]-=f*Math.exp(-(x*x+y*y)/(g*g))}
 for(let j=0;j<m;j++)for(let i=0;i<m;i++){const k=j*m+i,a=(H[j*m+(i+1)%m]-H[j*m+(i+m-1)%m])*L/2,b=(H[((j+1)%m)*m+i]-H[((j+m-1)%m)*m+i])*L/2;P.set([b8(128+a*254),b8(128+b*254),b8((H[k]-Ra[k]*.00013)*2.4e6+130),255],k*4)}
 return[[A,w,h],[B,w,h],[P,m,m]].map(([D,a,b])=>{const t=new THREE.DataTexture(D,a,b);if(a===b)t.wrapS=t.wrapT=THREE.RepeatWrapping;t.minFilter=THREE.LinearMipmapLinearFilter;t.magFilter=THREE.LinearFilter;t.generateMipmaps=true;t.anisotropy=8;t.needsUpdate=true;return t})}
