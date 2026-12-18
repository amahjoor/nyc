import {guestInk} from './guest-ink.js';
import {hairGuide} from './hair-motion.js';
import {fabricFor} from './fabric-light.js';
import {hairShade,localHairLight,paintedShine} from './hair-tone.js';
import {scalpTile,cutUV,scalpResponse} from './scalp-shade.js';
import { FINISHES } from './shoe-finish.js';
import { paintWhiskers, putMetal, fittedMetal } from './street-features.js';
import { shopApron } from './shop-apron.js';
import { bagFit } from './bag-fit.js';
import { browMask } from './brow-fit.js';
import { fibreMap, ponytailBand, surfaceLocks } from './hair-locks.js';
import { contactForClothes } from './body-occlusion.js';
import { handStrikes, closeStrikes, movingStrikes, standingKicks } from './melee-moves.js';
import { PANELS, hangingPanels, panelSkin } from './drape.js';
import { streetStance } from './street-stance.js';
// Somebody made for the street: seen from across it, not from arm's length.
//
// Up close a person is a body and half a dozen things worn, each with its own
// picture (human-mesh.js). A street has hundreds of people on it, and that
// many pictures and that many meshes each would stop it. So for the street a
// person is made twice more: once in a few thousand points with everything
// they wear, for the near side of the street, and once with coarser versions of the same
// garments and hair for the far side. Personal textures fit in one small atlas.
// Clothes sample their shared original pictures, so prints, stitching and
// uniform badges keep their detail in the same instanced draw.
//
// This runs in the worker (it reads pictures with createImageBitmap and
// paints on an OffscreenCanvas); people-figures.js draws what it makes.
import { PORTRAIT, HEAD_UV, BODY_UV } from './face-detail.js';
import { fitCyclist } from './cycling.js';
import { basketballClips } from './basketball-motion.js';
import { fitPitchFeet } from './soccer-pose.js';
import { Vector3 } from './vendor/three.module.min.js';
import { shearGrip } from './haircut-motion.js';
import { plainRig } from './human.js';
import { qmul, qmulTo, qrot, qrotTo } from './body.js';
import { FURNITURE_CLIPS, sheetSeats } from './seating.js';
import { fitPose, gripOffsetFor, walkClip } from './body-motion.js';
import { fingerPose } from './hand-poses.js';
import { lookOf, toneOf, sharesGarmentDye, wornTop } from './human-looks.js';

export const ATLAS = 512, SHEET_FPS = 15;
/** The movements people on the street may be seen in. */
export const STREET_CLIPS = ['idle', 'walk', 'jog', 'sprint', 'sit', ...FURNITURE_CLIPS, 'sitTalk', 'talk', 'hitChest', 'hitHead', 'death', 'guard', ...new Set([...handStrikes,...closeStrikes,...movingStrikes]), ...standingKicks, 'foldBack','reelLeft','reelRight', 'fall', 'flinch', 'knocked', 'lying', 'getUp', 'stumble', 'handsUp', 'cower', 'backAway', 'frozen', 'kneel', 'cuffed', 'cuffing', 'cycle', 'cycleStop', 'horseRide', 'motorRide', 'stretch', 'rowCable', 'cutHair', 'curlWeight', 'giveCash', 'strum', 'aim', 'shoot', 'thrown', 'drive', 'reach', 'pickUp', 'crouch', 'stir', 'chop', 'toss', 'flip', 'lowKick', 'lowSweep', 'pickupKick', ...basketballClips,
  'soccerDefend', 'soccerShuffleLeft', 'soccerShuffleRight', 'soccerTouchLeft', 'soccerTouchRight', 'soccerPass', 'soccerLob', 'soccerTackle', 'soccerSlide', 'soccerThrowIn',
  'soccerKeeperSet', 'soccerKeeperCatch', 'soccerKeeperHigh', 'soccerKeeperHold', 'soccerKeeperThrow', 'soccerKeeperDiveLowLeft', 'soccerKeeperDiveLowRight',
  'soccerKeeperDiveHighLeft', 'soccerKeeperDiveHighRight', 'soccerPracticeCollect', 'soccerCalfLeft', 'soccerCalfRight', 'soccerShoulderRoll','stretcherRest','slingRest'];

/** Keep body columns first and append the three joints of every digit. */
export function streetBones(bones) {
  const body=[],fingers=[];
  bones.forEach((bone,i)=>{
    if(/^(index|middle|ring|pinky|thumb)_/.test(bone.name))fingers.push(i);
    else body.push(i);
  });
  const kept=[...body,...fingers,...Array.from({length:PANELS},(_,i)=>bones.length+i)];
  const compact=new Int16Array(kept.length);
  kept.forEach((id,column)=>{compact[id]=column;});
  return {kept,compact};
}
// These rows can be requested by dozens of different rigs on the same
// frame. Give the worker one contiguous prefix. A tray is local to a
// restaurant, so those grips can be filled when a server needs them.
const initialRows=new Set(['idle','cup/idle','umbrella/idle','walk','cup/walk','umbrella/walk','jog','cup/jog','flinch']);

