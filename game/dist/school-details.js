import {roomFrame,schoolFrame} from './school-layout.js';

const bronze=0xbc945f,wood=0x856340,slate=0x283b41,ink=0x17242c;
const red=0xa54c39,leaf=0x24604d,blue=0x477798,pearl=0xede8d9,paper=0xfff6df;
const splashes=[0xd58745,0xbf4833,0x507d83,0x37556d,0xd59b43,0x4d7b5e];
const at=(n,colors=splashes)=>colors[(n%colors.length+colors.length)%colors.length];

// An elevation in the coordinate system of a room. Positive v goes
// towards its teaching wall. Lettering and relief stand just in front.
function elevation(kit,y,r){
  const {point,face,sin}=r;
  const loc=(x,z,h)=>[...point(x,z),h+y];
  return {
    block:(x,z,w,d,h,up,col,tile=0)=>kit.m.box(...point(x,z),sin?d:w,sin?w:d,h,y+up,col,tile),
    line:(x0,h0,x1,h1,z,radius,tone)=>kit.m.rod(loc(x0,z,h0),loc(x1,z,h1),radius,tone,0,radius,5),
    label:(x,z,h,w,height,text,options)=>kit.sign(...point(x,z),y+h,w,height,text,{face,...options}),
    shape:(x,z,h,w,height,col)=>kit.m.quad(loc(x-w/2,z,h),loc(x-w/2,z,h+height),loc(x+w/2,z,h+height),loc(x+w/2,z,h),col)
  };
}

function notice(wall,x,z,y,width,seed,heading){
  const {block,shape,label}=wall;
  block(x,z,width,.046,1.47,y,wood,4);
  shape(x,z-.026,y+.046,width-.105,1.36,0xb89469);
  if(heading)label(x,z-.03,y+1.093,width-.101,.295,heading,{field:'#24596b',ink:'#ffe5b7'});
  const n=Math.max(2,Math.floor(width/.437));
  for(let i=0;i<n;i++){
    const a=x+width*((i+.5)/n-.5),v=seed+37*i;
    const base=y+.83-(v%3)*.083,tint=at(v),w=width/n-.098;
    for(const [j,up] of [base,base-.52].entries()){
      const tone=j%2?at(i):tint;
      shape(a,z-.032,up-.181,w,.445,paper);
      shape(a,z-.036,up+.156,w-.031,.072,tone);
      if((i+j)%2){
        for(let k=0;k<4;k++)shape(a+.011*(k%2),z-.037,up-.117+.055*k,w*.63,.013,slate);
      }else{
        shape(a,z-.038,up-.151,w-.038,.272,at(v+4));
        for(let k=0;k<3;k++)shape(a+(k-1)*w*.24,z-.043,up-.148,w*.16,.091+((v+k)%3)*.055,tone);
      }
      block(a,z-.051,.024,.013,.021,up+.211,red);
    }
  }
}

const lessons={
  science:['CHEMISTRY   /   BONDS','H  —  O  —  H','WAVES    •    PERIOD'],
  class:['THE CITY IN 1898','ALGEBRA   /   LINES','PERSPECTIVE'],
  art:['FORM   /   COLOUR','LIFE DRAWING','THE COLOUR WHEEL'],
  lab:['CIRCUITS    01','SIGNAL FLOW','ROBOTICS'],
  studio:['LAYOUT    /   TYPE','SHOT LIST   02','FILM LAB'],
  commons:['OPEN STUDY','WRITING GROUP','TUTORING'],
  music:['ENSEMBLE   /   IV','TIME SIGNATURES','SCALES   /   G']
};
function lesson(wall,z,width,r,c){
  const {block,shape,label,line}=wall;
  const music=r.type==='music',w=Math.min(4.23,width-.71),h=music?1.47:1.04;
  const tint=c.primary?0x274b42:0xe2e5e2,chalk=c.primary?pearl:0x385477;
  block(0,z,w+.17,.083,1.5,h,0x657170,5);
  block(0,z-.042,w,.058,1.36,h+.068,tint);
  block(0,z-.133,w,.126,.064,h,0x666b6d,5);
  const writing=z-.076,choice=lessons[r.type]?.[r.seed%3];
  if(choice)label(0,writing,h+1.079,Math.min(2.93,w-.08),.272,choice,
    c.primary?{field:'#274b42',ink:'#f5edd9',bold:500}:{field:'#e2e5e2',ink:'#385477',bold:700});
  if(music){
    for(let i=0;i<5;i++)shape(0,writing,h+.32+i*.125,w-.34,.018,chalk);
    for(let j=0;j<9;j++){
      const u=(j-4)*(w-.6)/9,up=h+.32+((j+r.seed)%5)*.125;
      shape(u,writing-.006,up-.042,.118,.085,chalk);
      shape(u-.053,writing-.006,up,.021,.271,chalk);
    }
  }else if(r.type==='science'||r.type==='lab'){
    for(let q=0;q<3;q++)for(let i=0;i<6;i++){
      const point=j=>[.83*(q-1)+.34*Math.cos(j*Math.PI/3),h+.619+.34*Math.sin(j*Math.PI/3)];
      const p=point(i);
      line(...p,...point(i+1),writing,.012,chalk);
      block(p[0],writing-.017,.095,.062,.09,p[1]-.045,at(i+q));
    }
  }else{
    const t=w*.28,o=h+.57;
    line(t,o-.361,t,o+.391,writing,.011,chalk);
    line(t-.62,o,t+.62,o,writing,.011,chalk);
    for(let j=0;j<12;j++){
      const at=k=>[t-.57+k*.095,o+.282*Math.sin(k*.43+r.seed%4)];
      line(...at(j),...at(j+1),writing,.011,red);
    }
    for(let i=0;i<5;i++){
      const a=-w*.164,up=h+.184+i*.162;
      shape(a,writing,up,w*(.22+i%3*.061),.02,chalk);
      shape(-w*.4,writing,up-.024,.072,.072,i%2?red:blue);
    }
  }
  for(let i=0;i<3;i++)block(-.25+i*.253,z-.13,.163,.037,.046,h+.066,at(i));
  if(c.primary)for(let i=0;i<10;i++)block((i-4.5)*w/10,z,w*.086,.064,.132,h+1.594,at(i));
}

