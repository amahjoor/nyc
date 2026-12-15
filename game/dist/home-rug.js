// The carpet follows the seating group. A narrow centre hall stays
// visually open when it continues through a large loft or apartment.
export function homeRug(m,r){
  const front=r.rooms[0];
  if(front.kind==='bed')return;
  const table=r.things.find(t=>t.model?.startsWith('tableCoffee'));
  const traditional=['parlor','railroad','garden','gallery'].includes(r.property.layout) && r.property.year<1960;
  const variant=r.property.variant;
  const w=Math.min(3.86,r.width*.623),d=Math.min(3.14,front.back*.693);
  const margin=(r.width-w)*.5-.24;
  const x=Math.max(-margin,Math.min(margin,table?table.a*.74:0));
  const b=front.back*.5,l=x-w/2,q=x+w/2,n=b-d/2,z=b+d/2;
  const style=traditional?9:10+(variant>>>6)%2;
  const face=traditional?[0x9e4c3e,0x395d71,0x944336,0x774934][(variant>>>4)%4]:r.finish[4];
  const hem=traditional?0xd1b890:0xddd1ba;
  m.rounded(x,b,w,d,.014,.014,.028,hem,4);
  m.quad([l,n,.029],[q,n,.029],[q,z,.029],[l,z,.029],face,style,'full');
  const count=Math.ceil(d/.03);
  for(const sign of [-1,1])for(let i=0;i<count;i++){
    const a=x+sign*w/2,p=n+d*(i+.5)/count;
    const span=sign*(.038+.011*Math.cos(i*1.2));
    m.quad([a,p-.011,.016],[a+span,p-.008,.014],[a+span,p+.006,.014],[a,p+.011,.016],hem,4);
  }
}

// Analytic weaving stays sharp at foot level without an extra texture
// or a material for each palette. Soften the pattern at grazing angles.
export const RUG_GLSL=/* glsl */`
float wovenBand(float d,float size,float blur){
  return 1.-smoothstep(max(.0,size-blur),size+blur,abs(d));
}
vec3 rugFiber(vec2 uv,vec3 base,float pattern){
  vec2 q=(uv-.5)*2.;
  vec2 p=abs(q);
  float blur=max(.003,length(fwidth(q))*.74);
  float span=max(p.x,p.y);
  vec3 thread=vec3(.59,.447,.287);
  vec3 ink=base*vec3(.32,.59,.81);
  vec3 border=ink;
  vec3 field=base;
  if(pattern<9.5){
    vec3 ivory=vec3(.66,.539,.349);
    vec3 jade=vec3(.042,.097,.103);
    vec2 motif=abs(fract((q+.5)*vec2(7.,5.))-.5);
    float fleck=motif.x+.83*motif.y;
    field*=1.+.17*wovenBand(fleck-.25,.063,blur*6.);
    float diamond=p.x+.87*p.y;
    vec2 cut=floor(p*18.+.5)/18.;
    float stepped=cut.x+.83*cut.y;
    field=mix(field,jade,1.-smoothstep(.411-blur,.411+blur,stepped));
    field=mix(field,ivory,wovenBand(stepped-.421,.023,blur));
    field=mix(field,base*1.25,wovenBand(diamond-.238,.088,blur));
    field=mix(field,thread,wovenBand(diamond-.116,.031,blur));
    float leaf=abs(p.x-.527)+p.y*.73;
    field=mix(field,ivory,wovenBand(leaf-.087,.019,blur));
    float corners=smoothstep(1.006,1.065,diamond);
    field=mix(field,jade,corners);
    field=mix(field,ivory,wovenBand(diamond-1.083,.018,blur));
    float along=(p.x>p.y?p.y*11.:p.x*13.);
    float band=abs(fract(along)-.5)+abs(span-.832)*6.;
    border=mix(jade,ivory,wovenBand(band-.355,.092,blur*9.));
    border=mix(border,base*1.31,wovenBand(band,.189,blur*9.));
  }else if(pattern<10.5){
    float wave=cos((q.x*.43+q.y+.12*sin(q.x*6.))*11.);
    field=mix(base*.53,base*1.22,smoothstep(-.54,.8,wave));
    field=mix(field,thread,wovenBand(wave,.058,blur*8.)*.63);
    border=base*.79;
  }else{
    vec2 tile=abs(mod(q*vec2(2.5,2.),2.)-1.);
    float arc=length(tile);
    field=mix(field,ink,wovenBand(arc-.71,.109,blur*2.));
    field=mix(field,thread,wovenBand(arc-.524,.023,blur*2.));
    border=base*.69;
  }
  field=mix(field,border,smoothstep(.733-blur,.733+blur,span));
  float piping=max(wovenBand(span-.73,.014,blur),wovenBand(span-.936,.017,blur));
  field=mix(field,thread,piping);
  field=mix(field,ink,wovenBand(span-.983,.018,blur));
  float yarn=sin(q.y*997.)*sin(q.x*905.)*(1.-smoothstep(.001,.005,blur*.5));
  return mix(field,base*.85,smoothstep(.035,.14,blur))*(1.+.113*yarn);
}
`;
