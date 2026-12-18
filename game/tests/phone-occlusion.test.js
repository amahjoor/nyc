import test from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile, mkdtemp, rm } from 'node:fs/promises';
import { execFile } from 'node:child_process';
import { promisify } from 'node:util';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const run=promisify(execFile);

// Runs inside Chromium. Color the support skin and sleeve magenta and the thumb
// green so we can measure what was actually composited over the DOM handset.
async function checkPixels(){
  const T=await import('/vendor/three.module.min.js');
  const {createHuman}=await import('/human.js'),{setHandSource,viewHand}=await import('/view-hand.js');
  const {createPhoneHand}=await import('/phone-hand.js');
  const load=async(name,method)=>(await fetch('/'+name))[method]();
  const human=createHuman(...await Promise.all([load('human/human.json','json'),load('human/body.bin','arrayBuffer'),
    load('human/parts.bin','arrayBuffer'),load('motion.json','json')]));
  const skin=new T.MeshBasicMaterial(),sleeve=new T.MeshBasicMaterial({color:0xff00ff});
  const built=human.build({height:1.76},{detail:'close'});
  setHandSource(built,built.pieces.map(p=>({name:p.kind+'/'+p.id,material:p.kind==='skin'?skin:sleeve})));
  const source=viewHand('r');source.pose('phone');
  const bones=source.group.children[0].skeleton.bones;
  const first=bones.findIndex(b=>b.name.startsWith('thumb_')),last=bones.findLastIndex(b=>b.name.startsWith('thumb_'));
  skin.onBeforeCompile=shader=>{
    shader.vertexShader='varying float thumb;\n'+shader.vertexShader.replace('#include <project_vertex>',
      `#include <project_vertex>\nthumb=dot(skinWeight,step(vec4(${first}.0),skinIndex)*step(skinIndex,vec4(${last}.0)));`);
    shader.fragmentShader='varying float thumb;\n'+shader.fragmentShader.replace('#include <dithering_fragment>',
      'gl_FragColor=thumb<.15?vec4(1,0,1,1):vec4(0,1,0,1);');
  };
  const phone=document.querySelector('#phone'),canvas=document.querySelector('#phone-thumb'),hand=createPhoneHand(1,2,phone);
  const camera=new T.PerspectiveCamera(),scene=new T.Scene(),sample=document.createElement('canvas'),ctx=sample.getContext('2d');
  for(const height of [360,618])for(const target of [null,[.1,.1],[.5,.5],[.8,.75]]){
    phone.style.height=height+'px';
    if(target)hand.tap(...target,true);
    hand.advance(1,true,Boolean(target),true);
    if(!target)hand.advance(1,true,false,true);
    const rect=phone.getBoundingClientRect();
    hand.cameraGrip(camera,scene,rect,innerWidth,innerHeight,{isWebGLRenderer:true});
    const image=canvas.getBoundingClientRect();
    sample.width=canvas.width;sample.height=canvas.height;ctx.drawImage(canvas,0,0);
    const rgba=ctx.getImageData(0,0,sample.width,sample.height).data;
    const radius=parseFloat(getComputedStyle(phone).borderTopLeftRadius);
    let touch=0,grip=0;
    for(let y=0;y<sample.height;y+=3)for(let x=0;x<sample.width;x+=3){
      const i=(y*sample.width+x)*4;if(rgba[i+3]<240)continue;
      const px=image.left+(x+.5)*image.width/sample.width-rect.left,py=image.top+(y+.5)*image.height/sample.height-rect.top;
      const dx=Math.abs(px-rect.width/2)-rect.width/2+radius,dy=Math.abs(py-rect.height/2)-rect.height/2+radius;
      const edge=Math.hypot(Math.max(0,dx),Math.max(0,dy))+Math.min(0,Math.max(dx,dy))-radius;
      if(rgba[i]>220 && rgba[i+2]>220){
        if(edge < -2)throw Error('Support skin inside phone at '+[px,py,target,height]);
        if(edge > 2)grip++;
      }else if(edge < -2 && rgba[i+1]>220 && (!target || Math.hypot(px-target[0]*rect.width,py-target[1]*rect.height)<12))touch++;
    }
    if(!touch || !grip)throw Error('Missing thumb or exterior grip at '+[target,height]);
  }
}

