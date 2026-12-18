import * as T from './vendor/three.module.min.js';

// Project onto the outer layer of the fitted shirt in bind space. The
// lapel pin rides the chest bone through a lean or an arm swing.
export function dressPin(built,look,at,attach,tee=false){
  const {rig}=built,s=rig.height/1.76;
  const centre=at('spine_03'),arm=at('upperarm_l');
  const x=tee?centre.x:centre.x+.41*(arm.x-centre.x),y=arm.y-(tee?.185:.115)*s;
  let z=centre.z;
  for(const piece of built.pieces){
    if(piece.kind!=='skin' && piece.kind!=='garment')continue;
    const p=piece.position;
    for(let i=0;i<p.length;i+=3){
      if(Math.abs(p[i]-x)<.042*s && Math.abs(p[i+1]-y)<.039*s)z=Math.max(z,p[i+2]);
    }
  }
  const r=s*(tee?.078:.035);
  const ink=0x35211a,cream=0xffefd4;
  const put=(shape,color,a=0,b=0,d=0,metal=false)=>{
    shape.scale(r,r,r);
    shape.translate(x+a*r,y+b*r,z+s*.002+d*r);
    attach('spine_03',tee?'Rye club patch':'Pug pin',shape,{color,roughness:metal?.32:.66,metalness:metal?.65:.03});
  };
  const oval=(a,b,w,h,c,d=.13,roll=0)=>{
    const g=new T.SphereGeometry(1,12,8);
    g.scale(w,h,.036);g.rotateZ(roll);put(g,c,a,b,d);
  };
  put(new T.CylinderGeometry(1,1,.1,32).rotateX(Math.PI/2),tee?ink:0xc5bcb3,0,0,0,!tee);
  put(new T.CircleGeometry(.95,32),tee?0x633e2a:look.trimColour||0x339496,0,0,.06);
  if(!tee && look.bag==='pug-toast'){
    put(new T.BoxGeometry(1,1,.045),cream,0,-.1,.12);
    oval(0,.34,.64,.33,cream);
    oval(0,0,.21,.22,0xffbf30,.19);
  }else if(!tee && look.bag==='pug-heart'){
    for(const side of [-1,1])oval(.224*side,0,.346,.618,cream,.13,-side*.64);
  }else if(tee){
    for(const side of [-1,1])oval(.53*side,.33,.25,.39,ink,.13,side*.27);
    oval(0,0,.67,.623,cream,.188);
    for(const side of [-1,1])oval(.31*side,.1,.12,.12,ink,.25);
    oval(0,-.24,.34,.265,ink,.25);oval(0,-.43,.124,.14,0xef7c6e,.29);
  }else{
    oval(0,-.25,.46,.37,cream);
    for(const side of [-1,1]){
      oval(.52*side,.175,.14,.21,cream,.13,-side*.29);
      oval(.19*side,.439,.14,.24,cream);
    }
  }
}
