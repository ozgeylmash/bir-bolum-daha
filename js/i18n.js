/**
 * Interface language: picks it, remembers it, and turns message keys into text.
 * Messages that take values are functions, so each language controls its own word order.
 */

import en from './i18n/en.js';
import tr from './i18n/tr.js';

const MESSAGES = { en, tr };
const LOCALES = { en: 'en-US', tr: 'tr-TR' };
const STORAGE_KEY = 'language';

/** Names are shown in their own language, so people can always find theirs. */
export const LANGUAGES = { en: 'English', tr: 'Türkçe' };

const readSavedLanguage = () => {
  try {
    return localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
};

const detectLanguage = () => {
  const saved = readSavedLanguage();
  if (LANGUAGES[saved]) return saved;
  return globalThis.navigator?.language?.toLowerCase().startsWith('tr') ? 'tr' : 'en';
};

let language = detectLanguage();

export const getLanguage = () => language;
export const getLocale = () => LOCALES[language];

export const setLanguage = (next) => {
  language = next;
  try {
    localStorage.setItem(STORAGE_KEY, next);
  } catch {
    // The choice still applies until the app is closed.
  }
};

/** Returns the text for a key, e.g. t('episode.code', 2, 4) → "S2 E4". */
export const t = (key, ...values) => {
  const message = MESSAGES[language][key];
  return typeof message === 'function' ? message(...values) : message;
};

/** Fills in the parts of index.html that are not redrawn by the views. */
export const translatePage = () => {
  document.documentElement.lang = language;
  for (const element of document.querySelectorAll('[data-i18n]')) {
    element.textContent = t(element.dataset.i18n);
  }
  for (const element of document.querySelectorAll('[data-i18n-placeholder]')) {
    element.placeholder = t(element.dataset.i18nPlaceholder);
  }
  for (const element of document.querySelectorAll('[data-i18n-label]')) {
    element.setAttribute('aria-label', t(element.dataset.i18nLabel));
  }
};

/** "January 1, 2027". Accepts a timestamp or a YYYY-MM-DD string. */
export const formatDate = (value) =>
  new Date(typeof value === 'string' ? `${value}T12:00` : value).toLocaleDateString(getLocale(), {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  });

/** "Jan 1" */
export const formatShortDate = (time) =>
  new Date(time).toLocaleDateString(getLocale(), { day: 'numeric', month: 'short' });

export const formatNumber = (value) =>
  value.toLocaleString(getLocale(), { maximumFractionDigits: 1 });
