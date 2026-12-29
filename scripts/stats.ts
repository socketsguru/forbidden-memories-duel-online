/** Opens the usage panel in the browser: `npm run stats`, or `npm run stats -- --local` for the development database. */
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { build } from 'vite';

const where = process.argv.includes('--local') ? '--local' : '--remote';

// The panel imports without extensions, as the worker does, so it is bundled before running it here
const bundle = join(tmpdir(), 'yugi-panel');
await build({
  configFile: false,
  logLevel: 'error',
  build: {
    outDir: bundle,
    emptyOutDir: true,
    ssr: true,
    rollupOptions: { input: { panel: 'worker/src/admin/panel.ts', reports: 'worker/src/admin/reports.ts' }, output: { entryFileNames: '[name].mjs' } },
  },
});
const { renderPanel } = await import(join(bundle, 'panel.mjs'));
const { REPORTS } = await import(join(bundle, 'reports.mjs'));

const command = ['d1', 'execute', 'yugi-metrics', where, '--json', '--command', Object.values(REPORTS).join(';')];
const output = execFileSync('node_modules/.bin/wrangler', command, { encoding: 'utf8' });
const results = JSON.parse(output.slice(output.indexOf('[')));
const rows = Object.fromEntries(Object.keys(REPORTS).map((name, i) => [name, results[i].results]));

const file = join(tmpdir(), 'yugi-metricas.html');
writeFileSync(file, renderPanel(rows, new Date()));
if (!process.argv.includes('--no-open')) execFileSync('open', [file]);
console.log(`Panel: ${file}`);
