// The floor plan owns each fitting, including the aisle between racks.
// Keep the hardware batched with the other permanent shop fixtures.
const bronze=0xb29367,steel=5,iron=0x2d2b2b,oak=1,walnut=0x60412e,canvas=3;

// The lens centres line up with the pools in the shop lighting shader.
export function displayLighting(m,room){
  const length=room.depth-.28;
  for(const side of [-1,1]){
    const x=side*room.width*.24;
    m.box(x,room.depth*.5,.066,length,.054,3.01,iron,steel);
    m.box(x,room.depth*.5,.02,length-.01,.01,3.004,bronze,steel);
    for(let b=1.5;b<room.depth-.32;b+=3)for(const turn of [-1,1]){
      const depth=b+turn*.163;
      m.box(x,depth,.079,.11,.046,2.97,iron,steel);
      m.rod([x,depth,2.975],[x,depth,2.911],.011,bronze,steel);
      const p=t=>[x+side*turn*.48*t,depth+turn*.056*t,2.917-.875*t];
      m.rod(p(-.04),p(.118),.058,iron,steel,.071,12);
      m.rod(p(.092),p(.108),.072,bronze,steel,.072,12);
      m.rod(p(.118),p(.122),.054,0xffefd3,7,.055,12);
    }
  }
}

function rail(m,t,stock,house) {
  const {a,b,w,d,h}=t, track=house==='track',gallery=house==='gallery';
  const band=track?0xe84626:bronze;
  const plinth=gallery?0xd5c4a8:track?0x3a3b40:walnut;
  m.rounded(a,b,w,d,.076,.048,.048,iron,steel);
  m.rounded(a,b,w-.01,d-.015,.015,.128,.034,band,steel);
  m.rounded(a,b,w-.039,d-.041,.045,.14,.029,plinth,gallery?2:track?steel:oak);
  for(const k of [-1,1]){
    const x=a+k*(w*.5-.023);
    for(const side of [-1,1])m.lathe(x-k*.054,b+side*.164,[[0,.033],[.049,.024]],iron,steel,8);
    m.lathe(x,b,[[.081,.026],[.186,.035],[.232,.022],[h-.025,.016],[h,.023],[h+.019,.018]],bronze,steel,10);
    m.lathe(x,b,[[.25,.023],[h-.18,.018]],gallery?bronze:iron,steel,8);
  }
  m.rod([a-w/2,b,h],[a+w/2,b,h],.018,bronze,steel,.018,10);
  for(const item of stock){
    const i=(item.b-b)/.055;
    // One hook over the pole, a curved neck and two sloping wooden arms.
    // The shirt fronts are splayed a little to separate overlapping sleeves.
    const p=(x,z,y)=>[item.a+m.right*x,b+z,h+y];
    const points=[p(-.033,0,.0),p(-.021,0,.028),p(.013,0,.032),p(.031,0,.005),
      p(.022,.012*i,-.018),p(0,.049*i,-.037),p(0,.055*i,-.091)];
    for(let j=1;j<points.length;j++)m.rod(points[j-1],points[j],.0042,bronze,steel,.0042,5);
    for(const s of [-1,1]){
      const shoulder=p(.16*s,.055*i-.062*s,-.128);
      m.rod(points.at(-1),shoulder,.014,0x966644,oak,.011);
    }
  }
  // Cartons in two different sizes sit on the shoe shelf.
  if(gallery)return;
  const set=(t.more?.seed||0)%4;
  for(let j=0;j<2+(set%2);j++){
    const x=a+(j-(set%2?1:.5))*.33,z=b+(j===1?.035:0);
    const box=(track?[0xd44424,0xcbcbcd,0x383a3c,0x3e4241]:[0xc3a683,0x7d6148,0x353031,0x775245])[(set+j)%4];
    const top=.185+(j===1?.125:.101);
    m.rounded(x,z,.29,.238,top-.185,.185,.009,box);
    m.rounded(x,z,.301,.248,.029,top-.008,.01,box);
    m.box(x+.067,z-.12,.11,.005,.047,.21,0xe4ded1);
    for(let k=0;k<6;k++)m.box(x+.076+k*.006,z-.123,k%2?.002:.004,.001,.023,.221,iron);
  }
}

