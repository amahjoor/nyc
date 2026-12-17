import { busClock, busStreetContact, createBusPassenger, createScheduledBus } from './passenger-bus.js';
import {advanceStreetBus,lineUpBus} from './bus-traffic.js';
import { createPassengerBusModel } from './passenger-bus-model.js';
import { createBusRiders } from './bus-riders.js';

const range=(a,b)=>Math.hypot(a.x-b.x,a.z-b.z);

export function createStreetBuses({network,timetable,scene,kerb,heightAt,sim,paid,turnCamera,onExit}){
  const buses=new Map(),pool=[],roadBuses=[];
  let scanIn=0,lastClock,focus,visit=null;
  function add(service,now,player,selected=false){
    // A Sunday trip appears with a negative base after the week wraps.
    const key=service.pattern.index+'/'+busClock(service.base,0);
    if(buses.has(key))return buses.get(key);
    const bus=createScheduledBus(network,service,{kerb,heightAt});
    bus.update(now);
    if(bus.finished || !selected && range(bus.frame,player)>210)return;
    if(!lineUpBus(bus,sim.cars,buses.values()))return;
    bus.id='citybus:'+key;
    bus.model=pool.pop()||createPassengerBusModel();
    bus.actors=createBusRiders(bus,service.pattern.index+busClock(service.base,0));
    scene.add(bus.model.root);buses.set(key,bus);
    return bus;
  }
  function remove(key,bus){
    bus.actors.reset();
    bus.model.root.removeFromParent();pool.push(bus.model);buses.delete(key);
  }
  function leave(){
    if(sim.seat?.bus)sim.seat=null;
    visit=null;sim.busPassenger=null;sim.updateGrounding();onExit();
  }
  return {
    get passenger(){return visit;},
    get vehicles(){return buses.values();},
    get roadBuses(){return roadBuses;},
    vehicle(id){for(const bus of buses.values())if(bus.id===id)return bus;},
    /** The moment to be at the stop for this departure: three seconds before its bus pulls in. */
    due(service){
      return createScheduledBus(network,service,{kerb,heightAt}).arrivals[service.k]-3;
    },
    waitFor(service){
      const now=this.due(service);
      this.reset();add(service,now,sim.player,true);scanIn=0;
      return now;
    },
    update(now,dt,player,crowd){
      const jumped=lastClock!=null && Math.abs(busClock(now,lastClock)-lastClock)>15;
      lastClock=now;
      if((scanIn-=dt)<=0 || jumped || !focus || range(player,focus)>45){
        scanIn=1;focus={x:player.x,z:player.z};
        for(const [key,bus] of buses)if(bus!==visit?.bus && (jumped || range(bus.frame,player)>245))remove(key,bus);
        const nearby=network.nearby(player,205).filter(s=>s.id.startsWith('bus:'));
        for(const stop of nearby.slice(0,14)){
          if(buses.size>=6)break;
          for(const service of network.departures(stop,now-12,timetable)){
            if(service.time>now+28 || buses.size>=6)break;
            add(service,now,player);
          }
        }
      }
      let localClock=Boolean(visit);
      roadBuses.length=0;
      for(const [key,bus] of buses){
        const aboard=bus===visit?.bus || player.standing?.id===bus.id || player.move?.support?.id===bus.id || player.airCarry?.id===bus.id;
        advanceStreetBus(bus,now,dt,aboard,sim.cars,buses.values(),jumped && bus===visit?.bus,sim);
        if(bus.finished || bus!==visit?.bus && range(bus.frame,player)>255){remove(key,bus);continue;}
        bus.actors.update(bus.clock,dt,crowd,bus===visit?.bus?sim.seat?.bus?.anchor:null);
        bus.draw();
        bus.frame.id=bus.id;bus.frame.bus=true;
        roadBuses.push(bus.frame);
        if(range(bus.frame,player)<85)localClock=true;
      }
      return localClock;
    },
    drawActors(drivers,passengers,visible){
      for(const bus of buses.values()){
        bus.model.root.visible=visible;
        if(visible)bus.actors.draw(drivers,passengers);
      }
    },
    streetStep(previous,allowBoard){
      if(sim.player.move?.support?.bus || sim.player.standing?.bus)return;
      if(visit || sim.player.mode!=='walk' || sim.room || sim.subway || sim.seat)return;
      for(const bus of buses.values()){
        const at=busStreetContact(bus,sim.player,previous,allowBoard && !sim.ending && !sim.player.move && !sim.player.reaction);
        if(at){
          visit=createBusPassenger(bus,at,{sim,paid,turnCamera,exit:leave});
          sim.busPassenger=visit;sim.player.standing=null;sim.player.water=null;sim.doorway=null;break;
        }
      }
    },
    reset(){
      if(visit)leave();
      for(const [key,bus] of buses)remove(key,bus);
      roadBuses.length=0;
      scanIn=0;lastClock=undefined;
    },
    dispose(){this.reset();for(const model of pool)model.dispose();pool.length=0;}
  };
}
