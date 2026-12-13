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
