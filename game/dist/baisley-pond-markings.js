// Traced from NYC OTI's 2024 orthophoto, projected with the same origin as CSCL.
// Source: https://tiles.arcgis.com/tiles/yG5s3afENB5iO9fj/arcgis/rest/services/NYC_Orthos_2024/MapServer
// Zoom 20, columns 309362–309368 and rows 394386–394390, about 11 cm per pixel.
// Points describe visible paint, including its ends. CSCL still locates the road itself.
// Locality of the one-metre ground grid. Only street meshes touching this
// small patch need enough triangles to follow changes of grade within a stripe.
export function onPondTerrain(minX, minZ, maxX, maxZ) {
  return minX <= 18110 && maxX >= 17940 && minZ <= 5430 && maxZ >= 5270;
}

const turn = [18077.31, 5378.99];
const paintTraces = new Map([
  ['cscl:27927', [[17920.44, 5385.62], [17942.00, 5390.37], [17963.57, 5394.90], [17984.43, 5399.42]]],
  ['cscl:27929', [[18004.42, 5402.70], [18009.63, 5402.25], [18015.39, 5401.12], [18020.87, 5399.98],
    [18027.71, 5397.95], [18036.46, 5395.14], [18044.21, 5392.75], [18052.66, 5389.91], [18060.99, 5386.95],
    [18067.17, 5384.36], [18072.96, 5381.66], [18075.35, 5380.32], turn]],
  ['cscl:29233', [[18084.79, 5303.74], [18084.45, 5310.41], [18084.11, 5320.03], [18083.88, 5329.64],
    [18083.43, 5340.61], [18082.86, 5352.03], [18082.30, 5363.34], [18081.85, 5369.57], [18081.51, 5371.36],
    [18081.06, 5373.13], [18080.51, 5375.03], [18079.64, 5376.51], [18078.75, 5377.77], turn]],
  ['cscl:26842', []], // 153 Street has no centre stripe on this block.
]);

export const pondCrossing = {
  street: 'cscl:26842', junction: [17995.91, 5399.80],
  // Each bar has its own ends. The last bars shorten toward the rounded kerb.
  bars: [
    [17987.93, 5389.24, 17988.72, 5393.09], [17988.95, 5389.47, 17989.74, 5393.32],
    [17990.08, 5389.70, 17990.64, 5393.54], [17991.10, 5389.92, 17991.55, 5393.77],
    [17992.11, 5390.15, 17992.45, 5394.11], [17993.13, 5390.60, 17993.58, 5394.22],
    [17994.03, 5390.60, 17994.49, 5394.33], [17995.05, 5390.83, 17995.39, 5394.56],
    [17995.95, 5391.05, 17996.29, 5394.67], [17997.09, 5391.28, 17997.31, 5395.01],
    [17997.99, 5391.62, 17998.22, 5395.24], [17999.01, 5392.41, 17999.12, 5395.35],
    [18000.02, 5393.09, 18000.14, 5395.58],
  ],
  barWidth: .34, stop: [17990.13, 5387.26, 17993.41, 5388.06], stopWidth: .60,
};

export function observedPaint(road) {
  const points = paintTraces.get(road.id);
  if (!points) return null;
  // Object IDs can be reassigned after a source refresh. Anchor each record
  // to its physical block as well, including the block with no centre stripe.
  const anchor = points.length ? points[0] : pondCrossing.junction;
  return road.points.some(p => Math.hypot(p[0] - anchor[0], p[1] - anchor[1]) < 20) ? { ...road, points } : null;
}
