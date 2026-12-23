/**
 * Zero-dependency author-side AI Taste mechanical checker (AT-01..AT-09) for `dshdev`.
 *
 * Non-goals (strict architectural boundary):
 * - No aggregate score
 * - No ranking
 * - No security certification
 * - No Compatum/1 breaking changes
 */

import fs from 'node:fs';
import path from 'node:path';

const WIRE_SAFE_TOOL_RE = /^[a-z][a-z0-9_-]{1,63}$/;
const FORBIDDEN_SCRIPTS = ['preinstall', 'install', 'postinstall'];
const FORBIDDEN_TOOLS = new Set(['card_invoke']);

function estimateTokens(value) {
  const text = typeof value === 'string' ? value : JSON.stringify(value ?? '');
  return Math.ceil(Buffer.byteLength(text, 'utf8') / 4);
}

export function runAiTasteCheck(targetDir, { tools = null, hcbObserved = null } = {}) {
  const pkgPath = path.join(targetDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return {
      schema: 'dsh-ai-taste-report/1',
      target: targetDir,
      packageName: null,
      ok: false,
      results: [
        {
          id: 'AT-00',
          name: 'package-json-present',
          severity: 'error',
          status: 'fail',
          message: `package.json not found in ${targetDir}`,
        },
      ],
    };
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const results = [];

  // AT-01: persistent tool count <= 8
  if (!Array.isArray(tools)) {
    results.push({ id: 'AT-01', name: 'bounded-persistent-tool-count', severity: 'warn', status: 'not-run', message: 'No tool manifest supplied; skipped honestly.' });
  } else {
    results.push({
      id: 'AT-01',
      name: 'bounded-persistent-tool-count',
      severity: 'warn',
      status: tools.length <= 8 ? 'pass' : 'warn',
      message: `Tool count ${tools.length} (threshold <= 8).`,
    });
  }

  // AT-02: estimated tool schema tokens <= 2400
  if (!Array.isArray(tools)) {
    results.push({ id: 'AT-02', name: 'bounded-tool-schema-tokens', severity: 'warn', status: 'not-run', message: 'No tool manifest supplied; skipped honestly.' });
  } else {
    const tokens = tools.reduce((sum, t) => sum + estimateTokens(t), 0);
    results.push({
      id: 'AT-02',
      name: 'bounded-tool-schema-tokens',
      severity: 'warn',
      status: tokens <= 2400 ? 'pass' : 'warn',
      message: `Estimated tool schema tokens ${tokens} (threshold <= 2400).`,
    });
  }

  // AT-03: wire-safe tool names
  if (!Array.isArray(tools)) {
    results.push({ id: 'AT-03', name: 'wire-safe-tool-names', severity: 'error', status: 'not-run', message: 'No tool manifest supplied; skipped honestly.' });
  } else {
    const bad = tools.map((t) => String(t?.name ?? '')).filter((n) => !WIRE_SAFE_TOOL_RE.test(n));
    results.push({
      id: 'AT-03',
      name: 'wire-safe-tool-names',
      severity: 'error',
      status: bad.length === 0 ? 'pass' : 'fail',
      message: bad.length === 0 ? 'All tool names are wire-safe.' : `Invalid tool name(s): ${bad.join(', ')}`,
    });
  }

  // AT-04: structured error contract
  results.push({
    id: 'AT-04',
    name: 'structured-error-contract',
    severity: 'warn',
    status: Array.isArray(tools) ? 'unverified' : 'not-run',
    message: Array.isArray(tools)
      ? 'Verify tool errors return {code, message, nextStep}.'
      : 'No tool manifest supplied; skipped honestly.',
  });

  // AT-05: zero install lifecycle scripts
  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  const badHooks = FORBIDDEN_SCRIPTS.filter((h) => Boolean(scripts[h]));
  results.push({
    id: 'AT-05',
    name: 'zero-install-lifecycle-scripts',
    severity: 'error',
    status: badHooks.length === 0 ? 'pass' : 'fail',
    message: badHooks.length === 0 ? 'Zero preinstall/install/postinstall scripts.' : `Forbidden script(s): ${badHooks.join(', ')}`,
  });

  // AT-06: prefix-cache stability (LEV-6)
  results.push({
    id: 'AT-06',
    name: 'prefix-cache-byte-stability',
    severity: 'warn',
    status: 'not-run',
    message: 'Requires >=2 runtime prompt snapshots (LEV-6); skipped honestly in static mode.',
  });

  // AT-07: Compatum/1 vs hcb.observed consistency
  if (!hcbObserved || typeof hcbObserved !== 'object') {
    results.push({
      id: 'AT-07',
      name: 'compatum-vs-hcb-observed-consistency',
      severity: 'warn',
      status: 'not-run',
      message: 'No hcb.observed entry supplied; skipped honestly.',
    });
  } else {
    const caps = new Set(Array.isArray(pkg.dsh?.capabilities) ? pkg.dsh.capabilities : []);
    const imports = Array.isArray(hcbObserved.staticImports) ? hcbObserved.staticImports : [];
    const mismatch = imports.includes('node:child_process') && !caps.has('process:exec') && !caps.has('tools:register');
    results.push({
      id: 'AT-07',
      name: 'compatum-vs-hcb-observed-consistency',
      severity: 'warn',
      status: mismatch ? 'warn' : 'pass',
      message: mismatch
        ? 'Observed node:child_process import without process:exec/tools:register declaration.'
        : 'Declared capabilities consistent with hcb.observed.staticImports.',
    });
  }

  // AT-08: concise discovery summary <= 280 chars
  const desc = typeof pkg.description === 'string' ? pkg.description.trim() : '';
  results.push({
    id: 'AT-08',
    name: 'concise-discovery-summary',
    severity: 'info',
    status: desc.length > 0 && desc.length <= 280 ? 'pass' : 'warn',
    message: desc.length === 0 ? 'Empty package.json description.' : `Description length ${desc.length} (recommended <= 280).`,
  });

  // AT-09: no unguarded card_invoke trampoline
  if (!Array.isArray(tools)) {
    results.push({ id: 'AT-09', name: 'no-unguarded-card-invoke-trampoline', severity: 'error', status: 'not-run', message: 'No tool manifest supplied; skipped honestly.' });
  } else {
    const banned = tools.map((t) => String(t?.name ?? '')).filter((n) => FORBIDDEN_TOOLS.has(n));
    results.push({
      id: 'AT-09',
      name: 'no-unguarded-card-invoke-trampoline',
      severity: 'error',
      status: banned.length === 0 ? 'pass' : 'fail',
      message: banned.length === 0 ? 'No forbidden card_invoke trampoline detected.' : `Banned tool name(s): ${banned.join(', ')}`,
    });
  }

  return {
    schema: 'dsh-ai-taste-report/1',
    target: targetDir,
    packageName: typeof pkg.name === 'string' ? pkg.name : null,
    ok: !results.some((r) => r.status === 'fail'),
    nonGoals: ['no-aggregate-score', 'no-ranking', 'no-security-certification'],
    results,
  };
}
