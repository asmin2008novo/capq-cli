import test from 'node:test';
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const cli = fileURLToPath(new URL('../src/cli.ts', import.meta.url));

test('unknown job status is rejected', () => {
  const root = mkdtempSync(join(tmpdir(), 'capq-status-'));
  const store = join(root, 'q.json');
  const result = spawnSync(process.execPath, ['--experimental-strip-types', cli, 'status', 'missing', 'bogus', '--store', store], { encoding: 'utf8' });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /unknown status/);
  rmSync(root, { recursive: true, force: true });
});