/** Where each movement's frames are in a sheet of poses: Map of id to { first, count, loop, seconds }, and how many frames in all. */
export function sheetRows(motion, clips = STREET_CLIPS) {
  const rows = new Map(),later=new Map(); let frames = 0;
  const carried = new Set(['strum','crouch','reach','talk','pickUp','idle','walk','jog','sprint',...FURNITURE_CLIPS]);
  for (const id of clips) {
    const clip=motion.clip(id), kinds=carried.has(id)?[null,'cup','tray']:id==='drive'?[null,'cup']:[null];
    if(sheetSeats[id])kinds.push('fork');
    if(id==='idle' || id==='walk')kinds.push('umbrella');
    for(const carry of kinds){
      const fps=carry==='fork'?8:id==='jog'||id==='sprint'?26:SHEET_FPS;
      const count=Math.max(2,Math.round(clip.seconds*fps)+(clip.loop?0:1));
      const key=carry?carry+'/'+id:id;
      const batch=initialRows.has(key)?rows:later;
      batch.set(key,{id,carry,first:frames,count,loop:clip.loop,seconds:clip.seconds});
      if(batch===rows)frames+=count;
    }
  }
  const initial=frames;
  for(const [key,row] of later){
    row.first=frames;
    rows.set(key,row);
    frames+=row.count;
  }
  return { rows, frames, initial };
}

// A float as the sixteen bits a half-float texture wants.
const floats = new Float32Array(1), bits = new Uint32Array(floats.buffer);
function half(value) {
  floats[0] = value; const x = bits[0], sign = x >>> 16 & 0x8000, exponent = (x >>> 23 & 0xff) - 127 + 15, mantissa = x & 0x7fffff;
  if (exponent <= 0) return exponent < -10 ? sign : sign | (mantissa | 0x800000) >> (1 - exponent + 13);
  if (exponent >= 31) return sign | 0x7c00;
  return sign | exponent << 10 | mantissa >> 13;
}
/** Write one pose in the matrix layout shared by the street and shadow shaders. */
export function writeSkinRow(rig,fitted,kept,world,out,offset){
  for(let i=0;i<rig.bones.length;i++){
    const bone=rig.bones[i], t=bone.name==='pelvis'?fitted.pelvis:bone.t;
    const {p,q}=world[i]??={p:[0,0,0],q:[0,0,0,1]};
    if(bone.parent<0){
      for(let j=0;j<3;j++)p[j]=t[j];
      for(let j=0;j<4;j++)q[j]=fitted.q[i][j];
      continue;
    }
    const parent=world[bone.parent];
    qrotTo(p,parent.q,t);
    for(let k=0;k<3;k++)p[k]+=parent.p[k];
    qmulTo(q,parent.q,fitted.q[i]);
  }
  let belt;
  if(rig.drape){
    belt={p:rig.bind[rig.index.get('pelvis')].p,q:[0,0,0,1]};
    const panels=hangingPanels(rig,i=>world[i]);
    for(let i=0;i<panels.length;i++)world[rig.bones.length+i]=panels[i];
  }
  // Compose with the inverse bind pose and write straight into the
  // three texels. These temporary vectors never escape the current row.
  const q=[0,0,0,1],moved=[0,0,0];
  for(let k=0;k<kept.length;k++){
    const bone=kept[k],bind=rig.bind[bone]||belt;
    if(!bind)continue;
    const pose=world[bone],b=bind.q,at=offset+k*12;
    q[0]=-b[0];q[1]=-b[1];q[2]=-b[2];q[3]=b[3];
    qmulTo(q,pose.q,q);
    qrotTo(moved,q,bind.p);
    const x=q[0],y=q[1],z=q[2],w=q[3];
    out[at]=half(1-2*(y*y+z*z));out[at+1]=half(2*(x*y-z*w));out[at+2]=half(2*(x*z+y*w));
    out[at+3]=half(pose.p[0]-moved[0]);
    out[at+4]=half(2*(x*y+z*w));out[at+5]=half(1-2*(x*x+z*z));out[at+6]=half(2*(y*z-x*w));
    out[at+7]=half(pose.p[1]-moved[1]);
    out[at+8]=half(2*(x*z-y*w));out[at+9]=half(2*(y*z+x*w));out[at+10]=half(1-2*(x*x+y*y));
    out[at+11]=half(pose.p[2]-moved[2]);
  }
}
/**
 * Every frame of every street movement for one skeleton: for each kept bone, the three rows of the matrix
 * that carries a point from where the body was modelled to where that frame has it. Half floats, four to a texel.
 */
export function poseSheet(motion, rig, clips = STREET_CLIPS, walkStyle) {
  const {rows,frames}=sheetRows(motion,clips);
  return writeSheet(motion,rig,walkStyle,rows,frames);
}

export function streetStarterSheet(motion,rig,walkStyle){
  const {rows,initial}=sheetRows(motion);
  return writeSheet(motion,rig,walkStyle,rows,initial);
}

function writeSheet(motion,rig,walkStyle,rows,frames){
  const {kept}=streetBones(motion.bones),wide=kept.length*3,out=new Uint16Array(wide*frames*4);
  const palms = new Float32Array(frames*3);
  const shears=new Float32Array((rows.get('cutHair')?.count||0)*5);
  const write=poseWriter(motion,rig,walkStyle);
  for(const row of rows.values()){
    if(row.first>=frames)break;
    for(let f=0;f<row.count;f++)write(row,f,out,palms,shears,row.first+f);
  }
  return { poses: out, palms, shears, wide, frames };
}

