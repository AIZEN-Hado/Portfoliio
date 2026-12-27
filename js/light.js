/* One cloud of light. It is an eclipse, then it is each project in turn, and at the end it is a face.
   Every shape is the same set of points standing somewhere else, so moving between two shapes is just each point walking
   from one place on the page to the next, on its own path and at its own moment, driven by the scroll position. */
{
const $=s=>document.querySelector(s),$$=s=>[...document.querySelectorAll(s)],root=document.documentElement,cv=$('#light');
const calm=matchMedia('(prefers-reduced-motion:reduce)').matches,cl=(v,a=0,b=1)=>Math.min(b,Math.max(a,v)),TAU=Math.PI*2;
const gl=cv.getContext('webgl2',{antialias:false,alpha:false,powerPreference:'high-performance'});
const phone=innerWidth<=900,N=phone?104000:160000,NAMES=['sun','drone','fish','layers','pages','form','coin','face','galaxy'];
let seed=7;const R=()=>{seed=(seed*16807)%2147483647;return seed/2147483647},G=()=>{let s=0;for(let i=0;i<4;i++)s+=R();return(s-2)*.86};

/* ---------- shapes. put(x,y,z, r,g,b, light, tag) with everything inside a box two units tall ---------- */
const rest=()=>new Promise(r=>calm?r():setTimeout(r,9));
async function make(fn){const p=new Int16Array(N*4),c=new Uint8Array(N*4);let t0=performance.now();for(let i=0;i<N;i++){if(!(i&255)&&performance.now()-t0>4){await rest();t0=performance.now()}const o=fn(i);for(let k=0;k<3;k++)p[i*4+k]=cl(o[k]/2.5,-1,1)*32767;p[i*4+3]=cl(o[6],0,1)*32767;c[i*4]=cl(o[3])*255;c[i*4+1]=cl(o[4])*255;c[i*4+2]=cl(o[5])*255;c[i*4+3]=o[7]||0}
 const v=gl.createBuffer(),w=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,v);gl.bufferData(gl.ARRAY_BUFFER,p,gl.STATIC_DRAW);gl.bindBuffer(gl.ARRAY_BUFFER,w);gl.bufferData(gl.ARRAY_BUFFER,c,gl.STATIC_DRAW);return{p:v,c:w}}
const pickW=w=>{const s=w.reduce((a,b)=>a+b,0),c=[];let t=0;for(const x of w)c.push(t+=x/s);return()=>{const r=R();for(let i=0;i<c.length;i++)if(r<c[i])return i;return c.length-1}};
const lit=(nx,ny,nz)=>{const d=Math.max(0,nx*-.45+ny*.75+nz*.48),rim=Math.pow(1-Math.abs(nz),2.2);return .10+.62*d+.55*rim};
const mixc=(a,b,k)=>a.map((v,i)=>v+(b[i]-v)*k),RED=[1,.20,.12],WHITE=[1,.95,.90];
const stray=(col,r=1.25)=>{const a=R()*TAU,b=Math.acos(2*R()-1),d=r*(.75+R()*.7);return[Math.sin(b)*Math.cos(a)*d,Math.cos(b)*d*.8,Math.sin(b)*Math.sin(a)*d*.7,...col,.20+R()*.35,255]};

async function face(img){let t1=performance.now();const w=img.width,h=img.height,k=document.createElement('canvas');k.width=w;k.height=h;const x=k.getContext('2d',{willReadFrequently:true});x.drawImage(img,0,0);const d=x.getImageData(0,0,w,h).data,cum=new Float64Array(w*h),ix=new Uint32Array(w*h);let t=0,n=0;
 for(let e=0;e<1048576;e++){if(!(e&2047)&&performance.now()-t1>4){await rest();t1=performance.now()}let hx=0,hy=0,q=e;for(let z=1;z<1024;z*=2){const a=1&(q>>1),b=1&(q^a);if(!b){if(a){hx=z-1-hx;hy=z-1-hy}const o=hx;hx=hy;hy=o}hx+=z*a;hy+=z*b;q>>=2}if(hx>=w||hy>=h)continue;const i=hy*w+hx;ix[n]=i;const m=d[i*4+2]/255,l=d[i*4]/255,v=(i/w|0)/h,u=(i%w)/w,ed=cl((1-v)/.26)*cl(u/.10)*cl((1-u)/.08);t+=m>.35?(.07+Math.pow(l,.95))*(v>.62?.5:1)*ed:0;cum[n++]=t}let gs=.5;
 return()=>{if(R()<.014)return stray(RED,1.05);gs=(gs+.6180339887498949)%1;const q=gs*t;let a=0,b=n-1;while(a<b){const m=a+b>>1;cum[m]<q?a=m+1:b=m}a=ix[a];const u=(a%w+R())/w,v=((a/w|0)+R())/h,l=d[a*4]/255,D=d[a*4+1]/255*1.14-.72,c=l<.52?mixc([.95,.09,.04],[1,.44,.27],l/.52):mixc([1,.44,.27],[1,.95,.90],Math.pow((l-.52)/.48,.9));return[(u-.5)*1.6+.03,(.5-v)*2,(D+.22)*.72+G()*.006,...c,.08+.92*Math.pow(l,1.9)+(l>.86?(l-.86)*2.2:0),v>.74?200:0]}}

const SUN=.60;function sun(){const w=pickW([.20,.34,.38,.035,.045]),beams=[];for(let i=0;i<54;i++)beams.push([i/54*TAU+G()*.09,.05+R()*.13,.26+Math.pow(R(),2.4)*.85,.45+R()]);const pb=pickW(beams.map(b=>b[3]*b[2])),loops=[[.28,.050,.040],[.36,.030,.062],[2.30,.075,.034],[2.42,.028,.056],[4.35,.060,.044]],pol=(a,d,c,b,t)=>[Math.cos(a)*(SUN+d),Math.sin(a)*(SUN+d),G()*.02,...c,b,t];return()=>{const k=w();
 if(k===0)return pol(R()*TAU,Math.abs(G())*.0055,[1,.93,.86],.8,1);
 if(k===1){const a=R()*TAU,d=-Math.log(1-R()*.985)*(.062+.030*Math.sin(a*3+1)+.022*Math.sin(a*7+2));return pol(a,d,mixc([1,.90,.80],[1,.40,.24],cl(d*4.2)),.30+.45*Math.exp(-d*9),2)}
 if(k===2){const b=beams[pb()],d=Math.pow(R(),1.35)*b[2]*1.25;return pol(b[0]+G()*b[1]*(1-.45*cl(d)),d,mixc([1,.88,.78],[1,.34,.20],cl(d*1.7)),.62,3)}
 if(k===3){const l=loops[R()*5|0],q=R()*Math.PI,f=1-Math.pow(R(),1.6)*.55;return pol(l[0]+Math.cos(q)*l[1]*f,Math.sin(q)*l[2]*f,[1,.13,.06],.60,4)}
 const a=R()*TAU,d=.45+R()*1.5;return pol(a,d,R()<.3?[1,.4,.28]:[1,.95,.92],.25+R()*.6,6)}}

