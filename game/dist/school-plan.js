import {schoolLayout} from './school-layout.js';
import {fitSite,siteBounds} from './site-fit.js';
import {roomPoint} from './room.js';
import {placeName,placeSeed} from './places.js';

const clamp=(n,lo,hi)=>Math.min(hi,Math.max(lo,n));
const classes={
  primary:['class','library','art','class','music','science','class','commons'],
  technical:['lab','studio','science','class','library','lab','music','class'],
  arts:['music','art','studio','library','class','music','art','science'],
  academy:['science','library','class','studio','music','class','art','lab']
};
export const roomNames={class:'Classroom',library:'Library',art:'Art Studio',music:'Music',
  studio:'Media Lab',science:'Science',lab:'Technology',commons:'Study Hall',gym:'Gymnasium',
  office:'Main Office',cafe:'Cafeteria',hall:'Auditorium',gallery:'Gallery',lounge:'Teachers’ Lounge'};

function character(f){
  const names=f.campus.map(placeName).join(' ');
  const desoto=/hernando de soto/i.test(names);
  const chelsea=/chelsea career/i.test(names);
  const primary=desoto||/\bp\.?\s?s\.?\s?\d|elementary|primary|early childhood|kinder/i.test(names);
  const program=primary?'primary':/career|engineer|technology|technical|computer|stem\b/i.test(names)?'technical':
    /\barts?\b|music|dance|drama|theat[re]|performing|design/i.test(names)?'arts':'academy';
  const style=chelsea?'stone':desoto?'brick':/broome street/i.test(names)?'modern':
    ['brick','stone','modern','brick','modern'][f.seed%5];
  return {program,style,desoto,chelsea};
}

// The registry knows the outside of each campus. Lay out the interior in
// metres from the same wall that was used to locate the school's address.
// Allow the entrance to lie off-centre, as on a narrow corner parcel.
function halls(f){
  const {lo,hi,depth,width,rise}=f;
  const mid=clamp(0,lo+2.18,hi-2.18);
  const cross=clamp(.14*depth+.96,3.26,4.24);
  const first=clamp(depth*.382,3.02,Math.min(10.25,depth-cross-5.8));
  const back=first+cross;
  const lobby=clamp(.165*width,4.5,7.65);
  const left=mid-lobby/2-lo<4.05?lo:mid-lobby/2;
  const right=hi-mid-lobby/2<4.05?hi:mid+lobby/2;
  const half=clamp(.061*width,1.86,2.4);
  const axis=clamp(mid,lo+half+.22,hi-half-.22);
  const count=Math.ceil(rise/.35),run=Math.min(.306,(depth-back-2.04)/count);
  const start=back+.22,turn=start+count*run;
  const end=turn+clamp(depth-turn-.12,1.5,2.16);
  const stair={l:axis-half,r:axis+half,mid:axis,half,start,turn,end,run,count,angle:Math.atan2(-f.nx,-f.nz)};
  const lobbyPlan={l:left,r:right,start:0,end:first,mid};
  return {cross:{start:first,end:back},lobby:lobbyPlan,stair};
}