function poseWriter(motion,rig,walkStyle){
  const {kept}=streetBones(motion.bones),wide=kept.length*3,hand=rig.index.get('hand_l');
  const pose=motion.newPose(),fitted={q:[],pelvis:[0,0,0]},world=[];
  const offsets = new Map([null,'cup','tray','fork'].map(kind=>[kind,gripOffsetFor(rig,kind)]));
  return (row,f,out,palms,shears,frame)=>{
    const time=f * row.seconds / (row.loop ? row.count : row.count-1);
    motion.sample(row.id==='walk'?walkClip(walkStyle):row.id, time, pose);
    const sip=sheetSeats[row.id] && (row.carry==='cup'||row.carry==='fork') ? Math.max(0,Math.sin(f/row.count*Math.PI*2-.8)) : 0;
    // A raised wrap grip brings an umbrella shaft back toward the shoulder.
    const cover=row.carry==='umbrella',grip=cover?'cup':row.carry;
    fitPose(motion, rig, pose, fitted, sheetSeats[row.id], grip,cover?.46:sip);
    if(row.id==='idle' || row.id==='walk' || row.id==='jog' || row.id==='sprint'){
      streetStance(rig,fitted,time,row.id==='idle'?0:1,Boolean(row.carry),1,row);
    }
    if(row.id.startsWith('soccer') || row.id.startsWith('basketball') || row.id.startsWith('pickup'))fitPitchFeet(rig,fitted);
    if(row.id==='cycle' || row.id==='cycleStop')fitCyclist(rig,fitted,2*Math.PI*f/row.count,row.id==='cycleStop');
    const style={cutHair:'shears',giveCash:'pinch',curlWeight:'wrap',rowCable:'wrap',cycle:'wrap',cycleStop:'wrap'}[row.id];
    if(style){
      for(const side of ['l','r']){
        const grip=row.id==='cutHair' && side==='r'?'point':style;
        for(const [i,q] of fingerPose(rig,grip,side))fitted.q[i]=q.slice();
      }
      if(row.id==='cutHair'){
        const i=rig.index.get('thumb_02_l'),angle=.27*(1-Math.cos(2*Math.PI*f/row.count));
        fitted.q[i]=qmul(fitted.q[i],[Math.sin(angle/2),0,0,Math.cos(angle/2)]);
      }
    }
    writeSkinRow(rig,fitted,kept,world,out,frame*wide*4);
    const wrist = world[hand], offset = qrot(wrist.q,offsets.get(grip));
    for (let axis=0; axis<3; axis++) palms[frame*3+axis] = wrist.p[axis]+offset[axis];
    if(['giveCash','curlWeight'].includes(row.id)){
      const index=world[rig.index.get('index_03_l')],thumb=world[rig.index.get('thumb_03_l')];
      for(let axis=0;axis<3;axis++)palms[frame*3+axis]=(index.p[axis]+thumb.p[axis])*.5;
    }
    if(row.id==='cutHair'){
      // The two bows receive the thumb and ring finger. Recover the hinge
      // and each blade angle from their current separation and index direction.
      const joint=name=>new Vector3(...world[rig.index.get(name+'_l')].p);
      const grip=shearGrip(joint('hand'),joint('ring_03'),joint('thumb_03'),joint('index_03'));
      grip.rotation.toArray(shears,f*5);
      shears[f*5+4]=grip.spread;
      grip.hinge.toArray(palms,frame*3);
    }
  };
}

// Every passerby can walk and wait as soon as their worker job finishes.
// Less common movements use the very same fitter on their first visible
// samples. Keep a few recent clips for transitions and repeated work.
export function posePages(motion,rows,rig,walkStyle,data){
  const stride=streetBones(motion.bones).kept.length*12;
  const initial={poses:data.poses,palms:data.palms,first:0};
  const count=initial.poses.length/stride;
  const shears=data.shears?.length?data.shears:new Float32Array((rows.get('cutHair')?.count||0)*5);
  let recent,write;
  function page(frame){
    if(frame<count)return initial;
    recent??=new Map();
    write??=poseWriter(motion,rig,walkStyle);
    for(const [row,part] of recent){
      if(frame<row.first || frame>=row.first+row.count)continue;
      const i=frame-row.first;
      if(!part.ready[i]){
        write(row,i,part.poses,part.palms,shears,i);
        part.ready[i]=1;
      }
      return part;
    }
    for(const row of rows.values())if(frame>=row.first && frame<row.first+row.count){
      if(recent.size>=4)recent.delete(recent.keys().next().value);
      recent.set(row,{first:row.first,ready:new Uint8Array(row.count),
        poses:new Uint16Array(stride*row.count),palms:new Float32Array(row.count*3)});
      return page(frame);
    }
    throw RangeError('Street pose outside the motion library');
  }
  return {page,shears};
}

