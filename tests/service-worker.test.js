import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

const root = new URL('../', import.meta.url);
const source = readFileSync(new URL('sw.js', root), 'utf8');
const listed = [...source.matchAll(/^ {2}'(.+)',$/gm)].map(([, path]) => path);

test('every file in the offline list exists', () => {
  for (const path of listed) assert.ok(existsSync(new URL(path, root)), `${path} is missing`);
});

test('every module is in the offline list', () => {
  const modules = readdirSync(new URL('js/', root), { recursive: true })
    .filter((path) => path.endsWith('.js'))
    .map((path) => `js/${path}`);
  for (const path of modules) assert.ok(listed.includes(path), `${path} is not listed in sw.js`);
});
