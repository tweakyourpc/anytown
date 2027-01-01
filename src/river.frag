uniform sampler2D grain;
uniform sampler2D mirrorTex;
uniform highp sampler2DShadow shadowTex;
uniform float shadowStep;
uniform float shadeBias;
uniform vec3 lightDir;
uniform float reflection;
uniform float daylight;
uniform float cloud;
uniform float evening;
uniform float flowClock;
uniform float wind;
uniform vec4 swell;
uniform float gulf;
uniform float waveLength;
uniform float cellSize;
uniform float chill;
uniform float rainfall;
uniform float snow;
uniform float time;
uniform float aloft;
uniform float wild;
uniform float fog;
uniform float mist;
uniform float waterLine;
uniform vec3 sunDir;
uniform vec3 horizon;
uniform vec3 zenith;
// Palette strip from looks.js and per-row cycle motion: rate, mode
// (0 forward, 1 reverse, 2 ping-pong), steps, step blend.
uniform sampler2D looks;
uniform vec4 motion[6];
varying vec3 pos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;
flat varying float param;
varying vec4 shaded;
varying vec4 mirrored;

float sat(float a){return clamp(a,0.,1.);}
float sunlight(){
  vec3 uv=.5+.5*shaded.xyz;
  if(shadowStep==0. || any(lessThan(uv,vec3(0.))) || any(greaterThan(uv,vec3(1.))))return 1.;
  return texture(shadowTex,uv-vec3(0.,0.,shadeBias*2.6));
}

