// Small objects at the foot of a kerb. Metres, bottom at Y=0. Corner
// businesses sell the same packaged goods, so keep their UVs and texture.
import * as THREE from './vendor/three.module.min.js';
import { ingredientMap, printUV, PLAIN_UV } from './food-surface.js';
import { builder } from './metalwork.js';

function newsprint() {
  if(typeof CanvasRenderingContext2D==='undefined')return null;
  const paper=document.createElement('canvas');
  paper.width=paper.height=512;
  const ctx=paper.getContext('2d');
  if(!ctx)return null;
  const ink='#2b2926',rag='#bab5a6';
  ctx.fillStyle=rag;
  ctx.fillRect(0,0,256,512);
  ctx.fillStyle=ink;
  ctx.textAlign='center';
  ctx.font='bold 34px Georgia, serif';
  ctx.fillText('The City Ledger',128,49,226);
  ctx.fillRect(14,55,228,3);
  ctx.font='12px Arial';
  ctx.fillText('METRO    •    ARTS    •    BUSINESS    •    SPORT',128,73,221);
  ctx.fillRect(14,79,228,1);
  ctx.font='900 29px Arial';
  ctx.fillText('LAST TRAIN HOME',128,116,221);
  // A two-tone halftone of the city across the river.
  ctx.fillStyle='#70706a';
  ctx.fillRect(15,125,226,113);
  for(let i=0;i<28;i++){
    const h=16+Math.round(35*(1+Math.sin(i*19)))+(i===17?25:0);
    ctx.fillStyle=i%3===2?'#534f46':ink;
    ctx.fillRect(16+i*8,233-h,8,h);
    ctx.fillStyle='#95927f';
    for(let j=0;j<h/5-1;j++)if((i+j)%5)ctx.fillRect(19+i*8,226-j*5,3,2);
  }
  ctx.fillStyle=ink;
  for(let i=0;i<3;i++)for(let j=0;j<41;j++){
    ctx.fillRect(15+i*78,251+j*6,j%11===10?38:69-(j*23+i)%7,j%14===0?3:1.8);
  }
  ctx.fillStyle='#d3d1c1';
  ctx.fillRect(256,0,256,256);
  ctx.fillStyle=ink;
  ctx.font='bold 18px monospace';
  ctx.fillText('CORNER MARKET',384,25);
  ctx.font='10px monospace';
  ctx.fillText('NEW YORK, NY  •  THANK YOU',384,41);
  for(let i=0;i<10;i++){
    ctx.fillRect(276,54+i*12,i%3===1?85:128,3);ctx.fillRect(457,54+i*12,35,3);
  }
  ctx.fillRect(275,178,218,1);
  ctx.font='bold 13px monospace';
  ctx.fillText('TOTAL               14.99',382,194);
  for(let i=0;i<62;i++)ctx.fillRect(290+3*i,205,i%5===0?2.6:1.1,32);
  ctx.fillStyle='#184678';ctx.fillRect(256,256,256,256);
  ctx.fillStyle='#eedc9a';
  for(const y of [270,465]){
    ctx.fillRect(256,y,256,3);ctx.fillRect(256,y+26,256,3);
    for(let i=0;i<8;i++){
      const x=256+i*32;
      ctx.fillRect(x,y,5,20);ctx.fillRect(x,y+15,19,5);
      ctx.fillRect(x+14,y+8,16,5);ctx.fillRect(x+27,y+8,5,20);
    }
  }
  ctx.fillStyle='#f4ebd8';
  for(const x of [320,448]){
    ctx.font='bold 27px Georgia';
    ctx.fillText('FRESH',x,358,102);
    ctx.fillText('COFFEE',x,392,110);
    ctx.font='bold 16px Georgia';
    ctx.fillText('NEW YORK',x,418,101);
  }
  const map=new THREE.CanvasTexture(paper);map.colorSpace=THREE.SRGBColorSpace;
  map.name='City Ledger, receipts and takeout cups';map.anisotropy=4;
  return map;
}

function sheet(type) {
  const receipt=type===1, packet=type===2;
  const g=new THREE.PlaneGeometry(1,1,8,10);
  g.rotateX(-Math.PI/2);
  const {position:p,uv}=g.attributes, tint=[];
  for(let i=0;i<p.count;i++){
    const u=uv.getX(i),v=uv.getY(i),x=u-.5,z=.5-v;
    const crumple=.5+.5*Math.sin(79*x+17*z)*Math.cos(24*z);
    let y,brightness;
    if(receipt) {
      y=.006+.068*z*z+.008*x+x*z*.018;brightness=.89+.1*Math.cos(z*9);
      uv.setXY(i,.508+.481*u,.507+.48*v);
    } else if(packet) {
      y=.001+(.023*Math.sin(Math.PI*v)+.008*crumple)*Math.sin(Math.PI*u)+.012*x*x;
      brightness=.68+.27*crumple;
      uv.setXY(i,...printUV(3,u,v));
    } else {
      const fold=Math.abs(z+.2*x);
      y=.006+.021*(1-Math.min(1,fold*4))+.005*crumple+.061*x*z*z+.016*x*x;
      brightness=.72+.18*crumple+.1*Math.min(1,fold*10);
      uv.setXY(i,.009+.483*u,.009+.981*v);
    }
    p.setXYZ(i,x,y,z);
    tint.push(brightness,brightness,brightness);
  }
  g.setAttribute('color',new THREE.Float32BufferAttribute(tint,3));
  g.computeVertexNormals();
  return g;
}

