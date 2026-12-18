const greetings={
  27:'Where to? Give me the cross street if you know it.',
  57:'Hi. Which way are we going?',
  67:'Where can I drop you? I’ll get you as close as I can.'
};

// A street hail starts a conversation. A booking made from the phone
// already has a destination and does not participate in the conversation.
export function createTaxiTalk({rides,interaction,pin,places,map,search,suggest,speak,ready,formatDistance}){
  const sim=rides.sim;
  let choosingFare=false,heard='',owned=false,pending=null,request=0;
  const available=key=>sim.player.mode==='passenger' && !sim.ending && rides.whereTo?.key===key;
  function panel(trip,rows,message){
    if(!available(trip.key))return;
    interaction.openList(trip.driver.name,rows,row=>row.choose(),{
      message,taxi:true,available:()=>available(trip.key),
      onClose:()=>{owned=false;choosingFare=false;}
    });
    owned=true;
  }
  function show(message){
    const trip=rides.whereTo;
    if(!trip || !available(trip.key))return;
    ++request;heard=trip.key;
    const guest=!!rides.guest,rows=[];
    const add=(place,name,note)=>{
      rows.push({name,note,choose(){
        if(guest){
          const ok=suggest(trip.key,place);
          sim._say(ok?'You suggested '+place.name+'. Waiting for the fare to be confirmed.':'Couldn’t reach the rider. Try again with G.',5);
        }else quote(trip,place);
      }});
    };
    const marked=pin();
    if(marked){
      const place={x:marked.x,z:marked.z,name:marked.name || 'Map pin'};
      add(place,'My pin, please.',place.name);
    }
    for(const place of places().filter(p=>Math.hypot(p.x-sim.player.x,p.z-sim.player.z)>65).slice(0,6)){
      add(place,place.name+', please.',place.borough||'');
    }
    rows.push({name:'Let me show you on the map.',note:'Set a pin, then press G',choose:map});
    if(!guest)rows.push({name:'Let me look up the address.',note:'Search on phone',choose:search});
    rows.push({name:'Actually, I’ll get out here.',choose:()=>{if(guest)sim.interact();else rides.stopEarly();}});
    const ask=message || greetings[trip.driver.member] || 'Where to?';
    panel(trip,rows,ask+(guest?' The person who hailed this cab confirms the fare.':''));
    if(!message)speak(trip.driver,ask);
  }
  async function quote(trip,place,from){
    const ticket=++request;
    const active=()=>ticket===request && available(trip.key);
    // Route planning may resolve after someone has left or the payer
    // has made a different choice. Never charge on receipt of a proposal.
    panel(trip,[{name:'Change destination',choose:()=>show()}],'Checking the route…');
    choosingFare=true;
    try{
      const offer=await rides.quote(place);
      if(!active() || !owned)return;
      const message=(from?from+' suggested '+place.name+'. ':'')+
        'That’s '+formatDistance(offer.distance)+' by road. The fare is $'+offer.fare+' for the whole cab.';
      panel(trip,[
        {name:'Take us to '+place.name+'.',note:'Pay $'+offer.fare,choose(){
          if(!active())return;
          const problem=rides.request(offer);
          if(problem){show(problem);return;}
          ++request;pending=null;speak(trip.driver,'All right. Let’s go.');
        }},
        {name:'Somewhere else.',choose:()=>show()},
        {name:'I’ll get out here.',choose:()=>rides.stopEarly()}
      ],message);
      choosingFare=true;
      speak(trip.driver,'That comes to '+offer.fare+' dollars. Sound good?');
    }catch(error){
      if(active() && owned)show(error.message);
    }
  }
  function receive(key,place,from){
    if(rides.choosing && available(key) && !pending)pending={key,place,from};
  }
  function tick(){
    const trip=rides.whereTo;
    if(heard && !trip && !sim.ending){
      const guest=rides.guest;
      if(guest?.key===heard && guest.phase==='traveling'){
        sim._say(guest.name?'On our way to '+guest.name+'.':'We’re on our way.');
      }
    }
    if(!trip || !available(trip.key)){
      if(owned)interaction.close();
      heard='';pending=null;return;
    }
    if(!ready() || interaction.open && !owned)return;
    if(pending){
      const {key,place,from}=pending;pending=null;
      // A suggestion must never move the payer's focus from an open
      // confirmation onto a different purchase.
      if(key===trip.key && rides.choosing){
        if(owned && heard===key && choosingFare){
          sim._say(from+' suggested '+place.name+'.');return;
        }
        heard=key;quote(trip,place,from);
      }
    }else if(heard!==trip.key)show();
  }
  function passengerFired(id){
    const driver=rides.passengerFired(id);
    if(!driver)return;
    const line=driver.member===27?'Hey! I’ve got kids. I’m stopping right here.':
      driver.member===57?'No. Put that away. Everybody out.':'What are you doing? Get out of my cab!';
    sim._say(driver.name+' · '+line,4);
    speak(driver,line);
  }
  return {show,tick,receive,passengerFired,get open(){return owned;}};
}
