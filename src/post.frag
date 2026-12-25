uniform sampler2D image;
uniform sampler2D rearImage;
uniform vec4 rearRect;
uniform sampler2D depthImage;
uniform sampler2D blur;
uniform vec2 px;
uniform float nearPlane;
uniform float farPlane;
uniform float night;
uniform float quality;
uniform float time;
uniform float style;
uniform float blockSize;
uniform sampler2D glyphs;
uniform float glyphCount;
uniform sampler2D localAir;
uniform vec2 airPixel;
uniform float airOn;
uniform float haze;
uniform vec3 beamTint;
varying vec2 uvp;
// Depth-aware blur of the half-size air buffer, after Strada's applyAir.
vec3 airTap(vec2 uv,float z){
  vec3 m=texture2D(localAir,uv).rgb;
  float d=abs(m.z-z)/(.011+.049*z);
  return vec3(m.xy,1.)/(1.+d*d*3.1);
}
vec2 nearby(vec2 uv,float z){
  vec2 t=airPixel*.698;
  vec3 s=airTap(uv,z)*1.324+airTap(uv+t,z)+airTap(uv-t,z)+airTap(uv+vec2(-t.x,t.y),z)+airTap(uv+vec2(t.x,-t.y),z);
  return s.xy/(.057+s.z);
}
float depth(vec2 p){
  return nearPlane*farPlane/(farPlane-texture2D(depthImage,p).x*(farPlane-nearPlane));
}
float occlusion(vec2 p,vec2 dir,float z){
  float a=z-depth(p-dir), b=z-depth(p+dir);
  float scale=.05+.007*z;
  return (.5*clamp((a+b)/scale-.05,0.,1.)+.5*clamp(min(a,b)/scale,0.,1.))*(1.-smoothstep(1.1,4.,max(abs(a),abs(b))));
}
void main(){
  if(rearRect.z>0.){
    vec2 monitor=(uvp-rearRect.xy)/rearRect.zw;
    if(all(greaterThanEqual(monitor,vec2(0.)))&&all(lessThanEqual(monitor,vec2(1.)))){
      gl_FragColor=vec4(texture2D(rearImage,vec2(1.-monitor.x,monitor.y)).rgb,1.);
      return;
    }
  }
  vec2 p=uvp;
  if(style==1.)p=(floor(uvp/px/4.)*4.+2.)*px;
  if(style==2.)p=(floor(uvp/px/vec2(8.,12.))+.5)*px*vec2(8.,12.);
  if(style==5.)p=(floor(uvp/px/3.)*3.+1.5)*px;
  vec3 color=texture2D(image,p).rgb;
  if(blockSize>0. && texture2D(image,uvp).a<.25){
    vec2 tile=(floor(uvp/px/blockSize)+.5)*blockSize*px;
    vec4 sampleColor=texture2D(image,tile);
    if(sampleColor.a<.25)color=sampleColor.rgb;
    color=floor(color*6.+.5)/6.;
  }
  if(quality>.5){
    float z=depth(p);
    if(airOn>.5){
      float near=min(1.,sqrt(.222/z)*1.78);
      vec2 air=nearby(p,near);
      color*=1.-air.x*.57;
      float beams=air.y*haze*(1.-smoothstep(.397,.764,near));
      color=mix(color,beamTint*1.26,beams)+beamTint*beams*.221;
    }else if(z<92.){
      vec2 s=px*clamp(167./z,2.,11.);
      float ao=occlusion(p,vec2(s.x,0.),z)+occlusion(p,vec2(0.,s.y),z)
        +occlusion(p,s*.51,z)+occlusion(p,vec2(-s.x,s.y)*.56,z);
      color*=1.-ao*.063;
    }
    vec3 bloom=textureLod(blur,p,1.).rgb*.46+textureLod(blur,p,2.4).rgb*.34+textureLod(blur,p,3.85).rgb*.48;
    color+=bloom*(.18+.26*night);
  }
  float lum=dot(color,vec3(.241,.68,.079));
  color=mix(vec3(lum),color,1.11);
  color=max(vec3(0.),(color-.37)*1.071+.37);
  color+=vec3(.006,.013,.024)*(1.-smoothstep(.0,.46,lum));
  color*=1.041;
  color-=pow(max(color-vec3(.78),vec3(0.)),vec3(1.42))*.52;
  vec2 edge=(uvp-.5)*2.;
  color*=1.-.148*dot(edge,edge)*.66;
  if(style==2.){
    vec2 cell=uvp/px/vec2(8.,12.),local=fract(cell);
    float level=smoothstep(.04,.82,pow(clamp(dot(color,vec3(.3,.59,.11))*1.3,0.,1.),.7));
    float n=fract(sin(dot(floor(cell),vec2(12.9898,78.233)))*43758.5453);
    float index=floor(clamp(level*(glyphCount-1.)+(n-.5)*2.6*level,0.,glyphCount-1.));
    float ink=texture2D(glyphs,vec2((index+clamp(local.x,.04,.96))/glyphCount,local.y)).r;
    vec3 tint=mix(vec3(1.),color/max(.05,max(color.r,max(color.g,color.b))),.62);
    vec3 glyph=tint*(.4+1.35*level)+.06;
    color=mix(vec3(.025,.032,.038)+color*.3,glyph,ink);
  }
  if(style==3.){
    float l=dot(texture2D(image,p+px*2.).rgb,vec3(.333));
    color=mix(vec3(.08,.0,.19),vec3(.02,1.,.89),lum)+vec3(1.,.05,.57)*abs(lum-l)*4.;
    color*=.84+.16*sin(uvp.y/px.y*3.14);
  }
  if(style==5.){
    color=mix(vec3(lum),color,1.3);
    color=floor(clamp(color,0.,1.)*6.+.5)/6.;
  }
  if(style==4.){
    color*=vec3(1.064,1.,.91);
    if(uvp.y<.081||uvp.y>.919)color=vec3(.03);
  }
  gl_FragColor=vec4(color,1.);
}
