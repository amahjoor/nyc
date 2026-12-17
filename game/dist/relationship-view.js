import {readRelationship,relationshipContext,relationshipReason} from './phone-relationships.js';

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
  const title=state.tension || state.trust<3?bond+' · '+mood:bond;
  const reason=relationshipReason(state);
  return '<div class="bond-status">'+title+'</div>'+
    bar('Friendship','friendship',state.closeness,change?.closeness)+
    bar('Trust','trust',state.trust,change?.trust)+
    (romance?bar('Romance','romance',state.chemistry,change?.chemistry):'')+
    (state.tension || change?.tension?bar('Tension','tension',state.tension,change?.tension):'')+
    (reason?'<div class="bond-reason">'+reason+'</div>':'');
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
  for(const key of ['closeness','trust','chemistry','tension']){
    if(after[key]!==before[key])change[key]=after[key]-before[key];
  }
  if(Object.keys(change).length)return change;
}
