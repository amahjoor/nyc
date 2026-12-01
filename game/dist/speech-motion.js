// A cue is the end time in milliseconds and the visible articulation up to that time.
// Channels are jaw opening, lip spreading, lip rounding, and lip contact (seal / lower-lip tuck).
const rest = [0, 0, 0, 0];
const shapes = {
  '-':rest, M:[0, 0, 0, .8], F:[.16, .08, 0, -.95], T:[.23, .12, 0, -.2],
  A:[.82, .28, 0, 0], a:[.5, .05, 0, 0], E:[.47, .72, 0, 0], I:[.18, .88, 0, 0],
  i:[.29, .46, 0, 0], O:[.57, 0, .8, 0], o:[.33, 0, .55, 0], U:[.24, 0, 1, 0],
  R:[.26, 0, .48, 0], S:[.16, .05, .48, 0], s:[.12, .46, 0, 0],
  L:[.29, .16, 0, 0], k:[.32, .04, 0, 0], h:[.35, .08, 0, 0],
};

const ipaGroups = {
  M:'mbpɱɓ', F:'fvʋ', T:'θð', A:'aɑæ', a:'ʌəɐɜɘ', E:'eɛε', I:'ij', i:'ɪɨᵻ',
  O:'oɔɒ', o:'ʊɵ', U:'uwʍʉy', R:'ɹrɚɻ', S:'ʃʒɕʑ', s:'sz', L:'lɫntdɾ',
  k:'kɡgŋ', h:'hʔ', '-':'!?.,:;()',
};
const ipaShape = new Map(Object.entries(ipaGroups).flatMap(([shape, symbols]) => [...symbols].map(s => [s,shape])));

function append(cues, end, shape) {
  if (end <= (cues.at(-2) ?? 0)) return;
  if (cues.at(-1) === shape) cues[cues.length-2] = end;
  else cues.push(end, shape);
}

// Median articulation lengths from the eight full recorded dialogue banks.
// These supply pacing for text-only conversations when city sound is muted.
const typicalMs={h:80,E:81,I:76,A:80,U:60,s:100,i:40,L:60,k:80,O:93,M:60,a:40,o:40,R:60,T:50,F:70,S:130};
export function silentCues(symbols) {
  const cues=[];
  let end=0, stress=1;
  for (const symbol of symbols) {
    if (symbol==='ˈ' || symbol==='ˌ') {stress=symbol==='ˈ'?1.25:1.12; continue;}
    if (symbol==='ː' && cues.length) {append(cues,end+=40,cues.at(-1));continue;}
    const shape=ipaShape.get(symbol);
    if (!shape) continue;
    if (shape==='-') {append(cues,end+=/[.!?]/.test(symbol)?185:95,'-');continue;}
    const vowel='AEIaOiUo'.includes(shape);
    append(cues,end+=Math.round(typicalMs[shape]*(vowel?stress:1)),shape);
    if (vowel) stress=1;
  }
  return cues;
}

// The synthesizer's alignment includes stress marks and interleaved blank tokens.
// Share those frames with the adjacent phones. Keep acoustic pauses as rest.
export function sentenceCues(symbols, durations, rawLength, trimStart, keptLength, sampleRate) {
  const total = durations.reduce((sum, n) => sum + n, 0);
  if (!(total > 0)) return [];
  const scale = rawLength / total * 1000 / sampleRate, trim = trimStart * 1000 / sampleRate;
  const length = keptLength * 1000 / sampleRate, cues = [];
  const time = frame => Math.round(Math.max(0, Math.min(length, frame*scale - trim)));
  let frame = 0, last;
  for (let i=0; i<symbols.length; i++) {
    const start = frame, symbol = symbols[i];
    frame += durations[i];
    if (frame === start) continue;
    const shape = symbol === ' ' && durations[i]*scale >= 70 ? '-' : ipaShape.get(symbol);
    if (!shape) {
      if ((symbol === 'ː' || symbol === 'ˑ') && last) last.end = frame;
      continue;
    }
    if (last) append(cues, time((last.end + start)/2), last.shape);
    else append(cues, time(start), '-');
    last = {end:frame, shape};
  }
  if (last) append(cues, time(last.end), last.shape);
  append(cues, Math.round(length), '-');
  return cues;
}

// A short anticipatory blend at a phone boundary keeps the lips moving continuously,
// while the central part of even a short consonant still reaches its contact pose.
export function mouthPoseAt(cues, seconds) {
  const ms = seconds * 1000;
  if (!cues?.length || !(ms >= 0 && ms < cues.at(-2))) return rest;
  let lo = 0, hi = cues.length / 2 - 1;
  while (lo < hi) {
    const mid = (lo + hi) >>> 1;
    if (ms < cues[mid*2]) hi = mid; else lo = mid+1;
  }
  const i = lo*2, end = cues[i], start = i ? cues[i-2] : 0, duration = end-start;
  const here = shapes[cues[i+1]];
  let a, b, t;
  const incoming = Math.min(32, duration * .32), outgoing = Math.min(48, duration * .43);
  if (ms < start + incoming) {
    const before = i ? Math.min(48, (start-(cues[i-4] ?? 0))*.43) : 0;
    a = i ? shapes[cues[i-1]] : rest; b = here;
    t = (ms-start+before)/(before+incoming);
  } else if (ms > end - outgoing) {
    const after = i+2 < cues.length ? Math.min(32,(cues[i+2]-end)*.32) : 0;
    a = here; b = shapes[cues[i+3]] || rest;
    t = (ms-end+outgoing)/(outgoing+after);
  } else return here;
  t = t*t*(3-2*t);
  return a.map((v, j) => v + (b[j]-v)*t);
}
