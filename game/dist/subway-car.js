import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {CAR_BAYS, CAR_CENTRES, CAR_FLOOR, TRAIN_X} from './subway-seating.js';

const cream=0xe7e6df,steel=0xb9c0c1,polish=0xd0d2d1,brushed=0xa4a7a6;
const gap=0x28292a,seal=0x1c1f22,lip=0x6a6c6c,glazing=0xe3f5f4;

// The +Z face looks into the car. Build the wall round the opening so
// every sightline through the rubber and both rebates reaches real glass.
function pane({body,glass},x,y,w,h,depth,outer,inner=cream){
  const radius=Math.min(.155,w*.26,h*.27);
  const ring=(inset,z)=>{
    const points=[];
    for(let k=0;k<4;k++)for(let i=0;i<=5;i++){
      const a=(k+i/5)*Math.PI/2;
      points.push([x+(k===1||k===2?-1:1)*(w*.5-radius)+(radius-inset)*Math.cos(a),
        y+(k<2?1:-1)*(h*.5-radius)+(radius-inset)*Math.sin(a),z]);
    }
    return points;
  };
  const flat=(inset,z)=>ring(inset,z).map(([u,v])=>new THREE.Vector2(u,v));
  for(const side of [-1,1]){
    const z=depth*side, finish=side<0?4:0;
    const edge=ring(0,z);
    const corners=edge.map(([u,v])=>[x+Math.sign(u-x)*w*.5,y+Math.sign(v-y)*h*.5,z]);
    // Only the corner fillets remain after the large flat panels are
    // installed. Avoid duplicate vertices along their straight edges.
    for(let k=0;k<4;k++){
      const points=edge.slice(k*6,k*6+6);
      points.push(corners[k*6]);
      const g=new THREE.BufferGeometry();
      g.setAttribute('position',new THREE.Float32BufferAttribute(points.flat(),3));
      const triangles=[];
      for(let i=0;i<5;i++)triangles.push(...(side>0?[6,i+1,i]:[6,i,i+1]));
      g.setIndex(triangles);g.computeVertexNormals();
      body.add(g,side<0?outer:inner,finish);
    }
    const bead=(a,b,r,s,c,f)=>{
      const face=ring(a,b*side),back=ring(r,s*side);
      body.loft(side>0?[back,face]:[face,back],c,f,false,true);
    };
    bead(0,depth,.014,depth+.007,polish,1);
    bead(.014,depth+.007,.022,depth+.006,steel,1);
    bead(.022,depth+.006,.044,depth*.38,side>0?brushed:steel,4);
    bead(.044,depth*.38,.052,depth*.41,seal,0);
    bead(.052,depth*.41,.062,0,gap,0);
  }
  glass.add(new THREE.ShapeGeometry(new THREE.Shape(flat(.061,0))),glazing);
}

function sideWall(){
  const body=builder(),glass=builder(),shell={body,glass};
  const panel=(x,y,w,h)=>{
    body.box(x,y,.05,w,h,.016,cream);
    body.box(x,y,-.05,w,h,.016,brushed,4);
  };
  const top=2.082,bottom=.977;
  for(const {offset:x,width:w,count} of CAR_BAYS){
    panel(x,bottom*.5,w,bottom);
    for(const y of [.28,.337,.394,.451,.508,.565,.622]){
      body.box(x,y,-.061,w-.028,.019,.016,steel,4,-.16);
      body.box(x,y-.011,-.061,w-.028,.004,.011,lip,4);
    }
    const odd=count===4;
    const width=odd?1.276:1.078,centres=odd?[x]:[x-.838,x+.838];
    let cursor=x-w/2;
    for(const cx of centres){
      panel((cursor+cx-width/2)/2,(top+bottom)/2,cx-width/2-cursor,top-bottom);
      pane(shell,cx,(top+bottom)/2,width,top-bottom,.058,brushed);
      cursor=cx+width/2;
    }
    panel((cursor+x+w/2)/2,(top+bottom)/2,x+w/2-cursor,top-bottom);
    body.box(x,.975,.063,w,.021,.036,steel,1);
    body.box(x,.949,.06,w,.014,.02,lip,4);
    body.box(x,.094,.061,w,.15,.014,lip,4);
    for(const sign of [-1,1]){
      const end=x+sign*w/2;
      body.box(end-sign*.021,1.04,.055,.042,2.08,.035,steel,1);
      body.box(end-sign*.026,1.04,-.056,.052,2.08,.034,steel,4);
    }
  }
  // Leave a real pocket between the inner and outer wall skins. The
  // sliding panels, their glass and rubber seals retract into this gap.
  panel(0,2.357,19.56,.55);
  for(const x of [-6,0,6]){
    for(const sign of [-1,1]){
      for(const side of [-1,1])body.box(x+sign*.797,1.04,side*.056,.014,2.08,.03,seal);
      body.box(x+sign*.84,1.04,-.071,.017,2.08,.018,lip,4);
    }
    body.box(x,2.096,0,1.654,.033,.145,brushed,4);
    body.box(x,2.071,.034,1.597,.016,.029,seal);
    body.box(x,2.078,.091,1.259,.104,.024,steel,1);
    body.box(x,CAR_FLOOR,0,1.612,.016,.18,steel,4);
    for(const dz of [-.056,-.038,.041,.059])body.box(x,CAR_FLOOR+.009,dz,1.595,.0025,.007,gap);
    body.box(x,2.165,-.076,.198,.039,.045,gap);
    body.box(x,2.165,-.101,.157,.024,.006,0xf49c48,7);
  }
  for(const y of [.067,.766,2.588]){
    // A continuous rain gutter over the doors. Sill strips stop at the jambs.
    const strip=(x,l)=>body.box(x,y,-.07,l,.023,.025,steel,1);
    if(y>2)strip(0,19.58);
    else for(const {offset,width} of CAR_BAYS)strip(offset,width-.016);
  }
  return shell;
}

