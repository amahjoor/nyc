import { PIER_11, pierHallColliders } from './pier11.js';

// Surveyed structures with local landmark meshes. The tile decoder keeps their
// footprints unless an open building supplies more precise colliders.
export const monumentFootprints = id => id===PIER_11.feature ? pierHallColliders() : null;
export const MONUMENTS = [
  { id: 'statue-of-liberty', name: 'Statue of Liberty', x: -3627.21, z: 3809.21, reach: 30, replaces: ['339279', '339282'] },
  {id:'pier11',name:'Pier 11 Ferry Terminal',x:-405.11,z:2233.05,reach:6,replaces:[PIER_11.feature]},
];
const REPLACED = new Set(MONUMENTS.flatMap(monument => monument.replaces || []));

/** Whether a surveyed mass is drawn by a monument's own model and so is left out of the buildings. */
export const replacedByMonument = featureId => REPLACED.has(String(featureId));

/** The monument whose surveyed mass is centred at (x, z), if any. */
export function monumentAt(x, z) {
  for (const monument of MONUMENTS) if (Math.hypot(x - monument.x, z - monument.z) < monument.reach) return monument;
  return null;
}