function drone(){const w=pickW([.17,.15,.07,.22,.07,.10,.05,.17]),M=[[-.74,-.50],[.74,-.50],[-.74,.50],[.74,.50]];return()=>{if(R()<.01)return stray([1,.45,.25]);const k=w();
 if(k===0){const a=R()*TAU,b=Math.acos(2*R()-1),e=(v,p)=>Math.sign(v)*Math.pow(Math.abs(v),p),nx=Math.sin(b)*Math.cos(a),ny=Math.cos(b),nz=Math.sin(b)*Math.sin(a);return[e(nx,.55)*.25,e(ny,.75)*.125+.02,e(nz,.62)*.42,...WHITE,lit(nx,ny,nz)*.9]}
 if(k===1){const m=M[R()*4|0],s=R(),a=R()*TAU,r=.040-.014*s,x0=Math.sign(m[0])*.18,z0=Math.sign(m[1])*.24;return[x0+(m[0]-x0)*s+Math.cos(a)*r*.4,.03+.05*s+Math.sin(a)*r,z0+(m[1]-z0)*s+Math.cos(a)*r,...WHITE,lit(Math.cos(a)*.4,Math.sin(a),Math.cos(a))*.85]}
 if(k===2){const m=M[R()*4|0],a=R()*TAU,y=R();return[m[0]+Math.cos(a)*.062,.05+y*.12,m[1]+Math.sin(a)*.062,...WHITE,.3+.5*Math.abs(Math.cos(a))]}
 if(k===3){const i=R()*4|0,m=M[i],r=.04+.34*Math.sqrt(R()),b=(R()<.5?0:Math.PI)+(.09/(r+.12))*(R()-.35)*1.2+r*.5;return[Math.cos(b)*r,.185+(R()-.5)*.012,Math.sin(b)*r,...mixc([1,.62,.42],WHITE,R()),.32+.4*r,1+i]}
 if(k===4){const i=R()*4|0,a=R()*TAU;return[Math.cos(a)*(.385+G()*.004),.185,Math.sin(a)*(.385+G()*.004),1,.42,.22,.75,1+i]}
 if(k===5){const s=R()<.5?-1:1,q=R(),a=R()*TAU,r=.014;if(q<.6)return[s*.27+Math.cos(a)*r,-.27+Math.sin(a)*r,-.34+.68*(q/.6),...WHITE,.5];const z=R()<.5?-.2:.2,t=(q-.6)/.4;return[s*(.16+.11*t)+Math.cos(a)*r,-.07-.2*t,z+Math.sin(a)*r,...WHITE,.5]}
 if(k===6){const a=R()*TAU,b=Math.acos(2*R()-1),x=Math.sin(b)*Math.cos(a),y=Math.cos(b),z=Math.sin(b)*Math.sin(a);if(R()<.35)return[(R()<.5?-1:1)*.74+x*.02,.03+y*.02,.5*(R()<.5?-1:1)+z*.02,1,.18,.10,1];return[x*.085,-.13+y*.085,.40+z*.085,...(z>.55?[1,.25,.14]:WHITE),z>.55?1:lit(x,y,z)]}
 const r=Math.sqrt(R()),a=R()*TAU;return[Math.cos(a)*r,-.86,Math.sin(a)*r,1,.34,.18,.55,20+(R()*200|0)]}}

function fish(){const H=t=>.30*Math.pow(Math.sin(Math.PI*Math.pow(cl(t*.93+.035),.60)),.92)+.018,w=pickW([.66,.17,.07,.07,.03]);const patch=(t,a)=>Math.sin(t*9.5+1.2)+Math.sin(a*1.6+t*5+.6)*.9+Math.sin(t*21+a*2)*.35;return()=>{if(R()<.012)return stray([.8,.85,1]);const k=w();
 if(k===0){const t=R(),a=R()*TAU,h=H(t),y=Math.sin(a)*h,z=Math.cos(a)*h*.60,row=t*30+(Math.floor(a*5.2)%2)*.5,sc=Math.pow(Math.abs(Math.sin(row*Math.PI))*Math.abs(Math.sin(a*8.2)),.55),red=patch(t,Math.abs(((a+Math.PI/2)%TAU)-Math.PI))>.35&&Math.sin(a)>-.6,c=red?[1,.12,.04]:[1,.95,.90];return[.92-t*1.42,y,z,...c,(.16+.62*sc)*(.45+.8*Math.max(0,Math.sin(a)*.65+Math.abs(Math.cos(a))*.5))+(t<.14?.12:0)]}
 if(k===1){const t=Math.pow(R(),.8),v=R()*2-1,sp=.05+.50*Math.pow(t,.85),y=v*sp,x=-.48-t*(.36+.26*Math.abs(v));return[x,y,G()*.02,...mixc([1,.26,.13],WHITE,cl(.25+t*.8+G()*.2)),.18+.5*Math.pow(Math.abs(Math.sin(v*24)),3)+.1*(1-t)]}
 if(k===2){const s=R(),q=R(),x=.36-s*.62,b=H((.92-x)/1.42),t=Math.sin(Math.PI*Math.pow(s,.55));return[x-q*.14,b*.96+q*t*.25,G()*.008,...mixc([1,.3,.16],WHITE,q),.18+.5*Math.pow(Math.abs(Math.sin(s*30)),3)]}
 if(k===3){const sd=R()<.5?-1:1,q=R(),v=R();return[.46-q*.36-v*.10,-.12-q*.20*(.4+v),sd*(.13+q*.36*(.35+v*.9)),...mixc(WHITE,[1,.4,.25],q),.2+.45*Math.pow(Math.abs(Math.sin(v*16)),3)]}
 const sd=R()<.5?-1:1,a=R()*TAU,r=(R()<.5?1:.35*Math.sqrt(R()))*.030;return[.735+Math.cos(a)*r,.055+Math.sin(a)*r,sd*.125,1,1,1,1]}}

