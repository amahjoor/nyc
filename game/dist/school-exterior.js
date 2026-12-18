import * as THREE from './vendor/three.module.min.js';
import {parts} from './site-model.js';

const iron=0x273235,bronze=0x967242,slate=0x42484b;
const palettes={
  brick:{wall:0x955440,trim:0xd4b995,frame:0x334445,band:0x1a5c50,ink:'#f7ebcb',field:'#134941',hall:0xeadfca,locker:0x528690},
  stone:{wall:0xc5b298,trim:0xdeceaf,frame:0x354040,band:0x305471,ink:'#f7e5b0',field:'#21384a',hall:0xf1e7d2,locker:0x3b6683},
  modern:{wall:0xaa7561,trim:0xdacfc1,frame:0x252c30,band:0xe47939,ink:'#ffffff',field:'#243540',hall:0xf2ece4,locker:0x367472}
};

export function schoolPalette(f){
  const p=palettes[f.style];
  return {...p,accent:[p.band,0xb76539,0x28868b],primary:f.program==='primary'};
}

// A sheet of glazing, kept separate from the opaque geometry so that
// the classroom, the street and the door on the other side remain visible.
export function glaze(kit,model,parent=kit.group,count=0){
  const geometry=model.buildGeometry();
  if(!geometry)return;
  geometry.computeVertexNormals();
  const glass=new THREE.MeshBasicMaterial({side:THREE.DoubleSide,transparent:true,depthWrite:false});
  glass.forceSinglePass=true;
  glass.onBeforeCompile=s=>{
    const vars='varying vec3 glassEye,glassNormal;\n';
    s.vertexShader=vars+s.vertexShader.replace('#include <begin_vertex>',`
      #include <begin_vertex>
      vec4 panePoint=vec4(position,1.);
      vec3 paneNormal=normal;
      #ifdef USE_INSTANCING
        panePoint=instanceMatrix*panePoint;
        paneNormal=mat3(instanceMatrix)*paneNormal;
      #endif
      glassEye=cameraPosition-(modelMatrix*panePoint).xyz;
      glassNormal=mat3(modelMatrix)*paneNormal;
    `);
    s.fragmentShader=vars+s.fragmentShader.replace('#include <color_fragment>',`
      #include <color_fragment>
      vec3 eye=normalize(glassEye),n=normalize(glassNormal);
      float edge=1.-abs(dot(n,eye));
      vec3 ray=reflect(-eye,n);
      float sky=smoothstep(.02,.52,ray.y);
      diffuseColor.rgb=mix(vec3(.103,.158,.176),vec3(.49,.67,.77),sky);
      diffuseColor.a=.072+.38*edge*edge+.055*sky;
    `);
  };
  const pane=count?new THREE.InstancedMesh(geometry,glass,count):new THREE.Mesh(geometry,glass);
  if(count)kit.own(pane);
  pane.name='School glazing';parent.add(pane);
  kit.own(geometry);kit.own(glass);
  return pane;
}

export function entranceDoors(kit,c,leaves){
  for(const side of [-1,1]){
    const door=parts(),window=parts(),pivot=new THREE.Group();
    const leaf=leaves.find(d=>d.entry && d.dir===-side),l=-side*.791;
    pivot.position.set(leaf.a,leaf.y,leaf.b);
    leaf.update=()=>{pivot.rotation.y=leaf.turn*leaf.angle;};
    pivot.name='Entrance door';kit.group.add(pivot);
    const box=(x,w,h,y,color,d=.086)=>door.box(x,0,w,d,h,y,color,5);
    for(const u of [0,-side*1.492])box(u,.127,2.43,0,c.frame);
    for(const [y,h] of [[0,.47],[.967,.102],[2.299,.13]])box(l,1.55,h,y,c.frame);
    box(l,1.42,.25,.026,slate,.092);
    for(const [lo,hi] of [[.45,.98],[1.06,2.31]]){
      window.quad([0,0,lo],[l*2,0,lo],[l*2,0,hi],[0,0,hi],0xffffff);
    }
    const a=-1.311*side;
    for(const y of [.81,1.25])door.box(a,-.085,.043,.103,.045,y,bronze,5);
    door.rod([a,-.14,.81],[a,-.14,1.29],.024,bronze);
    door.box(l,.09,1.24,.093,.071,1.02,slate,5);
    kit.add(door,pivot);glaze(kit,window,pivot);
  }
}

