#include <skinning_pars_vertex>
attribute vec4 pigment;
attribute float parameter;
uniform float curve;
varying vec3 pos;
varying vec3 localPos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;
flat varying float param;
void main(){
  vec4 local=vec4(position,1.);
  vec3 n=normal;
  #ifdef USE_SKINNING
    mat4 part=bindMatrixInverse*getBoneMatrix(skinIndex.x)*bindMatrix;
    local=part*local;
    n=mat3(part)*n;
  #endif
  vec4 wp=modelMatrix*local;
  kind=int(pigment.a*255.+.5);
  if(kind==42||kind==43){
    float dx=max(0.,abs(wp.x)-11.);
    wp.z+=curve*dx*dx*.013;
  }
  pos=wp.xyz;
  localPos=local.xyz;
  norm=normalize(mat3(modelMatrix)*n);
  tint=pigment.rgb;
  coords=uv;
  param=parameter;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
