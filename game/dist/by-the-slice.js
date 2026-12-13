import {Vector3} from './vendor/three.module.min.js';
import {roomPoint} from './room.js';

// The tray and each slice sit in the room's existing material batch.
// A sauce tile is mapped continuously across all pieces of the same pie.
const metal=0xaeb5b7,bottom=0x6d6863,rim=0xcfd0d2;
const bake=[0xb96529,0xe5a15c,0xcb792b,0xd89750,0x864222,0xb76524,0xc48245,0xda8d43];

function ingredients(m,t,servings,shape){
  const {a,b,y,w,more:{kind}}=t;
  // Flatten all of a pie's top facets into one indexed patch.
  const position=[],uv=[],index=[];
  const vertex=(x,z,h)=>{
    position.push(x,z,h);uv.push(.5+x/w,.5+z/w);return uv.length/2-1;
  };
  const pieces=[];
  function cut(x,z,base){
    const part={a:a+x,b:b+z,start:m.mark(),first:position.length,base};
    return ()=>{
      part.end=m.mark();part.last=position.length;
      pieces.push(part);
    };
  }
  shape(vertex,index,cut);
  const faces=m.mark();
  for(const part of pieces){part.first+=faces;part.last+=faces;}
  pieces.sort((l,r)=>l.a-r.a || l.b-r.b);
  servings.push({tray:t,pieces});
  m.indexed({position,uv,print:kind===8?6:kind},index,(x,z,h)=>[a+x,b+z,y+h],()=>[0xffffff,8]);
}

function roundPie(m,t,servings){
  const {a,b,w,y,more:{missing,seed,kind}}=t,rad=w*.5;
  m.lathe(a,b,[[y,rad-.016],[y+.004,rad-.006],[y+.013,rad],[y+.015,rad-.003],[y+.008,rad-.014]],metal,5,40);
  m.lathe(a,b,[[y+.008,rad-.033],[y+.009,rad-.036]],bottom,5,36);
  m.lathe(a,b,[[y+.009,rad-.035],[y+.01,rad-.037]],0x99958c,5,36);
  const cnt=8,arc=2*Math.PI/cnt,offset=seed%13*.074-.47;
  const thick=kind===6?.039:.026;
  const n=5;
  ingredients(m,t,servings,(put,tri,cut)=>{
    for(let i=missing;i<cnt;i++){
      const angle=i*arc+offset,ctr=angle+arc/2;
      const shift=.003+((seed+i)%4===1?.006:0);
      const x0=Math.cos(ctr)*shift,z0=Math.sin(ctr)*shift;
      const finish=cut(x0+Math.cos(ctr)*rad*.62,z0+Math.sin(ctr)*rad*.62,y+.011);
      const tip=put(x0,z0,thick-.003);
      let prev;
      const crust=[],edge=[];
      const arcSeeds=seed%543;
      for(let j=0;j<=n;j++){
        const phi=angle+arc*j/n,theta=i*n+j;
        const x=Math.cos(phi),z=Math.sin(phi);
        const r=rad-.019+.003*Math.sin(arcSeeds+theta*3.38);
        const p=(d,h)=>[a+x0+d*x,b+z0+d*z,y+h];
        const rise=thick+.0027*Math.cos(theta*1.712)+.002*Math.sin(arcSeeds+4.3*theta);
        const inner=put(x0+(r-.02)*.624*x,z0+(r-.02)*.624*z,thick+.0035*Math.sin(arcSeeds+theta*2.48));
        const outer=put(x0+(r-.02)*x,z0+(r-.02)*z,rise);
        if(prev){
          tri.push(tip,prev.inner,inner,prev.inner,prev.outer,outer,prev.inner,outer,inner);
        }
        prev={inner,outer};
        const top=rise+.010+.006*Math.sin(theta*2.43+arcSeeds);
        crust.push([p(r-.023,rise-.006),p(r-.018,top-.004),p(r-.009,top),p(r-.002,top-.007),
          p(r,.016),p(r-.006,.011),p(r-.021,.011)]);
        edge.push([p(r-.022,.011),p(r-.020,rise-.003),p(r-.026,rise+.0006)]);
        if(j===0 || j===n){
          m.quad([a+x0,b+z0,y+.011],p(r-.018,.011),p(r-.018,rise),[a+x0,b+z0,y+thick-.003],0xd89a50,9);
        }
        if(j>0 && (theta+arcSeeds)%4===0){
          const q=p(r-.009,top-.0016);
          m.lathe(q[0],q[1],[[q[2],.006],[q[2]+.0038,.003]],0x5b2714,9,5);
        }
      }
      m.skin(crust,bake[(i+seed)%8],9);
      m.skin(edge,kind===2?0xd6bd7b:0x9d3c12,8);
      finish();
    }
  });
}

