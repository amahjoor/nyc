import {readRelationship,relationshipContext} from './phone-relationships.js';

// Street focus, conversation and the contact card all read the same
// relationship. Transcript text never enters the markup for the meters.
export function relationshipView(raw,romance,change){
  const state=readRelationship(raw),{bond,mood}=relationshipContext(state);
  const bar=(label,type,value,delta)=>{
    const direction=delta>0?'up':'down';
    const difference=delta?'<span class="bond-change '+direction+'">'+(delta>0?'+':'')+delta+'</span>':'';
    return '<div class="bond-row '+type+'"><span>'+label+'</span>'+
      '<span class="bond-track" role="meter" aria-label="'+label+'" aria-valuemin="0" aria-valuemax="10" aria-valuenow="'+value+'">'+
      '<i style="width:'+value*10+'%"></i></span><span class="bond-value">'+value+'/10</span>'+difference+'</div>';
  };
  const title=state.tension?bond+' · '+mood:bond;
  return '<div class="bond-status">'+title+'</div>'+
    bar('Friendship','friendship',state.closeness,change?.closeness)+
    (romance?bar('Romance','romance',state.chemistry,change?.chemistry):'')+
    (state.tension?bar('Tension','tension',state.tension,change?.tension):'');
}

export function drawRelationship(element,raw,romance,change){
  if(!element)return;
  element.hidden=!raw;
  const html=raw?relationshipView(raw,romance,change):'';
  if(element.innerHTML!==html)element.innerHTML=html;
}

export function relationshipChange(before,after){
  if(!before || !after)return;
  const change={};
  for(const key of ['closeness','chemistry','tension']){
    if(after[key]!==before[key])change[key]=after[key]-before[key];
  }
  if(Object.keys(change).length)return change;
}
