import {surveyLakes} from './landscape.js';
import {packLakes} from './lake-prep.js';

self.onmessage=({data:{source,grid}})=>{
  const water=JSON.parse(source);
  const {result,transfer}=packLakes(water,surveyLakes(water,grid));
  self.postMessage(result,transfer);
};
