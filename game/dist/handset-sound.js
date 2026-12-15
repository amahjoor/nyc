// Short dry taps on glass and the motor rattling against a palm.
// Shared by every handset in the room, rendered once on first use.
export function handsetSounds(context){
  const rate=24000,split=.06,end=.25;
  const buffer=context.createBuffer(1,end*rate,rate);
  const data=buffer.getChannelData(0);
  let angle=0;
  for(let i=0;i<data.length;i++){
    if(i<split*rate){
      const t=i/rate,f=2*Math.PI*t;
      const body=.48*Math.sin(656*f)+.21*Math.sin(1206*f);
      const glass=.36*Math.sin(2650*f)+.19*Math.sin(3786*f);
      data[i]=Math.min(1,t/.0008)*(body*Math.exp(-164*t)+glass*Math.exp(-433*t));
    }else{
      const t=(i-split*rate)/rate;
      const drive=Math.min(1,t/.018,Math.max(0,(end-split-t)/.057));
      angle+=2*Math.PI*(144+41*drive)/rate;
      const caseTone=.45*Math.sin(angle)+.235*Math.sin(2*angle)+.074*Math.sin(5*angle);
      data[i]=caseTone*drive*drive*(.84+.16*Math.cos(2*Math.PI*33*t));
    }
  }
  return {buffer,regions:{tap:[0,split],buzz:[split,end-split]}};
}
