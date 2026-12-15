import {pianoKey} from '../../dist/piano-layout.js';

// Collate simultaneous notes and the pitches held over from an earlier
// beat. Each group uses one hand position. Finger 1 is always the thumb.
export function handGroups(events){
  const groups=[];
  for(const note of events){
    let group=groups.at(-1);
    if(!group || group.end<=note.at){
      group={at:note.at,end:note.end,notes:[]};
      groups.push(group);
    }
    group.notes.push(note);
    group.end=Math.max(note.end,group.end);
  }
  return groups;
}

const normal=[0,-54,-26,-2,20,43];
const extended=[0,-94,-36,-1,29,69];
function positions(group,side){
  const xs=group.notes.map(n=>side*pianoKey(n.key).x*1000);
  const span=xs.at(-1)-xs[0],out=[];
  function choose(fingers){
    const n=fingers.length;
    if(n<xs.length){
      for(let finger=(fingers.at(-1)||0)+1;finger<=6-xs.length+n;finger++){
        if(!group.notes[n].force || group.notes[n].force===finger)choose([...fingers,finger]);
      }
      return;
    }
    const open=normal[fingers.at(-1)]-normal[fingers[0]];
    const max=extended[fingers.at(-1)]-extended[fingers[0]];
    if(span>max+8)return;
    const reach=span>open?Math.min(1,(span-open)/(max-open)):0;
    const palm=xs.map((x,j)=>x-normal[fingers[j]]*(1-reach)-extended[fingers[j]]*reach);
    const centre=palm.reduce((sum,v)=>sum+v,0)/n;
    let penalty=reach*.82;
    for(let i=0;i<n;i++){
      const f=fingers[i];
      if(pianoKey(group.notes[i].key).black && (f===1||f===5))penalty+=f===1?2.54:1.32;
      if(!open)penalty+=[0,.063,.008,0,.03,.085][f];
      penalty+=((palm[i]-centre)/14)**2;
    }
    out.push({fingers,centre,penalty,group});
  }
  choose([]);
  if(!out.length)throw Error('Hand span outside reach at '+group.at+' for '+xs);
  return out;
}

function move(prev,current,side){
  const ticks=current.group.at-prev.group.at;
  const time=Math.min(1.45,96/Math.max(ticks,24));
  let cost=((current.centre-prev.centre)/33)**2;
  // Do not jump between different notes on the same finger when the
  // next key is in reach. Allow the thumb to pass under the palm.
  for(const [a,n] of prev.group.notes.entries())for(const [b,m] of current.group.notes.entries()){
    const f=prev.fingers[a],g=current.fingers[b],delta=side*(n.key-m.key);
    if(delta===0 && f!==g)cost+=.51;
    if(delta && f===g)cost+=3.87;
    if(delta*(g-f)<0)cost+=f===1||g===1?1.94:5.7;
  }
  return cost*time;
}

// Dynamic programming across the full staff keeps a run playable, even
// when today's locally closest finger is needed again two notes later.
export function assignFingers(events,left){
  const side=left?1:-1;
  let prev=[];
  for(const group of handGroups(events)){
    group.notes.sort((a,b)=>side*(b.key-a.key));
    const choices=positions(group,side);
    for(const p of choices){
      p.cost=prev.length?Infinity:p.penalty;
      for(const q of prev){
        const cost=q.cost+move(q,p,side)+p.penalty;
        if(cost<p.cost){p.cost=cost;p.prev=q;}
      }
    }
    prev=choices;
  }
  for(let p=prev.sort((a,b)=>a.cost-b.cost)[0];p;p=p.prev){
    p.group.notes.forEach((n,i)=>n.finger=p.fingers[i]);
  }
}
