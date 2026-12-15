export function diningAxis(t,room){
  if(t.more?.across!=null)return t.more.across;
  const {a,b}=t;
  // Either table can end up off centre in a narrow shop. Match the
  // direction of the actual facing pair and leave space for the lamp.
  const adjacent=room.things.find(s=>{
    if(s.shape!=='chair' || !s.face)return false;
    const dx=a-s.a,dz=b-s.b,[u,v]=s.face;
    return dx*u+dz*v>.4 && dx*u+dz*v<.92 && Math.abs(dx*v-dz*u)<.16;
  });
  return adjacent ? !!adjacent.face[0] : t.w>.64;
}

// Both the static mesh and the staff need the exact same place setting.
export function formalSetting(t,room){
  const {a,b}=t,y=t.y+.002,across=diningAxis(t,room);
  const single=t.more?.single,windowSide=across && b<1.085;
  const settings=[];
  for(const s of single?[-single]:[-1,1]){
    const x=a+(across?s*(single?.08:.224):0),z=b+(across?0:s*.221);
    const p=(u,v,h=0)=>[x+s*(across?v:u),z+s*(across?u:v),y+h];
    // In a wall booth both stems need to be served from the aisle.
    // The single window seat can only be approached from the rear.
    const aisle=!across && Math.abs(a)>.53;
    const side=windowSide?s:aisle?-s*Math.sign(a):1;
    settings.push({x,z,p,stem:p(.194*side,-.135,.002),cloth:p(windowSide?-.213*s:-.213,.012)});
  }
  const light=[a+(across?0:Math.sign(a||1)*.315),b+(across?(windowSide?-.313:.3):0)];
  return {settings,across,light,y};
}