function door(){
  const body=builder(),glass=builder(),shell={body,glass};
  const w=.798,opening=.488,bottom=1.003,top=1.981;
  body.box(0,(.026+bottom)/2,0,w,bottom-.026,.058,steel,4);
  body.box(0,(top+2.073)/2,0,w,2.073-top,.058,steel,4);
  for(const sign of [-1,1]){
    body.box(sign*(w+opening)/4,(top+bottom)/2,0,(w-opening)/2,top-bottom,.058,steel,4);
    body.box(sign*.39,1.05,0,.02,2.05,.074,gap);
    for(const side of [-1,1]){
      body.box(sign*.365,1.05,side*.032,.009,2.043,.009,polish,1);
    }
  }
  for(const side of [-1,1]){
    body.box(0,.197,side*.032,.758,.314,.005,brushed,4);
    body.box(0,.356,side*.035,.752,.009,.004,lip,4);
  }
  pane(shell,0,(top+bottom)/2,opening,top-bottom,.029,steel,steel);
  return shell;
}

function carEnd(){
  const body=builder(),glass=builder(),shell={body,glass};
  const bottom=1.049,top=1.99,high=(top+bottom)*.5;
  body.box(0,bottom/2,0,2.807,bottom,.111,brushed,4);
  body.box(0,2.31,0,2.807,.64,.111,steel,4);
  for(const x of [-.907,0,.907]){
    pane(shell,x,high,.539,top-bottom,.0555,steel,steel);
  }
  for(const s of [-1,1]){
    body.box(s*.4535,high,0,.368,top-bottom,.111,steel,4);
    body.box(s*1.29,high,0,.227,top-bottom,.111,steel,4);
    body.box(s*.41,1.054,.063,.086,2.1,.042,gap);
    body.box(s*.411,1.054,.085,.056,2.1,.022,brushed,4);
    for(const y of [.27,1.014,1.86])body.box(s*.397,y,.102,.024,.13,.022,steel,1);
    for(const y of [.344,.958]){
      body.rod([s*.626,y,.066],[s*1.17,y,.066],.013,polish,1);
    }
    body.box(s*1.286,.78,.077,.21,1.5,.036,steel,4);
  }
  body.box(0,2.342,.102,2.794,.49,.104,gap);
  body.box(0,2.097,.11,2.804,.034,.119,steel,1);
  body.box(0,.204,.065,.726,.326,.016,brushed,4);
  body.box(0,.946,.072,.32,.057,.022,0xc07c36,4);
  body.rod([-.326,.857,.074],[-.16,.857,.074],.016,steel,1);
  return shell;
}

