import test from 'node:test';
import assert from 'node:assert/strict';

// The lobby client in a page with a stub document, a scripted socket and a
// clock the test advances. Returns the pieces a test drives and inspects.
async function page(t, {joinTicket = async () => ({ url: 'wss://lobby.test/lobby', ticket: 'ticket' }), transport, decor, combat, onDestination, cabInfo, car = () => null } = {}) {
  let clock = 1000;
  const elements = new Map(), sockets = [], said = [], pageEvents = new Map(), mapped = [], groups = [];
  const motion = { pose: null, ride: null, awake: true, heat: 0 };
  const element = () => ({
    textContent: '', hidden: false, disabled: false, dataset: {}, value: '0', open: false, children: [], style: { setProperty() {} },
    add() {}, focus() {}, append() {}, remove() {}, replaceChildren() {}, addEventListener() {}, querySelectorAll: () => [],
    close() { this.open = false; }, showModal() { this.open = true; }, ownerDocument: { createElement: () => element() },
  });
  class Socket {
    static OPEN = 1;
    constructor(url, protocols) { Object.assign(this, { url, protocols, readyState: 1, bufferedAmount: 0, sent: [], closed: null }); sockets.push(this); }
    send(text) { this.sent.push(JSON.parse(text)); }
    close(code, reason) { this.closed = { code, reason }; this.readyState = 3; }
    receive(message) { this.onmessage({ data: JSON.stringify(message) }); }
    drop(code, reason = '') { this.readyState = 3; this.onclose({ code, reason }); }
  }
  const globals = {
    document: { hidden: false, getElementById(id) { if (!elements.has(id)) elements.set(id, element()); return elements.get(id); },
      addEventListener(name, run) { pageEvents.set(name, run); },
      // A name tag is drawn on a canvas before it becomes a texture.
      createElement: () => ({ width: 0, height: 0, getContext: () => new Proxy({}, { get: (_,key) => key==='measureText' ? text=>({width:text.length*17}) : ()=>{}, set: () => true }) }) },
    window: { addEventListener() {} }, location: { href: 'http://localhost:5173/' },
    Option: class {}, WebSocket: Socket, performance: { now: () => clock },
  };
  const saved = Object.fromEntries(Object.keys(globals).map(key => [key, Object.getOwnPropertyDescriptor(globalThis, key)]));
  for (const [key, value] of Object.entries(globals)) Object.defineProperty(globalThis, key, { value, configurable: true, writable: true });
  t.after(() => { for (const [key, descriptor] of Object.entries(saved)) descriptor ? Object.defineProperty(globalThis, key, descriptor) : delete globalThis[key]; });
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const { createLobbyUI } = await import('../dist/lobby.js');
  const account = { profile: { balance: 0 }, enter: async () => true, join: () => joinTicket(), updateBalance() {}, logout: async () => {} };
  const driven = [];
  const clocks = [];
  const city = { disconnect() {}, release() {}, time(seconds, transit) { clocks.push([seconds, transit]); }, advance() {}, drivers(rows) { driven.length = 0; driven.push(...rows); }, capture: () => ({}), receive() {}, contact() {}, denyDrive() {}, car, cabInfo, transport };
  const ui = createLobbyUI({ scene: { add(group) { groups.push(group); } }, layers: [], account, city, announce: text => said.push(text), getShop: () => null,
    sample: () => ({ x: 1, y: 0, z: 2, angle: 0, mode: 'walk', space: 'street', visible: true }),
    sampleMotion: () => motion,
    decor, combat, onDestination, showOnMap: players => { mapped.length = 0; mapped.push(...players); }, travel() {}, route() {}, offline() {}, onPickup() {}, onSlice() {}, onJoined() {} });
  const settle = () => new Promise(resolve => setImmediate(resolve));
  return {
    ui, sockets, said, mapped, groups, motion, driven, clocks, settle, status: () => elements.get('lobby-status').textContent, show: name => pageEvents.get(name)(),
    get socket() { return sockets.at(-1); },
    async pass(ms) { clock += ms; t.mock.timers.tick(ms); await settle(); },
    welcome(id = 7) { sockets.at(-1).receive({ type: 'welcome', id, name: 'Canal ' + id, capacity: 16, pickup: true, pizzaShift: 2 }); },
    async play(ms) {
      // Rendered frames with the lobby's ten snapshots a second.
      for (let spent = 0; spent < ms; spent += 100) {
        clock += 100; sockets.at(-1).receive({ type: 'snapshot', online: 1, best: null, near: [], space: 'street' }); ui.frame(clock, .1);
      }
    },
    frame(ms = 16) { clock += ms; ui.frame(clock, ms / 1000); },
  };
}

