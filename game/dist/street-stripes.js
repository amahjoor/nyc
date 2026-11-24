// Street paint follows the city's centreline geometry in local metres.
const keyOf = p => p[0] + ',' + p[1];
const unit = (x, z) => { const length = Math.hypot(x, z); return [x / length, z / length]; };
const direction = (a, b) => unit(b[0] - a[0], b[1] - a[1]);

export function atGradeStreet(line) {
  return line.roadwayType === 1 && line.fromLevel === 13 && line.toLevel === 13 && line.kind !== 'bridge' && line.kind !== 'tunnel';
}

/** Distinct arms incident on each mapped vertex, including narrow, unstriped side streets. */
export function streetArms(roads) {
  const nodes = new Map();
  function add(point, tx, tz, width) {
    const key = keyOf(point);
    if (!nodes.has(key)) nodes.set(key, []);
    const arms = nodes.get(key);
    const same = arms.find(arm => arm.tx * tx + arm.tz * tz > .99999);
    if (same) same.width = Math.max(same.width, width);
    else arms.push({ tx, tz, width });
  }
  for (const road of roads) {
    if (!(road.width > 0) || road.kind === 'bridge' || road.kind === 'tunnel' || road.roadwayType === 3 || road.roadwayType === 4) continue;
    // An unstriped service road or the ground end of a ramp can form a mouth.
    const flat = road.fromLevel === 13 && road.toLevel === 13;
    if (!flat && road.fromLevel !== 13 && road.toLevel !== 13) continue;
    for (let i = 1; i < road.points.length; i++) {
      const a = road.points[i - 1], b = road.points[i];
      if (a[0] === b[0] && a[1] === b[1]) continue;
      const [tx, tz] = direction(a, b);
      if (flat || (i === 1 && road.fromLevel === 13)) add(a, tx, tz, road.width);
      if (flat || (i === road.points.length - 1 && road.toLevel === 13)) add(b, -tx, -tz, road.width);
    }
  }
  return nodes;
}

function tangent(arms, along) {
  if (arms?.length !== 2) return along;
  const [a, b] = arms;
  // A near reversal is a kink in the source. Rounding it could fold the stripe.
  if (a.tx * b.tx + a.tz * b.tz > .94) return along;
  const [x, z] = unit(a.tx - b.tx, a.tz - b.tz);
  return x * along[0] + z * along[1] >= 0 ? [x, z] : [-x, -z];
}

function mouth(arms, tx, tz) {
  let distance = 0;
  for (const arm of arms) {
    const sine = Math.abs(tx * arm.tz - tz * arm.tx);
    // The opposing arm is the continuation across the junction. The crossing
    // arms determine the distance to their kerbs, including at skew junctions.
    if (sine < .01 || tx * arm.tx + tz * arm.tz < -.94) continue;
    distance = Math.max(distance, arm.width / (2 * Math.max(.35, sine)));
  }
  return distance;
}

function sampleSpan(a, b, start, end, frames) {
  const dx = b[0] - a[0], dz = b[1] - a[1], length = Math.hypot(dx, dz);
  const tx = dx / length, tz = dz / length;
  const straight = [start, end].every(([x, z]) => Math.abs(tx * z - tz * x) < 1e-6);
  // Both Bezier handles stay within 25 cm of the survey chord. The convex
  // hull then bounds the whole interpolant, even across widely spaced points.
  const handle = ([x, z]) => Math.min(length / 3, .25 / Math.max(1e-9, Math.abs(tx * z - tz * x)));
  const h0 = handle(start), h1 = handle(end);
  const x1 = start[0] * h0, z1 = start[1] * h0, x2 = dx - end[0] * h1, z2 = dz - end[1] * h1;
  const steps = Math.ceil(length / (straight ? 4 : 1.5));
  for (let i = frames.length ? 1 : 0; i <= steps; i++) {
    const t = i / steps, u = 1 - t;
    const x = a[0] + 3*u*u*t*x1 + 3*u*t*t*x2 + t*t*t*dx;
    const z = a[1] + 3*u*u*t*z1 + 3*u*t*t*z2 + t*t*t*dz;
    // Differentiate the cubic to keep the strip perpendicular to the curve.
    const [vx, vz] = straight ? [tx, tz] : unit(
      u*u*x1 + 2*u*t*(x2 - x1) + t*t*(dx - x2),
      u*u*z1 + 2*u*t*(z2 - z1) + t*t*(dz - z2));
    const prev = frames.at(-1);
    frames.push({ x, z, nx: -vz, nz: vx, s: prev ? prev.s + Math.hypot(x - prev.x, z - prev.z) : 0 });
  }
}

/** Split only at branches. An ordinary bend or a two-record continuation has a shared tangent. */
export function* stripePaths(road, nodes, surveyedJunction) {
  let frames = [], startTrim = 0;
  for (let i = 1; i < road.points.length; i++) {
    const a = road.points[i - 1], b = road.points[i];
    if (a[0] === b[0] && a[1] === b[1]) continue;
    const along = direction(a, b), first = nodes.get(keyOf(a)), last = nodes.get(keyOf(b));
    // A surveyed intersection polygon is clipped against its own outline.
    // Some T-junctions are labelled ordinary roadbed and need the arm widths.
    if (!frames.length && first?.length >= 3 && !surveyedJunction(...a)) startTrim = mouth(first, ...along);
    sampleSpan(a, b, tangent(first, along), tangent(last, along), frames);
    if (last?.length >= 3) {
      const endTrim = !surveyedJunction(...b) ? mouth(last, -along[0], -along[1]) : 0;
      yield { frames, from: startTrim, to: frames.at(-1).s - endTrim };
      frames = [];
      startTrim = 0;
    }
  }
  if (frames.length) yield { frames, from: startTrim, to: frames.at(-1).s };
}

// NYC DOT typical striping sheet TSC-1, local streets. Dimensions in metres.
export const STRIPE_WIDTH = 4 * .0254;
const DASH = 10 * .3048, PERIOD = 40 * .3048;

export function* stripeSections(a, b, from, to, dashed) {
  const low = Math.max(from, a.s), high = Math.min(to, b.s);
  if (high <= low) return;
  if (!dashed) { yield [low, high]; return; }
  // Measure phase along the whole curve, so a survey vertex may split a dash.
  for (let s = Math.floor(low / PERIOD) * PERIOD; s < high; s += PERIOD) {
    const end = Math.min(high, s + DASH);
    if (end > low) yield [Math.max(low, s), end];
  }
}

export function stripeEdge(a, b, s, offset) {
  const t = (s - a.s) / (b.s - a.s);
  const [nx, nz] = unit(a.nx + (b.nx - a.nx) * t, a.nz + (b.nz - a.nz) * t);
  const x = a.x + (b.x - a.x) * t, z = a.z + (b.z - a.z) * t;
  return [x + offset * nx, z + offset * nz];
}
