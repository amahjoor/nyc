// Small indexed models share framing and delta-coded indices. Each catalog
// owns the packed vertex format, version tag and rendering material.
export function displayLibrary(buffer,magic,kind,stride,decode){
  const data=new DataView(buffer), models=new Map();
  if(data.getUint32(0)!==magic)throw Error('Unknown '+kind+' library');
  let p=4;
  while(p<buffer.byteLength){
    const n=data.getUint8(p++);
    const name=String.fromCharCode(...new Uint8Array(buffer,p,n));
    p+=n;
    const vertices=data.getUint16(p,true),elements=data.getUint16(p+2,true);
    p+=4;
    if(!n || models.has(name) || !vertices || !elements || elements%3 || p+stride*vertices+elements>buffer.byteLength)throw Error('Truncated '+kind);
    const model=decode(data,p,vertices);
    p+=stride*vertices;
    const index=new Uint16Array(elements);
    let last=0;
    for(let i=0;i<elements;i++){
      let code=0,bits=0;
      for(;;){
        const b=data.getUint8(p++);
        code|=(b&127)<<bits;
        if(b<128)break;
        if(bits===14)throw Error('Oversized '+kind+' index');
        bits+=7;
      }
      last+=(code>>>1)^-(code&1);
      if(last<0 || last>=vertices)throw Error('Bad '+kind+' index');
      index[i]=last;
    }
    models.set(name,{...model,index});
  }
  return models;
}

export function sharedDisplay(url,read) {
  let library;
  return ()=>{
    if(!library)library=Promise.resolve().then(()=>fetch(url))
      .then(response=>response.arrayBuffer()).then(read)
      .catch(()=>{library=null;return null;});
    return library;
  };
}

// An asset can finish downloading after a room has been evicted.
export async function attachDisplay(furniture,source,draw){
  let retired=false;
  const retire=()=>{retired=true;};
  furniture.geometry.addEventListener('dispose',retire);
  try{
    const models=await source;
    if(retired || !models)return;
    const display=draw(models);
    if(display)furniture.add(display);
  }finally{
    furniture.geometry.removeEventListener('dispose',retire);
  }
}
