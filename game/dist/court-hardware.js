import * as THREE from './vendor/three.module.min.js';
import {Parts} from './transport-models.js';
import {BOARD_TOP,BOARD_BOTTOM,BOARD_HALF,RIM_HEIGHT,RIM_INSIDE,RIM_STEEL} from './basketball.js';

const steel=0x425353,tube=0x364c47,foot=0x778886,ink=0x29434a,orange=0xea5420;
const ice=0xe4ebde;

// One reusable assembly, pivoted at the rim center. Most playgrounds have
// a solid board. A framed clear board suits the larger competition courts.
function boardAssembly(clear){
  const p=new Parts(), x=.381,top=BOARD_TOP-RIM_HEIGHT,bottom=BOARD_BOTTOM-RIM_HEIGHT;
  const mid=(top+bottom)*.5,h=top-bottom,w=2*BOARD_HALF,paint=clear?ice:ink;
  if(!clear)p.box([x+.027,mid,0],[.054,h,w],0xc8d2cc);
  for(const sign of [-1,1]){
    p.box([x+.023,mid,sign*(BOARD_HALF-.017)],[.073,h+.016,.033],steel);
    p.box([x+.023,mid+sign*h*.5,0],[.075,.036,w+.016],steel);
    p.box([x-.005,mid,sign*(BOARD_HALF-.054)],[.012,h-.064,.044],paint);
    p.box([x-.005,mid+sign*(h*.5-.049),0],[.012,.044,w-.074],paint);
    p.box([x-.011,.2286,sign*.2794],[.009,.4572,.0508],paint);
    p.box([x-.011,.2286+sign*.2032,0],[.009,.0508,.6096],paint);
    // Gussets behind the board and the spring mounting plate.
    p.box([x+.069,mid,sign*.34],[.05,h-.07,.051],steel);
    p.rod([x+.08,.71,sign*.34],[x+.67,.34,0],.023,steel);
    p.rod([x+.08,.04,sign*.34],[x+.67,.34,0],.023,steel);
    p.rod([x-.04,-.101,sign*.045],[.209,-.013,sign*.12],.0085,orange);
    for(const z of [-.079,.079])p.rod([x-.031,-.052+.052*sign,z],[x-.021,-.052+.052*sign,z],.012,foot);
  }
  p.box([x-.012,-.05,0],[.021,.169,.205],orange);
  p.box([.302,-.026,0],[.144,.045,.133],orange);
  p.box([.333,-.073,0],[.071,.075,.106],0xb93719);
  p.add(new THREE.TorusGeometry(RIM_INSIDE+RIM_STEEL,RIM_STEEL,9,48),orange,[0,-RIM_STEEL,0],[Math.PI/2,0,0]);
  for(let i=0;i<12;i++){
    const a=i*Math.PI/6,c=Math.cos(a),s=Math.sin(a);
    p.rod([c*.235,-.012,s*.235],[c*.222,-.032,s*.222],.0045,orange);
  }
  const model=p.finish();
  model.name='Basketball goal';
  if(clear){
    const glass=new THREE.Mesh(new THREE.BoxGeometry(.032,h-.025,w-.025),
      new THREE.MeshStandardMaterial({color:0xaed0cf,roughness:.23,transparent:true,opacity:.27,depthWrite:false}));
    glass.name='Backboard glass';
    glass.position.set(x+.016,mid,0);model.add(glass);
  }
  return model;
}

// The loops knot together at staggered heights, with an open throat.
function makeNet(){
  const cords=new Parts();
  function knot(row,i){
    const r=[.222,.206,.168,.139,.133,.14][row];
    const a=(i+.5*(row%2))*Math.PI/6;
    return [r*Math.cos(a),-.03-row*.086,r*Math.sin(a)];
  }
  for(let row=0;row<5;row++)for(let i=0;i<12;i++){
    const a=knot(row,i);
    for(const di of [0,row%2?1:-1])cords.rod(a,knot(row+1,i+di),row===0?.0046:.0032,0xebe9dc);
  }
  const mesh=cords.finish().children[0];
  mesh.name='Basketball net';mesh.castShadow=false;
  return mesh;
}

function chainLink(){
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=64;
  const g=canvas.getContext('2d');
  g.strokeStyle='#30413f';g.lineWidth=3.6;
  for(const i of [-64,0,64]){
    g.beginPath();g.moveTo(i-3,-3);g.lineTo(i+67,67);g.moveTo(i-3,67);g.lineTo(i+67,-3);g.stroke();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.wrapS=map.wrapT=THREE.RepeatWrapping;map.colorSpace=THREE.SRGBColorSpace;
  const wire=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,transparent:true,depthWrite:false,opacity:.88});
  wire.forceSinglePass=true;
  return wire;
}

