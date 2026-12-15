// Local widths run along the wall, +depth projects towards the shopper.
// Tall furniture stops before a surveyed corner window.
export function bays(start,end,target,minWidth,fit,limit=Infinity){
  const length=end-start;
  if(length<minWidth)return;
  const count=Math.max(1,Math.min(limit,Math.floor(length/minWidth),Math.round(length/target)));
  const pitch=length/count;
  for(let i=0;i<count;i++)fit(start+(i+.5)*pitch,pitch-.014,i,count);
}

export function wallBays(r,side,start,end,fit,{span=1.22,min=.71,sill=false,limit}={}){
  const pane=r.returns?.find(edge=>edge.side===side)?.length||0;
  if(sill&&pane>start)bays(start,Math.min(pane,end),span,min,(b,w,i,n)=>sill(b,w,i,n));
  bays(Math.max(pane+.027,start),end,span,min,fit,limit);
}

export function displayUnit(r,shape,a,b,face,w,d,h,color,options={}){
  const along=face[0]===0;
  const item=r.add(a,b,along?w:d,along?d:w,h,color,options.y||0,options.solid??true,shape,face);
  item.more={seed:r.seed+r.things.length,...options.more};
  if(options.stock!=null)item.stock=options.stock;
  return item;
}

// Fit one working register to the till. All clearance checks still run
// through planRegister, including its test for an accessible customer side.
export function salesDesk(r,a,b,face,length,depth,color,{screen=false,height=1,clerk=0}={}){
  const [dx,dz]=face;
  const t=displayUnit(r,'serviceDesk',a,b,face,length,depth,height,color);
  const gap=depth*.5+.391;
  r.staff(a-gap*dx+dz*clerk,b-gap*dz-dx*clerk,dx,dz);
  if(screen){
    // A clear end for passing purchases around the screen.
    const u=depth*.5-.028,offset=-Math.sign(clerk||1)*.398;
    t.screen=r.add(a+u*dx+dz*offset,b+u*dz-dx*offset,dx?.024:length-.874,dx?length-.874:.024,1.031,
      '#a9cbd8',height,false);
  }
  return t;
}

// A cross-counter at the back, a recessed one to one side or a long
// counter with a walk-in lane behind it. Reserve the working side and
// customer approach before fitting the rest of the room.
export function tradeDesk(r,{side,layout,body,trim,top,length=2.6,clerk=0}){
  const {width,depth,half}=r;
  const along=layout==='along' && width>=5.4 && depth>=7;
  const back=layout!=='offset' || width<5;
  const run=along?Math.min(length,depth-4.2):Math.min(length,width-2.19);
  const a=along?side*(half-1.28):back?0:side*(half-run*.5-.414);
  const b=depth-(along?1.32+run*.5:1.596);
  const t=salesDesk(r,a,b,along?[-side,0]:[0,-1],run,.718,body,{clerk});
  Object.assign(t.more,{trim,top});
  const near=b-t.d/2;
  const wallEnd=s=>along && s!==side?depth-.824:near-.641;
  const centreEnd=near-1.32;
  return {t,along,wallEnd,centreEnd};
}
