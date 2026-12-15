import * as THREE from './vendor/three.module.min.js';

const PAINT=0, METAL=1;
export function builder() {
  // Nested fittings become part of one indexed draw. Smooth welded surfaces
  // keep shared normals, while sharp grooves use separate edge rings.
  const positions=[],normals=[],colors=[],finish=[],uv=[],indices=[],tone=new THREE.Color();
  function add(g,hex,surface=PAINT) {
    const p=g.attributes.position,n=g.attributes.normal,t=g.attributes.uv,base=positions.length/3;
    tone.set(hex);
    for(let i=0;i<p.count;i++){
      positions.push(p.getX(i),p.getY(i),p.getZ(i));
      normals.push(n.getX(i),n.getY(i),n.getZ(i));
      colors.push(Math.round(tone.r*255),Math.round(tone.g*255),Math.round(tone.b*255));
      finish.push(surface);uv.push(t?.getX(i)||0,t?.getY(i)||0);
    }
    if(g.index)for(const i of g.index.array)indices.push(i+base);
    else for(let i=0;i<p.count;i++)indices.push(i+base);
    g.dispose();
  }
  function box(x,y,z,w,h,d,c,s=PAINT,ax=0,az=0) {
    const g=new THREE.BoxGeometry(w,h,d);
    if(ax)g.rotateX(ax);
    if(az)g.rotateZ(az);
    add(g.translate(x,y,z),c,s);
  }
  const up=new THREE.Vector3(0,1,0),rotation=new THREE.Quaternion(),dir=new THREE.Vector3();
  function rod(a,b,r,c,s=METAL,end=r,n=7,capped=false) {
    dir.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const g=new THREE.CylinderGeometry(end,r,dir.length(),n,1,!capped);
    g.applyQuaternion(rotation.setFromUnitVectors(up,dir.normalize()));
    add(g.translate((a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2),c,s);
  }
  function wire(points,r,c,s=METAL,n=10) {
    const line=new THREE.CatmullRomCurve3(points.map(p=>new THREE.Vector3(...p)));
    add(new THREE.TubeGeometry(line,n,r,5),c,s);
  }
  function loft(loops,c,s,wrap=false,closed=false,stations) {
    const pos=[],index=[],m=loops.length,n=loops[0].length;
    for(const loop of loops)for(const p of loop)pos.push(...p);
    for(let i=0;i<(wrap?m:m-1);i++)for(let j=0;j<(closed?n:n-1);j++){
      const a=i*n+j,b=((i+1)%m)*n+j,k=((j+1)%n)-j;
      index.push(a,b,b+k,a,b+k,a+k);
    }
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));g.setIndex(index);g.computeVertexNormals();
    if(stations){
      const tex=[];
      for(const v of stations)for(let j=0;j<n;j++)tex.push(j/(n-1),v);
      g.setAttribute('uv',new THREE.Float32BufferAttribute(tex,2));
    }
    add(g,c,s);
  }
  // Turn a radius/height profile about an arbitrary axis. Make separate
  // calls at sharp edges so the normals on the flats stay perpendicular.
  function turn(p,c,s=METAL,n=18,origin=[0,0,0],axis=[0,1,0]){
    const g=new THREE.LatheGeometry(p.map(([r,h])=>new THREE.Vector2(r,h)),n);
    g.applyQuaternion(rotation.setFromUnitVectors(up,dir.fromArray(axis).normalize()));
    add(g.translate(...origin),c,s);
  }
  function geometry(){
    const g=new THREE.BufferGeometry();
    g.setAttribute('position',new THREE.Float32BufferAttribute(positions,3));
    g.setAttribute('normal',new THREE.Float32BufferAttribute(normals,3));
    g.setAttribute('color',new THREE.Uint8BufferAttribute(colors,3,true));
    g.setAttribute('finish',new THREE.Uint8BufferAttribute(finish,1));
    g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
    g.setIndex(indices);
    return g;
  }
  return {rod,wire,box,loft,turn,geometry,add};
}
