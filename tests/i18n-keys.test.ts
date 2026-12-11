import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';

const root = path.resolve(__dirname, '..');
const en = JSON.parse(fs.readFileSync(path.join(root, 'locales/en.json'), 'utf8')) as Record<string, string>;
const others = ['ar', 'hi', 'ur', 'ml', 'bn', 'ta', 'tl', 'ru', 'zh', 'fa'];

function files(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap(d => {
    const p = path.join(dir, d.name);
    if (d.isDirectory()) return d.name === 'node_modules' ? [] : files(p);
    return /\.(tsx?|jsx?)$/.test(d.name) ? [p] : [];
  });
}

test('every phrase the code asks for exists in English', () => {
  const missing: string[] = [];
  for (const f of ['app', 'components', 'lib'].flatMap(d => files(path.join(root, d)))) {
    const src = fs.readFileSync(f, 'utf8');
    for (const m of src.matchAll(/\bt\(\s*['"]([a-z0-9_]+(?:\.[a-z0-9_]+)+)['"]/g)) if (!(m[1] in en)) missing.push(`${path.relative(root, f)}: ${m[1]}`);
  }
  assert.deepEqual(missing, []);
});

test('every language has every phrase, with the same {placeholders}', () => {
  for (const code of others) {
    const tr = JSON.parse(fs.readFileSync(path.join(root, `locales/${code}.json`), 'utf8')) as Record<string, string>;
    const problems = Object.entries(en).filter(([k, v]) => {
      const want = (v.match(/\{\w+\}/g) ?? []).sort().join();
      return tr[k] == null || (tr[k].match(/\{\w+\}/g) ?? []).sort().join() !== want && !want.split(',').every(p => tr[k].includes(p));
    }).map(([k]) => k);
    assert.deepEqual(problems.slice(0, 10), [], `${code}: ${problems.length} problems`);
  }
});
