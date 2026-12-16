import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createRoutePlanner} from '../dist/route-planner.js';
import {RENDEZVOUS} from '../dist/lobby-protocol.js';
import {lobbyMap} from '../scripts/build-lobby-map.mjs';

const read=name=>readFileSync(new URL('../dist/'+name,import.meta.url),'utf8');

test('the meetup preview uses the street network and measured blocks around the shared spawn',()=>{
  const {roads}=createRoutePlanner(JSON.parse(read('navigation-roads.json')));
  const {buildings}=JSON.parse(read('survey.json'));
  assert.equal(lobbyMap(roads,buildings),read('assets/broome-map.svg'));
  assert.ok(read('index.html').includes('Meet at '+RENDEZVOUS.name.replace('&','&amp;')));
});
