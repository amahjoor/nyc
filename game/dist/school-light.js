import * as THREE from './vendor/three.module.min.js';
import {shared} from './gfx-common.js';

// Pack all levels in a single local map. The red channel stores the
// shadow of furniture, green the falloff of the ceiling fixtures, blue
// the light from the street windows. No per-lamp draws or moving probes.
export function* schoolLighting(f,lights,windows){
  const res=7,cols=Math.ceil(f.width*res)+2,rows=Math.ceil(f.depth*res)+2;
  const pixels=new Uint8Array(4*rows*cols*f.levels);
  const left=(x)=>Math.max(0,Math.floor((x-f.lo)*res));
  const right=(x)=>Math.min(cols-1,Math.ceil((x-f.lo)*res)+1);
  const bottom=(z)=>Math.max(0,Math.floor(z*res));
  const top=(z)=>Math.min(rows-1,Math.ceil(z*res)+1);

  // Work a few rows of fixtures at a time. Run the small raster loops
  // directly over the output buffer, with no callbacks per texel.
  let work=0;
  for(const {k,boxes} of f.floors)for(const box of boxes){
    const {l,r,start:s,end:e}=box;
    const tall=!box.kind || box.high-box.low>1.3;
    const blur=tall?.58:.39,strength=tall?146:93;
    const x0=left(l-blur),x1=right(r+blur),y1=top(e+blur);
    for(let j=bottom(s-blur);j<=y1;j++){
      let p=4*((k*rows+j)*cols+x0);
      const b=(j-.5)/res,v=Math.max(s-b,0,b-e);
      for(let i=x0;i<=x1;i++,p+=4){
        const a=f.lo+(i-.5)/res,u=Math.max(l-a,0,a-r),t=1-(u*u+v*v)/(blur*blur);
        if(t>0)pixels[p]=Math.max(pixels[p],t*t*strength);
      }
    }
    if(++work%48===0)yield;
  }
  for(const {k,x,z} of lights){
    const x0=left(x-4.67),x1=right(x+4.67),y1=top(z+4.67);
    for(let j=bottom(z-4.67);j<=y1;j++){
      let p=4*((k*rows+j)*cols+x0)+1;
      const v=(j-.5)/res-z,weight=1-v*v/21.5;
      for(let i=x0;i<=x1;i++,p+=4){
        const u=f.lo+(i-.5)/res-x,t=weight-u*u/21.5;
        if(t>0)pixels[p]=Math.min(255,pixels[p]+134*t*t);
      }
    }
    if(++work%13===0)yield;
  }
  for(const {k,x,w} of windows){
    const x0=left(x-w/2-3),x1=right(x+w/2+3),y1=top(9.4);
    for(let j=0;j<=y1;j++){
      let p=4*((k*rows+j)*cols+x0)+2;
      const weight=1-(j-.5)/(res*9.4);
      for(let i=x0;i<=x1;i++,p+=4){
        const d=Math.max(0,Math.abs(x-(f.lo+(i-.5)/res))-w/2),t=weight-d*d/9;
        if(t>0)pixels[p]=Math.max(pixels[p],Math.min(255,t*t*264));
      }
    }
    if(++work%16===0)yield;
  }
  const tex=new THREE.DataTexture(pixels,cols,rows*f.levels,THREE.RGBAFormat);
  tex.name='School · light and ground contact';
  tex.minFilter=tex.magFilter=THREE.LinearFilter;tex.needsUpdate=true;
  const coords=new THREE.Vector4(f.lo,1/f.rise,f.levels,res);
  return {key:'school-light-1',dispose:()=>tex.dispose(),bind(shader){
    shader.uniforms.schoolMap={value:tex};
    shader.uniforms.schoolCoord={value:coords};
    shader.uniforms.schoolSun=shared.uNycSunDir;
    shader.fragmentShader=`
      uniform sampler2D schoolMap;
      uniform vec4 schoolCoord;
      uniform vec3 schoolSun;
    `+shader.fragmentShader;
  },shade:`
      // Schools have waxed composition tile, terrazzo and sprung timber.
      // Normal and derivative tests keep the grout off the sides of steps.
      float level=clamp(floor((p.y+.22)*schoolCoord.y),0.,schoolCoord.z-1.);
      float localHeight=p.y-level/schoolCoord.y;
      vec2 dims=vec2(textureSize(schoolMap,0));
      vec2 within=(p.xz-vec2(schoolCoord.x,0.))*schoolCoord.w+1.;
      vec2 size=vec2(dims.x,dims.y/schoolCoord.z);
      vec2 at=(clamp(within,vec2(.5),size-.5)+vec2(0.,size.y*level))/dims;
      vec3 lightField=texture2D(schoolMap,at).rgb;
      float day=smoothstep(-.18,.38,schoolSun.y);
      float shadows=lightField.r*(1.-smoothstep(.01,1.05,localHeight));
      if(tileNo>8.5 && tileNo<11.5){
        vec2 q=p.xz/(tileNo<9.5?.305:tileNo<10.5?1.16:.107);
        if(tileNo>10.5){q.x*=.056; q.x+=floor(q.y)*.462;}
        vec2 line=abs(fract(q+.5)-.5);
        vec2 grad=fwidth(q)+.0007;
        vec2 edges=(1.-smoothstep(vec2(0.),grad+.005,line))*min(vec2(1.),.019/grad);
        float seam=max(edges.x,edges.y);
        float grain=fract(sin(dot(floor(q),vec2(31.233,5.17)))*151.117);
        diffuseColor.rgb*=.91+.12*grain;
        if(tileNo>9.5 && tileNo<10.5 && hasSiteGrain)
          diffuseColor.rgb*=.83+.42*texture2D(siteGrain,p.xz*.8).r;
        outgoingLight*=.92+.10*grain-.29*seam;
      }
      vec3 spill=(.18+.33*lightField.g)*vec3(1.,.945,.837)+.52*lightField.b*day*vec3(.80,.9,1.);
      outgoingLight=mix(outgoingLight,outgoingLight*(.48+.14*day)+diffuseColor.rgb*spill,smoothstep(.03,.41,p.z));
      outgoingLight*=1.-shadows;
      if(tileNo>6.5 && tileNo<8.5)outgoingLight+=diffuseColor.rgb*(tileNo>7.5?2.25:1.08);
  `};
}
