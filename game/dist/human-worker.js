// Makes people off the main thread, so that the street does not stop while somebody is being made.
import { contactForClothes } from './body-occlusion.js';
import { loadHuman, plainRig } from './human.js';
import { lookOf } from './human-looks.js';
import { designOf } from './human-cast.js';
import { streetFigure, streetHaircut } from './human-crowd.js';
import { createMotion } from './body-motion.js';
import { writeMovements } from './body-moves.js';

const BASE = new URL('./human/', import.meta.url).href;
let ready = null;
async function load() {
  const meta = await (await fetch(new URL('./motion.json', import.meta.url))).json();
  const [human, words] = await Promise.all([loadHuman(meta, BASE), fetch(new URL('./motion.bin', import.meta.url)).then(response => response.arrayBuffer())]);
  return { human, motion: writeMovements(createMotion(meta, new Int16Array(words))) };
}

// { id, design | member, detail }: 'close' is somebody at arm's length; 'street' is the same person for across the street (human-crowd.js).
self.onmessage = async ({ data: { id, design, member, detail, hair } }) => {
  try {
    const { human, motion } = await (ready ||= load());
    const who = design || designOf(member, human);
    if(detail==='haircut'){
      const {transfer,...cut}=await streetHaircut(human,who,hair,BASE);
      self.postMessage({id,...cut},transfer);return;
    }
    // What they wear may lie in a bin not fetched yet (a later chapter of the archive collection).
    await human.ready(lookOf(who, human).wear);
    if (detail === 'street') { const { transfer, ...figure } = await streetFigure(human, motion, who, BASE); self.postMessage({ id, ...figure }, transfer); return; }
    const dressed = lookOf(who, human), built = human.build({ ...who, wear: dressed.wear }, { detail });
    const buffers = built.pieces.flatMap(piece => [piece.position.buffer, piece.normal.buffer, piece.uv.buffer, piece.skinIndex.buffer, piece.skinWeight.buffer, piece.index.buffer]);
    for(const piece of built.pieces){
      if(piece.lid)buffers.push(piece.lid.buffer);
      if(piece.meal)for(const shape of piece.meal)buffers.push(shape.buffer);
      if(piece.binding)buffers.push(piece.binding.buffer);
    }
    for(const [piece,shade] of contactForClothes(built.pieces)){
      piece.occlusion=shade;
      buffers.push(shade.buffer);
    }
    self.postMessage({ id, pieces: built.pieces, rig: plainRig(built.rig), height: built.height, marks: built.marks, look: dressed.look }, buffers);
  } catch (error) { self.postMessage({ id, error: String(error?.stack || error?.message || error) }); }
};
