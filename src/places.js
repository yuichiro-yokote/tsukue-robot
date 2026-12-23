// 行き先ごとの風景。どれも計算だけで描く（GLSL）。遠いものから順に重ねる。
// AT(距離) で「線路からその距離に立つ板」の座標 X（線路に沿う長さ）と Y（地面からの高さ）[m] が決まる
export const COMMON = `
precision highp float; uniform vec3 uTop,uLow,uHaze,uLand,uSun,uLite; uniform float night,s,time,px,moon,dark,tun; varying vec3 dir;
vec3 d,C,col,top,low,haze,land,sun,lite; float k,D,X,Y,w,zo,FOG,CUT=0.,CW=30.;
float R(float n){n=fract(n*.1031+.137);n*=n+33.33;n*=n+n;return fract(n);} float h2(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
float n1(float x){float i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(R(i),R(i+1.),f);}
float n2(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h2(i),h2(i+vec2(1,0)),f.x),mix(h2(i+vec2(0,1)),h2(i+vec2(1,1)),f.x),f.y);}
float f1(float x){return n1(x)*.55+n1(x*2.1+7.)*.27+n1(x*4.3+3.)*.12+n1(x*9.1)*.06;}
const mat2 RO=mat2(.8,.6,-.6,.8);
float f2(vec2 p){float a=n2(p)*.5;p=RO*p*2.1+3.;a+=n2(p)*.27;p=RO*p*2.03+5.;a+=n2(p)*.15;p=RO*p*2.1;return a+n2(p)*.08;}
vec3 S(float r,float g,float b){return pow(vec3(r,g,b),vec3(2.2));}
float below(float y,float h){return 1.-smoothstep(h-w,h+w,y);}
float rect(vec2 p,vec2 a,vec2 b){vec2 q=smoothstep(a-w,a+w,p)*(1.-smoothstep(b-w,b+w,p));return q.x*q.y;}
float ell(vec2 p,vec2 c,vec2 r){float e=w/min(r.x,r.y);return 1.-smoothstep(1.-e,1.+e,length((p-c)/r));}
float cell(float x,float sp,out float id){id=floor(x/sp);return (fract(x/sp)-.5)*sp;}
vec3 air(vec3 c){return mix(c,haze,1.-exp(-D/FOG));}
float lamp(){return smoothstep(.1,.5,night+.15);}
#define AT(z) D=float(z)+zo;w=D*px;X=C.x+d.x*k*D+s;Y=C.y+d.y*k*D+5.;
#define PUT(c,m) col=mix(col,c,clamp(m,0.,1.));
#define GROUND float gt=(-5.-C.y)/d.y;D=min(gt*-d.z,4000.);X=C.x+d.x*gt+s;w=px*D*D/(C.y+5.);
vec3 stars(vec3 v,float n){vec3 o=vec3(0.);for(int i=0;i<2;i++){float q=70.+float(i)*47.;vec2 g=v.xy/-v.z*q,id=floor(g);float r=h2(id+float(i)*17.);o+=mix(vec3(.75,.85,1.),vec3(1.,.86,.7),h2(id+5.))*step(1.-n,r)*(1.-smoothstep(.02,.16,length(fract(g)-.5+.6*(vec2(h2(id+3.),h2(id+9.))-.5))))*(.62+.38*sin(time*2.+r*4000.));}return o;}
vec3 sky(vec3 d){float e=max(d.y,0.);vec3 c=mix(low,top,1.-exp(-e*7.)),L=normalize(vec3(.10,.031,-1.));float a=dot(d,L);c+=sun*(pow(max(a,0.),260.)*.35+pow(max(a,0.),3500.)*.5);
  float r=acos(clamp(a,-1.,1.));vec3 face=mix(sun,vec3(1.,.97,.88),.6)*(1.25-.22*f2(d.xy*46.)*night);c=mix(c,face,1.-smoothstep(moon-px,moon+px,r));
  c+=stars(d,.07)*night*night*smoothstep(.02,.25,e);
  float cl=smoothstep(.46,.8,f2(vec2(d.x/-d.z*2.2+time*.006,d.y/-d.z*7.)))*smoothstep(.02,.12,e);return mix(c,mix(low,vec3(1.),.18*(1.-night))+sun*.10,cl*.55);}
// 山なみ。h は高さ、base は基準の色
void ridge(float hh,vec3 c,float mist){float m=below(Y,hh);PUT(mix(c,haze,mist*smoothstep(hh+4.,hh-hh*.9-6.,Y)),m)}
// 杉。円すい形に、枝の段を付ける
float cedar(float sp,float a,float b,float sd){float m=0.,id;for(int i=0;i<2;i++){float x=cell(X+float(i)*sp*.5+sd*7.,sp,id);if(n1((id+float(i)*.5)*sp/CW)<CUT)continue;id+=sd+float(i)*31.;float h=mix(a,b,R(id)),y=Y/h;x+=(R(id+4.)-.5)*sp*.5;m=max(m,below(abs(x),h*.2*(1.-y)*(.62+.55*fract(-y*8.+R(id))))*step(0.,Y)*step(Y,h));}return m;}
// 丸い木。x に形、y に明るさ
vec2 tree(float sp,float a,float b,float sd){vec2 o=vec2(0.,1.);float id;for(int i=0;i<2;i++){float x=cell(X+float(i)*sp*.5+sd*7.,sp,id);if(n1((id+float(i)*.5)*sp/CW)<CUT)continue;id+=sd+float(i)*31.;float h=mix(a,b,R(id)),r=h*.4;x+=(R(id+4.)-.5)*sp*.3;vec2 p=vec2(x,Y-h*.62);float g=length(p*vec2(.86,1.12))+r*.55*(f2(p*2.2/sqrt(r)+id*7.)-.5);float m=below(g,r);if(m>.01){o.y=mix(o.y,.62+.3*p.y/r+.7*(f2(p*4./sqrt(r)+id)-.36),m);}float t=below(abs(x+.12*sin(Y+id)),h*.022)*step(0.,Y)*step(Y,h*.6);if(t>m){o.y=mix(o.y,.25,t);}o.x=max(o.x,max(m,t));}return o;}
// 松。曲がった幹に、平たい葉のかたまりを重ねる
vec2 pine(float sp,float a,float b,float sd){float id,x=cell(X+sd*7.,sp,id);if(n1(id*sp/CW)<CUT)return vec2(0.);id+=sd;float h=mix(a,b,R(id)),lean=(R(id+2.)-.5)*.5;vec2 p=vec2(x,Y);p.x-=lean*Y+.35*sin(Y*.8+id);float m=0.;for(int i=0;i<5;i++){float f=float(i)/4.,z=h*(.5+.5*f),q=(R(id+float(i)*3.)-.5)*h*.42*(1.-f*.6);m=max(m,ell(p+vec2(0.,.12*sin(p.x*7.)),vec2(q,z),vec2(h*(.27-.14*f),h*.055)));}float t=below(abs(p.x),h*.022*(1.4-Y/h))*step(0.,Y)*step(Y,h);return vec2(max(m,t),m>t?.75+.3*n2(p*6.):.45);}
// 切妻の家。t は屋根の高さの割合（かやぶきは大きい）
void house(float sp,float many,float W0,float H0,float t,vec3 wall,vec3 roofc,float sd){float id,x=cell(X+sd*9.,sp,id);if(R(id+sd)>many)return;x+=(R(id+3.)-.5)*(sp-W0*2.6);float W=W0*(.85+.3*R(id+5.)),H=H0*(.9+.2*R(id+8.)),RH=W*t,ov=W*.16;
  float body=rect(vec2(x,Y),vec2(-W,0.),vec2(W,H)),roof=below(abs(x),(W+ov)*(1.-(Y-H)/RH*(t>1.?.92:.62)))*step(H-.15,Y)*below(Y,H+RH);vec3 a=wall*lite*(.8+.3*R(id+6.));
  float g=fract(x/1.1);a*=1.-.35*(1.-smoothstep(0.,.1+w,min(g,1.-g)));float win=rect(vec2(abs(x)-W*.45,Y-H*.45),vec2(-W*.27),vec2(W*.27,H*.2)),on=step(.3,R(id+2.))*lamp();a=mix(a,mix(S(.2,.22,.25)*lite,S(1.,.8,.5)*1.6,on),win);
  PUT(air(a),body) PUT(air(roofc*lite*(.8+.25*n2(vec2(X*3.,Y*.6)))),roof) col+=S(1.,.7,.4)*.16*on*exp(-length(vec2(x,Y-H*.4))*.35)*exp(-D/FOG);}
// 街の建物。色・高さ・窓・縦の看板が1棟ずつ違う
void blocks(float sp,float a,float b,float sd,float sign){float id,x=cell(X+sd*13.,sp,id);id+=sd*5.;float H=mix(a,b,R(id)),W=sp*.5*(.88+.12*R(id+1.)),r=R(id+5.);H+=step(abs(x),W*.5)*1.3*step(.55,R(id+3.));
  float m=below(abs(x),W)*below(Y,H)*step(0.,Y);vec3 c=r<.2?S(.78,.70,.56):r<.4?S(.58,.32,.25):r<.58?S(.47,.53,.50):r<.76?S(.66,.63,.60):r<.9?S(.42,.36,.33):S(.80,.74,.66);c*=lite*(.82+.25*R(id+9.));
  vec2 g=vec2(1.9+.8*R(id+6.),3.2),q=vec2(x,Y-.5)/g,f=(fract(q)-.5)*g,wi=floor(q);float win=rect(f,vec2(-g.x*.27,-1.),vec2(g.x*.27,.85))*step(Y,H-1.1)*step(abs(x),W-.4);float on=step(.45,h2(wi+id*3.7))*lamp();
  c=mix(c,mix(S(.24,.28,.33)*(lite+.05),S(1.,.82,.52)*1.5,on),win);c*=1.-.3*rect(vec2(x,Y),vec2(-W,H-.75),vec2(W,H-.45));
  float sx=x-W*.72*(R(id+7.)>.5?1.:-1.),sg=rect(vec2(sx,Y),vec2(-.55,3.4),vec2(.55,min(H-.4,8.+3.*R(id+4.))))*step(1.-sign,R(id+8.));float hh=R(id+11.);vec3 sc=hh<.4?S(.75,.16,.12):hh<.7?S(.12,.35,.50):S(.90,.72,.25);float mk=step(.35,fract(Y*.95))*step(abs(sx),.3);
  vec3 sl=mix(sc,S(1.,.95,.85),mk*.85);c=mix(c,sl*lite+sl*lamp()*1.1,sg);PUT(air(c),m) col+=sc*lamp()*step(1.-sign,R(id+8.))*.22*exp(-length(vec2(sx*1.4,max(abs(Y-6.)-2.5,0.)))*.7)*exp(-D/FOG);}
void smoke(float sp,float hh,float sd){float id,x=cell(X+sd*9.,sp,id);id+=sd;float H=hh*(.8+.4*R(id)),r=1.1+.5*Y/H*-1.;float m=below(abs(x),max(r,.5)+.35)*step(0.,Y)*step(Y,H);vec3 c=mix(S(.50,.30,.25),S(.50,.48,.46),step(.5,R(id+2.)))*lite*(.75+.4*smoothstep(-1.5,1.5,x));c*=1.-.35*step(.86,fract(Y/H*1.02+.1));
  vec2 p=vec2(x,Y-H);float u=max(p.y,0.),bend=u*.9+u*u*.02;float q=length(vec2((p.x+bend)/(1.2+u*.45),0.)),t=f2(vec2((p.x+bend)*.16,p.y*.16-time*.35)+id*9.);PUT(mix(S(.36,.34,.36)*lite,haze,.35),exp(-q*q)*smoothstep(.25,.75,t+.25*exp(-u*.2))*step(0.,p.y)*exp(-u*.035)*.85) PUT(air(c),m)}
// 電柱と電線
void poles(){AT(16) Y-=5.;float id,x=cell(X,36.,id),q=x/18.;float m=max(below(abs(x),.12)*step(Y,4.6),max(below(abs(x),.8)*max(below(abs(Y-4.2),.05),below(abs(Y-3.6),.05)),below(abs(abs(x)-.55),.045)*max(below(abs(Y-4.33),.09),below(abs(Y-3.73),.09))));
  float a=abs(q),sag=a*(2.-a)*1.1,wi=0.;for(int i=0;i<3;i++)wi=max(wi,(1.-smoothstep(.015,.025+w,abs(Y-(4.25-float(i)*.33-sag))))*.6);PUT(S(.34,.26,.20)*lite*(.25+.5*(1.-smoothstep(-.12,.12,x))),max(m,wi))}
// 雪・花びら・木の葉・泡。len は横への伸び、v は落ちる速さ
float fall(float n,float len,float v,float size){float m=0.;vec2 a=d.xy/-d.z;for(int i=0;i<3;i++){float q=float(i);vec2 p=a*(13.+q*11.);p.x+=s*.26/(1.+q*.8)+.3*sin(time*.9+q*2.+p.y);p.y+=time*v*(1.+q*.25);vec2 id=floor(p),f=fract(p)-.5;f+=.5*(vec2(h2(id+q),h2(id+q+7.))-.5);m=max(m,step(1.-n,h2(id+q*3.))*(1.-smoothstep(size*.5,size,length(f*vec2(1./len,1.)))));}return m;}
// 水面。空を映し、波で崩す
vec3 water(vec3 tint,float rough){vec3 r=vec3(d.x,-d.y+rough*(n2(vec2(X*.35,D*.12+time*.5))-.5),d.z);vec3 c=mix(sky(normalize(r))*.8,tint*lite,.35);float gl=pow(max(n2(vec2(X*1.3,D*.5-time*.8)),0.),9.);vec3 L=normalize(vec3(.10,-.031,-1.));return c+sun*gl*1.6*exp(-abs(d.x/-d.z-.10)*9.)*exp(-abs(d.y)*2.);}
`;

