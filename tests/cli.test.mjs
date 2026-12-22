import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { runCli, LEGACY_MIGRATION_MAP } from '../src/cli.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const REPO_ROOT = path.resolve(__dirname, '..');

function captureIo() {
  const stdout = [];
  const stderr = [];
  return {
    stdout,
    stderr,
    io: {
      out: (s) => stdout.push(String(s)),
      err: (s) => stderr.push(String(s)),
    },
  };
}

test('dshdev --version prints package version', async () => {
  const cap = captureIo();
  const code = await runCli(['--version', '--json'], cap.io);
  assert.equal(code, 0);
  const parsed = JSON.parse(cap.stdout.join('\n'));
  assert.equal(parsed.name, 'dsh-plugin-devtools');
  assert.equal(parsed.version, '0.1.3');
});

test('dshdev migrations --json lists all 7 consolidated legacy packages', async () => {
  const cap = captureIo();
  const code = await runCli(['migrations', '--json'], cap.io);
  assert.equal(code, 0);
  const parsed = JSON.parse(cap.stdout.join('\n'));
  assert.equal(parsed.migrations.length, LEGACY_MIGRATION_MAP.length);
  assert.ok(parsed.migrations.some((m) => m.legacy === 'dsh-clinic'));
});

test('dshdev preflight flags missing dsh.bundle.patch on non-plugin repo', async () => {
  const cap = captureIo();
  const code = await runCli(['preflight', REPO_ROOT, '--json', '--dry-run'], cap.io);
  assert.equal(code, 1);
  const parsed = JSON.parse(cap.stdout.join('\n'));
  assert.equal(parsed.ok, false);
  assert.ok(parsed.findings.some((f) => f.code === 'BUNDLE_MISSING'));
});

test('dshdev reports not-yet-implemented subcommands with exit code 2', async () => {
  for (const cmd of ['init', 'clinic', 'score', 'codemod']) {
    const cap = captureIo();
    const code = await runCli([cmd, '--json'], cap.io);
    assert.equal(code, 2, cmd);
    const parsed = JSON.parse(cap.stdout.join('\n'));
    assert.equal(parsed.command, cmd);
    assert.equal(parsed.status, 'not-implemented');
  }
});
