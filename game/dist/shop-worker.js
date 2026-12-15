import { prepareFurnishings } from './shop-prep.js';

self.onmessage=({data:plan})=>{
  try{
    const {result,transfer}=prepareFurnishings(plan);
    self.postMessage(result,transfer);
  }catch{
    // Let the host switch to its synchronous builder.
    self.postMessage(null);
  }
};
