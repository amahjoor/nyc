import { barberCuts } from './barber-cuts.js';

// The binary catalog describes the original meshes. Keep the pieces
// constructed at runtime available to the editor and account saves too.
export const flightPattern='raf-riot-camo-bomber';
export const flightFabric={id:'mercer-flight',map:'fashion/mercer-flight.webp',normal:null,tags:[],
  ownColour:false,dyeBase:'#192431',shade:.018,finish:{roughness:.64}};

export function wearableCatalog(parts){
  const pattern=parts.find(part=>part.kind==='garment' && part.id===flightPattern);
  const extra=pattern?[{...pattern,...flightFabric}]:[];
  return [...parts,...extra,...barberCuts];
}
