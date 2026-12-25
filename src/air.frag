// Contact occlusion and sunlight scattered through the sun shadow map.
// Adapted from Strada's air.js, MIT, Leonxlnx and Strada contributors.
uniform sampler2D depthImage;
uniform sampler2D previousAir;
uniform highp sampler2DShadow shadowTex;
uniform mat4 viewToLight;
uniform mat4 worldFlow;
uniform vec3 lightView;
uniform vec2 px;
uniform vec2 viewExtent;
uniform vec2 viewShift;
uniform float nearPlane;
uniform float farPlane;
uniform float phase;
uniform float carry;
uniform float shafts;
varying vec2 uvp;
float sat(float x){return clamp(x,0.,1.);}
float noise(vec2 p){return fract(52.9829189*fract(dot(p,vec2(.06711056,.00583715))));}
float meters(float z){return nearPlane/(1.-z+z*nearPlane/farPlane);}
float code(float m){return min(1.,sqrt(.222/max(.001,m))*1.78);}
vec3 at(vec2 st){
  return vec3((st*2.-1.+viewShift)*viewExtent,-1.)*meters(textureLod(depthImage,st,0.).r);
}
float cavity(vec3 p,float seed){
  vec2 h=px*1.36;
  vec3 r=at(uvp+vec2(h.x,0.))-p,l=p-at(uvp-vec2(h.x,0.));
  vec3 t=at(uvp+vec2(0.,h.y))-p,b=p-at(uvp-vec2(0.,h.y));
  vec3 n=normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(t.z)<abs(b.z)?t:b));
  n*=sign(dot(n,-p));
  float radius=clamp(-p.z*.146,.23,1.51),sum=0.,a0=seed*6.2831853;
  vec2 u=vec2(cos(a0),sin(a0));
  float span=min(.055,.524*radius/(-p.z*viewExtent.y));
  vec2 axis=vec2(span*viewExtent.y/viewExtent.x,span),low=px*.7;
  float stride=10./float(PROBES);
  for(int i=0;i<PROBES;i++){
    float s=.059+.086*(float(i)+.5)*stride;
    vec3 a=at(clamp(uvp+axis*u*(s*s+.045),low,1.-low))-p;
    float sq=dot(a,a)+.0001;
    float hemi=max(0.,(dot(n,a)-.005)*inversesqrt(sq)-.088);
    sum+=hemi*(1.-smoothstep(.05,1.,sq/(radius*radius)));
    u=vec2(-.73737*u.x-.67549*u.y,.67549*u.x-.73737*u.y);
  }
  return sat(sum*.246*stride)*(1.-smoothstep(27.,67.,-p.z));
}
float scatter(vec3 ray,float far,float seed){
  float len=min(74.,far),facing=dot(ray,lightView);
  if(shafts<=0.||len<2.||facing<-.67)return 0.;
  float stride=22./float(STEPS),sum=0.;
  vec3 go=mat3(viewToLight)*(ray*.5*len)/float(STEPS);
  vec3 p=viewToLight[3].xyz*.5+.5+go*seed;
  for(int i=0;i<STEPS;i++){
    vec2 e=abs(p.xy-.5);
    sum+=textureLod(shadowTex,p,0.)*(1.-smoothstep(.423,.49,max(e.x,e.y)))*(1.0115-.023*(float(i)+.5)*stride);
    p+=go;
  }
  // Fade out behind the viewer: a cutoff draws an arc across a hazy sky.
  return sat(sum*stride*len*.000758*(.22+.78*pow(max(0.,facing),4.))*smoothstep(-.67,.1,facing));
}
void main(){
  float z=textureLod(depthImage,uvp,0.).r,linear=meters(z);
  vec3 p=vec3((uvp*2.-1.+viewShift)*viewExtent,-1.)*linear;
  float seed=fract(noise(gl_FragCoord.xy)+phase*.68513);
  vec2 now=vec2(linear<67.?cavity(p,seed):0.,scatter(normalize(p),length(p),seed));
  if(carry>0.){
    vec4 q=worldFlow*vec4(uvp*2.-1.,z*2.-1.,1.);
    vec2 old=q.xy/max(.00001,q.w)*.5+.5;
    vec3 before=textureLod(previousAir,old,0.).rgb;
    vec2 e=min(old,1.-old);
    float history=carry*(1.-smoothstep(.008,.03,abs(code(q.w)-before.z)))*smoothstep(.001,.024,min(e.x,e.y));
    now=mix(now,clamp(before.xy,now-.28,now+.28),vec2(.88,.717)*history);
  }
  gl_FragColor=vec4(now,code(linear),1.);
}
