import * as THREE from './vendor/three.module.min.js';
import {builder} from './metalwork.js';
import {lightServing} from './human-light.js';
import {drafts,keys,KEY_SURFACE,TRAVEL} from './cafe-draft.js';

const SHELL=0,EDGE=1,PANEL=2,EMBLEM=3,SPEAKER=4,CAP=10;

// A machined edge, a rounded corner and a separate flat face. Unlike
// the lid the key tops move, so the finish tag carries the cap number.
function slab(w,d,h,r,bevel,n=3){
  const pos=[],normal=[],uv=[],indices=[];
  const add=(x,y,z,nx,ny,nz)=>{
    pos.push(x,y,z);normal.push(nx,ny,nz);
    uv.push(.5-x/w,.5+z/d);
  };
  // Looking down, walk round the perimeter from right to front.
  const count=(n+1)*4;
  for(let j=0;j<4;j++){
    const previous=(j-1)*count;
    const y=[0,h-bevel,h,h][j],inset=j<2?0:bevel;
    const flat=j===3,tilt=j===2?Math.SQRT1_2:flat?1:0;
    const out=flat?0:j===2?Math.SQRT1_2:1;
    for(let i=0;i<count;i++){
      const k=Math.floor(i/(n+1)),angle=(k+i%(n+1)/n)*Math.PI*.5;
      const a=Math.cos(angle),b=Math.sin(angle);
      const x=(k===0||k===3?1:-1)*(w*.5-r)+(r-inset)*a;
      const z=(k<2?1:-1)*(d*.5-r)+(r-inset)*b;
      add(x,y,z,a*out,tilt,b*out);
      if(j>0 && j<3){
        const p=previous+i,q=previous+(i+1)%count;
        indices.push(p,p+count,q,q,p+count,q+count);
      }
    }
  }
  add(0,h,0,0,1,0);
  const peak=count*4;
  for(let i=0;i<count;i++)indices.push(peak,3*count+(i+1)%count,3*count+i);
  const g=new THREE.BufferGeometry();
  g.setIndex(indices);
  g.setAttribute('position',new THREE.Float32BufferAttribute(pos,3));
  g.setAttribute('normal',new THREE.Float32BufferAttribute(normal,3));
  g.setAttribute('uv',new THREE.Float32BufferAttribute(uv,2));
  return g;
}

export function laptopGeometry(){
  const m=builder(),alloy=0x989fa5,rim=0xd2d5d3,black=0x121519;
  const part=(shape,x,y,z,c,finish=SHELL)=>m.add(shape.translate(x,y,z),c,finish);
  part(slab(.319,.216,.0097,.012,.0013,6),0,.0023,0,alloy);
  m.box(0,.002,0,.307,.001,.205,0x495155);
  for(const s of [-1,1]){
    // Rubber feet, a pair of oval ports and a drilled speaker grille.
    for(const z of [-.083,.087])m.rod([s*.13,.0003,z],[s*.13,.0028,z],.006,black,EDGE);
    for(const z of [.036,.052]){
      m.box(s*.1596,.0075,z,.00035,.0038,.0119,0x54585c);
      m.box(s*.15985,.0075,z,.00031,.00265,.0107,black,EDGE);
      m.box(s*.1600,.0075,z,.00021,.0009,.0063,rim);
    }
    m.rod([s*.111,.013,.099],[s*.137,.013,.099],.0055,0x595e62,EDGE,.0055,12,true);
    part(slab(.0103,.089,.00043,.002,.0001),s*.1452,.012,.04,alloy,SPEAKER);
  }
  m.rod([-.111,.013,.099],[.111,.013,.099],.0052,black,EDGE,.0052,12,true);
  part(slab(.274,.099,.0005,.005,.0003),0,.012,.04,0x17191e,EDGE);
  part(slab(.118,.077,.00039,.0056,.0003),0,.012,-.057,0x4d565c,EDGE);
  part(slab(.1164,.0754,.00024,.0048,.00016),0,.01239,-.057,0xaeb2b3);
  // Full-height sides on each cap. A press bottoms out above the tray.
  for(const key of keys){
    const bottom=.01228;
    part(slab(key.w,.01665,KEY_SURFACE-bottom,.00265,.00043,2),key.x,bottom,key.z,0x25272c,CAP+key.id);
  }

  const open=-Math.PI/2+.289;
  function panel(shape,y,z,c,tag=SHELL){
    shape.translate(0,y,z).rotateX(open);
    part(shape,0,.014,.099,c,tag);
  }
  panel(slab(.318,.207,.0056,.011,.0011,6),-.0033,.1035,alloy);
  panel(slab(.316,.204,.0012,.009,.00048,6),.0023,.1036,black,EDGE);
  panel(slab(.302,.188,.00038,.003,.00019,4),.0035,.1022,0x192431,PANEL);
  const lens=new THREE.SphereGeometry(.00177,9,6).scale(1,.327,1);
  panel(lens,.00351,.2006,0x242827,EDGE);
  // Close the back with an outward face. Its raised enamel decal
  // uses the same atlas as the key legends, so there is one draw.
  panel(slab(.3177,.2067,.00076,.0109,.00064,6).rotateZ(Math.PI),-.0033,.1035,alloy);
  panel(slab(.056,.056,.00061,.0279,.00032,8).rotateZ(Math.PI),-.00408,.116,0xfde3bc,EMBLEM);
  return m.geometry();
}