test('a friend sees the wheelie about the rear hub, the crank phase and the return to level',async t=>{
  const game=await page(t);
  await game.ui.open(true,true);game.welcome();await game.play(100);
  game.motion.bicycle={bike:{personal:false,motion:{grade:0,lift:.69,phase:1.24,travel:12,frontTravel:10}},scale:1,bank:.12};
  game.frame(120);
  const packet=game.socket.sent.findLast(row=>row[0]==='motion')[13];
  assert.deepEqual(packet.slice(0,5),[.12,0,.69,1,1.24]);
  assert.ok(packet[5]>packet[6]);
  const peer=mode=>game.socket.receive({type:'snapshot',online:2,space:'street',near:[[4,'Bowery',2,0,2,.66,mode,1,-1]]});
  const motion=bike=>game.socket.receive({type:'city',host:7,seconds:1,space:'street',
    motion:[[4,null,null,0,null,null,null,0,null,0,null,bike]]});
  peer(4);motion(packet);game.frame();
  const group=game.groups.find(g=>g.name==='Online player 4');
  const mesh=group.getObjectByName('Online bike');
  assert.ok(mesh.position.y>.35 && mesh.rotation.x===-.69 && mesh.rotation.z===.12);
  const [spokes,arms,pedals]=mesh.children[0].children;
  assert.equal(spokes.count+arms.count+pedals.count,6);
  assert.ok(Math.abs(pedals.instanceMatrix.array[13]-(.395-.15*Math.cos(1.24)))<1e-5);
  motion([0,0,0,1,2,3,3,0]);game.frame(20);
  assert.ok(mesh.rotation.x<0 && mesh.rotation.x>-.69);
  for(let i=0;i<24;i++)game.frame(20);
  assert.ok(Math.abs(mesh.position.y)<.001);
  peer(0);game.frame();
  assert.equal(group.getObjectByName('Online bike'),undefined);
});

test('car doors follow the friend by the handle and close when their motion ends', async t => {
  const car = { x: 2, y: 0, z: 2 };
  const game = await page(t, { car: id => id === 'sedan-1' ? car : null });
  await game.ui.open(true, true); game.welcome(); await game.play(100);
  const door = ['sedan-1', -1, .83];
  game.motion.door = door;
  game.frame(120);
  const latest = () => game.socket.sent.findLast(row => row[0] === 'motion');
  assert.deepEqual(latest()[10], door);
  game.motion.door = null;
  game.frame(120);
  assert.equal(latest().length, 10);

  const peer = x => game.socket.receive({ type: 'snapshot', online: 2, space: 'street', near: [[4, 'Broadway', x, 0, 2, 0, 0, 1, -1]] });
  const motion = (...extra) => game.socket.receive({ type: 'city', host: 7, seconds: 1, space: 'street', motion: [[4, null, null, 0, null, null, null, 0, ...extra]] });
  peer(30); motion(door); game.frame();
  assert.equal(car.peerDoors, undefined);
  peer(1); motion(['sedan-1', -1, 2]); game.frame();
  assert.equal(car.peerDoors, undefined);
  motion(door); game.frame(60);
  assert.ok(car.peerDoors.right > 0 && car.peerDoors.right < door[2]);
  assert.equal(car.peerDoors.left, 0);
  motion();
  for (let i = 0; i < 25; i++) game.frame(16);
  assert.equal(car.peerDoors, undefined);
  motion(door); game.frame();
  assert.ok(car.peerDoors.right > 0);
  game.socket.drop(1006);
  assert.equal(car.peerDoors, undefined);
});

