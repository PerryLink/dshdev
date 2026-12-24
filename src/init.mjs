/**
 * Zero-dependency Format 1 DSH plugin scaffolder (`dshdev init`).
 * Enforces: zero postinstall, Node >=24.9.0 <25, DSH >=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0,
 * LF .gitattributes, bilingual locale/zh.json & locale/en.json.
 */

import fs from 'node:fs';
import path from 'node:path';

const PLUGIN_NAME_RE = /^dsh-[a-z0-9][a-z0-9-]{1,60}$/;

export function runInit(name, { parentDir = process.cwd(), dryRun = false } = {}) {
  if (!name || !PLUGIN_NAME_RE.test(name)) {
    return {
      ok: false,
      dryRun,
      error: `Invalid plugin name "${name ?? ''}". Expected pattern ^dsh-[a-z0-9][a-z0-9-]{1,60}$`,
      files: [],
    };
  }

  const targetDir = path.resolve(parentDir, name);
  const files = {
    'package.json': `${JSON.stringify(
      {
        name,
        version: '0.1.0',
        description: `DeepSeek Harness plugin ${name} (Format 1 static manifest, zero postinstall).`,
        type: 'module',
        main: './index.mjs',
        exports: {
          '.': './index.mjs',
          './package.json': './package.json',
          './locale/*.json': './locale/*.json',
        },
        files: ['index.mjs', 'cordis.patch.yml', 'locale/*.json', 'README.md', 'LICENSE'],
        engines: {
          node: '>=24.9.0 <25',
          dsh: '>=0.3.0-rc.4 <0.4.0-0 || >=0.4.0-alpha.1 <0.5.0-0',
        },
        dsh: {
          manifestVersion: 1,
          bundle: { patch: './cordis.patch.yml' },
          capabilities: ['tools:register'],
          labels: ['utility'],
        },
        scripts: {
          test: 'node --test test/*.test.mjs',
        },
        license: 'Apache-2.0',
      },
      null,
      2,
    )}\n`,
    'cordis.patch.yml': `plugins:\n  ${name}:\n    enabled: true\n`,
    'index.mjs': `export const name = '${name}';\nexport function apply() {\n  // Register tools/skills via ctx.tools / ctx.skills\n}\n`,
    '.gitattributes': '* text=auto\n*.md text eol=lf\n*.mjs text eol=lf\n*.json text eol=lf\n*.yml text eol=lf\n',
    'locale/zh.json': `${JSON.stringify({ meta: { title: name, description: `${name} 插件`, detail: 'README.md' } }, null, 2)}\n`,
    'locale/en.json': `${JSON.stringify({ meta: { title: name, description: `${name} plugin`, detail: 'README.md' } }, null, 2)}\n`,
    'README.md': `# ${name}\n\nMinimal Format 1 DeepSeek Harness plugin scaffolded by \`dshdev init\`.\n`,
  };

  if (!dryRun) {
    for (const [relPath, content] of Object.entries(files)) {
      const fullPath = path.join(targetDir, relPath);
      fs.mkdirSync(path.dirname(fullPath), { recursive: true });
      fs.writeFileSync(fullPath, content, 'utf8');
    }
  }

  return {
    ok: true,
    name,
    targetDir,
    dryRun,
    files: Object.keys(files),
  };
}
