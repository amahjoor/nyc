// Core, the fictional maker of the player's phone: an apple eaten down to the
// core. The outline is this game's own artwork. It is a joke about the Big
// Apple and about a certain phone maker, and it shares no geometry with any
// real company's mark.
//
// Each outline is a start point and then cubic Bézier triples (two controls
// and an end), in a 200-unit square with y pointing down. The body and the
// stem wind one way and the two seeds the other, so a nonzero fill leaves the
// seeds as holes. assets/phone/core.svg is the same path as a file.
export const CORE_MARK = {
  body: [100,64,88,51,62,47,45,60,42.85,61.72,40.9,63.62,39.14,65.69,60.06,71.15,75.42,88.99,77.71,110.5,80,132,68.74,152.67,49.44,162.42,58.49,173.21,69.24,180,80,180,90,180,94,175,100,175,106,175,110,180,120,180,130.76,180,141.51,173.21,150.56,162.42,131.26,152.67,120,132,122.29,110.5,124.58,88.99,139.94,71.15,160.86,65.69,159.1,63.62,157.15,61.72,155,60,138,47,112,51,100,64],
  stem: [103.49,65.75,102.54,52.45,106.09,41.8,114.6,32.34,115.89,30.9,115.78,28.69,114.34,27.4,112.9,26.11,110.69,26.22,109.4,27.66,99.91,38.2,95.46,51.55,96.51,66.25,96.51,66.25,103.49,65.75,103.49,65.75],
  seeds: [
    [93,104,98,110,99,118,93,124,87,118,88,110,93,104],
    [107,112,112,118,113,126,107,132,101,126,102,118,107,112],
  ],
};
/** The ink's extent in the 200-unit square. */
export const CORE_MARK_BOX = { x: 39.14, y: 26.11, width: 121.72, height: 153.89 };

/** Trace one outline onto anything with moveTo, bezierCurveTo and closePath: a 2D canvas context, a Path2D or a three.js Shape. */
export function traceOutline(target, outline) {
  target.moveTo(outline[0], outline[1]);
  for (let i = 2; i < outline.length; i += 6) target.bezierCurveTo(outline[i], outline[i + 1], outline[i + 2], outline[i + 3], outline[i + 4], outline[i + 5]);
  target.closePath();
  return target;
}

/** Trace the whole mark as one path; fill it with the default (nonzero) rule. */
export function traceCoreMark(target) {
  for (const outline of [CORE_MARK.body, CORE_MARK.stem, ...CORE_MARK.seeds]) traceOutline(target, outline);
  return target;
}

/** The mark as the `d` of an SVG path. */
export function coreMarkPath() {
  const parts = [];
  traceCoreMark({
    moveTo: (x, y) => parts.push(`M${x},${y}`),
    bezierCurveTo: (...n) => parts.push(`C${n[0]},${n[1]} ${n[2]},${n[3]} ${n[4]},${n[5]}`),
    closePath: () => parts.push('Z'),
  });
  return parts.join(' ');
}