test('a dropped session says why, rejoins by itself and reports the return', async t => {
  const game = await page(t);
  await game.ui.open(true, true); game.welcome();
  assert.equal(game.ui.joined, true);
  await game.play(500);
  game.socket.drop(1006);
  assert.equal(game.ui.joined, false);
  assert.equal(game.status(), 'Connection lost (code 1006) · reconnecting…');
  assert.deepEqual(game.said, ['Connected to the online lobby · Canal 7', 'Online connection lost · reconnecting…']);
  assert.equal(game.sockets.length, 1);
  await game.pass(1000);
  assert.equal(game.sockets.length, 2);
  assert.deepEqual(game.socket.protocols, ['concrete-jungle.v2', 'cj-ticket.ticket']);
  game.welcome(8);
  assert.equal(game.ui.joined, true);
  assert.equal(game.said.at(-1), 'Reconnected to the online lobby · Canal 8');
  // The lobby names a rule it enforced. A session it keeps closing is retried at growing intervals.
  game.socket.drop(1008, 'Invalid position');
  assert.equal(game.status(), 'Connection lost · Invalid position · reconnecting…');
  await game.pass(1000);
  assert.equal(game.sockets.length, 2);
  await game.pass(1000);
  assert.equal(game.sockets.length, 3);
});

test('the lobby restarting on its host is retried until it answers, then abandoned with a way back', async t => {
  let down = true, asked = 0;
  const game = await page(t, { joinTicket: async () => {
    asked++;
    if (down) throw Object.assign(Error('The online service is unavailable.'), { status: 502 });
    return { url: 'wss://lobby.test/lobby', ticket: 'fresh' };
  } });
  down = false; await game.ui.open(true, true); game.welcome(); await game.play(300);
  down = true; asked = 0;
  game.socket.drop(1012);
  await game.pass(1000); await game.pass(2000);
  assert.equal(asked, 2);
  assert.equal(game.status(), 'Connection lost · reconnecting…');
  down = false;
  await game.pass(4000);
  assert.equal(game.socket.protocols[1], 'cj-ticket.fresh');
  game.welcome(); await game.play(16000);
  // Once a session has lasted, the next loss starts again from a one second wait.
  down = true; asked = 0;
  game.socket.drop(1006);
  for (const wait of [1000, 2000, 4000, 8000, 15000, 15000, 15000, 15000]) await game.pass(wait);
  assert.equal(asked, 8);
  assert.equal(game.status(), 'Disconnected from the public lobby. Select Join to reconnect.');
  assert.equal(game.said.at(-1), 'Online lobby disconnected · open the map to rejoin');
  await game.pass(60000);
  assert.equal(asked, 8);
});

test('a second device, a full lobby and leaving all stay disconnected', async t => {
  const game = await page(t);
  await game.ui.open(true, true); game.welcome(); await game.play(300);
  game.socket.drop(4409, 'Signed in again');
  assert.equal(game.status(), 'Your account is already playing on another device.');
  await game.pass(60000);
  assert.equal(game.sockets.length, 1);
  assert.deepEqual(game.said, ['Connected to the online lobby · Canal 7']);
  await game.ui.open(true, true); game.welcome(); await game.play(300);
  // The lobby still holds the dropped session for a moment and refuses its owner until it lets go.
  game.socket.drop(1006);
  await game.pass(1000); game.socket.drop(4409, 'Account already online');
  assert.match(game.status(), /reconnecting/);
  await game.pass(2000); game.welcome();
  assert.equal(game.ui.joined, true);
  await game.play(16000);
  game.socket.drop(1006);
  document.getElementById('lobby-leave').onclick();
  assert.equal(game.status(), 'Offline');
  await game.pass(60000);
  assert.equal(game.sockets.length, 4);
});

test('a connection that goes silent is replaced without waiting for the browser to notice', async t => {
  const game = await page(t);
  await game.ui.open(true, true); game.welcome(); await game.play(1000);
  const silent = game.socket;
  for (let i = 0; i < 79; i++) game.frame(100);
  assert.equal(game.ui.joined, true);
  for (let i = 0; i < 3; i++) game.frame(100);
  assert.equal(game.ui.joined, false);
  assert.deepEqual(silent.closed, { code: undefined, reason: undefined });
  assert.equal(game.status(), 'Connection lost (no response) · reconnecting…');
  // The old socket's eventual close event belongs to a connection already replaced.
  await game.pass(1000); game.welcome(9); silent.drop(1006);
  assert.equal(game.ui.joined, true);
  // A tab brought back from the background waits for the lobby before judging it.
  await game.play(16000);
  await game.pass(30000); game.show('visibilitychange'); game.frame();
  assert.equal(game.ui.joined, true);
});