export function* schoolClassrooms(kit,f,c,level){
  for(const r of level.rooms){
    if(r.atrium || ['gym','hall','gallery'].includes(r.type))continue;
    yield;
    const frame=roomFrame(r);
    const facade=elevation(kit,level.y,frame);
    const {width:w,depth:d}=frame;
    if(lessons[r.type] && (r.start!==0||frame.turned))
      lesson(facade,d-.266,w,r,c);
    // Use a side wall free of glazing and bookshelves.
    if(r.type==='library')continue;
    const side=r.start===0?(r.center>0?1:-1):r.seed%2?1:-1;
    const face=side*Math.PI/2;
    const frameSide=schoolFrame(side>0?r.r:r.l,(r.start+r.end)*.5,face);
    let flat=elevation(kit,level.y,{...frameSide,face});
    let span=r.end-r.start;
    if(frame.turned || Math.abs(r.face)===Math.PI/2){
      flat=elevation(kit,level.y,{...schoolFrame(r.center,r.end,0),face:0});
      span=r.span;
    }
    const width=Math.min(span-1.15,3.21);
    if(frame.turned){
      if(span>6.2)notice(flat,(span+1.61)/4,-.168,1.05,Math.min(2.06,(span-2.35)/2),r.seed);
    }else if(r.type==='cafe'){
      const {label,block}=flat;
      block(0,-.167,width,.092,1.659,1.19,c.band);
      label(0,-.22,2.354,width-.16,.386,'SCHOOL LUNCH',{field:c.field,ink:c.ink});
      for(const [j,text] of ['BAKED ZITI   /   GREENS','APPLE   •   MILK','BREAKFAST    7:30'].entries()){
        label(0,-.22,2.011-j*.317,width-.16,.243,text,{field:'#31423c',bold:600});
      }
    }else if(width>1.48)notice(flat,0,-.215,1.029,width,r.seed,
      r.type==='office'?'VISITOR INFORMATION':r.type==='music'?'CONCERT CALENDAR':'STUDENT WORK');
  }
}

