// Sign proportions are in canvas pixels so the same lettering can be read on
// a street rail, a hanging enamel board, or a small column identification plate.
const face = 'Helvetica, Arial, sans-serif';

export function routeBullet(ctx, route, x, y, diameter) {
  const radius = diameter / 2, express = /^[67F]X$/.test(route.name);
  ctx.fillStyle = '#' + route.color;
  ctx.beginPath();
  if (express) {
    ctx.moveTo(x, y - radius); ctx.lineTo(x + radius, y);
    ctx.lineTo(x, y + radius); ctx.lineTo(x - radius, y); ctx.closePath();
  } else ctx.arc(x, y, radius, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = /^[NQRW]$/.test(route.name) ? '#171819' : '#ffffff';
  ctx.font = 'bold ' + Math.round(diameter * .69) + 'px ' + face;
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(express ? route.name[0] : route.name, x, y + diameter * .035, diameter * .85);
}

export function paintSubwaySign(ctx, width, height, text, { routes = [], detail = '', exit = false, mosaic = false, cab = false } = {}) {
  ctx.fillStyle = mosaic ? '#314958' : '#111416';
  ctx.fillRect(0, 0, width, height);
  ctx.textBaseline = 'middle';
  if (cab) {
    if (routes[0]) routeBullet(ctx, routes[0], width / 2, height / 2, Math.min(width, height) * .94);
    return;
  }
  if (mosaic) {
    for (const [inset, color, thickness] of [[.014, '#c6c2a0', .04], [.07, '#55948c', .075], [.16, '#aab897', .026]]) {
      ctx.strokeStyle = color; ctx.lineWidth = thickness * height;
      ctx.strokeRect(height * inset, height * inset, width - 2 * height * inset, height * (1 - 2 * inset));
    }
    ctx.textAlign = 'center'; ctx.fillStyle = '#eee7cb'; ctx.font = 'bold ' + Math.round(height * .53) + 'px Georgia, serif';
    ctx.fillText(text.toUpperCase(), width / 2, height * .53, width - height * .7);
    // Carry the grout over the lettering so the name reads as inlaid ceramic.
    ctx.fillStyle = 'rgba(32,45,49,.22)';
    const tile = Math.max(4, Math.round(height / 21));
    for (let x = tile; x < width; x += tile) ctx.fillRect(x, 0, 1, height);
    for (let y = tile; y < height; y += tile) ctx.fillRect(0, y, width, 1);
    return;
  }
  const margin = Math.min(width * .055, height * .18), lineY = detail ? .40 : .55;
  ctx.fillStyle = '#e4e4df'; ctx.fillRect(0, height * .07, width, Math.max(1, height * .02));
  const rowBelow = routes.length && detail;
  const diameter = Math.min(height * (rowBelow ? .38 : .67), width * (rowBelow ? .62 : .43) / Math.max(1, routes.length) / 1.1);
  let left = margin;
  if (exit) {
    ctx.fillStyle = '#c42529'; ctx.fillRect(left, height * .17, height * 1.22, height * .72);
    ctx.textAlign = 'center'; ctx.fillStyle = 'white'; ctx.font = 'bold ' + Math.round(height * .52) + 'px ' + face;
    ctx.fillText('Exit', left + height * .61, height * .55);
    left += height * 1.40;
  }
  let bulletEnd = margin;
  for (const route of routes) {
    routeBullet(ctx, route, bulletEnd + diameter / 2, height * (rowBelow ? .77 : .55), diameter);
    bulletEnd += diameter * 1.10;
  }
  if (routes.length && !rowBelow) left = bulletEnd + margin * .4;
  ctx.fillStyle = '#fafaf6'; ctx.textAlign = 'left';
  ctx.font = 'bold ' + Math.round(height * (detail ? .48 : .60)) + 'px ' + face;
  ctx.fillText(text, left, height * lineY, Math.max(1, width - left - margin));
  if (detail) {
    const inset = routes.length ? bulletEnd + margin * .4 : left;
    ctx.font = 'bold ' + Math.round(height * .28) + 'px ' + face;
    ctx.fillText(detail, inset, height * .77, Math.max(1, width - inset - margin));
  }
}

