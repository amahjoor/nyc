// A phone held in a palm damps the low knock of a tap. On a hard
// table the case and top resonate. Render each surface once on first use.
export function handsetSounds(context,table=false){
  const rate=24000,split=.06,end=.25;
  const buffer=context.createBuffer(1,end*rate,rate);
  const data=buffer.getChannelData(0);
  let angle=0;
  for(let i=0;i<data.length;i++){
    if(i<split*rate){
      const t=i/rate,f=2*Math.PI*t;
      const body=.48*Math.sin(656*f)+.21*Math.sin(1206*f);
      const glass=.36*Math.sin(2650*f)+.19*Math.sin(3786*f);
      const knock=table?.31*Math.sin(312*f)*Math.exp(-88*t)*Math.min(1,(split-t)/.006):0;
      data[i]=Math.min(1,t/.0008)*(body*Math.exp(-164*t)+glass*Math.exp(-433*t)+knock);
    }else{
      const t=(i-split*rate)/rate;
      const drive=Math.min(1,t/.018,Math.max(0,(end-split-t)/.057));
      angle+=2*Math.PI*(144+41*drive)/rate;
      const caseTone=.45*Math.sin(angle)+.235*Math.sin(2*angle)+.074*Math.sin(5*angle);
      const rattle=table?.24*Math.max(0,Math.sin(2*angle)-.46)*Math.sin(9*angle):0;
      data[i]=(caseTone+rattle)*drive*drive*(.84+.16*Math.cos(2*Math.PI*33*t));
    }
  }
  return {buffer,regions:{tap:[0,split],buzz:[split,end-split]}};
}
