// Leaves are folded about the midrib. The same plant can live on a lobby
// table, on a florist's tier or in a tall floor pot, all in the fixture batch.
const leaves=[0x396246,0x637938,0x235545,0x6c9346,0x3e732c,0x759b62];
const shade=[0x274b34,0x516c31,0x233e29,0x466f3c,0x21431b,0x4e7e39];
const soil=0x291f1a;

export function planter(m,a,b,y,h,r,color,tile=6,sides=14){
  if(sides<12){
    m.lathe(a,b,[[y,r*.7],[y+h*.781,r*.923],[y+h*.806,r],[y+h,r],[y+h,r*.872]],color,tile,sides,false);
    m.lathe(a,b,[[y+h*.956,r*.871],[y+h*.962,r*.88]],soil,4,sides);
    return;
  }
  m.lathe(a,b,[[y,r*.65],[y+h*.06,r*.67],[y+h*.09,r*.73],
    [y+h*.8,r*.957],[y+h*.815,r],[y+h,r],[y+h,r*.902],[y+h*.88,r*.898]],color,tile,14,false);
  m.lathe(a,b,[[y+h*.86,r*.9],[y+h*.9,r*.91]],soil,4,12);
}

export function leaf(m,a,b,y,az,reach,rise,arch,width,tint=0,steps=4){
  const x=Math.cos(az),z=Math.sin(az);
  let prev,lo,hi;
  for(let i=0;i<=steps;i++){
    const t=i/steps,sin=Math.sin(t*Math.PI);
    const mid=[a+x*t*reach,b+z*t*reach,y+rise*t+arch*sin];
    const w=width*(.032+sin*(.63+t*.761));
    const corner=s=>[mid[0]-s*z*w,mid[1]+s*x*w,mid[2]+w*(.22+.227*s)];
    const left=corner(-1),right=corner(1);
    if(i){
      m.quad(prev,lo,left,mid,shade[tint],0, -1,0,1,leaves[tint]);
      m.quad(hi,prev,mid,right,leaves[tint]);
    }
    prev=mid;lo=left;hi=right;
  }
}

export function lobbyPalm(m,t,f){
  const {a,b,h}=t;
  planter(m,a,b,0,h*.29,.269,f.hotel==='warehouse'?0x915639:f.wood);
  m.lathe(a,b,[[h*.256,.272],[h*.271,.272]],f.metal,5,14,false);
  for(let i=0;i<19;i++){
    const az=i*2.39996,level=i/19,reach=.124+.307*level;
    const base=h*(.656-.318*level),tip=h*(.987-.437*level);
    const x=a+Math.cos(az)*reach*.265,z=b+Math.sin(az)*reach*.265;
    m.rod([a,b,h*.247],[x,z,base],.012,shade[i%6],0,.007,5);
    leaf(m,x,z,base,az,.75*reach,tip-base,.051+.179*level,.062+level*.027,i%6,6);
  }
}

// One closed centre with a whorl of overlapping petals. The bloom can
// tilt toward the window without bending the stem or using alpha cards.
export function bloom(m,x,z,y,r,color,heart,az=0,slope=.38,n=7){
  const u=Math.cos(az),v=Math.sin(az),c=Math.cos(slope),s=Math.sin(slope);
  const petal=(a,b,h)=>{
    const along=a*c+h*s;
    return [x+r*(u*along-b*v),z+r*(v*along+b*u),y+r*(h*c-a*s)];
  };
  m.rod(petal(0,0,-.31),petal(0,0,.18),.26*r,heart,0,.38*r,7);
  for(let j=0;j<n;j++){
    const ang=j*2*Math.PI/n,cs=Math.cos(ang),sn=Math.sin(ang);
    const end=(a,b,h)=>petal(a*cs-b*sn,b*cs+a*sn,h);
    const neck=end(.117,.0,-.18),tip=end(1,0,.48+.19*(j%2));
    const right=end(.63,.32,.1),left=end(.626,-.39,.156);
    m.quad(neck,left,tip,right,color);
  }
}

export function vase(m,a,b,y,r,body=0xfaf2de,petals=[0xf5dbb4,0xee724c,0xd64c2c]){
  const pot=1.07*r;
  m.lathe(a,b,[[y,r*.321],[y+r*.52,r*.414],[y+r*.743,r*.376],[y+pot,r*.207]],body,6,12);
  for(let i=0;i<12;i++){
    const az=i*2.39996,l=i/12,reach=r*(.097+l*.746);
    const x=a+Math.cos(az)*reach,z=b+Math.sin(az)*reach,up=y+r*(2.35-.8*l);
    m.rod([a,b,y+r*.84],[x,z,up],.0039,leaves[i%6],0,.003,4);
    if(!(i%2))leaf(m,a,b,y+pot,az,r*.976,r*.31,r*.21,r*.185,i%6,3);
    bloom(m,x,z,up,r*(.216+(i%4)*.023),petals[i%petals.length],0xdc9c3b,az,l*1.28);
  }
}
