import {readFileSync} from 'node:fs';

// Only the three-track Standard MIDI files made by LilyPond for these
// piano editions. The lower and upper staves carry separate hands.
export function readScore(file){
  const data=readFileSync(file);
  if(data.toString('ascii',0,4)!=='MThd' || data.readUInt16BE(10)!==3 || data.readUInt16BE(12)!==384)throw Error('Unexpected score');
  let p=14;
  function integer(){
    let n=0,b;
    do{b=data[p++];n=n*128+(b&127);}while(b>=128);
    return n;
  }
  const tracks=[];
  for(let i=0;i<3;i++){
    if(data.toString('ascii',p,p+4)!=='MTrk')throw Error('Bad track');
    const end=p+8+data.readUInt32BE(p+4),events=[],active=new Map(),info=[],pedal=[];
    p+=8;
    let at=0,status;
    while(p<end){
      at+=integer();
      if(data[p]>=128)status=data[p++];
      if(status===0xff){
        const tag=data[p++],size=integer();
        if(tag===3 || tag===81)info.push(tag===3?data.toString('utf8',p,p+size):data.readUIntBE(p,size));
        p+=size;
        continue;
      }
      const command=status>>4,key=data[p++],v=(command===12||command===13)?0:data[p++];
      if(command===9 && v){
        const e={at,key,v};
        active.set(key,e);
        events.push(e);
      }else if(command===8 || command===9){
        const e=active.get(key);
        if(!e)throw Error('Missing note '+key+' at '+at);
        e.end=at;active.delete(key);
      }else if(command===11 && key===64)pedal.push([at,v]);
    }
    if(p!==end || active.size || events.some(e=>!e.end))throw Error('Incomplete track');
    tracks.push({events,pedal,info,length:at});
  }
  return tracks;
}