const FAR = (h, c, snow = 0) => `{AT(1500) X=d.x*k*D+s*.6;Y-=5.;float h=6.+${h}*pow(f1(X/260.),2.);vec3 c=mix(haze,${c}*lite,.5);c=mix(c,mix(haze,lite,.6),${snow ? `smoothstep(${snow}.,${snow + 16}.,Y+9.*n1(X/5.))*.8` : '0.'});ridge(h,c,.75);}`;
// 木におおわれた斜面。葉の色 a と b がまだらに混じる
const SLOPE = (z, len, lo, hi, a, b, sd) => `{AT(${z}) float h=${lo}+${hi}*pow(f1(X/${len}+${sd}),1.5);float hh=h+cedarTop(${(z / 230).toFixed(2)},${sd});float t=f2(vec2(X,Y)*${(9 / Math.sqrt(z) / 3).toFixed(3)}+${sd});vec3 c=mix(${a},${b},smoothstep(.35,.65,t))*(.6+.7*n2(vec2(X,Y*1.4)*${(20 / Math.sqrt(z) / 3).toFixed(3)}))*lite;ridge(hh,air(c),.45);}`;
const TOP = `float cedarTop(float q,float sd){float id,x=cell(X+sd,2.6*q,id);return (R(id)*2.4+1.2)*q*(1.-abs(x)/(1.3*q));}`;
const gorge = (a, b, c, near) => `FOG=900.;col=sky(d);${FAR('150.', 'S(.38,.44,.48)', 0)}${SLOPE(600, '150.', '4.', '95.', a, b, '3.')}${SLOPE(260, '80.', '0.', '58.', b, c, '11.')}
 if(d.y<0.){GROUND vec3 g=water(S(.16,.36,.36),.10);float bank=smoothstep(.42,.5,n1(X/60.)*.5+abs(D-75.)/110.);float st=mix(n2(vec2(X*2.6,D*1.7)),n2(vec2(X*.9,D*.8)+5.),.45);vec3 r=mix(S(.52,.50,.47),S(.33,.33,.31),st)*lite;g=mix(g,r,max(bank,smoothstep(.74,.8,n2(vec2(X*.3,D*.16)))));g=mix(g,lite*.9,smoothstep(.72,.8,n2(vec2(X*.5-time*1.5,D*.9)))*(1.-bank)*.5);col=air(g);}
 {AT(110) Y-=2.5*n1(X/9.);CUT=.34;CW=48.;float m=max(cedar(7.,7.,15.,2.),below(Y,1.+2.*n1(X/4.))*step(-2.5,Y));CUT=0.;PUT(air(mix(S(.13,.25,.17),S(.24,.36,.20),f2(vec2(X,Y*2.)*.9))*lite*.8),m)}
 {AT(${near ? 34 : 40}) CUT=.45;CW=31.;vec2 m=tree(9.,5.,8.5,5.);CUT=0.;PUT(air(mix(${b},${c},smoothstep(.25,.7,f2(vec2(X*.28,Y*.3))))*lite*m.y),m.x)}`;