// The atlas stores completed pages. Reveal their last line in the
// shader and blink the insertion point without uploading a new canvas.
function notebook(){
  const sheet=document.createElement('canvas');
  sheet.width=sheet.height=1024;
  const g=sheet.getContext('2d');
  const block=(x,y,w,h,ink)=>{g.fillStyle=ink;g.fillRect(x,y,w,h);};
  const type=(x,y,text,face,ink)=>{g.fillStyle=ink;g.font=face;g.fillText(text,x,y);};
  const dot=(x,y,r,ink)=>{g.fillStyle=ink;g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fill();};
  const navy='#172d39',paper='#fff9e9',orange='#d97843';
  for(const [i,p] of drafts.entries()){
    g.save();
    g.translate(i%2*512,Math.floor(i/2)*320);
    block(0,0,512,320,navy);
    block(11,30,490,277,'#cad3ce');
    block(82,30,419,277,paper);
    for(const [n,col] of ['#ee876a','#ffe29e','#99d3aa'].entries())dot(17+14*n,15,4,col);
    type(73,19,'NOTES   /   CITY WALK','bold 12px sans-serif','#dae6dd');
    type(407,19,'DRAFT   0'+(i+1),'11px monospace','#dae6dd');
    for(let j=0;j<drafts.length;j++){
      const y=42+64*j;
      block(24,y,44,52,j===i?orange:'#afbdbb');
      block(26,y+2,40,48,paper);
      block(31,y+11,21,3,navy);
      for(let l=0;l<4;l++)block(31,y+19+5*l,l===3?15:29,1.4,'#80979d');
    }
    type(116,71,'F I E L D    N O T E S      /      N Y C','bold 11px sans-serif',orange);
    type(114,115,p.title,'bold 29px Georgia,serif',navy);
    block(116,131,339,1.6,'#c7c5b5');
    type(116,168,p.first,'16px Georgia,serif',navy);
    type(116,194,p.second,'16px Georgia,serif',navy);
    for(let j=0;j<p.line.length;j++){
      const ch=j===0?p.line[j].toUpperCase():p.line[j];
      type(116+j*9.6,232,ch,'15px monospace',navy);
    }
    block(116,271,339,1.2,'#ddd8c7');
    type(116,288,'L O C A L    C O P Y','10px sans-serif','#5b797d');
    type(424,288,'0'+(i+1),'11px monospace','#5b797d');
    g.restore();
  }
  block(0,640,1024,384,'#24262b');
  g.textAlign='center';
  for(const key of keys){
    const x=key.id%16*64+32,y=672+Math.floor(key.id/16)*64;
    const text=key.name.length===1?key.name.toUpperCase():key.name;
    type(x,y+(text.length===1?10:4),text,text.length===1?'27px sans-serif':'12px sans-serif','#faf4df');
  }
  // A sunset and a little bridge on the lid.
  dot(64,960,72,paper);
  dot(64,960,58,navy);
  dot(66,950,32,orange);
  for(const x of [37,91]){
    block(x-4,934,8,50,paper);
    block(x-7,932,14,5,paper);
  }
  block(12,972,104,6,paper);
  g.strokeStyle=paper;g.lineWidth=2.4;
  g.beginPath();g.moveTo(13,966);g.lineTo(37,938);
  g.quadraticCurveTo(64,986,91,938);g.lineTo(115,966);g.stroke();
  for(let x=32;x<=96;x+=8)block(x,988+Math.sin(x)*1.8,5,2,'#95b7b9');
  const texture=new THREE.CanvasTexture(sheet);
  texture.colorSpace=THREE.SRGBColorSpace;texture.anisotropy=4;
  texture.name='City walk drafts';
  return texture;
}

