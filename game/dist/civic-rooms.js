import {stockLibrary} from './library-shelves.js';
import {displayUnit,salesDesk,wallBays,bays} from './retail-plan.js';

// These are public entrance halls imagined for the surveyed frontages.
// Only the street side is public. The doors at the back are scenery.
const halls={
  primary:   ['#f1e5ca','#c6b697','#1c5973','#be3b2e','#e2ae40','#986037','Family Center'],
  academy:   ['#e4dbc1','#b7a690','#1d4a3f','#6c302b','#c39250','#644031','Main Office'],
  science:   ['#ecede1','#cbc9be','#294563','#117386','#f7ad46','#b38b5b','Visitors'],
  arts:      ['#e7dcc7','#b6ac97','#893735','#265467','#eab650','#885439','Main Office'],
  carnegie:  ['#eedfc2','#956541','#1e4942','#774136','#c29761','#583422','Information'],
  branch:    ['#ede9da','#ccb99e','#154450','#aa5536','#dcbb74','#b0835b','Library Desk'],
  stacks:    ['#eff1df','#adaba2','#1b5363','#cf6539','#f5aa38','#bd945b','Book Return'],
  campus:    ['#e9dfcc','#b8b1a8','#2a3b58','#793f4d','#d1a45b','#745544','Visitor Center'],
  institute: ['#dfdfd5','#978f80','#285350','#ac5d38','#b49966','#58372b','Admissions'],
  modern:    ['#edeae2','#bcb4a6','#343537','#c94523','#c8a66b','#c0a37d','Admission'],
  history:   ['#d5c4a4','#bdb3a0','#253944','#773428','#cda769','#624029','Tickets'],
  engine:    ['#ecdcc0','#baaa94','#8a2e27','#283446','#dcad5b','#573927','Visitors'],
  company:   ['#d9d4bd','#b5aca2','#253444','#a9352d','#e0b23e','#72402d','Visitors'],
  precinct:  ['#e2ddcb','#b2aa96','#243646','#39617c','#b59a56','#504038','Public Inquiry'],
  community: ['#eeeadb','#bfc0b3','#204561','#477378','#a7a091','#a48564','Community Affairs'],
  pavilion:  ['#e3efea','#c9cac2','#285079','#359275','#9db7b4','#c29e75','Information'],
  garden:    ['#e5e1cd','#b0af9d','#255f57','#7ca990','#ccb383','#9e6f43','Welcome Desk'],
  federal:   ['#e3d8bd','#9d9786','#33403e','#733b32','#c89f5e','#55362b','Public Information'],
  county:    ['#e5dbcc','#b7ab99','#403a30','#24524c','#bba575','#74503b','Court Clerk'],
};

const programs={
  school:['primary','academy','science','arts'],college:['campus','institute'],
  library:['carnegie','branch','stacks'],museum:['modern','history'],
  hospital:['pavilion','garden'],firehouse:['engine','company'],police:['precinct','community'],
  courthouse:['federal','county']
};

function identity(kind,name,seed){
  const options=programs[kind]||programs.college;
  if(kind==='school'){
    if(/\b(?:science|math|tech\w*|stem|engineering)\b/i.test(name))return 'science';
    if(/\b(?:arts?|music|dance|performing|theatre|theater)\b/i.test(name))return 'arts';
    if(/\b(?:elementary|p\.? ?s\.? ?\d+)/i.test(name))return seed%3?'primary':'academy';
    if(/\b(?:high school|academy|prep\w*)\b/i.test(name))return seed%3?'academy':'science';
  }
  if(kind==='museum'){
    if(/histor|heritage|archive|transit/i.test(name))return 'history';
    if(/modern|new museum|contemporary/i.test(name))return 'modern';
  }
  return options[(seed>>>4)%options.length];
}

// Nothing tall in front of a corner window, even when it wraps the entire shop.
function print(r,side,b,span,index,large=false){
  const pane=r.returns.find(edge=>edge.side===side)?.length||0;
  if(b-span*.5<pane || span<1.031)return;
  const h=Math.min(large?1.36:.838,(span-.232)/1.5);
  r.finish.prints.push({a:side*r.half,side,b,up:1.657-h*.5,h,tile:index,offset:.013});
}

function seats(r,side,start,end,linked=false){
  const f=r.finish;
  bays(start,end,linked?2.62:2.385,1.03,(b,w,i)=>{
    const a=side*(r.half-(linked?.428:.482));
    if(linked){
      const count=Math.max(1,Math.floor(w/.617));
      for(let k=0;k<count;k++){
        r.seat(a,b+(k-(count-1)*.5)*.623,-side,0,0,k===1?f.second:f.accent,.59,.572,.445);
        r.things.at(-1).linked=true;
      }
    }else{
      r.seat(a,b,-side,0,0,f.accent,.607,Math.min(w-.07,2.03),.452,'bench');
      r.things.at(-1).gallery=true;
    }
    if(f.hall==='primary' || f.hall==='academy' || f.hall==='campus' || f.hall==='institute'){
      const pane=r.returns.find(edge=>edge.side===side)?.length||0;
      if(b-w*.5>=pane)f.notices.push({b,w:Math.min(w-.253,2.07),side});
    }else print(r,side,b,w,f.edition[(i+f.shift)%4],r.place.kind==='museum');
  },3);
}

