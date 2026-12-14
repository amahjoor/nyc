// Both fitted lash meshes share the same rim topology. Use the attachment
// edge of the lash cards so a very small face atlas need not resolve each
// strand. The outer tips fan away from the nose and tilt down on closing.
const rims=[
  {sign:1,upper:[28,27,39,13,2,1,37,40,48,24],lower:[9,10,19,20,33,34,30,16,17,52,54]},
  {sign:-1,upper:[151,152,164,138,127,128,161,167,174,148],lower:[136,135,146,145,158,157,155,141,140,177,179]},
];

export function lashFringe(piece,bind,eye){
  const position=[],normal=[],uv=[],skinIndex=[],skinWeight=[],index=[],mouth=[];
  const source=piece.position,scale=eye[0]/.03;
  const lush=piece.id==='eyelashes02';
  function vertex(a,b,t,row,x,y,z,tint){
    const id=mouth.length;
    const along=(k,d)=>source[a*3+k]*(1-t)+source[b*3+k]*t+d*scale;
    position.push(along(0,x),along(1,y),along(2,z));
    normal.push(0,0,1);
    uv.push(tint,.5);
    mouth.push(row);
    const at=4*(t<.5?a:b);
    for(let i=at;i<at+4;i++){
      skinIndex.push(piece.skinIndex[i]);
      skinWeight.push(piece.skinWeight[i]);
    }
    return id;
  }
  for(const {sign,upper,lower} of rims)for(const rim of [upper,lower]){
    const top=rim===upper,dir=top?1:-1;
    let last=null;
    for(let i=0;i<rim.length;i++){
      const a=rim[i],row=bind(a,a,0);
      const fade=Math.sin(Math.PI*i/(rim.length-1))**.54;
      const base=vertex(a,a,0,row,0,-dir*.00012,.00037,top ? .15 : .79);
      const edge=vertex(a,a,0,row,0,dir*(top ? .00053 : .00016)*fade,.00057,top ? .33 : .89);
      if(last!=null)index.push(last,last+1,edge,edge,base,last);
      last=base;
      if(i===rim.length-1)break;
      const b=rim[i+1],span=Math.abs(source[3*b]-source[3*a]);
      const count=Math.max(1,Math.round(span/(top ? .00047 : .00077)));
      for(let n=0;n<count;n++){
        const t=(n+.39+.22*Math.sin(11*a+n*2.3))/count;
        const progress=(i+t)/(rim.length-1);
        const accent=Math.sin(16.4*(n+b)+t*7.18);
        const length=(top?(lush ? .0047 : .0031):.00186)*(.82+.17*accent)*Math.sin(progress*2.68)**.74;
        const outward=(progress-.45)*1.04+.24*Math.sin(n*31.2+a);
        const width=top?(lush ? .000156 : .000119):.000089;
        const row=bind(a,b,t);
        const root=vertex(a,b,t,row,-width,0,.00031,top ? .11 : .62);
        vertex(a,b,t,row,width,0,.00031,top ? .11 : .62);
        vertex(a,b,t,bind(a,b,t,top?length*scale:0),length*sign*outward,dir*length*.82,.00037+length*.72,top ? .42 : .86);
        index.push(root,root+1,root+2);
      }
    }
  }
  return {position:Float32Array.from(position),normal:Float32Array.from(normal),uv:Float32Array.from(uv),
    skinIndex:Uint8Array.from(skinIndex),skinWeight:Float32Array.from(skinWeight),
    mouth:Uint16Array.from(mouth),index:Uint16Array.from(index)};
}