// --- The atlas ---------------------------------------------------------------------------------------
// Pixel rectangles [x, y, width, height] in one packed atlas.
// Opaque garments use separate shared samplers. Spend that spare room
// on the face island and eyes, maintaining the same 512-square allocation.
const COMB=[192,256,64,256];
const CELLS = {skin:[0,0,256,256],hair:scalpTile,eyes:[256,336,128,128],
  brows:[384,336,128,112],teeth:[384,448,64,64]};
const SPARE = [[320,464,64,16]];
const linear = new Float32Array(256).map((_, v) => { const c = v / 255; return c <= .04045 ? c / 12.92 : ((c + .055) / 1.055) ** 2.4; });
const encode = c => { const v = Math.max(0, Math.min(1, c)); return Math.round((v <= .0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - .055) * 255); };
const hexLinear = hex => { const n = parseInt(String(hex).replace('#', ''), 16); return [linear[n >> 16 & 255], linear[n >> 8 & 255], linear[n & 255]]; };
const pictures = new Map();
/** A picture from dist/human/tex, no larger than it will be used. */
function pictureAt(base, name, size=640) {
  if (!pictures.has(name)) pictures.set(name, fetch(base + 'tex/' + name).then(response => response.blob()).then(blob => createImageBitmap(blob, { resizeWidth:size,resizeHeight:size,resizeQuality:'high' })));
  return pictures.get(name);
}



function drawLashes(context,placed,pieces){
  const lashes=pieces.find(piece=>piece.kind==='lashes');
  if(!lashes || [...placed.values()].some(t=>t.cell===CELLS.brows))return;
  // The brows have been printed on the face. A strip of colour here
  // gives a soft brown root and lighter tips without any alpha cutout.
  const [x,y,w,h]=CELLS.brows;
  const gradient=context.createLinearGradient(x,y,x+w,y);
  gradient.addColorStop(0,'#231815');
  gradient.addColorStop(.58,'#49332b');
  gradient.addColorStop(1,'#76574a');
  context.fillStyle=gradient;
  context.fillRect(x,y,w,h);
  placed.set('lashes/'+lashes.id,{remap:u=>[(x+w*u)/ATLAS,(y+.5*h)/ATLAS]});
}

const browImages=new Map();
async function drawBrows(context,placed,pieces,base,look) {
  const skin=pieces.find(p=>p.kind==='skin'),brow=pieces.find(p=>p.kind==='brows');
  if(!skin||!brow?.map)return;
  if(!browImages.has(brow.map)){
    const size=384,image=await pictureAt(base,brow.map,size);
    const canvas=new OffscreenCanvas(size,size),ctx=canvas.getContext('2d');
    ctx.drawImage(image,0,0,size,size);
    browImages.set(brow.map,ctx.getImageData(0,0,size,size));
  }
  const alpha=browMask(skin,brow,PORTRAIT,HEAD_UV,browImages.get(brow.map));
  if(!alpha)return;
  const face=context.getImageData(...PORTRAIT);
  const dye=hexLinear(look.brows || look.hair || '#38241b').map(c=>encode(c*.51));
  const pixels=face.data;
  for(let i=0;i<alpha.length;i++){
    if(!alpha[i])continue;
    const s=Math.min(.94,alpha[i]*1.37);
    for(let k=0;k<3;k++){
      const j=i*4+k;
      pixels[j]+=s*(dye[k]-pixels[j]);
    }
  }
  context.putImageData(face,PORTRAIT[0],PORTRAIT[1]);
  placed.delete(brow.kind+'/'+brow.id);
}

// Reuse the charcoal swatch on the head accessories atlas. Tag the
// elastic as hair so the original disappears at the end of a haircut.
function hairTie(pieces,placed){
  const band=ponytailBand(pieces.find(p=>p.hairline));
  if(!band)return null;
  const {position,normal,uv}=band.attributes,n=position.count;
  const skinIndex=new Uint8Array(n*4),skinWeight=new Float32Array(n*4);
  for(let i=0;i<n;i++){
    skinIndex[i*4]=band.userData.joint;
    skinWeight[i*4]=1;
  }
  const id='ponytail-band';
  placed.set('hair/'+id,{remap:(u,v)=>[(456+16*u)/ATLAS,(456+16*v)/ATLAS]});
  return {kind:'hair',id,position:position.array,normal:normal.array,index:band.index.array,uv:uv.array,skinIndex,skinWeight};
}

