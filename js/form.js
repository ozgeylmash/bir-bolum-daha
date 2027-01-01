/** The dialog for adding and editing shows and movies. */

import { GENRES } from './config.js';
import { t } from './i18n.js';
import { UNKNOWN_DATE, WHOLE, createTitle, listEpisodes } from './model.js';
import { renderPoster } from './posters.js';
import { allTitles, getApiKey, getTitle, putTitle } from './store.js';
import { returnToastToPage, showToast } from './toast.js';
import * as tmdb from './tmdb.js';
import { escapeHtml, foldText, toInt } from './utils.js';

const NEW_SEASON_LENGTH = 10;
const IMAGE_LIMIT = { width: 600, height: 900 };

const element = (id) => document.getElementById(id);
const dialog = element('title-dialog');
const form = element('title-form');

let editingId = null;
let tmdbDetails = null;
let searchResults = [];
let seasonLengths = [];
let pendingRequest = null;
let onSaved = () => {};

const getType = () => (element('type-film').checked ? 'film' : 'tv');

const showStatus = (message) => {
  element('form-error').hidden = true;
  element('form-status').hidden = !message;
  element('form-status').textContent = message;
};
const showError = (message) => {
  element('form-status').hidden = true;
  element('form-error').hidden = false;
  element('form-error').textContent = message;
};

/** Cancels the previous request, so a late answer can't overwrite the form. */
const startRequest = () => {
  pendingRequest?.abort();
  pendingRequest = new AbortController();
  return pendingRequest.signal;
};

const renderSeasonFields = () => {
  element('season-fields').innerHTML = seasonLengths
    .map(
      (length, index) => `
        <label>${t('form.season', index + 1)}
          <input type="number" inputmode="numeric" id="season_${index}" data-season-index="${index}"
            min="1" max="2000" value="${length}">
        </label>`,
    )
    .join('');
};

/** Shows and movies need different fields. */
const updateVisibleFields = () => {
  const isFilm = getType() === 'film';
  element('season-section').hidden = isFilm;
  element('progress-section').hidden = isFilm || Boolean(editingId);
  element('seen-section').hidden = !isFilm || Boolean(editingId);
  element('minutes-label').textContent = isFilm ? t('form.length') : t('form.episodeLength');
};

const fillForm = (title) => {
  element(title.type === 'film' ? 'type-film' : 'type-tv').checked = true;
  element('title-name').value = title.title ?? '';
  element('title-year').value = title.year ?? '';
  element('title-minutes').value = title.minutes ?? '';
  element('title-genre').value = title.genre ?? 'drama';
  element('title-summary').value = title.summary ?? '';
  seasonLengths = title.seasons?.length
    ? title.seasons.map((season) => season.count)
    : [NEW_SEASON_LENGTH];
  renderSeasonFields();
  updateVisibleFields();
};

/** @param {string} [id] Edits this title; without it, starts a new one. */
export const openForm = (id) => {
  pendingRequest?.abort();
  editingId = id ?? null;
  tmdbDetails = null;
  form.reset();
  element('search-results').innerHTML = '';
  showStatus('');
  fillForm(id ? getTitle(id) : { type: 'tv' });

  const canSearch = !id && Boolean(getApiKey());
  element('form-heading').textContent = id ? t('form.editTitle') : t('form.addTitle');
  element('form-submit').textContent = id ? t('common.save') : t('form.add');
  element('search-section').hidden = !canSearch;
  element('key-hint').hidden = Boolean(id) || canSearch;

  dialog.showModal();
  dialog.scrollTop = 0;
  element(canSearch ? 'search-query' : 'title-name').focus();
};

export const closeForm = () => dialog.close();
export const isFormOpen = () => dialog.open;

export const searchTitles = async () => {
  const query = element('search-query').value.trim();
  if (!query) {
    element('search-query').focus();
    return;
  }
  const signal = startRequest();
  element('search-results').innerHTML = '';
  showStatus(t('form.searching'));
  try {
    searchResults = await tmdb.search(query, signal);
    if (!searchResults.length) {
      showStatus(t('form.noResults'));
      return;
    }
    showStatus(t('form.which'));
    element('search-results').innerHTML = searchResults
      .map((result, index) => {
        const facts = [
          result.year,
          t(result.type === 'film' ? 'common.movie' : 'common.show'),
        ].filter(Boolean);
        return `
          <button type="button" data-action="pick-result" data-index="${index}">
            ${renderPoster(result)}
            <span><b>${escapeHtml(result.title)}</b><br><span class="muted small">${facts.join(', ')}</span></span>
          </button>`;
      })
      .join('');
  } catch (error) {
    if (!signal.aborted) showError(tmdb.errorMessage(error));
  }
};

