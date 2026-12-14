// The scalp meets the loose-fibre tile on its right edge. Inset the UVs
// to keep samples on the scalp when the two longitudes meet at the nape.
export const scalpTile=[0,256,192,256];
export const scalpInset=3;
export function cutUV(size){
  const [x,y,w,h]=scalpTile,g=scalpInset;
  return (u,v)=>[(x+g+u*(w-2*g))/size,(y+g+(1-v)*(h-2*g))/size];
}
export function cutLocal(size){
  const [x,y,w,h]=scalpTile,g=scalpInset;
  return `(vMapUv*${size}.-vec2(${x+g}.,${y+h-g}.))/vec2(${w-2*g}.,-${h-2*g}.)`;
}

// The first few millimetres of a clipper cut show both hair and scalp.
// Use the upper 32 alpha values for the crowd atlas. Low coverage must
// retain the dye colour even through a premultiplied ImageBitmap.
export function scalpResponse(density,u,out){
  const side=Math.min(1,Math.max(0,(Math.abs(u-.5)-.123)/.277));
  const reveal=1-density;
  out[0]=reveal*(.63+.37*reveal);
  out[1]=.931-(.32+.257*side*side*(3-2*side))*density;
  out[2]=(224+31*density)/255;
}

// Vary the coverage threshold in scalp coordinates. The pattern stays
// put through turns of the head. Reduce the variation when a strand
// occupies less than a pixel so the edge doesn't crawl at distance.
export const scalpCoverage=/* glsl */`
float cutCoverage(vec2 p,float density){
  vec2 uv=p*vec2(1472.,382.);
  uv.x+=sin(uv.x*.13+uv.y*.07)*2.45;
  float area=max(fwidth(uv.x),fwidth(uv.y));
  if(density>.58)return 1.;
  vec3 cell=fract(floor(uv).xyx*vec3(.1031,.1030,.0973));
  cell+=dot(cell,cell.yzx+33.33);
  float coin=fract((cell.x+cell.y)*cell.z);
  float grain=1.-smoothstep(.48,2.61,area);
  return step(mix(.122,.022+.309*coin,grain),density);
}
`;

export const scalpTint=/* glsl */`
  float density=sampledDiffuseColor.a;
  float reveal=1.-density;
  float side=smoothstep(.123,.4,abs(vMapUv.x-.5));
  float tone=.931-(.32+.257*side)*density;
  diffuseColor.rgb=mix(diffuseColor.rgb,tone*scalp,reveal*(.63+.37*reveal));
  diffuseColor.a*=cutCoverage(vMapUv,density);
`;
