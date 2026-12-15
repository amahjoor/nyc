import {CanvasTexture,MeshBasicMaterial,Mesh,DoubleSide,SRGBColorSpace} from './vendor/three.module.min.js';
import {roomModel} from './room-model.js';

// Resolve the fixture-local projection to plain coordinates so a case
// and its tickets can travel together from a background worker.
export function ticketFace({x,v,y,point,width=.216,title,heading},right) {
  const lo=x+right*width/2,hi=x-right*width/2,h=.076*width/.216;
  return {title,heading,position:[...point(lo,v,y),...point(hi,v,y),...point(hi,v,y+h),...point(lo,v,y+h)]};
}

// One small type atlas for all enamel ticket holders, including repeats.
export function caseCards(room,tickets,y,mask){
  if(typeof document==='undefined'||!tickets.length)return null;
  const labels=[...new Set(tickets.map(t=>t.title))],canvas=document.createElement('canvas');
  // Keep a large wall of shoe labels within the 2048 px texture
  // limit guaranteed by WebGL 2. Fish and meat cases still fit one strip.
  const rows=Math.min(18,labels.length),cols=Math.ceil(labels.length/rows);
  canvas.width=320*cols;canvas.height=112*rows;
  const g=canvas.getContext('2d');
  if(!g)return null;
  for(const [i,title] of labels.entries()){
    const top=i%rows*112;
    if(cols>1 && i!==0 && i%rows===0)g.translate(320,0);
    const {heading}=tickets.find(t=>t.title===title);
    g.fillStyle=heading?'#faf9f2':'#ffeed2';g.fillRect(0,top,320,112);
    g.fillStyle=room.finish.feature;g.fillRect(4,top+5,312,32);
    g.textAlign='center';g.font='bold 23px sans-serif';g.fillStyle='white';
    g.fillText(heading||(room.finish.sea?'FISH MARKET':'BUTCHER SHOP'),160,top+30,294);
    g.fillStyle='#171d23';g.font=heading?'bold 39px sans-serif':'italic bold 43px Georgia, serif';g.fillText(title,160,top+85,303);
  }
  const m=roomModel(room,y);
  for(const {position,title} of tickets){
    const r=labels.indexOf(title);
    const row=r%rows,col=Math.floor(r/rows);
    const u=1-(row+.013)/rows,b=1-(row+.987)/rows,l=(col+.004)/cols,hx=(col+.996)/cols;
    m.indexed({position,uv:[l,b,hx,b,hx,u,l,u],print:'full'},[0,1,2,0,2,3],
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
