import {fixtureFrame} from './room-model.js';

const nickel=0xc1c7c6,alloy=0x89949a,steel=5,paper=0xebe6d9,black=0x181c1e,blue=0x313a45;
const swatches=[0xc15a42,0x687880,0x93547e,0xddd5c4,0x436984,0x7c9442,0x705440,0xe2c9b4];

function digits(f,x,z,y,n,lit,right){
  const ink=lit?0x9affa8:0xffcf6b;
  for(const side of [-1,1]){
    const u=x+side*.018,mask=[63,6,91,79,102,109,125,7,127,111][side*right<0?n%10:Math.floor(n/10)%10];
    // One flat strip per segment. Consecutive digits share a single lens.
    for(const [i,[dx,dy]] of [[0,2],[-1,1],[-1,-1],[0,-2],[1,-1],[1,1],[0,0]].entries()){
      if(mask&(1<<i))f.box(u+dx*.011*right,z,dx?.005:.021,.002,dx?.021:.005,y+dy*.012-(dx?.0105:.0025),ink,7);
    }
  }
}

function machine(m,t,r,clear,turns){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f,h=t.h,face=d/2;
  const {running,stacked,number,seed}=t.more,trim=r.finish.feature;
  const ring=(model,up,profile,tone,tile=steel,n=36,cap=false)=>{
    model.skin(profile.map(([v,R])=>Array.from({length:n},(_,i)=>{
      const a=i*2*Math.PI/n;
      return f.point(Math.cos(a)*R,face+v,up+Math.sin(a)*R);
    })),tone,tile,cap);
  };
  f.rounded(0,-.042,w-.008,d-.115,h-.091,.078,.043,t.color,steel);
  f.box(0,-.044,w-.029,d-.149,.084,0,black,4);
  f.box(0,.021,w-.013,d-.211,.023,h-.02,nickel,steel);
  for(let i=0;i< (stacked?2:1);i++){
    const up=.077+i*.966,y=up+(stacked?.405:.449),R=Math.min(w*.393,stacked?.344:.371);
    const active=i?seed%3===1:running,metal=stacked?nickel:t.color;
    f.box(0,face-.091,w-.027,.047,stacked?.944:1.027,up,metal,steel);
    f.box(0,face-.058,w-.06,.026,.109,up+(stacked?.825:.901),trim,4);
    const panel=up+(stacked?.874:.954);
    f.box(-.011,face-.039,.133,.018,.079,panel-.04,black,4);
    digits(f,-.011,face-.028,panel,active?(13+seed%27):0,active,m.right);
    for(let j=0;j<3;j++){
      const u=.105+j*.045;
      f.rod([u,face-.052,panel+.006],[u,face-.028,panel+.006],.0167,[nickel,active?0x9cde92:alloy,0xe36037][j],j===1&&active?7:steel,.0163,9);
    }
    // Recessed soap drawer, coin return and drum latch.
    f.box(-w*.295,face-.041,.162,.056,.071,panel-.033,nickel,steel);
    f.box(-w*.295,face-.008,.106,.014,.017,panel-.01,blue,4);
    f.box(w*.356,face-.045,.064,.053,.094,panel-.047,alloy,steel);
    f.box(w*.356,face-.017,.009,.008,.057,panel-.024,black);
    for(let k=0;k<3;k++)f.box(-w*.226,face-.069,.209,.006,.006,up+.014+k*.013,blue,4);
    ring(m,y,[[-.069,R],[-.034,R*1.006],[-.016,R*.945]],alloy);
    ring(m,y,[[-.016,R*.947],[.003,R*.882],[-.011,R*.773]],nickel);
    ring(m,y,[[-.011,R*.776],[-.034,R*.727],[-.043,R*.687],[-.058,R*.697]],black,4);
    ring(m,y,[[-.068,R*.749],[-.063,R*.724]],0x141d25,4,36,true);
    ring(m,y,[[-.054,R*.697],[-.052,R*.668]],0x647375);
    ring(m,y,[[-.061,R*.671],[-.057,R*.601],[-.058,R*.479]],0x303840,steel);
    ring(m,y,[[-.061,R*.493],[-.059,R*.474]],0x626468,steel);
    const depth=face-.039;
    const start=m.mark(),pivot=f.point(0,depth,y),loads=[];
    for(let j=0;j<3;j++){
      const a=j*2*Math.PI/3+.14;
      const u=Math.cos(a)*R,v=Math.sin(a)*R;
      f.rod([u*.62,depth,y+v*.62],[u*.681,depth,y+v*.681],.009,alloy,steel,.018);
    }
    loads.push({end:m.mark()});
    if(active || seed%2){
      for(let k=0;k<5;k++){
        // Compress each bundle in the direction of the window.
        const height=(k%2?-.214:-.362)*R,u=.172*(k-2)*R,v=depth+.003*k;
        const color=swatches[(seed+number+3*k)%8];
        const cloth=[[-.204,.158],[-.117,.235],[.063,.25],[.17,.118]].map(([z,radius],row)=>
          Array.from({length:8},(_,j)=>{
            const a=j*Math.PI/4+row*.457,puff=.933+.198*Math.sin(j*7.135+k+row*2);
            return f.point(u+(Math.cos(a)*radius+.11*z)*R*puff,v+Math.sin(a)*.020*puff,y+height+R*(z*puff+.067*Math.sin(a*3+k)));
          }));
        m.skin(cloth,color,3);
        // A folded edge ripples across the garment and rolls over
        // one corner, giving the bundle a soft directional silhouette.
        const fold=(p,edge)=>f.point(u+R*(p-.42)*.438, v+.017+edge*.002+.003*Math.sin(p*9),
          y+height+R*(.127*Math.cos(p*3.9+k)+.096*edge));
        for(let j=0;j<5;j++){
          const a=j/5,b=a+.2;
          m.quad(fold(a,0),fold(b,0),fold(b,1),fold(a,1),k%2?paper:alloy,3);
        }
        loads.push({end:m.mark(),b:-t.face[0]*u,h:height,phase:(k*.716+seed%7*.077)%1,r:R*(.237+.052*(k%3))});
      }
    }
    if(active)turns.push({start,end:m.mark(),loads,pivot,delay:(seed%23)*.174,period:(stacked?1.46:1.95)+seed%7*.071});
    ring(clear,y,[[-.026,R*.741],[.016,R*.618],[.029,R*.513],[.04,R*.232],[.044,R*.001]],0xbfdfed,6);
    if(active && !stacked){
      // Spray clings to the stationary inner lens near the sump.
      for(let j=0;j<31;j++){
        const x=(j*.043%1-.5)*.956,q=Math.sqrt(.385-x*x);
        const h=.041+.108*Math.cos(j*56.43)**2;
        const u=R*x,z=y-R*(q-h),size=.0033+.0072*Math.sin(j*9.61)**4;
        f.rod([u,face+.004,z],[u,face+.007,z],size,0x92a6aa,6,size*.6,5);
      }
    }
    for(const s of [-1,1])f.rounded(s*R*.917,face-.018,.057,.057,s<0?.131:.192,y-(s<0?.065:.096),.023,s>0?black:alloy,steel);
  }
}

