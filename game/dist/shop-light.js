export const LOFT_FINISHES=new Set(['coffee','books','bakery','bar','fine','clothes','music','jewelry','shoes']);
export const PENDANT_LIGHTS=new Set(['coffee','bakery','books','fine','diner','jewelry','bar']);
export const lightHeight=style=>['clothes','salon','barber'].includes(style)?2.81:PENDANT_LIGHTS.has(style)?2.62:2.99;

// Both sides of each open bowl share a single translucent pass. The bright
// lines are the vertical window divisions reflected in its curved sides.
export const CRYSTAL_LIGHT = /* glsl */`
  vec3 V=normalize(roomEye-p), R=reflect(-V,N);
  float edge=pow(1.-min(1.,abs(dot(N,V))),3.);
  vec2 hit=p.xy+R.xy*(p.z/max(.08,-R.z));
  float pane=smoothstep(.02,.27,-R.z)*(1.-smoothstep(.81,1.1,abs(hit.y-1.46)));
  pane*=1.-smoothstep(.33,.5,abs(hit.x)/roomSize.x);
  float jamb=smoothstep(.75,.98,cos(hit.x*4.2));
  vec3 lamp=vec3(sign(p.x)*roomSize.x*.24,roomFinish.z,floor(p.z/3.)*3.+1.5);
  float glint=smoothstep(.95,.999,dot(R,normalize(lamp-p)));
  float window=pane*(1.-.93*jamb)*(1.-.72*uNycNight);
  outgoingLight=vec3(.57,.67,.7)*(.45+window)+vec3(1.,.77,.51)*glint*2.4;
  diffuseColor.a=clamp(.053+.52*edge+.43*window+.55*glint,.0,.86);
  // Flat display glazing reflects a broad area of the street. Keep
  // the reflected sky faint enough to see the food under the shelf lights.
  if(tile>12.5)diffuseColor.a=.029+.41*edge+.127*window+.26*glint;
`;

