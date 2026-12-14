import {mezze} from './mezze.js';
import {saladBowl,pressedJuice} from './salad-bowl.js';
import {fixtureFrame} from './room-model.js';
import {signLine} from './sign-line.js';
import {lunchTray} from './lunch-tray.js';
import {squeezeBottle} from './lunch-counter.js';

const tickets={
  'salmon-poke':'SALMON','ahi-poke':'AHI','sushi':'MAKI',
  'summer-rolls':'ROLLS','stir-fry':'WOK','scallion-pancake':'PANCAKE','saag-paneer':'PANEER',
  'papaya-salad':'SOM TAM','green-curry':'CURRY','mango-sticky-rice':'MANGO','dumplings':'DUMPLING'
};

const steel=0xb3b9b6, black=0x262624, ivory=0xfbf0d2, paper=0xf6e4b7, dark=0x502c1d;

// Capped, pressed-glass jars. The flutes and label leave a clear strip
// for the shapes of whole cucumbers behind the counter glass.
function pickles(m,f,u,v,y,qty){
  for(let i=0;i<qty;i++){
    const a=u+.149*(i+.5-qty/2),h=y+.187+.033*(i%2);
    f.lathe(a,v,[[y,.062],[y+.012,.068],[h-.035,.068],[h-.024,.057],[h,.058]],0x6b7727,6,12);
    for(let k=0;k<10;k++){
      const c=Math.cos(Math.PI*k/5),s=Math.sin(Math.PI*k/5);
      f.rod([a+.056*c,v+.056*s,y+.028],[a+.057*c+.007*s,v+.057*s-.007*c,h-.049],
        .014,[0x8e932d,0x546523,0x78832a][k%3],10,.013,5);
    }
    f.lathe(a,v,[[h-.023,.06],[h-.006,.062],[h,.057]],i%2?0xb44926:0xb99437,5,12);
    f.box(a,v+.069,.096,.005,.064,y+.061,paper,3);
    signLine(m,f,'DILL',a,v+.073,y+.079,.079,.023,0x25381e);
  }
}

function shakes(f,u,v,y){
  for(let j=-1;j<=1;j++){
    const a=u+j*.127,top=y+.15;
    const color=[0x78442c,0xeee3b0,0xe49a9e][j+1];
    f.lathe(a,v,[[y,.041],[y+.017,.039],[top,.054],[top+.014,.053]],color,6,12);
    f.lathe(a,v,[[y+.061,.047],[y+.089,.05]],ivory,3,12);
    f.lathe(a,v,[[top,.056],[top+.01,.056],[top+.016,.048]],ivory,6,12);
    f.lathe(a,v,[[top+.012,.042],[top+.031,.047],[top+.039,.034],
      [top+.052,.04],[top+.061,.02],[top+.077,.009]],ivory,10);
    f.rod([a-.023,v,top],[a-.037,v+.006,top+.116],.005,0xc83b2c,6);
    f.lathe(a+.017,v+.003,[[top+.047,.011],[top+.06,.016],[top+.072,.009]],0xb1121c,6,8);
  }
}

function sauces(f,u,v,y,bbq){
  const colors=bbq?[0x5a1b0d,0xa33c11,0x682a16,0xae4b14]:[0xc53514,0xe1a921,0xa21c07,0xda6120];
  for(let j=0;j<4;j++){
    const a=u+(j-1.5)*.074;
    squeezeBottle(f,a,v,y,colors[j],j%2?black:ivory);
  }
  for(let j=0;j<6;j++){
    const b=y+.028*j;
    f.rounded(u,v-.123,.257,.155,.029,b,.012,j%2?paper:0xe6cc9f,3);
    f.box(u,v-.123,.266,.162,.007,b+.012,ivory,3);
    f.box(u,v-.04,.033,.005,.016,b+.007,bbq?dark:0xbb291a,3);
  }
}

function stock(m,f,kind,u,y){
  switch(kind){
    case 'burgers':shakes(f,u,.054,y);break;
    case 'sandwiches':
    case 'kosher':pickles(m,f,u,.064,y,3);break;
    default:sauces(f,u,.093,y,kind==='bbq');
  }
}