function study(r,side,start,end){
  bays(start,end,3.034,2.474,(b,w,i)=>{
    const a=side*(r.half-1.042);
    print(r,side,b,w,r.finish.edition[(i+r.finish.shift)%4],true);
    const table=displayUnit(r,'readingDesk',a,b,[0,-1],1.573,.915,.774,r.finish.wood);
    for(const sign of [-1,1]){
      r.seat(a-side*.16,b+sign*.808,0,-sign,0,r.finish.accent,.528,.523,.455);
      r.seats.at(-1).reading=table;
    }
  },3);
}

function sideDisplay(r,side,from,to){
  const kind=r.place.kind,f=r.finish;
  const unit=(b,w,type,d,h,color,index=0)=>
    displayUnit(r,type,side*(r.half-d/2-.026),b,[-side,0],w,d,h,color,{more:{index}});
  const library=kind==='library',school=kind==='school',show=kind==='museum'||kind==='firehouse';
  const glass=(b,w,i)=>{
    if(show)unit(b,w-.138,'exhibit',.758,1.949,f.wood,i);
    else if(library)unit(b,w,'stacks',.394,.832,f.wood,i);
    else seats(r,side,b-w/2,b+w/2,kind==='hospital');
  };
  wallBays(r,side,from,to,(b,w,i,n)=>{
    if(library)unit(b,w,'stacks',.382,2.265,f.wood,i);
    else if(school){
      if(i===Math.min(n-1,(f.shift%2)+1))unit(b,w,'honors',.492,2.24,f.wood,i);
      else unit(b,w,'lockers',.411,2.11,f.accent,i);
    }else if(show){
      unit(b,w-.106,'exhibit',.758,1.949,f.wood,i);
      if(kind==='firehouse'){
        const i0=r.finish.prints.length;
        print(r,side,b,w,f.edition[(i+f.shift)%4],false);
        if(r.finish.prints.length>i0)r.finish.prints.at(-1).up=1.948;
      }
    }else if(kind==='college' && i===0){
      unit(b,w-.137,'honors',.494,2.24,f.wood,i);
    }else if(kind==='hospital'){
      unit(b,w-.18,'periodicals',.443,.563,f.wood,i);
      print(r,side,b,w,f.edition[(i+f.shift)%4],true);
    }else{
      print(r,side,b,w,f.edition[(i+f.shift)%4],true);
      if(i%2===0)unit(b,w*.72,'periodicals',.395,.851,f.wood,i);
    }
  },{span:library?1.313:school?1.694:show?2.44:2.283,min:show?1.37:library||school?.942:1.214,sill:glass,limit:library?7:school?6:4});
}

export function furnishHall(r){
  const {seed,width:w,half,depth:d,place}=r;
  const kind=place.kind,hall=identity(kind,place.registeredName||place.name,seed);
  const [wall,floor,accent,second,metal,wood,deskSign]=halls[hall];
  const classic=['academy','carnegie','history','engine','federal','county','institute','precinct'].includes(hall);
  const science=hall==='science',photo=['firehouse','police','courthouse','college','library'].includes(kind)||hall==='history';
  const edition=photo?[1,3,5,6]:science?[8,9,10,11]:kind==='hospital'?[4,5,7,11]:[12,14,13,15];
  const side=seed&2?1:-1,shift=(seed>>>12)%4;
  const sideDesk=w>=5.5 && d>6 && Boolean(seed&1);
  const deskSide=sideDesk?side:0;
  const doors=sideDesk?0:side*Math.min(1.728,half-.962);
  r.wall=wall;r.floor=floor;
  r.finish={hall,classic,accent,second,metal,wood,shift,deskSide,doors,deskSign,edition,sheet:photo?3:4,
    notices:[],prints:[],floor:hall==='carnegie'?'wood':'stone'};
  r.light={color:classic?0xffe3b6:kind==='hospital'?0xf4fff9:0xfff4de,power:classic?58:69,
    height:classic?2.548:2.89,recessed:!classic,ceiling:classic?'#e2d2b2':'#e8e6da'};
  if(sideDesk){
    const length=Math.min(3.516,d*.403),b=d-length*.5-1.079;
    salesDesk(r,side*(half-1.321),b,[-side,0],length,.724,wood,{height:1.027,clerk:-.182});
  }else{
    const length=Math.min(w-1.89,3.323);
    salesDesk(r,-side*Math.min(.725,(w-length)*.23),d-1.427,[0,-1],length,.771,wood,{height:.997});
  }
  // The desk has a small work surface as well as the public counter.
  const desk=r.things[0],deskFront=desk.b-desk.d*.5;
  const facing=desk.face;
  displayUnit(r,'hallTerminal',desk.a,desk.b,facing,.57,.286,.418,accent,{solid:false,y:desk.h});
  const end=sideDesk?d-.39:deskFront-.455;
  const start=.264;
  const library=kind==='library',studyRoom=library||kind==='college';
  const linked=kind==='hospital'||hall==='community';
  // Free the central sightline and a clean approach to the attendant.
  const displayEnd=sideDesk?deskFront-.423:end;
  if(library){
    sideDisplay(r,side,start,displayEnd);
    stockLibrary(r);
    if(w>=5.142 && end-start>2.48)study(r,-side,start,end);
    else seats(r,-side,start,end,false);
  }else{
    sideDisplay(r,side,start,displayEnd);
    if(studyRoom && w>=5.51 && r.seed%3===1 && end-start>2.51)study(r,-side,start,end);
    else seats(r,-side,start,end,linked);
  }
  // Deep returns can be entirely glass. Retain a seat in very small halls.
  if(r.things.filter(t=>t.solid).length<2)seats(r,-side,start,Math.max(1.33,end),linked);
}
