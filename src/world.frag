uniform vec4 cut;
uniform vec4 warehouse;
uniform float sampleNight;
uniform float bayLift;
uniform sampler2D screenArt;
uniform vec4 axes;
uniform float localHour;
uniform vec4 boltLight;
uniform float gloom;
uniform float displayTime;
uniform vec4 draft;
uniform float localFloor;
uniform vec4 stairwell;
uniform float wellHalf;
uniform sampler2D atlas;
uniform sampler2D grain;
uniform sampler2D bricks;
uniform sampler2D leaves;
uniform sampler2D lights;
uniform sampler2D mirrorTex;
uniform highp sampler2DShadow shadowTex;
uniform float time;
uniform float daylight;
uniform float wet;
uniform float snow;
uniform float ice;
uniform sampler2D tyre;
uniform vec2 tyreOrigin;
uniform float dusk;
uniform float fog;
uniform float mist;
uniform float hills;
uniform float wild;
uniform float reach;
uniform vec3 strata;
#ifdef HORIZON
bool open(float p){return true;}
#else
bool open(float p){return p==-99.;}
#endif
uniform float aloft;
uniform float sight;
uniform float cloud;
uniform float reflection;
uniform float shadowStep;
uniform float shadeBias;
uniform float shadeLift;
uniform mat4 shadeMatrix;
uniform vec3 lightDir;
uniform vec3 sunDir;
uniform float waterLine;
uniform float evening;
uniform float flowClock;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec2 center;
uniform vec3 carLight;
uniform vec3 carDir;
varying vec3 pos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;
flat varying float param;
varying vec4 shaded;
varying vec4 mirrored;

float sat(float x){return clamp(x,0.,1.);}
float shadow(){
  if(shadowStep<=0.)return 1.;
  vec3 uv=shaded.xyz*.5+.5;
  if(sunlit>.5){
    // Some walls carry inward normals. Lift toward the side being drawn, or
    // the offset would push a wall into its own shadow.
    vec3 n=normalize(norm);
    uv=(shadeMatrix*vec4(pos+(gl_FrontFacing?n:-n)*shadeLift,1.)).xyz*.5+.5;
  }
  float edge=max(abs(uv.x-.5),abs(uv.y-.5));
  if(edge>.498 || uv.z>1.)return 1.;
  uv.z-=shadeBias;
  vec2 e=vec2(.64,-.64)*shadowStep;
  float vis=(texture(shadowTex,uv+vec3(e.xx,0.))+texture(shadowTex,uv+vec3(e.xy,0.))
    +texture(shadowTex,uv+vec3(e.yx,0.))+texture(shadowTex,uv+vec3(e.yy,0.)))*.25;
  return mix(vis,1.,smoothstep(.43,.5,edge));
}

// Cut stone: long blocks in staggered courses with narrow joints.
float blocks(vec2 h){
  vec2 p=h/vec2(1.24,.46);
  p.x+=.5*mod(floor(p.y),2.);
  vec2 f=fract(p),w=max(fwidth(p),vec2(.001));
  vec2 e=min(f,1.-f)/vec2(1.,1.);
  float joint=1.-min(smoothstep(.006,.014+w.x,e.x),smoothstep(.016,.036+w.y,e.y));
  float tone=fract(sin(dot(floor(p),vec2(41.3,17.9)))*2745.3);
  float far=smoothstep(.2,.7,max(w.x,w.y));
  return mix(.94+.12*tone-.34*joint,.97,far);
}

