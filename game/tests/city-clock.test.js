import test from 'node:test';
import assert from 'node:assert/strict';
import {advanceHours,clockSeconds,clockHours,DAY_SECONDS,DAYLIGHT_SECONDS,SUNRISE,SUNSET} from '../dist/city-clock.js';
import {sunDirection} from '../dist/atmosphere.js';
import {Graphics} from '../dist/gfx.js';
import {createOnlineCity} from '../dist/online-city.js';

const near=(a,b,e=1e-8)=>assert.ok(Math.abs(a-b)<e,a+' ≠ '+b);

test('67 minutes from any start, with a 37.5% faster average after sundown',()=>{
  assert.equal(DAY_SECONDS,67*60);
  for(const hour of [-5,0,1,5.65,SUNRISE,13,19.55,SUNSET,23.966,146])near(advanceHours(hour,4020),hour+24);
  near(sunDirection(SUNRISE)[1],0);
  near(sunDirection(SUNSET)[1],0);
  const light=clockSeconds(SUNSET)-clockSeconds(SUNRISE);
  const dark=clockSeconds(SUNRISE+24)-clockSeconds(SUNSET);
  near(light,DAYLIGHT_SECONDS);
  near((24-SUNSET+SUNRISE)/dark/((SUNSET-SUNRISE)/light),1.375);
  near(light+dark,4020);
  assert.ok(advanceHours(1,1)-1>advanceHours(13,1)-13);
});

test('positive, continuous and invertible through both ramps and the midnight seam',()=>{
  let prev=clockSeconds(-24.01),last;
  for(let i=-2400;i<=4800;i++){
    const h=i*.01,s=clockSeconds(h);
    near(clockHours(s),h);
    near(clockSeconds(clockHours(i)),i);
    assert.ok(s>prev);
    if(last)assert.ok(Math.abs((s-prev)-last)<.006);
    last=s-prev;
    prev=s;
  }
  for(const hour of [0,SUNRISE-1,SUNRISE,SUNRISE+1,SUNSET-1,SUNSET,SUNSET+1,24]){
    const e=.0001;
    near((clockSeconds(hour)-clockSeconds(hour-e))/e,(clockSeconds(hour+e)-clockSeconds(hour))/e,.007);
  }
});

test('large skips and different frame rates do not change the clock or drift away from a late multiplayer join',()=>{
  const gfx={},sim={cars:[]};
  let weekday;
  const city=createOnlineCity(sim,null,gfx,null,v=>weekday=v);
  for(const t of [0,60,1200,4020,4020*7,4020*17+721]){
    city.time(t,400);
    near(gfx.hours,advanceHours(19.55,t)%24);
    assert.equal(weekday,(2+Math.floor(advanceHours(19.55,t)/24))%7);
    assert.equal(sim.onlineClock,t);
    assert.equal(sim.onlineTransit,400);
  }
  for(const rate of [7,24,60,144]){
    let h=19.55;
    for(let i=0;i<4020*rate;i++)h=advanceHours(h,1/rate)%24;
    near(h,19.55,.0000002);
  }
});

test('pause, freeze, manual jumps, time-lapse and the lobby cannot double-advance the sky',()=>{
  const fake={elapsed:0,frame:0,weatherTime:0,clockRunning:true,hours:19.55,timeRate:24/4020,state:{fogColor:[1,1,1]},
    _refreshState(){},fog:{color:{fromArray(){}}}};
  const update=options=>Graphics.prototype.update.call(fake,30,options);
  update({paused:true});update({sharedClock:true});
  assert.equal(fake.weatherTime,30);
  near(fake.hours,19.55);
  fake.clockRunning=false;update({});near(fake.hours,19.55);
  fake.clockRunning=true;update({});near(fake.hours,advanceHours(19.55,30));
  Graphics.prototype.setHours.call(fake,30);
  update({});near(fake.hours,advanceHours(6,30));
  fake.timeRate=.2;update({});near(fake.hours,advanceHours(6,30)+6);
});
