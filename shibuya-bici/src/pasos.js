// Pasos de cebra: de cada línea de cruce de OpenStreetMap saca el tramo de calzada con acera a los dos lados.
export function tramos(pasos,mask){const out=[],fuera=(x,z,u,v)=>{/* prolonga hasta pisar acera */for(let s=0;s<9;s+=.5){const X=x+u*s,Z=z+v*s,m=mask(X,Z);if(m===2)return[X+u*.7,Z+v*.7];if(m===3||m===0)return s>0&&s<1.5?[x,z]:null}return null};
 for(const p of pasos){const q=[];for(let i=1;i<p.length;i++){const a=p[i-1],c=p[i],L=Math.hypot(c[0]-a[0],c[1]-a[1]);for(let s=0;s<L;s+=.5)q.push([a[0]+(c[0]-a[0])*s/L,a[1]+(c[1]-a[1])*s/L])}q.push(p.at(-1));
  for(let i=0;i<q.length;i++){if(mask(...q[i])!==1)continue;let j=i;while(j+1<q.length&&mask(...q[j+1])!==2&&mask(...q[j+1])!==3)j++;const a=q[i],c=q[j],L=Math.hypot(c[0]-a[0],c[1]-a[1]);i=j;if(L<3||L>58)continue;const u=(c[0]-a[0])/L,v=(c[1]-a[1])/L,A=fuera(...a,-u,-v),B=fuera(...c,u,v);if(!A||!B)continue;const D=Math.hypot(B[0]-A[0],B[1]-A[1]);let cal=0,mal=0;for(let s=0;s<D;s+=1){const m=mask(A[0]+u*s,A[1]+v*s);if(m===1)cal++;if(m===3)mal++}if(mal||cal<4||cal<D*.55)continue;
   const mx=(A[0]+B[0])/2,mz=(A[1]+B[1])/2;if(out.some(o=>Math.hypot(o.mx-mx,o.mz-mz)<3&&Math.abs(o.u*u+o.v*v)>.9))continue;out.push({a:A,b:B,u:(B[0]-A[0])/D,v:(B[1]-A[1])/D,L:D,mx,mz,gran:Math.hypot(mx,mz)<46})}}
 return out}
// distancia de un punto al eje del tramo (para saber si alguien va por el paso)
export const alPaso=(o,x,z)=>{const t=Math.max(0,Math.min(o.L,(x-o.a[0])*o.u+(z-o.a[1])*o.v));return Math.hypot(x-o.a[0]-o.u*t,z-o.a[1]-o.v*t)};