// Color the map thread green and both keyboards magenta. On a tilted
// handset the first page must never interpolate into a keyboard pixel.
async function checkPanels(){
  const T=await import('/vendor/three.module.min.js');
  const {demoSample,touchScreen}=await import('/demo-samples.js');
  const {firstCard}=await import('/handset-map.js');
  const {geometry,material}=demoSample('street-phone-slate').find(p=>p.material.userData.streetScreen);
  const texture=material.map.image,c=texture.getContext('2d');
  c.fillStyle='#f0f';c.fillRect(0,0,texture.width,texture.height);
  c.fillStyle='#0f0';c.fillRect(0,0,352,texture.height);
  const mesh=new T.InstancedMesh(geometry,material,1);
  touchScreen(mesh,1);
  const camera=new T.PerspectiveCamera(38,1,.01,2);
  camera.position.z=.25;
  const renderer=new T.WebGLRenderer(),gl=renderer.getContext();
  renderer.setSize(256,256);
  const sample=new Uint8Array(32*48*4);
  for(const yaw of [-.67,.32,.74]){
    mesh.setMatrixAt(0,new T.Matrix4().makeRotationFromEuler(new T.Euler(.23,yaw,.12)));
    mesh.instanceMatrix.needsUpdate=true;
    for(const page of [firstCard,firstCard+1,34]){
      mesh.userData.page.setXYZW(0,.5,.4,0,page);
      mesh.userData.page.needsUpdate=true;
      renderer.render(mesh,camera);
      gl.readPixels(112,104,32,48,gl.RGBA,gl.UNSIGNED_BYTE,sample);
      const channel=page===34?0:1;
      for(let i=channel;i<sample.length;i+=4){
        if(sample[i]<200)throw Error('Wrong handset page at '+[yaw,page,i]);
      }
    }
  }
  renderer.dispose();
}

// Pass real packed instance values through both shader stages. Place
// identical surface samples the same distance in front of and behind
// the handset, then rotate the handset through both hemispheres.
async function checkScreenLight(){
  const T=await import('/vendor/three.module.min.js');
  const {packScreenLight,screenSource,screenBounce}=await import('/handset-light.js');
  const renderer=new T.WebGLRenderer(),gl=renderer.getContext();
  renderer.setSize(4,2);
  const data=new T.Vector2(),axis=new T.Vector3(),centre=new T.Vector3();
  const material=new T.ShaderMaterial({
    uniforms:{data:{value:data},axis:{value:axis},centre:{value:centre}},
    vertexShader:`
      uniform vec2 data; flat varying vec4 vScreen;
      void main(){
        vec4 aTop=vec4(data.x),aBottom=vec4(data.y);
        ${screenSource}
        gl_Position=vec4(position,1.);
      }`,
    fragmentShader:`
      uniform vec3 axis,centre; flat varying vec4 vScreen;
      void main(){
        vec3 side=gl_FragCoord.x<2.?axis:-axis;
        vec3 P=centre+side*.07,N=-side,V=N;
        float figureNight=1.;
        vec2 vFigure=vec2(0.,1.);
        vec3 albedo=vec3(1.),outgoingLight=vec3(0.);
        ${screenBounce}
        gl_FragColor=vec4(outgoingLight,1.);
      }`,
  });
  const mesh=new T.InstancedMesh(new T.PlaneGeometry(2,2),material,1);
  const camera=new T.OrthographicCamera(-1,1,1,-1,.01,2);
  camera.position.z=1;
  const sample=new Uint8Array(16);
  for(let i=0;i<24;i++){
    const turn=new T.Quaternion().setFromEuler(new T.Euler(i*.41,i*.57,i*.091));
    axis.set(0,0,1).applyQuaternion(turn);
    centre.set(-.294+.021*i,.65+.05*i,.21+.194*Math.sin(i));
    const power=i%3===2?0:i%3===1?.45:1;
    packScreenLight(data,centre,turn,power);
    renderer.render(mesh,camera);
    gl.readPixels(0,0,4,1,gl.RGBA,gl.UNSIGNED_BYTE,sample);
    const blue=sample[2];
    if(Math.abs(blue-169*power)>14 || sample[14]>1)
      throw Error('Incorrect light from the screen at '+[i,blue,sample[14]]);
  }
  renderer.dispose();
}

