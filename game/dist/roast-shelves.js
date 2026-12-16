// The shelves face the barista along the left wall. Leave room for
// the diagonal brackets over the short items on the bottom shelf.
function assortment(seed,bay,high){
  const key=(seed+Math.imul(0x9e3779b9,bay))>>>0;
  const roast=1+key%3,other=1+roast%3;
  const row=high?['plant',other,0,key&1?'moka':'kettle',roast]:
    [key&2?'milk':'tins',0,key&1?'kettle':'dripper',roast,'cups'];
  const swap=(key>>>(high?5:2))%3+1;
  [row[2],row[swap]]=[row[swap],row[2]];
  if((key&1)===Number(high))row.reverse();
  return row;
}

function shelfStock(seed,bay,high,a,b){
  const items=[];
  const put=(kind,x,z,w,d,h,options)=>items.push({kind,a:x,b:z,w,d,h,...options});
  let code=(seed^Math.imul(bay+1,high?0x036a589b:0x85ebca6b))>>>0;
  for(const [i,ware] of assortment(seed,bay,high).entries()){
    code=(Math.imul(1664525,code)+1013904223)>>>0;
    const at=b+(i-2)*.362;
    const back=a+(code%7-3)*.005;
    if(typeof ware==='number'){
      // Leave an occasional single facing among the doubles. The
      // house blend is printed at its own scale on both paper fronts.
      const scale=ware===0?1.056:.92+.034*(code%4);
      const pair=ware===0 || !!(code&8);
      for(const j of pair?[-1,1]:[0]){
        put('bag',back+j*.012,at+.086*j,.106*scale,.156*scale,.242*scale,{label:ware,scale});
      }
    }else if(ware==='plant')put('plant',a,at,.179,.224,.269,{seed:code%11});
    else if(ware==='kettle')put('kettle',a,at,.196,.25,.256,{dark:!!(code&2)});
    else if(ware==='moka')put('moka',back,at,.15,.245,.241);
    else if(ware==='dripper')put('dripper',back,at,.17,.194,.252,{dark:!(code&8)});
    else if(ware==='cups'){
      const count=code&1?1:2;
      put('cups',back,at-.094,.094,.136,.163,{side:-1,count:2});
      put('cups',a+.022,at+.094,.094,.136,.085+.078*(count-1),{side:1,count});
    }else if(ware==='milk'){
      put('pitcher',back,at+.073,.094,.123,.158);
      put('pitcher',a+.018,at-.077,.094,.123,.109);
    }else{
      put('tin',back,at-.08,.132,.132,.174,{dark:true});
      put('tin',a+.013,at+.078,.124,.124,.135);
    }
  }
  return items;
}

// Generate the same solid footprints in the furniture worker and the
// window shadow map. These wall fixtures don't take up any floor space.
export function roastShelves(room){
  if(room.finish?.cafe!=='roast')return [];
  const bar=room.things.find(t=>t.counter==='coffee');
  if(!bar)return [];
  const shelves=[],a=-room.width*.5+.155;
  const end=Math.min(bar.b+bar.d*.5,room.depth-1.3);
  // Start between the same uprights as the millwork, beyond any
  // glazing down this side of a corner shop.
  const start=Math.max(.11,room.returns?.find(t=>t.side===-1)?.length||0);
  for(let b=start+1.57,bay=0;b<end;b+=3.15,bay++){
    for(const y of [1.73,2.16]){
      shelves.push({a,b,y,w:.266,d:1.88,h:.053,items:shelfStock(room.finish.seed,bay,y>2,a,b)});
    }
  }
  return shelves;
}
