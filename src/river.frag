uniform sampler2D grain;
uniform sampler2D mirrorTex;
uniform highp sampler2DShadow shadowTex;
uniform float shadowStep;
uniform float reflection;
uniform float daylight;
uniform float cloud;
uniform float evening;
uniform float flowClock;
uniform float cellSize;
uniform vec3 sunDir;
uniform vec3 horizon;
uniform vec3 zenith;
varying vec3 pos;
varying vec3 norm;
varying vec2 coords;
flat varying int kind;
flat varying float param;
varying vec4 shaded;
varying vec4 mirrored;

float sat(float a){return clamp(a,0.,1.);}
float sunlight(){
  vec3 uv=.5+.5*shaded.xyz;
  if(shadowStep==0. || any(lessThan(uv,vec3(0.))) || any(greaterThan(uv,vec3(1.))))return 1.;
  return texture(shadowTex,uv-vec3(0.,0.,.00065));
}

// Each point owns a permanent index. A filtered 32-step palette advances
// independently for falling sheets, the eddies on impact and surface waves.
float cycle(float address,float speed){
  float cycleIndex=fract(address-flowClock*speed);
  float index=mix(cycleIndex,(floor(cycleIndex*32.)+.5)/32.,.6);
  float contrast=1.-smoothstep(.15,.8,fwidth(address));
  return .5-.5*cos(index*6.2831853)*contrast;
}
vec3 ramp(float x,vec3 a,vec3 b,vec3 c){
  return mix(mix(a,b,smoothstep(0.,.66,x)),c,smoothstep(.59,1.,x));
}
void main(){
  if(reflection==0. && kind==43)discard;
  vec3 eye=normalize(cameraPosition-pos);
  float distanceToEye=distance(cameraPosition,pos);
  float solar=(1.-cloud*.93)*smoothstep(-.015,.065,sunDir.y)*sunlight();
  float light=.16+.64*daylight+.23*solar+.16*evening;
  vec3 pearl=mix(vec3(.78,.94,.99),vec3(1.,.85,.64),evening*.49);
  vec3 dark=vec3(.047,.235,.288),blue=vec3(.142,.52,.575);
  vec3 sunColor=mix(vec3(1.,.93,.76),vec3(1.,.54,.17),evening);
  vec3 color;
  if(kind==44){
    vec2 stepUV=vec2(cellSize,cellSize*.13);
    vec2 p=(floor(coords/stepUV)+.5)*stepUV;
    float x=p.x+param*4.72,t=p.y;
    float thread=texture2D(grain,vec2(x*.17,param*.08)).r;
    vec4 curls=texture2D(grain,vec2(x*.066,t*.19));
    float index=t*(3.8+thread*.8)+curls.a*.72+thread*1.5;
    float bands=cycle(index,2.36);
    float droplets=cycle(t*11.2+thread*5.+curls.g*.4,5.6);
    float flow=.21+.31*thread+.24*bands+.12*droplets+.25*curls.a;
    float lip=1.-smoothstep(0.,.12,abs(t));
    float air=smoothstep(.48,1.04,t);
    flow+=.16*lip+.21*air-.13*(1.-smoothstep(.0,.15,t));
    color=ramp(flow,dark,vec3(.29,.644,.683),pearl)*light;
    color+=solar*sunColor*(.08*bands+.32*pow(droplets,7.))*smoothstep(.5,.99,thread);
  }else if(kind==45 || kind==46){
    vec2 p=(floor((pos.xz+pos.y*.37)/cellSize)+.5)*cellSize;
    vec4 swirl=texture2D(grain,p*.056);
    float band=cycle(-p.y*.86+swirl.a*2.8+param,.84);
    float fleck=cycle(swirl.r+swirl.b*3.7,1.23);
    float foam=.37*band+.26*fleck+.37*swirl.a;
    if(kind==46){
      float fade=(1.-smoothstep(.04,.99,coords.y))*smoothstep(.0,.18,min(coords.x,1.-coords.x));
      if(foam+.72*fade<.97)discard;
    }
    color=mix(vec3(.35,.64,.66),pearl,smoothstep(.12,.7,foam))*light;
    color+=solar*sunColor*.19*pow(fleck,7.);
  }else{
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
    vec3 body=ramp(current,dark*.53,dark,blue*.76)*(.28+.75*light);
    color=mix(body,landscape*vec3(.91,.969,1.),fresnel);
    float align=sat(dot(reflected,sunDir));
    float path=pow(align,106.)*.39+pow(align,750.)*.64;
    float sparkle=smoothstep(.9989,.99999,align);
    color+=solar*sunColor*path*(.42+1.16*silver);
    color+=solar*vec3(1.,.93,.68)*sparkle*1.58;
    color+=pearl*light*smoothstep(.88,1.,current)*.22;
  }
  gl_FragColor=vec4(mix(color,horizon,smoothstep(62.,185.,distanceToEye)*.52),1.);
}
