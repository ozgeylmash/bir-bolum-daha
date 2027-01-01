/** Visual pieces shared by several screens. */

import { formatDate, t } from '../i18n.js';
import { WHOLE, getProgress, isShow } from '../model.js';
import { renderPoster } from '../posters.js';
import { escapeHtml } from '../utils.js';

const ICONS = {
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  back: '<path d="M15 5l-7 7 7 7"/>',
  heart:
    '<path class="heart" d="M12 20S4 15 4 9.2A4.2 4.2 0 0 1 12 7a4.2 4.2 0 0 1 8 2.2C20 15 12 20 12 20z"/>',
  edit: '<path d="M4 20l1-4L16 5l3 3L8 19z"/>',
  trash: '<path d="M5 7h14M10 7V4h4v3M7 7l1 13h8l1-13"/>',
  refresh: '<path d="M19 8a8 8 0 0 0-14 1M5 4v5h5M5 16a8 8 0 0 0 14-1M19 20v-5h-5"/>',
  stop: '<path d="M5 5h14v14H5z"/>',
  comment: '<path d="M4 5h16v11H10l-5 4v-4H4z"/>',
};

export const icon = (name) =>
  `<svg class="icon" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name]}</svg>`;

export const starIcon = () => `
  <svg class="star" viewBox="0 0 24 24" aria-hidden="true">
    <path d="M12 2.5l2.9 6.2 6.8.8-5 4.6 1.4 6.7L12 17.4l-6.1 3.4 1.4-6.7-5-4.6 6.8-.8z"/>
  </svg>`;

/** A screen with only a heading and a sentence, for empty states and errors. */
export const renderMessage = (heading, text = '') => `
  <header class="page-header">
    <div class="container">
      <h1>${heading}</h1>
      <p class="lead">${text}</p>
    </div>
  </header>`;

export const renderProgressBar = ({ seen, total }) =>
  `<span class="progress"><i style="width:${total ? (seen / total) * 100 : 0}%"></i></span>`;

export const renderCheckButton = ({ id, key, checked, label, disabled = false }) => `
  <button class="round-button" data-action="toggle-watched" data-id="${id}" data-key="${key}"
    aria-pressed="${Boolean(checked)}" aria-label="${escapeHtml(label)}" ${disabled ? 'disabled' : ''}>
    ${icon('check')}
  </button>`;

export const renderRating = (id, key, value = 0) => `
  <div class="rating" role="group" aria-label="${t('rating.group')}">
    ${[1, 2, 3, 4, 5]
      .map(
        (star) => `
          <button class="${star <= value ? 'is-on' : ''}" data-action="rate" data-id="${id}"
            data-key="${key}" data-value="${star}" aria-pressed="${star === value}"
            aria-label="${t('rating.stars', star)}">${starIcon()}</button>`,
      )
      .join('')}
  </div>`;

/** Comments and the box for a new one. Unfinished text is kept in ui.drafts. */
export const renderComments = (title, key, ui) => {
  const draftId = `new_${title.id}_${key}`;
  const target = `data-id="${title.id}" data-key="${key}"`;

  const renderComment = (comment) => {
    const editId = `edit_${comment.id}`;
    if (ui.editingComment === comment.id) {
      return `
        <div class="comment-form">
          <textarea id="${editId}" rows="3" maxlength="4000" aria-label="${t('comment.edit')}">${escapeHtml(ui.drafts[editId] ?? comment.text)}</textarea>
          <div class="button-row">
            <button class="chip-button" data-action="save-comment" ${target} data-comment="${comment.id}">${t('common.save')}</button>
            <button class="chip-button" data-action="cancel-comment">${t('common.cancel')}</button>
          </div>
        </div>`;
    }
    return `
      <article>
        <p>${escapeHtml(comment.text)}</p>
        <div>
          <time>${formatDate(comment.at)}</time>
          <button data-action="edit-comment" data-comment="${comment.id}">${t('common.edit')}</button>
          <button data-action="delete-comment" ${target} data-comment="${comment.id}">${t('common.delete')}</button>
        </div>
      </article>`;
  };

  return `
    <div class="comments">
      ${(title.comments[key] ?? []).map(renderComment).join('')}
      <div class="comment-form">
        <textarea id="${draftId}" rows="2" maxlength="4000" aria-label="${t('comment.write')}"
          placeholder="${t('comment.placeholder')}">${escapeHtml(ui.drafts[draftId] ?? '')}</textarea>
        <button class="button" data-action="add-comment" ${target}>${t('comment.submit')}</button>
      </div>
    </div>`;
};

/** Poster card used in the library and on the home screen. */
export const renderCard = (title) => {
  const progress = getProgress(title);
  const rating = title.ratings[WHOLE];
  const state = isShow(title)
    ? t('library.progress', progress.seen, progress.total)
    : progress.seen
      ? t('library.watched')
      : t('common.movie');
  return `
    <button class="card" data-action="open" data-id="${title.id}" aria-label="${escapeHtml(title.title)}">
      ${renderPoster(title)}
      <span class="card-caption">
        <b>${escapeHtml(title.title)}</b>
        <span class="card-facts">${state}${rating ? `<span>${starIcon()}${rating}</span>` : ''}</span>
        ${isShow(title) && progress.seen ? renderProgressBar(progress) : ''}
      </span>
    </button>`;
};
