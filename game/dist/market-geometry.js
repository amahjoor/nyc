// Small static details at a pitch share a vertex buffer and a material.
// Coordinates are metres, Y up and +Z toward the customer.
import * as T from './vendor/three.module.min.js';

const cube=new T.BoxGeometry(1,1,1);
const spheres=new Map(),rings=new Map(),rods=new Map();
function shared(cache,key,make){
  if(!cache.has(key))cache.set(key,make());
  return cache.get(key);
}

const vector=new T.Vector3(),position=new T.Vector3(),scale=new T.Vector3(),
  up=new T.Vector3(0,1,0),quaternion=new T.Quaternion(),euler=new T.Euler(),
  matrix=new T.Matrix4(),normal=new T.Matrix3(),tint=new T.Color();
export class MarketShape{
  constructor(){
    this.p=[];this.n=[];this.c=[];this.i=[];
  }
  triangle(a,b,c,color){
    const start=this.p.length/3;
    vector.subVectors(b,a).cross(position.subVectors(c,a)).normalize();
    tint.set(color);
    for(const v of [a,b,c]){
      this.p.push(v.x,v.y,v.z);
      this.n.push(vector.x,vector.y,vector.z);
      this.c.push(tint.r,tint.g,tint.b);
    }
    this.i.push(start,start+1,start+2);
  }
  add(shape,x,y,z,w,h,d,color,turn=0,pitch=0,roll=0){
    const offset=this.p.length/3;
    if(typeof turn==='number')quaternion.setFromEuler(euler.set(pitch,turn,roll,'YXZ'));
    else quaternion.copy(turn);
    matrix.compose(position.set(x,y,z),quaternion,scale.set(w,h,d));
    normal.getNormalMatrix(matrix);
    tint.set(color);
    const attr=shape.attributes;
    for(let j=0;j<attr.position.count;j++){
      vector.fromBufferAttribute(attr.position,j).applyMatrix4(matrix);
      this.p.push(vector.x,vector.y,vector.z);
      vector.fromBufferAttribute(attr.normal,j).applyMatrix3(normal).normalize();
      this.n.push(vector.x,vector.y,vector.z);
      const ao=.91+.09*vector.y;
      this.c.push(tint.r*ao,tint.g*ao,tint.b*ao);
    }
    if(shape.index)for(const j of shape.index.array)this.i.push(offset+j);
    else for(let j=0;j<attr.position.count;j++)this.i.push(offset+j);
  }
  box(...args){this.add(cube,...args);}
  oval(x,y,z,rx,ry,rz,color,turn=0,pitch=0,roll=0,segments=10){
    const sphere=shared(spheres,segments,()=>new T.SphereGeometry(1,segments,Math.max(4,Math.floor(segments*.72))));
    this.add(sphere,x,y,z,rx,ry,rz,color,turn,pitch,roll);
  }
  rod(a,b,r,color,top=r,sides=10){
    const diff=vector.set(b[0]-a[0],b[1]-a[1],b[2]-a[2]);
    const h=diff.length();
    if(h<1e-7)return;
    const cylinder=shared(rods,sides+':'+top/r,()=>new T.CylinderGeometry(top/r,1,1,sides));
    const q=quaternion.setFromUnitVectors(up,diff.normalize());
    this.add(cylinder,(a[0]+b[0])/2,(a[1]+b[1])/2,(a[2]+b[2])/2,r,h,r,color,q);
  }
  ring(x,y,z,r,tube,color,turn=0,pitch=0,roll=0,segments=16){
    const shape=shared(rings,segments+':'+tube/r,()=>new T.TorusGeometry(1,tube/r,6,segments));
    this.add(shape,x,y,z,r,r,r,color,turn,pitch,roll);
  }
  wire(points,r,color,segments=14,sides=5){
    const spline=new T.CatmullRomCurve3(points.map(v=>new T.Vector3(...v)));
    this.add(new T.TubeGeometry(spline,segments,r,sides,false),0,0,0,1,1,1,color);
  }
  geometry(){
    const geometry=new T.BufferGeometry();
    for(const [key,values] of [['position',this.p],['normal',this.n],['color',this.c]]){
      geometry.setAttribute(key,new T.Float32BufferAttribute(values,3));
    }
    geometry.setIndex(this.i);
    geometry.computeBoundingSphere();
    return geometry;
  }
  build(parent,name,options={}){
    const geometry=this.geometry();
    const material=new T.MeshStandardMaterial({vertexColors:true,roughness:.64,...options});
    const mesh=new T.Mesh(geometry,material);
    mesh.name=name;
    mesh.receiveShadow=true;mesh.castShadow=true;
    parent.add(mesh);
    return mesh;
  }
}

export function paint(width,height,draw){
  if(typeof document==='undefined')return;
  const canvas=document.createElement('canvas');
  canvas.width=width;canvas.height=height;
  const c=canvas.getContext('2d');
  if(!c?.fillText)return;
  draw(c,width,height);
  const texture=new T.CanvasTexture(canvas);
  texture.colorSpace=T.SRGBColorSpace;
  texture.anisotropy=4;
  return texture;
}

export function panel(parent,name,texture,x,y,z,width,height,turn=0,pitch=0,roll=0,lit=0){
  if(!texture)return;
  const mat=new T.MeshStandardMaterial({map:texture,roughness:.58,
    emissiveMap:lit?texture:null,emissive:lit?0xffffff:0,emissiveIntensity:lit,alphaTest:.42});
  const mesh=new T.Mesh(new T.PlaneGeometry(width,height),mat);
  mesh.name=name;
  mesh.position.set(x,y,z);
  mesh.rotation.set(pitch,turn,roll,'YXZ');
  mesh.receiveShadow=true;
  parent.add(mesh);
  return mesh;
}

export function ink(c,text,x,y,width,height,color,style='900',font='sans-serif'){
  c.fillStyle=color;c.font=style+' '+height+'px '+font;
  c.textAlign='center';c.textBaseline='middle';
  c.fillText(text,x,y,width);
}
