import test from 'node:test';
import assert from 'node:assert/strict';
import {facilityKind,KIND,unpackPlace} from '../dist/places.js';
import {roomStyle} from '../dist/interiors.js';

// Public signs can be puns. The same kitchen needs to load in local
// mode, in address searches and on the street, whatever the permit.
test('the trade on a bakery sign determines the kitchen for each branch',()=>{
  for(const [recorded,name,kind] of [
    ['bodega','BAKED BY MELISSA','bakery'],['american','INSOMNIA COOKIES','bakery'],
    ['icecream','CHIP CITY','bakery'],['coffee','PARIS BAGUETTE','bakery'],
    ['french','Paris Baguette','bakery'],['chinese','Fay Da Bakery','bakery'],
    ['grocery','GOLDEN STEAMER I','bakery'],['mexican','PANADERIA LA MIXTECA POBLANA','bakery'],
    ['bar','Liberty Bagels','bagels'],['bodega','TOMPKINS SQUARE BAGELS','bagels'],
    ['sandwiches','Broad Nosh Bagels','bagels'],['kosher',"Dunkin'",'donuts'],
    ['grocery','DOUGHNUT PLANT','donuts'],['coffee','RADIO BAKERY 3','bakery']
  ])for(const publicNames of [true,false]){
    const place=unpackPlace([3,2,KIND[recorded].index,name],'test',publicNames);
    assert.equal(place.kind,kind,name);
    assert.equal(place.group,KIND[kind].group);
    assert.equal(roomStyle(place),'bakery');
    assert.equal(facilityKind(place.kind,name),kind);
  }
});

test('concessions and ambiguous names retain their own service',()=>{
  for(const [kind,name] of [
    ['pizza',"Hank's Pizza / Harry's Bagels"],['bodega','BAGEL TOWN & DELI'],
    ['american','Sunset Park Diner & Donuts'],['mexican','San Jeronimo Restaurant & Bakery'],
    ['chinese','MEI LAI WAH WONTON NOODLE'],['caribbean','Island Bakery'],
    ['grocery','NY CAKE ACADEMY'],['salon','The Beauty Bakery'],
    ['icecream','Carvel / Cinnabon'],['school','Culinary Arts Bakery'],
  ])assert.equal(facilityKind(kind,name),kind,name);
  assert.equal(facilityKind('american','NAISNOW TEA & BAKERY'),'coffee');
});