// Each point owns a permanent index. A filtered 32-step palette advances
// independently for falling sheets, the eddies on impact and surface waves.
int row=0;
vec4 look(int r,float x){return texture2D(looks,vec2(.002+.996*clamp(x,0.,1.),(float(r)+.5)/8.));}
float cycle(float address,float speed){
  vec4 m=motion[row];
  float t=flowClock*speed*m.x;
  if(m.y>1.5)t=abs(2.*fract(t*.25)-1.)*2.;else if(m.y>.5)t=-t;
  float cycleIndex=fract(address-t);
  float index=mix(cycleIndex,(floor(cycleIndex*m.z)+.5)/m.z,m.w);
  float contrast=1.-smoothstep(.15,.8,fwidth(address));
  return .5-.5*cos(index*6.2831853)*contrast;
}
float hash(vec2 p){vec3 q=fract(vec3(p.xyx)*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
// Expanding rings from raindrops on fixed random cells, two sizes.
vec2 rings(vec2 p){
  vec2 acc=vec2(0.);
  for(int k=0;k<2;k++){
    vec2 q=p*(1.7+float(k)*1.3)+float(k)*7.31,cell=floor(q),f=fract(q)-.5;
    float h=hash(cell+float(k)*19.1),t=fract(time*(.8+h*.7)+h);
    vec2 d=f-(vec2(hash(cell+3.1),hash(cell+5.7))-.5)*.5;
    float r=length(d),wave=exp(-pow((r-t*.42)*24.,2.))*(1.-t);
    acc+=d/max(r,.001)*wave*step(h,.35+.6*rainfall);
  }
  return acc;
}
vec3 spectrum(float x){
  float h=(1.-clamp(x,0.,1.))*.8;
  return clamp(vec3(abs(h*6.-3.)-1.,2.-abs(h*6.-2.),2.-abs(h*6.-4.)),0.,1.);
}
// Ice and snow on still or slow water: stable crackle, glints that move with the eye.
vec3 frozen(vec2 p,vec3 eye,float light,float solar,vec3 sunColor){
  vec4 g=texture2D(grain,p*.09),c=texture2D(grain,p*.031+.37);
  float crack=smoothstep(.015,.0,abs(c.g-.5))*.55;
  vec3 ice=mix(vec3(.34,.5,.58),vec3(.74,.85,.9),g.b*.6+.25)*(.3+.75*light)-crack*.12;
  vec3 n=normalize(vec3((g.r-.5)*.05,1.,(g.g-.5)*.05));
  ice+=solar*sunColor*pow(sat(dot(reflect(-eye,n),sunDir)),220.)*1.4;
  float cover=smoothstep(.0,.06,snow)*smoothstep(.25,.6,g.a+.3*snow);
  vec2 cell=floor(p/.035);
  float glint=step(.9965,hash(cell+floor(eye.xz*37.+eye.y*23.)))*solar;
  return mix(ice,vec3(.9,.93,.97)*(.35+.7*light),cover)+glint*vec3(1.,.97,.9)*1.6*max(cover,.3);
}
vec3 ramp(float x,vec3 a,vec3 b,vec3 c){
  return mix(mix(a,b,smoothstep(0.,.66,x)),c,smoothstep(.59,1.,x));
}
void main(){
  if(reflection==0. && kind==43)discard;
  if(reflection==0. && (kind==50 || kind==51) && abs(pos.y-waterLine)<.5)discard;
  vec3 eye=normalize(cameraPosition-pos);
  float distanceToEye=distance(cameraPosition,pos);
  if(aloft>.5&&smoothstep(mist*.76,mist*.98,distanceToEye)>fract(52.98*fract(dot(floor(gl_FragCoord.xy),vec2(.0671,.00584)))))discard;
  float solar=(1.-cloud*.93)*smoothstep(-.015,.065,sunDir.y)*sunlight();
  float light=.16+.64*daylight+.23*solar+.16*evening;
  vec3 pearl=mix(vec3(.78,.94,.99),vec3(1.,.85,.64),evening*.49);
  vec3 dark=vec3(.047,.235,.288),blue=vec3(.142,.52,.575);
  vec3 sunColor=mix(vec3(1.,.93,.76),vec3(1.,.54,.17),evening);
  vec3 color;
  if(kind==44){
    row=0;
    vec2 stepUV=vec2(cellSize,cellSize*.13);
    vec2 p=(floor(coords/stepUV)+.5)*stepUV;
    float x=p.x+param*4.72,t=p.y;
    float thread=texture2D(grain,vec2(x*.17,param*.08)).r;
    vec4 curls=texture2D(grain,vec2(x*.066,t*.19));
    float index=t*(3.8+thread*.8)+curls.a*.72+thread*1.5;
    float bands=cycle(index,2.36);
    float droplets=cycle(t*11.2+thread*5.+curls.g*.4,5.6);
    if(tint.b<.3){
      // Sea well: the curtain pours while a surge drains, and spouts at its peak.
      float phase=fract(flowClock/11.+param*.013);
      float drain=smoothstep(.03,.12,phase)*(1.-smoothstep(.45,.88,phase));
      float spout=smoothstep(.0,.025,phase)*(1.-smoothstep(.07,.17,phase));
      if(thread*.7+bands*.3>(tint.b<.18?drain:spout)*1.2)discard;
    }
    float flow=.21+.31*thread+.24*bands+.12*droplets+.25*curls.a;
    float lip=1.-smoothstep(0.,.12,abs(t));
    float air=smoothstep(.48,1.04,t);
    flow+=.16*lip+.21*air-.13*(1.-smoothstep(.0,.15,t));
    color=look(0,flow).rgb*light;
    color+=solar*sunColor*(.08*bands+.32*pow(droplets,7.))*smoothstep(.5,.99,thread);
    float freeze=smoothstep(.3,.85,chill)*(1.-.85*tint.r);
    if(freeze>0.){
      float column=texture2D(grain,vec2(coords.x*.9,coords.y*.04+param*.1)).r;
      float drip=texture2D(grain,vec2(coords.x*2.3,.5)).g;
      vec3 ice=mix(vec3(.55,.72,.8),vec3(.93,.97,1.),column)*(.3+.75*light);
      ice+=solar*sunColor*pow(column,9.)*.8+vec3(.1,.16,.2)*(1.-column)*light;
      float core=smoothstep(.62,.82,thread)*(1.-freeze*.7);
      color=mix(color,ice,freeze*(1.-core)*smoothstep(.0,.15,coords.y+drip*.1));
    }
  }else if(kind==50 || kind==51){
    row=2;
    // Flow map: two phases of the same pattern carried along the local
    // velocity (uv, m/s) and cross-faded, so currents follow the map data.
    vec2 vel=kind==51?vec2(0.):coords;
    float speed=length(vel);
    float ph=flowClock*.35,a=fract(ph),b=fract(ph+.5),wa=1.-abs(2.*a-1.);
    vec2 slope=vec2(0.);float silver=0.,current=0.;
    // The sea has no river current to cross-fade. One ripple layer suffices.
    for(int k=0;k<2;k++){
      if(kind==51 && k==1)break;
      float shift=k==0?a:b,w=kind==51?1.:(k==0?wa:1.-wa);
      vec2 p=(floor((pos.xz-vel*shift*2.857)/cellSize)+.5)*cellSize+float(k)*3.7;
      vec4 broad=texture2D(grain,p*.016),micro=texture2D(grain,p*vec2(.049,.127));
      float f=5.7*broad.b+.38*micro.a;
      float ripple=cycle(f*.96+.24*p.x,.46),crossw=cycle(-.33*p.x+f*.57+.36*micro.b,.32),s=cycle(f*2.17+.19*p.x+micro.r*.42,.82);
      slope+=w*((vec2(crossw-.5,ripple-.5)*vec2(.086,.12)+(micro.rg-.5)*vec2(.062,.115))*(.6+.25*min(speed,4.))+vec2(s-.5,broad.a-.5)*.054);
      silver+=w*s;current+=w*(.32*ripple+.26*crossw+.28*s+.14*broad.a);
    }
    if(speed<.05)slope*=clamp(wind*.62,.22,1.5);
    float foam=0.;
    if(kind==51 && coords.y>0. && swell.z>0.){
      // Shore distance falls toward land. Bend incoming crests along the bank.
      float d=coords.x;
      float height=swell.z*coords.y*(1.-smoothstep(65.,100.,d));
      float phase=(d+.32*dot(pos.xz,swell.xy))/waveLength+swell.w;
      float roll=sin(6.2831853*phase);
      float crest=smoothstep(.55,.99,roll+.13*(current-.5));
      float shallow=1.-smoothstep(2.,5.+height*13.,d);
      slope+=vec2(roll,crest-.35)*min(.32,height*.17);
      float wash=1.-smoothstep(.5,2.+height*2.,d);
      foam=min(1.,height*1.2)*max(wash*(.4+.6*current),shallow*crest);
    }
    float ice=smoothstep(.12+.3*speed,.5+.3*speed,chill)*(1.-param);
    slope+=rings(pos.xz)*rainfall*.22*(1.-ice);
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 reflected=reflect(-eye,n);
    vec3 landscape=mix(horizon,zenith,smoothstep(.0,.74,reflected.y));
    if(reflection>.5 && abs(pos.y-waterLine)<.5 && mirrored.w>0.){
      vec2 uv=mirrored.xy/mirrored.w*.5+.5;
      // Looking steeply down one sees the colour of the sky, not a picture of it.
      vec3 image=texture2D(mirrorTex,clamp(uv+slope*vec2(.14,.29)+vec2(0.,silver-.5)*.012,.001,.999)).rgb;
      landscape=mix(image,landscape,smoothstep(.28,.52,eye.y));
    }
    float fresnel=.19+.69*pow(1.-sat(dot(eye,n)),3.2);
    vec3 deep=tint*.38;
    vec4 photo=look(5,current);
    vec3 body=mix(ramp(current,deep*.6,deep,tint*.8)*look(2,.5).rgb*2.,photo.rgb,photo.a)*(.28+.75*light);
    if(kind==51 && gulf>.5 && coords.y>0.){
      vec3 shoal=mix(vec3(.55,.83,.76),vec3(.04,.48,.41),smoothstep(0.,32.,coords.x));
      body=mix(body,shoal*light*(.9+.2*current),coords.y*(1.-smoothstep(32.,100.,coords.x)));
      foam=max(foam,coords.y*(1.-smoothstep(.2,1.6,coords.x))*(.42+.52*current));
    }
    color=mix(body,landscape*vec3(.91,.969,1.),fresnel);
    float align=sat(dot(reflected,sunDir));
    color+=solar*sunColor*(pow(align,106.)*.39+pow(align,750.)*.64)*(.42+1.16*silver);
    color+=solar*vec3(1.,.93,.68)*smoothstep(.9989,.99999,align)*1.58;
    if(param>0.)foam=param*smoothstep(.55,.95,current+param*.75-.2+.2*sin(dot(pos.xz,vel)*.7-flowClock*speed*2.));
    color=mix(color,pearl*light,foam);
    if(ice>0.)color=mix(color,frozen(pos.xz,eye,light,solar,sunColor),ice);
  }else if(kind==52){
    row=4;
    // Spray: drifting density, sunlit when looking toward the sun, and a
    // rainbow at 40-42 degrees from the point opposite the sun.
    float h=coords.y;
    vec2 q=vec2(coords.x*.07,h*1.4-flowClock*.11);
    vec4 g1=texture2D(grain,q*.5+vec2(0.,-flowClock*.04)),g2=texture2D(grain,q*1.3+vec2(flowClock*.02,0.));
    float puff=.55*cycle(g1.a*2.+g2.b+h*1.7,.19)+.45*g2.r;
    float density=param*(1.-smoothstep(.3,1.,h))*smoothstep(0.,.06,h)*(.35+.9*puff);
    if(density<hash(floor(gl_FragCoord.xy))*.85+.1)discard;
    vec3 ray=-eye;
    float toward=pow(sat(dot(ray,sunDir)),5.);
    float angle=degrees(acos(clamp(dot(ray,-sunDir),-1.,1.)));
    vec3 bow=spectrum((angle-40.4)/1.9)*smoothstep(39.6,40.4,angle)*(1.-smoothstep(42.3,43.1,angle));
    color=look(4,.5).rgb*(.22+.72*light)+solar*sunColor*1.25*toward+solar*bow*.95;
  }else if(kind==45 || kind==46){
    row=1;
    vec2 p=(floor((pos.xz+pos.y*.37)/cellSize)+.5)*cellSize;
    vec4 swirl=texture2D(grain,p*.056);
    float band=cycle(-p.y*.86+swirl.a*2.8+param,.84);
    float fleck=cycle(swirl.r+swirl.b*3.7,1.23);
    float foam=.37*band+.26*fleck+.37*swirl.a;
    if(kind==46){
      float fade=(1.-smoothstep(.04,.99,coords.y))*smoothstep(.0,.18,min(coords.x,1.-coords.x));
      if(foam+.72*fade<.97)discard;
    }
    color=look(1,foam).rgb*light;
    color+=solar*sunColor*.19*pow(fleck,7.);
  }else{
    row=3;
    vec2 p=(floor(pos.xz/cellSize)+.5)*cellSize;
    vec4 broad=texture2D(grain,p*.016),micro=texture2D(grain,p*vec2(.049,.127));
    float f=-p.y+1.43*broad.b+.38*micro.a;
    float ripple=cycle(f*.96+.24*p.x,.46);
    float crosswave=cycle(-.33*p.x+f*.57+.36*micro.b,.32);
    float silver=cycle(f*2.17+.19*p.x+micro.r*.42,.82);
    vec2 slope=vec2(crosswave-.5,ripple-.5)*vec2(.086,.12)+(micro.rg-.5)*vec2(.062,.115);
    slope+=vec2(silver-.5,broad.a-.5)*.054;
    vec3 n=normalize(vec3(slope.x,1.,slope.y));
    vec3 reflected=reflect(-eye,n);
    vec3 landscape=mix(horizon,zenith,smoothstep(.0,.74,reflected.y));
    if(reflection>.5 && kind==43 && mirrored.w>0.){
      vec2 uv=mirrored.xy/mirrored.w*.5+.5;
      vec2 wave=slope*vec2(.14,.29)+vec2(0.,silver-.5)*.012;
      landscape=texture2D(mirrorTex,clamp(uv+wave,.001,.999)).rgb;
    }
    float facing=sat(dot(eye,n));
    float fresnel=.19+.69*pow(1.-facing,3.2);
    float current=.32*ripple+.26*crosswave+.28*silver+.14*broad.a;
    vec3 body=look(3,current).rgb*(.28+.75*light);
    color=mix(body,landscape*vec3(.91,.969,1.),fresnel);
    float align=sat(dot(reflected,sunDir));
    float path=pow(align,106.)*.39+pow(align,750.)*.64;
    float sparkle=smoothstep(.9989,.99999,align);
    color+=solar*sunColor*path*(.42+1.16*silver);
    color+=solar*vec3(1.,.93,.68)*sparkle*1.58;
    color+=pearl*light*smoothstep(.88,1.,current)*.22;
  }
  gl_FragColor=vec4(mix(color,horizon+towardSun(-eye,lightDir,cloud)*daylight,mix(smoothstep(62.,185.,distanceToEye)*(.52-.44*aloft),1.-exp(-(.00003+fog*.1+max(0.,fog-.003)*.9)*distanceToEye),wild)),1.);
}
