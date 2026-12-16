// Dimensions in cm shared by the sculpted glass, the milk surface,
// and the lips. The base of a loose glass is the origin.
export const tumblerProfile=[[3.1,0],[3.2,.25],[4.5,13]];
export const glassFloor=.45,glassWall=.13;
export const milkStraw={lean:.42,r:.28};
export function strawAxis(v,lean=.22){
  const h=v.top+4.5;
  return [[-lean*4,v.floor+.3,0],[lean*h*.5,h,0]];
}