const pole = 'poles();';

export const PLACES = [
  { id: 'fields', name: '田園', group: '里と町', glsl: `FOG=600.;col=sky(d);{AT(1500) X=d.x*k*D+s*.6;Y-=5.;float h=6.+88.*pow(f1(X/260.),2.);vec3 c=mix(haze,land,.30);c=mix(c,mix(haze,vec3(1.),.35),smoothstep(30.,48.,Y+9.*n1(X/5.))*.5);ridge(h,c,.75);}
 {AT(420) Y-=5.;float h=-3.+19.*pow(f1(X/70.+20.),1.7)+.9*n1(X/1.7);ridge(h,mix(haze,land,.68),.6);}
 if(d.y<0.){GROUND if(D<420.){vec2 q=vec2(X/26.+floor(D/14.)*.37,D/14.),id=floor(q),f=fract(q);float e=smoothstep(.03,.03+w/14.+px*D/26.,min(f.y,1.-f.y))*smoothstep(.015,.015+px*D/13.,min(f.x,1.-f.x)),wt=step(.42,h2(id));vec3 rd=vec3(d.x,-d.y+.01*(n1(X*1.7+time)-.5),d.z);
  vec3 g=mix(mix(land,haze,.22),mix(land,haze,.42),h2(id+7.))*(.85+.3*n2(vec2(X*.5,D*.25))*(1.-smoothstep(60.,200.,D)));g=mix(g,S(.45,.55,.28)*lite,.35);vec3 c=mix(g,mix(sky(rd)*.72,land,.16),wt*e);c=mix(c,mix(land,haze,.12),(1.-e)*.6*(1.-smoothstep(60.,260.,D)));col=mix(c,mix(haze,land,.4),smoothstep(120.,420.,D)*.7);}else col=mix(haze,land,.5);}
 {AT(150) house(17.,.6,3.6,2.8,.75,S(.62,.52,.42),S(.30,.31,.35),1.);} {AT(95) CUT=.55;CW=37.;vec2 m=tree(8.,3.,8.,1.);CUT=0.;PUT(mix(haze,mix(land,S(.22,.34,.18)*lite,.5),.86)*m.y,m.x)}
 {AT(30) float h=.2+1.5*smoothstep(.55,.95,n1(X/11.))+.4*f1(X*1.9);PUT(mix(land,S(.3,.36,.18)*lite,.4)*(.55+.5*n2(vec2(X,Y)*3.)),below(Y,h)*step(0.,Y))}${pole}` },
  { id: 'city', name: '都会', group: '里と町', bank: 0x55514c, glsl: `FOG=420.;col=sky(d);{AT(900) float id,x=cell(X,26.,id);ridge(8.+30.*R(id)*R(id+3.)+10.*step(.93,R(id+7.))*step(abs(x),5.),mix(haze,S(.36,.34,.4)*lite,.55),.5);}
 {AT(420) smoke(150.,34.,2.);} {AT(330) blocks(19.,10.,27.,3.,.0);} {AT(190) blocks(15.,10.,22.,1.,.5);}
 if(d.y<0.){GROUND vec3 g=S(.47,.44,.41)*lite*(.85+.2*n2(vec2(X,D)*.6));float tr=min(abs(D-74.),abs(D-77.));g=mix(g,S(.75,.75,.78)*lite,(1.-smoothstep(.08,.1+w,tr))*.6);g+=S(1.,.75,.45)*lamp()*.25*pow(n1(X/6.),3.);col=air(g);}
 {AT(105) blocks(12.,8.,15.,7.,.75);}
 {AT(76) float id,x=cell(X+time*7.,190.,id);vec2 p=vec2(x,Y);float b=rect(p,vec2(-5.4,.7),vec2(5.4,3.6));vec3 c=mix(S(.22,.38,.30),S(.86,.80,.62),step(1.9,Y))*lite;float wi=rect(vec2((fract(x/1.2)-.5)*1.2,Y),vec2(-.45,2.),vec2(.45,3.1))*step(abs(x),5.);c=mix(c,mix(S(.25,.3,.34)*lite,S(1.,.86,.6)*1.7,lamp()),wi);PUT(air(c),max(b,rect(p,vec2(-4.6,3.6),vec2(4.6,3.95)))) PUT(S(.1,.1,.1)*lite,max(ell(vec2(abs(x)-3.,Y),vec2(0.,.5),vec2(.5)),below(abs(x-.6*(Y-3.9)),.05)*step(3.9,Y)*step(Y,5.6)))}
 {AT(52) house(8.6,.5,3.9,5.6,.42,S(.50,.40,.32),S(.27,.29,.33),4.);} {AT(42) float id,x=cell(X,21.,id);PUT(S(.16,.17,.18)*lite,max(below(abs(x),.07)*step(0.,Y)*step(Y,5.2),0.)) PUT(mix(S(.8,.82,.8)*lite,S(1.,.88,.62)*2.,lamp()),ell(vec2(x,Y),vec2(0.,5.4),vec2(.28))) col+=S(1.,.8,.5)*lamp()*.4*exp(-length(vec2(x,Y-5.4))*1.3);}${pole}` },
  { id: 'factory', name: '工場', group: '里と町', bank: 0x4b4643, glsl: `FOG=360.;col=mix(sky(d),haze,.25);{AT(700) smoke(120.,46.,1.);float id,x=cell(X,34.,id);ridge(6.+16.*R(id),mix(haze,S(.36,.33,.34)*lite,.6),.4);} {AT(330) smoke(74.,38.,5.);}
 {AT(230) float id,x=cell(X,8.,id);float g=R(floor(X/64.));float h=7.+4.*g+3.4*fract(x/8.+.5);vec3 c=S(.42,.29,.25)*lite*(.8+.3*g);float wi=rect(vec2((fract(X/3.)-.5)*3.,Y),vec2(-.9,2.),vec2(.9,5.));c=mix(c,mix(S(.2,.23,.26)*lite,S(1.,.68,.35)*1.5,lamp()*step(.3,R(floor(X/3.)))),wi);PUT(air(c),below(Y,h))}
 {AT(170) float id,x=cell(X+40.,170.,id);float m=rect(vec2(x,Y),vec2(-11.,0.),vec2(11.,15.));vec3 c=S(.40,.46,.47)*lite*(.55+.6*sqrt(max(1.-x*x/121.,0.)));c*=1.-.4*step(.93,fract(x/3.6))-.3*step(.95,fract(Y/5.));PUT(air(c),max(m,ell(vec2(x,Y),vec2(0.,15.),vec2(11.,2.4))))} {AT(150) smoke(97.,27.,8.);}
 if(d.y<0.){GROUND vec3 g=D>70.&&D<120.?water(S(.22,.24,.22),.05):S(.38,.35,.32)*lite*(.75+.4*n2(vec2(X,D)*.4));col=air(g);}
 {AT(62) float id,x=cell(X,13.,id);house(26.,.75,5.5,4.2,.4,S(.40,.33,.29),S(.33,.28,.27),3.);PUT(S(.23,.19,.17)*lite,below(Y,1.3)*step(0.,Y)*step(.1,fract(X/1.8)))}${pole}` },
  { id: 'port', name: '港', group: '里と町', bank: 0x5a5a58, glsl: `FOG=700.;col=sky(d);${FAR('46.', 'S(.40,.44,.50)')}if(d.y<0.){GROUND col=air(water(S(.12,.28,.36),.05));}
 {AT(420) float id,x=cell(X+time*1.5,210.,id);vec2 p=vec2(x,Y);float hull=rect(p,vec2(-26.-Y*.5,0.),vec2(26.+Y*.6,6.5)),up=max(rect(p,vec2(-13.,6.),vec2(15.,10.)),rect(p,vec2(-8.,9.),vec2(9.,13.)));vec3 c=mix(S(.16,.17,.2),S(.55,.16,.13),step(Y,1.6))*lite;PUT(air(c),hull) c=S(.86,.83,.76)*lite;float wi=rect(vec2((fract(x/2.)-.5)*2.,fract(Y/3.5)*3.5),vec2(-.5,1.3),vec2(.5,2.4));c=mix(c,S(1.,.8,.5)*1.4*lamp()+S(.2,.25,.3)*lite,wi);PUT(air(c),up) for(int i=0;i<2;i++){vec2 q=p-vec2(-3.+float(i)*8.,13.);PUT(air(mix(S(.7,.2,.15),S(.12,.12,.12),step(4.2,q.y))*lite),rect(q-vec2(-q.y*.12,0.),vec2(-1.4,0.),vec2(1.4,6.))) float u=max(q.y-6.,0.);PUT(mix(S(.4,.38,.4)*lite,haze,.4),step(6.,q.y)*exp(-pow((q.x-u*1.1)/(1.5+u*.4),2.))*smoothstep(.3,.7,f2(vec2(q.x-u,q.y-time)*.2))*exp(-u*.05)*.8)}PUT(S(.2,.17,.15)*lite,max(below(abs(abs(x)-20.),.22)*step(0.,Y)*step(Y,19.),0.))}
 {AT(170) float id,x=cell(X+20.,95.,id);float h=17.,b=below(abs(abs(x)-2.2*(1.2-Y/h)),.25)*step(0.,Y)*step(Y,h);float arm=below(abs(Y-h-(x+3.)*.45),.35)*step(-5.,x)*step(x,15.);float ln=below(abs(x-14.),.08)*step(9.,Y)*step(Y,h+7.);PUT(air(S(.24,.24,.26)*lite),max(max(b,arm),ln))}
 {AT(150) float id,x=cell(X,24.,id);float H=7.+R(id),r=11.;float hh=H+3.2*(1.-abs(x)/r);vec3 c=S(.56,.28,.21)*lite*(.8+.25*R(id+2.))*(.9+.14*step(.5,fract(Y*1.6)));float ar=max(rect(vec2(cell(X,6.,id),Y),vec2(-1.1,0.),vec2(1.1,3.2)),ell(vec2(cell(X,6.,id),Y),vec2(0.,3.2),vec2(1.1)));c=mix(c,S(.18,.2,.2)*lite+S(1.,.7,.4)*lamp()*.8*step(.5,R(id)),ar);PUT(air(c),below(abs(x),r)*below(Y,hh)*step(0.,Y)*step(.32,R(floor(X/72.))))}
 {AT(100) PUT(air(S(.50,.48,.44)*lite*(.8+.3*n1(X*.7))),below(Y,.9)*step(0.,Y)) float id,x=cell(X+7.,30.,id);vec2 p=vec2(x,Y);PUT(S(.26,.18,.13)*lite,max(below(abs(x),.12)*step(0.,Y)*step(Y,8.),rect(p,vec2(-4.-Y*.5,.2),vec2(4.+Y*.6,1.7)))*step(.35,R(id)))}${pole}` },
  { id: 'sakura', name: '桜の土手', group: '里と町', bank: 0x6f7a2c, bed: 0x4a4038, glsl: `FOG=520.;col=sky(d);${FAR('80.', 'S(.42,.50,.52)', 38)}${SLOPE(420, '90.', '-3.', '24.', 'S(.34,.44,.25)', 'S(.82,.64,.68)', '5.')}
 if(d.y<0.){GROUND vec3 y=mix(S(.50,.58,.22),S(.95,.83,.20),smoothstep(.15,.5,mix(n2(vec2(X*3.,D*2.2)),.6,smoothstep(20.,55.,D))))*lite*(.88+.2*n2(vec2(X*.4,D*.3)));vec3 g=D>62.&&D<104.?water(S(.25,.38,.40),.05):D<62.?y:S(.42,.52,.25)*lite*(.8+.3*n2(vec2(X,D)*.3));col=air(g);}
 {AT(150) house(32.,.6,4.2,3.,1.15,S(.62,.52,.42),S(.46,.38,.28),2.);} {AT(110) vec2 m=tree(10.,8.,12.,3.);PUT(air(mix(S(.93,.68,.75),S(1.,.88,.90),smoothstep(.2,.7,f2(vec2(X,Y)*.7)))*lite*(m.y<.3?.25:m.y*1.05)),m.x) PUT(air(S(.40,.48,.24)*lite),below(Y,1.+.5*n1(X))*step(0.,Y))}
 {AT(36) vec2 m=tree(17.,7.5,10.5,8.);PUT(mix(S(.92,.62,.71),S(1.,.87,.89),smoothstep(.2,.7,f2(vec2(X,Y)*1.1)))*lite*(m.y<.3?.22:m.y*1.05),m.x)} PUT(S(1.,.82,.87)*(lite+.06),fall(.16,1.5,.8,.09)*.9)` },
  { id: 'sea', name: '海辺', group: '山と水', bank: 0x8d8455, bed: 0x5c5548, glsl: `FOG=1500.;col=sky(d);{AT(2600) X=d.x*k*D+s*.6;Y-=5.;ridge(-2.+62.*pow(smoothstep(.4,.95,n1(X/420.)),1.4)*(.8+.3*f1(X/60.)),mix(haze,S(.34,.44,.50)*lite,.45),.6);}
 if(d.y<0.){GROUND vec3 g=water(S(.08,.36,.46),.045);float sh=42.+5.*sin(X*.05)+3.*n1(X*.13)+2.*sin(time*.7+X*.02);float fo=exp(-pow((D-sh-1.)/1.6,2.))+.7*exp(-pow((D-sh-9.-2.*sin(time*.5+X*.03))/1.,2.))*step(.4,n1(X*.12+time*.1));g=mix(g,S(.12,.55,.55)*lite,exp(-max(D-sh,0.)*.06)*.6);vec3 sa=S(.87,.78,.60)*lite*(.86+.2*n2(vec2(X,D)*.8));g=mix(sa,g,smoothstep(sh-.6,sh+.6,D));g=mix(g,vec3(1.)*lite+.05,clamp(fo,0.,1.)*.85);col=air(g);}
 {AT(520) float id,x=cell(X+time*2.,120.,id);vec2 p=vec2(x,Y);float r=R(id);if(r>.35){PUT(air(S(.93,.90,.82)*lite*(x<0.?.8:1.)),below(abs(x)*1.25,(12.-Y)*.55)*step(1.4,Y)) PUT(air(S(.3,.2,.14)*lite),rect(p,vec2(-4.-Y*.8,0.),vec2(4.+Y*.8,1.3)))}}
 {AT(330) float id,x=cell(X+90.,620.,id);float h=15.*(1.-smoothstep(20.,64.,abs(x+18.)))*(.8+.3*f1(X/9.));PUT(air(mix(S(.42,.38,.33),S(.28,.40,.22),smoothstep(3.,8.,Y))*lite*(.75+.4*n2(vec2(X,Y)*.4))),below(Y,h)*step(0.,Y)) vec2 p=vec2(x+18.,Y-13.);PUT(air(S(.95,.93,.88)*lite),rect(p,vec2(-1.7+p.y*.05,0.),vec2(1.7-p.y*.05,13.))) PUT(air(S(.6,.18,.14)*lite),rect(p,vec2(-1.5,13.),vec2(1.5,16.))) col+=S(1.,.92,.7)*night*2.*exp(-length(p-vec2(0.,14.5))*.6)*(.5+.5*sin(time*1.4));}
 {AT(30) CUT=.38;CW=44.;vec2 m=pine(15.,7.,10.5,4.);CUT=0.;PUT(mix(S(.22,.17,.12),S(.19,.33,.20),step(.6,m.y))*lite*m.y*1.2,m.x) PUT(S(.55,.55,.32)*lite*(.7+.5*n1(X*4.)),below(Y,.5+.8*n1(X*1.3))*step(0.,Y))}` },
  { id: 'mountain', name: '山あい', group: '山と水', bank: 0x3f5a2c, glsl: gorge('S(.20,.36,.24)', 'S(.28,.44,.24)', 'S(.36,.52,.26)', 1) + pole },
  { id: 'autumn', name: '紅葉の谷', group: '山と水', bank: 0x7a5a2a, glsl: gorge('S(.70,.27,.13)', 'S(.86,.52,.16)', 'S(.74,.18,.12)', 1) + 'PUT(S(.90,.42,.14)*(lite+.03),fall(.09,1.6,1.,.1)*.95)' },
  { id: 'fuji', name: '富士と茶畑', group: '山と水', bank: 0x4f7a2c, bed: 0x4a4436, glsl: `FOG=1100.;col=sky(d);{AT(3000) float x=d.x*k*D+80.-1400.*(fract(s/26000.+.5)-.5),a=abs(x);float h=430.*exp(-a/330.)*smoothstep(-20.,60.,a+40.)-22.;h=min(h,372.+7.*n1(x/9.))+4.*n1(x/22.);Y-=5.;float sn=smoothstep(215.,265.,Y+60.*n1(x/17.)+14.*n1(x/5.));vec3 c=mix(mix(haze,S(.32,.38,.55)*lite,.62),mix(haze,lite,.75),sn)*(x<0.?.94:1.05);ridge(h,c,.7);}
 ${SLOPE(800, '170.', '-4.', '40.', 'S(.28,.40,.30)', 'S(.36,.46,.28)', '7.')}
 if(d.y<0.){GROUND float r=D/3.4+1.6*sin(X/38.)+.8*n1(X/70.),f=fract(r),rw=px*D*D/(C.y+5.)/3.4;float rou=mix(sqrt(max(1.-pow(f*2.-1.,2.),0.)),.7,smoothstep(.1,.5,rw));vec3 g=mix(S(.20,.27,.12),mix(S(.36,.55,.20),S(.55,.70,.28),n2(vec2(X*.4,floor(r)))),rou)*lite;g*=.86+.25*n2(vec2(X*2.,D*3.));col=air(g);}
 {AT(190) house(60.,.6,4.,2.8,1.1,S(.62,.52,.42),S(.42,.34,.25),2.);CUT=.62;CW=40.;vec2 m=tree(14.,5.,9.,6.);CUT=0.;PUT(air(S(.24,.38,.18)*lite*m.y),m.x)}
 {AT(26) float id,x=cell(X,1.9,id);float h=.3+1.5*sqrt(max(1.-x*x*1.05,0.));PUT(mix(S(.24,.40,.14),S(.52,.68,.26),smoothstep(.5,1.7,Y))*lite*(.7+.5*n2(vec2(X,Y)*7.)),below(Y,h)*step(0.,Y))}${pole}` },
  { id: 'lake', name: '湖', group: '山と水', bank: 0x67713a, bed: 0x4b4a45, glsl: `FOG=1300.;float up=d.y;float sh=0.;if(d.y<0.){GROUND sh=D;if(D>56.){d.y=-d.y*(1.+.5*(n2(vec2(X*.22,D*.10+time*.35))-.5));d=normalize(d);k=1./-d.z;}}
 col=sky(d);${FAR('190.', 'S(.38,.46,.56)', 62)}${SLOPE(700, '160.', '0.', '46.', 'S(.22,.36,.30)', 'S(.30,.44,.30)', '9.')}{AT(520) PUT(air(S(.20,.32,.24)*lite),below(Y,6.+3.*n1(X/14.)+3.*cedarTop(3.,2.)*.3)*smoothstep(.45,.5,n1(X/170.)))}
 if(up<0.&&sh>56.){col=mix(col*.86,S(.10,.28,.34)*lite,.22+.2*smoothstep(.0,.3,-up));col+=sun*.35*pow(n2(vec2(X*.8,sh*.35+time)),12.);}
 {float dy=up<0.?1.:0.;d.y=up<0.?-abs(d.y):d.y;if(dy>.5){vec3 q=normalize(dir);d=q;k=1./-d.z;}if(d.y<0.&&sh<=56.){GROUND col=air(mix(S(.45,.50,.28),S(.62,.58,.42),smoothstep(44.,56.,D+4.*n1(X*.2)))*lite*(.8+.3*n2(vec2(X,D)*.6)));}}
 {AT(150) float id,x=cell(X+time*.6,130.,id);vec2 p=vec2(x,Y);PUT(S(.22,.16,.12)*lite,max(rect(p,vec2(-2.6-Y*.7,.0),vec2(2.6+Y*.7,.7)),max(rect(p,vec2(-.3,.6),vec2(.3,1.9)),below(abs(x-1.5-(Y-1.)*.9),.06)*step(.2,Y)*step(Y,4.)))*step(.4,R(id)))}
 {AT(28) float id,x=cell(X,.55,id);float h=2.2+3.4*n1(X/6.)*R(id);PUT(S(.52,.50,.26)*lite*(.6+.5*R(id+1.)),max(below(abs(x+.12*sin(Y+id)),.045)*step(Y,h),ell(vec2(x+.12*sin(h+id),Y),vec2(0.,h),vec2(.1,.38)))*step(0.,Y)*step(.42,n1(X/23.)))}` },
  { id: 'snow', name: '雪国', group: '山と水', bank: 0xe4ebf5, bed: 0xc9d2de, glsl: `FOG=360.;col=mix(sky(d),haze,.35);${FAR('170.', 'S(.62,.68,.78)', 8)}{AT(420) float h=2.+46.*pow(f1(X/85.+4.),1.5);float t=smoothstep(.42,.6,f2(vec2(X,Y*1.3)*.16));ridge(h+cedarTop(6.,2.)*.7,air(mix(S(.92,.94,1.),S(.34,.40,.46),t*.75)*lite),.5);}
 if(d.y<0.){GROUND vec3 g=S(.93,.95,1.)*lite*(.86+.16*f2(vec2(X*.07,D*.05)));g=mix(g,S(.66,.72,.84)*lite,.5*smoothstep(.55,.7,n2(vec2(X*.05,D*.11))));col=air(g);}
 {AT(130) house(24.,.72,4.6,2.6,1.35,S(.42,.33,.26),S(.95,.96,1.),2.);} {AT(80) float m=cedar(8.,7.,13.,3.)*step(.5,n1(X/33.));float sn=smoothstep(.42,.62,n2(vec2(X*.9,Y*1.7)));PUT(air(mix(S(.20,.29,.28),S(.92,.95,1.),sn)*lite),m)}
 {AT(30) PUT(S(.94,.96,1.)*lite*(.85+.15*n2(vec2(X,Y))),below(Y,.7+1.5*n1(X/7.))*step(0.,Y))}${pole}PUT(lite*.9+.12,fall(.5,1.7,1.1,.09)*.9)` },
  { id: 'bamboo', name: '竹林', group: '山と水', bank: 0x5d5a30, bed: 0x3b3a2a, glsl: `FOG=120.;vec3 far=mix(S(.40,.56,.24),S(.80,.88,.52),smoothstep(-.1,.35,d.y))*lite;haze=mix(haze,far,.85);col=haze+sun*.10*pow(max(dot(d,normalize(vec3(.1,.05,-1.))),0.),30.);
 if(d.y<0.){GROUND col=air(mix(S(.42,.36,.20),S(.58,.50,.28),n2(vec2(X,D)))*lite);}
 for(int i=0;i<5;i++){float q=float(i);AT(92.-q*16.) float id,sp=1.7+.3*q,x=cell(X+q*7.,sp,id);id+=q*41.;x+=(R(id)-.5)*sp*.6+(R(id+2.)-.5)*.10*Y;float r=.085+.05*R(id+1.),nd=fract(Y/.62+R(id));vec3 c=mix(S(.30,.46,.18),S(.58,.68,.28),R(id+3.))*lite*(.45+.75*smoothstep(-r,r,x));c=mix(c,S(.85,.88,.62)*lite,(1.-smoothstep(.0,.07+w,nd))*.6);PUT(air(c),below(abs(x),r)*step(0.,Y))
  float lf=smoothstep(.52,.68,f2(vec2(X*.7+.2*sin(time+Y),Y*1.1)+q*9.))*smoothstep(7.,12.,Y+3.*n1(X*.4));PUT(air(mix(S(.24,.42,.14),S(.50,.66,.24),n2(vec2(X*4.,Y*6.)))*lite),lf*.9)}
 {float a=d.x/-d.z-d.y/-d.z*.5;col+=sun*.07*(1.-night)*smoothstep(.55,.8,n1(a*14.+s*.05))*smoothstep(-.2,.2,d.y);}` },
  { id: 'dunes', name: '砂丘', group: '山と水', bank: 0xc79a62, bed: 0xb58f5d, glsl: `FOG=1500.;col=sky(d);
 {AT(1400) X=d.x*k*D+s*.7;float h=4.+60.*pow(1.-abs(2.*n1(X/330.)-1.),1.6);ridge(h,mix(haze,S(.80,.58,.38)*lite,.6),.5);}
 {AT(600) float q=n1(X/150.+5.),h=4.+38.*q;float e=h-Y,xx=X+e*1.9+7.*n1(e*.16)+3.*n1(X/11.);float sl=n1(xx/150.+5.03)-n1(xx/150.+5.);vec3 c=S(.90,.67,.42)*lite*mix(.56,1.06,smoothstep(-.006,.006,sl));ridge(h,air(c*(.94+.1*sin(e*2.+3.*n1(X/9.)))),.25);}
 if(d.y<0.){GROUND float r=sin((D*1.5+4.*n2(vec2(X*.07,D*.07))*6.));vec3 g=S(.91,.70,.46)*lite*(.88+.1*r*(1.-smoothstep(40.,140.,D))+.0);float q=n2(vec2(X*.022,D*.045)),q2=n2(vec2(X*.022+.03,D*.045+.02));g*=mix(.62,1.06,smoothstep(-.012,.012,q2-q));col=air(g);}
 {AT(210) float q=n1(X/70.+2.),h=.5+13.*q*q;float xx=X+(h-Y)*2.1+3.*n1((h-Y)*.5),sl=n1(xx/70.+2.04)-n1(xx/70.+2.);ridge(h,air(S(.93,.70,.44)*lite*mix(.52,1.08,smoothstep(-.004,.004,sl))),.0);
  float id,x=cell(X+time*.8,150.,id);if(R(id)>.3){float y0=.5+13.*pow(n1(X/70.+2.),2.);for(int i=0;i<4;i++){vec2 p=vec2(x-float(i)*4.6,Y-y0);float b=max(ell(p,vec2(0.,2.),vec2(1.1,.55)),ell(p,vec2(.05,2.6),vec2(.42,.5)));b=max(b,max(below(abs(p.x-1.15-.35*(p.y-2.)),.16)*step(1.9,p.y)*step(p.y,3.2),ell(p,vec2(1.72,3.2),vec2(.4,.17))));b=max(b,below(abs(abs(p.x)-.7+.05*sin(time*5.+float(i))),.09)*step(-.3,p.y)*step(p.y,2.));PUT(air(S(.30,.20,.13)*lite),b)}}}
 {AT(34) float q=n1(X/19.);PUT(S(.92,.71,.46)*lite*mix(.55,1.05,smoothstep(-.01,.01,n1((X+(.2+2.4*q*q-Y)*2.6)/19.+.05)-n1((X+(.2+2.4*q*q-Y)*2.6)/19.))),below(Y,.2+2.4*q*q)*step(0.,Y))}` },
  { id: 'clouds', name: '雲の上', group: '夢の線路', bed: null, glsl: `FOG=2600.;col=sky(d);{AT(2600) X=d.x*k*D+s*.6;Y-=5.;float h=-30.+230.*pow(smoothstep(.5,1.,n1(X/520.)),1.6)*(.8+.3*f1(X/50.));ridge(h,mix(haze,mix(S(.40,.46,.60),vec3(1.),smoothstep(60.,110.,Y+20.*n1(X/12.)))*lite,.65),.8);}
 vec3 hi=mix(lite,vec3(1.)*max(max(lite.r,lite.g),lite.b),.2)+sun*.10,lo=mix(haze,top,.35)*.9;
 for(int i=0;i<5;i++){float q=float(i);AT(900./pow(2.35,q)+14.) float sc=(D+20.)*.16,h=5.-D*.055+sc*1.15*(f2(vec2(X/sc*.8+q*9.,time*.02))-.12)-q*.9;float bil=abs(sin(X/sc*2.4+q*3.+2.*n1(X/sc)))*.2*sc;float t=h+bil;float f=f2(vec2(X,Y*1.5)/sc*1.8+q*5.);vec3 c=mix(lo,hi,clamp(.35+(Y-t)/sc*.9+.95*f,0.,1.));PUT(mix(c,haze,exp(-900./D*.2)*.4),smoothstep(t+sc*.10,t-sc*.10,Y))}
 {AT(240) float id,x=cell(X-time*5.,160.,id);for(int i=0;i<5;i++){float a=abs(float(i)-2.);vec2 p=vec2(x-(float(i)-2.)*4.,Y-15.-3.*sin(time*.2+id)+a*1.8);p.y-=abs(p.x)*(.35+.35*sin(time*4.+a));PUT(S(.98,.96,.95)*lite,below(abs(p.y),.16)*step(abs(p.x),1.7))}}` },
  { id: 'stars', name: '星の海', group: '夢の線路', bed: null, light: { sun: 0x9db4ff, power: 1.5, amb: 0x4a4a92, night: 1 }, glsl: `vec2 a=vec2(d.x/-d.z+s*.0016,d.y/-d.z);vec2 r=RO*a;col=mix(S(.03,.04,.13),S(.10,.07,.24),smoothstep(-.6,.6,a.y));
 float band=exp(-pow((r.y-.10-.18*(f2(r*2.)-.5))/.20,2.)),dust=f2(r*5.+3.);col+=band*(S(.52,.46,.72)*smoothstep(.2,.8,f2(r*3.))*.9+S(.86,.60,.62)*.35*smoothstep(.45,.8,f2(r*4.+9.)));col*=1.-.75*band*smoothstep(.5,.72,dust);col+=S(.20,.62,.70)*.35*smoothstep(.55,.85,f2(r*1.7+20.));
 vec3 v=vec3(a,-1.);col+=stars(v,.16)*1.1;col+=stars(v*vec3(2.3,2.3,1.),.25)*(.35+1.2*band);
 {float c=floor(time/3.4);vec2 o=vec2(R(c)*1.6-.8,.28*R(c+5.)+.02);float t=fract(time/3.4)*3.;vec2 p=vec2(d.x,d.y)/-d.z-o-vec2(-.55,-.22)*t;vec2 u=normalize(vec2(-.55,-.22));float l=dot(p,-u),h=abs(dot(p,vec2(-u.y,u.x)));col+=vec3(.9,.95,1.)*step(0.,l)*exp(-l*14.)*exp(-h/px*.55)*exp(-t*1.6)*2.5;}
 {vec2 p=vec2(d.x/-d.z+.30-.9*(fract(s/9000.)-.18),d.y/-d.z-.115);float q=length(p),R0=.062;vec2 e=RO*p;float ring=length(e*vec2(1.,4.2));float rg=smoothstep(.078,.082,ring)*(1.-smoothstep(.125,.129,ring))*(.55+.4*sin(ring*620.));vec3 n=vec3(p/R0,sqrt(max(1.-q*q/R0/R0,0.)));float li=max(dot(n,normalize(vec3(.6,.4,.55))),.04);vec3 c=mix(S(.88,.66,.46),S(.96,.84,.66),.5+.5*sin(e.y*150.+2.*n1(e.x*40.)))*li;float ds=1.-smoothstep(R0-px,R0+px,q);col=mix(col,S(.92,.82,.70)*.8,rg*(e.y>0.?1.-ds:0.));col=mix(col,c,ds);col=mix(col,S(.92,.82,.70)*.8,rg*(e.y>0.?0.:1.));}` },
  { id: 'deep', name: '海の底', group: '夢の線路', bank: 0x6f9a8c, bed: 0x4a6a68, light: { sun: 0x7fe0ee, power: 2.0, amb: 0x2f8aa2, night: .55 }, glsl: `FOG=110.;haze=mix(S(.03,.22,.36),S(.10,.46,.56),1.-night*.6);low=haze;col=mix(S(.02,.13,.26),mix(haze,S(.45,.85,.88),.6*(1.-night*.6)),smoothstep(-.25,.55,d.y));
 {float a=d.x/-d.z+d.y/-d.z*.35;col+=S(.55,.90,.90)*.30*(1.-night*.6)*smoothstep(.5,.85,n1(a*9.+time*.12))*smoothstep(.55,.9,n1(a*21.-time*.2)+.3)*smoothstep(-.12,.4,d.y);}
 lite=S(.55,.88,.90)*(1.-night*.45);
 {AT(210) ridge(3.+16.*pow(f1(X/50.),1.5),air(S(.30,.42,.42)*lite),.6);float id,x=cell(X-time*3.,330.,id);vec2 p=vec2(x,Y-13.-2.*sin(time*.3+id));p.y-=.02*p.x*sin(time*.8)*3.;float b=ell(p,vec2(0.),vec2(13.,3.6))*step(-3.+abs(p.x)*.05,p.y);float t=ell(p,vec2(-13.5,.4+.9*sin(time*.8)),vec2(4.,.9));float fn=ell(RO*(p-vec2(3.,-2.6)),vec2(0.),vec2(3.4,.8));PUT(mix(haze,S(.16,.26,.36)*lite,.62)+S(.4,.6,.65)*.10*smoothstep(-1.,-3.,p.y),max(max(b,t),fn))}
 if(d.y<0.){GROUND float ca=pow(1.-abs(2.*n2(vec2(X*.5+time*.3,D*.4)+n2(vec2(X,D)*.3-time*.2))-1.),6.);col=air(mix(S(.72,.70,.55),S(.85,.82,.66),n2(vec2(X,D)*.7))*lite*(.75+.6*ca));}
 for(int i=0;i<3;i++){float q=float(i);AT(70.-q*18.) float sw=time*(1.6+q*.7);vec2 g=vec2(1.5,.8),p=vec2(X-sw*3.,Y+.5*sin(X*.18+time*.6+q)),id=floor(p/g),f=(fract(p/g)-.5)*g;f+=(vec2(h2(id),h2(id+4.))-.5)*g*vec2(.36,.8);f/=.6+.45*h2(id+9.);float sch=smoothstep(.56,.72,n2(vec2(p.x/17.+q*9.,p.y/5.+q*3.)))*step(2.,Y)*step(.45,h2(id+2.));float bd=max(ell(f,vec2(.05,0.),vec2(.33,.12)),step(abs(f.y),(-.24-f.x)*.8)*step(-.48,f.x));vec3 c=q<.5?S(.80,.88,.90):q<1.5?S(.98,.66,.22):S(.92,.34,.26);PUT(air(c*(lite+.1)*(f.y>0.?.8:1.1)),bd*sch)}
 {AT(40) float id,x=cell(X,1.1,id);float h=2.+6.*n1(X/9.)*R(id);x+=.35*sin(Y*.7+time*1.1+id)*Y/h;PUT(air(mix(S(.10,.34,.22),S(.30,.52,.24),R(id+2.))*lite),below(abs(x),.20*(1.-Y/h)+.04)*step(0.,Y)*step(Y,h)*step(.45,n1(X/19.)))}
 {AT(30) float id,x=cell(X,4.2,id);float r=R(id);x+=(R(id+7.)-.5)*1.8;vec2 p=vec2(x,Y)/(.45+.6*R(id+4.));float m=0.;for(int i=0;i<4;i++){float q=float(i);float an=(q-1.5)*.45;vec2 u=vec2(p.x*cos(an)-p.y*sin(an),p.x*sin(an)+p.y*cos(an));m=max(m,below(abs(u.x+.08*sin(u.y*5.+q)),.13)*step(0.,u.y)*step(u.y,3.+2.*r-abs(an)));}PUT((r<.35?S(.92,.36,.34):r<.7?S(.95,.62,.42):S(.62,.40,.68))*(lite+.08)*(.7+.4*n2(p*5.)),m*step(.45,R(id+2.)))}
 PUT(vec3(.8,1.,1.)*.8,fall(.05,1.,-1.6,.10)*.55)` },
  { id: 'moon', name: '月面', group: '夢の線路', bank: 0x8d8d92, bed: 0x8d8d92, light: { sun: 0xfff6e6, power: 4.2, amb: 0x3c4458, night: .75 }, glsl: `FOG=9000.;haze=vec3(.0);col=vec3(.002,.003,.008)+stars(d,.12)*.9;lite=vec3(.95,.95,1.);
 {vec2 p=d.xy/-d.z-vec2(.24,.135);float R0=.075,q=length(p);vec3 n=vec3(p/R0,sqrt(max(1.-q*q/R0/R0,0.)));float li=smoothstep(-.1,.7,dot(n,normalize(vec3(-.5,.3,.7))));vec2 u=n.xy*1.6+vec2(time*.01,0.);vec3 c=mix(S(.10,.28,.62),S(.32,.46,.24),smoothstep(.5,.58,f2(u*1.6)));c=mix(c,vec3(.95),smoothstep(.5,.72,f2(u*vec2(1.8,3.4)+7.)));col=mix(col,c*li*1.3,1.-smoothstep(R0-px,R0+px,q));col+=S(.3,.55,.95)*.35*exp(-max(q-R0,0.)*60.)*step(R0,q);}
 {AT(1500) X=d.x*k*D+s*.6;float q=pow(f1(X/240.),1.6),h=2.+90.*q;float xx=X+(h-Y)*1.5+14.*f1(Y/22.+X/40.),sl=f1(xx/240.+.015)-f1(xx/240.);PUT(S(.62,.62,.64)*mix(.20,.95,smoothstep(-.010,.010,sl))*(.8+.4*f2(vec2(X,Y)*.05)),below(Y,h))}
 if(d.y<0.){GROUND vec3 g=S(.60,.60,.62)*(.72+.4*f2(vec2(X,D)*.08));for(int i=0;i<3;i++){float sc=60./pow(2.7,float(i));vec2 u=vec2(X,D)/sc+float(i)*7.,id=floor(u),f=fract(u)-.5;f+=.3*(vec2(h2(id),h2(id+3.))-.5);float r=.16+.14*h2(id+5.),q=length(f)/r;if(h2(id+8.)>.45){g*=1.-.55*smoothstep(1.,.75,q)*smoothstep(-.6,.8,-f.x/r)+.0;g+=.16*exp(-pow((q-1.)/.14,2.))*(f.x/r>0.?1.:.3);}}col=g;}
 {AT(60) float id,x=cell(X,11.,id);float r=.6+1.6*R(id);float m=ell(vec2(x,Y+.12*n1(X*4.)),vec2(0.,r*.3),vec2(r*1.3,r));PUT(S(.56,.56,.58)*mix(.22,.95,smoothstep(-r*.7,r*.6,x+.5*(Y-r*.4)))*(.8+.3*n2(vec2(X,Y)*3.)),m*step(0.,Y)*step(.4,R(id+3.)))}` },
  { id: 'ink', name: '水墨画', group: '夢の線路', bank: 0xd9d0bc, bed: 0x9b9484, light: { sun: 0xfff0d8, power: 2.4, amb: 0xc9c1b0, night: .3 }, glsl: `vec3 paper=S(.93,.89,.80)*mix(1.,.62,night)*(.95+.07*n2(d.xy*420.)+.03*n2(d.xy*vec2(40.,900.)));vec3 inkc=S(.13,.13,.15);col=paper;float a=0.;
 {vec2 p=d.xy/-d.z-vec2(.16,.14);float q=length(p);a=.16*exp(-pow((q-.05)/.03,2.))*(.7+.5*f2(p*30.));col=mix(col,mix(paper,S(.80,.32,.22),.75),(1.-smoothstep(.036,.040,q+.002*n2(p*300.)))*.85);}col=mix(col,inkc,a);
 for(int i=0;i<4;i++){float q=float(i);AT(1500./pow(2.1,q)) if(i<2)X=d.x*k*D+s*(.5+q*.3);float sc=D*.16,pk=n1(X/sc+q*17.),h=D*.055*(.15+3.2*pow(pk,2.6))+D*.012*f1(X/sc*7.)+2.;float e=(h-Y)/D;float st=f2(vec2(X/sc*16.+3.*n1(Y/sc*8.),Y/sc*2.4)+q);float wash=exp(-max(e,0.)*22.)*.55+.5*smoothstep(.5,.75,st)*exp(-max(e,0.)*13.);float edge=exp(-pow(e/.0028,2.))*(.5+.6*n1(X/sc*9.));float m=below(Y,h),ho=smoothstep(D*.001,D*.028,Y);col=mix(col,paper,m*(1.-exp(-max(e,0.)*30.))*.92);col=mix(col,inkc,clamp(m*ho*(wash+edge)*(.34+.17*q),0.,.93));}
 {float mist=smoothstep(.42,.75,f2(vec2(d.x/-d.z*2.+s*.004+time*.01,d.y/-d.z*8.)))*(1.-smoothstep(.10,.22,abs(d.y/-d.z)));col=mix(col,paper,mist*.7);}
 if(d.y<0.){GROUND float l=n2(vec2(X*.10,D*.9/(1.+D*.02)));col=mix(paper,inkc,.30*smoothstep(.70,.82,l)*exp(-D*.006)+.05);}
 {AT(130) float id,x=cell(X+time*.8,140.,id);vec2 p=vec2(x,Y);col=mix(col,inkc,.85*max(max(rect(p,vec2(-3.4-Y*1.1,0.),vec2(3.4+Y*1.1,.55)),rect(p,vec2(.6,.5),vec2(1.1,2.))),max(ell(p,vec2(.85,2.25),vec2(.75,.2)),below(abs(x+2.4-(Y-1.)*.4),.05)*step(Y,5.5)*step(0.,Y))));}
 {AT(33) vec2 m=pine(27.,7.5,11.,4.);m.x*=step(.35,R(floor((X+28.)/27.)));col=mix(col,inkc,m.x*(.55+.4*n2(vec2(X,Y)*5.)));float g=below(Y,.4+2.*pow(n1(X/8.),2.))*step(0.,Y);col=mix(col,inkc,g*(.25+.6*smoothstep(.4,.7,f2(vec2(X*1.5,Y*3.)))));}
 {AT(300) float id,x=cell(X-time*4.,150.,id);for(int i=0;i<6;i++){vec2 p=vec2(x-float(i)*3.6-2.*R(id+float(i)),Y-24.-3.*R(float(i)+id*3.));p.y-=abs(p.x)*(.4+.3*sin(time*5.+float(i)));col=mix(col,inkc,.8*below(abs(p.y),.10)*step(abs(p.x),1.5));}}` },
];

