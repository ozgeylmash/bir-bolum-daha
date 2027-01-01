/** TMDB client: search, title details and error messages. */

import { TMDB, TMDB_GENRES } from './config.js';
import { getLanguage, getLocale, t } from './i18n.js';
import { isPosterPath } from './model.js';
import { getApiKey } from './store.js';
import { isIsoDay, toInt } from './utils.js';

const ENGLISH = { language: 'en-US' };
const currentLanguage = () => ({ language: getLocale() });

const request = async (path, params = {}, { signal, key = getApiKey() } = {}) => {
  const url = new URL(path, TMDB.apiUrl);
  for (const [name, value] of Object.entries(params)) url.searchParams.set(name, value);

  // The long "read access token" goes in a header, the short API key in the address.
  const headers = {};
  if (key.startsWith('eyJ')) headers.Authorization = `Bearer ${key}`;
  else url.searchParams.set('api_key', key);

  const response = await fetch(url, { headers, signal });
  if (!response.ok)
    throw Object.assign(new Error('TMDB request failed'), { status: response.status });
  return response.json();
};

/** Turns an error into a sentence that tells the user what to do. */
export const errorMessage = (error) => {
  if (error?.status === 401) return t('error.key');
  if (error?.status === 404) return t('error.notFound');
  if (error?.status === 429) return t('error.rate');
  if (navigator.onLine === false) return t('error.offline');
  return t('error.generic');
};

/** Checks a key with the lightest request there is; throws if it isn't valid. */
export const verifyKey = (key) => request('configuration', {}, { key });

const pickGenre = (ids = []) => TMDB_GENRES.find(([id]) => ids.includes(id))?.[1] ?? 'other';
const yearOf = (date) => toInt(String(date || '').slice(0, 4), 1890, 2100);
const posterOf = (path) => (isPosterPath(path) ? path : '');

/** Searches shows and movies together. */
export const search = async (query, signal) => {
  const { results = [] } = await request(
    'search/multi',
    { ...currentLanguage(), query, include_adult: false },
    { signal },
  );
  return results
    .filter((item) => item.media_type === 'tv' || item.media_type === 'movie')
    .slice(0, 8)
    .map((item) => ({
      type: item.media_type === 'tv' ? 'tv' : 'film',
      tmdbId: item.id,
      title: String(item.name || item.title || ''),
      year: yearOf(item.first_air_date || item.release_date),
      genre: pickGenre(item.genre_ids),
      poster: posterOf(item.poster_path),
    }));
};

/** Finds the TMDB id of a title that was added by hand, from its name and year. */
export const findId = async ({ type, title, year }) => {
  const { results = [] } = await request(type === 'tv' ? 'search/tv' : 'search/movie', {
    ...currentLanguage(),
    query: title,
  });
  const match = year
    ? results.find((item) => yearOf(item.first_air_date || item.release_date) === year)
    : results[0];
  if (!match) throw Object.assign(new Error('No match'), { status: 404 });
  return match.id;
};

/** Fetches the episodes of the given seasons in as few requests as possible. */
const fetchSeasons = async (showId, numbers, language, signal) => {
  const episodes = {};
  for (let start = 0; start < numbers.length; start += TMDB.seasonsPerRequest) {
    const chunk = numbers.slice(start, start + TMDB.seasonsPerRequest);
    const response = await request(
      `tv/${showId}`,
      { ...language, append_to_response: chunk.map((number) => `season/${number}`).join(',') },
      { signal },
    );
    for (const number of chunk) episodes[number] = response[`season/${number}`]?.episodes ?? [];
  }
  return episodes;
};

/** Recognizes names that say nothing, such as "Episode 3" or "3. Bölüm". */
const isPlaceholder = (name) => !name || /^(\d+\. bölüm|bölüm \d+|episode \d+)$/i.test(name.trim());

/**
 * Fetches everything the library stores about a title, in the app's language.
 * Falls back to English for summaries and episode names with no translation.
 */
export const fetchDetails = async (type, tmdbId, signal) => {
  const path = `${type === 'tv' ? 'tv' : 'movie'}/${tmdbId}`;
  const language = currentLanguage();
  const data = await request(path, language, { signal });
  const isEnglish = getLanguage() === 'en';
  const summary =
    data.overview || (!isEnglish && (await request(path, ENGLISH, { signal })).overview) || '';

  const details = {
    type,
    tmdbId,
    language: getLanguage(),
    title: String(data.name || data.title || '').slice(0, 120),
    year: yearOf(data.first_air_date || data.release_date),
    genre: pickGenre((data.genres ?? []).map((genre) => genre.id)),
    summary: summary.slice(0, 1200),
    poster: posterOf(data.poster_path),
    minutes: toInt(data.runtime, 1, 900),
    seasons: [],
  };
  if (type === 'film') return details;

  // Season zero holds specials; they would break the watching order, so they're left out.
  const seasons = (data.seasons ?? [])
    .filter((season) => season.season_number > 0 && season.episode_count > 0)
    .sort((a, b) => a.season_number - b.season_number);
  const numbers = seasons.map((season) => season.season_number);
  const translated = await fetchSeasons(tmdbId, numbers, language, signal);
  const untranslated = numbers.filter((number) => {
    if (isEnglish) return false;
    const list = translated[number];
    return list.filter((episode) => isPlaceholder(episode.name)).length > list.length / 2;
  });
  const english = untranslated.length
    ? await fetchSeasons(tmdbId, untranslated, ENGLISH, signal)
    : {};

  details.seasons = seasons.map(({ season_number: number, episode_count: count }) => ({
    count: translated[number].length || count,
    episodes: translated[number].map((episode, index) => {
      const fallback = english[number]?.[index]?.name;
      const name = isPlaceholder(episode.name) ? fallback || episode.name : episode.name;
      return {
        t: String(name || '').slice(0, 160),
        d: isIsoDay(episode.air_date) ? episode.air_date : '',
      };
    }),
  }));

  const runtimes = numbers
    .flatMap((number) => translated[number])
    .map((episode) => episode.runtime)
    .filter((runtime) => runtime > 0);
  const average = runtimes.reduce((sum, runtime) => sum + runtime, 0) / runtimes.length;
  details.minutes = toInt(data.episode_run_time?.[0] ?? average, 1, 900);
  return details;
};
