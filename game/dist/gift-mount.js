import {fitGift} from './keepsake-models.js';
import {roomPoint} from './room.js';

// In a corner shop the wall can lean in plan. Use a true perpendicular
// to the shelf edge. The mounting frame has no shear, so a print remains
// the same shape as the shopper lifts it free of its brass stand.
export function giftMount(room,t){
  if(!t.face || !t.featured)return null;
  const [da,db]=t.face,skew=room.skew||0;
  const width=da?t.d:t.w,depth=da?t.w:t.d;
  let u=0,v,y,w,h,enlarge=1;
  if(t.shape==='giftBay'){
    const step=(t.h-.729)/4;
    y=.664+step;v=.043;w=width*.37;h=step-.08;enlarge=1.24;
  }else if(t.shape==='galleryBay'){
    u=-width*.239;y=.872;v=.022;w=width*.31;h=.277;
  }else if(t.shape==='typeCase'){
    y=.93;v=.061;w=width*.46;h=.371;enlarge=1.1;
  }else if(t.shape==='writingTable'||t.shape==='workTable'){
    y=.864;v=.189;w=.345;h=.287;enlarge=1.34;
  }else return null;
  const item=t.featured;
  const flat=['frame','folio','journal','card'].includes(item.form);
  const options={width:w,height:h,depth:depth-.081,lean:flat?.135:0,enlarge};
  const fit=fitGift(item,options);
  const a=t.a+u*db+v*da,b=t.b-u*da+v*db;
  const run=db-da*skew,len=Math.hypot(da,run);
  const ux=(run+da*skew)/len,uz=-da/len,vx=(da-skew*run)/len,vz=run/len;
  const point=(x,z,h)=>[a+x*ux+z*vx,b+x*uz+z*vz,h];
  const [x,z]=roomPoint(room,a,b);
  const angle=Math.atan2(da*room.tx-run*room.nx,da*room.tz-run*room.nz);
  const base=y+(flat?.006:0);
  return {a,b,x,z,y:base+fit.lift,angle,point,item,options,fit,base,u,v,rest:y,flat,
    edge:(depth/2-v)/len};
}

// Mark only the triangle indices of the sample. The display stand and
// the enamel price label remain when an object is out for inspection.
export function shelfEdition(mesh,items){
  const indices=mesh.geometry.index;
  return (fixture,visible)=>{
    const mark=items.get(fixture);
    if(!mark || Boolean(mark.saved)===!visible)return;
    const {start,end}=mark;
    if(!visible){
      mark.saved=indices.array.slice(start,end);
      indices.array.fill(indices.array[start],start,end);
    }else{
      indices.array.set(mark.saved,start);
      mark.saved=null;
    }
    if(indices.updateRanges.length>=24){
      indices.clearUpdateRanges();indices.addUpdateRange(0,indices.count);
    }else indices.addUpdateRange(start,end-start);
    indices.needsUpdate=true;
  };
}
