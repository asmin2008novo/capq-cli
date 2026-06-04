import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { addImages, collectImages, emptyQueue, loadQueue, nextQueued, saveQueue, summarize, updateStatus } from '../src/store.ts';

test('collectImages walks image files and ignores text', () => {
  const root = mkdtempSync(join(tmpdir(), 'capq-store-'));
  mkdirSync(join(root, 'nested'));
  writeFileSync(join(root, 'a.jpg'), 'x');
  writeFileSync(join(root, 'notes.txt'), 'x');
  writeFileSync(join(root, 'nested', 'b.png'), 'x');
  const files = collectImages([root]);
  assert.deepEqual(files.map((file) => file.slice(root.length)), ['/a.jpg', '/nested/b.png']);
  rmSync(root, { recursive: true, force: true });
});

test('addImages deduplicates paths and queues new jobs', () => {
  const queue = emptyQueue();
  const result = addImages(queue, ['/img/a.jpg', '/img/a.jpg', '/img/b.png'], '2024-01-01T00:00:00.000Z');
  assert.equal(result.added.length, 2);
  assert.equal(result.skipped.length, 1);
  assert.deepEqual(summarize(queue), { queued: 2, running: 0, done: 0, failed: 0 });
});

test('status changes update timestamps and errors', () => {
  const queue = emptyQueue();
  addImages(queue, ['/img/a.jpg'], '2024-01-01T00:00:00.000Z');
  const id = queue.jobs[0].id;
  assert.equal(nextQueued(queue)?.id, id);
  updateStatus(queue, id, 'failed', 'decode error', '2024-01-02T00:00:00.000Z');
  assert.equal(queue.jobs[0].error, 'decode error');
  updateStatus(queue, id, 'queued', undefined, '2024-01-03T00:00:00.000Z');
  assert.equal(queue.jobs[0].error, undefined);
});

test('saveQueue and loadQueue round trip', () => {
  const root = mkdtempSync(join(tmpdir(), 'capq-file-'));
  const file = join(root, 'nested', 'q.json');
  const queue = emptyQueue();
  addImages(queue, ['/img/a.jpg']);
  saveQueue(file, queue);
  assert.equal(loadQueue(file).jobs.length, 1);
  rmSync(root, { recursive: true, force: true });
});