// Batched interiors have one independent lighting solution per shop. In
// particular, no extra Three lights are added to the whole city's shaders.
// Metres, +Z into the shop. Surface IDs follow the fixture batch in interiors.js.
export const SHOP_LIGHT = /* glsl */`
  vec3 V=normalize(roomEye-p);
  float w=roomSize.x, d=roomSize.y;
  float facing=abs(dot(N,V));
  float rough=.89, shine=.018;
  vec2 uv=abs(N.y)>.58 ? p.xz : vec2(abs(N.x)>.57?p.z:p.x,p.y);
  vec3 pigment=outgoingLight;
  bool floorSurface=N.y>.6 && p.y<.065;
  bool wallSurface=abs(N.y)<.12 && (abs(p.x)>w*.5-.021 || p.z>d-.021);
  bool overhead=p.y>3.02 && N.y<-.45;
  // Tile the surface scans in physical units with explicit gradients so each
  // mip level stays on the correct side of the material atlas.
  #ifdef PLATED_MEAL
  if(tile>16.5 && tile<22.5) {
    vec4 crumbs=crumbRelief(uNycNoise,p,tile-16.);
    pigment*=crumbColour(crumbs);
    N=normalize(N+.47*vec3(crumbs.z,crumbs.z*.523-crumbs.w*.86,crumbs.w));
    rough=tile>20.5?.37:.69;
    shine=tile>20.5?.27:.045;
    tile=0.;
  } else
  #endif
  if(tile>.5 && tile<4.5) {
    vec2 origin=tile<1.5?vec2(0.,.5):tile<2.5?vec2(.5,.5):tile<3.5?vec2(0.):vec2(.5,0.);
    vec2 coords=uv*(tile<1.5?vec2(.84,1.85):vec2(tile<2.5?1.05:tile<3.5?7.:2.5));
    vec2 wrapped=1.-abs(mod(coords,2.)-1.);
    vec3 fiber=textureGrad(surfaceAtlas,origin+.006+.488*wrapped,.488*dFdx(coords),.488*dFdy(coords)).rgb;
    float mean=tile<1.5?.64:tile<2.5?.67:tile<3.5?.52:.205;
    float detail=clamp(dot(fiber,vec3(.27,.63,.10))/mean,.42,1.65);
    pigment*=mix(1.,detail,tile<1.5?.91:.72);
    rough=tile<1.5?.47:tile<2.5?.49:.84;
    shine=tile<1.5?.065:tile<2.5?.052:.015;
    if(tile<1.5 && oakReady) {
      vec4 grain=texture2D(oakScan,uv.yx*vec2(.38,.46));
      pigment*=exp2((grain.r-.5)*2.65);
      rough=mix(.27,.68,grain.a);
      if(floorSurface)N=normalize(N+vec3(grain.b-.5,0.,grain.g-.5)*.17);
    }
  } else if(tile>4.5 && tile<6.5) {
    rough=tile<5.5?.29:.23;
    shine=tile<5.5?.47:.22;
  } else if(tile>7.5 && tile<9.5) {
    // Warm pastry case. Tiny pits in the crust break up broad highlights.
    vec4 grain=texture2D(uNycNoise,p.xz*3.17+p.y*vec2(.83,1.62));
    float toast=clamp(.16+.34*grain.r+.39*grain.g+.57*grain.b+.39*grain.a,.42,1.46);
    pigment*=mix(vec3(toast,toast*toast,toast*toast*toast),vec3(1.),tile<8.5?.78:.08);
    N=normalize(N+(grain.bga-.5)*(tile<8.5?.094:.38));
    rough=tile<8.5?.31:.74;
    shine=tile<8.5?.19:.02;
  } else if(tile>9.5 && tile<10.5){
    rough=.147;
    shine=.52;
  } else if(tile>13.5 && tile<14.5) {
    vec2 crosshatch=(p.xz+vec2(p.z,-p.x))*241.;
    vec2 ridges=cos(crosshatch);
    vec3 crumb=texture2D(uNycNoise,p.xz*5.1).rgb;
    float cuts=smoothstep(.59,.98,max(ridges.x,ridges.y)+.18*crumb.g);
    pigment*=mix(vec3(1.12,1.08,1.),vec3(.68,.44,.29),cuts)*(.73+.58*crumb.b);
    N=normalize(N+vec3(crumb.r-.5,0.,crumb.g-.5)*.224);
    rough=.47;shine=.095;
  } else if(tile>11.5 && tile<12.5) {
    vec4 grain=texture2D(uNycNoise,uv*3.7);
    pigment*=.74+.39*grain.g+.14*grain.b;
    N=normalize(N+(grain.agr-.5)*.083);
    rough=.35;shine=.145;
  } else if(tile>14.5) {
    rough=tile<15.5?.22:.088;
    shine=tile<15.5?.28:.46;
  } else if(tile>10.5){
    rough=.41;shine=.21;
    pigment*=.82+.32*texture2D(uNycNoise,uv*3.).g;
  }
  if(wallSurface){
    vec4 grain=texture2D(uNycNoise,uv*.44);
    pigment*=.80+.24*grain.b+.12*grain.a;
    bool masonry=roomFinish.x==1. || (abs(roomFinish.x)>1.5 && roomFinish.x*p.x>0.);
    if(masonry && p.y>1.17 && abs(N.x)>.75 && brickReady) {
      vec4 brick=texture2D(brickScan,uv*vec2(.42,-.82));
      float mortar=smoothstep(.56,.63,brick.r);
      pigment*=mix(vec3(.39,.195,.137),vec3(.47,.43,.385),mortar)*exp2(2.75*(brick.r-.46));
      N=normalize(N+vec3(.0,brick.b-.5,brick.g-.5)*.52);
    }
    if(p.y<1.14) {
      float flute=fract(uv.x*12.);
      float groove=1.-smoothstep(.013,.05+fwidth(uv.x)*10.,abs(flute-.5));
      pigment*=.72-.27*groove;
    }
  }
  // A soft rectangle of daylight falls in through the glazing. A broad
  // component reaches upward from the floor, even behind a counter.
  vec3 daylight=mix(vec3(1.12,1.24,1.41),vec3(.065,.103,.20),uNycNight);
  vec3 fromWindow=vec3(clamp(p.x,-w*.34,w*.34),1.61,-.72)-p;
  float aperture=1./(1.+.145*dot(fromWindow,fromWindow));
  float sideWall=w*.5-abs(p.x), backWall=d-p.z;
  float closest=min(sideWall,backWall);
  float corner=1.-.52*exp(-6.*max(.0,closest+min(p.y,3.1-p.y)));
  corner*=1.-.33*exp(-4.*max(0.,sideWall+backWall));
  float floorBounce=smoothstep(.0,.95,p.y);
  vec3 warm=mix(roomTint,vec3(1.,.73,.51),.49);
  vec3 light=warm*mix(.095,.21,floorBounce)*roomFinish.y;
  light+=daylight*aperture*(.33+.91*max(0.,dot(N,normalize(fromWindow))));
  for(int i=0;i<2;i++){
    float span=i==0?roomWindows.x:roomWindows.y;
    if(span>.5){
      float side=i==0?-1.:1.;
      vec3 fromSide=vec3(side*(.5*w+.43),1.52,clamp(p.z,.24,span-.24))-p;
      float attenuation=1./(1.+.244*dot(fromSide,fromSide));
      light+=daylight*attenuation*(.22+.75*max(0.,dot(N,normalize(fromSide))));
    }
  }
  vec3 spec=vec3(0.);
  vec3 sun=vec3(dot(uNycSunDir.xz,roomBasis.xy),uNycSunDir.y,-dot(uNycSunDir.xz,roomBasis.zw));
  sun.x-=roomSkew*sun.z;
  vec3 ray=normalize(sun);
  float nl=max(0.,dot(N,ray));
  if(nl>.0 && uNycNight<.97){
    float pass=shopSun(p,ray,.008);
    vec3 beam=pass*uNycKeyColor*(1.-.87*uNycNight);
    light+=beam*(.018+.208*nl);
    float lobe=max(0.,dot(N,normalize(ray+V)));
    spec+=beam*shine*pow(lobe,mix(192.,7.,rough*rough));
  }
  // Nearest two columns of fixtures. Blend longitudinal neighbours so
  // the pool is continuous as it passes between pendants.
  float row=(p.z-1.5)/3.;
  for(int j=0;j<2;j++) {
    float b=1.5+3.*(floor(row)+float(j));
    if(b<0. || b>d)continue;
    for(int i=0;i<2;i++) {
      vec3 lamp=vec3((float(i)*2.-1.)*w*.24,roomFinish.z,b)-p;
      float range=max(.05,dot(lamp,lamp));
      vec3 L=lamp*inversesqrt(range);
      float cone=smoothstep(.08,.96,L.y);
      // Aim each pair of boutique spots at the wall rail and the table.
      if(roomTrack){
        float aim=.875*L.y+abs(.48*L.x+.056*L.z*(2.*float(i)-1.));
        cone=.68*cone+.63*smoothstep(.79,.995,aim);
      }
      float power=(.16+1.46*cone*cone)/(1.+.52*range);
      float diffuse=clamp(.15+.85*dot(N,L),0.,1.);
      float falloff=1.-smoothstep(1.9,3.,abs(b-p.z));
      light+=warm*(1.55*power*diffuse+.088/(1.+.25*range))*falloff;
      float lobe=pow(max(.0,dot(N,normalize(V+L))),mix(158.,6.,rough*rough));
      spec+=warm*shine*lobe*power*(6.5-4.*rough)*falloff;
      if(overhead)light+=warm*(.72*exp(-range*3.)+.10*exp(-range));
    }
  }
  // Local light from the bottle shelves and the narrow brass picture lights.
  // The brightest spill stays attached to the lip even on skewed lots.
  vec3 haze=vec3(0.);
  if(venue< -1.5){
    // Two rows of wall shades, a shaded desk lamp and the lamp on the
    // communal table. The lamps move with their furniture on corner lots.
    vec3 gold=vec3(1.,.612,.291);
    for(int i=0;i<4;i++){
      vec4 src=fixtureLights[i];
      if(src.w<=0.)continue;
      vec3 off;
      if(i<2){
        float z=src.y+round((p.z-src.y)/src.w)*src.w;
        off=vec3(src.x,2.081,clamp(z,src.y,src.z))-p;
      }else off=src.xzy-p;
      float r2=max(.0001,dot(off,off));
      if(r2>2.5)continue;
      vec3 L=off*inversesqrt(r2);
      float shade=.28+.72*abs(L.y);
      float power=(1.-smoothstep(1.,2.5,r2))*shade*(i<2?2.8:src.w)/(1.+11.*r2);
      light+=gold*power*(.3+max(.0,dot(N,L)));
      spec+=gold*shine*power*pow(max(0.,dot(N,normalize(V+L))),mix(92.,8.,rough*rough));
    }
    float stepZ=d/max(1.,floor(d/4.1+.5));
    vec3 source=vec3(-p.x,2.58-p.y,(floor(p.z/stepZ)+.5)*stepZ-p.z);
    float d2=dot(source,source);
    float wattage=(1.-smoothstep(.326,.51,abs(source.z)/stepZ))/(1.+1.85*d2);
    vec3 L=source*inversesqrt(max(.0001,d2));
    light+=gold*wattage*(.61+max(.0,dot(N,L)));
    light+=gold*.81/(1.+17.*backWall*backWall+9.*(3.-p.y)*(3.-p.y));
    spec+=gold*shine*wattage*pow(max(.0,dot(N,normalize(L+V))),22.);
  }else if(venue<0.){
    // Indirect light from a concealed lip near the perimeter.
    float rise=3.032-p.y;
    float gap=min(sideWall,backWall);
    float bounce=1./(1.+17.*gap*gap+6.*rise*rise);
    light+=vec3(1.,.623,.282)*bounce*(overhead?2.031:1.675);
  }else if(venue>0.) {
    vec3 amber=vec3(1.,.57,.24);
    float strip=smoothstep(.7,1.2,p.y)*(1.-smoothstep(2.5,2.88,p.y));
    float side=sideWall-.17;
    float bay=fract((p.y-.89)*2.519);
    float display=(.53+.45*bay)*strip/(1.+10.*side*side);
    float uplight=1.-smoothstep(.01,.28,abs(2.76-p.y));
    vec3 source=venue>4.5?vec3(.76,.21,.84):amber;
    light+=source*display*(p.x<0.?1.94:.64)+source*uplight*.28;
    light+=warm*.43/(1.+4.6*backWall*backWall);
    if(overhead)light+=source*.32;
    if(venue>2.5){
      // Project a pair of soft-edged cones from each truss. Integrate a
      // short stretch of the view ray at closest approach to each beam,
      // including the depth of the surface that terminates it.
      bool blue=venue>4.5;
      float moving=step(3.5,venue);
      light*=mix(vec3(.94,.74,.73),vec3(.41,.34,.67),moving);
      float phase=uNycTime*.41;
      float eyeDist=length(roomEye-p);
      for(int j=0;j<4;j++){
        float z=1.5+float(j)*3.;
        if(z>d-.23)break;
        for(int i=0;i<2;i++){
          float dir=2.*float(i)-1.;
          vec3 tint=blue?(i==0?vec3(.057,.671,1.):vec3(.99,.056,.53)):
            (i==0?vec3(1.,.37,.062):vec3(.96,.093,.227));
          vec3 origin=vec3(dir*.24*w,2.631,z);
          float t=phase+z*.861+dir;
          vec3 beam=normalize(vec3(-dir*(.464+sin(t)*.348*moving),-1.,.469*cos(t*1.34)*moving));
          vec3 rel=p-origin;
          float u=dot(beam,rel);
          float delta=length(rel-u*beam)/(.14+max(u,0.)*.39);
          float cone=(1.-smoothstep(.32,1.1,delta))*smoothstep(.0,.19,u);
          float face=max(0.,dot(N,-normalize(rel)));
          float gloss=pow(max(.0,dot(N,normalize(V-normalize(rel)))),mix(42.,7.,rough));
          float falloff=cone/(1.+u*u*.28);
          light+=tint*(.17+.83*face)*falloff*(1.29+4.41*moving);
          spec+=tint*shine*gloss*falloff*5.;
          if(moving>.5){
            vec3 rayPerp=V-beam*dot(V,beam);
            float along=clamp(-dot(rel,rayPerp)/max(.012,dot(rayPerp,rayPerp)),0.,eyeDist);
            vec3 q=rel+V*along;
            float v=dot(beam,q),width=.066+.179*max(0.,v);
            float hazeCone=1.-smoothstep(.21*width,width,length(q-beam*v));
            float soft=smoothstep(.0,.15,v)*(1.-smoothstep(1.2,3.8,v));
            haze+=tint*(.086*hazeCone*soft*min(1.,eyeDist));
          }
        }
      }
    }
  }
  if(venue> -1.5 && fixtureLights[0].w!=0. && p.y>.41 && p.y<1.76){
    for(int i=0;i<4;i++){
      vec4 strip=fixtureLights[i];
      if(strip.w==0.)break;
      vec3 gap=strip.xzy-p;
      if(gap.y<-.14 || gap.y>.68)continue;
      vec3 span=strip.w>0.?vec3(0.,0.,strip.w):vec3(-strip.w,0.,0.);
      vec3 source=gap-clamp(gap,-span,span);
      float r2=dot(source,source);
      if(r2>.49)continue;
      vec3 L=source*inversesqrt(max(.0001,r2));
      float bright=(1.-smoothstep(.16,.49,r2))*(.19+.81*max(0.,L.y))/(1.+12.*r2);
      float gloss=pow(max(0.,dot(N,normalize(L+V))),mix(126.,7.,rough*rough));
      light+=warm*bright*(.39+1.17*max(0.,dot(N,L)));
      spec+=warm*bright*shine*gloss*2.47;
    }
  }
  if(taskLamps.y>0. && p.x<3.1-.5*w) {
    float station=taskLamps.x+taskLamps.w*floor((p.z-taskLamps.x)/taskLamps.w+.5);
    float centre=clamp(station,taskLamps.x,taskLamps.y);
    vec3 lamp=vec3(.193-.5*w,clamp(p.y,1.46,1.97),centre+sign(p.z-centre)*(taskLamps.z+.13))-p;
    float power=(1.-smoothstep(2.15,2.9,sideWall))/(.65+3.65*dot(lamp,lamp));
    vec3 L=normalize(lamp);
    light+=warm*power*(.19+.75*max(0.,dot(L,N)));
    spec+=vec3(1.,.83,.56)*shine*power*pow(max(0.,dot(N,normalize(L+V))),62.);
    float along=length(vec2(1.32*(sideWall-.156),p.y-2.67));
    light+=vec3(.68,.43,.19)*exp(-along*3.1);
  }
  // Wall washers and timber rails at the junctions with the ceiling.
  float wallLight=exp(-abs(closest)*1.8)*smoothstep(.35,2.78,p.y);
  float scallop=.5+.5*cos(2.0944*(sideWall<backWall?p.z-1.5:p.x));
  light+=warm*(.09+.61*scallop*scallop)*wallLight;
  if(overhead) {
    vec2 panel=abs(fract(p.xz/vec2(.61,1.22))-.5);
    float joint=smoothstep(.475,.498,max(panel.x,panel.y));
    pigment*=roomFinish.w*(1.-.14*joint);
  }
  if(floorSurface || tile>4.5){
    // Rough reflection of the actual window opening, with a darker door
    // jamb. Suppress the grazing singularity for a level sightline.
    vec3 R=reflect(-V,N);
    float t=p.z/max(.03,-R.z);
    vec2 hit=p.xy+R.xy*t;
    float edge=min(w*.5-.15-abs(hit.x),.87-abs(hit.y-1.48));
    float gap=abs(abs(hit.x)-.6);
    float window=smoothstep(-.38,.24,edge)*smoothstep(.0,.12,gap)*smoothstep(.0,.16,-R.z);
    float returnLength=R.x<0.?roomWindows.x:roomWindows.y;
    if(returnLength>.5){
      vec2 at=p.zy+R.zy*((.5*w-sign(R.x)*p.x)/max(.04,abs(R.x)));
      float border=min(min(at.x-.22,returnLength-.22-at.x),.793-abs(at.y-1.46));
      float pane=smoothstep(-.19,.18,border)*smoothstep(.0,.145,abs(at.x-returnLength*.5));
      window=max(window,pane*smoothstep(.0,.27,abs(R.x)));
    }
    spec+=daylight*window*(.042+.28*pow(1.-facing,4.))*(1.-rough);
    if((tile>4.5 && tile<6.5)||tile>14.5){
      // Hard sources stay legible on a chrome curve. Project the ceiling
      // tracks and the tall storefront panes into the reflection vector.
      float metal=1.-step(5.5,tile);
      vec2 overheadHit=p.xz+R.xz*(max(0.,2.95-p.y)/max(.03,R.y));
      vec2 segment=vec2(abs(overheadHit.x)-.24*w,mod(overheadHit.y,3.)-1.5);
      float ceilingLamp=(1.-smoothstep(.045,.25,length(segment)))*smoothstep(.0,.15,R.y);
      float horizon=mix(.17,.72,smoothstep(-.31,.18,R.y));
      horizon*=1.-.73*smoothstep(.38,.65,abs(R.y));
      float gleam=smoothstep(.76,.975,cos(9.5*R.y))*.49;
      vec3 source=daylight*window*(.67-.46*smoothstep(.71,.95,cos(hit.x*6.)));
      source+=warm*(ceilingLamp*2.14+.55*horizon+.61*gleam);
      if(tile>14.5){
        // Clearcoat reflects the long fluorescent tubes and slim mullions.
        float strip=(1.-smoothstep(.045,.12,abs(segment.x)))*(1.-smoothstep(.61,.78,abs(segment.y)));
        source+=warm*strip*2.24*smoothstep(.03,.25,R.y);
        source+=daylight*window*(.48+.39*step(0.,cos(hit.x*4.1)));
        float clearF=.094+.56*pow(1.-facing,4.);
        spec+=source*clearF*(tile>15.5?1.25:.84);
      }
      if(metal>.5){
        // A satin surface picks up broad neutral bounce from the room,
        // with dark bands either side of the reflected worktop edge.
        float lined=.5+.5*cos(6.2831853*R.y+.29);
        float band=smoothstep(.59,.98,lined);
        float bounce=.16+.34*band+.24*smoothstep(.31,.79,R.y);
        vec3 sky=mix(vec3(.93,1.,1.11),vec3(.64,.71,.86),uNycNight);
        vec3 rail=sky*smoothstep(.91,.996,cos(hit.x*6.))*window;
        source=sky*bounce*(.38+.62*abs(R.x))+.68*source+rail*.7;
      }
      pigment*=mix(1.,.42,metal);
      spec+=source*mix(vec3(.067),pigment*1.94,metal);
    }
  }
  // The diffuse sky and broad ceiling sources cannot reach into every
  // recess. Sample three widening cones above the receiver. Keep level
  // zero for the narrower direct sun beam that passes through the glass.
  if(!overhead && p.y<2.48){
    vec3 scale=vec3(1./roomSize,.4);
    vec3 centre=vec3(.5,0.,0.)+p.xzy*scale;
    vec3 facingOut=N.xzy*scale;
    vec3 up=vec3(0.,0.,.4);
    float nearCover=textureLod(roomBlockers,centre+.113*facingOut+.044*up,.82).r;
    float midCover=textureLod(roomBlockers,centre+.214*facingOut+.212*up,1.73).r;
    float skyCover=textureLod(roomBlockers,centre+.317*facingOut+.493*up,2.52).r;
    float blocked=.46*nearCover+.46*midCover+.44*skyCover;
    // The collision proxy can fully enclose smaller pieces such as
    // merchandise in an open cabinet. Keep their display light.
    float cavity=(1.-smoothstep(2.06,2.48,p.y))*min(.61,blocked);
    if(!floorSurface && !wallSurface)cavity*=1.-.69*smoothstep(.75,.98,nearCover);
    light*=vec3(1.)-cavity*vec3(.91,.965,1.);
    spec*=1.-cavity;
  }
  // Furniture cuts off some of the light from the lamps even at night.
  // Use two different heights so a stool and a table cast distinct pools.
  if(floorSurface){
    vec2 plan=vec2(.5,0.)+p.xz/roomSize;
    float shade=textureLod(roomBlockers,vec3(plan,.29),0.).r;
    shade=max(shade,textureLod(roomBlockers,vec3(plan,.16),0.).r);
    light*=1.-.21*shade;
    spec*=1.-.51*shade;
  }
  // The rear stair is outside the bar's light probes. Warm wall
  // washers on the flights and a cooler strip at the turn remain
  // visible from both levels, even at closing time.
  if(venue>0. && p.z>d+.075) {
    float run=p.z-d;
    float washer=.5+.5*cos((run-2.1)*6.98);
    float rail=smoothstep(2.8,5.5,run);
    vec3 stairLamp=mix(vec3(1.32,.79,.48),vec3(.54,.73,1.21),rail);
    corner=.86;
    light=stairLamp*(.91+.36*washer+.54*max(N.y,0.)+.24*max(-N.z,0.));
  }
  outgoingLight=(pigment*light*corner+spec)*mix(1.,.75,uNycNight);
  if (floorSurface && uNycContactRect.z>0.) {
    vec3 toPoint=p-roomEye;
    vec2 world=cameraPosition.xz+roomBasis.xy*(toPoint.x+roomSkew*toPoint.z)-roomBasis.zw*toPoint.z;
    vec2 contactUV=(world-uNycContactRect.xy)*uNycContactRect.z;
    if(all(greaterThan(contactUV,vec2(.0))) && all(lessThan(contactUV,vec2(1.)))) {
      vec2 stamp=textureLod(uNycContact,contactUV,0.).rg;
      float level=uNycContactRect.w+(stamp.g/max(stamp.r,.05)-.5)*24.;
      outgoingLight*=1.-stamp.r*(1.-smoothstep(.3,.86,abs(cameraPosition.y+toPoint.y-level)));
    }
  }
  if(tile>6.5 && tile<7.5)outgoingLight=pigment*mix(3.5,1.65,uNycNight);
  if(tile>7.5 && tile<9.5)outgoingLight=outgoingLight*.73+pigment*vec3(.4,.29,.18)*(.68+.52*N.y);
  if(tile>9.5 && tile<10.5) {
    // Bottles reflect the long bright strips under the shelf above them.
    vec3 R=reflect(-V,N);
    float glint=smoothstep(.973,1.,cos(5.7*R.x+3.1*R.z));
    float rim=pow(1.-facing,2.);
    outgoingLight=outgoingLight*.71+vec3(1.,.84,.63)*(.009+glint*.154)*(.31+rim);
    outgoingLight+=pigment*vec3(.54,.44,.32)*(.53+.47*facing);
  }
  outgoingLight+=haze;
`;
