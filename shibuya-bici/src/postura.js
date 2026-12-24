// Posturas: de lo que hace cada persona a los ángulos de sus articulaciones. Las mismas cuentas mueven la malla en la tarjeta gráfica (gente.js).
export const HOM=1.375,CODO=1.13,CAD=.92,ROD=.49,XH=.17,XB=.226;const{sin,cos,max,min,abs,PI}=Math;
// índice: 0-1 cadera izq/der, 2-3 rodilla, 4-5 hombro, 6-7 codo, 8 inclinación, 9 cabeza abajo, 10 cabeza a un lado, 11 antebrazos hacia dentro, 12-13 brazos abiertos, 14 altura, 15-16 pie arriba, 17 giro de hombros contra cadera, 18 peso hacia un lado, 19 dedos doblados, 20-21 puntas hacia fuera, 22 cabeza ladeada
export const J=new Float32Array(23);const pul=(t,p)=>{const x=(t%p+p)%p/p;return x<.5?sin(x*2*PI)**2:0};
const dos=(k,v)=>{J[k]=J[k+1]=v};
// vaivén irregular y lento, entre -1 y 1: nadie está quieto del todo
const va=(t,s)=>sin(t*.7+s)*.5+sin(t*1.13+s*2.1)*.3+sin(t*1.9+s*3.7)*.2;
export const ACTOS={
 movil(g,t){J[5]=.5;J[7]=1.85;J[9]=.5+sin(t*.4+g.f)*.06;J[11]=.5},
 movil2(g,t){dos(4,.5);dos(6,1.75);J[9]=.52;J[11]=.62},
 charla(g,t){/* por turnos: habla con las manos abiertas, una más que la otra, o escucha y asiente */const h=max(0,min(1,sin(t*.45+g.f)*2+.35)),o=h*max(0,min(1,sin(t*.31+g.f*2)*2.5)),b=va(t*3.2,g.f),c=va(t*2.7,g.f+4);J[5]=.08+h*(.3+.13*b);J[7]=.4+h*(1.08+.34*c);J[13]=.05+h*(.13+.1*c);J[4]=.05+o*(.3-.12*b);J[6]=.4+o*(1+.3*b);J[12]=.05+o*(.12+.08*b);J[11]=.3-.28*h;J[19]=.7-.45*h;J[9]=.03+h*.05*b+(1-h)*.13*pul(t+g.f,3.7);J[10]=.26*sin(t*.5+g.f*3)+.05*b;J[22]=.07*va(t*.6,g.f+2);J[8]+=.05*h},
 cruzado(g,t){dos(4,.42);dos(6,1.55);J[11]=1.15;J[10]=.3*sin(t*.4+g.f);J[12]=J[13]=.12;J[22]=.06*va(t*.5,g.f)},
 foto(g,t){dos(4,1.12);dos(6,.95);J[11]=.42;J[8]=.06;J[9]=.05},
 victoria(g,t){J[5]=.55;J[7]=2.2;J[13]=.3+.3*de(g,3.1);J[8]=.04;J[10]=.12;J[9]=-.05;J[11]=-.15;J[19]=.25;J[7]-=.5*de(g,5.7)},
 posa(g,t){J[10]=.15*sin(t*.6+g.f);const m=de(g,9.3);if(m<.4){dos(4,.3);dos(6,.72);J[11]=.8}else if(m<.75){J[4]=-.42;J[6]=1.5;J[12]=.62;J[11]=.95;J[7]=.35}else{J[5]=.35;J[7]=1.9;J[13]=.5+.12*sin(t*5);J[11]=-.2;J[19]=.15}},
 selfi(g,t){J[5]=1.75;J[7]=.12;J[13]=.12;J[9]=-.2},
 reverencia(g,t){const p=pul(t+g.f,5.5);J[8]=.72*p;dos(4,.72*p);J[9]=.25*p;dos(6,.12)},
 folleto(g,t){const p=pul(t+g.f,3.4);J[5]=.45+.75*p;J[7]=.9-.6*p;J[4]=.35;J[6]=1.45;J[11]=.4;J[8]=.16*p;J[10]=.5*sin(t*.35+g.f)},
 cartel(g,t){J[5]=.4;J[7]=1.6;J[10]=.6*sin(t*.5+g.f);J[4]=.9*pul(t+g.f,6);J[6]=.4},
 barrer(g,t){const s=sin(t*2.6+g.f);J[4]=.75+.12*s;J[6]=.95;J[5]=.4+.16*s;J[7]=1.15;J[11]=.75;J[8]=.2;J[9]=.4;J[10]=.15*s},
 grita(g,t){const p=pul(t+g.f,4.2);J[5]=.75;J[7]=2.15;J[11]=.75;J[8]=.12*p;J[10]=.5*sin(t*.4+g.f);J[4]=.3+.9*p;J[6]=.5},
 bastonluz(g,t){J[5]=.75+.55*sin(t*3.2);J[7]=.45;J[13]=.2;J[4]=.55;J[6]=1.2;J[12]=.25;J[10]=.5*sin(t*.4)},
 agachado(g,t){dos(0,2.02);dos(2,2.42);J[8]=.38;dos(4,.95);dos(6,1.25);J[11]=.55;J[9]=.25;J[12]=J[13]=.12},
 beber(g,t){const p=pul(t+g.f,6);J[5]=.3+.5*p;J[7]=1.45+.85*p;J[11]=.35+.35*p;J[9]=.1-.2*p},
 guitarra(g,t){J[4]=.45;J[12]=.55;J[6]=1.6;J[5]=.2;J[13]=.35;J[7]=1.3+.1*sin(t*13);J[11]=.95;J[9]=.3+.1*sin(t*3.2);J[10]=-.25;J[8]=.04*sin(t*3.2)},
 escucha(g,t){J[9]=.06*sin(t*3.2+g.f);dos(6,.3);J[10]=.1*sin(t*.4+g.f)},
 monje(g,t){J[4]=.45;J[6]=1.35;J[5]=.55;J[7]=1.95;J[11]=.55;J[9]=.18},
 vigila(g,t){dos(4,-.12);dos(6,.35);J[10]=.8*sin(t*.35+g.f);J[12]=J[13]=.1},
 bolsillos(g,t){dos(4,-.22);dos(6,.72);J[12]=J[13]=.16;J[10]=.35*sin(t*.4+g.f)},
 alza(g,t){J[5]=2.95;J[7]=.08}};
