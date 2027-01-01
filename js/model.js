/**
 * The shape of a library entry and everything derived from it.
 * Never touches the screen or storage, so it can be tested on its own.
 *
 * @typedef {Object} Episode
 * @property {string} t Episode name
 * @property {string} d Air date (YYYY-MM-DD) or empty
 *
 * @typedef {Object} Season
 * @property {number} count Number of episodes
 * @property {Episode[]} [episodes] Episode details, when known
 *
 * @typedef {Object} Title A show or a movie
 * @property {string} id
 * @property {'tv'|'film'} type
 * @property {string} title
 * @property {?number} year
 * @property {?number} minutes Movie length or average episode length
 * @property {string} genre
 * @property {string} summary
 * @property {?number} tmdbId
 * @property {string} [language] Language the TMDB text was fetched in
 * @property {boolean} [customText] The user rewrote the name or summary, so leave them alone
 * @property {string} poster TMDB poster path
 * @property {string} [image] Poster uploaded by the user (data URL)
 * @property {Season[]} seasons
 * @property {Object<string, number>} watched When it was watched, keyed "season-episode" or WHOLE
 * @property {Object<string, number>} ratings From 1 to 5, same keys
 * @property {Object<string, {id: string, text: string, at: number}[]>} comments Same keys
 * @property {boolean} [favorite]
 * @property {boolean} [dropped]
 * @property {number} addedAt
 * @property {number} updatedAt The user's last action on it
 * @property {number} [refreshedAt] Last time TMDB details were refreshed
 */

import { DEFAULT_MINUTES, GENRES } from './config.js';
import { isIsoDay, isoDay, newId, toInt } from './utils.js';

/** Key for ratings, comments and watch dates that belong to the whole title. */
export const WHOLE = 'main';

/** Stands for "watched, date unknown", as with episodes marked in bulk. */
export const UNKNOWN_DATE = 1;

export const isShow = (title) => title.type === 'tv';

export const createTitle = (fields) => ({
  id: newId('x'),
  type: 'tv',
  title: '',
  year: null,
  minutes: null,
  genre: 'other',
  summary: '',
  tmdbId: null,
  poster: '',
  seasons: [],
  watched: {},
  ratings: {},
  comments: {},
  addedAt: Date.now(),
  updatedAt: Date.now(),
  ...fields,
});

/** Lists every episode of a show in watching order. */
export const listEpisodes = (title) =>
  title.seasons.flatMap((season, seasonIndex) =>
    Array.from({ length: season.count }, (_, episodeIndex) => {
      const details = season.episodes?.[episodeIndex];
      return {
        key: `${seasonIndex + 1}-${episodeIndex + 1}`,
        season: seasonIndex + 1,
        number: episodeIndex + 1,
        name: details?.t || '',
        airDate: details?.d || '',
      };
    }),
  );

/** An episode with no known air date counts as aired. */
export const isAired = (episode, today = isoDay()) => !episode.airDate || episode.airDate <= today;

/**
 * Sums up how far a title has been watched.
 * status: later (not started), now (in progress), done (finished), dropped
 */
export const getProgress = (title, today = isoDay()) => {
  if (!isShow(title)) {
    const seen = title.watched[WHOLE] ? 1 : 0;
    const status = title.dropped ? 'dropped' : seen ? 'done' : 'later';
    return { episodes: [], total: 1, seen, remaining: 1 - seen, status };
  }

  const episodes = listEpisodes(title);
  const unseen = episodes.filter((episode) => !title.watched[episode.key]);
  const ready = unseen.filter((episode) => isAired(episode, today));
  const seen = episodes.length - unseen.length;

  let status = 'now';
  if (title.dropped) status = 'dropped';
  else if (!seen) status = 'later';
  else if (!unseen.length) status = 'done';

  return {
    episodes,
    total: episodes.length,
    seen,
    remaining: ready.length,
    next: ready[0],
    upcoming: unseen.find((episode) => !isAired(episode, today)),
    status,
  };
};

/** Start of the week (Monday, midnight). */
const startOfWeek = (time) => {
  const day = new Date(time);
  day.setHours(0, 0, 0, 0);
  day.setDate(day.getDate() - ((day.getDay() + 6) % 7));
  return day;
};

/** Calculates every number on the stats page. */
export const getStats = (titles, now = Date.now(), weekCount = 12) => {
  const stats = {
    minutes: 0,
    episodes: 0,
    films: 0,
    finishedShows: 0,
    ratings: [0, 0, 0, 0, 0],
    comments: [],
  };
  const watchTimes = [];

  for (const title of titles) {
    const progress = getProgress(title, isoDay(now));
    stats.minutes += progress.seen * (title.minutes || DEFAULT_MINUTES[title.type]);
    if (isShow(title)) {
      stats.episodes += progress.seen;
      if (progress.status === 'done') stats.finishedShows += 1;
    } else {
      stats.films += progress.seen;
    }

    const keys = isShow(title) ? progress.episodes.map((episode) => episode.key) : [WHOLE];
    for (const key of keys) {
      if (title.watched[key] > UNKNOWN_DATE) watchTimes.push(title.watched[key]);
    }
    for (const rating of Object.values(title.ratings)) stats.ratings[rating - 1] += 1;
    for (const [key, comments] of Object.entries(title.comments)) {
      for (const comment of comments) stats.comments.push({ ...comment, key, title });
    }
  }

  const ratingCount = stats.ratings.reduce((sum, count) => sum + count, 0);
  const ratingSum = stats.ratings.reduce((sum, count, index) => sum + count * (index + 1), 0);
  stats.averageRating = ratingCount ? ratingSum / ratingCount : null;
  stats.comments.sort((a, b) => b.at - a.at);

  const weekStarts = Array.from({ length: weekCount }, (_, index) => {
    const week = startOfWeek(now);
    week.setDate(week.getDate() - 7 * (weekCount - 1 - index));
    return week.getTime();
  });
  stats.weeks = weekStarts.map((start, index) => ({
    start,
    count: watchTimes.filter((time) => time >= start && time < (weekStarts[index + 1] ?? Infinity))
      .length,
  }));
  return stats;
};

