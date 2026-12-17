// Produce, wheels and the counter signs share one set of instances for
// all licensed carts on the streamed blocks. Local +Z faces the customer.
import * as THREE from './vendor/three.module.min.js';

const stock=[
  ['BANANAS','50¢','EACH','#ecb52f'],
  ['APPLES','$1','EACH','#96292b'],
  ['ORANGES','$4','BAG','#ef8011'],
  ['MANGO','$6','W/ CHILI','#8aaf3e'],
  ['CUT FRUIT','$5','CUP','#d45137'],
];

function priceCards(){
  if(typeof document==='undefined')return null;
  const sheet=document.createElement('canvas');
  sheet.width=2048;sheet.height=204;
  const ctx=sheet.getContext('2d');
  if(!ctx?.fillText)return null;
  ctx.textAlign='center';
  stock.forEach(([name,price,unit],i)=>{
    ctx.save();
    ctx.translate((i+.5)*sheet.width/5,sheet.height*.5);
    ctx.rotate([-.038,.021,-.014,.028,-.025][i]);
    ctx.fillStyle='#201d1b';ctx.fillRect(-148,-93,296,186);
    ctx.fillStyle=i%2?'#ffde57':'#f7ebc5';ctx.fillRect(-142,-87,284,174);
    ctx.fillStyle='#17243c';ctx.font='900 44px sans-serif';
    ctx.fillText(name,0,-45,273);
    ctx.font='italic 900 102px sans-serif';ctx.fillStyle='#b72316';
    ctx.fillText(price,0,40,253);
    ctx.font='bold 30px sans-serif';ctx.fillStyle='#21201e';ctx.fillText(unit,0,73);
    ctx.restore();
  });
  const texture=new THREE.CanvasTexture(sheet);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  return new THREE.MeshBasicMaterial({map:texture,alphaTest:.55,toneMapped:false});
}

