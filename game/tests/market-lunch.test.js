import test from 'node:test';
import assert from 'node:assert/strict';
import {menuFor,legacyDish,carriedOrder} from '../dist/menu.js';
import {provisionStyle} from '../dist/market-lunch.js';

test('eight provision counters offer different prepared orders without renumbering earlier saves',()=>{
  const cases={
    butcher:['Florence Prime','Prime meats','Pinos','Farmstand'],
    fishmarket:['Ocean Fish','Greenpoint Wholesale','Xin Wan Da','Carlos Fish Market']
  };
  for(const [kind,titles] of Object.entries(cases)){
    const all=menuFor({kind});
    assert.equal(all.length,new Set(all.map(m=>m.name)).size);
    for(const index of [0,1,2])assert.deepEqual(all[index],legacyDish(kind,String(index)));
    const profiles=new Set(),specials=new Set();
    for(const name of titles){
      const place={name,kind,x:10,z:18,id:kind+name};
      const board=menuFor(place);
      profiles.add(provisionStyle(place));
      specials.add(board[0].name);
      for(const item of board){
        assert.deepEqual(item,all.find(m=>m.name===item.name));
        assert.ok(item.price>0 && carriedOrder(item)===(item.effect==='meal'?'tray':'cup'));
      }
      assert.equal(board.filter(m=>m.effect==='meal').length,3);
      assert.equal(board.filter(m=>m.effect==='pep').length,1);
      assert.deepEqual(menuFor(place),board);
    }
    assert.equal(profiles.size,4);
    assert.equal(specials.size,4);
  }
});
