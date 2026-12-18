import {coreKit} from './core-materials.js';
import {coreFixtures} from './core-fixtures.js';
import {gallery} from './core-gallery.js';
import {masonry} from './core-masonry.js';
import {pavilions} from './core-pavilions.js';
import {fifthAvenue} from './core-fifth.js';
import {terminal} from './core-terminal.js';

const designs={...masonry,...pavilions,cube:fifthAvenue,terminal};

// No DOM or GPU calls here. The street can prepare a landmark with the
// same worker, transfer list, timeout and fallback as a small shop.
export function prepareCore(room){
  const kit=coreKit();
  if(room.core.design!=='terminal')gallery(kit,room);
  designs[room.core.design](kit,room);
  coreFixtures(kit,room);
  return kit.bake();
}
