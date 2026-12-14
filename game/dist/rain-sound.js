// A wide bed of tiny splashes and lower, hollow impacts on a hard car roof.
// Scatter short impulses around a ring, folding their tails over the seam.
// Render once per audio context instead of scheduling a source per drop.
export function rainBuffer(context, roof = false) {
  const rate = roof ? 16000 : 22050;
  const n = Math.round(rate * (roof ? 5.83 : 4.71));
  const buffer = context.createBuffer(2, n, rate);
  const left = buffer.getChannelData(0), right = buffer.getChannelData(1);
  let seed = roof ? 7451 : 318;
  const rnd = () => (seed = Math.imul(seed, 1664525) + 1013904223 >>> 0) / 4294967296;
  const noise = new Float32Array(8192);
  for (let i = 0; i < noise.length; i++) noise[i] = rnd() * 2 - 1;
  const density = roof ? 152 : 800;
  for (let drops = n / rate * density; drops > 0; drops--) {
    const start = Math.floor(n * rnd());
    const pan = rnd(), size = rnd() ** 3;
    const amp = roof ? .037 + size * .21 : .041 + size * .078;
    const l = amp * Math.sqrt(1 - pan), r = amp * Math.sqrt(pan);
    const offset = Math.floor(noise.length * rnd());
    const hz = roof ? 495 + rnd() * 1090 - size * 210 : 1750 + rnd() * 4150;
    const w = 2 * Math.PI * hz / rate;
    const a = 2 * Math.cos(w), attack = Math.sin(w);
    let prev = 0, current = attack;
    const span = Math.ceil(rate * (roof ? .013 + size * .045 : .006 + size * .009));
    const decay = Math.exp(-5 / span);
    let envelope = 1;
    for (let i = 0, j = start; i < span; i++, j++) {
      if (j === n) j = 0;
      const splash = noise[(offset + i) & 8191];
      const sample = envelope * (roof ? .66 * current + .51 * splash : .26 * current + .88 * splash);
      left[j] += sample * l;
      right[j] += sample * r;
      const next = a * current - prev;
      prev = current;
      current = next;
      envelope *= decay;
    }
  }
  return buffer;
}
