import assert from 'node:assert/strict';
import { test } from 'node:test';

import {
  UNKNOWN_DATE,
  WHOLE,
  createTitle,
  getProgress,
  getStats,
  mergeSeasons,
  migrateTitle,
  needsTranslation,
  sanitizeTitle,
} from '../js/model.js';

const TODAY = '2027-01-15';

const createShow = (fields = {}) =>
  createTitle({
    title: 'Example',
    minutes: 50,
    seasons: [
      { count: 2 },
      {
        count: 2,
        episodes: [
          { t: 'Return', d: '2027-01-10' },
          { t: 'Finale', d: '2027-02-01' },
        ],
      },
    ],
    ...fields,
  });

test('the next episode is the first unwatched one that has aired', () => {
  const progress = getProgress(createShow({ watched: { '1-1': 1, '1-2': 1 } }), TODAY);
  assert.equal(progress.next.key, '2-1');
  assert.equal(progress.next.name, 'Return');
  assert.equal(progress.upcoming.key, '2-2');
  assert.equal(progress.remaining, 1);
  assert.equal(progress.status, 'now');
});

test('a show is not finished while it has unaired episodes', () => {
  const watched = { '1-1': 1, '1-2': 1, '2-1': 1 };
  const progress = getProgress(createShow({ watched }), TODAY);
  assert.equal(progress.next, undefined);
  assert.equal(progress.status, 'now');
  assert.equal(getProgress(createShow({ watched }), '2027-02-02').next.key, '2-2');
});

test('a dropped show stays dropped however much was watched', () => {
  assert.equal(getProgress(createShow({ dropped: true }), TODAY).status, 'dropped');
});

test('a movie is finished in one step', () => {
  const film = createTitle({ type: 'film', title: 'Movie' });
  assert.equal(getProgress(film).status, 'later');
  film.watched[WHOLE] = Date.now();
  assert.equal(getProgress(film).status, 'done');
});

test('stats add up time, average rating and weeks', () => {
  const now = new Date(2027, 0, 15, 12).getTime();
  const stats = getStats(
    [
      createShow({ watched: { '1-1': now, '1-2': UNKNOWN_DATE }, ratings: { '1-1': 4 } }),
      createTitle({
        type: 'film',
        title: 'Movie',
        minutes: 100,
        watched: { [WHOLE]: now },
        ratings: { [WHOLE]: 5 },
      }),
    ],
    now,
  );
  assert.equal(stats.minutes, 200);
  assert.equal(stats.episodes, 2);
  assert.equal(stats.films, 1);
  assert.equal(stats.averageRating, 4.5);
  assert.equal(stats.weeks.length, 12);
  assert.equal(
    stats.weeks.at(-1).count,
    2,
    'episodes with no known date are left out of the weeks',
  );
});

test('refreshing never loses marked episodes', () => {
  const show = createShow({ watched: { '2-2': 1 }, comments: { '3-1': [] } });
  const merged = mergeSeasons(show, [{ count: 2 }, { count: 1 }]);
  assert.deepEqual(
    merged.map((season) => season.count),
    [2, 2, 1],
  );
});

test('invalid fields in a backup are dropped', () => {
  const title = sanitizeTitle({
    ...createShow(),
    id: 'abc',
    genre: 'unknown',
    poster: 'https://example.com/a.jpg',
    image: 'javascript:alert(1)',
    ratings: { '1-1': 9, '1-2': 3, bad: 5 },
    watched: { '"><img>': 1, '1-1': 5 },
  });
  assert.equal(title.genre, 'other');
  assert.equal(title.poster, '');
  assert.equal(title.image, undefined);
  assert.deepEqual(title.ratings, { '1-2': 3 });
  assert.deepEqual(title.watched, { '1-1': 5 });
  assert.equal(sanitizeTitle({ id: 'a b', type: 'tv', title: 'X' }), null);
});

test('genres saved by older versions are converted', () => {
  assert.equal(migrateTitle(createShow({ genre: 'suc' })).genre, 'crime');
  assert.equal(migrateTitle(createShow({ genre: 'crime' })).genre, 'crime');
});

test('only titles fetched from TMDB in another language need translation', () => {
  assert.equal(needsTranslation(createShow(), 'en'), false);
  assert.equal(
    needsTranslation(createShow({ tmdbId: 1 }), 'en'),
    true,
    'older entries are Turkish',
  );
  assert.equal(needsTranslation(createShow({ tmdbId: 1, language: 'en' }), 'en'), false);
});
