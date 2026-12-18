import * as T from './vendor/three.module.min.js';
import {MarketShape,ink,paint,panel} from './market-geometry.js';
import {makePug} from './pug.js';
import {pugPins} from './street-goods.js';

const steel=0x8c8d92,pipe=0x26242b,canvas=0x212b3c,teal=0x179099,tan=0xb58652;
const card=0xf6f0e5,red=0xdb2519;

function wagon(root,s,m){
  const x=1.02,z=.09;
  s.box(x,.397,z,1.088,.082,.662,canvas);
  s.box(x,.446,z,1.014,.028,.616,0x825d4d);
  for(const side of [-1,1]){
    const h=side>0?.723:.896;
    for(const end of [-1,1]){
      const a=x+.481*end,b=z+.306*side;
      m.rod([a,.17,b],[a,.899,b],.016,pipe);
      m.rod([a,.2,b],[x+.053*end,.373,b],.017,pipe);
      m.rod([a,.399,b],[x+.053*end,.173,b],.017,pipe);
      m.rod([a,.169,b],[a,.88,z-.3*side],.012,pipe);
      s.rod([a,.119,b-.049],[a,.119,b+.049],.119,0x1e2021,.119,19);
      m.rod([a,.119,b],[a,.119,b+.057*side],.066,steel,.069,17);
      s.rod([a,.119,b],[a,.119,b+.064*side],.033,pipe);
      s.box(a,.898,b,.056,.062,.059,pipe);
    }
    for(const y of [.211,.375,h]){
      m.rod([x-.491,y,z+.303*side],[x+.491,y,z+.303*side],.014,pipe);
    }
    s.box(x,.28,z+.302*side,1.032,.217,.021,canvas);
    s.box(x,.369,z+.319*side,1.057,.022,.023,teal);
    // Tensioned webbing leaves the dog visible through the side of the wagon.
    for(let i=0;i<29;i++){
      const a=x-.457+i*.0325;
      s.rod([a,.377,z+.305*side],[a,h,z+.305*side],.00195,pipe,.00195,4);
    }
    for(let y=.394;y<h;y+=.036)s.rod([x-.47,y,z+.306*side],[x+.47,y,z+.306*side],.0018,pipe,.0018,4);
    s.box(x+.49*side,.422,z,.02,.486,.623,canvas);
    m.rod([x+.49*side,.895,z-.303],[x+.49*side,.895,z+.303],.017,pipe);
  }
  for(const side of [-1,1])m.rod([1.507,.314,z+.177*side],[1.716,1.046,z+.145*side],.014,pipe);
  s.rod([1.716,1.046,z-.148],[1.716,1.046,z+.148],.029,pipe);
  const dog=makePug();dog.root.position.set(x,.453,z-.025);
  root.add(dog.root);
  return dog;
}
function bread(s,x,y,z,turn){
  s.oval(x,y,z,.165,.081,.103,0xa25723,turn,.06,0,18);
  for(let i=-2;i<=2;i++){
    const nx=x+i*.048*Math.cos(turn),nz=z-i*.048*Math.sin(turn);
    s.oval(nx,y+.078-.007*i*i,nz,.009,.006,.044,0xebc77d,turn-.32,0,0,9);
  }
}
function table(s,m){
  const x=-.519;
  s.box(x,.751,.128,1.823,.064,.768,card);
  s.box(x,.713,.128,1.807,.022,.743,steel);
  for(const f of [-.156,.391]){
    for(const side of [-1,1]){
      m.rod([x+side*.759,.012,f],[x+side*.647,.703,f],.022,steel);
      m.rod([x,.685,f],[x+.711*side,.233,f],.011,steel);
      s.rod([x+side*.759,.012,f],[x+side*.753,.054,f],.025,pipe);
    }
  }
  s.box(x,.418,-.481,.421,.059,.399,pipe);
  s.box(x,.759,-.71,.415,.225,.046,pipe,0,-.071);
  for(const d of [-1,1]){
    for(const t of [-1,1])m.rod([x+d*.175,.01,-.479+.204*t],[x+d*.175,.437,-.479-.157*t],.015,pipe);
    m.rod([x+d*.177,.235,-.483],[x+d*.177,.815,-.719],.016,pipe);
  }
  for(let k=0;k<2;k++){
    const a=-1.45+k*.655,b=k?.029:-.43;
    const h=k?.209:.287;
    s.box(a,h,b,.488,h*2,.397,tan);
    for(const u of [-1,1])s.box(a,h*2+.037,b+.225*u,.478,.01,.103,tan,0,-u*.42);
    for(let i=0;i<2;i++)bread(s,a+(i-.5)*.227,h*2+.053,b,1.45);
  }
  // Red ticket wheel, spindle, metal cash box, tip jar, order pad,
  // oversized pencil, instant camera, and three samples on a button tray.
  m.rod([-1.348,.768,.349],[-1.348,1.251,.349],.012,steel);
  s.rod([-1.348,1.13,.33],[-1.348,1.13,.419],.095,red,.088,20);
  s.box(-1.348,1.053,.415,.118,.041,.079,0x931512);
  s.box(-1.349,1.025,.454,.053,.064,.004,card,0,-.34);
  s.box(-.981,.825,.202,.341,.084,.178,0x1947ad);
  s.box(-.977,.902,.202,.347,.073,.192,red);
  m.box(-.977,.902,.308,.078,.038,.016,steel);
  s.box(-.556,.799,.176,.197,.023,.259,0xfffbdf,.294);
  for(let i=0;i<6;i++)s.box(-.553,.811,.164+.019*i,.142,.001,.0017,0x4f75a8,.277);
  s.rod([-.677,.821,.129],[-.262,.811,.086],.019,0xe79b1d,.018,8);
  s.rod([-.708,.821,.132],[-.677,.821,.129],.019,0xee8890);
  s.rod([-.262,.811,.086],[-.213,.81,.082],.018,0xe5c895,.002,8);
  s.box(-.494,.798,.394,.424,.026,.151,0x4c271c);
  pugPins.forEach((p,i)=>{
    const a=-.625+i*.126;
    m.rod([a,.809,.396],[a,.818,.396],.048,steel,.048,16);
    s.rod([a,.817,.396],[a,.821,.396],.043,p.design.trimColour,.043,16);
  });
  s.box(.119,.851,.237,.203,.136,.113,pipe,.127);
  s.box(.119,.916,.237,.202,.066,.126,0xf2e9d1,.127);
  m.rod([.142,.867,.277],[.142,.867,.33],.044,steel);
  s.rod([.142,.867,.304],[.142,.867,.341],.031,0x142027);
  s.box(.085,.916,.301,.068,.029,.021,0xe9ecea);
  s.rod([-.179,.789,.237],[-.179,.984,.237],.052,0xb9d3d3);
  s.rod([-.179,.973,.237],[-.179,1.018,.237],.022,card);
  s.box(-.155,1.026,.237,.086,.016,.02,card);
  bread(s,.036,.846,-.051,-.12);
  s.box(-1.1,.877,.427,.205,.183,.093,card);
  s.box(-1.1,.969,.427,.202,.006,.088,red);
}

