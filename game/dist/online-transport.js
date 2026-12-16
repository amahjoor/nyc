import { packCraft, validCraft } from './shared-scene.js';

// Craft with room for nobody but whoever has the controls, or for one more.
const SEATS = { kayak: 0, scooter: 0, motorcycle: 1 };
const NOWHERE = { x: NaN, z: NaN };
const gap = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const turn = (from, to) => Math.atan2(Math.sin(to - from), Math.cos(to - from));

/**
 * The city's aircraft, boats, bikes and buses as the other players have them.
 *
 * Every game has the same craft at the same boarding points. Online, one player
 * has the controls of a craft and reports where it is. Each other game moves its
 * own copy there, lets its player step aboard to ride along, and gives the
 * controls to whoever is still aboard when the pilot gets out. A craft left
 * somewhere stays there for everyone until it is sent back to its boarding point.
 */
export function createOnlineTransport(fleet) {
  // Craft name → who has the controls (0 for nobody) and where the lobby last put it.
  const moved = new Map();
  let vacant = 0;
  const find = id => fleet.rides.find(ride => ride.home.id === id) || null;
  const flying = ride => ride === fleet.active && !fleet.riding;

  function hear(pilot, row) {
    const [id, x, y, z, angle, pitch, roll, speed, vy, grounded, t] = row;
    const ride = find(id);
    // Where this game has it is where it is, while this player has the controls.
    if (!ride || flying(ride)) return;
    let entry = moved.get(id);
    if (!entry) moved.set(id, entry = { wait: 0 });
    entry.pilot = pilot;
    entry.net = { x, y, z, angle, pitch, roll, speed, vy, grounded: grounded === 1, t };
  }

  const api = {
    /** How many other players ride in the craft with this name. The lobby fills this in. */
    countAboard: () => 0,
    /** Tells the lobby that a craft went back to its boarding point. The lobby fills this in. */
    onHome: null,
    /** What this player's game says about the craft they are in: where it is, or only its name when riding along. */
    report() {
      const ride = fleet.active;
      if (!ride) return null;
      return fleet.riding ? [ride.home.id] : packCraft(ride);
    },
    /** The craft with this name as this game has it. */
    craft: find,
    /** Once a second: every craft that has left its boarding point, as [pilot, ...where]. */
    roster(rows) {
      const named = new Set();
      for (const entry of rows) {
        if (!Array.isArray(entry)) continue;
        const [pilot, ...row] = entry;
        if (!Number.isSafeInteger(pilot) || pilot < 0 || !validCraft(row)) continue;
        named.add(row[0]); hear(pilot, row);
      }
      // What the lobby no longer names is back at its boarding point.
      for (const id of [...moved.keys()]) {
        if (named.has(id)) continue;
        moved.delete(id);
        const ride = find(id);
        if (ride && ride !== fleet.active) fleet.recall(id, false);
      }
    },
    /** Ten times a second, from each pilot near enough to see. */
    pilot(peer, row) {
      if (validCraft(row)) hear(peer, row);
    },
    /** The lobby refused this player the controls: someone has them, or the craft is somewhere else. */
    taken(id, pilot, row) {
      const ride = find(id);
      if (!ride || !validCraft(row) || row[0] !== id) return;
      if (flying(ride)) {
        if (pilot && Math.hypot(ride.x - row[1], ride.z - row[3]) < 60) {
          fleet.riding = true;
          fleet.sim._say('Another player has the controls · riding along', 6);
        } else fleet.putOff('Another player has this ' + ride.spec.name.toLowerCase() + '.');
      }
      hear(pilot, row);
    },
    advance(dt, player) {
      for (const [id, entry] of moved) {
        const ride = find(id), net = entry.net;
        if (!ride) continue;
        if (flying(ride)) { moved.delete(id); continue; }
        // Carry the last report forward at the craft's own speed and ease the drawn craft onto it.
        net.x += Math.sin(net.angle) * net.speed * dt; net.z += Math.cos(net.angle) * net.speed * dt;
        if (!net.grounded) net.y += net.vy * dt;
        const jump = !Number.isFinite(ride.y) || Math.hypot(net.x - ride.x, net.z - ride.z) > 60 || Math.abs(net.y - ride.y) > 60;
        const ease = jump ? 1 : 1 - Math.exp(-dt * 10);
        ride.x += (net.x - ride.x) * ease; ride.z += (net.z - ride.z) * ease;
        ride.y = jump ? net.y : ride.y + (net.y - ride.y) * ease;
        ride.angle += turn(ride.angle, net.angle) * ease;
        ride.pitch += (net.pitch - ride.pitch) * ease; ride.roll += (net.roll - ride.roll) * ease;
        Object.assign(ride, { speed: net.speed, vy: net.vy, grounded: net.grounded, pilot: entry.pilot });
        if (ride.line) ride.t = net.t;
        // A way aboard exists only while the craft is stopped, and is worth finding only from close by.
        if (gap(player, ride) > 120 || !fleet.stopped(ride)) { ride.entrance = NOWHERE; entry.wait = 0; continue; }
        if ((entry.wait -= dt) > 0) continue;
        entry.wait = .25;
        ride.entrance = fleet.exits(ride).filter(point => fleet.clearExit(point, ride))
          .sort((a, b) => gap(a, player) - gap(b, player))[0] || NOWHERE;
      }
      if (fleet.riding && fleet.active) {
        // Nobody has the controls of the craft this player rides in. Take them: promptly when the pilot
        // stepped out of a stopped craft, later in the air, where a pilot's connection may only have paused.
        const entry = moved.get(fleet.active.home.id);
        vacant = entry?.pilot ? 0 : vacant + dt;
        if (vacant > (fleet.stopped(fleet.active) ? .6 : 3)) { vacant = 0; fleet.takeControls(); }
      } else vacant = 0;
    },
    /** Offline again. What other players moved goes back to its boarding point. */
    disconnect() {
      for (const id of moved.keys()) {
        const ride = find(id);
        if (ride && ride !== fleet.active) fleet.recall(id, false);
      }
      moved.clear(); vacant = 0;
      if (fleet.riding) fleet.takeControls();
    },
  };
  fleet.seatsFree = ride => (SEATS[ride.home.type] ?? 15) > api.countAboard(ride.home.id);
  fleet.onRecall = id => { moved.delete(id); api.onHome?.(id); };
  return api;
}
