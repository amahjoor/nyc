import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {bookIndex,chapterName} from '../dist/library-pages.js';

const read=id=>JSON.parse(readFileSync(new URL('../dist/assets/library/'+id+'.json',import.meta.url)));

test('library bookmarks use character offsets across every section and remain ordered',()=>{
  for(const {id} of read('catalog').editions){
    const book=read(id),index=bookIndex(book);
    let last=0;
    for(const [chapter,section] of book.chapters.entries()){
      for(const [block,[,value]] of section.blocks.entries()){
        for(const offset of [0,Math.max(0,value.length-1)]){
          const anchor={chapter,block,offset,opening:false};
          assert.deepEqual(index.locate(JSON.parse(JSON.stringify(anchor))),anchor);
          const percent=index.progress(anchor);
          assert.ok(percent>=last && percent<100);
          last=percent;
        }
      }
    }
    assert.equal(last,99);
  }
});

test('large type can separate a heading and its first sentence, invalid saves fall back to a safe location',()=>{
  const index=bookIndex(read('holmes'));
  const first={chapter:0,block:0,offset:0,opening:true};
  assert.deepEqual(index.locate(),first);
  assert.deepEqual(index.locate({block:-2,chapter:999,offset:.4}),first);
  assert.deepEqual(index.locate({...first,opening:false}),{...first,opening:false});
  assert.deepEqual(index.locate({chapter:2,block:1,offset:Infinity}),{chapter:2,block:1,offset:0,opening:false});
  assert.equal(index.progress(first),0);
  assert.equal(chapterName({title:'XXXIV'}),'Chapter XXXIV');
  assert.equal(chapterName({title:'The Boscombe Valley Mystery'}),'The Boscombe Valley Mystery');
});
