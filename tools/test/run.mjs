// tools/test/*.test.mjs を順に流す。node run.mjs [名前の一部]
import { spawnSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const HERE = path.dirname(fileURLToPath(import.meta.url));
const only = process.argv[2] || '';
const files = fs.readdirSync(HERE).filter(f => f.endsWith('.test.mjs') && f.includes(only)).sort();
const bad = [];
for (const f of files) {
  const r = spawnSync(process.execPath, [path.join(HERE, f)], { stdio: 'inherit' });
  if (r.status !== 0) bad.push(f);
}
// Python のテスト（*_test.py）も流す
for (const f of fs.readdirSync(HERE).filter(f => f.endsWith('_test.py') && f.includes(only)).sort()) {
  files.push(f);
  const r = spawnSync('python3', [path.join(HERE, f)], { stdio: 'inherit' });
  if (r.status !== 0) bad.push(f);
}
console.log(`\n${files.length - bad.length}/${files.length} files passed${bad.length ? '  FAILED: ' + bad.join(', ') : ''}`);
process.exitCode = bad.length ? 1 : 0;
