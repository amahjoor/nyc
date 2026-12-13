// Both axes of flag are in slabs. Sizes inside the pattern are metres,
// so a crack in a five-foot flag and one in a smaller plaza stone match.
export const SLAB_WEAR = /* glsl */`
  vec2 tile = floor(flag);
  vec2 local = (fract(flag)-.5)*module;
  vec2 edge = module*.5 - abs(local);
  float lip = min(edge.x,edge.y);
  vec2 chips = texture2D(uNycNoise, w*.165).gb-.5;
  vec4 grit = texture2D(uNycNoise,w*.88+vec2(.06,.41));
  float scuff = texture2D(uNycNoise,w*.019).g;
  float old = smoothstep(.32,.68,scuff*.76+.24*(1.-slab));
  float fringe = 1.-smoothstep(.0,.108+size,lip + .044*chips.y);
  concrete *= (1.-old*vec3(.24,.255,.269))*(1.-.24*fringe*(.34+old));
  float fleck = smoothstep(.71,.86,grit.b+.12*grit.g);
  concrete *= 1.-.47*fleck*close*(.48+old);
  if (kind < .5 && size < .09) {
    vec2 luck = nycHash22(tile+11.);
    float aa=max(.001,size*.56);
    float detail=1.-smoothstep(.025,.085,size);
    // Hairlines split older individual slabs. Some end at a small
    // broken-off corner, with exposed aggregate along the two lips.
    if(luck.y<.12+.27*old) {
      float turn=step(.48,luck.x);
      vec2 m=local*vec2(1.-2.*turn,1.);
      float shear=.38+luck.y*2.8;
      float split=m.x+shear*m.y-module*(.19+.62*fract(2.*luck.x));
      split+=.18*chips.x+.054*chips.y+.016*(grit.g-.5);
      float seam=abs(split);
      float hollow=1.-smoothstep(.003+aa,.012+aa,seam);
      float dark=1.-smoothstep(.004,.042+aa,seam+.025*(grit.g-.5));
      concrete*=1.-detail*(.56*hollow+.21*dark)*(.65+.4*old);
      roughnessFactor+=.14*detail*dark;
    }
    // Dried spills and old chewing gum collect in patches.
    vec2 cell=floor(w*2.8), dotCell=nycHash22(cell+5.);
    vec2 crumb=(fract(w*2.8)-.2-.6*dotCell)/2.8;
    float dark=step(.76,dotCell.x+.16*old);
    float gum=1.-smoothstep(.006,.011+aa,length(crumb)+.012*(grit.b-.5)-.013*dotCell.y);
    float mark=1.-smoothstep(.04,.18+aa,length(crumb)+.12*chips.x);
    concrete*=1.-detail*dark*(.54*gum+.115*mark);
    // Small iron service caps, sometimes with a faded painted locator.
    if(luck.y>.968) {
      vec2 m=local+vec2(.37*(2.*luck.x-1.),-.26);
      float r=length(m);
      float cap=(1.-smoothstep(.126-aa,.132+aa,r))*detail;
      float gap=1.-smoothstep(.004,.009+aa,abs(r-.102));
      float notch=1.-smoothstep(.007,.011+aa,length(vec2(abs(m.x)-.075,m.y)));
      float ridge=step(.68,fract(38.*(m.x+m.y)))*(1.-smoothstep(.004,.019,size));
      vec3 iron=vec3(.057,.049,.042)*(.69+.52*grit.g+.6*ridge)*(1.-.87*max(notch,gap));
      concrete=mix(concrete,iron,cap);
      roughnessFactor=mix(roughnessFactor,.45+.13*grit.b,cap);
      metalnessFactor=.58*cap;
      float dye=length(vec2(m.x*.93,m.y));
      float ring=1.-smoothstep(.007,.028+aa,abs(dye-.195+.022*chips.x));
      concrete=mix(concrete,vec3(.61,.18,.045),ring*detail*smoothstep(.37,.78,grit.g)*step(.45,luck.x));
    }
  }
`;

// The first component runs continuously around the perimeter in metres,
// the second goes from 0 at the foot to 1 at the edge and 2 at the heel.
export const KERB_WEAR = /* glsl */`
  vec2 uv = vPaving.xy;
  float edge = abs(uv.y-1.)*.19;
  speck = texture2D(uNycNoise,vec2(uv.x,uv.y*.19)*2.1).b;
  float wear = texture2D(uNycNoise,vec2(uv.x,uv.y*.19)*.27).g;
  float course=(uv.x+.022*(wear-.5))/1.76;
  float variation=nycHash12(vec2(floor(course),1.));
  float distanceToJoint=abs(fract(course+.5)-.5)*1.76;
  float groove=1.-smoothstep(.006,.014+size*.6,distanceToJoint);
  float line=1.-smoothstep(0.,.024+size,edge+.023*(speck-.5));
  float heel=smoothstep(1.88,1.99,uv.y);
  float blend=1.-smoothstep(.018,.093,size);
  vec3 stone=mix(vec3(.108,.112,.121),vec3(.228,.212,.192),variation);
  stone*=(.56+.49*tone+.41*wear)*(1.+close*.88*(speck-.5));
  stone*=.35+.65*smoothstep(.26,1.,uv.y);
  stone*=1.+blend*(line*.76-.68*groove-.55*heel);
  diffuseColor.rgb=stone*(1.-uNycWet*.38);
  roughnessFactor=mix(.79-.39*line*blend,.24,.82*uNycWet);
`;