const rrect=(w,h,r)=>{const per=2*(w+h)-8*r+TAU*r;let s=R()*per;const L=[[w-2*r,0],[h-2*r,1],[w-2*r,2],[h-2*r,3]];for(let i=0;i<4;i++){if(s<L[i][0]){const t=s-L[i][0]/2;return i===0?[t,h/2]:i===1?[w/2,-t]:i===2?[-t,-h/2]:[-w/2,t]}s-=L[i][0];const q=TAU*r/4;if(s<q){const a=Math.PI/2-i*Math.PI/2-s/r,cx=[1,1,-1,-1][i]*(w/2-r),cy=[1,-1,-1,1][i]*(h/2-r);return[cx+Math.cos(a)*r,cy+Math.sin(a)*r]}s-=q}return[0,h/2]};
function layers(){const w=pickW([.40,.30,.18,.12]);return()=>{if(R()<.012)return stray([.7,.55,1]);const i=R()*5|0,k=w(),y=(i-2)*.29,top=i/4,c=mixc([.42,.22,1],[.93,.86,1],top*.8+R()*.2);
 if(k===0){const e=rrect(1.34,1.34,.20);return[e[0]+G()*.004,y+(R()-.5)*.05,e[1]+G()*.004,...c,.34+.5*top,10+i]}
 if(k===1){const g=Math.round((R()-.5)*10)/10*1.22,u=(R()-.5)*1.22,s=R()<.5;return[s?g:u,y,s?u:g,...c,.10+.20*top,10+i]}
 if(k===2){return[(R()-.5)*1.26,y,(R()-.5)*1.26,...c,.06+.10*top,10+i]}
 const e=rrect(.58,.58,.10),f=R()<.35?1:Math.sqrt(R());return[e[0]*f,y+.012,e[1]*f,...(i===3?[1,.3,.18]:c),i===3?.75:.12+.22*top,10+i]}}

function pages(){const rows=[[],[],[]];for(let s=0;s<3;s++)for(let i=0;i<13;i++)rows[s].push(i===0?.42:.45+R()*.5);const HL=[4,8,6],w=pickW([.23,.42,.14,.13,.08]),W=1.0,H=1.36,off=[[-.62,.02,-.34],[0,0,0],[.62,-.02,.34]];return()=>{if(R()<.012)return stray([1,.85,.6]);const s=R()*3|0,k=w(),o=off[s];let x,y,b,c=[1,.93,.80];
 if(k===0){const e=rrect(W,H,.05);x=e[0];y=e[1];b=.62}else if(k===1){let i=R()*13|0;if(i===HL[s])i=(i+1)%13;x=-W/2+.11+R()*(W-.22)*rows[s][i];y=H/2-.15-i*.088+G()*(i?.007:.016);b=i?.34:.8}else if(k===2){x=(R()-.5)*W;y=(R()-.5)*H;b=.09}else if(k===3){x=-W/2+.11+R()*(W-.22)*.72;y=H/2-.15-HL[s]*.088+(R()-.5)*.045;b=.95;c=[1,.26,.14]}
 else{const a=R()<.5?0:1,t=R(),A=off[a],B=off[a+1],xa=-W/2+.11+(W-.22)*.72+A[0],ya=H/2-.15-HL[a]*.088+A[1],xb=-W/2+.11+B[0],yb=H/2-.15-HL[a+1]*.088+B[1],q=t*t*(3-2*t);return[xa+(xb-xa)*t,ya+(yb-ya)*q+Math.sin(t*Math.PI)*.10,A[2]+(B[2]-A[2])*t,1,.32,.18,.95,60+(t*100|0)]}
 return[x+o[0],y+o[1],o[2],...c,b,30+s]}}

function form(){const w=pickW([.12,.12,.30,.40,.06]),W=1.36,H=1.86;return()=>{if(R()<.012)return stray([.5,.8,1]);const k=w(),i=R()*6|0,y=.56-i*.255,B=[.55,.82,1];
 if(k===0){const e=rrect(W,H,.10);return[e[0],e[1],-.05,...B,.6]}
 if(k===1){const t=R()<.25;return t?[-W/2+.12+R()*.62,.785+G()*.016,0,1,1,1,.9]:[-W/2+.12+R()*(.18+((i*37)%5)*.06),y+.092+G()*.006,0,...B,.42]}
 if(k===2){const e=rrect(W-.24,.125,.035);return[e[0],y,.03,...(i===5?[1,.62,.2]:B),i===5?.8:.38]}
 if(k===3){if(i===5)return[-W/2+.17+G()*.003,y+(R()-.5)*.075,.05,1,.7,.3,1,250];const L=(.42+((i*53)%7)*.07),u=R(),g=Math.sin(u*L*62)>-.35?1:.0;return[-W/2+.17+u*L*(W-.5),y+(R()-.5)*.05*g,.05,1,1,1,.62*g+.05,100+i*20+(u*19|0)]}
 const n=i%5,t=R(),yy=.56-n*.255,p=t<.35?[-.030+t/.35*.024,-t/.35*.028]:[-.006+(t-.35)/.65*.050,-.028+(t-.35)/.65*.062];return[W/2-.19+p[0]*1.25+G()*.003,yy+p[1]*1.25,.07,.45,1,.65,1,100+n*20+19]}}

function coin(){const c=document.createElement('canvas');c.width=c.height=256;const x=c.getContext('2d');x.fillStyle='#fff';x.textAlign='center';x.textBaseline='middle';x.font='700 190px Archivo,"Noto Sans","Noto Sans Devanagari",Arial,sans-serif';x.fillText('₹',128,138);const d=x.getImageData(0,0,256,256).data,pt=[],ed=[];for(let j=2;j<254;j++)for(let i=2;i<254;i++){const q=(j*256+i)*4+3;if(d[q]>128){pt.push([i,j]);if(d[q-8]<128||d[q+8]<128||d[q-2048]<128||d[q+2048]<128)ed.push([i,j])}}
 const w=pickW([.20,.14,.10,.24,.22,.10]),A=.88,Z=.075,g1=[1,.50,.12],g2=[1,.80,.46];return()=>{if(R()<.012)return stray([1,.6,.2]);const k=w(),s=R()<.5?1:-1,a=R()*TAU,tg=s>0?2:3;
 if(k===0){const n=Math.floor(a/TAU*110)%2;return[Math.cos(a)*A,Math.sin(a)*A,(R()*2-1)*Z,...mixc(g1,g2,n),.30+.5*n,1]}
 if(k===1)return[Math.cos(a)*(A-.02*R()),Math.sin(a)*(A-.02*R()),s*Z,...g2,.95,tg];
 if(k===2){const n=Math.floor(R()*72)/72*TAU;return[Math.cos(n)*(.755+G()*.006),Math.sin(n)*(.755+G()*.006),s*Z,...g2,.9,tg]}
 if(k===3||k===4){const p=k===4&&ed.length?ed[R()*ed.length|0]:pt.length?pt[R()*pt.length|0]:[128,128];return[(p[0]+R()-128)/128*.74*s,-(p[1]+R()-128)/128*.74,s*(Z+.03),...mixc(g1,g2,k===4?1:.45),k===4?1:.55,tg]}
 const r=Math.sqrt(R())*.7;return[Math.cos(a)*r,Math.sin(a)*r,s*Z,...g1,.13,tg]}}

