/** The Watch screen: next episode, shows in progress, upcoming episodes and the watchlist. */

import { formatDate, t } from '../i18n.js';
import { WHOLE, getProgress, isShow } from '../model.js';
import { renderBackdrop, renderPoster } from '../posters.js';
import { allTitles, byRecent } from '../store.js';
import { escapeHtml } from '../utils.js';
import { icon, renderCard, renderCheckButton, renderProgressBar } from './parts.js';

const episodeCode = (episode) => t('episode.code', episode.season, episode.number);
const episodeLine = (episode) =>
  episodeCode(episode) + (episode.name ? `, ${escapeHtml(episode.name)}` : '');

const renderWelcome = () => `
  <header class="page-header">
    <div class="container welcome">
      <div>
        <h1>${t('welcome.title')}</h1>
        <p class="lead">${t('welcome.text')}</p>
        <button class="button button-light" data-action="add">${t('welcome.action')}</button>
      </div>
      <div class="poster-fan" aria-hidden="true">
        ${['crime', 'scifi', 'fantasy']
          .map((genre) => renderPoster({ title: t(`genre.${genre}`), genre }))
          .join('')}
      </div>
    </div>
  </header>`;

/** The large suggestion on top: the show watched last, or the first title waiting. */
const renderFeatured = (title, isContinuing) => {
  if (!title) {
    return `
      <header class="page-header">
        <div class="container">
          <h1>${t('home.allWatched')}</h1>
          <p class="lead">${t('home.allWatchedText')}</p>
          <button class="button button-light" data-action="add">${t('common.addTitle')}</button>
        </div>
      </header>`;
  }
  const progress = getProgress(title);
  const { next, remaining } = progress;
  const details = isShow(title)
    ? `<p class="featured-episode"><b>${episodeCode(next)}</b>${next.name ? escapeHtml(next.name) : ''}</p>
       ${renderProgressBar(progress)}
       <p class="featured-note">${t('episode.remaining', remaining)}</p>`
    : `<p class="featured-note">${title.minutes ? t('movie.minutes', title.minutes) : t('common.movie')}</p>`;
  return `
    <header class="page-header">
      ${renderBackdrop(title)}
      <div class="container">
        <h1 class="featured-heading">${isContinuing ? t('home.next') : t('home.start')}</h1>
        <div class="featured">
          <button data-action="open" data-id="${title.id}" aria-label="${escapeHtml(t('home.open', title.title))}">
            ${renderPoster(title)}
          </button>
          <div>
            <h2>${escapeHtml(title.title)}</h2>
            ${details}
            <button class="button button-light" data-action="toggle-watched" data-id="${title.id}"
              data-key="${next?.key ?? WHOLE}">${icon('check')}${t('home.watched')}</button>
          </div>
        </div>
      </div>
    </header>`;
};

const renderRow = (title, episode, { bar = '', aside }) => `
  <div class="row">
    <button data-action="open" data-id="${title.id}" aria-hidden="true" tabindex="-1">${renderPoster(title)}</button>
    <button class="row-body" data-action="open" data-id="${title.id}">
      <b>${escapeHtml(title.title)}</b>
      <span class="muted small">${episodeLine(episode)}</span>
      ${bar}
    </button>
    ${aside}
  </div>`;

const renderSection = (heading, content, style = 'panel') =>
  `<section><h2>${heading}</h2><div class="${style}">${content}</div></section>`;

export const renderHome = () => {
  const titles = allTitles()
    .sort(byRecent)
    .map((title) => ({ title, progress: getProgress(title) }));
  if (!titles.length) return renderWelcome();

  const continuing = titles.filter(({ progress }) => progress.status === 'now' && progress.next);
  const waiting = titles.filter(({ progress }) => progress.status === 'later');
  const upcoming = titles
    .filter(({ progress }) => progress.status !== 'dropped' && !progress.next && progress.upcoming)
    .sort((a, b) => a.progress.upcoming.airDate.localeCompare(b.progress.upcoming.airDate));

  const featured =
    continuing[0] ?? waiting.find(({ title, progress }) => !isShow(title) || progress.next);
  const others = continuing.slice(1);
  const rest = waiting.filter((entry) => entry !== featured);

  const sections = [
    others.length &&
      renderSection(
        t('home.continue'),
        others
          .map(({ title, progress }) =>
            renderRow(title, progress.next, {
              bar: renderProgressBar(progress),
              aside: renderCheckButton({
                id: title.id,
                key: progress.next.key,
                label: `${title.title}: ${t('episode.watchedLabel', progress.next.season, progress.next.number)}`,
              }),
            }),
          )
          .join(''),
      ),
    upcoming.length &&
      renderSection(
        t('home.upcoming'),
        upcoming
          .map(({ title, progress }) =>
            renderRow(title, progress.upcoming, {
              aside: `<b class="small">${formatDate(progress.upcoming.airDate)}</b>`,
            }),
          )
          .join(''),
      ),
    rest.length &&
      renderSection(
        t('home.waiting'),
        rest.map(({ title }) => renderCard(title)).join(''),
        'strip',
      ),
  ];

  return `
    ${renderFeatured(featured?.title, continuing.length > 0)}
    <div class="container">${sections.filter(Boolean).join('')}</div>`;
};
