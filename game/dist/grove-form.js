import {BufferGeometry,Float32BufferAttribute,Vector3} from './vendor/three.module.min.js';

// Draw a tree in crown radii, roughly three radii high. Instance scale
// restores the lidar height, width and orientation at each recorded top.
const H=3.24,TAU=Math.PI*2;
const reach=(a,turn,out,up)=>new Vector3(a.x+Math.cos(turn)*out,a.y+up,a.z+Math.sin(turn)*out);
const lean=(a,b,t)=>a.clone().lerp(b,t);
const axis=new Vector3(0,1,0),side=new Vector3(1,0,0);

export function groveForm(form,level=0){
  const far=level===2;
  const pine=form===3,elm=form===1;
  let seed=122387+form*377;
  const r=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296);
  const positions=[],normals=[],uv=[],parts=[],indices=[];
  function vertex(p,n,u,v,leaf,bend,tone){
    positions.push(p.x,p.y/H,p.z);
    normals.push(n.x,n.y*H,n.z);
    uv.push(u,v);
    parts.push(leaf,bend,tone);
  }

  // Successive rings follow the centre line. Transport the edge across
  // the forks so that neither the strip nor the grain flips halfway up.
  function tube(points,radii,n,stem=false){
    let along=null,v=r();
    const phase=r()*TAU;
    for(let j=0;j<points.length;j++){
      const p=points[j],d=points[Math.min(points.length-1,j+1)].clone().sub(points[Math.max(0,j-1)]).normalize();
      if(!along)along=Math.abs(d.x)<.97?side.clone():axis.clone();
      along.addScaledVector(d,-along.dot(d)).normalize();
      const across=new Vector3().crossVectors(d,along);
      const flare=stem?Math.max(0,1-p.y/.37):0;
      if(j)v+=p.distanceTo(points[j-1]);
      for(let k=0;k<=n;k++){
        const u=k/n,a=TAU*u+phase;
        const rib=Math.sin(5*a+.17*p.y);
        const radius=radii[j]*(1+.064*Math.sin(3*a+p.y)+(.023+flare*.174)*rib);
        const normal=along.clone().multiplyScalar(Math.cos(a)).addScaledVector(across,Math.sin(a));
        const q=p.clone().addScaledVector(normal,radius);
        const shade=(.79+.15*normal.y+.091*rib)*(1-.47*flare);
        const i=positions.length/3;
        vertex(q,normal,u,v,0,0,shade);
        if(j && k)indices.push(i-n-2,i-n-1,i, i,i-1,i-n-2);
      }
    }
  }

  // Curl each spray down its midrib. There is no viewer-facing plane.
  // The normals combine the branch and the whole crown's light response.
  function leaves(root,a,length,rise,width,tile){
    const pitch=r()-.5;
    const span=new Vector3(-Math.sin(a),pitch*1.45,Math.cos(a)).normalize().multiplyScalar(width*.5);
    const end=reach(root,a,length,rise);
    const fold=(r()-.5)*.147;
    const color=(.68+r()*.46)*(.68+.39*end.y/H);
    const first=positions.length/3;
    const twist=new Vector3().crossVectors(span,end.clone().sub(root)).normalize();
    for(let j=0;j<2;j++)for(let k=-1;k<=1;k+=level?2:1){
      const p=(j?end:root).clone().addScaledVector(span,k*(j?1:.78)).addScaledVector(twist,Math.abs(k)*fold);
      const normal=new Vector3(p.x,(p.y-1.83)*.69+.31,p.z).normalize().addScaledVector(twist,.31).normalize();
      const u=((tile%2)+.5+.481*k)*.5,v=(1-Math.floor(tile/2)+.018+.964*j)*.5;
      vertex(p,normal,u,v,1+level,j*(.5+r()*.47),color*(.63+.51*j));
    }
    if(level)indices.push(first,first+1,first+2,first+2,first+1,first+3);
    else indices.push(first,first+1,first+3,first+3,first+1,first+4,
      first+1,first+2,first+4,first+4,first+2,first+5);
  }

  const twist=r()*TAU,leanX=(r()-.5)*.22,leanZ=(r()-.5)*.22;
  const stemPoint=h=>new Vector3(h*leanX+.024*Math.sin(h*7),H*h,h*leanZ+.018*Math.sin(13*h));
  // In a whole cell of trees, group the little sprays into larger fans.
  // They grow in alternating directions to leave holes for sky and shafts
  // of light from above. The outer level also drops the secondary forks.
  function canopy(){
    const n=far?7:pine?12:10;
    if(far)tube([stemPoint(-.012),stemPoint(.76)],[.058,.016],3);
    else tube([stemPoint(-.012),stemPoint(.261),stemPoint(.59),stemPoint(.89)],[.063,.047,.031,.008],4);
    for(let i=0;i<n;i++){
      const a=i*2.39996+twist,h=i/(n-1);
      const start=pine?.129+.681*h:.231+.463*h;
      const base=stemPoint(start),out=pine?(.84-.61*h):(.88-.47*h*h);
      const up=pine?.27:.48+.23*r();
      const fork=reach(base,a,out*.56,up*.69);
      if(!far && i<6)tube([base,fork],[.033,.012],3);
      const tile=pine?1:i%3===0?3:i%2===0?0:2;
      const span=pine?1.15-.69*h:1.23-.42*h*h;
      if(far){
        leaves(base,a,out*1.19,up+.36,span*1.44,tile);
      }else{
        leaves(base,a+.64,out*.95,up+.13,span,tile);
        leaves(base,a-.49,out*.92,up+.31,span,tile);
        leaves(fork,a,out*.65,(pine?-.218:.12)+.192*r(),span*.76,tile);
      }
    }
  }
  function crown(){
    const whorls=[-.013,.009,.028,.075,.139,.214,.306,.42,.56,.71,.846,pine?.98:.929];
    tube(whorls.map(stemPoint),[.105,.092,.067,.054,.05,.047,.044,.04,.032,.025,.016,.004],12,true);
    for(let i=0;i<6;i++){
      const angle=twist+i*TAU/6+.3*r();
      tube([stemPoint(.038),reach(stemPoint(.003),angle,.079,0),reach(stemPoint(-.008),angle,.15+.076*r(),-.003)],
        [.031,.028,.005],5);
    }
    if(pine){
      // Narrow trees keep their tiered profile and drooping outer tips.
      for(let i=0;i<39;i++){
        const level=i/39,h=.174+.782*level,a=i*2.39996+twist;
        const root=stemPoint(h),w=(.89-level*.71)*(.71+.27*r());
        const mid=reach(root,a,w*.47,.073),tip=reach(mid,a,w*.39,-.091+r()*.092);
        tube([root,mid,tip],[.027*(1-.54*level),.012,.003],4);
        for(const side of [-1,1]){
          leaves(mid,a+side*.32,w*.643,-.09,.51-.196*level,1);
          leaves(lean(root,mid,.42),a+side*.67,w*.571,.024,.446-.157*level,1);
          leaves(tip,a+side*.61,.123,.08,.243,1);
        }
      }
    }else{
      const count=elm?15:17,tile=[3,2,0][form];
      for(let i=0;i<count;i++){
        const h=i/(count-1),a=i*2.39996+twist+(r()-.5)*.63;
        const fork=stemPoint([.198,.235,.259][form]+h*(elm?.392:.485));
        const lift=(elm?.497:.199)+.109*r()+(1-h)*(form===2?-.065:.046);
        const rise=Math.min(lift,H*.89-fork.y);
        const w=(.65-.517*h**2.5)*(.72+.388*r());
        const elbow=reach(fork,a,w*.375,rise*.664);
        const high=elm?.819*(1-.8*h):.114+.151*r();
        const bend=reach(elbow,a+.82*(r()-.5),w*.351,rise*.315+high*.67);
        const tip=reach(bend,a+.388*(r()-.5),w*.255,high*.213+.085);
        const girth=(.029+.012*r())*(1-.537*h);
        tube([fork,elbow,bend,tip],[girth,.68*girth,.39*girth,.006],6);
        for(let j=0;j<4;j++){
          const root=j===0?elbow:j===1?lean(elbow,bend,.645):j===2?bend:tip;
          const bearing=a+(j%2?1:-1)*(.27+r()*.83);
          const twig=reach(root,bearing,.096+.113*r(),.043+.133*r());
          const end=reach(twig,bearing+.83*(r()-.5),.081,.155*r()-.027);
          tube([root,twig,end],[.014-.006*h,.008,.002],4);
          const span=.448+.182*r()-.106*h;
          for(const sign of [-1,1]){
            leaves(end,bearing+sign*.577,.267+.157*r(),.339*h-.176+r()*.238,span,tile);
            leaves(lean(root,twig,.633),bearing+sign*1.49,.257,.094+.223*r(),span*.86,r()<.2?1:tile);
          }
        }
      }
    }
  }
  if(level)canopy();else crown();

  // The measured height belongs to the highest leaf, including its curl.
  let top=0;
  for(let i=1;i<positions.length;i+=3)top=Math.max(top,positions[i]);
  for(let i=1;i<positions.length;i+=3){
    positions[i]/=top;
    normals[i]*=top;
  }
  const geometry=new BufferGeometry();
  const put=(name,data,n)=>geometry.setAttribute(name,new Float32BufferAttribute(data,n));
  put('position',positions,3);put('normal',normals,3);put('uv',uv,2);put('aBough',parts,3);
  geometry.setIndex(indices);
  geometry.computeBoundingSphere();
  return geometry;
}
