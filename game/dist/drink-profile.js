// Dimensions in cm shared by the sculpted glass, the milk surface,
// and the lips. The base of a loose glass is the origin.
export const tumblerProfile=[[3.1,0],[3.2,.25],[4.5,13]];
export const glassFloor=.45,glassWall=.13,lidRise=.574;
export const milkStraw={lean:.42,r:.28,milk:true,iced:true};
export function strawAxis(v,lean=.22){
  const h=v.top+4.5;
  return [[-lean*4,v.floor+.3,0],[lean*h*.5,h,0]];
}

// The slot is measured to its centre, where the lips actually meet it.
// Cold cups use the tumbler wall and the same height and tilt of straw
// through a fitted lid. The kitchen and the hand read the same values.
export const paperSleeve=.089,paperGrip=.45;
export function paperRadius({h,r},y){
  return r*(.732+.268*(y-.23)/(h-.96-.23));
}
const regular={paper:true,r:4.35,h:11.82,slot:3.79};
const small={paper:true,r:3.35,h:7.58,slot:2.92};
const tall={r:.28,lean:.22,iced:true};
const thick={r:.42,lean:.42};
const juice={r:.28,lean:.22};
const takeaway={
  coffee:regular,latte:regular,cappuccino:regular,matcha:regular,espresso:small,
  tea:regular,'green-tea':regular,'hot-chocolate':regular,chai:regular,'hk-milk-tea':regular,
  'iced-coffee':milkStraw,'thai-tea':milkStraw,'iced-tea':tall,soda:tall,lemonade:tall,
  jamaica:tall,sorrel:tall,'morir-sonando':tall,horchata:tall,
  smoothie:thick,'protein-shake':thick,lassi:thick,shake:thick,
  'orange-juice':juice,'green-juice':juice,'carrot-juice':juice,'egg-cream':juice
};
export function packedDrink(id){return Object.hasOwn(takeaway,id)?takeaway[id]:null;}

// In the final part of the descent the aperture travels along the
// actual inclined straw. Report the lid height and radius in metres.
export function lidProfile(id){
  const pack=packedDrink(id);
  if(!pack)return null;
  if(pack.paper)return {height:pack.h*.01,radius:pack.r*.01,run:0};
  const [r,top]=tumblerProfile.at(-1);
  const [a,b]=strawAxis({top,floor:glassFloor},pack.lean);
  return {height:(top+lidRise)*.01,radius:r*.01,run:(b[0]-a[0])/(b[1]-a[1])};
}
export const lidContact=.634;