function galaxy(){return()=>{const k=R();if(k<.16){const r=Math.abs(G())*.20,a=R()*TAU;return[Math.cos(a)*r,G()*.05,Math.sin(a)*r,1,.88,.76,.75,5]}if(k<.22)return stray(WHITE,1.9);const r=.10+1.95*Math.pow(R(),.72),arm=(R()*3|0)*TAU/3,a=arm+Math.log(r+.12)*2.5+G()*(.42/(r+.5)),h=G()*.035,q=R();return[Math.cos(a)*r,h,Math.sin(a)*r,...(q<.3?[1,.25,.13]:q<.42?[.55,.65,1]:[1,.93,.88]),.14+.55*Math.pow(R(),2.2),5]}}

/* ---------- shaders ---------- */
const VS=`#version 300 es
precision highp float;layout(location=0)in vec4 p0;layout(location=1)in vec4 c0;layout(location=2)in vec4 p1;layout(location=3)in vec4 c1;layout(location=4)in vec4 rn;
uniform vec2 R,Pt;uniform vec3 A0,A1;uniform ivec2 S;uniform float P,T,I,D,Pf,Px,V;uniform vec2 Lk,Ex;uniform float Bd,Sg,Rd,Gl,Fl;uniform vec3 Lg;uniform float Jm;uniform vec2 Ln;out vec3 col;
mat3 ry(float a){float c=cos(a),s=sin(a);return mat3(c,0,-s,0,1,0,s,0,c);}mat3 rx(float a){float c=cos(a),s=sin(a);return mat3(1,0,0,0,c,s,0,-s,c);}mat3 rz(float a){float c=cos(a),s=sin(a);return mat3(c,s,0,-s,c,0,0,0,1);}
vec3 pose(int k,vec3 p,float g,inout float b,bool second){vec2 L=Lk;
 if(g>254.){float a=T*.12*(.4+rn.x)+rn.y*6.3;return ry(a)*p;}
 if(k==8){float th=atan(p.y,p.x),d=length(p.xy)-.60,o=1.-pow(1.-clamp(I,0.,1.),3.);
  if(g==3.){float c=1.15,L0=.13+d*1.05;d=c*pow(fract(rn.y+T*.012*(.6+.8*rn.x)),1.25);b*=exp(-d/L0)*smoothstep(0.,.03,d)*(1.-smoothstep(.8,1.15,d))*2.5;th+=.05*sin(T*.16+th*3.)+.10*d*sin(th*2.+T*.07);}
  if(g==2.)d*=1.+.13*sin(T*.42+th*5.)+.06*sin(T*.29-th*8.);
  if(g==4.){d*=1.+.12*sin(T*.45+th*3.);}
  float df=mod(th-Bd+3.14159,6.28318)-3.14159;if(g<6.){df*=o;th=Bd+df;d*=o*o;}
  if(g==1.)b*=.30+15.*exp(-df*df*85.)+.9*exp(-df*df*2.2);else if(g<4.)b*=.62+1.15*exp(-df*df*1.7);
  if(g==6.)b*=(.5+.5*sin(T*(.25+.4*rn.x)+rn.y*40.))*o;
  vec3 q=vec3(cos(th)*(.60+d),sin(th)*(.60+d),p.z);return rx(-L.y*.10)*ry(L.x*.12)*q;}
 if(k==0){float s=1.;float br=1.+.006*sin(T*1.1);p*=br;float dn=smoothstep(-.42,-1.,p.y);p+=dn*vec3(sin(T*.5+rn.x*20.)*.10,-.16*fract(rn.y+T*.05),sin(T*.4+rn.z*20.)*.12);b*=1.-dn*.55*fract(rn.y+T*.05);
  float sw=mod(T*.42,3.6)-1.5;b*=1.+.7*exp(-pow((p.x+p.y*.28-sw)*5.,2.));return rx(-.03-L.y*.16)*ry(s*(sin(T*.33)*.15)+L.x*.42)*p;}
 if(k==1){if(g>=1.&&g<=4.){float dir=(g==1.||g==4.)?1.:-1.;p=ry(T*21.*dir)*p;p+=vec3((g==1.||g==3.)?-.74:.74,0,g<=2.?-.5:.5);}
  if(g>=20.){float r=fract(length(p.xz)*.999+T*.16);float n=floor(r*4.);r=(n+pow(fract(r*4.),6.))/4.;r=fract(floor(length(p.xz)*4.)/4.+T*.09);p.xz=normalize(p.xz+1e-4)*r*1.05;b*=(1.-r)*1.3;return rx(.42)*(ry(L.x*.2)*p)+vec3(0,.05,0);}
  p.y+=.05*sin(T*1.3)+.16;return rx(.36+L.y*.2+.04*sin(T*.9))*ry(-.62+sin(T*.35)*.35+L.x*.6)*rz(.05*sin(T*1.1))*p;}
 if(k==2){float t=clamp((.92-p.x)/1.6,0.,1.3),a=.02+.23*t*t;p.z+=a*sin(t*4.6-T*3.1);p.x+=.012*sin(T*3.1);p.y+=.035*sin(T*.8);vec3 w=rx(.40+L.y*.25)*ry(-.42+sin(T*.27)*.24+L.x*.5)*p;if(p.x>-.5&&abs(p0.y)<2.)b*=.03+.97*smoothstep(-.05,.07,(rx(.40)*ry(-.42+sin(T*.27)*.24+L.x*.5)*vec3(0,p.y,p.z-a*sin(t*4.6-T*3.1))).z);return w;}
 if(k==3){float i=g-10.;p.y+=.035*sin(T*1.1+i*1.3);float c=fract(T*.11),q=smoothstep(.08,.30,c)*(1.-smoothstep(.55,.80,c));if(i>2.5&&i<3.5){p.x+=q*.72;b*=1.+q*.6;}return rx(.56+L.y*.2)*ry(.72+sin(T*.25)*.16+L.x*.5)*p;}
 if(k==4){float s=g>=60.?-1.:g-30.;if(s>=0.){p.z+=.05*sin(p.y*3.+T*1.2+s*2.)+.03*sin(p.x*4.+T);p.y+=.025*sin(T*.9+s*2.1);}else{float t=(g-60.)/100.;b*=.35+1.6*pow(.5+.5*sin(t*9.-T*3.),4.);}return rx(.10+L.y*.2)*ry(-.42+sin(T*.3)*.14+L.x*.5)*(p*.80);}
 if(k==5){if(g>=249.){b*=step(.45,fract(T*.9));}else if(g>=100.){float i=floor((g-100.)/20.),u=fract((g-100.)/20.),c=mod(T*.55,7.2);b*=smoothstep(0.,.12,c-i*.85-u*.75)*(1.-smoothstep(6.4,6.9,c));}return rx(.04+L.y*.2)*ry(-.34+sin(T*.3)*.16+L.x*.5)*(p*.92);}
 if(k==6){float a=T*.75+L.x*.8;p=ry(a)*p;float f=cos(a);if(g==2.)b*=smoothstep(-.05,.35,f)*(.45+1.5*pow(abs(cos(a-.35)),14.));if(g==3.)b*=smoothstep(-.05,.35,-f)*(.45+1.5*pow(abs(cos(a-.35)),14.));if(g==1.)b*=.35+.8*smoothstep(-.4,1.,p.z);p.y+=.03*sin(T*1.1);return rx(.16+L.y*.2)*rz(-.12)*p;}
 float r=length(p.xz);p=ry(T*.16/(r+.35))*p;return rx(.42+L.y*.12)*rz(.10)*p;}
void main(){float b0=p0.w,b1=p1.w;vec3 a=pose(S.x,p0.xyz*2.5,floor(c0.w*255.+.5),b0,false),z=pose(S.y,p1.xyz*2.5,floor(c1.w*255.+.5),b1,S.y==0);
 vec2 pn=a.xy*1.30+(rn.xy-.5)*.34;float pt=.5+.27*sin(pn.x*2.3+pn.y*1.1+.8)+.23*sin(pn.y*3.1-pn.x*1.9+2.4);
 float od=clamp(.60*pt+.40*rn.w,0.,1.),e=clamp(P*(1.+Sg)-od*Sg,0.,1.),es=e*e*(3.-2.*e),wm=sin(3.14159*e);wm=max(wm*wm,Jm);
 float ka=1./(1.-a.z*.26),kb=1./(1.-z.z*.26);vec2 h=rn.xy*2.-1.,q0=A0.xy+vec2(a.x,-a.y)*A0.z*ka,q1=A1.xy+vec2(z.x,-z.y)*A1.z*kb;
 vec2 f=pn*.85+vec2(e*.55+T*.045+Fl*.12,T*.035-e*.45-Fl*.2);f+=.75*sin(f.yx*1.6+vec2(T*.10,1.7));f+=.36*sin(f.yx*2.7+vec2(2.3,T*.08));f+=.07*sin(f.yx*5.1+vec2(.6,4.1));
 vec2 drift=vec2(sin(f.x*1.7+f.y*.6),cos(f.y*1.4-f.x*.8)*.85),own=vec2(sin(T*.28+rn.x*39.+e*1.1),cos(T*.24+rn.y*37.+e*.9));
 float sp=pow(rn.z,7.);vec2 q=mix(q0,q1,es)+wm*Rd*(drift*vec2(1.55,1.35)+h*(.10+2.1*sp)+own*(.12+.5*sp));float dz=sin(f.x*2.1+f.y),em=wm*smoothstep(.955,.975,rn.y);
 float zz=mix(mix(a.z,z.z,e),dz*.5,wm),b=mix(b0*Ex.x,b1*Ex.y,e);col=mix(c0.rgb,c1.rgb,smoothstep(.25,.75,e));
 // the scroll: heavy points keep up with the page, light ones trail behind it and weave
 float hv=fract(rn.w*7.31+rn.x*3.7),tr=mix(mix(Lg.x,Lg.y,smoothstep(0.,.55,hv)),Lg.z,smoothstep(.55,1.,hv))*mix(.05+.34*hv*hv*hv,.85,wm);
 q.y+=tr;q.x+=tr*(.50*sin(f.y*1.9+f.x*.7+abs(tr)/R.y*3.+rn.y*1.3)+.16*h.x)*(.72+.28*wm);b*=1.-min(.42,abs(tr)/R.y*1.5)*wm;
 // arrival
 float ii=clamp(I*1.5-rn.z*.5,0.,1.);ii=1.-pow(1.-ii,4.);if(S.x!=8){vec2 far=R*.5+(h+vec2(sin(rn.w*40.),cos(rn.w*31.))*.5)*R*1.1;q=mix(far,q,ii);b*=mix(.35,1.,ii);}
 // your finger
 vec2 dl=q-Pt;float rr=length(dl)+.001,w=exp(-rr*rr/(2.*Px*Px))*Pf;vec2 n=dl/rr;float lo=smoothstep(.74,1.,rn.y);q+=(n*(.015+lo*(.5+1.5*rn.x))+vec2(-n.y,n.x)*(rn.z-.4)*lo*2.4+vec2(sin(T*5.+rn.z*40.),cos(T*4.3+rn.w*40.))*.012)*Px*w;col=mix(col,vec3(1.,.24,.12),min(.8,w*(.10+lo)));b*=1.+w*(.12+lo*.9);
 q+=(vec2(sin(T*.5+rn.x*40.),cos(T*.45+rn.y*40.)))*.45*wm;
 float sz=mix(A0.z,A1.z,e),bs=(.95+rn.z*.75)*clamp(sz/330.,.62,1.75)*(1.+wm*.30),df=abs(zz-.12)*.85+wm*.12;float s=bs*(1.+df)*mix(ka,kb,e)*D;if(rn.x>.985){s*=2.2;b*=.35;}
 b*=mix(1.,(.50+1.0*smoothstep(-.8,1.,dz))*Gl,wm)*(1.+em*2.2);s*=1.+em*1.5;col*=b*V/(1.+df*1.3);float mn=2.35;col*=min(1.,(s*s)/(mn*mn));gl_PointSize=max(mn,s);if(Ln.y>0.){float tl=float(gl_VertexID),ln=Ln.x*(1.15-.75*hv)*(.55+.9*rn.z);q.y+=ln*tl;q.x+=ln*tl*.22*sin(f.y*1.9+f.x*.7);col=(1.-tl)*min(col,vec3(.9))*Ln.y*(.25+1.5*pow(rn.x,5.));}vec2 g=q/R*2.-1.;gl_Position=vec4(g.x,-g.y,0,1);}`;