// A case can rest on the end of the register counter or fill a whole
// side run. The kitchen side stays open for the pass.
export function grillPass(m,t,room,glass,slots=[]){
  const f=fixtureFrame(m,t),pane=fixtureFrame(glass,t),{width:w,depth:d,box,rod}=f;
  const {kind}=room.place,style=room.finish;
  const hot=kind==='chicken'||kind==='bbq',y=t.y||1.01,ceiling=t.y+t.h;
  const steelFrame=style.brick?black:steel,front=d/2-.033;
  const small=style.dishes||style.plates,bay=small?.341:.535;
  const count=Math.max(1,Math.min(small?9:6,Math.floor((w-.078)/bay)));
  const pitch=(w-.058)/count,top=ceiling-.053,deck=y+.054;
  box(0,0,w-.024,d-.023,.035,y,steelFrame,5);
  box(0,.011,w-.047,d-.062,.019,y+.035,hot?0x936135:0xb4b9ab,hot?1:5);
  box(0,0,w,d-.017,.044,top,steelFrame,5);
  box(0,front+.018,w-.018,.019,.039,top+.01,style.feature,5);
  box(0,front+.007,w-.049,.057,.011,top-.011,hot?0xffc45b:0xfff1d6,7);
  box(0,front+.018,w-.036,.019,.023,y+.046,style.accent,5);
  for(let s=0;s<=count;s++){
    const u=(s-count/2)*pitch;
    if(s!==0&&s!==count&&s%2)continue;
    for(const k of [-1,1])box(u,k*front,.017,.021,top-y-.021,y+.031,steelFrame,5);
    if(!s||s===count)pane.box(u,0,.006,front*2,top-deck,deck,0xbad5d6,13);
  }
  pane.box(0,front,w-.062,.006,top-deck,deck,0xbad5d6,13);
  for(let i=0;i<count;i++){
    const u=(i+.5-count/2)*pitch,seed=(style.seed+(t.solid?37:0)+i*11)>>>0;
    const trays=i%2===0;
    const rack=trays&&hot;
    if(rack){
      for(const k of [-1,1])box(u,k*.088,.347,.009,.016,deck,black,5);
      for(let k=-5;k<=5;k++)rod([u+k*.032,-.118,deck+.019],[u+k*.032,.132,deck+.019],.004,steel);
    }
    const dish=style.dishes?.[i%style.dishes.length];
    const serving=style.plates?.[(i+Number(Boolean(t.solid)))%style.plates.length];
    if(serving){
      const [a,b]=f.point(u,0,deck);
      f.lathe(u,0,[[deck,.153],[deck+.006,.154],[deck+.007,.146]],dark,1,16);
      slots.push({dish:serving,a,b,up:deck+.007,face:t.face,pitch,depth:d,seed});
    }else if(dish)mezze(m,f,u,.022,deck,dish,seed);
    else if(style.salad){
      if(trays)saladBowl(m,f,u,.017,deck,seed,style.salad==='blue'?'blue':'kraft');
      else pressedJuice(f,u,.014,deck,seed);
    }else if(trays)lunchTray(m,f,kind,u,.018,deck+(rack?.023:0),seed,style.feature);
    else stock(m,f,kind,u,deck);
    // Low ticket rails face the line, clear of the food silhouette.
    box(u,front-.021,.146,.018,.059,deck,black,5);
    box(u,front-.011,.136,.005,.051,deck+.005,ivory,3);
    const number=String(100+seed%900);
    const label=serving?tickets[serving]||serving.replaceAll('-',' ').toUpperCase():
      dish?dish.toUpperCase():trays?number:style.salad?'JUICE':kind==='burgers'?'MALT':hot?'SAUCE':'DILL';
    signLine(m,f,label,u,front-.007,deck+.016,.117,.028,black);
    if(!trays)continue;
    const x=u-.097;
    box(x,-.144,.082,.009,.102,top-.092,ivory,3);
    for(let k=0;k<5;k++)box(x,-.139,.037+(k%2)*.019,.003,.004,top-.083+k*.014,black);
    box(x,-.144,.027,.018,.033,top-.022,steel,5);
  }
}
