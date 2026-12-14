import {CanvasTexture,MeshBasicMaterial,Mesh,DoubleSide,SRGBColorSpace} from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';

// One small type atlas for all enamel ticket holders, including repeats.
export function caseCards(room,tickets,y,mask){
  if(typeof document==='undefined'||!tickets.length)return null;
  const labels=[...new Set(tickets.map(t=>t.title))],canvas=document.createElement('canvas');
  canvas.width=320;canvas.height=112*labels.length;
  const g=canvas.getContext('2d');
  if(!g)return null;
  for(const [i,title] of labels.entries()){
    const top=i*112;
    g.fillStyle='#ffeed2';g.fillRect(0,top,320,112);
    g.fillStyle=room.finish.feature;g.fillRect(4,top+5,312,32);
    g.textAlign='center';g.font='bold 23px sans-serif';g.fillStyle='white';
    g.fillText(room.finish.sea?'FISH MARKET':'BUTCHER SHOP',160,top+30,294);
    g.fillStyle='#171d23';g.font='italic bold 43px Georgia, serif';g.fillText(title,160,top+85,303);
  }
  const m=roomModel(room,y),rows=labels.length;
  for(const {x,v,y:up,point,title} of tickets){
    const lo=x+m.right*.108,hi=x-m.right*.108,r=labels.indexOf(title);
    const pos=[point(lo,v,up),point(hi,v,up),point(hi,v,up+.076),point(lo,v,up+.076)];
    const u=1-(r+.013)/rows,b=1-(r+.987)/rows;
    m.indexed({position:pos.flat(),uv:[0,b,1,b,1,u,0,u],print:'full'},[0,1,2,0,2,3],
      (a,b,h)=>[a,b,h],()=>[0xffffff,0]);
  }
  const map=new CanvasTexture(canvas);
  map.colorSpace=SRGBColorSpace;map.anisotropy=4;
  const mat=new MeshBasicMaterial({map,side:DoubleSide,fog:false});
  mat.addEventListener('dispose',()=>map.dispose());
  if(mask)mat.onBeforeCompile=mask;
  const mesh=new Mesh(m.buildGeometry(),mat);
  mesh.name='Counter tickets';
  return mesh;
}