// Downsample only across the lock. Keep all 256 height samples for
// tapered ends. This fits the existing figure bitmap and draw.
function addLocks(context,placed,pieces,marks,look,shade){
  const cut=pieces.find(p=>p.kind==='hair');
  if(!cut||!marks)return;
  let opacity;
  const loose=paintedShine(cut.id);
  if(cut.id==='short02'||loose){
    const {remap}=placed.get('hair/'+cut.id),[x,y,w,h]=CELLS.hair;
    const pixels=context.getImageData(x,y,w,h).data;
    opacity=(u,v)=>{
      const [a,b]=remap(u,v);
      return pixels[4*(Math.floor(a*ATLAS)-x+(Math.floor(b*ATLAS)-y)*w)+3]/255;
    };
  }
  const card=surfaceLocks(cut,marks,opacity);
  if(!card)return;
  const [x,y,w,h]=COMB, data=context.createImageData(w,h);
  const ink=hexLinear(look.hair||'#2a211c'),texels=fibreMap().image.data;
  for(let i=0;i<w*h;i++){
    let value=0,alpha=0;
    for(let j=i*16;j<i*16+16;j+=4){
      const a=texels[j+3];
      value+=texels[j]*a;alpha+=a;
    }
    if(!alpha)continue;
    const light=loose?.3+value/(alpha*212):.56+value/(alpha*134);
    for(let k=0;k<3;k++)data.data[4*i+k]=encode(ink[k]*light);
    data.data[4*i+3]=Math.min(255,Math.round(alpha*.34));
  }
  context.putImageData(data,x,y);
  const tone=shade?.get(cut);
  if(tone)shade.set(card,Uint8Array.from(card.roots,i=>loose?Math.min(255,71+tone[i]*.86):tone[i]*.65));
  placed.set('hair/'+card.id,{cell:COMB,remap:(u,v)=>[(x+1+u*(w-2))/ATLAS,(y+1+v*(h-2))/ATLAS]});
  return card;
}
/**
 * Lay the pictures of somebody's pieces side by side. Returns { bitmap, place }: `place(piece)` gives
 * { remap(u, v) → [u, v] in the atlas }.
 */
async function atlasFor(pieces,look,base,height,marks,shade,metal) {
  const canvas = new OffscreenCanvas(ATLAS, ATLAS), context = canvas.getContext('2d', { willReadFrequently: true }), placed = new Map();
  context.fillStyle = '#808080'; context.fillRect(0, 0, ATLAS, ATLAS);
  let spare = 0;
  for (const piece of pieces) {
    if(piece.kind==='lashes')continue;
    if(piece.kind==='trim'){
      // These guests have no separate wardrobe hat. Use its free strip for
      // eight shades, keeping the shoes' swatches intact below it.
      if(piece.palette){
        const [x,y,w,h]=SPARE[spare++];
        piece.palette.forEach((colour,i)=>{
          context.fillStyle=colour;
          context.fillRect(x+i*w/8,y,w/8,h);
        });
        placed.set('trim/'+piece.id,{remap:(u,v)=>[(x+(u+Math.floor(2*v))*w/2)/ATLAS,(y+h/2)/ATLAS]});
        continue;
      }
      for(let i=0;i<FINISHES.length;i++){
        context.fillStyle=FINISHES[i];
        context.fillRect(320+(i%4)*16,480+(i>>2)*16,16,16);
      }
      placed.set('trim/'+piece.id,{remap:(u,v)=>[(320+u*64)/ATLAS,(480+v*32)/ATLAS]});
      continue;
    }
    const name = piece.kind === 'skin' ? look.skin : piece.kind === 'eyes' ? look.iris : piece.map;
    if (!name) continue;
    const cell = CELLS[piece.kind === 'garment' ? piece.slot : piece.kind];
    const key = piece.kind + '/' + piece.id, taken = [...placed.values()].some(entry => entry.cell === cell);
    const rect = cell && !taken ? cell : SPARE[spare++]; if (!rect) continue;
    // The part of its picture this piece uses.
    let u0 = 1, v0 = 1, u1 = 0, v1 = 0;
    for (let i = 0; i < piece.uv.length; i += 2) { const u = piece.uv[i], v = piece.uv[i + 1]; if (u < u0) u0 = u; if (u > u1) u1 = u; if (v < v0) v0 = v; if (v > v1) v1 = v; }
    u0 = Math.max(0, u0 - .004); v0 = Math.max(0, v0 - .004); u1 = Math.min(1, u1 + .004); v1 = Math.min(1, v1 + .004);
    const skin=piece.kind==='skin',source=await pictureAt(base,name,skin?960:640);
    const image=skin && look.guestStyle ? guestInk(source,look.guestStyle) : source;
    function region([x,y,w,h],[u0,v0,u1,v1]) {
      context.clearRect(x, y, w, h);
      context.drawImage(image, u0 * image.width, (1 - v1) * image.height, Math.max(1, (u1 - u0) * image.width), Math.max(1, (v1 - v0) * image.height), x, y, w, h);
      // Skin is brought to its tone, and cloth and hair given their colour, keeping the picture's own light and shade.
      const tone = piece.kind === 'skin' ? look.tone : null, colour = piece.kind === 'hair' ? look.hair : piece.kind === 'brows' ? look.brows : look.colours?.[key], keyed = colour ? hexLinear(colour) : null;
      const response=[];
      const scalp=piece.groom && look.scalp && hexLinear(look.scalp);
      const data = context.getImageData(x, y, w, h), px = data.data, mean = Math.max(.02, piece.shade || .2), solid = !(piece.clear || piece.kind === 'hair' || piece.kind === 'brows');
      const local=piece.kind==='hair' && paintedShine(piece.id) && localHairLight(px,w,h,linear);
      for (let i = 0; i < px.length; i += 4) {
        let r = linear[px[i]], g = linear[px[i + 1]], b = linear[px[i + 2]];
        if (tone) { r *= tone[0]; g *= tone[1]; b *= tone[2]; }
        else if (keyed) {
          const value=(.2126*r+.7152*g+.0722*b)/mean;
          const shade=local?hairShade(value,local[i/4]/mean):Math.min(2.6,value**.8);
          r=keyed[0]*shade;g=keyed[1]*shade;b=keyed[2]*shade;
        }
        if(scalp){
          scalpResponse(px[i+3]/255,(i/4%w+.5)/w,response);
          const show=response[0],tone=response[1];
          r+=show*(scalp[0]*tone-r);g+=show*(scalp[1]*tone-g);b+=show*(scalp[2]*tone-b);
          px[i+3]=Math.round(response[2]*255);
        }
        px[i] = encode(r); px[i + 1] = encode(g); px[i + 2] = encode(b);
        if (solid) px[i + 3] = 255;
      }
      context.putImageData(data, x, y);
      if(piece.grid)return cutUV(ATLAS);
      return (u,v)=>[(x+(u-u0)/(u1-u0)*w)/ATLAS, (y+(v1-v)/(v1-v0)*h)/ATLAS];
    }
    const full=region(rect,skin?BODY_UV:[u0,v0,u1,v1]), head=skin && region(PORTRAIT,HEAD_UV);
    const remap=head?(u,v,y)=>y>height*.82 && u>HEAD_UV[0] && v>HEAD_UV[1] && v<HEAD_UV[3] ? head(u,v) : full(u,v):full;
    placed.set(key,{cell:rect,remap});
  }
  await drawBrows(context,placed,pieces,base,look);
  drawLashes(context,placed,pieces);
  const tips=paintWhiskers(context,pieces,marks,look);
  if(tips)placed.set('whiskers/'+tips.id,{remap:(u,v)=>[u,v]});
  const tie=hairTie(pieces,placed);
  if(metal||tie)putMetal(context);
  if(metal)placed.set('metal/'+metal.id,{remap:(u,v)=>[u,v]});
  const locks=addLocks(context,placed,pieces,marks,look,shade);
  // A small copy is enough for a face a few pixels high. Keep the complete
  // picture off the GPU until this member of the cast reaches the foreground.
  let preview;
  if(height){
    const tile=new OffscreenCanvas(192,192);
    const ctx=tile.getContext('2d',{willReadFrequently:true});
    ctx.imageSmoothingQuality='high';
    ctx.drawImage(canvas,0,0,tile.width,tile.height);
    preview=tile.transferToImageBitmap();
  }
  return { locks, tips, tie, preview, bitmap: canvas.transferToImageBitmap(), place: piece => placed.get(piece.kind + '/' + piece.id) };
}

