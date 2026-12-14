// Several long cuts were painted with a broad, immobile specular band.
// Keep their parting and fine strands, removing most of the light varying
// slowly across the UV island. Actual sheen follows the deformed tangent.
export const paintedShine=id=>/bob|braid|ponytail|bangs|^long/.test(id);

// Box average in linear light, weighted by coverage so the transparent
// margin around a fringe can't produce an artificial bright outline.
export function localHairLight(pixels,w,h,linear) {
  const stride=w+1,light=new Float32Array(stride*(h+1)),weight=new Float32Array(light.length);
  for(let y=1,i=0;y<=h;y++){
    let row=0,count=0;
    for(let x=1;x<=w;x++,i+=4){
      const a=pixels[i+3]/255,j=y*stride+x;
      row+=a*(.2126*linear[pixels[i]]+.7152*linear[pixels[i+1]]+.0722*linear[pixels[i+2]]);
      count+=a;
      light[j]=light[j-stride]+row;
      weight[j]=weight[j-stride]+count;
    }
  }
  const radius=Math.max(1,Math.round(Math.min(w,h)/84));
  const result=new Float32Array(w*h);
  for(let y=0,i=0;y<h;y++){
    const top=Math.max(0,y-radius)*stride,bottom=Math.min(h,y+radius+1)*stride;
    for(let x=0;x<w;x++,i++){
      const l=Math.max(0,x-radius),r=Math.min(w,x+radius+1);
      const area=weight[bottom+r]-weight[top+r]-weight[bottom+l]+weight[top+l];
      if(area>.001)result[i]=(light[bottom+r]-light[top+r]-light[bottom+l]+light[top+l])/area;
    }
  }
  return result;
}

export function hairShade(value,local){
  const level=Math.max(0,local);
  const base=(value+.042)/(.19+.81*level);
  return Math.min(1.96,base**.68)*(1-.38/(1+level*5));
}

// The player has the complete, mipmapped source. Sample a similar patch
// without copying a second, often 2K, image onto the main thread.
export const hairDye=/* glsl */`
  vec2 size=vec2(textureSize(map,0));
  float lod=max(.0,log2(min(size.x,size.y)/42.));
  vec4 paint=textureLod(map,vMapUv,lod);
  float level=dot(paint.rgb,vec3(.2126,.7152,.0722))*tint.y;
  level/=max(.42,paint.a);
  float base=(shade+.042)/(.19+.81*level);
  vec3 keyed=diffuse*min(1.96,pow(base,.68))*(1.-.38/(1.+5.*level));
`;
