import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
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
  assert.equal(parsed.version, '0.2.0');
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

test('dshdev init scaffolds Format 1 plugin and passes clinic, codemod, and score', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dshdev-init-'));
  try {
    const dryCap = captureIo();
    assert.equal(await runCli(['init', 'dsh-demo-sample', tmp, '--dry-run', '--json'], dryCap.io), 0);
    assert.equal(fs.existsSync(path.join(tmp, 'dsh-demo-sample')), false);

    const createCap = captureIo();
    assert.equal(await runCli(['init', 'dsh-demo-sample', tmp, '--json'], createCap.io), 0);
    const createdDir = path.join(tmp, 'dsh-demo-sample');
    assert.ok(fs.existsSync(path.join(createdDir, 'cordis.patch.yml')));
    assert.ok(fs.existsSync(path.join(createdDir, 'locale', 'zh.json')));

    const clinicCap = captureIo();
    assert.equal(await runCli(['clinic', createdDir, '--json'], clinicCap.io), 0);
    assert.equal(JSON.parse(clinicCap.stdout.join('\n')).ok, true);

    const codemodCap = captureIo();
    assert.equal(await runCli(['codemod', createdDir, '--json'], codemodCap.io), 0);
    assert.equal(JSON.parse(codemodCap.stdout.join('\n')).ok, true);

    const scoreCap = captureIo();
    assert.equal(await runCli(['score', createdDir, '--json'], scoreCap.io), 0);
    const scoreJson = JSON.parse(scoreCap.stdout.join('\n'));
    assert.equal(scoreJson.schema, 'dsh-mechanical-evidence/1');
    assert.ok(scoreJson.nonGoals.includes('no-aggregate-score'));
    assert.equal(scoreJson.facts.hasLocaleZh, true);
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