// Room doors all face a continuous cross hall. For a deep lot, the larger
// wing shares a return corridor with the room behind the stair. A two-level
// assembly room has a gallery wall in place of an upper door.
function planLevel(f,k){
  const S=f.stair,H=f.cross,L=f.lobby;
  const {lo,hi,depth,program,seed}=f;
  const floor={k,y:k*f.rise,rooms:[],walls:[],fixtures:[],seats:[]};
  const rooms=floor.rooms,primary=program==='primary',roomList=classes[program];
  let visited=0;
  function wing(l,r,start,end,face,type){
    if(r-l<.16 || end-start<.16)return;
    if(r-l<3.8 || end-start<3.68)type='gallery';
    if(!type)type=roomList[((seed>>>9)+k*3+visited++)%roomList.length];
    const tall=type==='gym'||type==='hall';
    const atrium=tall && k===1;
    const span=r-l;
    const n=rooms.length+1;
    const center=(l+r)*.5;
    const door=face===0 || face===Math.PI
      ?center:(start+end)/2;
    const width=Math.min(2.18,tall||type==='cafe'?2.14:1.44);
    const height=tall?2*f.rise:f.rise;
    const id=(k+1)*100+n;
    rooms.push({k,l,r,start,end,span,center,face,door,width,type,height,atrium,
      id,name:roomNames[type],seed:(seed+id*347)>>>0});
  }
  function divide(l,r,start,end,face,lead){
    if(r-l<.16)return;
    const parts=Math.max(1,Math.round((r-l)/(primary?7.49:8.5)));
    for(let i=0;i<parts;i++){
      const a=l+(r-l)*i/parts,b=l+(r-l)*(i+1)/parts;
      wing(a,b,start,end,face,i===(a+b<0?parts-1:0)?lead:null);
    }
  }
  // The two wings at street level host the public rooms. Upstairs the
  // same windows light quieter classrooms, reading rooms and studios.
  divide(lo,L.l,0,H.start,Math.PI,!k?'office':k===1?'library':null);
  divide(L.r,hi,0,H.start,Math.PI,!k?'cafe':k===1?'class':null);

  const rear=depth-H.end;
  const deep=depth-S.end>=5.24 && Math.max(S.l-lo,hi-S.r)>7.31;
  const returnRight=hi-S.r>=S.l-lo;
  const returnWidth=deep?3.04:0;
  const smallLeft=S.l-lo<(hi-S.r);
  const right=S.r+(returnRight?returnWidth:0),left=S.l-(returnRight?0:returnWidth);
  if(deep){
    floor.returnHall=returnRight?{l:S.r,r:right}:{l:left,r:S.l};
    const face=returnRight?-Math.PI/2:Math.PI/2;
    wing(S.l,S.r,S.end,depth,face,k?primary?'art':'lounge':'commons');
  }

  // One assembly space per building, on the side with the most
  // usable span after allowing for the return hall.
  const assemblyLeft=deep?returnRight:left-lo>=hi-right;
  for(const [l,r,small] of [[lo,left,smallLeft],[right,hi,!smallLeft]]){
    const beside=deep && (returnRight?r===hi:l===lo);
    if(rear>9.2 && r-l>=9.7 && !beside && assemblyLeft===(l===lo) && k<2 && f.levels>=2){
      const theater=program==='arts' || program==='academy' && (seed>>>6)%2;
      const span=r-l<25.5?r-l:20.25;
      const a=r===hi?r-span:l;
      const b=a+span;
      divide(l,a,H.end,depth,0);
      wing(a,b,H.end,depth,0,theater?'hall':'gym');
      divide(b,r,H.end,depth,0);
    }else if(beside){
      // Classroom doors off the return corridor, never through another room.
      const face=returnRight?Math.PI/2:-Math.PI/2;
      const rows=Math.max(1,Math.round(rear/8.85));
      for(let row=0;row<rows;row++){
        const a=H.end+rear*row/rows,b=H.end+rear*(row+1)/rows;
        wing(l,r,a,b,face,!k&&!row?program==='technical'?'lab':primary?'art':'science':null);
      }
    }else divide(l,r,H.end,depth,0,!k && small?(program==='technical'?'lab':primary?'class':'science'):null);
  }
  return floor;
}

export function* schoolLevels(f){
  const floors=[];
  for(let i=0;i<f.levels;i++){
    const level=planLevel(f,i);
    schoolLayout(f,level);floors.push(level);
    yield;
  }
  f.floors=floors;
}

export function schoolPlan(front,neighbors=[],ground=()=>0,fitOnly=false){
  if(front.place.kind!=='school' || front.building?.height<4.4)return;
  const f=fitSite(front,neighbors,{minWidth:12,maxWidth:52,minDepth:13.5,maxDepth:34,opening:4.55});
  if(!f)return;
  const id=front.building.id;
  const names=[front,...neighbors.filter(t=>t!==front&&t.place.kind==='school'&&
    (t.building===front.building||id!=null&&t.building?.id===id))];
  f.campus=Array.from(new Map(names.map(t=>[t.place.id,t.place])).values()).sort((a,b)=>String(a.id).localeCompare(String(b.id)));
  f.seed=placeSeed({name:String(id??front.place.id),x:f.campus[0].x,z:f.campus[0].z});
  f.kind='school';
  Object.assign(f,character(f),siteBounds(f));
  // The survey does not always meet grade at both ends. Ramp the lobby
  // up to the highest point of the room so no terrain rises through a desk.
  const height=(a,b)=>ground(...roomPoint(f,a,b));
  const street=height(0,0)+.053;
  let floor=street+.025;
  for(let j=0;j<=7;j++)for(let i=0;i<=9;i++)
    floor=Math.max(floor,height(f.lo+.18+(f.width-.36)*i/9,.1+(f.depth-.2)*j/7)+.07);
  const inside=(f.building.height??10.4)-.43-(floor-street);
  if(!Number.isFinite(floor+street) || floor-street>1.5 || inside<3.65)return;
  const levels=clamp(Math.floor(inside/3.83),1,3),rise=Math.min(inside/levels,f.style==='modern'?4.16:4.39);
  Object.assign(f,{street,floor,levels,rise,ceiling:levels*rise});
  Object.assign(f,halls(f));
  f.ramp=Math.min(4.85,f.lobby.end-.42);
  if(floor-street>f.ramp*.31 || f.stair.end>f.depth-.03)return;
  if(!fitOnly)for(const _ of schoolLevels(f)){}
  return f;
}
