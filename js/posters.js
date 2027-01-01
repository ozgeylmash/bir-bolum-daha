/**
 * Posters. Shows the real poster when there is one; otherwise, or if it fails
 * to load, a poster drawn for the title's genre.
 */

import { POSTER_PALETTES, TMDB } from './config.js';
import { escapeHtml } from './utils.js';

/** A 200×300 drawing for each genre. Parameters: main color, second color, text color. */
const ARTWORK = {
  drama: (main, accent, ink) => `
    <path fill="${main}" d="M40 28h120v160H40z"/>
    <circle cx="120" cy="78" r="24" fill="${accent}"/>
    <path fill="none" stroke="${ink}" stroke-width="6" d="M40 28h120v160H40zM100 28v160M40 108h120"/>
    <path fill="${accent}" d="M28 20h40c4 60-6 120-40 176zM172 20h-22c0 70 4 120 22 176z"/>`,
  comedy: (main, accent, ink) => `
    <circle cx="100" cy="108" r="78" fill="${main}"/>
    <path fill="${accent}" d="M48 116h104a52 52 0 0 1-104 0z"/>
    <circle cx="74" cy="84" r="10" fill="${ink}"/>
    <path d="M116 86q12-14 24 0" fill="none" stroke="${ink}" stroke-width="7" stroke-linecap="round"/>`,
  crime: (main, accent, ink) => `
    <path fill="${main}" d="M88 0h24l72 196H16z"/>
    <ellipse cx="100" cy="196" rx="84" ry="14" fill="${accent}"/>
    <path fill="#15101f" d="M70 84h60v7H70zM80 84q2-24 20-24t20 24zM87 91h26v16q-13 10-26 0zM72 196q-2-70 16-84h24q18 14 16 84z"/>`,
  thriller: (main, accent, ink) => `
    <path fill="${main}" d="M8 108Q100 4 192 108 100 212 8 108z"/>
    <circle cx="100" cy="108" r="46" fill="${accent}"/>
    <circle cx="100" cy="108" r="20" fill="#15101f"/>
    <circle cx="112" cy="96" r="7" fill="#fff"/>`,
  scifi: (main, accent, ink) => `
    <g fill="${ink}">
    <circle cx="28" cy="40" r="3"/>
    <circle cx="168" cy="30" r="4"/>
    <circle cx="178" cy="176" r="3"/>
    <circle cx="40" cy="186" r="4"/>
    <circle cx="74" cy="22" r="2"/></g>
    <circle cx="102" cy="106" r="58" fill="${main}"/>
    <path fill="#0003" d="M124 52a58 58 0 0 1-52 103 58 58 0 1 0 52-103z"/>
    <path d="M50 128C10 150 4 168 30 166c40-4 150-62 160-96 4-16-20-10-36-2" fill="none" stroke="${accent}" stroke-width="10" stroke-linecap="round"/>`,
  fantasy: (main, accent, ink) => `
    <circle cx="142" cy="54" r="30" fill="${accent}"/>
    <path fill="${main}" d="M0 200l62-112 40 62 34-46 64 96z"/>
    <path fill="#0003" d="M62 88l40 62-16 50H70zM136 104l64 96h-46z"/>
    <path fill="${ink}" d="M84 200v-64h-5v-14h8v7h7v-7h12v7h7v-7h8v14h-5v64z"/>`,
  action: (main, accent, ink) => `
    <path fill="${main}" d="M100 6l18 56 48-36-22 54 54 4-48 30 40 44-58-14 2 60-34-48-34 48 2-60-58 14 40-44L2 84l54-4-22-54 48 36z"/>
    <path fill="${accent}" d="M112 50L66 118h30l-12 50 50-72h-32z"/>`,
  horror: (main, accent, ink) => `
    <path fill="${main}" d="M48 20h104v180H48z"/>
    <path fill="#120c18" d="M60 32h80v168H60z"/>
    <path fill="${accent}" d="M60 32l34 16v168l-34-16z"/>
    <circle cx="86" cy="126" r="4" fill="#120c18"/>
    <path fill="#fff" d="M104 92q8-8 14 2-8 6-14-2zM122 94q6-10 14-2-6 8-14 2z"/>`,
  romance: (main, accent, ink) => `
    <circle cx="74" cy="104" r="60" fill="${main}"/>
    <circle cx="128" cy="104" r="60" fill="${accent}"/>
    <path fill="${ink}" d="M101 50.5a60 60 0 0 1 0 107 60 60 0 0 1 0-107z"/>`,
  animation: (main, accent, ink) => `
    <path d="M6 190Q36 40 74 190 104 80 128 190" fill="none" stroke="${ink}" stroke-width="5" stroke-dasharray="2 13" stroke-linecap="round"/>
    <circle cx="146" cy="84" r="46" fill="${main}"/>
    <path fill="${accent}" d="M102 70q44 26 88 0a46 46 0 0 1 0 28q-44 26-88 0a46 46 0 0 1 0-28z"/>
    <ellipse cx="146" cy="194" rx="34" ry="6" fill="#0003"/>`,
  history: (main, accent, ink) => `
    <circle cx="100" cy="92" r="70" fill="${accent}"/>
    <path fill="${main}" d="M24 76l76-44 76 44v14H24zM22 182h156v16H22zM38 96h20v82H38zM90 96h20v82H90zM142 96h20v82h-20z"/>
    <path fill="#0002" d="M50 96h8v82h-8zM102 96h8v82h-8zM154 96h8v82h-8z"/>`,
  documentary: (main, accent, ink) => `
    <circle cx="100" cy="92" r="56" fill="${main}"/>
    <path fill="${accent}" d="M0 124q50-26 100 0t100 0v46H0z"/>
    <path fill="#0003" d="M0 152q50-22 100 0t100 0v48H0z"/>
    <path d="M34 54q9-10 17 0 8-10 17 0" fill="none" stroke="${ink}" stroke-width="4" stroke-linecap="round"/>`,
  other: (main, accent, ink) => `
    <path d="M70 20l30 36 34-42" fill="none" stroke="${ink}" stroke-width="6" stroke-linecap="round"/>
    <rect x="20" y="54" width="160" height="128" rx="16" fill="${main}"/>
    <rect x="36" y="70" width="100" height="96" rx="12" fill="${accent}"/>
    <circle cx="158" cy="92" r="9" fill="${ink}"/>
    <circle cx="158" cy="122" r="9" fill="${ink}"/>`,
};

