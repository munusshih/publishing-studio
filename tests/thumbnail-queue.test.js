import test from 'node:test';
import assert from 'node:assert/strict';
import { queueThumbnail } from '../src/lib/thumbnail-queue.js';

test('scrolling skips transient posters and bounds concurrent thumbnail jobs', async (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] });
  const started = [];
  const active = new Map();
  const queue = (id) =>
    queueThumbnail(async () => {
      started.push(id);
      await new Promise((resolve) => active.set(id, resolve));
      active.delete(id);
    });
  const transient = queue(1);
  queue(2);
  queue(3);
  const outside = queue(4);
  queue(5);
  t.mock.timers.tick(60);
  transient();
  assert.deepEqual(started, []);
  t.mock.timers.tick(100);
  assert.deepEqual(started, [2, 3]);
  outside();
  active.get(2)();
  await new Promise(setImmediate);
  assert.deepEqual(started, [2, 3, 5]);
  for (const finish of active.values()) finish();
  await new Promise(setImmediate);
  assert.equal(active.size, 0);
});
