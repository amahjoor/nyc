const side=p=>Math.max(0,Math.min(1023,Math.round(p*500)+512));

// The screen faces local +Z. Rotate that axis into the same world frame
// as the visible handset, including the angle of the seated reader.
export function packScreenLight(out,position,rotation,power){
  const level=Math.max(0,Math.min(31,Math.round(power*31)));
  if(!level)return out.set(0,0);
  const {x,y,z,w}=rotation;
  const nx=2*(x*z+y*w),ny=2*(y*z-x*w),nz=1-2*(x*x+y*y);
  const sum=Math.abs(nx)+Math.abs(ny)+Math.abs(nz);
  // Octahedral encoding keeps six bits per direction in twelve bits.
  const u=nz<0?(nx<0?-1:1)*(1-Math.abs(ny)/sum):nx/sum;
  const v=nz<0?(ny<0?-1:1)*(1-Math.abs(nx)/sum):ny/sum;
  const axis=Math.round((u+1)*31.5)*64+Math.round((v+1)*31.5);
  const height=Math.max(0,Math.min(2047,Math.round(position.y*1000)));
  // Two exactly representable 24-bit integers in spare dye channels.
  // Top holds X and Z at 2 mm and the high four direction bits.
  // Bottom holds brightness, Y at 1 mm and the other eight bits.
  return out.set((side(position.x)*1024+side(position.z))*16+(axis>>8),
    (level*2048+height)*256+(axis&255));
}

export const screenSource=/* glsl */`
  vScreen=vec4(0.);
  if(aBottom.w>=524288.) {
    vec3 p=vec3(floor(aTop.w/16384.),mod(floor(aBottom.w/256.),2048.),mod(floor(aTop.w/16.),1024.));
    vec3 screen=(p-vec3(512.,0.,512.))*vec3(.002,.001,.002);
    float code=floor(aBottom.w/524288.)*4096.+mod(aTop.w,16.)*256.+mod(aBottom.w,256.);
    vScreen=vec4((modelMatrix*instanceMatrix*vec4(screen,1.)).xyz,code);
  }
`;

export const screenBounce=/* glsl */`
  if(vScreen.w>0.){
    vec3 ray=vScreen.xyz-P;
    float r2=dot(ray,ray);
    if(r2<.49) {
      float code=mod(vScreen.w,4096.);
      vec2 oct=vec2(floor(code/64.),mod(code,64.))/31.5-1.;
      vec3 panel=vec3(oct,1.-abs(oct.x)-abs(oct.y));
      panel.xy+=vec2(panel.x<0.?1.:-1.,panel.y<0.?1.:-1.)*max(0.,-panel.z);
      panel=normalize(panel);
      float front=-dot(panel,ray);
      if(front>.002){
        // The glass sits about 7 mm from the centre. Near it, a fingertip
        // sees a broad source directly underneath, even at the edge.
        float cover=smoothstep(.002,.010,front);
        float broad=1.-smoothstep(.001,.011,r2);
        vec3 toward=ray*inversesqrt(max(.0001,r2));
        float spread=mix(.22+.78*max(0.,-dot(panel,toward)),1.,broad);
        vec3 L=normalize(mix(toward,-panel,.72*broad));
        float level=floor(vScreen.w/4096.)/31.;
        float power=level*cover*spread*(1.-smoothstep(.16,.49,r2));
        float light=power*(.061+.67*figureNight)/(1.+27.*r2);
        vec3 halfRay=L+V;
        float gloss=pow(max(0.,dot(N,halfRay)*inversesqrt(max(.0001,dot(halfRay,halfRay)))),32.);
        outgoingLight+=vec3(.57,.78,1.)*light*
          (albedo*(.14+.82*max(0.,dot(N,L)))+gloss*(.075+.43*float(vFigure.y==3.)));
      }
    }
  }
`;