void main(){
  if(param==-99.&&cut.z>0.){
    vec2 p=pos.xz-cut.xy;
    float e=dot(p,vec2(-axes.y,axes.x)),w=dot(p,vec2(axes.w,-axes.z));
    if(min(e,w)>=0.&&min(e,w)<cut.w&&dot(p,e<w?axes.xy:axes.zw)<cut.z)discard;
  }
  if(stairwell.z!=0.||stairwell.w!=0.){
    vec2 delta=pos.xz-stairwell.xy;
    float d=dot(delta,stairwell.zw);
    if(d>0.&&d<6.6&&abs(dot(delta,vec2(stairwell.w,-stairwell.z)))<wellHalf&&pos.y<.36)discard;
  }
  if(reflection==0. && pos.y<(waterLine!=0.?waterLine:localFloor+.16))discard;
  vec3 eye=cameraPosition-pos;
  float dist=length(eye);
  vec3 V=eye/max(.001,dist);
  vec3 N=normalize(norm);
  if(!gl_FrontFacing)N=-N;
  vec3 A=tint;
  if(param==-99.&&cut.z>0.)A=mix(vec3(.43,.55,.29),A,smoothstep(84.,106.,length(pos.xz-cut.xy)));
  vec3 sky=zenith;
  vec3 emission=vec3(0.);
  float night=1.-daylight;
  float shine=.02,polish=.0;
  vec2 h=abs(N.x)>abs(N.z)?pos.zy:pos.xy;
  if(abs(N.y)>.75)h=pos.xz;
  if(kind==42){
    gl_FragColor=vec4(texture2D(screenArt,coords).rgb,1.);
    return;
  }
  if(kind==40||kind==41){
    if(kind==41&&pos.y<bayLift)discard;
    vec2 offset=pos.xz-warehouse.xy;
    float radius=length(offset);
    float floorLight=exp(-radius*.105);
    float wallLight=.28+.28*sin(pos.y*.31);
    float exposure=abs(N.y)>.75?(N.y>0.?.59+floorLight:.34):wallLight;
    vec3 panel=vec3(.061,.087,.125)*exposure;
    if(N.y>.75)panel*=1.-warehouse.w*.5*exp(-dot(offset,offset)*.92);
    if(warehouse.z>0.){
      vec2 g=h*.5;
      vec2 width=max(fwidth(g),vec2(.0001));
      vec2 d=abs(fract(g+.5)-.5);
      vec2 line=1.-smoothstep(vec2(.003),.008+width*.7,d);
      float grid=max(line.x,line.y)*(1.-smoothstep(.15,.6,max(width.x,width.y)));
      vec2 glow=1.-smoothstep(vec2(.0),.038+width,d);
      panel+=warehouse.z*vec3(1.,.608,.115)*(.85*grid+.17*max(glow.x,glow.y));
    }
    gl_FragColor=vec4(panel,1.);
    return;
  }
  vec4 grit=texture2D(grain,h*.156);
  float speck=(grit.r-.5);
  float soft=grit.b-.5;
  #ifdef FOREST
  if(kind==0){
    A*=.99+soft*.42+speck*.31;
    N=normalize(N+vec3(speck*.25,.38,soft*.35));
  }
  #endif
  if(wild>.5&&open(param)&&kind!=64){
    // Rock faces: layers that run level through a whole canyon, streaks where water ran down.
    float cliff=1.-smoothstep(.68,.95,N.y);
    float level=(pos.y+strata.y)/strata.x+(texture2D(grain,pos.xz/900.).b-.5)*1.4;
    float layer=texture2D(grain,vec2(level*.037,.31)).r+.6*texture2D(grain,vec2(level*.17,.77)).r-.8;
    float streak=texture2D(grain,vec2((pos.x-pos.z)*.013,pos.y*.0016)).b-.5;
    float rough=texture2D(grain,vec2(pos.x+pos.z,pos.y)*.021).a-.5;
    A*=1.+cliff*(layer*strata.z+streak*.5+rough*.42);
    A=mix(A,A*vec3(1.05,1.16,1.24),cliff*sat(layer*strata.z*1.6));
    N=normalize(N+cliff*vec3(streak*.8+rough*.5,layer*strata.z*.9,rough*.7-streak*.5));
    // Tree tops and tussocks, seen as a texture from far away.
    A*=1.+(1.-cliff)*(texture2D(grain,pos.xz*.011).b-.5)*.5;
  }
  if(kind==36){
    float seam=1.-(1.-smoothstep(0.,.006,min(coords.x,1.-coords.x)))*(1.-smoothstep(.008,.045,fwidth(coords.x)));
    A*=seam*(.94+speck*.18);polish=.22*seam;shine=.14;
  }else if(kind==37){
    vec2 edge=min(coords,1.-coords);
    A*=(.97+soft*.24+speck*.11)*(.64+.36*smoothstep(0.,.009,min(edge.x,edge.y)));
  }else if(kind==1){
    vec3 b=texture2D(bricks,h/vec2(2.37,2.07)).rgb;
    A*=b*1.3+soft*.32+speck*.075;
    A+=vec3(.094)*sat((b.g-b.r+.024)*15.);
    A*=mix(.56,1.,smoothstep(.02,1.25,pos.y-localFloor));
  }else if(kind==53){
    // A storey of wall with its windows drawn in: coords count bays and
    // storeys, param packs wall material, sill, width and height.
    float code=param,skin=floor(code/1e6);code-=skin*1e6;
    float sill=floor(code/1e4)*.01;code=mod(code,1e4);
    vec2 size=vec2(floor(code/100.),mod(code,100.))*.01;
    if(skin<.5)A*=texture2D(bricks,h/vec2(2.37,2.07)).rgb*1.3+soft*.32;
    else if(skin<1.5)A*=.97+soft*.34+speck*.156;
    else if(skin<2.5){float lap=fract(h.y*5.);A*=.95+soft*.3+.14*lap-.22*(1.-smoothstep(.02,.12,lap));}
    else A*=blocks(h)*(.97+soft*.3+speck*.12);
    vec2 cell=fract(coords),fw=max(fwidth(coords),vec2(.0005));
    vec2 lo=vec2(.5-size.x*.5,sill),hi=vec2(.5+size.x*.5,sill+size.y);
    vec2 a=smoothstep(lo-fw*.6,lo+fw*.6,cell)*(1.-smoothstep(hi-fw*.6,hi+fw*.6,cell));
    vec2 rim=vec2(.045,.028);
    vec2 g=smoothstep(lo+rim-fw*.6,lo+rim+fw*.6,cell)*(1.-smoothstep(hi-rim-fw*.6,hi-rim+fw*.6,cell));
    float rail=1.-smoothstep(.006,.012+fw.y,abs(cell.y-(lo.y+hi.y)*.5));
    float hole=a.x*a.y,pane=g.x*g.y*(1.-rail*.9);
    float ledge=smoothstep(lo.x-.06-fw.x,lo.x-.06+fw.x,cell.x)*(1.-smoothstep(hi.x+.06-fw.x,hi.x+.06+fw.x,cell.x))
      *smoothstep(lo.y-.045-fw.y,lo.y-.045+fw.y,cell.y)*(1.-smoothstep(lo.y-fw.y,lo.y+fw.y,cell.y));
    float blur=smoothstep(.3,.8,max(fw.x,fw.y));
    hole=mix(hole,size.x*size.y,blur);pane=mix(pane,size.x*size.y*.85,blur);
    vec2 id=floor(coords);
    float pick=fract(sin(dot(id,vec2(12.99,78.23)))*43758.5);
    float under=mix(.5,1.,smoothstep(.0,.16,(hi.y-cell.y)/size.y));
    A=mix(A,A*.5+vec3(.36,.35,.32),ledge*.7*(1.-blur));
    A=mix(A,vec3(.72,.7,.64)*under,hole);
    A=mix(A,vec3(.1,.125,.15)*under*(.8+.5*pick),pane);
    emission=vec3(1.,.7,.4)*pane*step(.68,pick)*(.05+.62*night+.12*dusk);
    polish=.3*pane;shine=.4*pane;
  }else if(kind==54){
    A*=blocks(h)*(.97+soft*.3+speck*.13);
  }else if(kind==55){
    // Barrel tile: rounded columns running down the slope, lapped in courses.
    vec2 run=abs(N.x)>abs(N.z)?vec2(pos.z,pos.y):vec2(pos.x,pos.y);
    float fade=1.-smoothstep(.12,.5,fwidth(run.x)*4.);
    float barrel=abs(sin(run.x*13.));
    float lapped=fract(run.y*6.5);
    A*=(.93+soft*.5+speck*.12)*mix(.86,(.6+.5*barrel)*(.84+.24*lapped),fade);
  }else if(kind==2 || kind==24){
    A*=.93+soft*.52+speck*.26+(grit.a-.5)*.12;
    if(kind==24)A*=.88+speck*.22;
    shine=.12;
  }else if(kind==64){
    // Small soft hollows in loose quartz fade into the packed foreshore.
    float dry=smoothstep(.8,.95,A.r+soft*.03);
    float hollow=smoothstep(.46,.72,texture2D(grain,pos.xz*.23).a);
    A*=.988+soft*.035+speck*.008;
    A-=vec3(.094,.087,.075)*dry*hollow;
    // Scattered wrack left at the last high wash.
    float line=1.-smoothstep(.0,.055,abs(dry-.57+soft*.64));
    A=mix(A,vec3(.32,.28,.19),line*smoothstep(.43,.74,grit.a));
    shine=0.;
  }else if(kind==3 || kind==23){
    A*=.97+soft*.34+speck*.156;
    if(kind==23) A*=.95+.37*(grit.a-.5);
  }else if(kind==4 || kind==14){
    float m=texture2D(grain,pos.xz/72.).b-.5;
    A*=.995+soft*.52+m*.75+speck*.28;
    if(param>0.) A*=.85+.15*sin(h.x*7.)+.08*sin(h.y*23.);
  }else if(kind==5||kind==28){
    float line=fract((kind==28?pos.x+pos.z*.18:h.x)*4.);
    A*=.92+soft*.36+speck*.108+.11*smoothstep(.12,.16,line);
    shine=.06;
  }else if(kind==26&&param>3.5){
    // Spanish moss: threads that part toward the bottom, each lock with its own length.
    float side=pos.x+pos.z;
    float lock=texture2D(grain,vec2(side*.23,.13)).r,thread=texture2D(grain,vec2(side*1.1,pos.y*.045)).g;
    float down=1.-coords.y,edge=abs(coords.x-.5)*2.;
    if(thread*1.1+lock*.7<.62+.5*down+.4*edge*edge)discard;
    A*=.62+.75*thread;
  }else if(kind==26&&param>2.5){
    // Pine straw: fallen needles in every direction, thin at the edge.
    float strewn=texture2D(grain,pos.xz*vec2(2.3,.31)).r+texture2D(grain,pos.zx*vec2(2.1,.27)+.4).g;
    float out2=length(coords-.5)*2.;
    if(strewn+speck*1.3<.62+.75*out2*out2)discard;
    A*=.5+.55*strewn;
  }else if(kind==26&&param>1.5){
    // Pine bark: long plates, rust and gray, with black furrows between them.
    float turn=atan(N.z,N.x)*1.2732+.55*(texture2D(grain,vec2(.7,pos.y*.17)).r-.5),row=floor(turn+.5);
    float up=pos.y*2.7+fract(row*.618)*1.7+.5*(texture2D(grain,vec2(turn*.13,pos.y*.21)).b-.5);
    vec2 cell=vec2(abs(fract(turn+.5)-.5),abs(fract(up)-.5));
    // Plates have round shoulders and ragged sides, so it never looks laid like brick.
    float rim=.5-pow(pow(cell.x,3.4)+pow(cell.y,3.4)*.92,.294)+speck*.17+soft*.12;
    float own=fract(sin(row*17.3+floor(up)*41.7)*91.7);
    A=mix(vec3(.47,.30,.215),vec3(.60,.475,.40),own)*(.86+soft*.5+speck*.4);
    A*=.9+.16*step(.5,fract(rim*13.+soft));
    A=mix(vec3(.115,.085,.075),A,smoothstep(.018,.095,rim));
  }else if(kind==6 ||kind==26){
    float u=kind==26||param>.5?h.x:h.y;
    float cut=fract(u*5.);
    A*=.92+soft*.36+speck*.103+.14*cut-.25*(1.-smoothstep(.02,.09,cut));
  }else if(kind==7 || kind==8 || kind==9){
    shine=kind==7?.47:.83;
    polish=kind==9?.72:kind==8?.24:.38;
    if(kind==9)A+=vec3(.04,.048,.049);
  }else if(kind==10 ||kind==11 ||kind==27){
    vec3 tile=texture2D(atlas,coords).rgb;
    if(kind==10){
      A=tile*.34;
      emission=tile*param*(.38+.34*night+.022*dusk);
      polish=param>.35?.1:.21;shine=.31;
    }else{
      A=tile*.62;
      emission=tile*param*(.41+.24*night);
      shine=.06;
    }
  }else if(kind==34){
    float folds=.961+.039*sin(pos.y*33.+soft*5.+pos.x*8.);
    A*=folds;
    float lamp=max(0.,param)*(.055+.451*night);
    emission=A*lamp*(.75+.25*abs(dot(N,V)));
    shine=.098;
  }else if(kind==35){
    float d=length(coords-.5)*2.;
    if(d>.62)discard;
    float hour=localHour<9.?localHour+24.:localHour;
    float on=param==0.?1.:(1.-smoothstep(.15,.55,daylight))*(1.-step(abs(param),hour));
    if(param<0.){
      float wave=.5+.5*cos(displayTime*1.87+pos.x*1.66+pos.z*1.26+pos.y*.69);
      on*=.39+.61*wave;
      A=mix(A,A.gbr,.46*(1.-cos(displayTime*.48)));
    }
    float core=1.-.39*smoothstep(.32,.63,d);
    if(d>.49&&on<.1)discard;
    emission=(A*1.49+.106)*on*(core+.34*(1.-d));
    A*=.62*core;
  }else if(kind==33){
    float hour=localHour<9.?localHour+24.:localHour;
    float on=(1.-smoothstep(.15,.48,daylight))*(1.-step(param,hour));
    emission=A*(param==0.?1.2:on*1.32);
    A*=.52;
  }else if(kind==12||kind==21){
    emission=A*param*(.54+.32*night+.16*dusk);
    A*=.58;
  }else if(kind==13){
    vec4 tex=texture2D(leaves,coords);
    if(tex.a<.39)discard;
    A*=tex.r*1.61+.19;
    N=normalize(N*.44+vec3((grit.a-.5)*.32,.74,soft));
  }else if(kind==15){
    A*=.77+soft;
    polish=.58;shine=.55;
  }else if(kind==16){
    A*=.987+speck*.099+soft*.113;
  }else if(kind==56){
    // A coat. coords.x tells where the second color begins, coords.y how much light gets there, param is that color
    // plus the height of a shell of longer hair.
    vec3 q=vec3(abs(mirrored.x),mirrored.yz);
    float code=floor(param),shell=fract(param);
    vec2 lie=vec2(q.y+q.x*.7-q.z*.24,q.z+q.y*.3);
    float hair=.75*texture2D(grain,lie*vec2(2.9,.43)).r+.85*texture2D(grain,lie*vec2(6.1,.97)+.2).g-.8,tuft=texture2D(grain,lie*vec2(.23,.13)+.37).a-.5;
    if(code>0.){
      float soft=max(.012,fwidth(coords.x)*.7);
      A=mix(A,vec3(floor(code/1024.),mod(floor(code/32.),32.),mod(code,32.))/31.,smoothstep(-soft,soft,coords.x+hair*.05));
    }
    if(shell>.01){
      vec2 c=(lie+vec2(shell*.03,-shell*.02)+tuft*.012)*vec2(150.,95.);
      float blur=smoothstep(.45,1.3,max(fwidth(c.x),fwidth(c.y)));
      tuft*=1.-.75*blur;
      float strand=fract(sin(dot(floor(c),vec2(41.3,17.9)))*2745.3)*(.8+tuft*.9)-.35*length(fract(c)-.5);
      if(shell>mix(strand+.2,.42+tuft*1.1,blur))discard;
      A*=.62+.72*shell+.3*tuft;
    }else A*=1.+hair*.15+tuft*.14;
    A*=coords.y;
    // Hair catches the light at a flat angle.
    A*=1.+.42*pow(1.-sat(dot(N,V)),2.4);
    shine=.06;
  }else if(kind==57){
    if(param>0.){
      // Small feathers lie over one another like shingles, their tips toward the tail.
      vec2 p=vec2(coords.x,-coords.y*.8)/param,w=fwidth(p);
      float far=smoothstep(.35,.95,max(w.x,w.y)),row=floor(p.y),best=9.,name=0.,mid=0.;
      for(int i=0;i<2;i++){
        float r=row-float(i),x=p.x+.5*mod(r,2.),c=floor(x);
        vec2 f=vec2(x-c-.5,p.y-r);
        float d=length(vec2(f.x*1.12,f.y-.62))/.62;
        if(d<1.||i==1){if(best>8.){best=d;name=fract(sin(dot(vec2(c,r),vec2(41.3,17.9)))*2745.3);mid=abs(f.x);}}
      }
      float shape=.82+.3*smoothstep(.98,.55,best)+.1*(name-.5)-.09*(1.-smoothstep(.0,.05+w.x,mid));
      shape+=.17*smoothstep(.72,.9,best)*(1.-smoothstep(.93,1.,best));
      A*=mix(shape,1.,far);
    }else{
      // One long feather: a pale shaft and fine barbs that run out from it.
      float w=fwidth(coords.x),side=abs(coords.x),far=smoothstep(.3,1.,fwidth(coords.y)*60.);
      bool rim=param<-30.;
      float barb=.5+.5*sin((coords.y*(rim?-param-30.:-param)*9.-side*3.)*6.283);
      A*=mix(.93+.12*barb,1.,far);
      if(rim){
        // Body feathers: dark at the root where the next row lies over them, a pale worn rim at the end.
        float worn=max(smoothstep(.6,.95,side)*smoothstep(.3,.7,coords.y),smoothstep(.84,.98,coords.y));
        A*=mix(.62,1.08,smoothstep(.15,.7,coords.y));
        A=mix(A,A*1.55+vec3(.035,.026,.016),worn*.7);
      }else A*=1.-.22*smoothstep(.72,1.,side);
      A=mix(A,A*(1.+.35*(1.-A.g))+.04*(1.-A.g),1.-smoothstep(.03,.07+w,side));
    }
    A*=1.+.3*pow(1.-sat(dot(N,V)),3.);
    shine=.05;
  }else if(kind==58){
    // A lock of mane or tail, thin and open toward its end.
    float strand=texture2D(grain,vec2(coords.x*.031+param,coords.y*.02)).r+.5*texture2D(grain,vec2(coords.x*.09+param,coords.y*.013)).r-.75;
    if(coords.y+strand*1.1>1.02-.25*abs(coords.x*2.-1.))discard;
    A*=1.+strand*.85;
    A*=1.+.5*pow(1.-abs(dot(N,V)),2.);
    shine=.12;
  }else if(kind==39){
    float phase=mod(time+param,20.);
    bool yellow=phase>=6.3&&phase<9.3;
    emission=yellow?A*1.8:vec3(0.);
    if(!yellow)A*=.28;
  }else if(kind==17 ||kind==18){
    float phase=mod(time+param,20.);
    bool on=kind==18?phase<6.3:phase>=9.3;
    if(on)emission=A*1.65;
    else A*=.284;
  }else if(kind==19 ||kind==20||kind==30){
    emission=A*(kind==19?1.22:.84)*(.25+night+.3*cloud);
    shine=.68;
  }else if(kind==22){
    emission=A*(sin(time*15.+param)>.0?1.86:.08);
  }else if(kind==25){
    emission=A*.36;
  }else if(kind==29){
    A*=.6+.4*coords.y+soft*.23;
#ifdef LANDMARK
  }else if(kind==59){
    // Concrete of a bridge with colored lights below: param is how much of them reaches this spot.
    A*=.95+soft*.2+speck*.1;
    emission=bridgeGlow(coords.x)*param*(1.-smoothstep(.1,.5,daylight))*(.72+soft*.5);
    shine=.03;
#endif
  }else if(kind==62){
    // White paint. The red lamps of all turbines flash together, about 30 times a minute.
    A*=.97+soft*.06;shine=.2;polish=.05;
    if(param==3.){float t=fract(time*.5);emission=vec3(3.2,.16,.09)*night*smoothstep(.0,.06,t)*(1.-smoothstep(.42,.6,t));}
  }else if(kind==63){
    // Solar cells: dark blue glass in thin silver frames.
    vec2 fine=fwidth(coords)+1e-5,edge=abs(fract(coords+.5)-.5),line=1.-smoothstep(vec2(.012),.012+fine*1.2,edge);
    vec2 cells=abs(fract(coords*vec2(6.,10.)+.5)-.5),thin=1.-smoothstep(vec2(.02),.02+fine*vec2(6.,10.)*1.3,cells);
    A*=1.+soft*.25;
    A=mix(A,A*1.9+.02,max(thin.x,thin.y)*.45*(1.-smoothstep(.1,.45,max(fine.x*6.,fine.y*10.))));
    A=mix(A,vec3(.55,.58,.60),max(line.x,line.y)*(1.-.75*smoothstep(.05,.3,max(fine.x,fine.y))));
    shine=.95;polish=.62;
  }else if(kind==60){
    if(param<-1.5){
      // The windows of the crown: dark by day, lit at night.
      shine=.6;polish=.2;emission=vec3(1.,.78,.42)*(night*1.1+dusk*.25);
    }else if(param<0.){
      // Gold leaf on the flame. After dark it is lit from within.
      shine=.8;polish=.3;A*=.9+.2*soft;
      emission=A*vec3(1.,.86,.62)*(.1+1.05*night);
    }else{
      // Copper after a century of sea air: pale green, streaked by the rain, brown and dark where the folds keep it dry.
      // Rain runs down in soft streaks and leaves clouds of lighter and darker green.
      float open2=coords.y,streak=texture2D(grain,vec2(h.x*.09,pos.y*.006)).r,cloud2=texture2D(grain,vec2(h.x*.011,pos.y*.009)).g;
      A*=.9+.13*streak+.14*(cloud2-.3);
      A=mix(A,vec3(.62,.76,.68),.22*sat((cloud2-.5)*3.)*open2);
      A=mix(vec3(.075,.105,.09),A,smoothstep(.05,.86,open2));
      // Floodlights stand below: what faces down and out gets most.
      // Two banks of lamps from the front corners, so the folds keep their shadows.
      vec3 lampA=normalize(vec3(.95,-.55,.55)),lampB=normalize(vec3(-.1,-.5,1.)),lampC=normalize(vec3(-.8,-.6,-.6));
      float wash=.10+.62*pow(sat(dot(N,lampA)*.75+.25),1.4)+.34*pow(sat(dot(N,lampB)*.75+.25),1.4)+.3*sat(dot(N,lampC));
      emission=A*vec3(1.,.97,.84)*param*(night*.95+dusk*.1)*(.12+.88*open2*open2)*wash;
      shine=.12;polish=.03;
    }
  }else if(kind==61){
    // Granite blocks with floodlight on them.
    float rough2=step(1.,param);A*=mix(1.,blocks(h*.74),.35+.45*rough2)*(.93+soft*.3+speck*.12);
    emission=A*vec3(1.,.9,.72)*fract(param)*(night*.62+dusk*.08)*(.55+.45*sat(N.x*.6+N.z*.6+.2));
  }else if(kind==38){
    // Hero monuments: stone shading, but the skyline stays readable at Mall
    // distances (see the fog exemption below). param > 0 is floodlighting:
    // the Washington Monument's night wash, negligible by day.
    A*=.97+soft*.34+speck*.156;
    emission=A*param*(.05+.95*night+.2*dusk);
    shine=.04;
  }else{
    A*=1.+speck*.04;
  }

  if(kind==32){
    float rock=texture2D(grain,pos.xz*.057).r;
    A*=.87+soft*.88+speck*.27+.62*(rock-.5)-.33*wet;
  }
  bool road=kind==2||kind==24||kind==32;
  if(ice>0.&&road){
    A=mix(A,vec3(.41,.52,.61),ice*sat(.4+soft*.95));
    shine=.85;polish=.51*ice;
  }
  if(snow>0.){
    bool bank=kind==31;
    bool terrain=kind==4||kind==14||kind==23||kind==13||kind==29||kind==64;
    #ifdef FOREST
    terrain=terrain||kind==0;
    #endif
    bool roof=kind==5||kind==28||kind==55;
    float cover=smoothstep(.0,.06,snow+soft*.029)*smoothstep(.25,.87,N.y);
    if(terrain||roof||bank||road||(kind==3&&pos.y<1.2)){
      vec3 powder=vec3(.86,.912,.972)+speck*.075+soft*.17;
      if(bank)cover=1.;
      if(road||bank){
        vec2 tc=(pos.xz-tyreOrigin)/128.+.5;
        float wear=texture2D(tyre,tc).a*(1.-smoothstep(.445,.5,max(abs(tc.x-.5),abs(tc.y-.5))));
        float slush=sat(wear*1.55+speck*wear*.61+soft*.27+(bank?.21:.06));
        powder=mix(powder,vec3(.23,.193,.157)+speck*.223+soft*.18,slush);
        cover*=bank?1.:.89-.49*wear;
        polish=wear*.38+.17*ice;
      }
      A=mix(A,powder,cover);
    }
  }else if(kind==31)discard;
  float shade=shadow();
  float facing=dot(N,lightDir);
  float sun=sat(facing);
  // A low sun skims the ground. Wrap it so streets stay lit.
  if(sunlit>.5)sun=smoothstep(-.02,.16,facing)*(.3+.7*sun);
  float hemi=sat(N.y*.5+.5);
  vec3 ambient=mix(vec3(.251,.293,.404),vec3(.61,.648,.712),daylight)*(.77+.34*hemi);
  ambient+=dusk*vec3(.067,.043,.053);
  vec3 key=mix(vec3(.25,.283,.37),vec3(.59,.536,.427),daylight);
  key+=dusk*vec3(.22,.081,.041);
  key*=1.-cloud*.66;
  key*=mix(vec3(1.),vec3(1.57,.863,.45),evening);
  ambient*=mix(vec3(1.),vec3(1.08,.86,.95),evening);
  if(sunlit>.5){
    key*=mix(vec3(1.),vec3(1.32,.96,.56),golden)*(1.+.16*daylight);
    ambient*=mix(vec3(1.),mix(vec3(.84,.87,.93),vec3(.8,.82,.9),golden),daylight*(1.-cloud));
    // Sunlight lost at the horizon returns as a broad glow from that side.
    ambient+=key*(1.-sunGate)*(.22+.4*sat(dot(N,normalize(vec3(lightDir.x,.7,lightDir.z)))));
    key*=sunGate;
  }
  float rim=sat(dot(N,normalize(vec3(-.48,.66,-.48))));
  vec3 illum=ambient+key*sun*shade+vec3(.086,.096,.124)*rim;
  // Keep the hollows visible when direct sun would clip the pale sand.
  if(kind==64)illum-=.9*max(illum-.86,vec3(0.));
  // A flash is a small, hard light: it has a side, and at night a shadow.
  illum*=1.-.34*gloom*daylight;
  float hit=boltLight.w*(1.-.6*daylight);
  illum+=hit*vec3(.8,.89,1.08)*(.26+1.15*sat(dot(N,boltLight.xyz))*(daylight<.5?shade:1.));
  if(kind==13)illum+=.08;
  vec2 uv=(pos.xz-center)/128.+.5;
  vec4 local=texture2D(lights,uv);
  float area=1.-smoothstep(.39,.49,max(abs(uv.x-.5),abs(uv.y-.5)));
  vec3 spill=local.rgb*area*(.07+.94*night+.22*dusk)*(1.-smoothstep(3.,10.,pos.y-localFloor));
  illum+=spill*.57;
  float ao=1.-max(0.,local.a-max(local.r,max(local.g,local.b)))*area*.88*(1.-smoothstep(.1,1.75,pos.y-localFloor));
  if(carLight.y>0.){
    vec3 to=pos-carLight;
    float l=length(to);
    float cone=smoothstep(.81,.985,dot(normalize(to),carDir));
    illum+=vec3(1.,.87,.67)*cone*(1.-smoothstep(1.,22.,l))*(night+.29);
  }
  vec3 R=reflect(-V,N);
  vec3 env=mix(horizon*.53,zenith+.26,smoothstep(-.06,.7,R.y));
  env+=vec3(.45,.37,.29)*smoothstep(.01,.046,R.y)*(1.-smoothstep(.06,.21,R.y));
  env+=spill*.21;
  float edge=pow(1.-sat(dot(N,V)),3.);
  float lightDot=sat(dot(R,lightDir));
  float glint=pow(lightDot,mix(12.,114.,shine))*shine*shade*(sunlit>.5?sunGate:1.);
  vec3 color=A*illum*ao+emission;
  color=mix(color,env,polish*(.51+.68*edge));
  color+=glint*(.31+daylight*.88+2.2*hit)+shine*edge*vec3(.49,.567,.66)*.53;

  if(waterLine!=0. && (kind==7||kind==9) && param==3.){
    // Trace the reflected eye ray to the river plane. The finite bounds
    // prevent a pane facing the park grounds from reflecting a phantom river.
    vec2 hit=pos.xz+R.xz*((waterLine-pos.y)/min(-.0001,R.y));
    bool river=R.y<0. && hit.x>=-42. && hit.x<=25. && hit.y>=-79. && hit.y<6.;
    vec3 reflected=mix(horizon,zenith,smoothstep(.0,.72,max(0.,R.y)));
    float align=sat(dot(R,sunDir));
    float visible=shade*(1.-cloud*.92)*smoothstep(.0,.05,sunDir.y);
    vec3 warm=mix(vec3(1.,.94,.81),vec3(1.,.53,.16),evening);
    if(R.y<0.)reflected=vec3(.14,.13,.17)*(.12+daylight);
    if(river){
      float ripple=texture2D(grain,hit*vec2(.02,.075)).a;
      reflected=mix(vec3(.063,.22,.28),horizon,.24+.19*cos(ripple*25.-flowClock*3.));
      reflected+=warm*pow(sat(dot(R*vec3(1.,-1.,1.),sunDir)),105.)*visible;
    }
    color=mix(color,reflected,(kind==9?.56:.77)+.12*edge);
    color+=warm*visible*(.66*pow(align,45.)+2.1*pow(align,1180.));
  }
  if((kind==2 || kind==24 || (kind==3 && pos.y-localFloor<.21)) && reflection>.0 && wet>.015){
    vec2 tex=mirrored.xy/mirrored.w*.5+.5;
    vec4 ground=texture2D(grain,pos.xz*.42);
    float puddle=sat(.58+soft*1.56+(ground.a-.5)*.95+.38*wet);
    vec2 offset=(ground.rg-.5)*vec2(.009,.036)+(grit.ga-.5)*vec2(.004,.013);
    float damp=wet*puddle*(kind==3?.29:kind==24?.46:1.);
    float amount=damp*(.162+.54*pow(1.-abs(V.y),2.4));
    vec3 refl=reflection>.5?texture2D(mirrorTex,clamp(tex+offset,vec2(.002),vec2(.998))).rgb:env;
    color*=1.-.48*damp;
    color=mix(color,refl,amount);
    color+=glint*damp*.8+ground.r*ground.g*spill*damp*.21;
  }
  if(warehouse.x>0. && abs(pos.x-warehouse.x)<24. && abs(pos.z-warehouse.y)<16. && pos.y<9.94){
    float keyLight=max(0.,dot(N,normalize(vec3(-.6,1.,.47))));
    if(kind==34)emission=A*max(0.,param)*(.36+.52*sampleNight)*(.75+.25*abs(dot(N,V)));
    color=A*(.62+.18*N.y+.4*keyLight)*(1.-.68*sampleNight)+vec3(.1,.16,.21)*edge+emission;
  }
  #ifdef HORIZON
  // Lakes beyond the streets, in the colours river.frag gives the near ones.
  if(kind==15){
    vec3 mirror=mix(horizon,zenith,smoothstep(.0,.74,V.y))*vec3(.91,.969,1.);
    color=mix(tint*.42*(.4+.65*daylight),mirror,.19+.5*pow(1.-sat(V.y),3.6));
  }
  #endif
  float fogAmount=1.-exp(-fog*max(0.,dist-12.));
  fogAmount=max(fogAmount,smoothstep(mist*.62,mist,dist));
  if(kind==38||kind==60||kind==61)fogAmount*=mix(.6,.15,night);
  vec3 haze=horizon+towardSun(-V,lightDir,cloud)*daylight*(1.-.8*gloom);
  // With real hills around, streets seen from above fade into the land beyond
  // them and not into a white bank. Seen level, the sky is what lies behind.
  float below=hills*(.35+.65*smoothstep(.005,.08,V.y))*(1.-smoothstep(.002,.012,fog));
  haze=mix(haze,mix(vec3(.36,.43,.28)*(.12+.85*daylight),haze,.52),below);
  // In open country the air alone takes the distance away, so a canyon keeps its far side.
  float clear=1.-exp(-(.00003+fog*.1+max(0.,fog-.003)*.9)*dist);
  if(wild>.5)haze=horizon+towardSun(-V,lightDir,cloud)*daylight*(1.-.8*gloom);
  float grain2=fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584))));
  #ifdef HORIZON
  if(dist<(wild>.5?430.:285.))discard;
  fogAmount=wild>.5?clear:max(1.-exp(-(.00006+fog*.16)*dist),1.-.62*smoothstep(300.,mix(1100.,600.,below),dist));
  #elif defined(LANDMARK)
  // Floodlights from the road and the piers. Nobody lights the open country.
  if(kind!=12&&kind<62&&wild<.5)color+=tint*vec3(1.,.74,.5)*(1.-daylight)*(1.-daylight)*.36;
  // Stands out for miles, and in fog only near by.
  fogAmount=1.-exp(-(.00005+max(0.,fog-.0009)*.3)*dist);
  if(kind==62&&param==3.)fogAmount*=.4;
  #else
  if(wild>.5&&aloft<.5){
    #ifdef FOREST
    if(smoothstep(reach*.8,reach,dist)>grain2)discard;
    #else
    if(param!=-99.&&smoothstep(mist*.76,mist*.98,dist)>grain2)discard;
    #endif
    fogAmount=clear;
  }else
  // From the air the streets give way, grain by grain, to the painted country below them.
  if(aloft>.5){
    if(smoothstep(mist*.76,mist*.98,dist)>fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard;
    fogAmount=1.-exp(-dist*(1./sight+max(0.,fog-.0024)*.6));
  }else if(hills>.5&&fogAmount>.992)discard;
  #endif
  color=mix(color,haze,fogAmount);
  if(draft.w>.5){
    float ahead=length(pos.xz-draft.xy)-draft.z,plan=smoothstep(-1.5,.5,ahead);
    if(plan>0.){
      vec2 fine=max(fwidth(h),vec2(.0001)),g=abs(fract(h+.5)-.5),wideG=abs(fract(h/8.+.5)-.5);
      vec2 thin=(1.-smoothstep(vec2(0.),fine*1.3,g))*(1.-smoothstep(.12,.45,max(fine.x,fine.y)));
      vec2 bold=1.-smoothstep(vec2(0.),fine/8.*1.7,wideG);
      float edges=min(1.,fwidth(dot(tint,vec3(.4)))*9.+fwidth(float(kind))*.5);
      float ink=max(.22*max(thin.x,thin.y),.6*max(bold.x,bold.y)*(1.-smoothstep(.9,3.5,max(fine.x,fine.y))));
      vec3 paper=vec3(.008,.035,.085)*(1.+.9*abs(N.x)+.45*abs(N.z))+vec3(.02,.07,.13)*dot(tint,vec3(.33));
      vec3 sheet=paper+vec3(.16,.62,1.)*max(ink,edges*.7)*exp(-dist*.0055);
      color=mix(color,sheet,plan);
    }
    color+=vec3(1.,.56,.17)*(1.6*exp(-abs(ahead)*1.5)+.32*exp(-abs(ahead)*.22))*step(.5,draft.z);
  }
  gl_FragColor=vec4(max(vec3(.0),color),1.);
}
