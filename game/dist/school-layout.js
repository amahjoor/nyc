import {roomPoint} from './room.js';

// The same rectangles drive the model, capsule tests, seating and
// wayfinding. Work from each room's door, even on the return corridor.
export function schoolFrame(a,b,face=0){
  const cos=Math.round(Math.cos(face)),sin=Math.round(Math.sin(face));
  return {cos,sin,point:(u,v)=>[a+cos*u+sin*v,b-sin*u+cos*v]};
}

export function roomFrame(r){
  // Teach across the daylight in street-facing classrooms. Leave the
  // window wall clear for the view from the pavement.
  if(r.start===0 && r.end>5.46 && !['cafe','office','lounge','library','commons'].includes(r.type)){
    const side=r.center>0?1:-1,face=side*Math.PI/2;
    return {...schoolFrame(side>0?r.l:r.r,r.end*.5,face),width:r.end,depth:r.span,face,turned:true};
  }
  const side=Math.abs(r.face)===Math.PI/2;
  const width=side?r.end-r.start:r.span,depth=side?r.span:r.end-r.start;
  const a=side?(r.face>0?r.l:r.r):r.center;
  const b=side?r.door:r.face===0?r.start:r.end;
  return {...schoolFrame(a,b,r.face),width,depth,face:r.face};
}

