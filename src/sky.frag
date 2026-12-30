uniform vec3 zenith;
uniform vec3 horizon;
uniform vec3 sunDir;
uniform vec3 lightDir;
uniform vec3 moonDir;
uniform float phase;
uniform float moonSize;
uniform float hidden;
uniform float glasses;
uniform vec4 umbra;
uniform float daylight;
uniform float dusk;
uniform float evening;
uniform float cloud;
uniform vec4 boltGlow;
uniform float boltHeat;
uniform float gloom;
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
  float moon=dot(d,moonDir);
  vec3 radial=(d-moonDir*moon)/moonSize;
  bool behind=moon>0.&&dot(radial,radial)<1.;
  // While the moon covers the sun: sunset all around, and the crown of fire at the end.
  if(hidden>0.){
    sky+=hidden*vec3(.62,.29,.1)*exp(-9.*h);
    vec3 away=d-sunDir*dot(d,sunDir);
    float r=length(away)/.01844;
    if(r<9.&&dot(d,sunDir)>0.&&!behind){
      float a=atan(away.y,away.x*sunDir.z-away.z*sunDir.x);
      float rays=.62+.38*sin(a*2.+.7)*sin(a*3.-1.1)+.13*sin(a*11.)+.1*sin(a*23.+r);
      sky+=hidden*vec3(.93,.95,1.)*(1.1*exp(-3.1*(r-.96))+.42*rays*exp(-.95*max(0.,r-1.)));
    }
  }
  if(sa>.99983&&!behind)sky=vec3(1.83,1.57,1.26);
  if(behind){
    float z=sqrt(max(0.,1.-dot(radial,radial)));
    float light=smoothstep(-.054,.052,dot(normalize(radial-z*moonDir),sunDir));
    vec3 lunar=vec3(1.064,1.036,.954);
    // The shadow of the Earth takes a bite, and what is inside glows like a coal.
    if(umbra.w>0.){
      float deep=length(radial-umbra.xyz)/umbra.w;
      lunar*=mix(vec3(.43,.135,.05)*(.35+.8*deep*deep),vec3(1.),smoothstep(.95,1.03,deep));
    }
    // By day the bright air hides the dark part of the moon.
    sky=mix(sky,vec3(.074,.096,.154)*(1.-.8*hidden)+light*lunar,(1.-daylight*.69)*mix(1.,light,daylight)*max(hidden,1.-smoothstep(.6,.95,cloud)));
  }
  sky+=vec3(.31,.46,.59)*phase*pow(max(0.,moon),480.)*(1.-daylight);
  vec2 coord=d.xz/(h+.121)*.123+vec2(time*.00054,0.);
  float c=texture2D(grain,coord).b;
  c+=.34*texture2D(grain,coord*2.4+.1).b;
  c=smoothstep(.744-.4*cloud,.967-.27*cloud,c);
  vec3 cloudCol=mix(zenith+.065,mix(vec3(.962,.957,.91),vec3(.27,.31,.365),gloom),daylight);
  cloudCol+=vec3(.38,.142,.063)*dusk*(.6+.4*sa);
  // Ragged darker lumps hang below a thunderhead.
  cloudCol*=1.-.45*gloom*daylight*smoothstep(.35,.75,texture2D(grain,coord*1.3+.6).b);
  sky=mix(sky,cloudCol,c*smoothstep(.0,.18,h)*(.55+.35*cloud));
  // Lightning shines through the clouds around it. Thick parts stay dark.
  if(boltGlow.w>.002){
    float by=max(0.,dot(d,normalize(boltGlow.xyz)));
    float lumps=smoothstep(.2,.8,texture2D(grain,coord*1.9+.37).b);
    if(boltHeat>.5){
      // Far storm: the heads of its clouds stand low over the horizon, and miles of air take the blue out.
      float head=.085+.05*texture2D(grain,vec2(atan(d.x,d.z)*.55,.3)).b,lit=pow(by,60.)*(.55+.8*lumps);
      sky+=vec3(1.,.66,.42)*boltGlow.w*(1.-daylight)*lit*exp(-h/head)*1.15;
    }else sky+=vec3(.6,.68,1.)*boltGlow.w*(1.-.45*daylight)*(.1+(.22+.95*lumps)*(.46*pow(by,6.)+.34*pow(by,34.)))*smoothstep(-.02,.09,h);
  }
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
  vec3 veil=towardSun(d,lightDir,cloud)*daylight*(1.-.8*gloom);
  sky+=veil*exp(-4.2*max(0.,d.y));
  if(d.y<0.)sky=mix(sky,horizon+veil,smoothstep(0.,.032,-d.y));
  // Eclipse glasses let nothing through but the sun itself.
  if(glasses>0.)sky=mix(sky,sa>.99983&&!behind?vec3(1.5,.62,.13):vec3(.012,.012,.016),glasses);
  gl_FragColor=vec4(sky,1.);
}
