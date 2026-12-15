import {execFileSync} from 'node:child_process';
import {mkdtempSync,unlinkSync,rmdirSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';

// Standalone WebP texture for the renderer's 4 × 4 shop print format.
export function printSheet(svg,side,name){
  const dir=mkdtempSync(join(tmpdir(),'retail-')),source=join(dir,'labels.svg');
  writeFileSync(source,svg+'</svg>');
  try{
    const png=execFileSync('rsvg-convert',['-w',String(side*2),source],{maxBuffer:8<<20,timeout:30000});
    const data=execFileSync('magick',['png:-','-resize',side+'x'+side,'-strip','-quality','91','webp:-'],{input:png,timeout:30000});
    writeFileSync(new URL('../dist/assets/' + name + '-prints.webp',import.meta.url),data);
  }finally{
    unlinkSync(source);
    rmdirSync(dir);
  }
}