test('the map places friends across the city and prefers the live row of one who is nearby', async t => {
  const game = await page(t);
  await game.ui.open(true, true); game.welcome(7); await game.play(200);
  assert.deepEqual(game.mapped, []);
  game.socket.receive({ type: 'roster', players: [[7, 'Canal 7', 1, 2, 6], [3, 'Vestry 3', 5200, -2400, 2], [4, 'Bleecker 4', 9, 9, 3],
    [5, 'Unlisted', 0, 0, 99], 'noise'] });
  // The server omits no one from the roster, including this player, and a nearby player has a fresher row.
  game.socket.receive({ type: 'snapshot', online: 3, best: null, space: 'street', near: [[4, 'Bleecker 4', 11.5, 0, 9.5, 0, 0, 3, -1]] });
  assert.deepEqual(game.mapped, [{ name: 'Vestry 3', x: 5200, z: -2400, colour: '#edc45f' }, { name: 'Bleecker 4', x: 11.5, z: 9.5, colour: '#7599c2' }]);
  game.socket.drop(1006);
  assert.deepEqual(game.mapped, []);
});

test('name tags stay compact at street level and fade out before the distant player does',async t=>{
  const game=await page(t);
  await game.ui.open(true,true);game.welcome();await game.play(100);
  game.socket.receive({type:'snapshot',online:3,space:'street',near:[
    [2,'Canal 2',1,0,2,0,0,1,-1],[3,'Mulberry 3',6,0,2,0,0,2,-1]
  ]});
  const tags=game.groups.map(group=>group.children.find(c=>c.isSprite));
  const draw=(distance,height,zoom)=>{
    const camera={position:{x:1,y:0,z:2+distance},projectionMatrix:{elements:{5:zoom}}};
    game.ui.frame(1100,.016,camera,height);
    return tags[0].scale.y*height*zoom/2;
  };
  assert.equal(draw(1,640,2),25);
  assert.equal(tags[0].material.sizeAttenuation,false);
  assert.equal(tags[0].material.depthTest,true);
  assert.equal(tags[0].material.map.colorSpace,'srgb');
  assert.ok(tags[0].scale.x<tags[1].scale.x,'shorter names need less backing');
  assert.equal(draw(24,1440,1.25),25);
  draw(44,720,2);
  assert.equal(tags[0].material.opacity,.5);
  draw(88,720,2);
  assert.equal(tags[0].visible,false);
  assert.equal(game.groups[0].visible,true);
  draw(6,720,2);
  assert.equal(tags[0].visible,true);
  assert.equal(tags[0].material.opacity,1);
});

