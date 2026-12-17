// Two 5-bit locations travel in the unused low fraction of aAnim.w.
// The room remains floor(w). The seat flag stays in the high half and
// the hem test has an untouched quarter to distinguish standing figures.
const locations={chest:1,gut:2,head:3,arm:4,hand:5,thigh:6,knee:7,shin:8,foot:9};
export const MARK_SCALE=4096;
export function markCode(wound){
  if(!wound)return 0;
  if(wound.marks)return wound.marks;
  const region=wound.region || wound.part?.split('_')[0] || 'chest';
  return (locations[region]||1)+(wound.side<0 || wound.part?.endsWith('_r')?16:0);
}

export function addMark(wound,old){
  const current=markCode(wound)&31,previous=markCode(old);
  return current+32*((previous&31)===current?previous>>5:previous&31);
}

// Coordinates are in the unposed clothing pattern, scaled by eye height.
// The dye moves with cloth and skin and is independent of view and light.
export const markGLSL=/* glsl */`
float stainMask(vec3 p,float code){
  if(code<.5)return 0.;
  if(code>16.){p.x=-p.x;code-=16.;}
  vec3 center;
  vec3 size;
  if(code<1.5){center=vec3(.062,1.274,.0);size=vec3(.115,.135,.345);}
  else if(code<2.5){center=vec3(-.04,1.036,.02);size=vec3(.106,.122,.33);}
  else if(code<3.5){center=vec3(.045,1.58,.055);size=vec3(.063,.065,.16);}
  else if(code<4.5){center=vec3(.31,1.226,.036);size=vec3(.099,.117,.171);}
  else if(code<5.5){center=vec3(.478,1.045,.212);size=vec3(.065,.06,.099);}
  else if(code<6.5){center=vec3(.125,.731,0.);size=vec3(.102,.152,.223);}
  else if(code<7.5){center=vec3(.15,.507,.03);size=vec3(.088,.087,.166);}
  else if(code<8.5){center=vec3(.169,.318,.014);size=vec3(.084,.116,.174);}
  else{center=vec3(.193,.077,.084);size=vec3(.082,.072,.144);}
  vec3 d=(p-center)/(size*vec3(.82,.9,1.));
  float r=dot(d,d);
  if(r>1.53)return 0.;
  float dye=sin(7.2*d.x+sin(8.3*d.y))*sin(11.8*d.y+6.*d.z);
  return 1.-smoothstep(.25,1.15,r+.2*dye+.089*sin(27.*d.x+7.*d.y));
}
`;

export const stainFabric=/* glsl */`
  if(vFigure.z>.5 && vFigure.y<1.5){
    vec3 pos=vBind*(1.597/max(1.1,figureEye.y));
    float stain=max(stainMask(pos,mod(vFigure.z,32.)),stainMask(pos,floor(vFigure.z/32.)));
    float light=dot(outgoingLight,vec3(.27,.63,.1));
    vec3 soaked=vec3(.218,.012,.009)*(.106+1.07*light)*(1.02-.41*stain);
    outgoingLight=mix(outgoingLight,soaked,stain*.88);
  }
`;
