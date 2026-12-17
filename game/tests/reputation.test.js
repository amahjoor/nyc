import test from 'node:test';
import assert from 'node:assert/strict';
import { Reputation,reputationLevel,reputationScale } from '../dist/reputation.js';
import { Simulation } from '../dist/simulation.js';

const street=()=>new Simulation({bounds:{minX:-200,maxX:200,minZ:-200,maxZ:200},roads:[],buildings:[],spawn:{x:0,z:0},missionPoints:[]});

test('reputation follows actual harm without inventing witnesses or extra police calls',()=>{
  const sim=street(),target={x:0,y:0,z:1};
  sim.witnesses=()=>0;
  assert.equal(sim.offence('assault',{impactTarget:target}),null);
  assert.equal(sim.reputation.score,5);
  sim.offence('gunfire');sim.offence('assault',{impactTarget:target,weapon:true});
  assert.equal(sim.reputation.score,11);
  sim.offence('killing',{impactTarget:target});
  assert.equal(sim.reputation.score,20);
  assert.equal(sim.police.stars,0);assert.equal(sim.police.calls.length,0);
  sim.police.neverWanted=true;
  sim.offence('officerDown',{impactTarget:{}});
  assert.equal(sim.reputation.score,40);
  assert.equal(sim.police.stars,0);
  assert.equal(sim.reputation.description,'Killed a police officer');
});

test('finishing a witness call, evading police and being busted cannot rescore an incident',()=>{
  const sim=street();
  assert.equal(sim.offence('theft',{witnessReport:true,unpaidCheck:true}),'called');
  assert.equal(sim.reputation.score,4);
  assert.equal(sim.reputation.description,'Walked out on a check');
  sim.elapsed=15;sim.police.update(1/60);
  assert.ok(sim.police.stars);
  assert.equal(sim.reputation.score,4);
  sim.police.clear();assert.equal(sim.reputation.score,4);
});

test('multiple hits in a fight have a ceiling per person, new victims and later incidents count',()=>{
  const rep=new Reputation(), target={};
  for(let i=0;i<10;i++)rep.harm('assault',i,{target});
  assert.equal(rep.score,5);
  rep.harm('assault',22,{target});rep.harm('assault',22,{target:{}});
  assert.equal(rep.score,15);
  for(let i=0;i<5;i++)rep.harm('killing',24,{target:{}});
  assert.equal(rep.score,100);assert.equal(rep.band.name,'Notorious');
  rep.harm('toString',27);assert.equal(rep.score,100);
});

test('quiet play and occasional kindness help, a timer or a tip cannot erase a killing',()=>{
  const rep=new Reputation();
  rep.harm('killing',0);
  assert.ok(rep.help('tip'));assert.equal(rep.score,19);
  rep.step(80,false);assert.equal(rep.quiet,0);
  rep.step(35,true);assert.equal(rep.score,19);
  const restored=new Reputation(JSON.parse(JSON.stringify(rep.record())));
  assert.equal(restored.score,19);assert.equal(restored.goodTurns,1);
  assert.equal(restored.help('tip'),false);
  restored.step(60,true);
  assert.equal(restored.score,18);assert.equal(restored.description,'Time out of trouble');
  assert.ok(restored.help('gift'));assert.equal(restored.score,16);
  restored.step(1800,true);assert.equal(restored.score,0);
  restored.help('aid');assert.equal(restored.title,'Good neighbor');
  restored.harm('killing',2000);assert.equal(restored.score,20);
});

test('old or malformed saves cannot spoof a caption, freeze recovery or exceed the scale',()=>{
  for(const saved of [null,{}, {score:NaN,last:'__proto__',quiet:Infinity},{score:-60,last:'<x>',cooldown:-8}]){
    const rep=new Reputation(saved);
    assert.equal(rep.description,'');assert.equal(rep.score,0);
    assert.equal(rep.band.color,'#fffdf7');assert.equal(rep.quiet,0);
  }
  assert.equal(reputationLevel(50).color,'#ff3541');
  assert.equal(reputationLevel(1000).color,'#424347');
});

test('white, yellow, orange, red, purple and dark gray use identical boundaries on the map and key',()=>{
  const colors=['#fffdf7','#ffe135','#ff8432','#ff3541','#bc61ff','#424347'];
  const thresholds=[0,1,15,35,65,85,100];
  colors.forEach((color,i)=>{
    const start=thresholds[i],end=thresholds[i+1];
    assert.ok(reputationScale.includes(color+' '+start+'% '+end+'%'));
    for(let score=start;score<end;score++)assert.equal(reputationLevel(score).color,color);
  });
  assert.equal(reputationLevel(100).color,colors.at(-1));
  assert.equal(reputationLevel(85).outline,'#f4f6f6');
});