test('a craft is reported with the player, and what the lobby says about craft reaches the game', async t => {
  const heard = [];
  const helicopter = { x: 50, y: 80, z: 60, angle: 1, home: { type: 'helicopter' }, spec: { eye: [1.9, 1.15] } };
  const transport = { roster: rows => heard.push(['roster', rows]), pilot: (peer, row) => heard.push(['pilot', peer, row]),
    taken: (...told) => heard.push(['taken', ...told]), craft: id => id === 'pier6' ? helicopter : null };
  const game = await page(t, { transport });
  await game.ui.open(true, true); game.welcome(7);
  const row = ['pier6', 50, 80, 60, 1, 0, 0, 20, 0, 0, 0];
  game.motion.craft = row; await game.play(200);
  assert.deepEqual(game.socket.sent.findLast(m => m[0] === 'motion')[7], row);

  // One nearby player flies the helicopter and another rides in it.
  const near = { type: 'snapshot', online: 3, best: null, space: 'street', near: [[4, 'Bleecker 4', 10, 0, 10, 0, 0, 3, -1], [5, 'Mercer 5', 12, 0, 10, 0, 0, 4, -1]] };
  game.socket.receive(near);
  game.socket.receive({ type: 'city', host: 0, space: 'street', seconds: 1, motion: [[4, null, null, 0, null, row], [5, null, null, 0, null, ['pier6']], [6, null, null, 0, null, 'noise']] });
  assert.deepEqual(heard, [['pilot', 4, row]]);
  // The cars other games move: one a player drives, and a cab on its way to another.
  game.socket.receive({ type: 'city', host: 0, space: 'street', seconds: 1, motion: [[4, null, ['car-a'], 0, null, null, null], [5, null, null, 0, null, null, ['cab-b']]] });
  assert.deepEqual(game.driven, [['car-a'], ['cab-b']]);
  game.motion.cab = ['cab-mine']; game.frame(120);
  assert.deepEqual(game.socket.sent.findLast(m => m[0] === 'motion')[8], ['cab-mine']);
  game.socket.receive({ type: 'city', host: 0, space: 'street', seconds: 1, motion: [[4, null, null, 0, null, row], [5, null, null, 0, null, ['pier6']], [6, null, null, 0, null, 'noise']] });
  assert.equal(transport.countAboard('pier6'), 1);
  game.socket.receive(near); game.frame();
  // Both are carried where this game has the helicopter, and neither stands in anyone's way on the street.
  const players = game.groups.filter(object => object.name.startsWith('Online player'));
  assert.deepEqual(players.map(object => object.position.toArray()), [[50, 80, 60], [50, 80, 60]]);
  assert.deepEqual(game.ui.bodies, []); assert.deepEqual(game.ui.walkers, []);

  // The lobby's list of craft names this player as a pilot for a moment after they get out.
  const jet = [4, 'JFK', 0, 0, 0, 0, 0, 0, 0, 0, 1, 0];
  game.socket.receive({ type: 'crafts', rows: [[7, ...row], jet] });
  assert.deepEqual(heard.at(-1), ['roster', [[0, ...row], jet]]);
  game.socket.receive({ type: 'craftTaken', craft: 'pier6', pilot: 4, row });
  assert.deepEqual(heard.at(-1), ['taken', 'pier6', 4, row]);
  game.ui.craftHome('pier6');
  assert.deepEqual(game.socket.sent.at(-1), ['craft', 'home', 'pier6']);
});

test('the feed above the radar says what other players do and lets each line go by itself', async t => {
  const helicopter = { spec: { name: 'Tour helicopter' } };
  const game = await page(t, { transport: { craft: id => id === 'pier6' ? helicopter : null, roster() {}, pilot() {}, taken() {} } });
  await game.ui.open(true, true); game.welcome(7); await game.play(100);
  game.socket.receive({ type: 'news', items: [['joined', 5, 'Mercer 5', 4, ''], ['craft', 5, 'Mercer 5', 4, 'pier6'], ['with', 3, 'Vestry 3', 2, 'Mercer 5'],
    // This player's own doings, a kind this game does not know, and broken rows say nothing.
    ['joined', 7, 'Canal 7', 6, ''], ['promoted', 5, 'Mercer 5', 4, ''], ['court', 5, 'Mercer 5', 4, 'chess'], ['left', 5, 'Mercer 5', 99, ''], 'noise'] });
  assert.deepEqual(game.ui.news, ['Mercer 5 joined', 'Mercer 5 took the tour helicopter', 'Vestry 3 is riding with Mercer 5']);
  game.socket.receive({ type: 'news', items: [['wasted', 3, 'Vestry 3', 2, ''], ['court', 5, 'Mercer 5', 4, 'basketball'], ['sprint', 3, 'Vestry 3', 2, 41250], ['left', 5, 'Mercer 5', 4, '']] });
  // Five lines at most: the oldest make room.
  assert.deepEqual(game.ui.news, ['Vestry 3 is riding with Mercer 5', 'Vestry 3 was wasted', 'Mercer 5 started pickup basketball',
    'Vestry 3 finished the Broadway sprint in 41.3 s', 'Mercer 5 left']);
  // A signal from someone nearby is news too, and none of it is put in the middle of the screen.
  game.socket.receive({ type: 'snapshot', online: 2, best: null, space: 'street', near: [[3, 'Vestry 3', 4, 0, 4, 0, 0, 2, 1]] });
  assert.equal(game.ui.news.at(-1), 'Vestry 3 · Follow me');
  assert.deepEqual(game.said, ['Connected to the online lobby · Canal 7']);
  // A line stays nine seconds, then fades out.
  await game.pass(9100);
  assert.equal(game.ui.news.length, 5);
  await game.pass(700);
  assert.deepEqual(game.ui.news, []);
});

