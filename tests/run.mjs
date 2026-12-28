// Every test: npm test (or npm test -- shell strings for some). Starts its own dev server and stops it again; the
// files do not depend on each other and run three at a time.
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';
import { createServer } from 'vite';

const dir = import.meta.dirname, only = process.argv.slice(2);
const files = fs.readdirSync(dir).filter((f) => f.endsWith('.test.mjs') && (!only.length || only.some((o) => f.startsWith(o))));
const server = await createServer({ root: path.join(dir, '..'), logLevel: 'error', server: { port: Number(process.env.PORT) || 0, hmr: false, watch: null } });
await server.listen();
const url = `http://localhost:${server.httpServer.address().port}/`;
const queue = [...files], failed = [];
const run = (f) => new Promise((done) => {
  let out = '';
  const p = spawn('node', [path.join(dir, f)], { env: { ...process.env, GAME_URL: url } });
  p.stdout.on('data', (d) => { out += d; });
  p.stderr.on('data', (d) => { out += d; });
  p.on('exit', (code) => { console.log(`\n${f}\n${out.trimEnd()}`); if (code !== 0) failed.push(f); done(); });
});
await Promise.all(Array.from({ length: Number(process.env.AT_ONCE) || 3 }, (_, i) => i).map(async () => { while (queue.length) await run(queue.shift()); }));
await server.close();
console.log(failed.length ? `\n${failed.length} of ${files.length} files failed: ${failed.join(', ')}` : `\nall ${files.length} files passed`);
process.exit(failed.length ? 1 : 0);