export function marketCarts(parent,limit){
  const base=new THREE.MeshStandardMaterial({roughness:.57});
  const rind=new THREE.IcosahedronGeometry(.5,1);
  const bend=new THREE.CatmullRomCurve3([
    [-.48,.17,0],[-.34,-.02,0],[-.03,-.11,0],[.34,-.05,0],[.47,.12,0]
  ].map(p=>new THREE.Vector3(...p)));
  const bunch=new THREE.TubeGeometry(bend,6,.102,6,false);
  const wheel=new THREE.CylinderGeometry(.5,.5,1,14);
  const tag=priceCards();
  const batches=[];
  function batch(name,geo,n,material=base){
    const m=new THREE.InstancedMesh(geo,material,n*limit);
    m.name='Cart '+name;m.count=0;m.frustumCulled=false;m.visible=false;m.receiveShadow=true;
    parent.add(m);batches.push(m);return m;
  }
  const fruit=batch('orchard fruit',rind,136), bananas=batch('bananas',bunch,24);
  const round=batch('wheels and cups',wheel,110),cards=tag && batch('prices',new THREE.PlaneGeometry(1,1),1,tag);
  const pos=new THREE.Vector3(),q=new THREE.Quaternion(),size=new THREE.Vector3(),m=new THREE.Matrix4();
  const col=new THREE.Color(),euler=new THREE.Euler();
  function begin(){for(const mesh of batches)mesh.count=0;}
  function end(){
    for(const mesh of batches){
      mesh.visible=mesh.count>0;
      mesh.instanceMatrix.needsUpdate=true;
      if(mesh.instanceColor)mesh.instanceColor.needsUpdate=true;
    }
  }
  function draw(stand,ground,seed,box){
    const {x,z,tx,tz,nx,nz}=stand,dir=tz*nx-tx*nz,angle=Math.atan2(-nx,-nz);
    const random=()=>((seed=(Math.imul(seed,1664525)+1013904223)>>>0)/4294967296);
    function put(mesh,a,b,y,w,h,d,c,yaw=0,pitch=0,roll=0,tint=0){
      pos.set(x+tx*a*dir-nx*b,ground+y,z+tz*a*dir-nz*b);
      q.setFromEuler(euler.set(pitch,angle+yaw,roll,'YXZ'));
      m.compose(pos,q,size.set(w,h,d));
      mesh.setMatrixAt(mesh.count,m);
      if(c!=null)mesh.setColorAt(mesh.count,col.set(c).multiplyScalar(1+tint));
      mesh.count++;
    }
    const paint=[0x1c5e4b,0xb02f26,0x293f68,0xb3690b][seed%4],ink=0x211e17,steel=0x525b56;
    // Wheel rims, painted steel frame, a cooler and slatted produce boxes.
    for(const u of [-.91,.91])for(const b of [-.31,.31]){
      put(round,u,b,.16,.31,.075,.31,ink,0,Math.PI/2);
      put(round,u,b,.16,.16,.081,.16,0xadb2a4,0,Math.PI/2);
      put(round,u,b,.16,.067,.101,.067,steel,0,Math.PI/2);
      box(u,b,.458,.057,.62,.054,steel);
      box(u,b,.256,.119,.058,.029,0x90897f);
    }
    for(const u of [-.91,.91])put(round,u,0,.16,.031,.75,.031,steel,0,Math.PI/2);
    box(0,0,.307,.84,.062,2.36,steel);
    box(0,0,.532,.79,.405,2.27,paint);
    for(let j=0;j<3;j++)box(0,-.409,.384+j*.13,.032,.068,2.26,0xb39568);
    box(0,0,.78,.962,.09,2.42,0x4e382a);
    for(let i=0;i<5;i++){
      const u=(i-2)*.462;
      box(u*dir,0,.842,.875,.048,.444,0x302819);
      for(const side of [-1,1]){
        box((u+side*.219)*dir,0,.902,.904,.158,.02,0xa57e4d);
        for(const h of [.864,.946])box(u*dir,side*.45,h,.025,.068,.455,0xc9aa79);
      }
      for(let j=0;j<7;j++)for(let k=0;k<3;k++){
        const a=u+(k-1)*.126+(random()-.5)*.019,b=(j-3)*.118+(random()-.5)*.018;
        const y=.909+.014*random(),tint=random()*.55-.2;
        if(i===0){
          if(k<2)put(bananas,u+(k-.5)*.199,b,y,.182,.245,.205,0xf7c432,random()*.31,-.25+random()*.43,.2-random()*.43,tint);
        }else if(i===4){
          if(j%2===1)continue;
          put(round,a,b,.936,.093,.139,.093,0xe59449);
          put(round,a,b,.963,.094,.041,.094,0xf1cb6c);
          put(round,a,b,1.003,.096,.046,.096,0xc83c25);
          put(round,a,b,1.027,.107,.013,.107,0xf5efdc);
          for(const f of [-1,1])put(fruit,a+.017*f,b+.01*f,1.051,.05,.049,.056,f>0?0xc13b25:0xffb528);
        }else{
          const r=.104+random()*.018;
          const c=i===3 && random()<.5 ? 0xdd7f16 : stock[i][3];
          put(fruit,a,b,y,r,i===3 ? .16 : r*.96,r,c,random()*4,random()*.44,.36-random()*.72,tint);
          if(i===1)put(round,a,b,y+.064,.009,.031,.009,0x49301b,0,.23);
        }
      }
      if(i<4)for(let j=0;j<5;j++)for(const side of [-1,1]){
        const a=u+side*.062,b=(j-2)*.122;
        if(!i)put(bananas,u+side*.09,b,.966,.168,.192,.208,0xffda40,random()*.58,.15,.2);
        else {
          put(fruit,a,b,i===3?1.025:.994,.116,i===3 ? .147 : .111,.115,stock[i][3],random()*3,random()*.4,random()-.5,random()*.3);
          if(i===1)put(round,a,b,1.06,.009,.031,.009,0x3d3220,0,.36);
        }
      }
    }
    if(cards)put(cards,0,.494,.849,2.31,.23,1,null,0,-.17);
    for(const side of [-1,1])box(side*1.14,.32,1.515,.049,1.76,.049,steel);
    // A doubled valance, alternating canvas strips, and an aluminium rail.
    for(let j=0;j<9;j++){
      const c=j%2?0xf0e3c3:paint;
      box((j-4)*.289,-.135,2.39,1.868,.054,.289,c);
      box((j-4)*.289,-1.043,2.289,.041,.218,.289,c);
    }
    box(0,-1.04,2.167,.044,.032,2.603,0xe2c981);
  }
  return {begin,draw,end,dispose(){
    for(const mesh of batches){mesh.geometry.dispose();mesh.dispose();mesh.removeFromParent();}
    tag?.map.dispose();tag?.dispose();base.dispose();
  }};
}