test('how a home is furnished is sent when it changes, and a friend\'s home is shown as they sent it', async t => {
  let mine = null; const shown = [];
  const game = await page(t, { decor: { mine: () => mine, show: rows => shown.push(rows) } });
  await game.ui.open(true, true); game.welcome(7); await game.play(300);
  const sent = () => game.socket.sent.filter(m => m[0] === 'decor').map(m => m[1]);
  assert.deepEqual(sent(), [], 'nothing to say outside a home of one\'s own');
  mine = [['loungeSofa', 1, 2, 2.08, .86, .86, 0, 0, -1]]; await game.play(300);
  assert.deepEqual(sent(), [mine], 'said once, not ten times a second');
  mine = [['loungeSofa', 3, 2, 2.08, .86, .86, 0, 0, -1]]; await game.play(200);
  mine = null; await game.play(200);
  assert.deepEqual(sent().map(rows => rows && rows[0][1]), [1, 3, null]);
  // Only what is said of the place this player stands in is shown.
  game.socket.receive({ type: 'decor', space: 'street', rows: [['bedDouble', 0, 1, 1.5, 2, .6, 0, 0, -1]] });
  game.socket.receive({ type: 'decor', space: 'room/home-1-0', rows: [] });
  game.socket.receive({ type: 'decor', space: 'street', rows: 'sofa' });
  assert.deepEqual(shown, [[['bedDouble', 0, 1, 1.5, 2, .6, 0, 0, -1]]]);
});

test('players hurting each other: what lands is sent to the lobby, what lands here reaches the game, and a kill is named', async t => {
  const struck = [], heard = [], killed = [];
  const game = await page(t, { combat: { gun: null, struck: hit => struck.push(hit), heard: (from, row) => heard.push([from, row]), killed: name => killed.push(name) } });
  await game.ui.open(true, true); game.welcome(7); await game.play(100);
  // Someone near by whose body is drawn can be shot or struck.
  game.socket.receive({ type: 'snapshot', online: 2, best: null, space: 'street', near: [[3, 'Vestry 3', 4, 0, 4, 0, 0, 2, -1]] });
  game.socket.receive({ type: 'city', host: 7, space: 'street', seconds: 1, motion: [[3, null, null, 0, null, null, null, 1]] });
  game.frame();
  assert.deepEqual(game.ui.targets.map(body => [body.onlinePeer, body.name, body.seated]), [[3, 'Vestry 3', false]]);
  assert.equal(game.ui.nameOf(3), 'Vestry 3');
  game.ui.hit(3, 'shot', .6, .8, 'torso'); game.ui.fired([1, 1.4, 2, 4, 1.2, 4]);
  assert.deepEqual(game.socket.sent.filter(m => m[0] === 'hit' || m[0] === 'fire'), [['hit', 3, 'shot', .6, .8, 'torso'], ['fire', [1, 1.4, 2, 4, 1.2, 4]]]);
  assert.equal(game.ui.passengerVehicle(3),undefined);
  game.socket.receive({type:'city',host:7,space:'street',seconds:1,motion:[[3,null,null,0,['cab-3',-1,0],null,null,1]]});
  assert.equal(game.ui.passengerVehicle(3),'cab-3');
  // Wasted or busted, they are no longer a target.
  game.socket.receive({ type: 'city', host: 7, space: 'street', seconds: 1, motion: [[3, null, null, 1, null, null, null, 0]] });
  game.frame();
  assert.deepEqual(game.ui.targets, []);
  assert.equal(game.ui.passengerVehicle(3),undefined);
  // What lands on this player, and what is fired near them, is the game's to act on. What is malformed is dropped.
  game.socket.receive({ type: 'hit', from: 3, name: 'Vestry 3', kind: 'shot', x: -.6, z: -.8, zone: 'head' });
  game.socket.receive({ type: 'hit', from: 3, name: 'Vestry 3', kind: 'spell', x: 0, z: 0, zone: '' });
  game.socket.receive({ type: 'fire', from: 3, row: [4, 1.4, 4, 1, 1.2, 2] });
  game.socket.receive({ type: 'fire', from: 3, row: [4, 1.4] });
  assert.deepEqual(struck.map(hit => [hit.from, hit.name, hit.kind, hit.zone]), [[3, 'Vestry 3', 'shot', 'head']]);
  assert.deepEqual(heard, [[3, [4, 1.4, 4, 1, 1.2, 2]]]);
  // Wasted by another player: the lobby hears whose doing it was once, ahead of the death. The pistol in hand goes with each report.
  Object.assign(game.motion, { status: 1, slayer: 3, armed: true }); await game.play(300);
  const reports = game.socket.sent.filter(m => m[0] === 'slain' || m[0] === 'motion' && m[5] === 1);
  assert.deepEqual(reports.slice(0, 2).map(m => m[0]), ['slain', 'motion']);
  assert.deepEqual(reports.filter(m => m[0] === 'slain'), [['slain', 3]]);
  assert.equal(reports[1][9], 1);
  // A kill is news to everyone, and is said to whoever did it as theirs.
  game.socket.receive({ type: 'news', items: [['killed', 3, 'Vestry 3', 2, 'Mercer 5'], ['killed', 7, 'Canal 7', 6, 'Vestry 3'], ['killed', 3, 'Vestry 3', 2, 404]] });
  assert.deepEqual(game.ui.news.slice(-2), ['Vestry 3 killed Mercer 5', 'You killed Vestry 3']);
  assert.deepEqual(killed, ['Vestry 3']);
});

