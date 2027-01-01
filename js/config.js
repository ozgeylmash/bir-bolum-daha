/**
 * App-wide constants: names, addresses, genres and colors.
 * Holds values only, no behavior.
 */

export const APP_ID = 'bir-bolum-daha';

/** Minutes assumed in the stats for titles with no known length. */
export const DEFAULT_MINUTES = { tv: 45, film: 110 };

/** Followed shows are refreshed at most this often. */
export const REFRESH_INTERVAL_MS = 24 * 60 * 60 * 1000;

export const TMDB = {
  apiUrl: 'https://api.themoviedb.org/3/',
  posterUrl: 'https://image.tmdb.org/t/p/w342',
  /** Most seasons that fit in one request (a TMDB limit). */
  seasonsPerRequest: 20,
};

/** Genre ids. Their names are in the language files. */
export const GENRES = [
  'drama',
  'comedy',
  'crime',
  'thriller',
  'scifi',
  'fantasy',
  'action',
  'horror',
  'romance',
  'animation',
  'history',
  'documentary',
  'other',
];

/**
 * TMDB genre numbers and the app's genre for each. Order matters: when a title
 * has several genres, the first match wins, so distinctive genres come first.
 */
export const TMDB_GENRES = [
  [16, 'animation'],
  [10762, 'animation'],
  [27, 'horror'],
  [878, 'scifi'],
  [10765, 'scifi'],
  [14, 'fantasy'],
  [80, 'crime'],
  [53, 'thriller'],
  [9648, 'thriller'],
  [99, 'documentary'],
  [36, 'history'],
  [10752, 'history'],
  [10768, 'history'],
  [10749, 'romance'],
  [35, 'comedy'],
  [28, 'action'],
  [12, 'action'],
  [10759, 'action'],
  [37, 'action'],
  [18, 'drama'],
];

/** Jewel tones for drawn posters: ground, main shape, second shape, text, page header. */
export const POSTER_PALETTES = [
  ['#a8143c', '#f3dcc8', '#1d1220', '#ffffff', '#860f30'],
  ['#1c3f94', '#f2e4cf', '#e0506b', '#ffffff', '#163276'],
  ['#f0e4d3', '#b3163f', '#173a5e', '#1b1419', '#173a5e'],
  ['#1f1b26', '#d9264f', '#ecd3b0', '#ffffff', '#1f1b26'],
  ['#0f5b4c', '#f0dcb4', '#e2683f', '#ffffff', '#0c4a3e'],
  ['#dba437', '#7d1230', '#1a2f55', '#1d1412', '#6f1030'],
  ['#4a2468', '#f0b7a4', '#e3b04b', '#ffffff', '#3d1d57'],
  ['#0e4d64', '#efe0c6', '#e5573f', '#ffffff', '#0b4054'],
];