function panPie(m,t,servings){
  const {a,b,w,y,more:{kind,missing}}=t;
  m.rounded(a,b,w,w,.014,y,.024,bottom,5);
  for(const side of [-1,1]){
    const offset=side*(w/2-.007);
    m.box(a,b+offset,w-.009,.011,.029,y+.008,metal,5);
    m.box(a+offset,b,.011,w-.009,.029,y+.008,metal,5);
  }
  ingredients(m,t,servings,(put,tri,cut)=>{
    const step=(w-.038)/3,r=step/2-.0017,q=r-.009;
    for(let j=missing;j<9;j++){
      const z=(j%3-1)*step,x=(1-Math.floor(j/3))*step;
      const finish=cut(x,z,y+.014);
      m.rounded(a+x,b+z,2*r,2*r,.031,y+.014,.017,bake[(kind+j)%8],9);
      if(kind===8){
        // Toasted fine crumbs form the blond top of a Palermo square.
        m.rounded(a+x,b+z,q*2,q*2,.007,y+.048,.012,0xc98043,9);
        for(let k=0;k<19;k++){
          const jx=Math.sin(k*57+j*4)*q*.82,jz=Math.cos(k*16+j)*q*.84;
          const s=.008+.004*Math.sin(k*35);
          m.lathe(a+x+jx,b+z+jz,[[y+.054,s],[y+.058,.002]],bake[(k+j)%8],9,5);
        }
      }
      const center=put(x,z,.049-.004*(j%2));
      let prev;
      for(const [u,v] of [[-1,-1],[1,-1],[1,1],[-1,1],[-1,-1]]){
        const cur=put(x+q*u,z+q*v,.046);
        if(prev)tri.push(center,prev,cur);
        prev=cur;
      }
      finish();
    }
  });
}

export function pizzaTray(m,t,servings){
  if(t.more.square)panPie(m,t,servings);
  else roundPie(m,t,servings);
}

// Lift the existing crust and its own patch of the topping texture from
// the room batch. There is no second pizza model under the cook's hands.
export function caseOrders(room,floor,servings,mesh){
  const positions=mesh.geometry.getAttribute('position'),normals=mesh.geometry.getAttribute('normal');
  function mark(buffer,start,length){
    if(buffer.updateRanges.length>62){
      buffer.clearUpdateRanges();buffer.addUpdateRange(0,buffer.array.length);
    }else buffer.addUpdateRange(start,length);
    buffer.needsUpdate=true;
  }
  function portion(tray,p){
    const [x,z]=roomPoint(room,p.a,p.b),y=floor+p.base;
    const ranges=[[p.start,p.end],[p.first,p.last]].map(([start,end])=>
      [start,positions.array.slice(start,end),normals.array.slice(start,end)]);
    let state='ready',heading;
    function move(cx,cy,cz,angle=0,hide=false){
      const c=Math.cos(angle),s=Math.sin(angle);
      const data=positions.array,n=normals.array;
      for(const [start,source,original] of ranges){
        for(let i=0;i<source.length;i+=3){
          const dx=source[i]-x,dz=source[i+2]-z;
          data[start+i]=hide?x:cx+c*dx+s*dz;
          data[start+i+1]=hide?y:cy+(source[i+1]-y);
          data[start+i+2]=hide?z:cz+c*dz-s*dx;
          n[start+i]=c*original[i]+s*original[i+2];
          n[start+i+2]=c*original[i+2]-s*original[i];
        }
        mark(positions,start,source.length);
        mark(normals,start,source.length);
      }
    }
    return {
      a:p.a,b:p.b,x,y,z,base:p.base,tray,
      get status(){return state;},
      reserve(){state='ordered';heading=undefined;},
      lift(point,rotation){
        if(state!=='ordered')return;
        // Storefronts place the room group on the street's surveyed floor.
        // The peel is in world space. Capture the heading at pickup so
        // the crust never swivels on the metal as the server turns.
        const tip=mesh.worldToLocal(new Vector3(point.x,point.y,point.z));
        let angle=0;
        if(rotation){
          const forward=new Vector3(0,0,1).applyQuaternion(rotation);
          const yaw=Math.atan2(forward.x,forward.z);
          heading??=yaw;
          angle=yaw-heading;
        }
        move(tip.x,tip.y,tip.z,angle);
      },
      serve(){if(state==='ordered'){move(x,y,z,0,true);state='sold';}},
      restore(){if(state!=='ready'){move(x,y,z);state='ready';}}
    };
  }
  const stock=new Map();
  for(const {tray,pieces} of servings){
    if(!stock.has(tray.more.order))stock.set(tray.more.order,[]);
    stock.get(tray.more.order).push(...pieces.map(piece=>portion(tray,piece)));
  }
  return name=>{
    const portions=stock.get(name);
    if(!portions?.length)return;
    // Bring out a fresh pie when the next order arrives for an empty pan.
    if(portions.every(p=>p.status==='sold'))for(const p of portions)p.restore();
    const piece=portions.find(p=>p.status==='ready');
    piece?.reserve();
    return piece;
  };
}
