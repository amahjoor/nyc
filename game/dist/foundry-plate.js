import * as THREE from './vendor/three.module.min.js';

// Fictional makers' marks. The height field, including its raised letters,
// is generated once and shared by every foundry plate on the street.
const MARKS = [
  ['NORTH RIVER', 'FOUNDRY', '1876'],
  ['LIBERTY', 'IRON WORKS', '1869'],
  ['CANAL ST.', 'IRON CO.', '1884'],
  ['EAST DOCK', 'FOUNDRY', '1871'],
];

export function foundryPlates() {
  if (typeof document === 'undefined') return null;
  const canvas = document.createElement('canvas');
  canvas.width = 1024; canvas.height = 512;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.fillStyle = '#000';
  ctx.fillRect(0,0,1024,512);
  ctx.textAlign = 'center';
  ctx.fillStyle = ctx.strokeStyle = '#fff';
  MARKS.forEach(([name,trade,date],i) => {
    ctx.save();
    ctx.translate((i%2)*512+256,Math.floor(i/2)*256+128);
    ctx.lineWidth = 6;
    ctx.strokeRect(-246,-118,492,236);
    ctx.lineWidth = 2;
    ctx.strokeRect(-236,-108,472,216);
    ctx.font = 'bold 68px Georgia,serif';
    ctx.fillText(name,0,-31,423);
    ctx.font = 'bold 54px Georgia,serif';
    ctx.fillText(trade,0,23,376);
    ctx.fillRect(-165,41,330,3);
    ctx.font = 'bold 37px Georgia,serif';
    ctx.fillText('N. Y.   •   '+date,0,84,290);
    ctx.restore();
  });

  const {width:w,height:h} = canvas;
  const stamp = ctx.getImageData(0,0,w,h), bytes = stamp.data;
  // Keep height in R. The signed slopes in GB put a real highlight on the
  // lit edge of each character as the sun or the player moves past it.
  for (let y=1; y<h-1; y++) for (let x=1; x<w-1; x++) {
    const p=(y*w+x)*4;
    bytes[p+1]=128+(bytes[p-4]-bytes[p+4])*.48;
    bytes[p+2]=128+(bytes[p+4*w]-bytes[p-4*w])*.48;
  }
  ctx.putImageData(stamp,0,0);
  const map = new THREE.CanvasTexture(canvas);
  map.anisotropy = 4;
  map.name = 'Foundry letter relief';
  return map;
}

export function fitPlate(m) {
  m.box(0,.254,.172,.322,.177,.014,0x706b61);
  m.box(0,.254,.18,.312,.165,.006,0xb6ae92);
  m.add(new THREE.PlaneGeometry(.295,.1475).translate(0,.254,.184),0xffffff,2);
  for (const x of [-.144,.144]) for (const y of [.182,.326]) {
    m.rod([x,y,.181],[x,y,.191],.008,0x8f815e,1,.006,6,true);
  }
}
