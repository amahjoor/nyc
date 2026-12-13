import * as THREE from './vendor/three.module.min.js';
import {groceries,groceryPrice} from './grocery-stock.js';

const yellow='#f5bd29',red='#a32219',white='#fff4d9',dark='#283027';
const price=(room,item)=>'$'+groceryPrice(room.place,item).toFixed(2);

// The shelf tickets, end panels and aisle wayfinding all share the same
// type atlas, with prices from the register rather than baked-in labels.
export function marketCards(room,placeMatrix,mask){
  if(typeof document==='undefined')return null;
  const f=room.finish,items=Object.values(groceries),canvas=document.createElement('canvas');
  const band=items.length*72;
  canvas.width=512;canvas.height=band+2*128+372;
  const g=canvas.getContext('2d');
  if(!g)return null;
  const fill=(x,y,w,h,c)=>{g.fillStyle=c;g.fillRect(x,y,w,h)};
  const print=(x,y,text,size,w,c=dark,font='Arial',align='left')=>{
    g.fillStyle=c;g.font='bold '+size+'px '+font;
    g.textAlign=align;g.fillText(text,x,y,w);
  };
  for(const item of items){
    const top=item.tile*72,scarlet=item.tile%4===0;
    fill(0,top,512,72,white);
    fill(0,top,15,72,scarlet?red:f.feature);
    fill(344,top,168,72,scarlet?yellow:white);
    print(26,top+33,item.name,29,308);
    print(27,top+61,item.size,22,137);
    print(355,top+56,price(room,item),54,146,scarlet?red:dark);
    for(let k=0;k<32;k++)fill(212+3.6*k,top+42,(k%3)+1,19,dark);
  }
  for(let j=0;j<2;j++){
    const top=band+j*128,c=j===0?f.feature:f.second;
    fill(0,top,512,128,c);fill(4,top+4,95,120,white);
    print(50,top+96,'0'+(j+1),72,74,c,'Arial','center');
    const farm=f.farm;
    print(119,top+59,farm?['ORCHARD','FRESH FRUIT'][j]:['SNACKS','PANTRY'][j],50,371,white);
    print(121,top+102,farm?'Apples   /   Oranges':'Grocery   •   Cereal   •   Pasta',26,365,white);
  }
  for(const [i,id] of (f.farm?['apple','orange']:['chips','oats']).entries()){
    const x=i*256,top=band+256,item=groceries['grocery-'+id];
    fill(x,top,256,372,white);
    fill(x+10,top+10,236,352,red);fill(x+15,top+15,226,342,yellow);
    fill(x+15,top+15,226,63,red);
    print(x+128,top+61,f.farm?'FARM FRESH':'IN STORE',40,209,white,'Arial','center');
    print(x+128,top+130,item.name,36,207,dark,'Arial','center');
    print(x+128,top+173,item.size,26,186,dark,'Georgia','center');
    print(x+128,top+297,price(room,item),119,200,red,'Arial','center');
    fill(x+34,top+324,188,4,red);
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  const pos=[],uv=[];
  function frame(s,w,h,x,y,sw,sh){
    const mat=placeMatrix(s,s.y);
    const p=new THREE.Vector3();
    for(const [u,v] of [[0,0],[1,0],[1,1],[0,0],[1,1],[0,1]]){
      p.set((u-.5)*w,v*h,0).applyMatrix4(mat);
      pos.push(p.x,p.y,p.z);
      uv.push((x+1+u*(sw-2))/canvas.width,1-(y+1+(1-v)*(sh-2))/canvas.height);
    }
  }
  for(const s of room.groceryTickets)frame(s,.268,.049,0,groceries[s.id].tile*72,512,72);
  let index=0;
  for(const t of room.things)if(t.more?.market==='island'){
    const [da,db]=t.face,length=da?t.d:t.w;
    const sign=Math.min(1.36,length-.072);
    for(const p of [-1,1]){
      frame({a:t.a+p*da*.031,b:t.b+p*db*.031,y:2.421,da:da*p,db:db*p},sign-.027,.313,0,band+(index%2)*128,512,128);
      const distance=length*.5+.021;
      frame({a:t.a+p*db*distance,b:t.b-p*da*distance,y:t.h-.768,da:db*p,db:-da*p},
        .37,.573,(p>0?0:256),band+256,256,372);
    }
    index++;
  }
  const geo=new THREE.BufferGeometry();
  geo.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  geo.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  const mat=new THREE.MeshBasicMaterial({map,side:THREE.DoubleSide,fog:false});
  if(mask)mat.onBeforeCompile=mask;
  const tickets=new THREE.Mesh(geo,mat);
  tickets.name='Price cards and aisle markers';
  return tickets;
}