export function schoolLayout(f,floor){
  const {fixtures,seats,walls,k,y,rooms}=floor,{lo,hi,depth,stair:S,cross:H,lobby:L}=f;
  const boxes=[],segments=new Set();
  function block(a,b,w,d,h=f.rise,low=y,kind,skip){
    boxes.push({l:a-w/2,r:a+w/2,start:b-d/2,end:b+d/2,low,high:low+h,kind,skip});
  }
  function wall(l,r,z,vertical,door=null,purpose='partition',face=0){
    if(r-l<.06)return;
    const id=[vertical,l,r,z].join('/');
    if(segments.has(id))return;
    segments.add(id);
    const panel={l,r,z,vertical,door,purpose,face};
    walls.push(panel);
    const solid=(u,v)=>{
      if(v<=u)return;
      const mid=(u+v)/2;
      if(vertical)block(z,mid,.169,v-u);
      else block(mid,z,v-u,.169);
    };
    if(!door)solid(l,r);
    else{
      solid(l,door.door-door.width/2);
      solid(door.door+door.width/2,r);
    }
  }

  function furnish(type,a,b,w,d,h,face=0,room=null,tone=0){
    const {sin,cos,point}=schoolFrame(a,b,face);
    const obj={type,a,b,w,d,h,face,room,tone};
    fixtures.push(obj);
    block(a,b,sin?d:w,sin?w:d,h,y,type,obj);
    if(!['chair','bench','desk','workbench','terminal','canteen','audience'].includes(type))return;
    const chair=type==='chair',bench=type==='bench'||type==='audience';
    const count=bench?Math.max(1,Math.floor(w/.6)):type==='workbench'||type==='canteen'?2:1;
    for(const sign of type==='canteen'?[1,-1]:[1])for(let i=0;i<count;i++){
      const u=w*((i+.5)/count-.5);
      const v=chair||bench?0:-(d/2-.2)*sign;
      const [x,z]=roomPoint(f,...point(u,v));
      const dx=f.tx*sin-f.nx*cos,dz=f.tz*sin-f.nz*cos;
      const seat={x,z,y:f.floor+y,heading:Math.atan2(dx*sign,dz*sign),seatHeight:.451,school:true,
        back:!bench || type==='audience',fixture:obj,kind:bench?'bench':'chair'};
      seats.push(seat);
    }
  }

  // Keep one complete way through the entrance, across the hall and
  // onto both stair flights. The entry doors swing into the vestibule.
  block(lo,(depth)/2,.38,depth);block(hi,depth/2,.38,depth);
  block((lo+hi)/2,depth,f.width,.4);
  const aperture=1.59;
  const front=(l,r)=>block((l+r)/2,.056,r-l,.416,f.rise+1.7,y-1.7);
  if(k===0){front(lo,-aperture);front(aperture,hi);}
  else block((lo+hi)/2,.056,f.width,.416);
  const mid=(S.l+S.r)/2;
  if(f.levels>1){
    block(mid,(S.turn+S.start)/2,.13,S.turn-S.start+.21);
    if(k===0)block(mid+S.half*.5,S.start,S.half,.19,2.2);
    if(k===f.levels-1)block(mid-S.half*.5,S.start,S.half,.19);
  }else wall(S.l,S.r,S.start,false,null,'display');
  // One wall may be shared by a room and a staircase. Never run
  // the stair guard past the landing and across a door.
  for(const x of [S.l,S.r])if(!rooms.some(r=>r.start===H.end && (r.r===x || r.l===x)))
    wall(H.end,S.end,x,true,null,'stair');
  if(!rooms.some(r=>r.start===S.end))wall(S.l,S.r,S.end,false,null,'stair');

  for(const r of rooms){
    const {l,r:right,start,end,face}=r,side=Math.abs(face)===Math.PI/2;
    const open=r.type!=='gallery' && !r.atrium;
    const solid=r.atrium?'gallery':open?'corridor':'display';
    for(const x of [l,right]){
      if(x===lo || x===hi)continue;
      const entry=side && (face>0?x===l:x===right);
      const glass=start===0 && (x===L.l || x===L.r);
      wall(start,end,x,true,entry&&open?r:null,entry?solid:glass?'glazed':'partition',entry?face:0);
    }
    if(start>0)wall(l,right,start,false,face===0&&open?r:null,face===0?solid:start===H.end?'corridor':'partition');
    if(end<depth)wall(l,right,end,false,face===Math.PI&&open?r:null,face===Math.PI?solid:'partition',Math.PI);
    if(!open)continue;
    const {point,width:w,depth:d,face:direction,turned}=roomFrame(r);
    function item(type,u,v,wd,dp,h,turn=0,tone=0){
      furnish(type,...point(u,v),wd,dp,h,direction+turn,r,tone);
    }
    // An uninterrupted strip just inside every door leads into a
    // centre aisle. A teacher's board or counter occupies the far end.
    const primary=f.program==='primary';
    if(r.type==='gym'){
      for(const s of [-1,1]){
        const n=Math.max(1,Math.floor((d-3.5)/3.65));
        for(let i=0;i<n;i++)item('bench',s*(w*.5-.62),2.36+(i+.5)*(d-4.36)/n,
          (d-4.36)/n-.22,.53,.46,-s*Math.PI/2);
      }
      continue;
    }
    if(r.type==='hall'){
      item('stage',0,d-1.74,w-.48,2.91,.64);
      const rows=Math.max(1,Math.floor((d-5.5)/1.03));
      const span=(w-4.05)/2;
      for(let j=0;j<rows;j++)for(const s of [-1,1])
        item('audience',s*(.92+span/2),1.54+j*1.03,span,.54,.98);
      continue;
    }
    if(r.type==='office'){
      item('reception',-.42,Math.min(2.34,d*.42),Math.min(4.62,w-2.5),.87,1.11,Math.PI);
      if(d>6.4)item('chair',-.56,Math.min(2.34,d*.42)+1.07,.56,.58,.88,Math.PI);
      item('files',w*.5-.48,d-1.1,1.64,.57,1.31,-Math.PI/2);
      if(w>6 && d>6.4){
        for(const sign of [-1,1]){
          item('teacher',sign*w*.276,d-1.9,1.74,.74,.943,Math.PI);
          item('chair',sign*w*.276,d-.956,.56,.58,.88,Math.PI);
        }
        item('files',-w*.5+.48,d-1.45,1.92,.57,1.31,Math.PI/2);
      }
      if(w>5.4)item('bench',-w*.5+.62,1.96,2.42,.48,.47,Math.PI/2);
      continue;
    }
    const library=r.type==='library',cafe=r.type==='cafe';
    if(library){
      const n=Math.max(1,Math.floor((d-.78)/2.5));
      for(const s of [-1,1])for(let i=0;i<n;i++)
        item('books',s*(w*.5-.51),.46+(i+.5)*(d-.92)/n,(d-.92)/n-.04,.46,1.91,-s*Math.PI/2,i);
    }else if(cafe)item('service',0,d-.87,w-.98,.98,1.41,Math.PI);
    else if(r.type==='music'){
      item('piano',0,d-.98,1.81,.79,1.33,Math.PI);
      if(w>6.2 && (!turned||d>6.2))item('cabinet',-w*.5+.56,d-1.12,1.52,.58,1.82,Math.PI/2);
    }else if(d>5.3){
      item(r.type==='science'?'sink':'teacher',-w*.21,d-1.38,Math.min(1.83,w*.4),.73,.89,Math.PI);
      if(w>5.8&&!turned)item('cabinet',w*.5-.54,d-1.25,1.52,.54,1.58,-Math.PI/2);
    }
    const kind=cafe||r.type==='lounge'?'canteen':
      r.type==='lab'||r.type==='studio'?'terminal':r.type==='music'?'chair':
        r.type==='class'?'desk':'workbench';
    const double=kind==='workbench'||kind==='canteen';
    const wd=double?1.63:kind==='chair'?.49:kind==='terminal'?1.08:.78;
    const dp=kind==='canteen'?1.78:kind==='chair'?.49:1.22;
    const span=w/2-(turned?2.34:library?1.65:1.15);
    const cols=Math.min(3,Math.floor((span+.08)/(wd+.29)));
    const usable=d-(cafe?3.62:d>5.3?3.73:2.42);
    const rows=Math.min(6,Math.max(0,Math.floor((usable+.61)/(dp+.61))));
    if(!cols && w>4.24)for(let j=0;j<rows;j++)
      item(kind,0,(turned?1.33:1.79)+dp/2+j*usable/rows,wd,dp,.926,0,j);
    for(let i=0;i<cols;i++)for(let j=0;j<rows;j++)for(const s of [-1,1]){
      const u=s*((turned?.65:.78)+(i+.5)*span/cols),v=1.34+dp/2+j*usable/rows;
      item(kind,u,v,wd,dp,kind==='terminal'?1.3:primary?.78:.91,0,i+j);
    }
  }
  for(const panel of walls){
    // Short locker banks alternate with display cases and glazed transoms.
    if(panel.purpose!=='corridor' || panel.vertical)continue;
    const {l,r,z,door}=panel,side=z===H.end?-1:1;
    const segments=door?[[l+.24,door.door-door.width/2-.31],[door.door+door.width/2+.31,r-.24]]:[[l+.2,r-.2]];
    for(const [a,b] of segments){
      if(b-a<1.16)continue;
      const len=Math.min(b-a,4.37);
      const count=Math.floor(len/.345);
      const tone=Math.round((a+53)*37+k*5);
      furnish(tone%6?'lockers':'case',(a+b)/2,z+side*.304,count*.345,.423,
        f.program==='primary'?1.38:1.88,side===1?0:Math.PI,null,tone);
    }
  }
  if(k && L.r-L.l>=5.6){
    // The windows are behind this seat. Positive local depth looks into the hall.
    furnish('bench',(L.l+L.r)/2,.83,3.24,.47,.46);
  }
  floor.boxes=boxes;
  floor.stages=boxes.filter(w=>w.kind==='stage');
}
