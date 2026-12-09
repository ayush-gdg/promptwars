import { readdirSync, statSync } from 'node:fs';
import { join } from 'node:path';

const dir = '.next/static/chunks';
const limit = 1_600_000; // bytes of client JS, generous for this app
let total = 0;
try {
  for (const file of readdirSync(dir)) {
    if (!file.endsWith('.js')) continue;
    total += statSync(join(dir, file)).size;
  }
} catch {
  console.error('No build found. Run npm run build first.');
  process.exit(1);
}

console.log(
  `Client JS: ${(total / 1024).toFixed(0)} KiB (limit ${(limit / 1024).toFixed(0)} KiB)`,
);
if (total > limit) {
  console.error('Bundle budget exceeded.');
  process.exit(1);
}