function lettering(root,s){
  const paper=paint(640,528,(c,w,h)=>{
    c.fillStyle='#faf6eb';c.fillRect(0,0,w,h);
    c.strokeStyle='#201b2d';c.lineWidth=3;c.lineCap='round';
    c.save();c.rotate(-.018);
    ink(c,'Pumpernickel',w/2,62,w-72,81,'#211224','italic bold','serif');
    ink(c,'& PUG',w/2,141,w-154,74,'#332434','italic 700','serif');
    c.restore();
    c.beginPath();c.moveTo(24,182);c.bezierCurveTo(189,194,339,166,w-17,178);c.stroke();
    const lines=['Whole rye loaf','All you can pet','Custom button','Instant photo','Bakery tee'];
    for(let i=0;i<5;i++){
      c.save();c.translate(31,224+i*56);c.rotate(.015*Math.sin(i*6.61+2));
      c.fillStyle=i===1?'#941f20':'#201b2d';c.font='italic 41px sans-serif';
      c.textAlign='left';c.fillText('• '+lines[i],0,0,437);
      c.textAlign='right';c.fillText('$'+[20,1,20,10,20][i],572,0);c.restore();
    }
    ink(c,'TAKE   A   NUMBER',w*.5,493,w-30,29,'#a62922','900');
  });
  s.box(-.576,.407,.542,.877,.705,.009,card,0,-.12,.017);
  panel(root,'Handwritten price board',paper,-.576,.407,.551,.865,.695,0,-.12,.017);
  const queue=paint(240,274,(c,w,h)=>{
    c.fillStyle='#fbf6e9';c.fillRect(0,0,w,h);
    ink(c,'TAKE A',120,46,218,49,'#ad1c14');
    ink(c,'NUMBER',120,102,214,53,'#ad1c14');
    ink(c,'↓',120,196,172,122,'#ad1c14');
  });
  s.box(-1.35,1.322,.356,.201,.242,.016,red);
  panel(root,'Take a number',queue,-1.35,1.321,.372,.189,.228);
  const tip=paint(256,156,(c,w,h)=>{
    c.fillStyle='#231e25';c.fillRect(0,0,w,h);
    ink(c,'TIPS',128,52,232,86,'#fff6da');
    ink(c,'FOR THE BOSS',128,116,228,33,'#f7c341');
  });
  panel(root,'Tip jar',tip,-1.1,.877,.477,.172,.111);
}

export function pugPitch(){
  const root=new T.Group(),cloth=new MarketShape(),metal=new MarketShape();
  const dog=wagon(root,cloth,metal);
  table(cloth,metal);
  lettering(root,cloth);
  cloth.build(root,'Bread table and canvas wagon');
  metal.build(root,'Folding legs and wagon frame',{roughness:.47,metalness:.38});
  return {root,dog};
}
