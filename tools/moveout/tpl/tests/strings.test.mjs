// Every text the code asks for by its full key exists in English and Norwegian, and both have the same keys.
import fs from 'fs';
import path from 'path';
import { open, close, test, assert, done } from './helper.mjs';

const root = path.join(import.meta.dirname, '..', 'src');
const files = fs.readdirSync(root, { recursive: true }).filter((f) => f.endsWith('.js'));
const used = new Map();
for (const f of files) {
  fs.readFileSync(path.join(root, f), 'utf8').split('\n').forEach((line, i) => {
    for (const re of [/\bt\(\s*'([^'\\]+)'/g, /\btFor\([^,()]+(?:\([^()]*\))?,\s*'([^'\\]+)'/g, /\bkey:\s*'([^'\\]+)'/g]) {
      for (const m of line.matchAll(re)) if (/^[a-zA-Z]\w*(\.\w+)+$/.test(m[1]) && !used.has(m[1])) used.set(m[1], `${f}:${i + 1}`);
    }
  });
}
const page = await open();
const { en, no } = await page.evaluate(() => window.game.stringKeys());
await test(`every text the code names (${used.size}) is there in both languages`, () => {
  const miss = [...used].filter(([k]) => !en.includes(k) || !no.includes(k)).map(([k, w]) => `${k} (${w})`);
  assert(!miss.length, miss.join('\n  '));
});
await test(`English and Norwegian have the same keys (${en.length} / ${no.length})`, () => {
  const odd = [...en.filter((k) => !no.includes(k)), ...no.filter((k) => !en.includes(k))];
  assert(!odd.length, odd.join('\n  '));
});
await close(page);
done();