export function* schoolFacade(kit,f,c,glass,windows){
  const {box,rod}=kit.m,{sign}=kit;
  const {lo,hi,ceiling:top,rise}=f;
  const modern=f.style==='modern',stone=f.style==='stone';
  const {wall,trim,frame,band,ink,field}=c;
  const street=f.street-f.floor,lip=Math.min(6.86,-lo*2-.26,hi*2-.26)/2;
  const panel=(a,w,y,h,color=wall,d=.334,b=.036,tile=stone?1:3)=>{
    if(w>.001&&h>.001)box(a,b,w,d,h,y,color,tile);
  };
  const pane=(x,width,y,h)=>glass.quad([x-width/2,.04,y],[x+width/2,.04,y],
    [x+width/2,.04,y+h],[x-width/2,.04,y+h],0xffffff);

  function windowBay(k,left,right,i){
    const a=(left+right)*.5,span=right-left,base=k*rise;
    if(span<1.4){
      panel(a,span,base-(k?0:2),rise+(k?.05:2.03));return;
    }
    const trimWidth=modern?.2:stone?.59:.47;
    const w=span-trimWidth,low=base+(modern?.68:.91),h=rise-(modern?1.01:1.57);
    const lower=k?base:Math.min(-1.91,street-.61);
    panel(a,w,lower,low-lower);
    panel(a,w,low+h,base+rise-low-h+.021);
    for(const side of [-1,1]){
      const x=a+side*(w/2+trimWidth/4);
      panel(x,trimWidth*.5+.012,lower,base+rise-lower);
      panel(a+side*(w-.083)/2,.101,low,h,frame,.16,.018,5);
    }
    pane(a,w,low,h);
    windows.push({k,x:a,w});
    const num=modern?Math.max(2,Math.round(w/1.07)):Math.max(2,Math.round(w/.82));
    for(let j=1;j<num;j++)panel(a+w*(j/num-.5),.067,low,h,frame,.109,.012,5);
    for(const v of [0,h*.68,h-.061])panel(a,w,low+v,.066,frame,.129,0,5);
    if(!modern)panel(a,w,low+h*.342,.028,frame,.081,.014,5);
    panel(a,w+.196,low-.121,.126,trim,.468,-.063,1);
    // Recessed roller shades have a different drop at each bay.
    const shade=(f.seed+(i+1)*31+k*19)%11;
    if(shade<6){
      const drop=(.081+shade*.035)*h;
      panel(a,w-.115,low+h-drop,drop,0xd3d1ba,.035,.166,0);
      panel(a,w-.108,low+h-drop,.024,slate,.046,.16,5);
    }
    if(modern){
      panel(left+.052,.143,base,rise,i%4===1?band:frame,.468,-.161,5);
      panel(a,w+.27,low+h,rise-h-.67,frame,.22,-.097,5);
    }else{
      panel(a,w+.21,low+h+.041,.142,trim,.417,-.082,1);
      if(stone){
        const n=Math.ceil(rise/.419);
        for(let j=0;j<n;j++)panel(left,.56,base+j*rise/n,rise/n-.013,trim,.178,-.165,1);
        panel(a,.264,low+h+.03,.265,trim,.172,-.277,1);
      }else if(!k){
        for(let j=0;j<=num*2;j++){
          const x=a+w*(j/(num*2)-.5);
          rod([x,-.085,low+.04],[x,-.085,low+.87],.013,iron);
        }
        for(const v of [.16,.84])box(a,-.085,w,.04,.037,low+v,iron,5);
      }
    }
  }
  // Align window groups to the room walls. At a change of floor their
  // spacing can differ while the piers, sills and central bay continue.
  for(const {k,rooms} of f.floors){
    const cuts=new Set([lo,-lip,lip,hi]);
    for(const r of rooms)if(r.start===0)for(const edge of [r.l,r.r])
      if(Math.abs(edge)>lip+1.57 && edge<hi-1.5 && edge>lo+1.5)cuts.add(edge);
    const ends=[...cuts].sort((a,b)=>a-b);
    for(let j=1;j<ends.length;j++){
      const start=ends[j-1],end=ends[j];
      if(start===-lip && end===lip && !k)continue;
      const n=Math.max(1,Math.round((end-start)/(modern?3.34:3.08)));
      for(let i=0;i<n;i++)windowBay(k,start+(end-start)*i/n,start+(end-start)*(i+1)/n,i+7*j);
    }
    const y=(k+1)*rise;
    panel((lo+hi)/2,f.width+.11,y-.151,.186,modern?frame:trim,.323,-.167,modern?5:1);
    if(stone)panel((lo+hi)/2,f.width+.11,y-.246,.075,bronze,.39,-.1,5);
    yield;
  }
  for(const [a,b] of [[lo,-lip],[lip,hi]]){
    panel((a+b)/2,b-a,street-1,1.54,0x625e54,.28,-.088,1);
    panel((a+b)/2,b-a,street+.487,.09,trim,.322,-.102,1);
  }

  // Projecting stone entrance or steel canopy. Room for two program
  // names on a shared campus, even across a narrow infill entrance.
  const cols=lip-1.61;
  for(const s of [-1,1]){
    panel(s*(1.61+cols*.5),cols+.07,street-.92,rise-street+.96,trim,.659,-.129,1);
    panel(s*(lip-.192),.39,street-.58,top-street+.62,modern?band:trim,.787,-.152,modern?5:1);
    box(s*1.593,-.037,.12,.38,2.54,street,frame,5);
    if(cols<.85)continue;
    const x=s*(lip-.431);
    panel(x,.389,street,.609,slate,.28,-.45,1);
    panel(x,.42,street+.622,2.176,modern?band:trim,.23,-.438,1);
    panel(x,.25,street+1.71,.662,iron,.185,-.607,5);
    panel(x,.165,street+1.77,.524,0xffdfaf,.109,-.675,7);
    if(!modern){
      for(let j=0;j<5;j++)panel(x,.49,street+.66+j*.405,.052,trim,.12,-.58,1);
      panel(x,.62,street+2.683,.173,trim,.285,-.499,1);
    }
    if(cols>1.34){
      const u=s*(lip-.957);
      panel(u,.53,street+1.325,.726,slate,.076,-.493,5);
      sign(u,-.539,street+1.78,.465,.153,s===1?'NYC':'01',{field,ink});
      sign(u,-.539,street+1.539,.476,.134,s===1?'PUBLIC':'MAIN',{field,ink});
      sign(u,-.539,street+1.39,.476,.13,s===1?'SCHOOLS':'ENTRY',{field,ink});
    }
  }
  const sill=street+2.435,cap=street+2.99;
  panel(0,3.26,sill,.125,frame,.34,.05,5);
  pane(0,3.12,sill+.115,.43);
  for(const a of [-1.562,-.78,0,.78,1.562])panel(a,.057,sill+.11,.45,frame,.146,.032,5);
  panel(0,lip*2,cap,rise-cap+.098,wall);
  const wide=lip*2+.286;
  const topOfDoor=Math.min(cap+.935,rise-.063),signH=topOfDoor-cap;
  panel(0,wide,cap,signH,modern?frame:band,.846,-.234,5);
  const stripes=f.campus.slice(0,2);
  const line=signH/(stripes.length+1);
  const nameWidth=wide-.27;
  for(const [i,place] of stripes.entries())
    sign(0,-.665,topOfDoor-line*(i+1)-.006,nameWidth,line*.982,place.name.toUpperCase(),{field,ink,large:true});
  sign(0,-.665,cap+.043,nameWidth,line*.79,'CITY OF NEW YORK    •    PUBLIC SCHOOLS',{field,ink,bold:600});
  const reach=modern?1.91:1.015;
  box(0,-reach/2-.22,wide+.18,reach,.135,cap-.122,modern?frame:trim,modern?5:1);
  for(const a of [-1.2,0,1.2])box(a,-reach/2-.28,.615,.161,.046,cap-.136,0xfff4d2,8);
  if(modern)for(let i=0;i<7;i++)box(0,-.465-i*.228,wide,.063,.086,cap-.172,0xb48a60,4);
  // A belt course hides the join to the surveyed storeys above.
  panel((lo+hi)/2,f.width+.29,top-.044,.178,modern?frame:trim,.53,-.21,modern?5:1);
  if(stone)for(let x=lo+.18;x<hi-.12;x+=.377)panel(x,.178,top-.246,.207,trim,.23,-.313,1);
}
