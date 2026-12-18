// The same catalog supplies the sample, preview, receipt, and kept handset.
export const corePhones=[
  ['pocket-sage','Pocket','Sage',299,'#98b19d',.91,1],
  ['pocket-poppy','Pocket','Poppy',299,'#dd6342',.91,1],
  ['air-frost','Air','Frost',499,'#c0d1ea',1,2],
  ['air-iris','Air','Iris',499,'#9289b6',1,2],
  ['studio-amber','Studio','Amber',799,'#eba263',1.065,3],
  ['studio-ink','Studio','Ink',799,'#455468',1.065,3]
].map(([code,edition,finish,price,color,size,lenses])=>({
  sku:'core-'+code,name:'Core '+edition+' · '+finish,model:'phone',edition,finish,price,color,size,lenses
}));
export const corePhone=sku=>corePhones.find(item=>item.sku===sku);

// The saved choice is a reference to a receipt, never an extra free device.
export function ownedPhone(sim,sku){
  return sim.purchases?.[sku]>0?corePhone(sku)?.sku:undefined;
}

export const cameraPositions=[[-.024,.058],[-.024,.043],[-.011,.0505]];
