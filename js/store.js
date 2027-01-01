/**
 * The single owner of the library in memory.
 * Changes show on screen first, then are written to the device in order.
 */

import * as database from './database.js';
import { migrateTitle } from './model.js';

const titles = new Map();
const pendingWrites = new Map();
const writing = new Set();

let apiKey = '';
let onChange = () => {};
let onSaveError = () => {};

/** Connects the listeners for changes and failed saves. */
export const configure = (handlers) => {
  onChange = handlers.onChange;
  onSaveError = handlers.onSaveError;
};

export const load = async () => {
  apiKey = (await database.loadSetting('tmdbKey')) || '';
  for (const title of await database.loadTitles()) titles.set(title.id, migrateTitle(title));
};

export const getTitle = (id) => titles.get(id);
export const allTitles = () => [...titles.values()];
export const byRecent = (a, b) => b.updatedAt - a.updatedAt;

export const getApiKey = () => apiKey;
export const setApiKey = async (key) => {
  await database.saveSetting('tmdbKey', key);
  apiKey = key;
};

/** Queues writes per title; if several pile up, only the latest is written. */
const flush = async (id) => {
  if (writing.has(id)) return;
  writing.add(id);
  while (pendingWrites.has(id)) {
    const title = pendingWrites.get(id);
    pendingWrites.delete(id);
    try {
      await (title ? database.saveTitle(title) : database.deleteTitle(id));
    } catch (error) {
      if (!pendingWrites.has(id)) pendingWrites.set(id, title);
      writing.delete(id);
      onSaveError(error, () => flush(id));
      return;
    }
  }
  writing.delete(id);
};

/**
 * Adds titles or replaces them entirely.
 * @param {import('./model.js').Title[]} changed
 * @param {{defer?: boolean}} [options] With defer, the screen is redrawn once the user stops typing
 */
export const putTitles = (changed, { defer = false } = {}) => {
  for (const title of changed) {
    titles.set(title.id, title);
    pendingWrites.set(title.id, title);
    flush(title.id);
  }
  onChange({ defer });
};
export const putTitle = (title, options) => putTitles([title], options);

/**
 * Changes a copy of a title and returns the previous version, so it can be undone.
 * @param {string} id
 * @param {(draft: import('./model.js').Title) => void} change
 * @param {{touch?: boolean, defer?: boolean}} [options]
 *   With touch: false the title keeps its place in "recent activity"; for defer see putTitles
 */
export const updateTitle = (id, change, { touch = true, defer = false } = {}) => {
  const previous = titles.get(id);
  const draft = structuredClone(previous);
  change(draft);
  if (touch) draft.updatedAt = Date.now();
  putTitle(draft, { defer });
  return previous;
};

export const removeTitle = (id) => {
  const previous = titles.get(id);
  titles.delete(id);
  pendingWrites.set(id, null);
  flush(id);
  onChange({ defer: false });
  return previous;
};