const PF='#version 300 es\nprecision mediump float;in vec3 col;out vec4 O;void main(){vec2 p=gl_PointCoord*2.-1.;float r=dot(p,p);if(r>1.)discard;O=vec4(col*(1.-r)*(1.-r*.4),1);}';
const LF='#version 300 es\nprecision mediump float;in vec3 col;out vec4 O;void main(){O=vec4(col,1);}';
const QV='#version 300 es\nout vec2 v;void main(){vec2 p=vec2((gl_VertexID<<1)&2,gl_VertexID&2);v=p;gl_Position=vec4(p*2.-1.,0,1);}',QH='#version 300 es\nprecision highp float;in vec2 v;out vec4 O;uniform sampler2D A,B,C;uniform vec2 S;uniform float T;uniform vec4 K;';
const BF=QH+'void main(){vec3 c=vec3(0);float w=0.;for(int i=-6;i<7;i++){float k=exp(-float(i*i)*.06);c+=texture(A,v+S*float(i)).rgb*k;w+=k;}O=vec4(c/w,1);}';
const OF=QH+'float h(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}void main(){float in_=K.w*(1.-smoothstep(K.z*.90,K.z*1.0,length(gl_FragCoord.xy-K.xy)));vec3 c=texture(A,v).rgb+(texture(B,v).rgb*.42+texture(C,v).rgb*.42)*(1.-.93*in_);c=(c*(2.51*c+.03))/(c*(2.43*c+.59)+.14);c=pow(clamp(c,0.,1.),vec3(.4545));c+=(h(gl_FragCoord.xy)-.5)*.011;O=vec4(c,1);}';