// azar fijo de cada persona
const de=(g,k)=>{const x=g.f*k;return x-Math.floor(x)};
// largo del paso (sin escala de estatura) según la velocidad: quien lo usa avanza la fase lo mismo, y así el pie no resbala
export const largo=(g,v)=>(.33+.18*min(v,2))*(g.corto||1)*(.94+.12*de(g,7.3));
const PI2=PI*2,PIE=.08,MUS=CAD-ROD,PAN=ROD-PIE,TB=[0,0,0];
// tobillo respecto a la cadera en la fase u: 0-0,62 apoyado (talón, planta y punta fijos en el suelo), después en el aire
const tobillo=(u,D)=>{const e=min(1,D/1.1),apoya=u=>{const g=u<.12?.3*e*(1-u/.12):u>.34?-.75*e*((u-.34)/.28)**1.5:0,s=sin(g),c=cos(g),p=g>0?-.07:.1;TB[0]=D*(.3-u)+p-p*c-PIE*s;TB[1]=PIE*c-p*s;TB[2]=g};
 if(u<.62)return apoya(u);const v=(u-.62)/.38,k=v*v*(3-2*v);apoya(.62);const z=TB[0],y=TB[1],g=TB[2];apoya(0);TB[0]=z+(TB[0]-z)*k;TB[1]=y+(TB[1]-y)*k+.035*e*sin(PI*v);TB[2]=g*(1-v)**2+TB[2]*v*v};
const PZ=[0,0],PY=[0,0],PG=[0,0];
function piernas(g,t,a,f,w){const D=2*(g.l||.55)*a,m=1-a;let h=CAD-.005-.012*a;
 for(let k=0;k<2;k++){const u=f/PI2+k*.5;tobillo(u-Math.floor(u),D);/* parado: el peso en una pierna y la otra suelta, algo adelantada y con el talón apenas levantado */const r=max(0,k?w:-w)*m;PZ[k]=TB[0]+r*(.03+.07*de(g,2.9));PY[k]=TB[1]+r*.018;PG[k]=TB[2]-r*.16;h=min(h,PY[k]+Math.sqrt(.702-PZ[k]**2))}
 for(let k=0;k<2;k++){const y=h-PY[k],z=PZ[k],d2=min(.7047,y*y+z*z),d=Math.sqrt(d2),R=PI-Math.acos(max(-1,(MUS*MUS+PAN*PAN-d2)/(2*MUS*PAN))),C=Math.atan2(z,y)+Math.acos(min(1,(MUS*MUS+d2-PAN*PAN)/(2*MUS*d)));J[k]=C;J[2+k]=R;J[15+k]=PG[k]-C+R;J[20+k]=.1+.05*m+max(0,k?w:-w)*m*.3}
 J[14]=h-CAD}
