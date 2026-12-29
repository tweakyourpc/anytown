uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 sunDir;
uniform vec3 lightDir;
uniform vec3 moonDir;
uniform float phase;
uniform float daylight;
uniform float dusk;
uniform float evening;
uniform float cloud;
uniform float time;
uniform sampler2D grain;
varying vec3 ray;
void main(){
  vec3 d=normalize(ray);
  float h=max(.0001,d.y);
  float sa=clamp(dot(d,sunDir),0.,1.);
  vec3 sky=mix(horizon,zenith,clamp(pow(h,.61)*1.37,0.,1.));
  sky+=vec3(1.,.465,.19)*dusk*pow(sa,6.)*.69;
  sky+=vec3(1.,.77,.46)*daylight*(.49*pow(sa,181.)+.21*pow(sa,26.));
  if(sa>.99983)sky=vec3(1.83,1.57,1.26);
  float moon=dot(d,moonDir);
  vec3 radial=(d-moonDir*moon)/.018;
  if(moon>.999838){
    float z=sqrt(max(0.,1.-dot(radial,radial)));
    float light=smoothstep(-.054,.052,dot(normalize(radial-z*moonDir),sunDir));
    // By day the bright air hides the dark part of the moon.
    sky=mix(sky,vec3(.074,.096,.154)+light*vec3(1.064,1.036,.954),(1.-daylight*.69)*mix(1.,light,daylight));
  }
  sky+=vec3(.31,.46,.59)*phase*pow(max(0.,moon),480.)*(1.-daylight);
  vec2 coord=d.xz/(h+.121)*.123+vec2(time*.00054,0.);
  float c=texture2D(grain,coord).b;
  c+=.34*texture2D(grain,coord*2.4+.1).b;
  c=smoothstep(.744-.4*cloud,.967-.27*cloud,c);
  vec3 cloudCol=mix(zenith+.065,vec3(.962,.957,.91),daylight);
  cloudCol+=vec3(.38,.142,.063)*dusk*(.6+.4*sa);
  sky=mix(sky,cloudCol,c*smoothstep(.0,.18,h)*(.55+.35*cloud));
  if(evening>0.){
    vec3 amber=mix(vec3(.83,.345,.18),vec3(1.,.772,.374),pow(sa,6.));
    vec3 rose=mix(amber,vec3(.565,.319,.484),smoothstep(.02,.24,h));
    vec3 afterglow=mix(rose,zenith,smoothstep(.17,.64,h));
    float wisps=texture2D(grain,d.xz/vec2(.4,1.)/(h+.12)*.054).b;
    afterglow+=vec3(.19,.132,.097)*smoothstep(.47,.71,wisps)*smoothstep(.0,.19,h);
    sky=mix(sky,afterglow,evening*.95);
    sky+=evening*vec3(1.,.65,.205)*(.29*pow(sa,64.)+.36*pow(sa,470.));
    sky+=vec3(1.,.91,.58)*smoothstep(.99973,.99982,sa)*evening;
  }
  vec3 veil=towardSun(d,lightDir,cloud)*daylight;
  sky+=veil*exp(-4.2*max(0.,d.y));
  if(d.y<0.)sky=mix(sky,horizon+veil,smoothstep(0.,.032,-d.y));
  gl_FragColor=vec4(sky,1.);
}
