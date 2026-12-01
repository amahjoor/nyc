import {EnglishG2P} from './vendor/piper-g2p/src/en/index.js';

let english;
async function loadEnglish() {
  const [reader, {default:model}] = await Promise.all([
    EnglishG2P.create(),
    import('./assets/audio/voices/libritts-r.onnx.json', {with:{type:'json'}}),
  ]);
  return {reader, alphabet:model.phoneme_id_map};
}

// Preserve the original Piper pronunciations for recordings and compound street reactions.
// Only newly worded dialogue needs the English dictionary.
export async function pronunciationFor(text, phrases) {
  if (Object.hasOwn(phrases,text)) return phrases[text];
  const ids = [];
  for (const sentence of text.trim().split(/(?<=[.!?])\s+/u)) {
    if (Object.hasOwn(phrases,sentence)) {
      ids.push(...phrases[sentence]);
      continue;
    }
    english ??= loadEnglish().catch(error => { english = null; throw error; });
    const {reader, alphabet} = await english;
    const words = sentence.replace(/[‘’]/gu,"'").replace(/[“”]/gu,'"').replace(/[–—]/gu,', ');
    const {tokens} = reader.phonemize(words);
    const phones = [];
    for (const token of tokens) {
      for (const symbol of token) {
        const id = alphabet[symbol]?.[0];
        if (id > 2) phones.push(id,0);
      }
    }
    if (phones.length) ids.push(1,0,...phones,2);
  }
  return ids;
}
