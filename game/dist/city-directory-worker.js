import { placeRecords } from './local-search.js';

self.onmessage=({data})=>{
  self.postMessage(placeRecords(data,data.usePuns));
};