function carInterior(){
  const m=builder(),length=19.57;
  m.box(0,CAR_FLOOR-.076,0,2.865,.152,19.79,0x454445,5);
  // Trucks share the car batch. The wheel treads meet the railheads at -.97.
  m.box(0,-.329,0,2.63,.38,18.86,gap);
  for(const x of [-.93,.93])for(const z of [-3.53,0,3.53]){
    m.box(x,-.45,z,.72,.443,3.4,0x41474b);
    m.box(x,-.466,z,.757,.048,3.33,seal);
  }
  for(const end of [-7.15,7.15]){
    m.box(0,-.433,end,1.6,.24,3.7,seal);
    for(const z of [end-1.03,end+1.03]){
      m.rod([-1.03,-.6,z],[1.03,-.6,z],.091,seal,0);
      for(const side of [-1,1]){
        const axle=[side,0,0],origin=[side*.748,-.6,z];
        m.turn([[0,.0],[.316,-.055],[.378,-.055],[.37,-.04],[.37,.061],[.284,.061],[.229,.018],[.127,.049],[0,.049]],0x525559,0,16,origin,axle);
        m.rod([side*.875,-.604,z],[side*1.137,-.604,z],.151,gap,0,.146,10,true);
        m.box(side*.98,-.466,z,.184,.266,.45,0x3f4445);
      }
    }
    for(const side of [-1,1])m.box(side*.922,-.463,end,.182,.227,2.37,0x383b3c);
  }
  m.box(0,2.706,0,2.99,.182,19.747,cream,4);
  m.box(0,2.575,0,1.104,.085,length,0xd7d6ce);
  for(const side of [-1,1]){
    const at=x=>side*x;
    m.box(at(1.12),2.343,0,.797,.087,length,cream,0,0,at(-.685));
    m.box(at(.833),2.53,0,.094,.122,length,polish,1);
    m.box(at(.696),2.568,0,.222,.153,length,0xebeae4);
    m.box(at(.534),2.52,0,.088,.1,length,steel,4);
    for(const y of [2.071,2.108]){
      m.box(at(1.37),y,0,.083,.023,length,polish,1);
    }
    for(const x of [.276,.338,.398,.458]){
      m.box(at(x),2.524,0,.029,.021,length,lip,4);
      m.box(at(x-.018),2.516,0,.011,.016,length,cream,4);
    }
    for(let i=-4;i<=4;i++){
      const z=i*2.16;
      m.box(at(.693),2.474,z,.204,.034,2.095,0xfffbee,7);
      m.box(at(.693),2.448,z,.143,.022,2.089,0xfffff3,7);
      m.box(at(.698),2.465,z+1.08,.223,.069,.054,lip,4);
      m.rod([at(.698),2.474,z+1.08],[at(.698),2.412,z+1.08],.035,steel,1);
      m.wire([[.698,2.412],[.696,2.307],[.701,2.256],[.723,2.209],[.814,2.07]].map(([x,y])=>[at(x),y,z+1.08]),.019,polish,1,9);
      m.rod([at(.811),2.07,z+1.044],[at(.811),2.07,z+1.116],.034,steel,1);
    }
    // End each run at a hanger. The span above the middle doorway
    // stays clear so the next stops can be read from the aisle.
    for(const sign of [-1,1]){
      m.rod([at(.811),2.071,1.08*sign],[at(.811),2.071,9.72*sign],.021,polish,1,.021,12,true);
      m.rod([at(.811),2.071,1.035*sign],[at(.811),2.071,1.057*sign],.034,polish,1,.034,10,true);
    }
    for(const z of [-9.66,9.66])m.rod([at(.811),2.071,z-.074],[at(.811),2.071,z+.074],.038,lip,1);
  }
  for(let i=-3;i<=3;i++){
    const z=i*2.78;
    m.box(0,2.522,z,1.13,.012,.016,lip,4);
    for(const x of [-.165,.165]){
      m.box(x,2.527,z+.825,.022,.029,1.635,brushed,4);
      m.box(x,2.526,z-.82,.022,.031,1.055,brushed,4);
    }
  }
  return m;
}

function install(parent,name,geometry,mat,poses){
  const mesh=new THREE.InstancedMesh(geometry,mat,poses.length),matrix=new THREE.Matrix4();
  mesh.name=name;
  poses.forEach(([x,z,angle],i)=>mesh.setMatrixAt(i,matrix.makeRotationY(angle).setPosition(x,0,z)));
  parent.add(mesh);
}

// Width of the clear opening is the distance between the leading
// rubber edges. Ease the guides at both ends of their travel.
export function openDoors(leaves,amount){
  const distance=.779*amount*amount*(3-2*amount);
  leaves[0].position.z=-distance;leaves[1].position.z=distance;
}

export function fitCars(train,leaves,fittings,glass){
  const bothSides=[-1,1],walls=sideWall(),ends=carEnd(),doors=door();
  const sides=CAR_CENTRES.flatMap(z=>bothSides.map(d=>[TRAIN_X+d*1.45,z,-d*Math.PI/2]));
  const bulkheads=CAR_CENTRES.flatMap(z=>bothSides.map(d=>[TRAIN_X,z+9.84*d,d<0?0:Math.PI]));
  install(train,'Cabin floor, ceiling and overhead rails',carInterior().geometry(),fittings,CAR_CENTRES.map(z=>[TRAIN_X,z,0]));
  for(const [key,paint,suffix] of [['body',fittings,''],['glass',glass,' glass']]){
    install(train,'Subway car sides'+suffix,walls[key].geometry(),paint,sides);
    install(train,'Subway end doors'+suffix,ends[key].geometry(),paint,bulkheads);
    const leaf=doors[key].geometry();
    const panels=CAR_CENTRES.flatMap(z=>[z-6,z,z+6]);
    install(train,'Opposite doors'+suffix,leaf,paint,panels.flatMap(z=>bothSides.map(d=>[TRAIN_X-1.45,z+d*.4,Math.PI/2])));
    leaves.forEach((group,i)=>install(group,'Platform doors'+suffix,leaf,paint,
      panels.map(z=>[TRAIN_X+1.45,z+(i?.4:-.4),-Math.PI/2])));
  }
}