/**
 * Merges fresh seasons from TMDB into a title.
 * No episode the user has marked, rated or commented on is ever lost.
 */
export const mergeSeasons = (title, freshSeasons) => {
  const merged = freshSeasons.map((season) => ({ ...season }));
  const usedKeys = [title.watched, title.ratings, title.comments]
    .flatMap((record) => Object.keys(record))
    .filter((key) => key !== WHOLE);

  for (const key of usedKeys) {
    const [season, episode] = key.split('-').map(Number);
    while (merged.length < season) merged.push(title.seasons[merged.length] ?? { count: 1 });
    merged[season - 1] = {
      ...merged[season - 1],
      count: Math.max(merged[season - 1].count, episode),
    };
  }
  return merged;
};

const KEY_PATTERN = /^(main|\d+-\d+)$/;
const validEntries = (record) =>
  record && typeof record === 'object'
    ? Object.entries(record).filter(([key]) => KEY_PATTERN.test(key))
    : [];

export const isPosterPath = (path) => /^\/[\w.-]+$/.test(path || '');

/** Genre ids used before version 2. */
const LEGACY_GENRES = {
  dram: 'drama',
  komedi: 'comedy',
  suc: 'crime',
  gerilim: 'thriller',
  bilimkurgu: 'scifi',
  fantastik: 'fantasy',
  aksiyon: 'action',
  korku: 'horror',
  romantik: 'romance',
  animasyon: 'animation',
  tarih: 'history',
  belgesel: 'documentary',
  diger: 'other',
};

/** Brings an entry saved by an older version up to date. */
export const migrateTitle = (title) =>
  LEGACY_GENRES[title.genre] ? { ...title, genre: LEGACY_GENRES[title.genre] } : title;

/** Before version 2 the app was Turkish only, and so was everything it fetched. */
export const needsTranslation = (title, language) =>
  Boolean(title.tmdbId) && (title.language ?? 'tr') !== language;

/**
 * Checks an entry from a backup file. The file may have been edited by hand, so
 * every field is rebuilt. Returns null when the entry isn't recognizable.
 */
export const sanitizeTitle = (raw) => {
  const isKnown =
    raw &&
    typeof raw.title === 'string' &&
    raw.title.trim() &&
    /^[\w-]{1,60}$/.test(raw.id) &&
    (raw.type === 'tv' || raw.type === 'film');
  if (!isKnown) return null;

  const { genre } = migrateTitle(raw);
  const title = createTitle({
    id: raw.id,
    type: raw.type,
    title: raw.title.slice(0, 120),
    year: toInt(raw.year, 1890, 2100),
    minutes: toInt(raw.minutes, 1, 900),
    genre: GENRES.includes(genre) ? genre : 'other',
    summary: String(raw.summary ?? '').slice(0, 1200),
    tmdbId: toInt(raw.tmdbId, 1, 1e10),
    poster: isPosterPath(raw.poster) ? raw.poster : '',
    language: raw.language === 'en' ? 'en' : 'tr',
    customText: Boolean(raw.customText),
    favorite: Boolean(raw.favorite),
    dropped: Boolean(raw.dropped),
    addedAt: Number(raw.addedAt) || Date.now(),
    updatedAt: Number(raw.updatedAt) || Date.now(),
  });
  if (/^data:image\/[\w+]+;base64,[\w+/=]+$/.test(raw.image || '')) title.image = raw.image;

  title.seasons = (Array.isArray(raw.seasons) ? raw.seasons : []).slice(0, 100).map((season) => ({
    count: toInt(season?.count, 1, 2000) ?? 1,
    ...(Array.isArray(season?.episodes) && {
      episodes: season.episodes.slice(0, 2000).map((episode) => ({
        t: String(episode?.t ?? '').slice(0, 160),
        d: isIsoDay(episode?.d) ? episode.d : '',
      })),
    }),
  }));

  for (const [key, time] of validEntries(raw.watched)) {
    title.watched[key] = Number(time) || UNKNOWN_DATE;
  }
  for (const [key, rating] of validEntries(raw.ratings)) {
    const value = toInt(rating, 1, 5);
    if (value) title.ratings[key] = value;
  }
  for (const [key, comments] of validEntries(raw.comments)) {
    if (!Array.isArray(comments)) continue;
    const kept = comments
      .filter((comment) => typeof comment?.text === 'string')
      .map((comment) => ({
        id: /^\w{1,40}$/.test(comment.id) ? comment.id : newId(),
        text: comment.text.slice(0, 4000),
        at: Number(comment.at) || Date.now(),
      }));
    if (kept.length) title.comments[key] = kept;
  }
  return title;
};
