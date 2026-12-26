attribute float under;
varying vec3 pos;
varying vec3 norm;
varying vec2 spot;
uniform vec2 middle;
uniform float reach;
void main(){
  vec4 wp=modelMatrix*vec4(position,1.);
  pos=wp.xyz;norm=normal;
  // Walls take the colour of their own roof, not of the lawn beside them.
  spot=(wp.xz-norm.xz*step(abs(norm.y),.02)*3.-middle)/reach*.5+.5;
  wp.y-=under;
  gl_Position=projectionMatrix*viewMatrix*wp;
}