// How many times wider than the far mesh's the distant mesh's grid is.
const DISTANT_GRID = 3;
/** Pack the dressed mesh, collapsing nearby corners on the far LOD. Keep a
 * separate grid per piece, UV neighbourhood and dominant bone so a jacket
 * retains its hem, the shoes retain their soles and joints still articulate.
 * `distant` is how coarse: false for the mesh seen close by, true (or 1) for
 * the far one, and a larger number for a grid that many times wider still. */
function merged(pieces, atlas, clothing, fittedBelt, distant=false, rig=null, shade=null) {
  const position=[], normal=[], uv=[], cloth=[], skinIndex=[], skinWeight=[], index=[];
  const speaking=pieces.some(piece=>piece.mouth);
  const handBones=new Set(rig?.bones.flatMap((b,i)=>/^(lowerarm|hand|thumb|index|middle|ring|pinky)_/.test(b.name)?[i]:[]));
  const head=rig?.bind[rig.index.get('Head')]?.p;
  for (const piece of pieces) {
    if(distant && piece.kind==='trim' && !piece.palette)continue;
    const placed=atlas.place(piece);
    const layer=clothing.get(piece) || 0, tone=shade?.get(piece);
    // 248 and 249 mark the fitted base alone. Loose strands and all
    // uncut hair use normal alpha testing in the same atlas.
    const hair=piece.grid?(piece.groom==='curl'?249:248):(piece.groom==='curl'?250:255);
    if (!placed && !layer) continue;
    const cells=new Map(), remap=new Int32Array(piece.position.length/3).fill(-1);
    // A jacket closing over a separate equipment belt needs a closer fit at the waist.
    // Keep the close skin continuous across the wrist. Cluster its other
    // surfaces more finely than the distant mesh, preserving UV seams.
    const closeSkin=rig && piece.kind==='skin';
    const lining=closeSkin && head && piece.mouth ? new Uint8Array(piece.mouth.length) : null;
    let lipEdge=-Infinity;
    if (lining) for (let i=0;i<lining.length;i++) {
      // The mouth lining occupies its own UV island below the face on the body atlas.
      if (piece.position[i*3+1]>head[1]-.14 && piece.uv[i*2]>.75 && piece.uv[i*2+1]<.14) {
        lining[i]=1; lipEdge=Math.max(lipEdge,piece.position[i*3+2]);
      }
    }
    const wider=Math.max(1,Number(distant)||1);
    const cellSize=piece.kind==='teeth' ? .003 : closeSkin ? .014 : (piece.kind==='garment' ? .048 : .027) * (fittedBelt ? .55 : 1) * wider;
    const uvGrid=closeSkin?48:piece.kind==='uniform'?(wider>1?24:128):(wider>1?4:8);
    function corner(i) {
      if (remap[i]>=0) return remap[i];
      const p=i*3, u=i*2, b=i*4;
      let [x,y,z]=piece.position.subarray(p,p+3);
      if (lining?.[i]) {
        // Give the lining clearance inside narrow cheeks as the jaw rotates.
        // Keep its join at the lips in place.
        const inside=Math.max(0,Math.min(1,(lipEdge-z-.002)/.014));
        x*=1-.28*inside; z-=.009*inside;
      }
      let key;
      const mouthRow=piece.mouth?.[i] || 0;
      const face=closeSkin && head && y>head[1]-.186 && z>head[2]-.032;
      const cluster=distant || piece.kind==='teeth' || (closeSkin && !piece.seam?.[i] && !face && !mouthRow && !handBones.has(piece.skinIndex[b]));
      if (cluster) {
        key=[Math.round(x/cellSize),Math.round(y/cellSize),Math.round(z/cellSize),
          Math.floor(piece.uv[u]*uvGrid),Math.floor(piece.uv[u+1]*uvGrid),piece.skinIndex[b],Boolean(mouthRow)].join(',');
        const existing=cells.get(key);
        if (existing!==undefined) return remap[i]=existing;
      }
      const vertex=position.length/3;
      position.push(x,y,z); normal.push(...piece.normal.subarray(p,p+3));
      skinIndex.push(...piece.skinIndex.subarray(b,b+4)); skinWeight.push(...piece.skinWeight.subarray(b,b+4));
      if (layer) uv.push(piece.uv[u],piece.uv[u+1]);
      else uv.push(...placed.remap(piece.uv[u],piece.uv[u+1],y));
      // Two unnormalized bytes make one exactly representable 16-bit
      // value. The optional second channel holds the face row, leaving
      // a vertex input free without growing the transferred mesh.
      const layerId=lining?.[i] ? 254 : piece.kind==='hair' ? hair : piece.kind==='eyes'?253:piece.kind==='metal'?252:piece.kind==='whiskers'||piece.kind==='lashes'?251:layer;
      cloth.push(layerId | ((tone?.[i]||0)<<8));
      // Garments never have a face row. Use the spare channel for
      // distance to their fitted edges on the closest mesh only.
      if(speaking)cloth.push(layer && piece.binding?piece.binding[i]:mouthRow);
      if (cluster) cells.set(key,vertex);
      return remap[i]=vertex;
    }
    const size=distant && piece.shellCount || piece.index.length;
    for (let t=0;t<size;t+=3) {
      const a=corner(piece.index[t]), b=corner(piece.index[t+1]), c=corner(piece.index[t+2]);
      if (a!==b && b!==c && a!==c) index.push(a,b,c);
    }
  }
  return {position:Float32Array.from(position), ...packStreetAttributes(normal,uv,skinWeight),
    cloth:Uint16Array.from(cloth),
    skinIndex:Uint8Array.from(skinIndex), index:position.length/3>65535 ? Uint32Array.from(index) : Uint16Array.from(index)};
}

