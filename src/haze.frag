// Shared by the world, water and sky shaders so distant objects fade into
// exactly the sky behind them. After Strada's fogTint (see STRADA.md).
uniform float sunlit;
uniform float sunGate;
uniform float golden;
vec3 towardSun(vec3 ray,vec3 sun,float clouds){
  if(sunlit<.5)return vec3(0.);
  float k=max(0.,dot(ray,sun));
  vec3 day=vec3(.066,.052,.032)*k*k*k*k,late=vec3(.135,-.075,-.27)*k*k*k;
  return mix(day,late,golden)*sunGate*(1.-clouds);
}
