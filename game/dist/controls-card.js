// The quick reference that Z brings up: the controls for what the player is doing right now.
// Its rows are the pause menu's controls reference, read from the page, so the two cannot disagree.

const SECTIONS = ['foot', 'vehicles', 'skate', 'combat', 'city', 'camera'];
const PHONE = ['city', /^Open phone$/];
// What each situation shows: [section, labels to keep, labels to leave out], in order.
const CONTEXTS = {
  skate: { title: 'Skateboard', picks: [['skate'], ['foot', /^Skateboard$/], PHONE] },
  bike: { title: 'Bicycle', picks: [['vehicles', /bike|bicycle|^Steer$|^Exit vehicle$/i], PHONE] },
  drive: { title: 'Driving', picks: [['vehicles', null, /bike|^Aircraft|D Ride/i], ['camera', /^(Cycle camera|Look behind)/], PHONE] },
  transport: { title: 'Driving', picks: [['vehicles', /^(Accelerate|Steer|Handbrake|Exit vehicle)/], ['camera', /^(Cycle camera|Look behind)/], PHONE] },
  fly: { title: 'Flying', picks: [['vehicles', /^(Accelerate|Steer|Aircraft|Exit vehicle)/], ['camera', /^(Cycle camera|Look behind)/]] },
  passenger: { title: 'Passenger', picks: [['vehicles', /^(Exit vehicle|Hurry|Aim from a seat|Fire \/ reload)/], PHONE, ['camera', /^Cycle camera/]] },
  transit: { title: 'On transit', picks: [['foot', /^Interact/], PHONE, ['camera', /^Cycle camera/]] },
  seated: { title: 'Seated', picks: [['foot', /^(Use food|Throw empty|Interact)/], ['city', /^(Shop|Open phone|Inventory)/]] },
  swim: { title: 'Swimming', picks: [['foot', /^(Move|Swim)/]] },
  armed: { title: 'Combat', picks: [['combat'], ['foot', /^(Move|Jog|Jump)/]] },
  walk: { title: 'On foot', picks: [['foot', null, /^Swim/], ['city', null, /^(Navigate|Delivery)/]] },
};
// With food or a drink in hand, these come first.
const IN_HAND = /^(Use food|Throw empty)/;

/** The pause menu's reference as { foot: [{ label, keys, pad }], ... }. */
export function readControlRows(document) {
  const table = {};
  for (const name of SECTIONS) {
    const cells = Array.from(document.getElementById('controls-' + name)?.children || []);
    table[name] = [];
    for (let i = 0; i + 2 < cells.length; i += 3) table[name].push({ label: cells[i].textContent, keys: cells[i + 1].textContent, pad: cells[i + 2].textContent });
  }
  return table;
}

/** Which set of controls fits what the player is doing. */
export function controlContext(sim, flying = false) {
  const p = sim.player;
  if (sim.subway || sim.busPassenger) return 'transit';
  if (p.mode === 'skate' || p.mode === 'bike' || p.mode === 'passenger') return p.mode;
  if (p.mode === 'transport') return flying ? 'fly' : 'transport';
  if (p.mode === 'drive') return 'drive';
  if (sim.seat) return 'seated';
  if (p.water) return 'swim';
  return p.armed ? 'armed' : 'walk';
}

export const controlTitle = context => CONTEXTS[context].title;

/** The rows for a situation as [{ label, key }], for the keyboard or the controller. */
export function controlRows(context, table, device = 'keyboard', holding = false) {
  const rows = [];
  for (const [section, keep, leaveOut] of CONTEXTS[context].picks) {
    for (const row of table[section] || []) {
      if (keep && !keep.test(row.label) || leaveOut?.test(row.label)) continue;
      const key = device === 'pad' ? row.pad : row.keys;
      // A dash or a dot in the reference means nothing is bound on this device.
      if (/[A-Za-z0-9↑↓←→[\]]/.test(key)) rows.push({ label: row.label, key });
    }
  }
  return holding ? [...rows.filter(row => IN_HAND.test(row.label)), ...rows.filter(row => !IN_HAND.test(row.label))] : rows;
}

/**
 * The card itself. toggle() opens or closes it; update() is called every frame and
 * follows the player from one situation to the next. It closes by itself after a while.
 */
export function createControlsCard(document, { now = () => performance.now(), life = 14000 } = {}) {
  const card = document.getElementById('controls-card'), title = document.getElementById('controls-card-title');
  const list = document.getElementById('controls-card-rows'), foot = document.getElementById('controls-card-foot');
  const ready = Boolean(card && title && foot && typeof list?.replaceChildren === 'function');
  let open = false, device = 'keyboard', until = 0, shown = '';
  const hide = () => { open = false; shown = ''; if (card) card.hidden = true; return false; };
  return {
    get open() { return open; },
    hide,
    toggle(from = 'keyboard') {
      if (open || !ready) return hide();
      open = true; device = from === 'pad' ? 'pad' : 'keyboard'; until = now() + life; shown = '';
      return true;
    },
    update(sim, flying = false, covered = false) {
      if (!open) return;
      if (covered || sim.ending || now() > until) { hide(); return; }
      const context = controlContext(sim, flying), holding = context === 'walk' && Boolean(sim.shopping?.held || sim.shopping?.eating);
      const key = context + '/' + device + '/' + holding;
      if (key === shown) return;
      shown = key;
      const rows = controlRows(context, readControlRows(document), device, holding);
      title.textContent = controlTitle(context);
      list.replaceChildren(...rows.flatMap(row => {
        const label = document.createElement('span'), cap = document.createElement('kbd');
        label.textContent = row.label; cap.textContent = row.key;
        return [label, cap];
      }));
      foot.textContent = (device === 'pad' ? 'D-pad ↓' : 'Z') + ' to close · Pause for every control';
      card.hidden = false;
    },
  };
}