// Circular brass and terrazzo inlay at the turn from the lobby to the hall.
function mosaic(kit,c,f){
  const {lathe,rod,quad}=kit.m;
  const r=Math.min(1.45,f.cross.start/5+ .31),z=f.cross.start+.711;
  const bands=[[1,bronze],[.967,c.band],[.89,bronze],[.866,paper],[.81,slate],[.79,0xc1b299]];
  for(const [j,[w,tint]] of bands.entries()){
    const up=.017+j*.001;
    lathe(0,z,[[up-.004,r*w],[up,r*w]],tint,0,48);
  }
  const place=(angle,k,up)=>[Math.sin(angle)*k*r,z+Math.cos(angle)*k*r,up];
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6;
    const v=i%3===0?.78:.57;
    quad(place(a,.147,.027),place(a-.33,.312,.027),place(a,v,.027),place(a+.33,.312,.027),i%2?c.band:0xb57240);
    rod(place(a,.846,.026),place(a,.938,.026),.017,bronze);
  }
  lathe(0,z,[[.023,.18],[.032,.18]],bronze,5,18);
}
export function schoolLobby(kit,f,c){
  const {box,rod}=kit.m;
  const {l,r,end}=f.lobby;
  mosaic(kit,c,f);
  for(const {k,y} of f.floors){
    const face=Math.PI/2,side=elevation(kit,y,{...schoolFrame(r,(end+.2)/2,face),face});
    const width=Math.min(4.37,end-.81);
    if(f.desoto && !k){
      // Original river pattern in cast, coloured blocks.
      const n=Math.floor(width/.207);
      for(let i=0;i<n;i++)for(let j=0;j<10;j++){
        const band=j+Math.sin(.41*i)*2.19;
        const tone=band<2?blue:band<4.12?0x70bdb1:band<6.45?0xb9ded0:band<8.22?0xf0c47b:0xd06549;
        side.block((i+.5-n/2)*.207,-.125,.191,.127,.191,.338+j*.207,tone,5);
        side.shape((i+.5-n/2)*.207,-.191,.507+j*.207,.164,.009,pearl);
      }
    }else notice(side,0,-.134,.923,width,k+f.seed,k?'THIS WEEK':'COMMUNITY BOARD');
    const wall=schoolFrame(l,(end+.2)/2,-face);
    const office=elevation(kit,y,{...wall,face:-face});
    office.block(0,-.154,Math.min(3.48,width),.121,.581,2.458,slate);
    const mark=k?f.campus[k]?.name?.toUpperCase()||['','LIBRARY   /   LABS','CLASSROOMS'][k]:'MAIN OFFICE';
    office.label(0,-.218,2.507,Math.min(3.382,width-.04),.488,mark,{field:c.field,ink:c.ink,large:true});
    // A short run of banners and an acoustic wall at the end of each hall.
    for(const s of [-1,1]){
      const z=f.cross.start+.611,accent=c.accent[k];
      const available=(s>0?f.hi:-f.lo)-f.stair.half;
      if(available<4.64)continue;
      const x=s*(f.stair.half+Math.min(available/2,5.4));
      const txt=k===0?s>0?'CAFETERIA':'OFFICE':'ROOMS   '+(100*(k+1)+1)+' – '+(100*(k+1)+f.floors[k].rooms.length);
      const width=Math.min(2.79,available-.7);
      box(x,z,width,.133,.423,y+2.72,accent);
      for(const u of [-.4,.4])rod([x+width*u,z,y+3.102],[x+width*u,z,y+f.rise-.23],.018,slate);
      for(const d of [-1,1])kit.sign(x,z+d*.069,y+2.756,width-.067,.334,txt,{face:d>0?Math.PI:0,field:c.field});
    }
  }
}

function auditorium(kit,c,r){
  const {span:w,center:x,end:y,start:s}=r,{box,rod}=kit.m;
  const height=r.height-.63;
  const inside=0x292631,drape=0x812735;
  box(x,y-.431,w-.31,.391,height,.401,inside);
  box(x,y-.675,w*.55,.12,3.34,1.861,0xd6d3cc);
  box(x,y-.711,w*.55+.188,.114,.132,1.869,slate);
  box(x,y-.711,w*.55+.188,.114,.132,5.141,slate);
  const count=Math.ceil(w/.29);
  for(let j=0;j<count;j++){
    const a=x+w*((j+.5)/count-.5),side=Math.abs(a-x)>w*.284;
    const drop=side?height-.28:Math.min(height-4.94,1.18+.29*Math.cos(j*.13));
    box(a,y-1.16-.112*(j%2),w/count+.04,.314,drop,height-drop+.44,j%2?0x61192b:drape,4);
  }
  // Stage edge, lectern, spot bar and two banks of acoustic fins.
  box(x,y-3.19,w-.28,.125,.114,.534,bronze);
  const u=x+w*.21;
  box(u,y-2.37,.75,.45,1.14,.638,wood,4);
  box(u,y-2.37,.84,.53,.089,1.757,bronze);
  rod([u,y-2.445,1.8],[u,y-2.266,2.125],.013,ink);
  rod([u,y-2.302,2.08],[u,y-2.201,2.18],.041,ink);
  rod([r.l+.16,y-4.53,height-.53],[r.r-.16,y-4.53,height-.53],.065,slate);
  for(let j=0;j<9;j++){
    const a=x+w*(j-4)/11;
    rod([a,y-4.53,height-.53],[a,y-4.318,height-.775],.163,ink);
    rod([a,y-4.317,height-.776],[a,y-4.29,height-.802],.135,0xffd390,7);
  }
  for(const v of [r.l+.177,r.r-.177]){
    for(let a=s+.33;a<y-1.72;a+=.414)box(v,a,.117,.217,height*.57,height*.216,wood,4);
  }
  const name=c.primary?'ASSEMBLY':'PERFORMING ARTS';
  kit.sign(x,y-1.436,height-.62,Math.min(w-.21,5.64),.632,name,{field:'#561a2f',ink:'#eec799',large:true});
}