// A drawn aluminum can with rolled rims and a concave dent, or a
// tapered paper cup. The profile lies on its side on the pavement.
function drink(can) {
  const model=builder(), paint=0xbabbb9;
  const edge=can?.032:.044, base=can?.032:.028;
  const axis=can?Math.PI/2:Math.PI/2-.164;
  const middle=can?.0335:.0378;
  function add(g,hex,texture=false){
    const {position:p,uv}=g.attributes;
    for(let i=0;i<p.count;i++){
      const x=p.getX(i),y=p.getY(i),z=p.getZ(i);
      if(can){
        const fold=1-Math.min(1,Math.abs(y+.006)/.042);
        const crush=fold*fold;
        const dent=.65*crush*Math.max(-z/.032,0);
        p.setXYZ(i,x*(1+.18*crush),y*.89+.003*Math.sin(120*y+140*x)*fold,z*(1-dent));
      }
      const s=uv.getX(i),t=uv.getY(i);
      if(can)uv.setXY(i,...(texture?printUV(1,s,t):PLAIN_UV));
      else if(texture)uv.setXY(i,.505+s*.49,t*.48+.009);
      else uv.setXY(i,.524,.63);
    }
    if(can)g.computeVertexNormals();
    model.add(g.rotateX(axis).translate(0,middle,0),hex);
  }
  add(new THREE.CylinderGeometry(edge,base,.105,16,can?8:1,true),0xf1eeea,true);
  for(const end of [-1,1]){
    const r=end<0?base:edge;
    add(new THREE.TorusGeometry(r*.966,.0024,4,16).rotateX(Math.PI/2).translate(0,end*.052,0),can?paint:0xfffdec);
    add(new THREE.CylinderGeometry(r*.973,r*.971,.002,16).translate(0,end*.051,0),can?paint:(end<0?0xe2dfd2:0x3a3025));
  }
  if(can){
    add(new THREE.TorusGeometry(.008,.002,4,10).scale(.74,1.28,1).rotateX(Math.PI/2).translate(0,.054,0),0xdbdbd2);
    add(new THREE.CircleGeometry(.009,10).rotateX(-Math.PI/2).translate(0,.053,.015),0x343532);
  }
  return model.geometry();
}

function leaf(){
  const pos=[],rgb=[],idx=[];
  const outline=[.018,.027,.16,.419,.369,.495,.312,.38,.232,.218,.02];
  for(let i=0;i<outline.length;i++){
    const t=i/(outline.length-1),z=t-.5,y=.002+z*z*.033;
    for(let j=0;j<3;j++){
      const shade=j===1?.61:.85+.13*Math.sin(i*25+j);
      pos.push((j-1)*outline[i]+.14*z*z,y+(j===1?0:.009+.004*Math.sin(t*27+j)),z);
      rgb.push(shade,shade,shade);
      if(i>0&&j>0){
        const a=i*3+j;
        idx.push(a-4,a-1,a,a-4,a,a-3);
      }
    }
  }
  const g=new THREE.BufferGeometry();
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('color',new THREE.Float32BufferAttribute(rgb,3));
  g.setIndex(idx);g.computeVertexNormals();
  return g;
}

export function streetScraps(capacity) {
  const group=new THREE.Group();group.name='Street litter';
  const paper=newsprint(),labels=paper?ingredientMap():null;
  const matte=new THREE.MeshStandardMaterial({map:paper,vertexColors:true,roughness:.92,side:THREE.DoubleSide});
  const pack=new THREE.MeshStandardMaterial({map:labels,vertexColors:true,roughness:.44,metalness:.24,side:THREE.DoubleSide});
  const dry=new THREE.MeshStandardMaterial({vertexColors:true,roughness:.95,side:THREE.DoubleSide});
  function batch(name,g,mat){
    const mesh=new THREE.InstancedMesh(g,mat,capacity);
    mesh.name=name;mesh.count=0;mesh.receiveShadow=true;mesh.frustumCulled=false;
    mesh.setColorAt(0,new THREE.Color(0xffffff));
    group.add(mesh);
    return mesh;
  }
  const meshes=[batch('Folded papers',sheet(0),matte),batch('Register receipts',sheet(1),matte),
    batch('Crumpled wrappers',sheet(2),pack),batch('Dented soda cans',drink(true),pack),
    batch('Paper coffee cups',drink(false),matte),batch('Fallen leaves',leaf(),dry)];
  return {group,meshes,dispose(){
    for(const mesh of meshes){mesh.geometry.dispose();mesh.dispose();}
    group.removeFromParent();
    matte.dispose();pack.dispose();dry.dispose();paper?.dispose();
  }};
}
