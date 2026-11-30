import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CORE_MARK, CORE_MARK_BOX, coreMarkPath, traceCoreMark } from '../dist/core-mark.js';

test('the Core mark file is the outline the game draws', () => {
  const svg = readFileSync(new URL('../dist/assets/phone/core.svg', import.meta.url), 'utf8');
  assert.equal(svg.match(/ d="([^"]+)"/)[1], coreMarkPath());
  // The phone's stylesheet carries the same outline inline, for its home key and its power-on screen.
  const css = readFileSync(new URL('../dist/phone.css', import.meta.url), 'utf8');
  assert.equal(css.match(/--core-mark:url\("data:image\/svg\+xml,[^"]* d='([^']+)'/)[1], coreMarkPath());
  assert.equal(css.split('var(--core-mark)').length - 1, 2);
  const calls = [];
  traceCoreMark({ moveTo: (...n) => calls.push(['M', n]), bezierCurveTo: (...n) => calls.push(['C', n]), closePath: () => calls.push(['Z']) });
  assert.equal(calls.filter(([op]) => op === 'M').length, 4, 'a body, a stem and two seeds');
  assert.equal(calls.filter(([op]) => op === 'Z').length, 4);
  // Every outline closes on its own start, and the ink stays inside the stated box.
  for (const outline of [CORE_MARK.body, CORE_MARK.stem, ...CORE_MARK.seeds]) {
    assert.equal((outline.length - 2) % 6, 0);
    assert.deepEqual(outline.slice(-2), outline.slice(0, 2));
    for (let i = 0; i < outline.length; i += 6) {
      assert.ok(outline[i] >= CORE_MARK_BOX.x - .01 && outline[i] <= CORE_MARK_BOX.x + CORE_MARK_BOX.width + .01);
      assert.ok(outline[i + 1] >= CORE_MARK_BOX.y - .01 && outline[i + 1] <= CORE_MARK_BOX.y + CORE_MARK_BOX.height + .01);
    }
  }
});

test('the handset carries the Core mark on its back, upright and unmirrored', async () => {
  const { createPhoneHand } = await import('../dist/phone-hand.js');
  const { Box3 } = await import('../dist/vendor/three.module.min.js');
  const hand = createPhoneHand(1, 2), mark = hand.group.getObjectByName('Core mark');
  assert.ok(mark, 'the mark is part of the handset');
  hand.group.updateMatrixWorld(true);
  const box = new Box3().setFromObject(mark);
  assert.ok(box.max.z < -.0047, 'behind the case, away from the display');
  assert.ok(box.min.x > -.038 && box.max.x < .038 && box.min.y > -.072 && box.max.y < .072, 'within the back of the case');
  assert.ok(Math.abs(box.max.y - box.min.y - .027) < 5e-4);
  // The stem leans to the drawing's right; from behind the case that is the model's -x. It is also the top.
  const position = mark.geometry.attributes.position;
  let top = 0;
  for (let i = 1; i < position.count; i++) if (position.getY(i) > position.getY(top)) top = i;
  assert.ok(position.getX(top) < -.001, 'the stem tip is at the top, on the far side as seen from the display');
});
