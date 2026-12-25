uniform sampler2D signs;
uniform sampler2D grain;
uniform float daylight;
uniform vec3 accent;
uniform float clock;
uniform float motion;
uniform float curve;
uniform float blink;
uniform vec2 trainX;
uniform float stationX;
varying vec3 pos;
varying vec3 localPos;
varying vec3 norm;
varying vec3 tint;
varying vec2 coords;
flat varying int kind;
flat varying float param;
float sat(float f){return clamp(f,0.,1.);}
float seam(float a,float w){return smoothstep(w,w+max(.002,fwidth(a)),abs(fract(a+.5)-.5));}
void main(){
  vec3 n=normalize(norm);
  if(!gl_FrontFacing)n=-n;
  vec3 v=normalize(cameraPosition-pos);
  float dist=distance(pos,cameraPosition);
  float h=pos.y+9.205;
  float d=-pos.z;
  float x=pos.x-stationX;
  float station=1.-smoothstep(36.,46.,abs(x));
  float outdoors=smoothstep(-2.5,.2,pos.y)*(1.-smoothstep(5.9,8.4,d));
  float edge=abs(d-23.6);
  float wall=smoothstep(7.,12.,edge);
  float arch=sin(atan(pos.y+7.,d-23.6)*4.);
  float pool=.5+.5*cos(x*1.0472);
  vec2 st=abs(n.y)>.65?localPos.xz:abs(n.z)>.65?localPos.xy:localPos.zy;
  vec4 g=texture2D(grain,st*.24);
  float grit=(g.b-.5)*.34+(g.r-.5)*.094;
  float reach=max(0.,abs(pos.x-(d<23.6?trainX.y:trainX.x))-29.5);
  float train=1.-smoothstep(0.,4.,reach);
  vec3 color=tint;
  vec3 light=vec3(.75,.73,.70)+vec3(.18,.15,.118)*n.y+.045*n.x;
  light+=vec3(.205,.172,.135)*pool+vec3(.048,.05,.075)*n.z;
  light+=vec3(.23,.219,.169)*wall*smoothstep(.1,6.,h);
  light*=mix(.8,1.,smoothstep(.0,1.4,h));
  light=mix(light,vec3(.57,.62,.72)*(.52+.15*n.y)+daylight*vec3(.71,.67,.61)*(.78+n.y*.29),outdoors);
  float fres=pow(1.-abs(dot(v,n)),3.);
  vec3 R=reflect(-v,n);
  vec3 env=mix(vec3(.14,.17,.20),vec3(.74,.81,.87),sat(R.y*.6+.4));
  float streak=pow(max(0.,1.-abs(R.y-.58)),19.);
  if(kind==11){
    color=texture2D(signs,coords).rgb*(1.+param);
  }else if(kind==12||kind==43){
    color*=param;
  }else if(kind==36){
    // Small terracotta pavers. Offset the second lattice by half a cell.
    vec2 tile=st*4.4;
    vec2 unit=vec2(1.,1.73205);
    vec2 a=mod(tile,unit)-unit*.5;
    vec2 b=mod(tile-unit*.5,unit)-unit*.5;
    vec2 p=dot(a,a)<dot(b,b)?a:b;
    vec2 absP=abs(p);
    float line=max(absP.x,dot(absP,vec2(.5,.866)));
    float mortar=smoothstep(.457,.47+min(.2,fwidth(line)),line);
    color*=.93+grit+texture2D(grain,(tile-p)*.017).g*.14;
    color=mix(color,vec3(.22,.165,.138),.62*mortar);
    color*=light;
    color+=vec3(.23,.21,.165)*(.09+fres)*(.6+.4*pool);
    color*=1.-.42*(1.-smoothstep(1.81,2.51,abs(x)))*(1.-smoothstep(25.6,26.46,d));
    color+=vec3(.175,.18,.16)*train*smoothstep(5.1,7.6,edge);
  }else if(kind==37||kind==47){
    vec2 t=st*vec2(.55,.94);
    if(kind==47)t=st*vec2(2.,4.);
    float mortar=seam(t.x,.004)*seam(t.y,.008);
    color*=light*(.95+grit+.082*mortar);
    color*=.9+.1*mortar;
    if(kind==47)color+=env*streak*.11;
  }else if(kind==50){
    // White wall tile laid in courses, with dark grout and a glazed shine.
    vec2 t=st*vec2(4.8,9.6);
    t.x+=.5*mod(floor(t.y),2.);
    float grout=seam(t.x,.02)*seam(t.y,.035),far=smoothstep(7.,20.,dist);
    float each=texture2D(grain,floor(t)*.037).g-.5;
    color*=light*(1.+each*.13+grit*.35);
    color*=mix(.62,1.,mix(grout,.93,far));
    color*=.8+.2*smoothstep(-.2,1.3,h);
    color+=env*(streak*.12+fres*.1);
  }else if(kind==51){
    // Mosaic in the station's colour, or the same colour as column paint.
    vec2 t=st*15.;
    float grout=mix(seam(t.x,.05)*seam(t.y,.05),1.,max(param,smoothstep(5.,14.,dist)));
    float each=(texture2D(grain,floor(t)*.043).g-.5)*(1.-param);
    color=accent*light*(1.+each*.75+grit*.3)*mix(.6,1.,grout)*1.1;
    color+=env*(.05+streak*.12+fres*.12);
  }else if(kind==38){
    // Brushed silver train skin under the station and tunnel lights.
    float stripe=sin(st.y*164.)*.038;
    float bright=station*(.51+.12*pool)+.095;
    color=mix(color*bright,env*bright,.23+fres*.54)+streak*.22;
    color+=stripe+grit*.28;
  }else if(kind==39){
    vec2 p=fract(st*18.)-.5;
    float bevel=1.-smoothstep(.24,.31+fwidth(p.x),length(p));
    color*=light*(1.+bevel*(p.y*1.13-.12)+grit*.4);
  }else if(kind==40){
    color*=1.+blink*(.52+.52*cos(clock*6.3));
  }else if(kind==41){
    float stripe=pow(sat(.98-abs(R.y-.24)),32.);
    color=vec3(.31,.42,.52)+stripe*.7+env*fres*.2;
    gl_FragColor=vec4(color,.074+fres*.26+stripe*.16);
    return;
  }else if(kind==42){
    float falloff=.36+.64*pow(.5+.5*cos(localPos.x*.52),2.);
    color*=vec3(.45,.54,.63)*(falloff+.08*n.y+grit);
    color+=.07*train*sat(n.y);
  }else if(kind==44){
    color*=.32+grit+.31*pool;
  }else if(kind==45||kind==46){
    float shine=.78+.16*n.y+.09*n.z+.04*n.x;
    float flare=pow(sat(.98-abs(R.z-.4)),16.);
    color*=vec3(.98,1.015,1.054)*(shine+grit*(kind==46?.26:.53));
    color+=vec3(.12,.138,.16)*fres+.05*flare;
    if(kind==46)color+=.065*station;
  }else if(kind==48){
    color*=vec3(.76,.729,.69)*(.72+.24*pool+.13*arch+grit*.44);
    color+=vec3(.25,.21,.16)*smoothstep(5.,11.,edge);
  }else if(kind==49){
    color*=1.-.61*(1.-smoothstep(.12,.5,length(coords-.5)));
    color*=light;
  }else if(kind==7){
    color=mix(color*(.83+.14*n.y),env,.25+.45*fres)+streak*.32;
  }else{
    color*=light*(1.+grit*.32);
  }
  float fog=1.-exp(-max(0.,dist-8.)*(.006+.008*motion));
  fog+=smoothstep(56.,118.,dist)*.7;
  vec3 haze=mix(vec3(.012,.018,.029),vec3(.088,.084,.083),station);
  gl_FragColor=vec4(mix(color,haze,sat(fog)),1.);
}
