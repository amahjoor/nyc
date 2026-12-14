import test from 'node:test';
import assert from 'node:assert/strict';
import {menuFor} from '../dist/menu.js';
import {foodId,pantryItem} from '../dist/shopping.js';
import {recipeFor} from '../dist/recipes.js';

test('a salad bar keeps its own recipes, a sandwich deli keeps heroes and both load saved orders',()=>{
  const kind='sandwiches',base={kind,id:'test',x:25,z:11};
  for(const name of ['Sweetgreen','Just Salad','CHOPT Creative Salad','Urban Vegan Kitchen','Subway','Gardenia Deli']){
    const place={...base,name},menu=menuFor(place),items=menu.map(item=>item.name);
    const deli=name==='Gardenia Deli'||name==='Subway';
    assert.equal(items.includes('Turkey hero'),deli);
    assert.equal(items.includes('Greek salad'),!deli&&!name.includes('Vegan'));
    assert.equal(items.includes('Green juice'),!deli);
    assert.equal(new Set(items).size,items.length);
    for(const item of menu){
      assert.ok(recipeFor(item,kind)?.length,item.name);
      const id=foodId(place,item);
      assert.ok(id,item.name);
      assert.equal(pantryItem(id).name,item.name);
    }
  }
  assert.equal(pantryItem('meal-sandwiches-0').name,'Turkey hero');
  assert.equal(pantryItem('meal-sandwiches-9').name,'Iced tea');
  assert.equal(menuFor({...base,name:'Third Avenue',registeredName:'Just Salad'})[0].name,'Caesar salad');
});