// Quantize on the worker, before these meshes cross to the render thread.
// Round cumulative joint weights so the four bytes always total 255. A
// small error in their sum would otherwise move the whole skinned vertex.
export function packStreetAttributes(normals,coordinates,weights) {
  const skinWeight=new Uint8Array(weights.length);
  for(let i=0;i<weights.length;i+=4){
    const total=weights[i]+weights[i+1]+weights[i+2]+weights[i+3];
    if(total<=0){skinWeight[i]=255;continue;}
    let exact=0,previous=0;
    for(let k=0;k<3;k++){
      exact+=weights[i+k];
      const end=Math.round(255*exact/total);
      skinWeight[i+k]=end-previous;previous=end;
    }
    skinWeight[i+3]=255-previous;
  }
  const normal=new Int8Array(normals.length);
  for(let i=0;i<normal.length;i++)normal[i]=Math.round(Math.max(-1,Math.min(1,normals[i]))*127);
  // Preserve unwrapped texture coordinates on pieces with tiled fabric.
  const unit=coordinates.every(x=>x>=0 && x<=1);
  const uv=unit?new Uint16Array(coordinates.length):Float32Array.from(coordinates);
  if(unit)for(let i=0;i<uv.length;i++)uv[i]=Math.round(coordinates[i]*65535);
  return {skinWeight,normal,uv};
}

