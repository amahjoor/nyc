import {classics} from '../dist/classics.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {createHash} from 'node:crypto';

import {plateForBook} from '../dist/library-covers.js';
import {bindings,jackets,spines} from '../dist/library-shelves.js';
import {fittingSheets,librarySheet,sheetOffset} from '../dist/service-art.js';

const data=name=>readFileSync(new URL('../dist/assets/library/'+name+'.json',import.meta.url));
const catalog=JSON.parse(data('catalog'));

test('library editions contain the complete reading order and have verifiable provenance',()=>{
  const sections={washington:35,gatsby:11,innocence:34,time:14,alice:13,jekyll:10,holmes:12,douglass:15};
  assert.equal(catalog.dedication,'https://creativecommons.org/publicdomain/zero/1.0/');
  assert.equal(catalog.editions.length,Object.keys(sections).length);
  assert.equal(new Set(catalog.editions.map(e=>e.id)).size,catalog.editions.length);
  for(const edition of catalog.editions){
    const bytes=data(edition.id),book=JSON.parse(bytes);
    assert.match(edition.source,/^https:\/\/standardebooks\.org\/ebooks\//);
    assert.match(edition.sourceSha256,/^[0-9a-f]{64}$/);
    assert.equal(createHash('sha256').update(bytes).digest('hex'),edition.sha256);
    assert.equal(book.id,edition.id);
    assert.equal(book.chapters.length,sections[edition.id]);
    assert.equal(edition.chapters,book.chapters.length);
    let words=0;
    for(const ch of book.chapters){
      assert.ok(ch.title && ch.blocks.length);
      for(const [role,text] of ch.blocks){
        assert.ok(['paragraph','subhead','verse','quote','break'].includes(role));
        assert.ok(text.trim() || role==='break');
        assert.doesNotMatch(text,/<\/?(?:html|img|script|div|a |p>)|\ufffd/u);
        words+=text.match(/\S+/gu)?.length||0;
      }
    }
    assert.equal(words,edition.words);
    assert.ok(words>25000);
  }
});

test('prefaces, letters, epilogues, verse, subheadings and endnotes survive conversion',()=>{
  const read=id=>JSON.parse(data(id)).chapters;
  assert.deepEqual(read('innocence').filter(ch=>ch.part).map(ch=>ch.part),['Book I','Book II']);
  assert.equal(read('alice')[0].blocks[0][0],'verse');
  assert.equal(read('holmes')[0].blocks[0][0],'subhead');
  assert.match(read('douglass')[1].title,/Wendell Phillips/);
  assert.equal(read('time').at(-2).title,'Epilogue');
  assert.equal(read('time').at(-1).title,'Endnotes');
  assert.equal(read('douglass').at(-2).title,'Appendix');
});

test('physical cloth bindings and electronic editions use the same titles, plates and shelf order',()=>{
  assert.deepEqual(classics,catalog.editions.map(({id,title,author})=>({id,title,author})));
  assert.deepEqual(bindings,catalog.editions.map(({id,title})=>({id,title})));
  for(const {id} of bindings){
    const {svg}=plateForBook(id);
    assert.match(svg,/<path/);
    assert.doesNotMatch(svg,/var\(|currentColor/);
  }
  const print=readFileSync(fittingSheets[librarySheet-sheetOffset].url);
  assert.equal(print.toString('ascii',8,12),'WEBP');
  assert.equal(jackets.length,bindings.length);
  assert.equal(spines.length,64);
  const areas=[...jackets,...spines];
  for(const [i,[l,b,r,t]] of areas.entries()){
    assert.ok(l>0&&l<r&&r<1&&b>0&&b<t&&t<1);
    for(const [x,y,u,v] of areas.slice(i+1))assert.ok(x>r||y>t||u<l||v<b);
  }
});
