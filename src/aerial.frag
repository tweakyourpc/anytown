// The country from the air: a painted map on real hills, water that takes the sun,
// lights at night, and haze that thins as the drone climbs.
uniform sampler2D paint;
uniform sampler2D lights;
uniform vec3 horizon;
uniform vec3 zenith;
uniform vec3 lightDir;
uniform vec3 sunDir;
uniform float daylight;
uniform float straw;
uniform float dusk;
uniform float cloud;
uniform float fog;
uniform float sight;
uniform float time;
uniform vec4 hole;
uniform float clearing;
varying vec3 pos;
varying vec3 norm;
varying vec2 spot;
float sat(float x){return clamp(x,0.,1.);}
float hash(vec2 p){return fract(sin(dot(floor(p),vec2(127.1,311.7)))*43758.5453);}
float noise(vec2 p){
  vec2 f=fract(p);f=f*f*(3.-2.*f);
  return mix(mix(hash(p),hash(p+vec2(1.,0.)),f.x),mix(hash(p+vec2(0.,1.)),hash(p+vec2(1.,1.)),f.x),f.y);
}
void main(){
  vec3 to=cameraPosition-pos;
  float dist=length(to);
  // Finer ground lies inside: the next level, and the real streets below.
  if(all(lessThan(abs(pos.xz-hole.xy),hole.zz))||dist<clearing)discard;
  vec3 V=to/dist,N=normalize(norm);
  vec3 A=texture2D(paint,spot).rgb;
  float lawn=smoothstep(.015,.08,A.g-A.r)*smoothstep(.38,.5,A.g);
  A=mix(A,vec3(.75,.65,.41)*(.6+.8*A.g),straw*lawn);
  float sea=smoothstep(.07,.17,A.b-A.r);
  float wide=smoothstep(3.,.2,fwidth(pos.x)/60.);
  float grain=noise(pos.xz/47.)*.5+noise(pos.xz/190.)*.5;
  A*=1.+(grain-.5)*.24*wide*(1.-sea);
  float sun=sat(dot(N,lightDir))/max(.35,lightDir.y);
  vec3 ambient=mix(vec3(.15,.18,.27),vec3(.5,.55,.63),daylight)+dusk*vec3(.067,.043,.053);
  vec3 key=mix(vec3(.12,.14,.2),vec3(.62,.565,.45),daylight)+dusk*vec3(.2,.08,.03);
  key*=mix(vec3(1.),vec3(1.28,.94,.6),golden)*(1.-cloud*.66)*sunGate;
  vec3 color=A*(ambient+key*min(1.6,sun));
  if(sea>.01){
    vec2 w=pos.xz/38.+vec2(time*.05,time*.03);
    vec2 slope=(vec2(noise(w),noise(w.yx+19.))-.5)*.05*wide+(vec2(noise(pos.xz/410.+time*.01),noise(pos.zx/430.))-.5)*.035;
    vec3 n=normalize(vec3(slope.x,1.,slope.y)),r=reflect(-V,n);
    float edge=pow(1.-sat(dot(V,n)),4.);
    vec3 sky=mix(horizon,zenith,smoothstep(0.,.7,r.y))+towardSun(r,lightDir,cloud)*daylight;
    float align=sat(dot(r,sunDir)),up=smoothstep(-.03,.05,sunDir.y)*(1.-cloud*.85);
    vec3 glow=mix(vec3(1.,.95,.84),vec3(1.,.55,.22),golden);
    vec3 deep=A*(ambient*.8+key*.35);
    vec3 wave=mix(deep,sky,.12+.75*edge)+glow*up*(pow(align,60.)*.34+pow(align,420.)*.9);
    color=mix(color,wave,sea);
  }
  float night=1.-daylight;
  vec3 lamps=texture2D(lights,spot).rgb;
  if(abs(norm.y)<.02){
    // Windows of the plain blocks: some lit, most dark, gone when too small to tell apart.
    vec2 pane=vec2(abs(norm.x)>abs(norm.z)?pos.z:pos.x,pos.y)/vec2(3.4,3.6),in1=fract(pane);
    float lit=step(.7,hash(pane+floor(pos.xz/40.)))*step(.2,in1.x)*step(in1.x,.8)*step(.3,in1.y)*step(in1.y,.8);
    lamps=vec3(1.,.77,.46)*mix(.1,lit*.6,smoothstep(1.2,.4,fwidth(pane.y)+fwidth(pane.x)));
  }else lamps*=.55+.9*noise(pos.xz/31.);
  color+=lamps*night*night*1.5*(1.-sea);
  float haze=1.-exp(-dist*(1./sight+max(0.,fog-.0024)*.16));
  color=mix(color,horizon+towardSun(-V,lightDir,cloud)*daylight,haze);
  gl_FragColor=vec4(max(vec3(0.),color),1.);
}
