/** The Stats screen: watching statistics and settings. */

import { LANGUAGES, formatDate, formatNumber, formatShortDate, getLanguage, t } from '../i18n.js';
import { WHOLE, getStats } from '../model.js';
import { allTitles, getApiKey } from '../store.js';
import { escapeHtml } from '../utils.js';
import { renderMessage } from './parts.js';

const renderTotalTime = (minutes) => {
  const days = Math.floor(minutes / 1440);
  const hours = Math.floor((minutes % 1440) / 60);
  const parts = days
    ? [
        [days, t('stats.days', days)],
        [hours, t('stats.hours', hours)],
      ]
    : [
        [hours, t('stats.hours', hours)],
        [minutes % 60, t('stats.minutes')],
      ];
  return parts.map(([value, unit]) => `<b>${value}<small>${unit}</small></b>`).join('');
};

const renderWeeks = (weeks) => {
  const highest = Math.max(1, ...weeks.map((week) => week.count));
  return `
    <div class="week-chart">
      ${weeks
        .map(
          ({ start, count }) => `
            <div title="${t('stats.weekCount', formatShortDate(start), count)}">
              ${count || ''}<i style="height:${(count / highest) * 86}%"></i>
            </div>`,
        )
        .join('')}
    </div>
    <div class="week-axis"><span>${t('stats.week', formatShortDate(weeks[0].start))}</span><span>${t('stats.thisWeek')}</span></div>
    <p class="muted small">${t('stats.weeksNote')}</p>`;
};

const renderRatings = (ratings) => {
  const highest = Math.max(1, ...ratings);
  return [5, 4, 3, 2, 1]
    .map((star) => {
      const count = ratings[star - 1];
      return `
        <div class="rating-row">
          <span>${t('rating.stars', star)}</span>
          <span><i style="width:${(count / highest) * 100}%"></i></span>
          <b>${count}</b>
        </div>`;
    })
    .join('');
};

const shorten = (text, limit = 220) => (text.length > limit ? `${text.slice(0, limit)}…` : text);

const renderRecentComments = (comments) =>
  comments
    .slice(0, 8)
    .map(({ title, key, text, at }) => {
      const episode = key === WHOLE ? '' : `${t('episode.code', ...key.split('-'))}, `;
      return `
        <button class="recent-comment" data-action="open-comment" data-id="${title.id}" data-key="${key}">
          <b>${escapeHtml(title.title)}</b> <span class="muted small">${episode}${formatDate(at)}</span>
          <p>${escapeHtml(shorten(text))}</p>
        </button>`;
    })
    .join('');

const externalLink = (url, text) => `<a href="${url}" target="_blank" rel="noopener">${text}</a>`;

const renderLanguageChoice = () => `
  <div class="segmented" role="radiogroup" aria-label="${t('settings.language')}">
    ${Object.entries(LANGUAGES)
      .map(
        ([code, name]) => `
          <label>
            <input type="radio" name="language" id="language-${code}" value="${code}"
              ${code === getLanguage() ? 'checked' : ''}>
            <span lang="${code}">${name}</span>
          </label>`,
      )
      .join('')}
  </div>`;

const renderSettings = () => `
  <div class="container">
    <section id="settings">
      <h2>${t('settings.title')}</h2>
      <div class="panel settings">
        <div>
          <b>${t('settings.language')}</b>
          ${renderLanguageChoice()}
        </div>
        <div>
          <label class="field" for="api-key">${t('settings.key')}</label>
          <div class="input-with-button">
            <input id="api-key" type="password" autocomplete="off" autocapitalize="off" spellcheck="false"
              placeholder="${getApiKey() ? t('settings.keySaved') : t('settings.keyPlaceholder')}">
            <button class="button" data-action="save-key">${t('common.save')}</button>
          </div>
          <p class="muted small">
            ${t('settings.keyHelp', externalLink('https://www.themoviedb.org/settings/api', t('settings.keyLink')))}
          </p>
        </div>
        <div>
          <p><b>${t('settings.backup')}</b><br>${t('settings.backupText')}</p>
          <div class="button-row">
            <button class="chip-button" data-action="export-backup">${t('settings.export')}</button>
            <button class="chip-button" data-action="import-backup">${t('settings.import')}</button>
          </div>
          <input type="file" id="backup-file" accept=".json,application/json" hidden>
        </div>
        <p class="muted small">
          ${t('settings.credits', externalLink('https://www.themoviedb.org', 'TMDB'))}
          This product uses the TMDB API but is not endorsed or certified by TMDB.
        </p>
      </div>
    </section>
  </div>`;

export const renderStats = () => {
  const stats = getStats(allTitles());
  const hasActivity =
    stats.episodes || stats.films || stats.comments.length || stats.ratings.some(Boolean);
  if (!hasActivity) {
    return renderMessage(t('stats.title'), t('stats.emptyText')) + renderSettings();
  }

  const average = stats.averageRating ? formatNumber(stats.averageRating) : '–';
  const figures = [
    [stats.episodes, t('stats.episodes', stats.episodes)],
    [stats.films, t('stats.movies', stats.films)],
    [stats.finishedShows, t('stats.finished', stats.finishedShows)],
    [average, t('stats.average')],
  ];
  return `
    <header class="page-header">
      <div class="container">
        <h1>${t('stats.time')}</h1>
        <div class="total-time">${renderTotalTime(stats.minutes)}</div>
        <div class="figures">
          ${figures.map(([value, label]) => `<div><b>${value}</b><span>${label}</span></div>`).join('')}
        </div>
      </div>
    </header>
    <div class="container">
      <div class="columns">
        <section><h2>${t('stats.weeks')}</h2><div class="panel">${renderWeeks(stats.weeks)}</div></section>
        <section><h2>${t('stats.ratings')}</h2><div class="panel">${renderRatings(stats.ratings)}</div></section>
      </div>
      ${stats.comments.length ? `<section><h2>${t('stats.comments')}</h2><div class="panel">${renderRecentComments(stats.comments)}</div></section>` : ''}
    </div>
    ${renderSettings()}`;
};
