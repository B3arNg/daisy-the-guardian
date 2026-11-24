// npm run art: export every art/*.aseprite to public/game/*.png with Aseprite's CLI.
// Set ASEPRITE to the Aseprite executable if it is not on PATH.
import { readdirSync } from 'node:fs';
import { spawnSync } from 'node:child_process';
import path from 'node:path';

const exe = process.env.ASEPRITE || 'aseprite';
const files = readdirSync('art').filter(f => f.endsWith('.aseprite'));
if (!files.length) {
  console.error('No art/*.aseprite files found.');
  process.exit(1);
}
for (const f of files) {
  const r = spawnSync(exe, ['-b', '--script-param', `file=${path.join('art', f)}`, '--script-param', 'out=public/game', '--script', 'scripts/export-art.lua'], { encoding: 'utf8' });
  if (r.error) {
    console.error(`Could not run Aseprite (${exe}): ${r.error.message}. Set ASEPRITE to its path.`);
    process.exit(1);
  }
  process.stdout.write(r.stdout);
  if (r.status !== 0) {
    process.stderr.write(r.stderr);
    process.exit(r.status ?? 1);
  }
}