function vending(m,t){
  const f=fixtureFrame(m,t),{width:w,depth:d}=f,y=t.h,v=d/2;
  f.box(0,0,w-.086,d-.08,.116,0,black,4);
  f.rounded(0,-.035,w-.02,d-.094,y-.093,.094,.032,t.color,steel);
  f.box(0,v-.052,w-.096,.011,y-.178,.143,black);
  f.print(0,v-.041,1.523,w-.101,.217,0);
  for(let i=0;i<4;i++){
    const up=.684+i*.202;
    f.box(0,v-.034,w-.107,.112,.019,up,alloy,steel);
    for(let j=0;j<5;j++){
      const x=(j-2)*.124;
      f.box(x,v-.025,.108,.078,.165,up+.019,[0xe37a39,0x22659b,0xda7b85,paper][(j+i)%4]);
      f.print(x,v+.017,up+.02,.108,.164,4+(j+i)%4);
      f.box(x,v+.028,.054,.016,.011,up+.007,black,4);
    }
  }
  f.box(0,v-.032,w-.122,.049,.469,.182,nickel,steel);
  f.box(0,v-.006,.52,.012,.158,.202,black,4);
  f.box(0,v-.004,.54,.023,.108,.269,alloy,steel);
  f.box(.192,v+.007,.135,.024,.073,.464,black,4);
  digits(f,.192,v+.021,.50,25,false,m.right);
  for(let i=0;i<5;i++)f.rod([-.267+i*.071,v,.514],[-.267+i*.071,v+.045,.514],.027,0xece8d6,6);
  f.box(.031,v,.034,.048,.183,.411,blue,steel);
}

function basket(m,t){
  const f=fixtureFrame(m,t),w=f.width*.46,d=f.depth*.456,h=t.h;
  // A wire basket with splayed sides, rubber bumper and swivelling casters.
  for(const s of [-1,1]){
    for(const k of [-1,1]){
      const x=s*w*.608,z=k*d*.66;
      f.rod([x-.027,z,.058],[x+.027,z,.058],.056,black,4,.056,12);
      f.rod([x-.034,z,.058],[x+.034,z,.058],.022,nickel,steel,.022,10);
      f.rod([x,z,.09],[x,z,.159],.022,alloy);
      f.rod([x,z,.123],[s*w*.923,-z,.451],.016,alloy);
    }
    for(const [x,z,y] of [[w*.732,d*.687,.141],[w*.859,d*.85,.439],[w*.94,d*.93,.633],[w,d,h-.018]]){
      const r=y>.7?.018:.009,color=y>.7?t.color:nickel;
      f.rod([-x,s*z,y],[x,s*z,y],r,color);
      f.rod([s*x,-z,y],[s*x,z,y],r,color);
    }
    for(let i=-6;i<=6;i++){
      f.rod([s*w*.86,d*i*.132,.44],[s*w,d*i*.151,h-.024],.0049,nickel);
      f.rod([w*i*.132,s*d*.85,.44],[w*i*.151,s*d,h-.024],.0049,nickel);
    }
  }
  f.box(0,0,w*1.661,d*1.661,.011,.439,alloy,steel);
  for(let i=0;i<4;i++){
    const x=i%2?.069:-.061,z=i<2?.113:-.118;
    f.rounded(x,z,.315,.274,.133,.447+i*.073,.078,swatches[(t.more.seed+i)%8],3);
  }
}

export function washFixture(m,t,r,crystal,turns){
  switch(t.shape){
    case 'laundryMachine':machine(m,t,r,crystal,turns);break;
    case 'soapVendor':vending(m,t);break;
    case 'laundryCart':basket(m,t);break;
    case 'weighScale':{
      const f=fixtureFrame(m,t);
      f.rounded(0,0,.341,.326,.109,t.y,.031,nickel,steel);
      f.rounded(0,0,.443,.421,.024,t.y+.111,.027,alloy,steel);
      f.box(0,.168,.142,.023,.074,t.y+.022,black);
      digits(f,0,.182,t.y+.058,0,true,m.right);
      break;
    }
    default:return false;
  }
  return true;
}
