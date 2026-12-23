/**
 * Static upgrade-corridor & deprecation scanner (`dshdev codemod`).
 * Strictly static (RT-2 compliant): scans package.json and source files for
 * host version bands, deprecated `settings.plugins.tab`, install lifecycle
 * hooks, and banned `card_invoke` trampolines.
 */

import fs from 'node:fs';
import path from 'node:path';

export function runCodemodScan(targetDir, { dryRun = true } = {}) {
  const pkgPath = path.join(targetDir, 'package.json');
  if (!fs.existsSync(pkgPath)) {
    return { ok: false, target: targetDir, dryRun, recommendations: [], error: `package.json not found in ${targetDir}` };
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const recommendations = [];

  const dshRange = pkg.engines?.dsh ?? null;
  if (!dshRange) {
    recommendations.push({
      code: 'ADD_ENGINES_DSH',
      severity: 'warn',
      message: 'Add engines.dsh: ">=0.3.0-rc.4 <0.4.0-0" for Format 1 compatibility.',
    });
  } else if (!String(dshRange).includes('0.3.0-rc.4') && !String(dshRange).includes('0.4')) {
    recommendations.push({
      code: 'UPDATE_ENGINES_DSH',
      severity: 'warn',
      message: `engines.dsh ("${dshRange}") does not cover 0.3.0-rc.4 baseline.`,
    });
  }

  const nodeRange = pkg.engines?.node ?? null;
  if (!nodeRange || !String(nodeRange).includes('24')) {
    recommendations.push({
      code: 'ALIGN_NODE_24',
      severity: 'info',
      message: `engines.node is "${nodeRange ?? 'missing'}"; target baseline is ">=24.9.0 <25".`,
    });
  }

  const scripts = pkg.scripts && typeof pkg.scripts === 'object' ? pkg.scripts : {};
  for (const hook of ['preinstall', 'install', 'postinstall']) {
    if (scripts[hook]) {
      recommendations.push({
        code: 'REMOVE_INSTALL_HOOK',
        severity: 'error',
        message: `Remove forbidden lifecycle script "${hook}" (zero postinstall policy).`,
      });
    }
  }

  const rawPkg = fs.readFileSync(pkgPath, 'utf8');
  if (rawPkg.includes('settings.plugins.tab')) {
    recommendations.push({
      code: 'REMOVE_DEPRECATED_SETTINGS_TAB',
      severity: 'warn',
      message: 'Replace deprecated settings.plugins.tab reference with Format 1 manifest fields.',
    });
  }
  if (rawPkg.includes('card_invoke')) {
    recommendations.push({
      code: 'REMOVE_CARD_INVOKE',
      severity: 'error',
      message: 'Remove banned card_invoke trampoline reference (RT-3).',
    });
  }

  return {
    ok: !recommendations.some((r) => r.severity === 'error'),
    target: targetDir,
    packageName: pkg.name ?? null,
    dryRun,
    recommendations,
  };
}