// Layer zero belongs to the personal atlas. Positive layer IDs index the
// wardrobe in the same order in each LOD and in its material.
export function streetWardrobe(pieces, design, look, base) {
  const textureUrl=name=>name && new URL('tex/'+name,new URL(base,import.meta.url)).href;
  const wardrobe=[], clothing=new Map();
  const top=pieces.find(p=>p.id===wornTop(design));
  const bottom=pieces.find(p=>p.id===(design.bottom || 'male_casualsuit04-bottom'));
  for(const piece of pieces){
    if(!piece.map || piece.clear || !['garment','suit','uniform','shoes','hat'].includes(piece.kind))continue;
    const colour=look.colours[piece.kind+'/'+piece.id];
    const slot=sharesGarmentDye(piece,top)?'top':sharesGarmentDye(piece,bottom)?'bottom':null;
    // An archive piece keeps its own colours, and has smaller pictures for the street (scripts/garment-paint.mjs).
    const tint=piece.fixedColour || piece.ownColour ? null : slot || (colour?'fixed':null);
    const sized=name=>piece.ownColour && name ? name.replace(/^archive\//,'archive/street/') : name;
    wardrobe.push({map:textureUrl(sized(piece.map)),normalMap:textureUrl(sized(piece.normalMap)),hat:piece.kind==='hat',
      tint,colour,fabric:fabricFor(piece),shade:piece.shade,dyeBase:piece.dyeBase,roughness:piece.kind==='shoes' ? .5 : .85});
    clothing.set(piece,wardrobe.length);
  }
  return {wardrobe,clothing};
}

/**
 * Somebody for the street. Returns { near, far, distant, atlas, poses, wide, frames, height, transfer }:
 * three meshes, their textures, and the initial street movements for their skeleton.
 */
export async function streetFigure(human, motion, design, base) {
  const dressed = lookOf(design, human), wear = dressed.wear.filter(key => !key.startsWith('lashes/'));
  const near = human.build({ ...design, wear:wear.filter(key=>!key.startsWith('teeth/')) }, { detail: 'near', movingHat:true });
  if(design.apron){
    const apron=shopApron(near);
    if(apron)near.pieces.push(apron);
  }
  const {wardrobe,clothing}=streetWardrobe(near.pieces,design,dressed.look,base);
  const close=human.build({...design,wear:dressed.wear},{detail:'close',skinOnly:true,speech:true});
  const closeSkin=close.pieces.find(p=>p.kind==='skin'), faceParts=close.pieces.filter(p=>p.kind==='teeth'||p.kind==='lashes');
  const nearParts=[...near.pieces.map(p=>p.kind==='skin'?closeSkin:p),...faceParts];
  const shade=contactForClothes(nearParts);
  const metal=fittedMetal(closeSkin,near.marks,near.rig,dressed.look);
  const atlas=await atlasFor(nearParts.filter(p=>!clothing.has(p)),dressed.look,base,near.height,near.marks,shade,metal);
  if(metal)nearParts.push(metal);
  if(atlas.tips)nearParts.push(atlas.tips);
  if(atlas.locks)nearParts.push(atlas.locks);
  if(atlas.tie)nearParts.push(atlas.tie);
  const mouthShapes=Uint16Array.from(close.mouthShapes,half);
  const fittedBelt=near.pieces.some(p=>p.kind==='uniform');
  if(near.rig.drape){
    const skirt=nearParts.find(p=>p.id===near.rig.drape);
    if(skirt)Object.assign(skirt,panelSkin(near.rig,skirt));
  }
  const a=merged(nearParts,atlas,clothing,fittedBelt,false,near.rig,shade);
  const b=merged(near.pieces,atlas,clothing,fittedBelt,true,null,shade);
  const sheet=streetStarterSheet(motion,near.rig,design.walkStyle);
  // Somebody at the far end of the block is thirty pixels tall: a grid three times as wide again is a pixel or two of them.
  const c = merged(near.pieces, atlas, clothing, fittedBelt, DISTANT_GRID,null,shade);
  const face=near.marks.eye_l.map((n,i)=>(n+near.marks.eye_r[i])*.34+near.marks.chin[i]*.32);
  return { near: a, far: b, distant: c, atlas: atlas.bitmap, preview:atlas.preview, ...sheet, wardrobe, mouthShapes, face, bag:design.uniform||design.apron?null:bagFit(near), eyes:near.marks.iris, guide:hairGuide(near), hair:design.hair, crown:near.marks.crown, ears:[near.marks.ear_l,near.marks.ear_r], brim:near.brim, rig:plainRig(near.rig),
    walkStyle:design.walkStyle, height:near.height,
    transfer: [atlas.bitmap, atlas.preview, sheet.poses.buffer, sheet.palms.buffer, sheet.shears.buffer, mouthShapes.buffer, ...[a, b, c].flatMap(mesh => [mesh.position.buffer, mesh.normal.buffer, mesh.uv.buffer, mesh.cloth.buffer, mesh.skinIndex.buffer, mesh.skinWeight.buffer, mesh.index.buffer])] };
}

// A finished cut shares the customer's existing skeleton, poses and clothing.
export async function streetHaircut(human,design,hair,base) {
  // A replacement cut must clear the same collar as the original.
  // Retain the hat opening, which the renderer animates separately.
  const wear=lookOf({...design,hair},human).wear;
  await human.ready(wear);
  const built=human.build({...design,hair,wear},{detail:'near',movingHat:true});
  const {pieces,marks}=built;
  const locks=pieces.filter(p=>p.kind==='hair');
  const atlas=await atlasFor(locks,{hair:design.hairColour,scalp:design.tone||toneOf(design)},base,null,marks);
  if(atlas.locks)locks.push(atlas.locks);
  if(atlas.tie)locks.push(atlas.tie);
  const mesh=merged(locks,atlas,new Map(),false);
  return {mesh,guide:hairGuide(built),atlas:atlas.bitmap,transfer:[atlas.bitmap,...Object.values(mesh).map(a=>a.buffer)]};
}