/** The same name always gets the same colors. */
const paletteFor = (name) => {
  let hash = 7;
  for (const char of String(name)) hash = (hash * 31 + char.codePointAt(0)) >>> 0;
  return POSTER_PALETTES[hash % POSTER_PALETTES.length];
};

const posterColors = (title) => {
  const [ground, , , ink, header] = paletteFor(title.title);
  return `--poster-ground:${ground};--poster-ink:${ink};--poster-header:${header}`;
};

/** Picks a text size at which the longest word still fits the poster. */
const titleSize = (name) => {
  const longestWord = Math.max(5, ...name.split(/\s+/).map((word) => word.length));
  return Math.min(name.length > 22 ? 12 : 17, 126 / longestWord).toFixed(1);
};

const imageSource = (title) => title.image || (title.poster && TMDB.posterUrl + title.poster);

export const hasImage = (title) => Boolean(imageSource(title));

export const renderPoster = (title) => {
  const name = String(title.title);
  const [, main, accent, ink] = paletteFor(name);
  const artwork = (ARTWORK[title.genre] ?? ARTWORK.other)(main, accent, ink);
  const source = imageSource(title);
  return `
    <span class="poster" style="${posterColors(title)}">
      <svg viewBox="0 0 200 300" preserveAspectRatio="xMidYMid slice" aria-hidden="true">${artwork}</svg>
      <b style="font-size:${titleSize(name)}cqw">${escapeHtml(name)}</b>
      ${source ? `<img src="${escapeHtml(source)}" alt="" loading="lazy">` : ''}
    </span>`;
};

/**
 * Background of the page header, colored by the poster: a blurred copy of the
 * real poster, or the header color from the drawn poster's palette.
 */
export const renderBackdrop = (title) => {
  const source = imageSource(title);
  return `
    <div class="backdrop" style="${posterColors(title)}" aria-hidden="true">
      ${source ? `<img src="${escapeHtml(source)}" alt="">` : ''}
    </div>`;
};

/** Removes posters that fail to load, revealing the drawing or color beneath. */
export const watchBrokenPosters = () => {
  document.addEventListener(
    'error',
    (event) => {
      if (event.target.matches?.('.poster img, .backdrop img')) event.target.remove();
    },
    true,
  );
};
