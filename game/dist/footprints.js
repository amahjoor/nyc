// One 24 m grid for the surveyed outlines. Address fitting, sight, sound
// and contact must agree on the very same building at an open doorway.
export const FOOTPRINT_CELL = 24;

// Two signed 16-bit cell coordinates cover over 1,500 km at city scale.
// Preserve distinct keys for out-of-region queries and custom tiny cells.
function key(x, z) {
  return x>=-32768 && x<32768 && z>=-32768 && z<32768 ? x*65536+z : x+','+z;
}

export function pointInPolygon(x, z, polygon) {
  let inside = false;
  for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
    const a = polygon[i], b = polygon[j];
    if ((a[1] > z) !== (b[1] > z) && x < (b[0] - a[0]) * (z - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
  }
  return inside;
}

export function inFootprint(building, x, z) {
  if (!pointInPolygon(x, z, building.polygon)) return false;
  if (building.holes) for (const hole of building.holes) if (pointInPolygon(x, z, hole)) return false;
  return true;
}

/** Index building outlines ({ id, polygon, holes }) for point and area queries. */
export function indexFootprints(buildings = [], size = FOOTPRINT_CELL) {
  if (!(size > 0 && Number.isFinite(size))) throw new RangeError('Invalid building grid size');
  const grid = new Map();
  for (const building of buildings) {
    const ring = building.polygon;
    if (!Array.isArray(ring) || ring.length < 3) continue;
    let minX = Infinity, maxX = -Infinity, minZ = Infinity, maxZ = -Infinity;
    for (let i = 0; i < ring.length; ++i) {
      const x = ring[i][0], z = ring[i][1];
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (z < minZ) minZ = z;
      if (z > maxZ) maxZ = z;
    }
    if (!Number.isFinite(minX+minZ+maxX+maxZ)) continue;
    const bounds = {building,minX,minZ,maxX,maxZ};
    const x0 = Math.floor(minX/size), x1 = Math.floor(maxX/size);
    const z0 = Math.floor(minZ/size), z1 = Math.floor(maxZ/size);
    for (let gx=x0; gx<=x1; gx++) for (let gz=z0; gz<=z1; gz++) {
      const id = key(gx,gz), row = grid.get(id);
      if (row) row.push(bounds);
      else grid.set(id,[bounds]);
    }
  }
  // Entries inside a cell stay in survey order, including overhangs.
  const cell = (gx,gz) => grid.get(key(gx,gz));
  return {
    count: buildings.length,
    size,
    cell,
    // Decoded lots are immutable. A replacement lot, a moved boundary
    // or a different tie order in even one cell invalidates the block.
    unchanged(previous, x, z, radius) {
      if (previous?.size !== size) return false;
      const x0 = Math.floor((x-radius)/size), x1 = Math.floor((x+radius)/size);
      const z0 = Math.floor((z-radius)/size), z1 = Math.floor((z+radius)/size);
      for (let gx=x0; gx<=x1; gx++) for (let gz=z0; gz<=z1; gz++) {
        const next=cell(gx,gz), old=previous.cell(gx,gz);
        if (old === next) continue;
        if (old?.length !== next?.length) return false;
        for (let i=0; i<next.length; i++) if (old[i].building !== next[i].building) return false;
      }
      return true;
    },
    near(x, z, radius) {
      const found = new Set();
      const x0 = Math.floor((x-radius)/size), x1 = Math.floor((x+radius)/size);
      const z0 = Math.floor((z-radius)/size), z1 = Math.floor((z+radius)/size);
      for (let gx=x0; gx<=x1; gx++) for (let gz=z0; gz<=z1; gz++) {
        const row = cell(gx,gz);
        if (row) for (const entry of row) found.add(entry.building);
      }
      return found;
    },
    /** The first building whose outline holds the point, if any. */
    at(x, z) {
      const row = cell(Math.floor(x/size), Math.floor(z/size));
      if (row) for (const b of row) {
        if (x>=b.minX && x<=b.maxX && z>=b.minZ && z<=b.maxZ && inFootprint(b.building,x,z)) return b.building;
      }
      return null;
    },
  };
}