export function changingRoom(m,t,house){
  const {a,b,w,d,h}=t,front=b-d*.5;
  const outside=Math.sign(a),pink=house==='gallery',track=house==='track';
  const edge=pink?0xc5b89c:track?0x303139:walnut;
  m.box(a+outside*(w*.5-.042),b,.062,d,h,0,edge,oak);
  for(const side of [-1,1]){
    m.box(a+side*(w*.5-.04),front,.087,.083,h+.06,0,edge,oak);
    m.box(a+side*(w*.5-.076),front-.045,.013,.016,h+.01,0,bronze,steel);
  }
  m.box(a,front,w+.1,.114,.183,h-.075,edge,oak);
  m.box(a,front-.06,.39,.012,.079,h-.029,bronze,steel);
  m.rod([a-w*.5,front+.065,h-.11],[a+w*.5,front+.065,h-.11],.018,bronze,steel,.018,10);
  // A drawn velvet curtain with slightly different fullness at each pleat.
  const point=(i,p)=>{
    const f=i/72,puff=Math.sin(f*18*Math.PI+p*.39*Math.sin(f*8));
    return [a+(w-.165)*(f-.5)+.034*p*p*(f-.5),
      front+.065+.043*puff*(.69+.52*p),
      h-.154-(h-.225)*p-.018*p*p*(1-puff)];
  };
  for(let i=0;i<72;i++){
    const color=pink?[0x877968,0xa5917f,0xbaa994,0xd6c1a7,0xc4ac98,0xb8a189,0xa49788,0x938167][i%8]:
      track?[0x25252d,0x3e4242,0x555358,0x4a4749,0x242327,0x393638,0x27282b,0x35353a][i%8]:[0x504139,0x776353,0x968171,0x907660,0x68554b,0x504139,0x593f39,0x675345][i%8];
    for(const p of [0,.25,.5,.75])m.quad(point(i,p+.25),point(i+1,p+.25),point(i+1,p),point(i,p),color,canvas);
    if(i%4===0)m.rod(point(i,0),[a+(w-.165)*(i/72-.5),front+.065,h-.096],.009,bronze,steel);
  }
}

function consoleTable(m,{a,b,w,d,h,color},house){
  if(house==='gallery'){
    for(const s of [-1,1])m.lathe(a+.45*s,b,[[.003,.186],[.037,.19],[h-.064,.16]],0xd3c5ac,2,18);
    m.rounded(a,b,w-.12,d-.062,.021,h-.083,.03,bronze,steel);
    m.rounded(a,b,w,d,.066,h-.066,.034,0xe9dcc9,2,'apparel');
    return;
  }
  if(house==='track'||house==='workroom'){
    for(const s of [-1,1]){
      for(const k of [-1,1]){
        const x=a+s*(w*.5-.09),z=b+k*(d*.5-.06);
        m.rod([x,z,.006],[x,z,h-.018],.038,iron,steel,.034,8);
        m.lathe(x,z,[[.005,.062],[.034,.062]],iron,steel,8);
      }
    }
    const track=house==='track';
    m.rounded(a,b,w-.09,d-.065,.034,.162,.021,track?0xc9411b:walnut,track?steel:oak);
    m.rounded(a,b,w,d,.063,h-.063,.029,track?0x8c8e92:0xc19465,track?steel:oak,'apparel');
    return;
  }
  m.rounded(a,b,w-.139,d-.09,.069,.004,.031,iron,steel);
  m.rounded(a,b,w-.061,d-.066,h-.124,.071,.031,walnut,oak);
  for(const s of [-1,1])for(let i=0;i<44;i++){
    const x=a+(i-21.5)*(w-.15)/44;
    m.box(x,b+s*(d/2-.032),.021,.013,h-.159,.092,color,oak);
  }
  m.box(a,b,w-.033,d-.012,.014,h-.067,bronze,steel);
  m.rounded(a,b,w+.006,d+.017,.055,h-.055,.029,0xb18a66,oak,'apparel');
}

function folded(m,t){
  const {a,b,w,d,h,y,color}=t;
  // Pockets, doubled seams, belt loops and a kraft paper waist label.
  for(let i=0;i<2;i++){
    const x=a+(i?-.003:.003),z=b+(i?.003:-.007),up=y+h*i*.5;
    m.rounded(x,z,w-.004,d-.005,h*.49,up,.018,color,canvas);
    m.rounded(x,z+.027,w-.017,d-.078,.012,up+h*.38,.021,color,canvas);
    m.box(x+.016,z-.161,.095,.048,.011,up+h*.396,0xcdba90,oak);
    m.box(x+.018,z-.16,.068,.005,.002,up+h*.396+.011,0x503925);
    m.box(x+.018,z-.15,.039,.003,.002,up+h*.396+.011,0x503925);
  }
  const top=y+h+.005;
  m.rounded(a-.04,b+.042,.127,.144,.008,top,.023,color,canvas);
  for(const s of [-1,1]){
    const x=a-.04+s*.054;
    m.rod([x,b-.019,top+.009],[x,b+.096,top+.009],.0011,0x967851,canvas);
    m.rod([x,b-.019,top+.009],[a-.04,b-.024,top+.009],.0011,0x967851,canvas);
    m.lathe(x,b+.095,[[top+.009,.004],[top+.012,.004]],bronze,steel,6);
    m.box(a+s*.091,b+.154,.025,.06,.012,top-.002,color,canvas);
  }
}

export function apparelDetails(m,t,room){
  if(room.style!=='clothes')return false;
  if(t.shape==='garmentRail' && t.face[1]===-1){
    rail(m,t,room.things.filter(s=>s.shape==='shirt' && Math.abs(s.a-t.a)<.4 && Math.abs(s.b-t.b)<.15),room.finish.house);
  }else if(t.shape==='fittingRoom')changingRoom(m,t,room.finish.house);
  else if(!t.shape && t.sku)folded(m,t);
  else if(t.more?.collectionTable)consoleTable(m,t,room.finish.house);
  else return false;
  return true;
}
