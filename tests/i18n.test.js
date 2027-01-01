import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { test } from 'node:test';

import { GENRES } from '../js/config.js';
import { formatDate, setLanguage, t } from '../js/i18n.js';
import en from '../js/i18n/en.js';
import tr from '../js/i18n/tr.js';
import { foldText } from '../js/utils.js';

const root = new URL('../', import.meta.url);

test('both languages have the same messages', () => {
  assert.deepEqual(Object.keys(tr).sort(), Object.keys(en).sort());
  for (const key of Object.keys(en)) assert.equal(typeof tr[key], typeof en[key], key);
});

test('every message used in the app exists', () => {
  const files = readdirSync(new URL('js/', root), { recursive: true })
    .filter((path) => path.endsWith('.js'))
    .map((path) => `js/${path}`);
  const source = ['index.html', ...files]
    .map((path) => readFileSync(new URL(path, root), 'utf8'))
    .join('\n');
  const used = [
    ...source.matchAll(/\bt\(\s*'([\w.]+)'/g),
    ...source.matchAll(/data-i18n(?:-\w+)?="([\w.]+)"/g),
  ].map(([, key]) => key);
  assert.ok(used.length > 100);
  for (const key of used) assert.ok(key in en, `${key} is missing`);
  for (const genre of GENRES) assert.ok(`genre.${genre}` in en, `genre.${genre} is missing`);
});

test('messages follow the selected language', () => {
  setLanguage('en');
  assert.equal(t('episode.code', 2, 4), 'S2 E4');
  assert.equal(t('episode.remaining', 1), '1 episode left');
  assert.equal(formatDate('2027-01-02'), 'January 2, 2027');
  setLanguage('tr');
  assert.equal(t('episode.code', 2, 4), 'S2 B4');
  assert.equal(formatDate('2027-01-02'), '2 Ocak 2027');
});

test('search ignores case, accents and Turkish dots', () => {
  assert.equal(foldText('INCEPTION'), foldText('inception'));
  assert.equal(foldText('İçerde'), foldText('icerde'));
  assert.equal(foldText('ÇARPIŞMA'), foldText('çarpışma'));
});
