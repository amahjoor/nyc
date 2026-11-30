// NYC DOT Pedestrian Ramp Locations, surveyed 2018-09-07:
// https://data.cityofnewyork.us/resource/ufzp-rrqu.json?$where=rampid%20in%20(286289,286272)
// Width, curb reveal and landing length are inches. Slopes are percentages.
// Curb positions and inward normals below are snapped to the nearest 2022 sidewalk edge,
// 0.49 m and 0.69 m from the survey points, at the ends of the 2024 aerial crossing.
const surveys = [
  { id: 286289, x: 18001.978, z: 5395.471, nx: .691302, nz: -.722566, width: 56.6, lip: .6, grade: 6.4, cross: -1.2, landing: 33.9 },
  { id: 286272, x: 17986.847, z: 5392.417, nx: -.778050, nz: -.628203, width: 55.3, lip: .7, grade: 5.3, cross: -4.5, landing: 27.5 },
];

const inch = .0254;
const clamp = t => Math.min(1, Math.max(0, t));
const flare = .65, backBlend = 1.5;

export function sidewalkRamp(index, contains, kerbHeight) {
  for (const row of surveys) {
    const { x, z, nx, nz } = row;
    if (x < index.minX - 1 || x > index.maxX + 1 || z < index.minZ - 1 || z > index.maxZ + 1) continue;
    if (!contains(index, x + nx * .25, z + nz * .25) || contains(index, x - nx * .25, z - nz * .25)) continue;
    const lip = row.lip * inch, grade = row.grade / 100;
    // Both source run lengths are negative. Infer the run from the remaining
    // curb rise and grade, then blend beyond the recorded top landing.
    return { x, z, nx, nz, id: row.id, half: row.width * inch / 2, lip, grade,
      cross: row.cross / 100, run: (kerbHeight - lip) / grade, landing: row.landing * inch };
  }
  return null;
}

function profile(r, side, depth) {
  return clamp((r.half + flare - Math.abs(side)) / flare) * clamp((depth + .65) / .4)
    * clamp((r.run + r.landing + backBlend - depth) / backBlend);
}

function plane(r, side, depth, footY) {
  return footY + r.lip + r.cross * side + r.grade * Math.min(r.run, Math.max(0, depth));
}

// Both the visible triangles and the contact sampler use the absolute grade.
// Adding it to sloping terrain again would double the slope at the crossing.
export function rampDrop(r, x, z, heightAt, roadLift, walkLift) {
  const dx = x - r.x, dz = z - r.z;
  const side = -dx * r.nz + dz * r.nx, depth = dx * r.nx + dz * r.nz;
  const weight = profile(r, side, depth);
  if (!weight) return 0;
  const target = plane(r, side, depth, heightAt(r.x, r.z) + roadLift);
  return weight * (Math.max(.005, target - heightAt(x, z)) - walkLift);
}

// Split convex faces in ramp coordinates. Interpolate the original elevation
// at cuts so the unmodified parts still meet the surrounding sidewalk mesh.
function split(poly, axis, cut) {
  const low = [], high = [];
  let a = poly.at(-1);
  for (const b of poly) {
    const da = a[axis] - cut, db = b[axis] - cut;
    if ((da < 0 && db > 0) || (da > 0 && db < 0)) {
      const t = da / (da - db), p = a.map((v, i) => v + t * (b[i] - v));
      p[axis] = cut;
      low.push(p); high.push(p);
    }
    if (db <= 0) low.push(b);
    if (db >= 0) high.push(b);
    a = b;
  }
  return [low, high];
}

export function appendRampMesh(out, mesh, r, ground, roadLift, walkLift) {
  // Subdivide only the ramp and its transitions. This also cuts long, thin
  // survey triangles whose vertices may all lie outside the ramp.
  const footY = ground(r.x, r.z) + roadLift;
  const outer = r.half + flare, back = r.run + r.landing + backBlend;
  const sides = [-outer, -r.half, 0, r.half, outer];
  const depths = [-.65, -.25, 0, r.run / 2, r.run, r.run + r.landing, back];
  for (let i = 0; i < mesh.position.length; i += 9) {
    const normal = mesh.normal.slice(i, i + 3);
    // A curb face stores the distance along its edge per vertex, so each
    // vertex keeps its own material values and a cut interpolates them.
    const poly = [0, 3, 6].map(j => {
      const [x, y, z] = mesh.position.slice(i+j, i+j+3);
      const dx = x-r.x, dz = z-r.z;
      return [x, y, z, -dx*r.nz + dz*r.nx, dx*r.nx + dz*r.nz, ...mesh.extra.slice(i+j, i+j+3)];
    });
    function emit(vertices, fitted) {
      const positions = vertices.map(([x, y, z, side, depth, e0, e1, e2, originalLift]) => {
        if (fitted) {
          const bare = ground(x, z);
          const target = Math.max(bare + .005, plane(r, side, depth, footY));
          // Hold the buried foot of each vertical curb face in place.
          const aboveFoot = clamp((originalLift + .03) / (walkLift + .03));
          y += profile(r, side, depth) * aboveFoot * (target - (y - originalLift + walkLift));
        }
        return [x, y, z, e0, e1, e2];
      });
      for (let j = 2; j < positions.length; j++) {
        const a = positions[0], b = positions[j-1], c = positions[j];
        let n = normal;
        if (fitted && normal[1] > 0) {
          const ux=b[0]-a[0], uy=b[1]-a[1], uz=b[2]-a[2], vx=c[0]-a[0], vy=c[1]-a[1], vz=c[2]-a[2];
          const face = [uy*vz-uz*vy, uz*vx-ux*vz, ux*vy-uy*vx], len = Math.hypot(...face);
          if (len < 1e-10) continue;
          n = face.map(v => v * Math.sign(face[1]) / len);
        }
        for (const p of [a,b,c]) out.push(p[0], p[1], p[2], ...n, p[3], p[4], p[5]);
      }
    }
    if (poly.every(p => p[3] <= -outer) || poly.every(p => p[3] >= outer)
      || poly.every(p => p[4] <= -.65) || poly.every(p => p[4] >= back)) {
      emit(poly, false); continue;
    }
    for (const p of poly) p.push(p[1] - ground(p[0], p[2]));
    function bands(vertices, axis, cuts, inside) {
      let rest = vertices;
      for (const cut of cuts) {
        if (rest.length < 3) return;
        if (rest.every(p => p[axis] >= cut)) continue;
        const [lower, upper] = split(rest, axis, cut);
        if (lower.length >= 3) {
          if (cut === cuts[0]) emit(lower, false);
          else inside(lower);
        }
        rest = upper;
      }
      if (rest.length >= 3) emit(rest, false);
    }
    bands(poly, 3, sides, strip => bands(strip, 4, depths, patch => emit(patch, true)));
  }
}
