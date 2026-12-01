import {npcVoice} from './npc-voices.js';
import {dialogue} from './voice-lines.js';
import {pronunciationFor} from './voice-pronunciation.js';
import {silentCues} from './speech-motion.js';
import recorded from './assets/audio/voices/recorded-mouth.json' with {type:'json'};
import model from './assets/audio/voices/libritts-r.onnx.json' with {type:'json'};

const symbols=Object.fromEntries(Object.entries(model.phoneme_id_map).map(([symbol,[id]])=>[id,symbol]));

export async function silentDialogue(actor,text,phones) {
  const {voice,fallback,rate}=npcVoice(actor,0), line=typeof text==='number'?text:dialogue.indexOf(text);
  const cues=recorded['line'+line+'-'+voice] || recorded['line'+line+'-'+fallback];
  if (cues) return {cues,rate};
  if (typeof text!=='string' || !text.trim()) return;
  if (!Array.isArray(phones) || phones.length>2048 || phones[0]!==1 || phones.at(-1)!==2) {
    const {default:phrases}=await import('./assets/audio/voices/phonemes.json',{with:{type:'json'}});
    phones=await pronunciationFor(text,phrases);
  }
  return {cues:silentCues(phones.map(id=>symbols[id])),rate};
}
