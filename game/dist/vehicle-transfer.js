import { packMesh,unpackMesh } from './mesh-transfer.js';

export function packVehicle({body,lamps,...profile}){
  const transfer=new Set();
  function pack(g){
    const {panels}=g.userData;
    if(panels)transfer.add(panels.buffer);
    return {...packMesh(g,transfer),panels};
  }
  const result={...profile,body:pack(body),lamps:pack(lamps)};
  return {result,transfer:[...transfer]};
}

export function unpackVehicle({body,lamps,...profile}){
  function unpack(data){
    const geometry=unpackMesh(data);
    if(data.panels)geometry.userData.panels=data.panels;
    return geometry;
  }
  return {...profile,body:unpack(body),lamps:unpack(lamps)};
}