export function postura(g,t,llueve){J.fill(0);const a=g.amp,f=g.ph,s=sin(f),c=cos(f),q=(g.l||.55)/.58,/* cambia el peso de pierna cada 7-10 s */w=Math.tanh(4*sin(t*(.32+.12*de(g,4.1))+g.f*3)),br=(.15+.11*q)*(.7+.6*de(g,6.7))*a;J[19]=.4+.4*de(g,8.9);
 if(!g.jinete){piernas(g,t,a,f,w);J[17]=.13*c*a*q;J[18]=.022*s*a+w*.034*(1-a)}
 J[4]=.03-br*cos(f-.2);J[5]=.03+br*cos(f-.2);J[8]=(.035+.035*de(g,1.7))*a;
 /* el codo llega algo después que el hombro */J[6]=.24+.03*de(g,2.3)+.2*a*q*max(0,-cos(f-.75));J[7]=.24+.05*de(g,3.7)+.2*a*q*max(0,cos(f-.75));J[12]=.03+.03*de(g,4.7);J[13]=.03+.03*de(g,5.3);J[11]=.16+.12*de(g,6.1);/* parado, los brazos cuelgan sueltos y algo distintos; hay quien se coge las manos delante */{const m=1-a,k=g.acto||g.carga||g.cosa||g.jinete||de(g,7.9)>.2?0:m;J[4]+=m*.05*va(t*.5,g.f);J[5]+=m*.05*va(t*.5,g.f+3);J[6]+=m*.06*va(t*.4,g.f+1);J[7]+=m*.06*va(t*.4,g.f+5);for(let i=0;i<2;i++){J[4+i]+=(.3-J[4+i])*k;J[6+i]+=(.72-J[6+i])*k}J[11]+=(1-J[11])*k}J[10]=a<.5?.45*sin(t*.31+g.f*5)*(1-a):.4*sin(t*.23+g.f*5)**3;
 if(g.acto&&(a<.5||g.andando))ACTOS[g.acto](g,t);
 if(g.carga&&!llueve||g.carga&&g.lado===0){const k=g.lado;if(g.carga==='vaso'||g.carga==='crepe'||g.carga==='onigiri'){const p=pul(t+g.f,7);J[4+k]=.3+.45*p;J[6+k]=1.45+.8*p;J[11]=.3+.35*p}else if(g.carga==='maleta'){J[4+k]=-.42;J[6+k]=.05;J[12+k]=.05}else if(g.carga==='baston'){J[4+k]=.32+.22*c*a;J[6+k]=.3}else if(['maletin','papel','plastico'].includes(g.carga)){J[4+k]*=.35;J[6+k]=.06;J[12+k]=.07}}if(g.carga||g.cosa)J[19]=2;
 if(g.mira){J[10]=.95*sin(t*2.1+g.f);J[9]=0}if(g.vi){J[10]+=(g.vi-J[10])*g.vk;J[9]*=1-g.vk}/* la cabeza no gira sola: arrastra algo los hombros, se ladea y lleva su propio vaivén */if(!g.jinete){const m=1-a;J[17]+=J[10]*(.06+.16*m);J[10]+=.04*va(t,g.f+6);J[9]+=.025*va(t*.8,g.f+8)+.012*a*cos(2*f);J[22]+=-.1*J[10]+.035*va(t*.5,g.f+7)}if(g.lad)J[22]=g.lad;if(g.encorva){J[8]+=.3;J[9]-=.2}
 if(llueve&&g.par){J[5]=.42;J[7]=1.95;J[13]=.02;J[19]=2;/* la varilla, al lado de la cara y no delante */J[11]=-.1}
 if(g.jinete){const w=g.jinete==='bici',p=w?f:0;J[0]=w?1.12+.36*sin(p):1.35;J[1]=w?1.12-.36*sin(p):1.35;J[2]=w?1.28+.3*cos(p):1.3;J[3]=w?1.28-.3*cos(p):1.3;dos(4,w?.03:.76);dos(6,w?1.2:.56);J[8]=w?.2:.1;J[11]=w?0:-.1;J[9]=-.12;J[14]=w?-.05:-.1;J[10]=J[17]=J[18]=0;J[19]=2.2;return}
 if(g.acto==='agachado'&&a<.5){J[17]=J[18]=0;J[15]=J[16]=J[2]-J[0];J[14]=PIE-CAD+MUS*cos(J[0])+PAN*cos(J[0]-J[2])}}
// punto de la mano (lado 0 izquierda +x, 1 derecha -x) en metros desde los pies, y giro del antebrazo
export const H=[0,0,0,0];export function mano(k){const s=k?-1:1,b=J[4+k],e=J[6+k],i=J[11]*1,ab=J[12+k];let y=-.3,z=.06,x=0;/* codo */let y1=y*cos(e)+z*sin(e),z1=-y*sin(e)+z*cos(e);x=s*.018*cos(i)-s*z1*sin(i);z1=z1*cos(i);x+=s*XB;y=CODO+y1-HOM;z=z1-.022+.012;y1=y*cos(b)+z*sin(b);z1=-y*sin(b)+z*cos(b);let dx=x-s*XH,dy=y1;x=s*XH+dx*cos(ab)-s*dy*sin(ab);y=HOM+dy*cos(ab)+s*dx*sin(ab)-.98;z=z1-.012;{const c=cos(J[17]),n=sin(J[17]);y1=x*c+z*n;z=z*c-x*n;x=y1}const w=-J[8];H[0]=x+J[18]*.6;H[1]=.98+y*cos(w)+z*sin(w)+J[14]-J[18]*s*XH*1.65;H[2]=-y*sin(w)+z*cos(w);H[3]=b+e-J[8];return H}