const EX={sun:.60,face:.36,drone:.62,fish:.60,layers:.62,pages:.85,form:.72,coin:.66,galaxy:.62};
let want=N,shown=-1,sv=0,bead=.8;const lag=[0,0,0];
let W,H,dpr,q=1,cnt=N,fb={},pr={},shapes={},anchors=[],y=scrollY,t=0,intro=0,last=0,sum=0,fr=0,on=!!gl,ready=false;
const ptr={x:-999,y:-999,f:0,to:0,lx:0,ly:0,tx:0,ty:0};
function prog(a,b){const p=gl.createProgram();for(const[k,s]of[[gl.VERTEX_SHADER,a],[gl.FRAGMENT_SHADER,b]]){const o=gl.createShader(k);gl.shaderSource(o,s);gl.compileShader(o);if(!gl.getShaderParameter(o,gl.COMPILE_STATUS))console.error(gl.getShaderInfoLog(o));gl.attachShader(p,o)}gl.linkProgram(p);const u={};for(let i=gl.getProgramParameter(p,gl.ACTIVE_UNIFORMS);i--;){const n=gl.getActiveUniform(p,i).name;u[n]=gl.getUniformLocation(p,n)}return{p,u}}
let hf=false;function target(n,w,h){if(fb[n]){gl.deleteTexture(fb[n].t);gl.deleteFramebuffer(fb[n].f)}const x=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,x);gl.texImage2D(gl.TEXTURE_2D,0,hf?gl.RGBA16F:gl.RGBA8,w,h,0,gl.RGBA,hf?gl.HALF_FLOAT:gl.UNSIGNED_BYTE,null);for(const[a,b]of[[gl.TEXTURE_MIN_FILTER,gl.LINEAR],[gl.TEXTURE_MAG_FILTER,gl.LINEAR],[gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE],[gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE]])gl.texParameteri(gl.TEXTURE_2D,a,b);const f=gl.createFramebuffer();gl.bindFramebuffer(gl.FRAMEBUFFER,f);gl.framebufferTexture2D(gl.FRAMEBUFFER,gl.COLOR_ATTACHMENT0,gl.TEXTURE_2D,x,0);fb[n]={t:x,f,w,h}}
function size(){W=root.clientWidth;H=cv.offsetHeight||innerHeight;dpr=Math.min(devicePixelRatio||1,phone?2:1.75)*q;const w=Math.round(W*dpr),h=Math.round(H*dpr);if(cv.width!==w||cv.height!==h||!fb.s){cv.width=w;cv.height=h;target('s',w,h);for(const n of['a','b'])target(n,Math.max(2,w>>2),Math.max(2,h>>2));for(const n of['c','d'])target(n,Math.max(2,w>>4),Math.max(2,h>>4))}place()}
/* each .obj in the page is simply where a shape stands */
function edges(){const x=document.createElement('canvas').getContext('2d');$$('h1,h2,.mail').forEach(e=>{const c=getComputedStyle(e);x.font=`${c.fontWeight} ${c.fontSize} Archivo`;e.style.marginLeft=x.measureText(e.textContent.trim()[0]).actualBoundingBoxLeft.toFixed(1)+'px'})}
function place(){edges();anchors=$$('.obj').map((e,i)=>{const r=e.getBoundingClientRect(),k=NAMES[i],fit=+e.dataset.fit||1;return{k,id:['face','drone','fish','layers','pages','form','coin','galaxy','sun'].indexOf(k),x:r.left+r.width/2,y:r.top+scrollY+r.height*(+e.dataset.y||.5),s:Math.min(r.height/2.1,r.width/(+e.dataset.w||2.1))*fit}})}
const use=(p,f)=>{gl.useProgram(p.p);gl.bindFramebuffer(gl.FRAMEBUFFER,f?f.f:null);gl.viewport(0,0,f?f.w:cv.width,f?f.h:cv.height);return p.u},bind=(u,i,x)=>{gl.activeTexture(gl.TEXTURE0+i);gl.bindTexture(gl.TEXTURE_2D,x);gl.uniform1i(u,i)};
let vao,va2,rb,cur=[null,null];function attach(a,b){if(cur[0]===a&&cur[1]===b)return;cur=[a,b];for(const V of[vao,va2]){gl.bindVertexArray(V);[[a.p,0,a.c,1],[b.p,2,b.c,3]].forEach(([p,i,c,j])=>{gl.bindBuffer(gl.ARRAY_BUFFER,p);gl.enableVertexAttribArray(i);gl.vertexAttribPointer(i,4,gl.SHORT,true,0,0);gl.bindBuffer(gl.ARRAY_BUFFER,c);gl.enableVertexAttribArray(j);gl.vertexAttribPointer(j,4,gl.UNSIGNED_BYTE,true,0,0);if(V===va2){gl.vertexAttribDivisor(i,1);gl.vertexAttribDivisor(j,1)}})}}
function draw(dt){t+=dt;intro=Math.min(1,intro+dt/3.1);y=scrollY;
 const ks=1-Math.exp(-dt*5);ptr.lx+=(ptr.tx-ptr.lx)*ks;ptr.ly+=(ptr.ty-ptr.ly)*ks;ptr.f+=(ptr.to-ptr.f)*(1-Math.exp(-dt*(ptr.to>ptr.f?9:2.2)));
 const lv=phone?.25:.40,ar=phone?.37:.54,last=anchors.length-1;let goal=0;for(let i=0;i<last;i++){const a=(anchors[i].y-y)/H,b=(anchors[i+1].y-y)/H,g=i?lv:anchors[0].y/H-.05,v=(g-a)/Math.max(.35,b-a+g-ar);{const w=cl(v);goal=i+w+(w*w*(3-2*w)-w)*.45}if(v<1)break}
 if(shown<0||dt===0){shown=goal;sv=0;lag.fill(y)}for(let q=0;q<4;q++){sv+=((goal-shown)*625-sv*50)*dt/4;shown+=sv*dt/4}if(Math.abs(goal-shown)<.0003&&Math.abs(sv)<.002){shown=goal;sv=0}shown=cl(shown,0,last);
 /* three followers of the scroll position, each slower than the last. How far they are behind is how far the light trails */
 [14,9,4.6].forEach((k,j)=>{const f=j?lag[j-1]:y;lag[j]+=(f-lag[j])*(1-Math.exp(-dt*k));if(Math.abs(f-lag[j])<.03)lag[j]=f});const tl=(j,m)=>Math.tanh((y-lag[j])/(H*m))*H*m;
 const i=Math.min(last-1,Math.floor(shown)),p=shown-i,a=anchors[i],b=anchors[i+1];
 {const c=anchors[0],T0=ptr.f>.3&&y<H?Math.atan2(-(ptr.y-(c.y-y)),ptr.x-c.x):.80+.30*Math.sin(t*.09);let d=(T0-bead+Math.PI)%TAU;if(d<0)d+=TAU;bead+=(d-Math.PI)*(1-Math.exp(-dt*1.5))}
 attach(shapes[a.k],shapes[b.k]);let u=use(pr.pt,fb.s);gl.clearColor(0,0,0,1);gl.clear(gl.COLOR_BUFFER_BIT);gl.enable(gl.BLEND);gl.blendFunc(gl.ONE,gl.ONE);
 const put=u=>{gl.uniform2f(u.R,W,H);gl.uniform2f(u.Pt,ptr.x,ptr.y);gl.uniform1f(u.Pf,ptr.f);gl.uniform1f(u.Px,phone?56:92);gl.uniform2f(u.Lk,ptr.lx,ptr.ly);gl.uniform3f(u.A0,a.x,a.y-y,a.s);gl.uniform3f(u.A1,b.x,b.y-y,b.s);gl.uniform2i(u.S,a.id,b.id);gl.uniform1f(u.Bd,bead);gl.uniform1f(u.Sg,.62);gl.uniform3f(u.Lg,tl(0,.08),tl(1,.17),tl(2,.32));gl.uniform1f(u.Jm,go.j);gl.uniform1f(u.Fl,lag[0]/H);gl.uniform1f(u.Rd,phone?W*.27:Math.min(W*.15,H*.25));gl.uniform1f(u.Gl,phone?1.05:1.25);gl.uniform1f(u.P,p);gl.uniform2f(u.Ex,EX[a.k]*(i?1:1),EX[b.k]);gl.uniform1f(u.T,t);gl.uniform1f(u.I,intro);gl.uniform1f(u.D,dpr);gl.uniform1f(u.V,(phone?1.0:.95)*Math.sqrt(N/cnt)*(hf?1:.8));};put(u);gl.uniform2f(u.Ln,0,0);
 gl.bindVertexArray(vao);gl.drawArrays(gl.POINTS,0,cnt);const sp=Math.abs(go.v)/H,sk=cl((sp-.7)/2.6);if(sk>.01){u=use(pr.ln,fb.s);put(u);gl.uniform2f(u.Ln,Math.sign(go.v)*H*.17*Math.tanh(sp*.17),sk*.55);gl.bindVertexArray(va2);gl.drawArraysInstanced(gl.LINES,0,2,Math.round(Math.min(cnt,phone?5200:9000)*(.35+.65*sk)))}gl.disable(gl.BLEND);gl.bindVertexArray(null);
 const bl=(s,d,x,z)=>{const u=use(pr.bl,d);bind(u.A,0,s.t);gl.uniform2f(u.S,x,z);gl.drawArrays(gl.TRIANGLES,0,3)};bl(fb.s,fb.a,1/fb.a.w,0);bl(fb.a,fb.b,0,1/fb.a.h);bl(fb.b,fb.c,1.2/fb.c.w,0);bl(fb.c,fb.d,0,1.2/fb.c.h);bl(fb.d,fb.c,2/fb.c.w,0);bl(fb.c,fb.d,0,2/fb.c.h);
 u=use(pr.out,null);bind(u.A,0,fb.s.t);bind(u.B,1,fb.b.t);bind(u.C,2,fb.d.t);gl.uniform1f(u.T,t);{const c=anchors[0],k=cl(1-shown*6)*intro;gl.uniform4f(u.K,c.x*dpr,(H-(c.y-y))*dpr,c.s*.60*dpr,k)}gl.drawArrays(gl.TRIANGLES,0,3)}
