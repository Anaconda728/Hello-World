// Runs the headless test suite: node tools/test/run.mjs (or npm test).
import { execFileSync } from 'node:child_process';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
const dir = path.dirname(fileURLToPath(import.meta.url));
for (const t of ['progression.test.mjs', 'living.test.mjs', 'ui.test.mjs']) {
  console.log(`\n▶ ${t}`);
  execFileSync(process.execPath, ['--no-warnings', '--import', path.join(dir, 'register.mjs'), path.join(dir, t)], { stdio: 'inherit' });
}
