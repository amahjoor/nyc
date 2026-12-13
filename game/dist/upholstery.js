import {fixtureFrame} from './room-model.js';

// Use the same anchor and cushion height as the seat in the walkable plan.
// Both frames turn with the shop, even on a mirrored frontage.
const brass=0xc9a369, walnut=0x5a3825, chrome=0xa8a08f;
export function clubSeat(m,t){
  const {point,width:w,depth:d,rod}=fixtureFrame(m,t), {color,h}=t;
  const pad=(u,v,base,a,b,tall,r,tone=color,finish=12)=>{
    const [x,z]=point(u,v,base);
    m.rounded(x,z,t.face[0]?b:a,t.face[0]?a:b,tall,base,r,tone,finish);
  };
  for(const i of [-1,1])for(const j of [-1,1]){
    const u=i*(w*.5-.108),v=j*(d*.5-.132);
    const stem=k=>point(u+i*.045*(1-k),v+j*.073*(1-k),k*(h-.225));
    m.rod(stem(0),stem(.18),.018,brass,5,.019);
    m.rod(stem(.18),stem(1),.019,walnut,1,.033,7);
  }
  pad(0,0,h-.237,w-.046,d-.046,.053,.062,walnut,1);
  pad(0,-.013,h-.184,w-.027,d-.018,.063,.073);
  const count=Math.max(1,Math.round((w-.16)/.645)),pitch=(w-.172)/count;
  for(let i=0;i<count;i++){
    const x=(i-(count-1)/2)*pitch;
    pad(x,.063,h-.128,pitch-.008,d-.13,.128,.067);
    pad(x,.063,h-.039,pitch-.006,d-.128,.008,.067,0x442b21);
  }
  for(const i of [-1,1]) {
    pad(i*(w/2-.047),-.038,h-.131,.088,d-.074,.321,.041);
    pad(i*(w/2-.047),-.039,h+.167,.090,d-.072,.008,.041,0x3c211c);
  }
  const back=-d*.5+.116;
  // Welt and pleats on the curved backrest.
  const profile=(y,width,dip)=>{
    const points=[];
    for(const way of [1,-1])for(let i=0;i<=12;i++){
      const u=(i/6-1)*way;
      points.push(point(u*(w/2-.045),back+.104*u*u-.174*y+way*width,h+y-dip*u*u));
    }
    return points;
  };
  m.skin([profile(-.117,.038,0),profile(.035,.072,.017),profile(.373,.073,.064),
    profile(.41,.064,.066),profile(.434,.042,.066)],color,12);
  const n=Math.round((w-.16)/.143);
  for(let j=1;j<n;j++){
    const u=j*2/n-1;
    const at=(height)=>[u*(w/2-.045),back+.104*u*u+.072-.174*height,h+height-.047*u*u];
    rod(at(.043),at(.357),.0036,0x503629,12);
  }
}

export function magazineTable(m,{a,b,w,d,h}){
  for(const i of [-1,1])for(const j of [-1,1]){
    const u=a+i*(w/2-.074),v=b+j*(d/2-.071);
    m.rod([u,v,0],[u,v,h-.019],.013,chrome,5,.016);
  }
  m.rounded(a,b,w-.095,d-.095,.02,.083,.024,walnut,1);
  m.rounded(a,b,w-.018,d-.018,.018,h-.065,.057,brass,5);
  m.rounded(a,b,w,d,.047,h-.047,.073,0xd9ccaf,2);
  // The overhanging book jackets have their own spine and cover photograph.
  for(let i=0;i<3;i++){
    const x=a-w*.185+.033*(i%2), z=b-.018+.021*i, y=h+i*.022;
    m.box(x,z,.214,.291,.021,y,0xebe4cc);
    m.box(x-.105,z,.006,.291,.021,y,i===0?0xa44725:walnut);
    m.box(x,z,.217,.293,.002,y+.02,i===2?0x282524:0xbd8673);
    if(i===2){
      const c=y+.0226;
      m.quad([x-.091,z+.126,c],[x+.091,z+.126,c],[x+.091,z-.085,c],[x-.091,z-.085,c],0xffffff,0,3);
      for(let i=0;i<3;i++)m.box(x-.022+i*.044,z-.114,.039,.013,.001,c,0xd8c4a3);
    }
  }
  const x=a+w*.225;
  m.lathe(x,b,[[h,.068],[h+.01,.11],[h+.018,.112],[h+.025,.067]],0xede2ca,6,14);
  m.lathe(x,b,[[h+.023,.034],[h+.031,.045],[h+.106,.061],[h+.106,.056],[h+.086,.051]],0x708277,6,14);
  m.lathe(x,b,[[h+.086,.051],[h+.09,.052]],0x3c1d0e,10,14);
  for(let i=0;i<6;i++){
    const arc=j=>[x+.055+.032*Math.sin(j*Math.PI/6),b,h+.067+.027*Math.cos(j*Math.PI/6)];
    m.rod(arc(i),arc(i+1),.006,0x708277,6);
  }
}
