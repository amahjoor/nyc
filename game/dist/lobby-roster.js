import {SIGNALS,RENDEZVOUS} from './lobby-protocol.js';

// Keep rows in arrival order. Walking past a friend should update the
// distance in place, without moving a row somebody is reading.
export function lobbyRoster(list,count){
  const {ownerDocument:document}=list;
  const rows=new Map();
  const empty=document.createElement('li');
  empty.className='lobby-empty';
  empty.textContent='Nobody else is online. Meet at '+RENDEZVOUS.name+' to regroup.';
  function clear(){
    rows.clear();
    count.textContent='0';
    list.tabIndex=-1;
    list.replaceChildren(empty);
    list.scrollTop=0;
  }
  clear();
  return {clear,update(peers,local){
    if(rows.size!==peers.size){
      count.textContent=String(peers.size);
      list.tabIndex=peers.size>2?0:-1;
    }
    for(const [id,row] of rows)if(!peers.has(id)){
      row.item.remove();rows.delete(id);
    }
    if(!peers.size){
      if(!empty.parentNode)clear();
      return;
    }
    empty.remove();
    for(const [id,peer] of peers){
      let row=rows.get(id);
      if(!row){
        const item=document.createElement('li'),name=document.createElement('b');
        const signal=document.createElement('span'),range=document.createElement('span');
        item.append(name,signal,range);
        list.append(item);
        row={item,signal,range,name};
        rows.set(id,row);
      }
      if(row.name.textContent!==peer.name)row.name.textContent=peer.name;
      if(row.colour!==peer.colour){
        row.item.style.setProperty('--peer',peer.colour);row.colour=peer.colour;
      }
      const cue=SIGNALS[peer.signal]||'';
      if(row.signal.textContent!==cue)row.signal.textContent=cue;
      const metres=local?Math.round(Math.hypot(peer.x-local.x,peer.z-local.z)):NaN;
      const distance=!local?'':metres<1000?metres+' m':(metres/1000).toFixed(1)+' km';
      if(row.range.textContent!==distance)row.range.textContent=distance;
    }
  }};
}
