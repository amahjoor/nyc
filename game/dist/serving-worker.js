import { makeServing } from './serving-models.js';

self.onmessage=({data:key})=>{
  // Do not cache the worker's geometry. Its buffers transfer to the renderer.
  const {attributes,boundingBox,boundingSphere,userData}=makeServing(key);
  const parts=Object.entries(attributes).map(([name,a])=>[name,a.array,a.itemSize]);
  self.postMessage({
    key,attributes:parts,sticks:userData.sticks,min:boundingBox.min.toArray(),max:boundingBox.max.toArray(),
    center:boundingSphere.center.toArray(),radius:boundingSphere.radius,
  },parts.map(([,values])=>values.buffer));
};