export function createCourtHardware(){
  const boards=[boardAssembly(false),boardAssembly(true)],net=makeNet(),wire=chainLink();
  return {
    boards,net,wire,
    dispose(){
      wire.map.dispose();wire.dispose();
      for(const board of boards)board.traverse(o=>{
        o.geometry?.dispose();
        if(o.name==='Backboard glass')o.material.dispose();
      });
      net.geometry.dispose();
    }
  };
}

export function courtBench(court){
  return {u:-court.length*.231,v:court.width*.5-.20,height:.45};
}

// Shared world endpoints for the physics rails and the visible backstops.
// Both sides have wide openings. Nothing extends past the surveyed pavement.
export function fitPlayground(court,t,group,deck,world,bodies,bar,hardware){
  const links=[],uv=[],index=[];
  const pipe=(u,y,v,l,h,d,color)=>bar(u,y,v,l,h,d,color);
  const column=(a,b,h,w,color)=>pipe(a,deck(a,b)+h/2,b,w,h,w,color);
  function body(type,u,v,radius,height,half=0,across=false,slope=0){
    const [x,z]=world(u,v),angle=court.angle+(across?Math.PI/2:0);
    bodies.push({id:'court-'+type+':'+x+','+z,x,z,y:deck(u,v),radius,height,half,tx:Math.cos(angle),tz:Math.sin(angle),slope,fixed:true});
  }
  function fence(u,v,du,dv,h){
    const length=Math.hypot(du,dv),n=Math.ceil(length/2.7);
    const along=!!du;
    let lastY=deck(u,v);
    for(let i=0;i<=n;i++){
      const a=u+du*i/n,b=v+dv*i/n,y=deck(a,b);
      column(a,b,h+.045,.069,tube);
      pipe(a,y+h+.045,b,.083,.047,.083,foot);
      if(i){
        const x=a-du/n,z=b-dv/n,mid=(lastY+y)*.5,run=length/n;
        const base=links.length/3;
        for(const [offset,top] of [[0,0],[1,0],[0,1],[1,1]]){
          links.push(x+du*offset/n,(offset?y:lastY)+.08+(h-.08)*top,z+dv*offset/n);
          uv.push(offset*run/.116,top*h/.145);
        }
        index.push(base,base+1,base+2,base+2,base+1,base+3);
        for(const lift of [.09,h*.52,h])pipe((x+a)/2,mid+lift,(z+b)/2,along?run:.048,.044,along?.048:run,tube);
        body('fence',(x+a)/2,(z+b)/2,.055,h,run*.5,!along,(y-lastY)/run);
      }
      lastY=y;
    }
  }
  const l=court.length*.5-.065,w=court.width*.5-.065;
  let scoringNet;
  for(const sign of t.single?[1]:[-1,1]){
    const post=sign*t.post,rim=sign*t.hoop,floor=deck(rim,0),bottom=deck(post,0);
    const hoop=hardware.boards[Number(t.lane>2)].clone();
    hoop.position.set(rim,floor+RIM_HEIGHT,0);hoop.rotation.y=sign===1?0:Math.PI;
    const net=hardware.net.clone();net.position.copy(hoop.position);
    group.add(hoop,net);
    if(sign===1)scoringNet=net;
    const top=floor+RIM_HEIGHT+.344;
    column(post,0,top-bottom,.139,steel);body('post',post,0,.123,top-bottom);
    pipe(post,bottom+.038,0,.34,.076,.32,foot);
    pipe(post,bottom+.96,0,.22,1.78,.22,0x1c3437);
    for(const height of [.22,1.69])pipe(post,bottom+height,0,.226,.042,.226,0x3c5654);
    pipe(sign*((t.post+t.board)/2+.055),top,0,t.post-t.board,.124,.137,steel);
    fence(sign*l,-w,0,w*2,3.18);
    const returnLength=Math.min(l*.29,3.4);
    for(const side of [-1,1])fence(sign===1?l-returnLength:-l,side*w,returnLength,0,3.18);
  }
  const wire=new THREE.BufferGeometry();
  wire.setAttribute('position',new THREE.Float32BufferAttribute(links,3));
  wire.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));wire.setIndex(index);
  const screen=new THREE.Mesh(wire,hardware.wire);screen.name='Playground backstops';group.add(screen);
  const seat=courtBench(court),{u,v}=seat,y=deck(u,v);
  for(const z of [-.16,-.055,.055,.16])pipe(u,y+.426,v+z,2.2,.048,.096,0x425949);
  for(const height of [.625,.75,.875])pipe(u,y+height,v+.16,2.2,.102,.041,0x425949);
  for(const x of [-.89,.89]){
    pipe(u+x,y+.223,v,.059,.446,.315,tube);pipe(u+x,y+.65,v+.15,.049,.564,.043,tube);
  }
  body('bench',u,v,.209,.9,1.02);
  return {scoringNet,dispose:()=>wire.dispose()};
}
