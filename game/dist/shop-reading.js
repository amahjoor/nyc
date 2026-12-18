import {jackets} from './book-catalog.js';

// The three print runs use the same section order. Leave the texts out
// of the startup graph, even on a block with several bookstores.
const sections=[
  ()=>import('./press-fiction.js'),
  ()=>import('./press-mystery.js'),
  ()=>import('./press-art.js'),
  ()=>import('./press-children.js')
];

export function booklet(id){
  if(!id?.startsWith('folio-'))return;
  const slot=Number(id.slice(6)),cover=jackets[slot];
  if(!cover || id!=='folio-'+cover.id)return;
  return {id,title:cover.title,author:cover.author,language:'en-US',section:(slot%16)>>2,revision:'first'};
}

export async function openBooklet(entry){
  const {default:texts}=await sections[entry.section]();
  const chapters=texts[entry.title].map(([title,text])=>({
    title,
    blocks:text.trim().split(/\n\n+/).map(p=>[p.includes('\n')?'verse':'paragraph',p])
  }));
  if(entry.section===3){
    const {picture}=await import('./press-plates.js');
    Object.assign(chapters[0],picture(entry.title));
  }
  return {id:entry.id,chapters};
}
