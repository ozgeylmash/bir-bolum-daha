/** The page of a show or movie: episodes, ratings and comments. */

import { formatDate, t } from '../i18n.js';
import { UNKNOWN_DATE, WHOLE, getProgress, isAired, isShow } from '../model.js';
import { renderBackdrop, renderPoster } from '../posters.js';
import { getApiKey, getTitle } from '../store.js';
import { escapeHtml, isoDay } from '../utils.js';
import {
  icon,
  renderCheckButton,
  renderComments,
  renderMessage,
  renderProgressBar,
  renderRating,
  starIcon,
} from './parts.js';

const renderDateField = (title, key) => {
  const time = title.watched[key];
  if (!time) return '';
  return `
    <label class="field">${t('details.watchDate')}
      <input type="date" id="date_${title.id}_${key}" data-date-key="${key}" data-id="${title.id}"
        max="${isoDay()}" value="${time > UNKNOWN_DATE ? isoDay(time) : ''}">
    </label>`;
};

const renderHeader = (title, progress) => {
  const facts = [
    title.year,
    t(`genre.${title.genre}`),
    isShow(title) ? t('details.seasons', title.seasons.length) : t('common.movie'),
    title.minutes && t('details.minutes', title.minutes),
  ].filter(Boolean);
  return `
    <header class="page-header title-header">
      ${renderBackdrop(title)}
      <div class="container">
        <button class="back-button" data-action="back">${icon('back')}${t('common.back')}</button>
        <div class="title-heading">
          ${renderPoster(title)}
          <div>
            <h1>${escapeHtml(title.title)}</h1>
            <p>${escapeHtml(facts.join(', '))}</p>
            ${isShow(title) ? `<p>${t('details.progress', progress.seen, progress.total)}</p>${renderProgressBar(progress)}` : ''}
          </div>
        </div>
      </div>
    </header>`;
};

const renderActions = (title, ui) => {
  const isRefreshing = ui.refreshing.has(title.id);
  const id = `data-id="${title.id}"`;
  return `
    <div class="button-row">
      <button class="chip-button" data-action="toggle-favorite" ${id} aria-pressed="${Boolean(title.favorite)}">${icon('heart')}${t('details.favorite')}</button>
      <button class="chip-button" data-action="edit" ${id}>${icon('edit')}${t('common.edit')}</button>
      <button class="chip-button" data-action="toggle-dropped" ${id} aria-pressed="${Boolean(title.dropped)}">${icon('stop')}${title.dropped ? t('details.dropped') : t('details.drop')}</button>
      <button class="chip-button" data-action="delete" ${id}>${icon('trash')}${t('common.delete')}</button>
      ${
        getApiKey()
          ? `<button class="chip-button" data-action="refresh" ${id} ${isRefreshing ? 'disabled' : ''}>${icon('refresh')}${isRefreshing ? t('details.refreshing') : t('details.refresh')}</button>`
          : ''
      }
    </div>`;
};

const renderFilmStatus = (title) => {
  const isWatched = Boolean(title.watched[WHOLE]);
  return `
    <div class="panel title-line">
      <button class="button ${isWatched ? 'button-soft' : ''}" data-action="toggle-watched"
        data-id="${title.id}" data-key="${WHOLE}" aria-pressed="${isWatched}">
        ${icon('check')}${isWatched ? t('details.unmarkWatched') : t('details.markWatched')}
      </button>
      ${renderDateField(title, WHOLE)}
    </div>`;
};

const renderEpisode = (title, episode, ui) => {
  const { key } = episode;
  const isWatched = Boolean(title.watched[key]);
  const isOpen = ui.openEpisode[title.id] === key;
  const rating = title.ratings[key];
  const commentCount = title.comments[key]?.length;
  const facts = [
    episode.airDate && `<span>${formatDate(episode.airDate)}</span>`,
    rating && `<span>${starIcon()}${rating}</span>`,
    commentCount && `<span>${icon('comment')}${commentCount}</span>`,
  ].filter(Boolean);

  return `
    <div class="episode">
      <span class="episode-number">${episode.number}</span>
      <button class="episode-body" data-action="open-episode" data-id="${title.id}" data-key="${key}" aria-expanded="${isOpen}">
        <b>${escapeHtml(episode.name || t('episode.unnamed', episode.number))}</b>
        <span class="episode-facts">${facts.join('') || `<span>${t('episode.hint')}</span>`}</span>
      </button>
      ${renderCheckButton({
        id: title.id,
        key,
        checked: isWatched,
        disabled: !isWatched && !isAired(episode),
        label: t('episode.watchedLabel', episode.season, episode.number),
      })}
      ${
        isOpen
          ? `<div class="episode-panel">
              <div><b>${t('details.yourRating')}</b>${renderRating(title.id, key, rating)}</div>
              ${renderDateField(title, key)}
              <div><b>${t('details.yourComments')}</b>${renderComments(title, key, ui)}</div>
            </div>`
          : ''
      }
    </div>`;
};

/** Unless the user picked another, the season of the next episode is open. */
export const getOpenSeason = (title, ui) => {
  const { next, upcoming } = getProgress(title);
  return ui.openSeason[title.id] ?? (next ?? upcoming)?.season ?? title.seasons.length;
};

const renderSeasons = (title, progress, ui) => {
  const openSeason = getOpenSeason(title, ui);
  return title.seasons
    .map((_, index) => {
      const number = index + 1;
      const episodes = progress.episodes.filter((episode) => episode.season === number);
      const seen = episodes.filter((episode) => title.watched[episode.key]).length;
      const isComplete =
        seen > 0 && episodes.every((episode) => title.watched[episode.key] || !isAired(episode));
      const isOpen = openSeason === number;
      return `
        <div class="season panel">
          <div class="season-header">
            <button data-action="open-season" data-id="${title.id}" data-season="${number}" aria-expanded="${isOpen}">
              <b>${t('details.season', number)}</b> <span class="muted">${seen}/${episodes.length}</span>
              ${renderProgressBar({ seen, total: episodes.length })}
            </button>
            <button class="round-button" data-action="toggle-season" data-id="${title.id}" data-season="${number}"
              aria-pressed="${isComplete}"
              aria-label="${t(isComplete ? 'details.unmarkSeason' : 'details.markSeason', number)}">${icon('check')}</button>
          </div>
          ${isOpen ? episodes.map((episode) => renderEpisode(title, episode, ui)).join('') : ''}
        </div>`;
    })
    .join('');
};

export const renderDetails = (id, ui) => {
  const title = getTitle(id);
  if (!title) {
    return renderMessage(t('details.missing'), t('details.missingText'));
  }
  const progress = getProgress(title);
  return `
    ${renderHeader(title, progress)}
    <div class="container">
      ${renderActions(title, ui)}
      ${title.summary ? `<p class="summary">${escapeHtml(title.summary)}</p>` : ''}
      ${isShow(title) ? '' : renderFilmStatus(title)}
      <div class="panel title-line">
        <h3>${t('details.yourRating')}</h3>
        ${renderRating(title.id, WHOLE, title.ratings[WHOLE])}
      </div>
      ${isShow(title) ? `<section><h2>${t('details.episodes')}</h2>${renderSeasons(title, progress, ui)}</section>` : ''}
      <section>
        <h2>${t('details.yourComments')}</h2>
        ${renderComments(title, WHOLE, ui)}
      </section>
    </div>`;
};
