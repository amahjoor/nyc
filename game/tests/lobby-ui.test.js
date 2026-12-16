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

test('a nearby player keeps their row through movement, signals and mode changes',async()=>{
  const {lobbyRoster}=await import('../dist/lobby-roster.js');
  const create=()=>({
    children:[],style:{setProperty(k,v){this[k]=v;}},
    append(...kids){for(const k of kids){this.children.push(k);k.parentNode=this;}},
    remove(){
      if(!this.parentNode)return;
      const list=this.parentNode.children;
      list.splice(list.indexOf(this),1);this.parentNode=null;
    },
    replaceChildren(...kids){for(const k of [...this.children])k.remove();this.append(...kids);}
  });
  const list=Object.assign(create(),{ownerDocument:{createElement:create}}),count=create();
  const roster=lobbyRoster(list,count);
  const friend={name:'Prince 6',x:22,z:13,signal:-1,colour:'#282d37'};
  const local={x:10,z:8},others=new Map([[6,friend]]);
  roster.update(others,local);
  const first=list.children[0];
  assert.deepEqual(first.children.map(c=>c.textContent),['Prince 6','','13 m']);
  const extra={name:'Canal 3',x:8,z:12,signal:3,colour:'#8bb7c8'};
  const changed={...friend,x:10,signal:1,colour:'#446661'};
  roster.update(new Map([[3,extra],[6,changed]]),local);
  assert.equal(count.textContent,'2');
  assert.equal(list.children[0],first);
  assert.equal(first.style['--peer'],changed.colour);
  assert.deepEqual(first.children.map(c=>c.textContent),['Prince 6','Follow me','5 m']);
  roster.update(new Map([[6,{...friend,x:2410}]]),local);
  assert.equal(first.children[2].textContent,'2.4 km');
  roster.update(others,local);
  assert.equal(list.children.length,1);
  assert.equal(first.children[1].textContent,'');
  roster.update(new Map(),local);
  assert.equal(count.textContent,'0');
  assert.ok(list.children[0].textContent.includes(RENDEZVOUS.name));
});

test('copies only the shareable entry point of the hosted game',async()=>{
  const {webInvite}=await import('../dist/lobby-invite.js');
  assert.equal(webInvite('https://example.org/?view=soho#lobby'),'https://example.org/');
  assert.equal(webInvite('https://example.org/game/index.html?debug=1'),'https://example.org/game/');
  for(const url of ['file:///game/index.html','concrete://game/','http://localhost:5173/',
    'https://127.0.0.1:3000/','https://[::1]/','https://visitor@example.org/']){
    assert.equal(webInvite(url),null);
  }
});
