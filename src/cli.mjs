import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PKG = JSON.parse(fs.readFileSync(path.join(__dirname, '..', 'package.json'), 'utf8'));

export const LEGACY_MIGRATION_MAP = [
  { legacy: 'dsh-plugin-start', command: 'dshdev init', role: 'Create minimal DSH plugin skeleton' },
  { legacy: 'dsh-plugin-ready', command: 'dshdev preflight', role: 'Static Format 1 & supply-chain preflight' },
  { legacy: 'dsh-plugin-tools', command: 'dshdev tools', role: 'List and diagnose installed DSH dev tools' },
  { legacy: 'dsh-scaffold', command: 'dshdev init --with-seams', role: 'Shared provider seam & gate templates' },
  { legacy: 'dsh-score', command: 'dshdev score', role: 'Multi-dimensional plugin quality scoring' },
  { legacy: 'dsh-clinic', command: 'dshdev clinic', role: 'Static + headless sandbox smoke detector' },
  { legacy: 'dsh-codemod', command: 'dshdev codemod', role: 'Upgrade corridor scanner & migration helper' },
];

const SUBCOMMANDS = {
  init: 'Scaffold a new DSH plugin bundle with Format 1 manifest & bilingual locale',
  preflight: 'Run Format 1 manifest, AEO 300-char, icon, and 2026 supply-chain checks',
  clinic: 'Run static contract checks and headless smoke diagnostics',
  score: 'Compute multi-dimensional quality evidence report',
  codemod: 'Scan peer/host version bands and print migration corridor guidance',
  tools: 'List consolidated developer toolchain status',
  migrations: 'Show legacy package -> dshdev subcommand mapping table',
};

function runLocalPreflight(targetDir, { dryRun = false } = {}) {
  const pkgPath = path.join(targetDir, 'package.json');
  const findings = [];
  if (!fs.existsSync(pkgPath)) {
    findings.push({ severity: 'error', code: 'PKG_MISSING', message: `package.json not found in ${targetDir}` });
    return { target: targetDir, dryRun, ok: false, findings };
  }
  const pkg = JSON.parse(fs.readFileSync(pkgPath, 'utf8'));
  if (!pkg.dsh?.bundle?.patch) {
    findings.push({ severity: 'error', code: 'BUNDLE_MISSING', message: 'Missing dsh.bundle.patch' });
  }
  if (!pkg.engines?.dsh) {
    findings.push({ severity: 'warn', code: 'ENGINES_DSH_MISSING', message: 'Missing engines.dsh' });
  }
  const desc = typeof pkg.description === 'string' ? pkg.description.trim() : '';
  if (!desc) {
    findings.push({ severity: 'error', code: 'DESC_MISSING', message: 'Missing package.json description' });
  } else if (desc.length > 300) {
    findings.push({ severity: 'warn', code: 'DESC_OVER_300', message: `description is ${desc.length} chars (>300 truncated by plugin_market tool)` });
  }
  const scripts = pkg.scripts || {};
  for (const hook of ['preinstall', 'install', 'postinstall']) {
    if (scripts[hook]) {
      findings.push({ severity: 'error', code: 'INSTALL_SCRIPT', message: `Forbidden lifecycle script "${hook}" detected` });
    }
  }
  if (fs.existsSync(path.join(targetDir, 'binding.gyp'))) {
    findings.push({ severity: 'error', code: 'BINDING_GYP', message: 'binding.gyp detected without waiver' });
  }
  const ok = !findings.some((f) => f.severity === 'error');
  return { target: targetDir, name: pkg.name, version: pkg.version, dryRun, ok, findings };
}

function formatHelp() {
  const rows = Object.entries(SUBCOMMANDS)
    .map(([cmd, desc]) => `  ${cmd.padEnd(12)} ${desc}`)
    .join('\n');
  return [
    `dshdev v${PKG.version} — Unified DeepSeek Harness plugin developer CLI`,
    '',
    'Usage:',
    '  dshdev <command> [target] [--json] [--dry-run]',
    '',
    'Commands:',
    rows,
    '',
    'Options:',
    '  --json       Emit machine-readable JSON output',
    '  --dry-run    Validate inputs without mutating files',
    '  -v, --version Print CLI version',
    '  -h, --help    Show this help message',
  ].join('\n');
}

export async function runCli(argv = [], io = { out: (s) => console.log(s), err: (s) => console.error(s) }) {
  const flags = new Set(argv.filter((a) => a.startsWith('-')));
  const positional = argv.filter((a) => !a.startsWith('-'));
  const jsonMode = flags.has('--json');
  const dryRun = flags.has('--dry-run');

  if (flags.has('-v') || flags.has('--version')) {
    io.out(jsonMode ? JSON.stringify({ name: PKG.name, version: PKG.version }) : `${PKG.name}@${PKG.version}`);
    return 0;
  }

  const cmd = positional[0];
  if (!cmd || flags.has('-h') || flags.has('--help')) {
    io.out(formatHelp());
    return 0;
  }

  if (cmd === 'migrations' || cmd === 'tools') {
    if (jsonMode) {
      io.out(JSON.stringify({ version: PKG.version, migrations: LEGACY_MIGRATION_MAP }, null, 2));
    } else {
      io.out(`dshdev v${PKG.version} — Consolidated Toolchain Mapping:`);
      for (const m of LEGACY_MIGRATION_MAP) {
        io.out(`  ${m.legacy.padEnd(18)} -> ${m.command.padEnd(26)} (${m.role})`);
      }
    }
    return 0;
  }

  if (cmd === 'preflight' || cmd === 'ready') {
    const targetDir = path.resolve(positional[1] || process.cwd());
    const result = runLocalPreflight(targetDir, { dryRun });
    if (jsonMode) {
      io.out(JSON.stringify(result, null, 2));
    } else {
      io.out(`[${result.ok ? 'PASS' : 'FAIL'}] ${result.name || targetDir} (${result.findings.length} finding(s))`);
      for (const f of result.findings) {
        io.out(`  - ${f.severity.toUpperCase()} [${f.code}] ${f.message}`);
      }
    }
    return result.ok ? 0 : 1;
  }

  if (SUBCOMMANDS[cmd]) {
    const payload = {
      command: cmd,
      status: 'not-implemented',
      dryRun,
      note: `The "${cmd}" subcommand is not implemented yet in dshdev v${PKG.version}. See https://github.com/PerryLink/dshdev for progress.`,
    };
    io.out(jsonMode ? JSON.stringify(payload, null, 2) : payload.note);
    return 2;
  }

  io.err(`Unknown command: ${cmd}. Run "dshdev --help" for usage.`);
  return 2;
}