/* ---------- the page and the light move in the same frame. The page goes exactly as fast as you push it: it follows the finger, then coasts. go.v is its speed, and the light reads it ---------- */
const go={pos:0,to:0,v:0,set:-1,max:0,hold:null,jump:null,j:0,k:2.7};
const clampY=v=>cl(v,0,go.max),aim=(v,k)=>{go.to=clampY(v);go.k=k};
function glide(dt){go.max=Math.max(0,root.scrollHeight-innerHeight);const now=scrollY;
 if(go.set<0||Math.abs(now-go.set)>2){go.pos=go.to=now;go.jump=null}const was=go.set<0?now:go.pos;
 if(go.jump){const m=go.jump;m.t=Math.min(1,m.t+dt/m.d);const k=m.t;go.pos=go.to=m.a+(clampY(m.b)-m.a)*k*k*k*(k*(k*6-15)+10);if(k===1)go.jump=null}
 else{go.pos=clampY(go.pos+(go.to-go.pos)*(1-Math.exp(-dt*(go.hold?48:go.k))));if(Math.abs(go.to-go.pos)<.35)go.pos=go.to}
 if(Math.abs(go.pos-now)>.05)scrollTo({top:go.pos,behavior:'instant'});go.set=scrollY;pace(go.pos-was,dt)}
/* speed in pixels a second, and how loose the light is: past two screens a second it stops trying to hold a shape and streams */
function pace(d,dt){go.v+=(d/Math.max(dt,.004)-go.v)*(1-Math.exp(-dt*22));if(Math.abs(go.v)<1)go.v=0;const x=cl((Math.abs(go.v)/H-1.9)/3.6),w=x*x*(3-2*x)*.34;go.j+=(w-go.j)*(1-Math.exp(-dt*(w>go.j?14:7)))}
const drive=()=>root.classList.contains('drive');
function leap(y){go.pos=scrollY;const b=clampY(y);go.hold=null;go.jump={a:go.pos,b,t:0,d:cl(Math.abs(b-go.pos)/H/3.2,.55,1.9)}}
addEventListener('wheel',e=>{if(!drive()||e.ctrlKey||!e.deltaY)return;e.preventDefault();go.jump=null;aim(go.to+e.deltaY*(e.deltaMode===1?32:e.deltaMode===2?H:1),11)},{passive:false});
addEventListener('touchstart',e=>{if(!drive())return;if(e.touches.length>1){go.hold=null;return}const p=e.touches[0],c=go.jump?0:(go.to-go.pos)*go.k;go.stopped=Math.abs(go.v)>H*.25||!!go.jump;go.jump=null;go.to=go.pos;go.hold={y:p.clientY,t0:go.pos,coast:c,at:e.timeStamp,log:[[e.timeStamp,p.clientY]]}},{passive:true});
addEventListener('touchmove',e=>{const h=go.hold;if(!h||e.touches.length>1)return;const p=e.touches[0];go.to=clampY(h.t0+h.y-p.clientY);h.log.push([e.timeStamp,p.clientY]);if(h.log.length>12)h.log.shift()},{passive:true});
for(const n of['touchend','touchcancel'])addEventListener(n,e=>{const h=go.hold;go.hold=null;if(!h||!drive())return;const l=h.log.filter(q=>e.timeStamp-q[0]<90);let v=0;if(l.length>1){const a=l[0],b=l[l.length-1];v=(a[1]-b[1])/Math.max(8,b[0]-a[0])*1000}
 /* a second flick on top of a first one adds to it, as phones do */
 if(Math.abs(v)>300&&v*h.coast>0&&e.timeStamp-h.at<260)v+=h.coast*.7;aim(go.to+(Math.abs(v)>50?v/2.7:0),2.7);if(go.stopped&&e.cancelable&&Math.abs(h.log[h.log.length-1][1]-h.y)<8)e.preventDefault()},{passive:false});
