/** The Library screen: search, filters and sorting. */

import { getLocale, t } from '../i18n.js';
import { WHOLE, getProgress } from '../model.js';
import { allTitles, byRecent } from '../store.js';
import { escapeHtml, foldText } from '../utils.js';
import { renderCard } from './parts.js';

const TYPES = ['tv', 'film'];
const STATUSES = ['now', 'later', 'done', 'favorite', 'dropped'];
const SORTS = {
  recent: byRecent,
  added: (a, b) => b.addedAt - a.addedAt,
  name: (a, b) => a.title.localeCompare(b.title, getLocale()),
  rating: (a, b) => (b.ratings[WHOLE] ?? 0) - (a.ratings[WHOLE] ?? 0) || byRecent(a, b),
};

const matches = (title, { query, type, status }) => {
  if (query && !foldText(title.title).includes(foldText(query))) return false;
  if (type && title.type !== type) return false;
  if (status === 'favorite') return Boolean(title.favorite);
  return !status || getProgress(title).status === status;
};

/** Redrawn on its own while searching, so the keyboard stays open. */
export const renderGrid = (filters) => {
  const titles = allTitles().filter((title) => matches(title, filters));
  if (titles.length) {
    return `<div class="grid">${titles.sort(SORTS[filters.sort]).map(renderCard).join('')}</div>`;
  }
  return allTitles().length
    ? `<div class="empty">
        <p>${t('library.noMatches')}</p>
        <button class="button button-soft" data-action="clear-filters">${t('library.clearFilters')}</button>
      </div>`
    : `<div class="empty">
        <p>${t('library.empty')}</p>
        <button class="button" data-action="add">${t('common.addTitle')}</button>
      </div>`;
};

const renderFilters = (name, values, selected) =>
  values
    .map(
      (value) => `
        <button data-action="filter" data-name="${name}" data-value="${value}"
          aria-pressed="${selected === value}">${t(`filter.${value}`)}</button>`,
    )
    .join('');

export const renderLibrary = ({ filters }) => `
  <header class="page-header">
    <div class="container">
      <h1>${t('library.title')}</h1>
      <div class="search-row">
        <input id="library-search" type="search" placeholder="${t('library.search')}"
          aria-label="${t('library.search')}"
          value="${escapeHtml(filters.query)}">
        <select id="library-sort" aria-label="${t('library.sort')}">
          ${Object.keys(SORTS)
            .map(
              (value) =>
                `<option value="${value}" ${filters.sort === value ? 'selected' : ''}>${t(`sort.${value}`)}</option>`,
            )
            .join('')}
        </select>
      </div>
    </div>
  </header>
  <div class="container">
    <div class="filters">
      ${renderFilters('type', TYPES, filters.type)}
      ${renderFilters('status', STATUSES, filters.status)}
    </div>
    <div id="library-grid">${renderGrid(filters)}</div>
  </div>`;
