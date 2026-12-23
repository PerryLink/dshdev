/**
 * Static contract diagnostics (`dshdev clinic`) and neutral mechanical evidence
 * matrix (`dshdev score` — strictly zero aggregate score, zero ranking, zero
 * security certification).
 */

import fs from 'node:fs';
import path from 'node:path';
import { runAiTasteCheck } from './ai-taste.mjs';
import { runCodemodScan } from './codemod.mjs';

export function runClinic(targetDir, { dryRun = true } = {}) {
  const pkgPath = path.join(targetDir, 'package.json');
  const checks = [];
  if (!fs.existsSync(pkgPath)) {
    return {
      ok: false,
      target: targetDir,
      dryRun,
      checks: [{ id: 'CLINIC-PKG', status: 'fail', message: `package.json missing in ${targetDir}` }],
    };
  }

  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  const patchRel = pkg.dsh?.bundle?.patch;
  if (patchRel) {
    const patchFull = path.resolve(targetDir, patchRel);
    checks.push({
      id: 'CLINIC-BUNDLE-PATCH',
      status: fs.existsSync(patchFull) ? 'pass' : 'fail',
      message: fs.existsSync(patchFull) ? `Bundle patch exists at ${patchRel}` : `Bundle patch missing at ${patchRel}`,
    });
  } else {
    checks.push({ id: 'CLINIC-BUNDLE-PATCH', status: 'warn', message: 'No dsh.bundle.patch declared (non-bundle package or CLI).' });
  }

  const aiTaste = runAiTasteCheck(targetDir);
  const codemod = runCodemodScan(targetDir, { dryRun });

  checks.push({
    id: 'CLINIC-AI-TASTE',
    status: aiTaste.ok ? 'pass' : 'fail',
    message: aiTaste.ok ? 'AT-01..AT-09 mechanical check passed.' : 'AT-01..AT-09 mechanical check reported error(s).',
  });
  checks.push({
    id: 'CLINIC-CODEMOD',
    status: codemod.ok ? 'pass' : 'fail',
    message: `${codemod.recommendations.length} upgrade-corridor note(s).`,
  });

  return {
    ok: !checks.some((c) => c.status === 'fail'),
    target: targetDir,
    packageName: pkg.name ?? null,
    dryRun,
    checks,
  };
}

export function runEvidenceMatrix(targetDir) {
  const clinic = runClinic(targetDir, { dryRun: true });
  const hasLocaleZh = fs.existsSync(path.join(targetDir, 'locale', 'zh.json'));
  const hasGitattributes = fs.existsSync(path.join(targetDir, '.gitattributes'));
  const hasReadme = fs.existsSync(path.join(targetDir, 'README.md'));
  const hasLicense = fs.existsSync(path.join(targetDir, 'LICENSE'));

  return {
    schema: 'dsh-mechanical-evidence/1',
    target: targetDir,
    packageName: clinic.packageName ?? null,
    nonGoals: ['no-aggregate-score', 'no-ranking', 'no-security-certification'],
    ok: clinic.ok,
    facts: {
      hasReadme,
      hasLicense,
      hasLocaleZh,
      hasGitattributes,
      clinicPass: clinic.ok,
    },
    checks: clinic.checks,
  };
}
