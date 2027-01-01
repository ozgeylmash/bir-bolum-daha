/** Small helpers used everywhere. */

/** Makes text safe to place inside HTML. */
export const escapeHtml = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (char) => `&#${char.charCodeAt(0)};`);

/** Converts to a whole number within the range, or null if it doesn't fit. */
export const toInt = (value, min, max) => {
  if (value === '' || value === null || value === undefined) return null;
  const number = Math.round(Number(value));
  return Number.isFinite(number) && number >= min && number <= max ? number : null;
};

/**
 * Simplifies text for comparison: ignores case, accents and the Turkish dotted
 * and dotless i, so "INCEPTION", "İnception" and "inception" all match.
 */
export const foldText = (text) =>
  String(text).toLowerCase().normalize('NFD').replace(/\p{M}/gu, '').replaceAll('ı', 'i').trim();

/** Creates a short unique id. */
export const newId = (prefix = '') =>
  prefix + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

/** YYYY-MM-DD in local time. toISOString would give the UTC day instead. */
export const isoDay = (time = Date.now()) => new Date(time).toLocaleDateString('sv');

export const isIsoDay = (text) =>
  /^\d{4}-\d{2}-\d{2}$/.test(text || '') && !Number.isNaN(Date.parse(text));