addEventListener('keydown',e=>{if(!drive()||e.altKey||e.ctrlKey||e.metaKey||e.defaultPrevented)return;const f=e.target.closest('a,button,video'),k=e.key,s={ArrowDown:.14,ArrowUp:-.14,PageDown:.85,PageUp:-.85}[k]||(k===' '&&!f?(e.shiftKey?-.85:.85):0);if(k==='Home')leap(0);else if(k==='End')leap(go.max);else if(s){go.jump=null;aim(go.to+s*H,11)}else return;e.preventDefault()});
document.addEventListener('click',e=>{const a=e.target.closest('a[href^="#"]');if(!a||!drive()||e.metaKey||e.ctrlKey)return;const id=a.getAttribute('href').slice(1),el=id==='top'?document.body:document.getElementById(id);if(!el)return;e.preventDefault();leap(id==='top'?0:el.getBoundingClientRect().top+scrollY-(parseFloat(getComputedStyle(el).scrollMarginTop)||0));history.replaceState(null,'','#'+id);if(id!=='top'){el.tabIndex=-1;el.style.outline='none';el.focus({preventScroll:true})}});
let beat=1/60,step=0;
function frame(n){requestAnimationFrame(frame);const raw=n-last;last=n;if(!on||!ready||document.hidden)return;cnt+=Math.round((want-cnt)*Math.min(1,.06));if(raw<250&&window.__ok){sum+=raw;if(++fr===30){if(sum/30>19.5){step++;if((step&1||q<=.6)&&want>N*.38)want=Math.round(want*.8);else if(q>.6){q*=.86;size()}}sum=fr=0}}
 beat+=(cl(raw/1000,.004,.05)-beat)*.2;if(drive())glide(beat);draw(beat)}
const at=(x,z)=>{ptr.x=x;ptr.y=z;ptr.tx=x/W*2-1;ptr.ty=z/H*2-1};
addEventListener('pointermove',e=>{if(e.pointerType==='mouse'){at(e.clientX,e.clientY);ptr.to=1}},{passive:true});document.addEventListener('pointerleave',()=>ptr.to=0);
for(const n of['touchstart','touchmove'])addEventListener(n,e=>{const p=e.touches[0];at(p.clientX,p.clientY);ptr.to=1},{passive:true});for(const n of['touchend','touchcancel'])addEventListener(n,()=>{ptr.to=0;ptr.tx=ptr.ty=0},{passive:true});
const btn=$('#still');function set(v){on=v&&!!gl;root.classList.toggle('still',!on);root.classList.toggle('drive',on&&!calm);go.set=-1;if(btn)btn.textContent=on?'Turn animation off':'Turn animation on'}btn&&(btn.onclick=()=>set(!on));
async function boot(){if(!gl){set(false);btn&&btn.remove();return}hf=!!(gl.getExtension('EXT_color_buffer_float')||gl.getExtension('EXT_color_buffer_half_float'));pr={pt:prog(VS,PF),ln:prog(VS,LF),bl:prog(QV,BF),out:prog(QV,OF)};vao=gl.createVertexArray();va2=gl.createVertexArray();const rd=new Uint16Array(N*4);for(let i=0;i<rd.length;i++)rd[i]=R()*65535;rb=gl.createBuffer();gl.bindVertexArray(vao);gl.bindBuffer(gl.ARRAY_BUFFER,rb);gl.bufferData(gl.ARRAY_BUFFER,rd,gl.STATIC_DRAW);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.UNSIGNED_SHORT,true,0,0);gl.bindVertexArray(va2);gl.enableVertexAttribArray(4);gl.vertexAttribPointer(4,4,gl.UNSIGNED_SHORT,true,0,0);gl.vertexAttribDivisor(4,1);gl.bindVertexArray(null);
 shapes.sun=await make(sun());shapes.drone=shapes.sun;for(const k of['fish','layers','pages','form','coin','galaxy','face'])shapes[k]=shapes.drone;size();ready=true;set(true);requestAnimationFrame(n=>{last=n;requestAnimationFrame(frame)});
 const wait=()=>new Promise(r=>setTimeout(r,calm?0:60)),later=async(k,f)=>{await wait();shapes[k]=await make(await f());cur=[null,null]};if(!calm)await new Promise(r=>setTimeout(r,scrollY>innerHeight?0:300));
 for(const[k,f]of Object.entries({drone,fish,layers,pages,form,coin}))await later(k,f);const im=new Image();im.crossOrigin='anonymous';im.src=cv.dataset.face;try{await im.decode();await later('face',()=>face(im))}catch(e){}await later('galaxy',galaxy);
 if(calm){intro=1;t=3;draw(0);set(false);root.classList.add('frozen');addEventListener('scroll',()=>draw(0),{passive:true})}
 let mt=0;new ResizeObserver(()=>{clearTimeout(mt);mt=setTimeout(place,80)}).observe(document.body);addEventListener('resize',()=>{if(root.clientWidth!==W||Math.abs(cv.offsetHeight-H)>4)size()});window.__ok=true;window.__ms=performance.now()}
document.fonts.ready.then(boot);window.__s={draw,glide,go,place,at,ptr,set I(v){intro=v},get shown(){return shown},set shown(v){shown=v},get t(){return t}};
/* videos play only while you can see them */
const io=new IntersectionObserver(es=>es.forEach(e=>e.isIntersecting&&!calm?e.target.play().catch(()=>{}):e.target.pause()),{threshold:.25});$$('video').forEach(v=>io.observe(v));
const cp=$('#copy');cp&&(cp.onclick=async()=>{try{await navigator.clipboard.writeText('yashchauhan2905@gmail.com');cp.textContent='Copied'}catch(e){const g=getSelection(),a=document.createRange();a.selectNodeContents($('.mail'));g.removeAllRanges();g.addRange(a);cp.textContent='Selected, now copy it'}setTimeout(()=>cp.textContent='Copy my email',2200)});
}
