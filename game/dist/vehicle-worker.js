import { generateVehicle } from './vehicle-generator.js';
import { packVehicle } from './vehicle-transfer.js';

self.onmessage=({data:spec})=>{
  try {
    const {result,transfer}=packVehicle(generateVehicle(spec));
    self.postMessage(result,transfer);
  } catch {
    // The requesting page can retry locally and keep the rest of the
    // fleet streaming if this browser cannot transfer a model.
    self.postMessage(null);
  }
};
