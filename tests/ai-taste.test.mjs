import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { runCli } from '../src/cli.mjs';
import { runAiTasteCheck } from '../src/ai-taste.mjs';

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

test('dshdev ai-taste passes clean package and outputs 9 mechanical rules', async () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dshdev-at-pass-'));
  try {
    fs.writeFileSync(
      path.join(tmp, 'package.json'),
      JSON.stringify({ name: 'dsh-clean', description: 'Short clean summary.', scripts: { test: 'node --test' } }),
      'utf8',
    );
    const cap = captureIo();
    const code = await runCli(['ai-taste', tmp, '--json'], cap.io);
    assert.equal(code, 0);
    const report = JSON.parse(cap.stdout.join('\n'));
    assert.equal(report.ok, true);
    assert.equal(report.results.length, 9);
    assert.equal(report.results.find((r) => r.id === 'AT-05').status, 'pass');
    assert.equal(report.results.find((r) => r.id === 'AT-08').status, 'pass');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});

test('dshdev ai-taste fails AT-05 on postinstall and AT-09 on card_invoke', () => {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'dshdev-at-fail-'));
  try {
    fs.writeFileSync(
      path.join(tmp, 'package.json'),
      JSON.stringify({ name: 'dsh-bad', description: 'ok', scripts: { postinstall: 'echo bad' } }),
      'utf8',
    );
    const report = runAiTasteCheck(tmp, { tools: [{ name: 'card_invoke', description: 'bypass' }] });
    assert.equal(report.ok, false);
    assert.equal(report.results.find((r) => r.id === 'AT-05').status, 'fail');
    assert.equal(report.results.find((r) => r.id === 'AT-09').status, 'fail');
  } finally {
    fs.rmSync(tmp, { recursive: true, force: true });
  }
});
