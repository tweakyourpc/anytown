#include <skinning_pars_vertex>
attribute vec4 pigment;
attribute float parameter;
uniform float time;
uniform float wind;
uniform mat4 shadeMatrix;
uniform mat4 puddleMatrix;
varying vec3 pos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;
flat varying float param;
varying vec4 shaded;
varying vec4 mirrored;
void main(){
  vec4 local=vec4(position,1.);
  vec3 n=normal;
  #ifdef USE_SKINNING
    mat4 part=bindMatrixInverse*getBoneMatrix(skinIndex.x)*bindMatrix;
    local=part*local;
    n=mat3(part)*n;
  #endif
  #ifdef USE_INSTANCING
    local=instanceMatrix*local;
    n=mat3(instanceMatrix)*n;
  #endif
  vec4 wp=modelMatrix*local;
  kind=int(pigment.a*255.+.5);
  if(kind==13 || kind==29){
    float gust=sin(time*1.47+wp.x*.71+wp.z*.48)+.45*sin(time*2.74-wp.z*.5);
    wp.xz+=vec2(.024,.012)*gust*wind*uv.y;
  }
  pos=wp.xyz;
  norm=normalize(mat3(modelMatrix)*n);
  tint=pigment.rgb;
  coords=uv;
  param=parameter;
  shaded=shadeMatrix*vec4(pos+norm*.044,1.);
  mirrored=puddleMatrix*wp;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
