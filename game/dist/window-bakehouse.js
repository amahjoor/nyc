import {METAL,WOOD,LABELS,FRAME,walnut,oak,gilt,dark,ivory} from './window-materials.js';

// Keep the same route past the case from either street. The small
// pastry trays read as rows of warm bread or little frosted cakes.
export function pastryWindow({solid,oval,backRack,millwork,pendant,turned},minis=false){
  const ink=minis?0x72405d:walnut;
  if(minis){
    for(let i=0;i<3;i++){
      const y=.3+.114*i;
      solid(.5,y,.946,.916,.013,.104,ivory);
      for(let j=0;j<4;j++){
        solid(.164+j*.224,y+.013,.937,.211,.093,.085,0xffefdd);
        solid(.164+j*.224,y+.054,.893,.212,.017,.009,[ink,0xd88782,0x87abc3,gilt][(i+j)%4]);
      }
    }
  }else backRack(.5,.874,4,LABELS);
  millwork(.5,.594,.762,.174,.176,ink);
  for(let i=0;i<2;i++){
    const y=.176+i*.081;
    solid(.5,y,.564,.751,.008,.119,gilt,METAL);
    for(let j=0;j<9;j++){
      const x=.166+j*.083;
      if(minis){
        const k=(i*2+Math.floor(j/2))%4;
        turned(x,y+.008,.54,.033,.026,.04,1.25,k===1?0xa6283e:0x884233);
        oval(x,y+.038,.54,.038,.027,.041,[0xea8baf,ivory,0xffce6c,0x65392e][k]);
      }else oval(x,y+.034,.555,.071,.052,.093,i?0xebac58:0xb46631);
    }
  }
  for(const x of [.13,.87])solid(x,.17,.518,.008,.175,.01,gilt,METAL);
  solid(.5,.334,.592,.768,.029,.177,ivory);
  // A stack of paper cups and the raised platter leave space by the till.
  turned(.226,.363,.561,.04,.071,.047,.76,ink);
  turned(.226,.433,.561,.031,.035,.034,.87,ivory);
  turned(.38,.363,.539,.053,.041,.073,.28,gilt,METAL);
  turned(.38,.404,.539,.105,.008,.136,1,ivory);
  oval(.38,.426,.539,.067,.033,.079,minis?0xea8baf:0xcc763e);
  solid(.804,.363,.596,.079,.095,.062,dark);
  solid(.804,.378,.563,.067,.066,.005,0x575355);
  for(const x of [.294,.706])solid(x,.747,.678,.006,.253,.006,dark);
  solid(.5,.594,.678,.543,.154,.019,gilt,METAL);
  solid(.5,.603,.666,.53,.136,.012,ink,FRAME);
  for(const x of [.236,.5,.764])pendant(x,.451,.711,.059);
}
export const pastryWindows=[
  {specialty:'cupcakes',wall:0xfbe3e3,floor:0xd2b998,build:parts=>pastryWindow(parts,true)}
];

export function cafeWindow({solid,millwork,oval,turned,table,stool,pendant}){
  const green=0x21443e;
  solid(.5,.036,.994,.991,.864,.012,green);
  for(const y of [.41,.596]){
    solid(.246,y,.936,.442,.012,.12,oak,WOOD);
    solid(.244,y+.012,.94,.422,.129,.083,0xa56436,LABELS);
  }
  millwork(.188,.461,.122,.778,.328,oak);
  for(const y of [.328,.393]){
    solid(.189,y,.158,.099,.007,.156,gilt,METAL);
    for(const z of [.107,.153,.201])oval(.206,y+.021,z,.046,.026,.039,0xc77437);
  }
  solid(.188,.449,.158,.099,.005,.156,ivory);
  for(const z of [.082,.232])solid(.236,.328,z,.006,.122,.006,gilt,METAL);
  solid(.183,.328,.326,.096,.146,.161,dark);
  solid(.208,.366,.326,.076,.094,.153,0xb6b9b3,METAL);
  for(const z of [.277,.31,.343,.376])turned(.193,.474,z,.028,.044,.029,.76,ivory);
  solid(.203,.328,.46,.04,.081,.07,dark);
  solid(.244,.269,.472,.01,.012,.735,gilt,METAL);
  for(const z of [.23,.598])pendant(.187,z,.712,.081);
  for(const z of [.276,.705]){
    table(.826,z,.166,.173,.24);
    turned(.805,.24,z,.029,.044,.029,1.24,ivory);
    for(const side of [-1,1])stool(.822,z+side*.139,.156,green);
    pendant(.826,z,.719,.068);
  }
}
