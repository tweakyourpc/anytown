uniform float projection;
uniform float objectHeight;
uniform float glyphCount;
uniform sampler2D glyphs;
uniform sampler2D atlas;
varying vec3 corner;
varying vec3 pos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;

void main(){
  vec3 n=normalize(norm)*(gl_FrontFacing?1.:-1.);
  float rim=pow(1.-abs(dot(n,normalize(cameraPosition-pos))),2.);
  float key=max(0.,dot(n,normalize(vec3(-.6,1.,.47))));
  vec3 base=kind==11?texture2D(atlas,coords).rgb:tint;
  vec3 finish=base*(.62+.18*n.y+.4*key)+vec3(.1,.16,.21)*rim;
  float height=clamp((pos.y-.035)/objectHeight,0.,1.);
  // Sweep the same mesh from bottom to top at each change of material.
  float t=projection+.24*(.5-height);
  if(projection<0. || height>projection*1.8)discard;
  if(t<1.){
    // Screen-space distance to each triangle edge, independent of model size.
    vec3 edges=smoothstep(vec3(.12),vec3(1.12),corner/max(fwidth(corner),vec3(.00001)));
    float trace=1.-min(min(edges.x,edges.y),edges.z);
    float scan=1.-smoothstep(.0,.042,abs(height-projection*1.8));
    vec3 ink=vec3(.006,.034,.05)+vec3(.012,.075,.105)*(key+rim);
    gl_FragColor=vec4(ink+vec3(.36,.86,1.)*(trace*(.5+.42*key)+.34*rim)+vec3(1.,.73,.28)*.9*scan,1.);
  }else if(t<2.){
    vec2 cell=gl_FragCoord.xy/vec2(8.,12.);
    float seed=fract(sin(dot(floor(cell),vec2(5.37,71.24)))*3874.8);
    float light=dot(finish,vec3(.28,.6,.12));
    float index=floor(clamp(.21+.48*light+.23*seed,0.,.99)*glyphCount);
    float ink=texture2D(glyphs,vec2((index+clamp(fract(cell.x),.03,.97))/glyphCount,fract(cell.y))).r;
    gl_FragColor=vec4(mix(vec3(.014,.086,.109),vec3(.32,1.,.86)*(.55+.5*light+.31*seed),ink),1.);
  }else{
    // The offscreen frame's alpha marks only pixels eligible for block sampling.
    gl_FragColor=vec4(finish,t<3.?0.:1.);
  }
}