test('a bus chosen at a stop is asked of the lobby, and the timetable it brings forward reaches the game', async t => {
  const game = await page(t);
  assert.equal(game.ui.skipTransit(300), false, 'nobody to ask while offline');
  await game.ui.open(true, true); game.welcome(7); await game.play(100);
  assert.equal(game.ui.skipTransit(431.2), true);
  assert.equal(game.ui.skipTransit(0), false);
  assert.deepEqual(game.socket.sent.filter(m => m[0] === 'transit'), [['transit', 432]]);
  game.socket.receive({ type: 'city', host: 7, space: 'street', seconds: 60, transit: 432, motion: [] });
  game.frame();
  assert.equal(game.clocks.at(-1)[1], 432);
  // A lobby that does not say, or says nonsense, has brought nothing forward.
  game.socket.receive({ type: 'city', host: 7, space: 'street', seconds: 61, transit: 'soon', motion: [] });
  game.frame();
  assert.equal(game.clocks.at(-1)[1], 0);
});

test('the lobby client shares a cab trip, transfers the same driver and routes only checked stops',async t=>{
  const car={onlineDriver:true,chauffeured:true,id:'cab1'},offers=[],seen=[];
  const game=await page(t,{car:id=>id===car.id?car:null,cabInfo:(...args)=>seen.push(args),onDestination:(...args)=>offers.push(args)});
  await game.ui.open(true,true);game.welcome();await game.play(100);
  const trip=['ride-c21-3','choosing',27,0,''];
  game.motion.trip=trip;
  game.frame(120);
  assert.deepEqual(game.socket.sent.findLast(row=>row[0]==='motion').slice(10),[null,0,trip]);
  game.socket.receive({type:'city',host:7,seconds:1,space:'street',
    motion:[[4,null,[car.id],0,[car.id,1,-.76],null,null,0,null,0,trip]]});
  assert.deepEqual(seen,[[car,4,trip]]);
  assert.equal(car.onlineDriverId,4);
  const place={x:305,z:-508,name:'Astor Place'};
  assert.ok(game.ui.suggestDestination(trip[0],place));
  assert.deepEqual(game.socket.sent.at(-1),['cabDestination',trip[0],[305,-508,place.name]]);
  const offer={type:'cabDestination',key:trip[0],point:[305,-508,place.name],from:'Other rider'};
  game.socket.receive(offer);game.socket.receive({...offer,point:['0',0,'Nowhere']});
  assert.deepEqual(offers,[[trip[0],place,'Other rider']]);
});
