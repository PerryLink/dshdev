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
      message: 'Add engines.dsh: ">=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0" for Format 1 compatibility.',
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

  // ── DSH 0.4.0-alpha.1 static upgrade-corridor checks ───────────────────
  if (dshRange && (String(dshRange).includes('<0.4.0-0') || String(dshRange).includes('<0.4.0'))) {
    recommendations.push({
      code: 'DSH_040_ENGINES_CEILING',
      severity: 'info',
      message: `engines.dsh ("${dshRange}") blocks DSH 0.4.0-alpha.1+; widen or ship a next dist-tag after 0.4.0 verification.`,
    });
  }
  if (rawPkg.includes('@deepseek-ai/dsh-agent-tool-presentation')) {
    recommendations.push({
      code: 'DSH_040_REMOVED_TOOL_PRESENTATION',
      severity: 'error',
      message: 'Remove @deepseek-ai/dsh-agent-tool-presentation (removed in DSH 0.4.0-alpha.1); mount dsh-tool-registry-native or dsh-tool-registry-ptc directly.',
    });
  }

  const scanDirs = ['src', 'lib', 'plugin'].map((d) => path.join(targetDir, d)).filter((d) => fs.existsSync(d));
  const rootEntries = ['index.js', 'index.mjs', 'index.ts'].map((f) => path.join(targetDir, f)).filter((f) => fs.existsSync(f));
  const filesToScan = [...rootEntries];
  for (const sd of scanDirs) {
    const stack = [sd];
    while (stack.length > 0 && filesToScan.length < 200) {
      const cur = stack.pop();
      for (const ent of fs.readdirSync(cur, { withFileTypes: true })) {
        if (ent.name === 'node_modules' || ent.name === 'dist' || ent.name === 'coverage') continue;
        const full = path.join(cur, ent.name);
        if (ent.isDirectory()) stack.push(full);
        else if (/\.(?:[cm]?[jt]s|tsx|jsx)$/.test(ent.name)) filesToScan.push(full);
      }
    }
  }

  const seenCodes = new Set();
  const pushOnce = (code, severity, message) => {
    if (seenCodes.has(code)) return;
    seenCodes.add(code);
    recommendations.push({ code, severity, message });
  };

  for (const f of filesToScan) {
    let text = '';
    try { text = fs.readFileSync(f, 'utf8'); } catch { continue; }
    const rel = path.relative(targetDir, f);
    if (text.includes('agent/request-error')) {
      pushOnce('DSH_040_AGENT_REQUEST_FINISH', 'error', `${rel}: agent/request-error was replaced by agent/request-finish in DSH 0.4.0-alpha.1.`);
    }
    if (/\bctx\.(?:on|once)\s*\([^;\n]{1,200},\s*(?:true|false)\s*\)/.test(text)) {
      pushOnce('DSH_040_EVENT_OPTIONS_ONLY', 'error', `${rel}: ctx.on()/ctx.once() only accept an EventOptions object in DSH 0.4.0-alpha.1 (replace boolean 3rd arg with { prepend: true }).`);
    }
    if (/\b(?:agentCarrier|parentAgentOptionsForDelegation)\b/.test(text)) {
      pushOnce('DSH_040_REMOVED_AGENT_DELEGATION', 'error', `${rel}: agentCarrier / parentAgentOptionsForDelegation were removed in DSH 0.4.0-alpha.1.`);
    }
    if (/\boutputSchema\b/.test(text) && /\bsubagents\b/.test(text)) {
      pushOnce('DSH_040_REMOVED_SUBAGENT_STRUCTURED', 'warn', `${rel}: subagent structured-output protocol (outputSchema) was removed in DSH 0.4.0-alpha.1; parse the child final reply instead.`);
    }
    if (/(?:ctx\.get|ctx\.inject)\s*\(\s*\[?\s*['"][a-zA-Z0-9_-]+\.[a-zA-Z0-9_-]+['"]/.test(text)) {
      pushOnce('DSH_040_SERVICE_KEY_COLON', 'warn', `${rel}: Cordis associated service key separator changed from "." to ":" in DSH 0.4.0-alpha.1.`);
    }
  }

  return {
    ok: !recommendations.some((r) => r.severity === 'error'),
    target: targetDir,
    packageName: pkg.name ?? null,
    dryRun,
    recommendations,
  };
}
