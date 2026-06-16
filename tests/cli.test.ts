import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));

function run(args: string[]) {
  return spawnSync(process.execPath, ['--experimental-strip-types', cli, ...args], { encoding: 'utf8' });
}

test('add stores a queued job and list returns it', () => {
  const root = mkdtempSync(join(tmpdir(), 'capq-cli-'));
  writeFileSync(join(root, 'frame.png'), 'x');
  const store = join(root, 'q.json');
  assert.equal(run(['add', root, '--store', store]).status, 0);
  const listed = run(['list', '--store', store, '--json']);
  assert.equal(listed.status, 0);
  const payload = JSON.parse(listed.stdout) as { jobs: Array<{ status: string }> };
  assert.equal(payload.jobs.length, 1);
  assert.equal(payload.jobs[0].status, 'queued');
  rmSync(root, { recursive: true, force: true });
});

test('next moves the first queued job to running', () => {
  const root = mkdtempSync(join(tmpdir(), 'capq-next-'));
  writeFileSync(join(root, 'frame.jpg'), 'x');
  const store = join(root, 'q.json');
  run(['add', root, '--store', store]);
  const next = run(['next', '--store', store, '--json']);
  assert.equal(next.status, 0);
  assert.equal((JSON.parse(next.stdout) as { status: string }).status, 'running');
  rmSync(root, { recursive: true, force: true });
});
