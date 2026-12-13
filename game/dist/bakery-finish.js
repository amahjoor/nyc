import {CEILING} from './room.js';
import {tileField,border,panels,terrazzo} from './shop-surfaces.js';

const signs={
  viennoiserie:'PAINS   •   VIENNOISERIES',pasticceria:'PASTICCERIA   •   DOLCI',bread:'NATURAL LEAVEN    /    STONE MILLED',
  cookies:'A LITTLE EXTRA FOR LATER',counter:'DOUGHNUTS    •    COFFEE    •    CRULLERS',commuter:'FRESH BREWED   +   ICED',
  glaze:'MADE IN SMALL BATCHES',kettle:'HAND ROLLED    /    KETTLE BOILED',hearth:'W O O D   F I R E D',
  appetizing:'SMOKED FISH    •    BAGELS    •    SPREADS',fountain:'SODAS    •    SHAKES    •    SUNDAES',
  gelato:'GELATO    •    SORBETTO',swirl:'DIPS    +    TWISTS    +    FLOATS',
};

export function bakeryFloor(ctx,room,random){
  const {width:w,depth:d,finish:f}=room;
  if(f.modern||f.bakery==='gelato'){
    terrazzo(ctx,w,d,room.floor,['#ffe9d5','#d4b09a',f.feature,f.accent,'#ffa276'],random);
  }else if(f.floor==='tile'){
    tileField(ctx,w,d,{pitch:f.bagels?.145:f.fountain?.263:.206,base:'#e5d7bc',
      second:f.fountain||f.bakery==='pasticceria'?f.feature:'#ccbda7',grout:'#928775',gap:.008,diagonal:f.copper,random});
  }
  border(ctx,w,d,.111,.117,f.feature);
  border(ctx,w,d,.213,.016,f.accent);
  if(!f.modern)border(ctx,w,d,.248,.013,f.top);
}

// The drawing context is scaled in metres, with zero at the ceiling.
// The hanging board carries the shop name, the frieze carries the trade.
export function bakeryWall(ctx,room,w,side,label){
  const {wall,finish:f}=room;
  const grille=f.fountain||f.bagels||f.bakery==='gelato';
  ctx.save();
  ctx.fillStyle=wall;ctx.fillRect(0,0,w,CEILING);
  if(grille){
    tileField(ctx,w,CEILING,{base:wall,second:wall,grout:'#afa494',pitch:.228,run:.114,stagger:true,gap:.007});
    const h=f.fountain?.114:.227;
    for(const up of [1.939,1.939+1.4*h]){
      ctx.fillStyle=f.feature;ctx.fillRect(0,up,w,h);
    }
  }
  if(!grille||f.fountain)panels(ctx,w,2.052,CEILING,f.modern?f.feature:f.wood,f.accent,f.modern?.132:.703);
  const beam=f.modern?.417:f.copper?.59:.498;
  ctx.fillStyle=f.feature;ctx.fillRect(0,0,w,beam);
  ctx.fillStyle=f.accent;ctx.fillRect(0,beam,w,.048);
  if(!f.modern)ctx.fillRect(0,beam+.074,w,.015);
  ctx.fillStyle='#493629';ctx.fillRect(0,CEILING-.1,w,.1);
  const shade=ctx.createLinearGradient(0,0,0,CEILING);
  shade.addColorStop(0,'rgba(54,28,8,.42)');shade.addColorStop(.15,'rgba(255,211,142,.09)');
  shade.addColorStop(.62,'rgba(156,84,18,.02)');shade.addColorStop(1,'rgba(34,18,7,.34)');
  ctx.fillStyle=shade;ctx.fillRect(0,0,w,CEILING);
  if(w>1.386 && (side||!f.bar.sideBar)){
    const face=f.copper||f.ice&&!f.modern?'Georgia, serif':'Arial, sans-serif';
    const heading=side===0?signs[f.bakery]:side*f.bar.face[0]>0?'PICK UP':room.name.toUpperCase();
    label(ctx,heading,w/2,beam*.568,Math.min(6.546,w-.391),beam*.438,face,f.ink);
  }
  ctx.restore();
}
