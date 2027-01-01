#include <skinning_pars_vertex>
attribute vec4 pigment;
attribute float parameter;
uniform float time;
uniform float wind;
uniform float snow;
uniform float straw;
uniform vec2 gust;
uniform vec2 lawnWind;
uniform float displayTime;
uniform vec4 draft;
uniform mat4 shadeMatrix;
uniform float shadeLift;
#ifdef LANDMARK
uniform float spin;
uniform float upwind;
uniform float track;
#endif
uniform mat4 puddleMatrix;
varying vec3 pos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;
flat varying float param;
varying vec4 shaded;
varying vec4 mirrored;
#ifdef DESIGN
varying vec3 corner;
#endif
void main(){
  #ifdef DESIGN
    corner=vec3(0.);
    corner[gl_VertexID%3]=1.;
  #endif
  vec4 local=vec4(position,1.);
  vec3 n=normal;
  #ifdef USE_SKINNING
    // Stiff parts hang on one bone, the soft skin of an animal on up to four.
    mat4 hold=getBoneMatrix(skinIndex.x);
    if(skinWeight.x<.99)hold=hold*skinWeight.x+getBoneMatrix(skinIndex.y)*skinWeight.y+getBoneMatrix(skinIndex.z)*skinWeight.z+getBoneMatrix(skinIndex.w)*skinWeight.w;
    mat4 part=bindMatrixInverse*hold*bindMatrix;
    local=part*local;
    n=mat3(part)*n;
  #endif
  #if defined(LANDMARK)&&defined(USE_INSTANCING)
    // Wind turbines and solar panels (energy-view.js): the parameter says what moves.
    int part2=int(pigment.a*255.+.5);
    if(part2==62||part2==63){
      vec4 seat=instanceMatrix[3];
      float size=length(instanceMatrix[0].xyz),away=length(cameraPosition-seat.xyz);
      if(parameter==4.){
        float c=cos(track),s=sin(track);
        vec2 q=local.xy-vec2(0.,1.37);
        local.xy=vec2(c*q.x-s*q.y,s*q.x+c*q.y)+vec2(0.,1.37);
        n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
      }else if(parameter==3.)local.xyz*=max(1.,away*.0019/(size*.012));
      else if(parameter>0.){
        if(parameter==2.){
          float a=-spin/size+fract(seat.x*.0173+seat.z*.0291)*6.283,c=cos(a),s=sin(a);
          local.xy=vec2(c*local.x-s*local.y,s*local.x+c*local.y);
          n.xy=vec2(c*n.x-s*n.y,s*n.x+c*n.y);
        }
        float c=cos(upwind),s=sin(upwind);
        local.xz=vec2(c*local.x+s*local.z,c*local.z-s*local.x);
        n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);
      }else if(part2==62&&instanceMatrix[1].y>size*4.)local.xz*=max(1.,away*.00042/size);
    }
  #endif
  #ifdef USE_INSTANCING
    local=instanceMatrix*local;
    n=mat3(instanceMatrix)*n;
  #endif
  vec4 wp=modelMatrix*local;
  kind=int(pigment.a*255.+.5);
  if(kind==34){
    float h=max(0.,wp.y-uv.x);
    vec2 breeze=uv.y>0.?lawnWind:parameter<0.?vec2(.141,.047):vec2(0.);
    float wave=sin(displayTime*1.78+uv.y-h*1.34)+.36*sin(displayTime*3.18+wp.x*1.83+uv.y);
    wp.xz+=breeze*h*(.85+.31*wave)+vec2(breeze.y,-breeze.x)*.17*wave*h;
    wp.y+=min(h,1.)*length(breeze)*.074*wave;
  }
  if(kind==13 || kind==29){
    float sway=sin(time*1.47+wp.x*.71+wp.z*.48)+.45*sin(time*2.74-wp.z*.5);
    wp.xz+=(vec2(.012,.009)+gust*.0011)*sway*wind*uv.y;
  }
  if(snow>0.){
    if(kind==3&&wp.y>.05&&wp.y<.21)wp.y+=snow*.89;
    if(kind==4||kind==14||kind==23||kind==64)wp.y+=min(.032,snow*.25);
    if(kind==5||kind==28)wp.y+=snow*.32;
    if(kind==31)wp.y+=snow*uv.y;
  }
  // The opening: what the wave has not reached yet lies flat on the drawing board, then grows.
  if(draft.w>.5&&draft.w<1.5&&wp.y>.13){
    float up=clamp((draft.z-length(wp.xz-draft.xy))/(9.+draft.z*.22),0.,1.);
    wp.y=.13+(wp.y-.13)*up*(1.+.7*(1.-up)*up);
  }
  pos=wp.xyz;
  norm=normalize(mat3(modelMatrix)*n);
  tint=pigment.rgb;
  if(kind==4)tint=mix(tint,vec3(.75,.65,.41)*(.6+.8*tint.g),straw);
  #ifdef USE_INSTANCING_COLOR
    #ifdef FOREST
      if(kind!=26)tint*=instanceColor;
    #endif
  #endif
  coords=uv;
  param=parameter;
  shaded=shadeMatrix*vec4(pos+norm*shadeLift,1.);
  mirrored=puddleMatrix*wp;
  // Hair and spots are part of the animal, wherever it goes and however it moves.
  if(kind==56)mirrored=vec4(position,1.);
  gl_Position=projectionMatrix*viewMatrix*wp;
}
