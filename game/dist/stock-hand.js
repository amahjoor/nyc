// A reservation holds a reference to the displayed object. Wrapping is
// a register operation, never a fallback for a missing hand model.
export function stockProp(item){
  return item.model==='phone' || item.model==='ringSample'?'sample-'+item.sku:item.sku;
}

export function wrappedStock(lines){
  let size=0,item=null;
  for(const line of lines){
    if(!line.item)continue;
    item=line.item;
    if(item.form==='frame')size=2;
    else if(item.model==='album' || item.form==='folio')size=Math.max(size,1);
  }
  if(!item)return null;
  const print=(item.tile??(item.model==='phone'?10:5))%16;
  return {item,unpaid:false,wrapped:true,prop:'parcel-'+['','wide-','tall-'][size]+print};
}

const inUse=new WeakSet();
export const displayHeld=fixture=>inUse.has(fixture);

export function liftDisplay(view,fixture,item){
  if(!fixture?.featured || fixture.sku!==item.sku || !view?.group?.userData.giftAt ||
     view.claims?.has(fixture) || displayHeld(fixture))return;
  inUse.add(fixture);
  view.group.userData.giftAt(fixture,false);
  let held=true;
  return ()=>{
    if(!held)return;
    held=false;
    inUse.delete(fixture);
    view.group.userData.giftAt?.(fixture,true);
  };
}

// Pick the side of the register with a counter below and clear space
// above. Work in the building's actual axes even on a skewed frontage.
// Kiosks without a counter use a direct handover after the payment.
export function counterParcel(room,player,clerk,pack,x,y,z){
  if(!clerk || clerk.sitting || clerk.returning || clerk.carry || clerk.serviceOwner ||
      clerk.reaction || clerk.gone || clerk.escape || clerk.preparation || !room.things)return null;
  const {da,db,up}=room.register;
  const f=db-(room.skew||0)*da,length=Math.hypot(f,da);
  const nx=(room.nx*f-da*room.tx)/length,nz=(room.nz*f-da*room.tz)/length;
  if(!Number.isFinite(nx) || (player.x-x)*nx+(player.z-z)*nz<.38 ||
     Math.hypot(player.x-x,player.z-z)>1.26 || Math.hypot(clerk.x-x,clerk.z-z)>1.15)return null;
  const tall=pack.prop.startsWith('parcel-tall-'),wide=pack.prop.startsWith('parcel-wide-');
  const height=tall?.598:wide?.445:.365;
  const half=tall?.265:wide?.184:.142;
  let best=Infinity,parcel=null;
  for(const side of [1,-1]){
    const offset=side*(.264+half),a=room.register.a+db*offset/length,b=room.register.b-da*offset/length;
    const cross=t=>Math.abs(t.a-a)<t.w/2+.042 && Math.abs(t.b-b)<t.d/2+.042;
    if(!room.things.some(t=>t.solid && cross(t) && Math.abs(t.h-up)<.125) ||
       room.things.some(t=>cross(t) && t.h+t.y>up+.056 && t.y<up+height))continue;
    const px=x+offset*(room.tx*f+room.nx*da)/length;
    const pz=z+offset*(room.tz*f+room.nz*da)/length;
    const score=Math.max(Math.hypot(px-clerk.x,pz-clerk.z),Math.hypot(px-player.x,pz-player.z));
    if(score>1.198 || score>=best)continue;
    best=score;
    const hand=(p,a)=>(px-p.x)*Math.cos(a)-(pz-p.z)*Math.sin(a)<-.082?-1:1;
    parcel={id:pack.prop,x:px,z:pz,nx,nz,height,top:y+up,angle:Math.atan2(nx,nz),duration:2.156,
      workerSide:hand(clerk,clerk.heading),side:hand(player,player.angle)};
  }
  return parcel;
}