export function cafeLaptop(capacity){
  const geometry=laptopGeometry(),atlas=typeof document!=='undefined'?notebook():null;
  const frame=new THREE.InstancedBufferAttribute(new Float32Array(4*capacity),4);
  frame.setUsage(THREE.DynamicDrawUsage);
  geometry.setAttribute('deskFrame',frame);
  const material=lightServing(new THREE.MeshStandardMaterial({vertexColors:true,roughness:.47}));
  const lit=material.onBeforeCompile;
  material.customProgramCacheKey=()=>'notebook-in-shop';
  material.onBeforeCompile=(shader,renderer)=>{
    lit.call(material,shader,renderer);
    shader.uniforms.deskAtlas={value:atlas};
    const vars='varying vec4 vDesk; varying vec3 vStroke; varying float vGloss;\n';
    shader.vertexShader=vars+'attribute vec4 deskFrame; attribute float finish;\n'+shader.vertexShader
      .replace('#include <begin_vertex>',`
        #include <begin_vertex>
        vDesk=vec4(uv,finish,normal.y);
        vStroke=vec3(deskFrame.xy,0.);
        vGloss=finish==0.?.46:.19;
        if(finish>=${CAP}. && abs(finish-${CAP}.-deskFrame.z)<.1){
          transformed.y-=deskFrame.w*${TRAVEL};
          vStroke.z=deskFrame.w;
        }`);
    shader.fragmentShader=vars+'uniform sampler2D deskAtlas;\n'+shader.fragmentShader
      .replace('#include <color_fragment>',`
        #include <color_fragment>
        float part=floor(vDesk.z+.5);
        vec2 point=vec2(vDesk.x,1.-vDesk.y);
        if(part>=${CAP}. && vDesk.w>.95){
          float key=part-${CAP}.;
          vec2 coord=vec2(mod(key,16.),floor(key/16.)+10.)+point;
          diffuseColor.rgb=texture2D(deskAtlas,vec2(coord.x,16.-coord.y)/16.).rgb*(1.-vStroke.z*.35);
        }
        if(part==${EMBLEM}.){
          diffuseColor.rgb=texture2D(deskAtlas,vec2(point.x,vDesk.y)*.125).rgb;
        }
        if(part==${SPEAKER}.){
          float fade=1.-smoothstep(.055,.31,fwidth(point.x));
          vec2 grid=fract(point*vec2(6.,54.))-.5;
          diffuseColor.rgb*=1.-fade*.89*(1.-smoothstep(.14,.35,length(grid)));
        }`)
      .replace('#include <opaque_fragment>',`
        if(part==${PANEL}.){
          vec2 pixel=point*vec2(512.,320.);
          float page=floor(vStroke.x+.5);
          vec2 tile=vec2(mod(page,2.),floor(page*.5))*vec2(512.,320.);
          float pen=116.+9.6*floor(vStroke.y+.125);
          bool line=pixel.x>114. && pixel.x<471. && pixel.y>=211. && pixel.y<241.;
          vec2 texel=pixel;
          if(line && pixel.x>pen)texel.y=252.;
          vec2 uvDesk=(tile+clamp(texel,vec2(2.),vec2(510.,318.)))/1024.;
          vec3 paper=texture2D(deskAtlas,vec2(uvDesk.x,1.-uvDesk.y)).rgb;
          if(line && abs(pixel.x-pen)<1.2 && pixel.y>216. && pixel.y<236. && fract(vStroke.y+.125)>.375)
            paper=vec3(.021,.14,.29);
          float lens=max(0.,dot(normal,normalize(vViewPosition)));
          float sky=smoothstep(.25,.7,point.y-point.x*.46);
          outgoingLight=paper*(.78+.18*lens)+vec3(.022,.033,.047)*(sky+.92-lens);
        }
        #include <opaque_fragment>`);
  };
  const mesh=new THREE.InstancedMesh(geometry,material,capacity);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.name='cafeLaptop';
  mesh.userData.page=frame;
  mesh.frustumCulled=false;mesh.count=0;mesh.visible=false;
  material.addEventListener('dispose',()=>atlas?.dispose());
  return mesh;
}