// トンネル。線路に沿った tun から始まる山の中を通る。入口は石積み、中は煉瓦と灯り
const TUNNEL = `{D=10.5+zo;w=D*px;X=C.x+d.x*k*D+tun;Y=C.y+d.y*k*D+5.;float L=TLEN;if(X>-14.&&X<L+14.){float hh=max(0.,min(X+12.+1.5*n1(X),L+12.-X+1.5*n1(X*1.1)))*3.4-3.;float m=below(Y,hh);float in_=smoothstep(-w,w,min(X,L-X));vec3 hill=mix(land*.55,S(.24,.28,.17)*lite,.6)*(.55+.6*f2(vec2(X,Y)*1.3));
  vec2 b=vec2(X/.62+.5*step(.5,fract(Y/.52)),Y/.26);vec2 f=fract(b);float jo=smoothstep(.0,.10+w,min(f.x,1.-f.x))*smoothstep(.0,.16+w,min(f.y,1.-f.y));float id,lx=cell(X,9.,id);vec3 br=S(.26,.17,.14)*(.6+.5*h2(floor(b)))*mix(.5,1.,jo)*.35;vec2 q=vec2(lx,Y-8.1);br+=S(.55,.36,.22)*.55*exp(-dot(q,q)*.20)*mix(.6,1.,jo);br=mix(br,S(1.,.86,.6)*2.6,ell(q,vec2(0.),vec2(.12,.17)));
  vec3 st=S(.52,.50,.46)*lite*(.7+.4*n2(floor(vec2(X*1.1,Y*1.6))))*(.75+.3*smoothstep(.04,.12,min(fract(X*1.1),fract(Y*1.6))));float port=step(min(X,L-X),1.5)*in_;PUT(mix(hill,mix(br,st,port),in_),m)}}`;
export const TLEN = 100;
export const build = (place) => `#define TLEN ${TLEN}.
${COMMON}${TOP}
void main(){ // 地平線がいつも窓の下から3分の1に来るように、視線を少し持ち上げる。まっすぐだと窓に地面ばかり映る
d=normalize(dir);if(d.z>-.02)d.z=-.02;d.y+=max(0.,cameraPosition.y-1.06)/(cameraPosition.z+1.3)*-d.z;d=normalize(d);k=1./-d.z;top=uTop;low=uLow;haze=uHaze;land=uLand;sun=uSun;lite=uLite;C=cameraPosition;zo=C.z-8.;FOG=600.;
if(dark<.999){${place.glsl}}else col=vec3(0.);
d=normalize(dir);if(d.z>-.02)d.z=-.02;d=normalize(d);k=1./-d.z;${TUNNEL}
gl_FragColor=vec4(max(col,0.),1.);
#include <tonemapping_fragment>
#include <colorspace_fragment>
}`;