function gymnasium(kit,c,r){
  const {box,rod}=kit.m;
  const x=r.center,y=(r.start+r.end)/2;
  const along=r.span>r.end-r.start;
  const length=(along?r.span:r.end-r.start)-3.423,w=(along?r.end-r.start:r.span)-3.62;
  const pos=(a,b,h=.032)=>along?[x+b,y-a,h]:[x+a,y+b,h];
  const floor=(a,b,wd,d,tone,h)=>box(...pos(a,b).slice(0,2),along?d:wd,along?wd:d,.006,h,tone);
  function arc(a,b,rad,from,to,steps,tone,up=.041){
    let prev;
    for(let i=0;i<=steps;i++){
      const t=from+(to-from)*i/steps;
      const p=pos(a+rad*Math.cos(t),b+rad*Math.sin(t),up);
      if(prev)rod(prev,p,.023,tone,0,.023,4);
      prev=p;
    }
  }
  const stripe=0xf8f1d5;
  box(x,y,r.span-.25,r.end-r.start-.32,.011,.012,0xc99c69,11);
  floor(0,0,w+.62,length+.57,c.band,.023);
  floor(0,0,w,length,0xe3b97c,.029);
  floor(0,0,w,.068,stripe,.036);
  arc(0,0,1.281,0,2*Math.PI,38,stripe);
  const rad=Math.min(w*.46,length*.389),throwLine=Math.min(length*.3,4.3);
  for(const side of [-1,1]){
    const edge=length/2*side,pad=side*(length/2-.653);
    floor(side*w*.5,0,.072,length,stripe,.036);floor(0,edge,w,.071,stripe,.036);
    const paint=Math.min(3.3,w*.53);
    floor(0,edge-side*throwLine*.5,paint,throwLine,0x407384,.035);
    floor(0,edge-side*throwLine,paint,.072,stripe,.043);
    for(const t of [-1,1])floor(t*paint*.5,edge-side*throwLine*.5,.054,throwLine,stripe,.043);
    arc(0,edge-side*throwLine,paint*.45,0,2*Math.PI,28,stripe,.049);
    arc(0,pad,rad,side>0?Math.PI:0,side>0?Math.PI*2:Math.PI,43,stripe,.047);
    const upright=(a,b,width,deep,h,base,tone,tile=0)=>{
      const [x,z]=pos(a,b);
      box(x,z,along?deep:width,along?width:deep,h,base,tone,tile);
    };
    upright(0,edge,1.78,.051,1.078,2.921,pearl);
    upright(0,edge-side*.032,1.67,.037,.939,2.99,slate);
    upright(0,edge-side*.048,1.59,.022,.851,3.034,0xa5c3c7);
    upright(0,edge-side*.071,.646,.048,.498,3.008,pearl);
    upright(0,edge-side*.095,.555,.037,.399,3.068,slate);
    upright(0,edge-side*.167,.19,.245,.058,3.04,red,5);
    const hoop=edge-side*.393;
    arc(0,hoop,.236,0,2*Math.PI,20,0xd44924,3.05);
    for(let i=0;i<13;i++){
      const a=i/13*Math.PI*2,b=a+.46;
      rod(pos(.236*Math.cos(a),hoop+.236*Math.sin(a),3.053),
        pos(.167*Math.cos(b),hoop+.167*Math.sin(b),2.621),.011,pearl);
    }
    arc(0,hoop,.166,0,2*Math.PI,14,pearl,2.621);
    for(const s of [-1,1])rod(pos(.697*s,edge,3.72),pos(.73*s,edge+1.217*side,5.32),.071,slate);
    upright(0,edge+side*1.32,3.82,.244,1.88,.068,c.band);
  }
  // Wall pads and a scoreboard above the observation windows.
  const z=r.end-.327;
  for(const side of [-1,1])for(let i=1;i<=3;i++)
    box(x+side*(r.span/2-.53),r.start+1.18+i*1.23,.143,1.152,1.79,.124,c.band);
  box(x,z,4.13,.181,1.91,4.916,slate);
  kit.sign(x,z-.113,6.201,3.86,.461,'HOME       GUEST',{field:'#1c2a39',ink:c.ink});
  kit.sign(x,z-.114,5.38,3.847,.737,'00     8:00     00',{field:'#172637',ink:'#ffad54',large:true});
  kit.sign(x,z-.111,5.036,2.16,.258,'P E R I O D    1',{field:'#1c2a39',ink:c.ink});
}
export function assemblyRooms(kit,f,c){
  const room=f.floors[0].rooms.find(r=>r.type==='hall'||r.type==='gym');
  if(room?.type==='hall')auditorium(kit,c,room);
  if(room?.type==='gym')gymnasium(kit,c,room);
}