export const pickResult = async (index) => {
  const result = searchResults[index];
  const signal = startRequest();
  element('search-results').innerHTML = '';
  showStatus(t('form.fetching', result.title));
  try {
    tmdbDetails = await tmdb.fetchDetails(result.type, result.tmdbId, signal);
    fillForm(tmdbDetails);
    const episodeCount = tmdbDetails.seasons.reduce((sum, season) => sum + season.count, 0);
    showStatus(
      tmdbDetails.type === 'tv'
        ? t('form.showReady', tmdbDetails.seasons.length, episodeCount)
        : t('form.movieReady'),
    );
    element('form-submit').scrollIntoView({ block: 'end' });
  } catch (error) {
    if (!signal.aborted) showError(tmdb.errorMessage(error));
  }
};

export const addSeason = () => {
  seasonLengths.push(seasonLengths.at(-1) || NEW_SEASON_LENGTH);
  renderSeasonFields();
};
export const removeSeason = () => {
  if (seasonLengths.length === 1) return;
  seasonLengths.pop();
  renderSeasonFields();
};

/** Shrinks an uploaded image so it takes little space on the device. */
const shrinkImage = async (file) => {
  const image = await createImageBitmap(file);
  const scale = Math.min(1, IMAGE_LIMIT.width / image.width, IMAGE_LIMIT.height / image.height);
  const canvas = document.createElement('canvas');
  canvas.width = Math.max(1, Math.round(image.width * scale));
  canvas.height = Math.max(1, Math.round(image.height * scale));
  canvas.getContext('2d').drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', 0.82);
};

const readSeasons = (known = []) =>
  seasonLengths.map((value, index) => {
    const count = toInt(value, 1, 2000) ?? 1;
    const episodes = known[index]?.episodes?.slice(0, count);
    return episodes ? { count, episodes } : { count };
  });

/** Marks everything up to the point entered under "How far have you watched?". */
const markPreviousEpisodes = (title) => {
  const season = toInt(element('progress-season').value, 1, 100);
  const episode = toInt(element('progress-episode').value, 1, 2000);
  if (!season && !episode) return;
  const lastSeason = season ?? 1;
  const lastEpisode = episode ?? Infinity;
  for (const item of listEpisodes(title)) {
    const isBefore = item.season < lastSeason;
    const isInRange = item.season === lastSeason && item.number <= lastEpisode;
    if (isBefore || isInRange) title.watched[item.key] = UNKNOWN_DATE;
  }
};

const isDuplicate = ({ type, title, year }) =>
  allTitles().some(
    (other) =>
      other.type === type && other.year === year && foldText(other.title) === foldText(title),
  );

const submit = async () => {
  const fields = {
    type: getType(),
    title: element('title-name').value.trim(),
    year: toInt(element('title-year').value, 1890, 2100),
    minutes: toInt(element('title-minutes').value, 1, 900),
    genre: element('title-genre').value,
    summary: element('title-summary').value.trim(),
  };
  if (!fields.title) {
    showError(t('form.nameRequired'));
    element('title-name').focus();
    return;
  }
  if (!editingId && isDuplicate(fields)) {
    showError(t('form.duplicate'));
    return;
  }

  const existing = editingId ? structuredClone(getTitle(editingId)) : null;
  const details = !existing && tmdbDetails?.type === fields.type ? tmdbDetails : null;
  const title = existing ?? createTitle();
  const source = existing ?? details;
  if (source && (source.title !== fields.title || source.summary !== fields.summary)) {
    title.customText = true;
  }
  Object.assign(title, fields, { updatedAt: Date.now() });
  if (details) {
    Object.assign(title, {
      tmdbId: details.tmdbId,
      language: details.language,
      poster: details.poster,
      refreshedAt: Date.now(),
    });
  }

  const file = element('title-image').files[0];
  if (file) {
    try {
      title.image = await shrinkImage(file);
    } catch {
      showError(t('form.imageFailed'));
      return;
    }
  }

  if (title.type === 'tv') {
    title.seasons = readSeasons((existing ?? details)?.seasons);
    if (!existing) markPreviousEpisodes(title);
  } else {
    title.seasons = [];
    if (!existing && element('title-seen').checked) title.watched[WHOLE] = Date.now();
  }

  dialog.close();
  putTitle(title);
  showToast(t(existing ? 'toast.saved' : 'toast.added'));
  if (!existing) onSaved(title);
};

/** Called again whenever the language changes. */
export const renderGenreOptions = () => {
  element('title-genre').innerHTML = GENRES.map(
    (genre) => `<option value="${genre}">${t(`genre.${genre}`)}</option>`,
  ).join('');
};

/** @param {{onSaved: (title: import('./model.js').Title) => void}} handlers */
export const initForm = (handlers) => {
  onSaved = handlers.onSaved;
  renderGenreOptions();

  form.addEventListener('submit', (event) => {
    event.preventDefault();
    submit();
  });
  form.addEventListener('input', (event) => {
    const { seasonIndex } = event.target.dataset;
    if (seasonIndex) seasonLengths[seasonIndex] = event.target.value;
  });
  form.addEventListener('change', (event) => {
    if (event.target.name === 'type') updateVisibleFields();
  });
  element('search-query').addEventListener('keydown', (event) => {
    if (event.key !== 'Enter') return;
    event.preventDefault();
    searchTitles();
  });
  dialog.addEventListener('close', () => {
    pendingRequest?.abort();
    returnToastToPage();
  });
};
