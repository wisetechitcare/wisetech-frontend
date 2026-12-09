// Finds src/_metronic files that nothing reaches from src/main.tsx — candidates for deletion in
// the ADR-001 Phase 5 (retire _metronic) migration. See docs/FUTURE_ENHANCEMENTS.md.
//
//   node scripts/metronic-unreached.mjs [repoRoot]
//
// Full reachability BFS from the app's one entry point, following every RUNTIME import (not just
// legacy-UI ones — contrast scripts/legacy-ui-reach.mjs), resolving tsconfig path aliases and
// following `import()`/`lazy()`. A file this reports is unreached ONLY if deleting it needs no
// other change — cross-check its export name with a plain grep before deleting (a dynamic
// registry or `import.meta.glob` this script does not model could still reach it).
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';

const ROOT = path.resolve(process.argv[2] ?? process.cwd());
const SRC = path.join(ROOT, 'src');
const require = createRequire(path.join(ROOT, 'package.json'));
const EXTS = ['.tsx', '.ts', '.jsx', '.js', '/index.tsx', '/index.ts', '/index.jsx', '/index.js'];

function loadAliases(root) {
  const ts = require('typescript');
  const cfg = ts.readConfigFile(path.join(root, 'tsconfig.json'), ts.sys.readFile);
  const paths = cfg.config?.compilerOptions?.paths ?? {};
  return Object.entries(paths).map(([key, [target]]) => ({
    wildcard: key.endsWith('/*'),
    prefix: key.replace(/\/?\*$/, ''),
    target: target.replace(/^\.\//, '').replace(/\/?\*$/, ''),
  }));
}

function stripComments(src) {
  return src.replace(
    /("(?:\\.|[^"\\\n])*"|'(?:\\.|[^'\\\n])*'|`(?:\\.|[^`\\])*`)|\/\*[\s\S]*?\*\/|\/\/[^\n]*/g,
    (m, str) => (str ? str : ' '),
  );
}

function parseModule(file) {
  const s = stripComments(fs.readFileSync(file, 'utf8'));
  const specs = new Set();
  for (const m of s.matchAll(/\bimport\s+(type\s+)?[\w$*{][\s\S]*?\s+from\s+['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;
    specs.add(m[2]);
  }
  for (const m of s.matchAll(/^\s*import\s+['"]([^'"]+)['"]/gm)) specs.add(m[1]);
  for (const m of s.matchAll(/\bimport\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.add(m[1]);
  for (const m of s.matchAll(/\bexport\s+(type\s+)?\{[^}]*\}\s+from\s+['"]([^'"]+)['"]/g)) {
    if (m[1]) continue;
    specs.add(m[2]);
  }
  for (const m of s.matchAll(/\bexport\s+\*\s+(as\s+\w+\s+)?from\s+['"]([^'"]+)['"]/g)) specs.add(m[2]);
  for (const m of s.matchAll(/require\(\s*['"]([^'"]+)['"]\s*\)/g)) specs.add(m[1]);
  return [...specs];
}

const aliases = loadAliases(ROOT);

/** NOTE: every candidate path is run through path.normalize — on Windows, naive `base + ext`
 * string concat mixes `/` and `\`, which silently breaks the `visited.has(...)` string-identity
 * check against path.join-built paths elsewhere. Lost 8 real hits to this before it was added. */
function resolve(spec, fromFile) {
  let base = null;
  if (spec.startsWith('.')) base = path.resolve(path.dirname(fromFile), spec);
  else {
    for (const a of aliases) {
      if (spec === a.prefix || (a.wildcard && spec.startsWith(a.prefix + '/'))) {
        base = path.join(ROOT, a.target, spec.slice(a.prefix.length).replace(/^\//, ''));
        break;
      }
    }
  }
  if (!base) return null;
  base = path.normalize(base);
  if (fs.existsSync(base) && fs.statSync(base).isFile()) return base;
  for (const e of EXTS) {
    const candidate = path.normalize(base + e);
    if (fs.existsSync(candidate)) return candidate;
  }
  return null;
}

function run() {
  const visited = new Set();
  const queue = [path.join(SRC, 'main.tsx')];
  visited.add(queue[0]);
  while (queue.length) {
    const file = queue.shift();
    if (!/\.(tsx?|jsx?)$/.test(file)) continue;
    let specs;
    try { specs = parseModule(file); } catch { continue; }
    for (const spec of specs) {
      const t = resolve(spec, file);
      if (!t || !t.startsWith(SRC)) continue;
      if (!visited.has(t)) { visited.add(t); queue.push(t); }
    }
  }

  const all = [];
  (function walk(d) {
    for (const e of fs.readdirSync(d, { withFileTypes: true })) {
      const f = path.join(d, e.name);
      if (e.isDirectory()) walk(f);
      else all.push(f);
    }
  })(path.join(SRC, '_metronic'));

  const codeFiles = all.filter((f) => /\.(tsx?|jsx?)$/.test(f));
  const unreached = codeFiles.filter((f) => !visited.has(f));
  return { total: codeFiles.length, reached: codeFiles.length - unreached.length, unreached };
}

if (process.argv[1] && path.resolve(process.argv[1]) === path.resolve(new URL(import.meta.url).pathname.replace(/^\/([a-zA-Z]:)/, '$1'))) {
  const { total, reached, unreached } = run();
  console.log(`_metronic code files: ${total}`);
  console.log(`Reached from main.tsx: ${reached}`);
  console.log(`UNREACHED: ${unreached.length}`);
  for (const f of unreached.sort()) console.log('  ' + path.relative(ROOT, f).replace(/\\/g, '/'));
  process.exit(unreached.length ? 1 : 0);
}

export { run };