// Exercise the local glass separately from the remote renderer. Layout,
// canvas content and a scroll offset all deliberately share one page ID.
async function checkLocalScreen(){
  const {createHandset}=await import('/phone-preview.js');
  const {phonePage}=await import('/phone-pages.js');
  const ui=document.createElement('section');
  ui.className='phone';ui.dataset.app='maps';ui.dataset.wallpaper='earth';
  ui.innerHTML='<div class="phone-glass"><div class="phone-screen" style="padding:0;overflow:auto"><div style="height:620px;background:#21df43"></div><canvas width="160" height="440" style="display:block;width:100%;height:620px"></canvas></div></div>';
  document.body.append(ui);
  const list=ui.querySelector('.phone-screen'),canvas=ui.querySelector('canvas').getContext('2d');
  const local=createHandset(),remote=createHandset(),page=phonePage('maps');
  const face=handset=>handset.phone.getObjectByName('App preview').material.map;
  const sample=handset=>{
    const image=face(handset).image;
    return image.getContext('2d').getImageData(image.width>>1,image.height>>1,1,1).data;
  };
  async function paint(time,channel){
    const previous=face(local)?.version||0;
    local.paint(page,ui,'maps',time);
    for(let i=0;i<60;i++){
      await new Promise(resolve=>setTimeout(resolve,16));
      if(face(local).version>previous&&sample(local)[channel]>210&&sample(local)[(channel+1)%3]<100)return;
    }
    throw Error('Incorrect local phone color '+time+' '+sample(local));
  }
  canvas.fillStyle='#2115ff';canvas.fillRect(0,0,160,440);
  await paint(1,1);
  list.scrollTop=620;
  list.dispatchEvent(new Event('scroll'));
  await paint(2,2);
  canvas.fillStyle='#f42d09';canvas.fillRect(0,0,160,440);
  await paint(3,0);
  remote.paint(page);
  if(sample(remote)[0]>210 && sample(remote)[1]<100)throw Error('Local pixels in remote preview');
  local.paint(page,ui,'maps',4);
  local.pause();
  const revision=face(local).version;
  await new Promise(resolve=>setTimeout(resolve,70));
  if(face(local).version!==revision)throw Error('Stale decode after putting the phone away');
  local.dispose();remote.dispose();ui.remove();
}

test('the rendered phone keeps thumb contact, the correct page and light on the glass side',async t=>{
  try{await run('chromium',['--version']);}catch(error){if(error.code==='ENOENT')return t.skip('Chromium unavailable');throw error;}
  const page=`<link rel="stylesheet" href="/phone.css"><div id="phone" class="phone" style="transition:none"><canvas id="phone-thumb"></canvas></div>
    <output>pending</output><script type="module">(${checkPixels})().then(${checkPanels}).then(${checkScreenLight}).then(${checkLocalScreen}).then(()=>document.querySelector('output').textContent='passed',
    e=>document.querySelector('output').textContent=String(e));</script>`;
  const dist=new URL('../dist/',import.meta.url);
  const server=createServer(async(req,res)=>{
    if(req.url==='/'){res.setHeader('Content-Type','text/html');res.end(page);return;}
    try{
      const file=new URL('.'+req.url,dist);
      if(!file.href.startsWith(dist.href))throw Error('Outside dist');
      res.setHeader('Content-Type',file.pathname.endsWith('.js')?'text/javascript':file.pathname.endsWith('.css')?'text/css':'application/octet-stream');
      res.end(await readFile(file));
    }catch{res.writeHead(404);res.end();}
  });
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));t.after(()=>server.close());
  const profile=await mkdtemp(join(tmpdir(),'phone-occlusion-'));t.after(()=>rm(profile,{recursive:true,force:true}));
  const {stdout}=await run('chromium',['--headless','--no-sandbox','--disable-dev-shm-usage','--use-angle=swiftshader',
    '--enable-unsafe-swiftshader','--window-size=1100,800','--disable-extensions','--user-data-dir='+profile,'--virtual-time-budget=15000','--dump-dom',
    'http://127.0.0.1:'+server.address().port],{timeout:45000,maxBuffer:2**20});
  assert.equal(stdout.match(/<output>([^<]*)<\/output>/)?.[1],'passed');
});
