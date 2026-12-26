import test from 'node:test';
import assert from 'node:assert/strict';
import { textMap, selectionRects, offsetAt } from '../src/lib/canvas-text.js';

function context() {
  return {
    canvas: { width: 2160, height: 2700 },
    font: '100px serif',
    textAlign: 'center',
    getTransform: () => ({ a: 2, d: 2, e: 1080, f: 650 }),
    measureText: (s) => ({ width: s.length * 50 }),
  };
}

test('Caret follows wrapped lines, scaled canvas and UTF-16 grapheme offsets', () => {
  const editor = textMap('title', 'New day\n台🇹🇼灣');
  const ctx = context();
  editor.record(ctx, 'New', 0, 0);
  editor.record(ctx, 'day', 0, 100);
  editor.record(ctx, '台🇹🇼灣', 0, 200);
  const { lines } = editor;
  assert.deepEqual(
    lines.map((l) => l.start),
    [0, 4, 8],
  );
  assert.deepEqual(
    lines[2].stops.map((s) => s.i),
    [8, 9, 13, 14],
  );
  assert.equal(offsetAt(lines, 515, 425), 5);
  assert.equal(offsetAt(lines, 600, 525), 13);
  assert.equal(offsetAt(lines, 1080, 700), null);
  assert.equal(offsetAt(lines, 1080, 700, true), 14);
  assert.deepEqual(
    selectionRects(lines, 5, 9).map((r) => r.width),
    [100, 50],
  );
  assert.equal(selectionRects(lines, 13, 13)[0].left, 640);
});

test('Split headlines have one caret per visible line and repeated words honor the click', () => {
  const editor = textMap('card0', 'GO\nGO');
  const ctx = context();
  editor.record(ctx, 'GO', 0, 0, [0, 650], 0);
  editor.record(ctx, 'GO', 0, 0, [650, 750], 0);
  editor.record(ctx, 'GO', 0, 100, [750, 1200], 3);
  editor.record(ctx, 'GO', 0, 500, undefined, 0);
  const { lines } = editor;
  assert.equal(lines.length, 3);
  assert.equal(lines[0].height, 94);
  assert.equal(offsetAt(lines, 540, 425), 4);
  assert.equal(selectionRects(lines, 1, 1, { x: 540, y: 825 })[0].top, 778);
});
