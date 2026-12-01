// Single-threaded inference keeps speech off the rendering thread, including on
// hosts without cross-origin isolation.
import { env, InferenceSession, Tensor } from './vendor/onnx/ort.wasm.min.mjs';
import { pronunciationFor } from './voice-pronunciation.js';
import { sentenceCues, silentCues } from './speech-motion.js';
import model from './assets/audio/voices/libritts-r.onnx.json' with {type:'json'};

env.wasm.numThreads = 1;
env.wasm.wasmPaths = new URL('./vendor/onnx/', import.meta.url).href;
env.logLevel = 'error';
const base = new URL('./assets/audio/voices/', import.meta.url);
const symbols = Object.fromEntries(Object.entries(model.phoneme_id_map).map(([symbol, [id]]) => [id, symbol]));
const sampleRate = model.audio.sample_rate;
const engine = Promise.all([
  InferenceSession.create(new URL('libritts-r.onnx', base).href, {executionProviders: ['wasm']}),
  fetch(new URL('phonemes.json', base)).then(response => {
    if (!response.ok) throw new Error('Dialogue pronunciations unavailable');
    return response.json();
  }),
]);
engine.catch(() => self.postMessage({failed: true}));

function pcmForPlayback(raw) {
  let peak = 0;
  for (const v of raw) peak = Math.max(peak, Math.abs(v));
  if (!Number.isFinite(peak) || peak === 0) throw new Error('Empty speech');
  const threshold = peak * .008;
  let first = 0, last = raw.length;
  while (first < last && Math.abs(raw[first]) < threshold) first++;
  while (last > first && Math.abs(raw[last - 1]) < threshold) last--;
  const trimStart = Math.max(0, first - 180);
  const pcm = raw.slice(trimStart, Math.min(raw.length, last + 420));
  for (let i = 0; i < pcm.length; i++) {
    pcm[i] *= (.72 / peak) * Math.min(1, i / 32, (pcm.length - 1 - i) / 96);
  }
  return {pcm, trimStart};
}

const integer = (values, dims) => new Tensor('int64', BigInt64Array.from(values, BigInt), dims);

async function speak(session, phones, speaker) {
  const sentences = [];
  // Piper gives each sentence its own start and end token. Run them separately
  // so a two-sentence reaction has a natural pause before the second sentence.
  let start = 0;
  for (let end = 0; end < phones.length; end++) {
    if (phones[end] !== 2) continue;
    const ids = phones.slice(start, end + 1);
    const result = await session.run({
      input: integer(ids, [1, ids.length]),
      input_lengths: integer([ids.length], [1]),
      scales: new Tensor('float32', Float32Array.of(.333, 1, .333), [3]),
      sid: integer([speaker], [1]),
    });
    const raw = result.output.data;
    const {pcm, trimStart} = pcmForPlayback(raw);
    const pronunciation=ids.map(id => symbols[id]);
    let cues;
    if (result.phoneme_durations) {
      cues=sentenceCues(pronunciation,result.phoneme_durations.data,raw.length,trimStart,pcm.length,sampleRate);
    } else {
      // An earlier cached model can still supply audio during a game update.
      cues=silentCues(pronunciation);
      const scale=pcm.length*1000/sampleRate/cues.at(-2);
      for (let i=0;i<cues.length;i+=2) cues[i]=Math.round(cues[i]*scale);
    }
    sentences.push({pcm, cues});
    start = end + 1;
  }
  if (sentences.length === 1) return sentences[0];
  const pause = Math.round(.16 * sampleRate);
  const length = sentences.reduce((sum, sentence) => sum + sentence.pcm.length, pause * (sentences.length - 1));
  const samples = new Float32Array(length), cues = [];
  let offset = 0;
  for (const sentence of sentences) {
    if (offset) cues.push(Math.round(offset * 1000 / sampleRate), '-');
    const startMs = offset * 1000 / sampleRate;
    for (let i=0; i<sentence.cues.length; i+=2) cues.push(Math.round(startMs+sentence.cues[i]), sentence.cues[i+1]);
    samples.set(sentence.pcm, offset);
    offset += sentence.pcm.length + pause;
  }
  return {pcm:samples, cues};
}

let next = null, running = false;
self.onmessage = async ({data}) => {
  next = data;
  if (running) return;
  running = true;
  try {
    const [session, pronunciations] = await engine;
    while (next) {
      const {ticket, text, speaker, phones} = next;
      next = null;
      try {
        const ids = phones ?? await pronunciationFor(text, pronunciations);
        if (next) continue;
        const line = ids.length ? await speak(session, ids, speaker) : null;
        self.postMessage({ticket, ...line}, line ? [line.pcm.buffer] : []);
      } catch {
        // A line can fail to render while the model and its other voices remain usable.
        self.postMessage({ticket, pcm:null});
      }
    }
  } catch {
    self.postMessage({failed: true});
  } finally {
    running = false;
  }
};
