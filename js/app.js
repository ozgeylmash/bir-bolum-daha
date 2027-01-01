/**
 * Entry point: routing, drawing and user actions.
 *
 * Buttons declare what they do with a data-action attribute. A single listener
 * picks that up and calls the matching function in `actions` below.
 */

import { exportBackup, readBackup } from './backup.js';
import { REFRESH_INTERVAL_MS } from './config.js';
import * as form from './form.js';
import { getLanguage, setLanguage, t, translatePage } from './i18n.js';
import {
  UNKNOWN_DATE,
  WHOLE,
  getProgress,
  isAired,
  isShow,
  mergeSeasons,
  needsTranslation,
} from './model.js';
import { watchBrokenPosters } from './posters.js';
import * as store from './store.js';
import { showToast } from './toast.js';
import * as tmdb from './tmdb.js';
import { newId } from './utils.js';
import { getOpenSeason, renderDetails } from './views/details.js';
import { renderHome } from './views/home.js';
import { renderGrid, renderLibrary } from './views/library.js';
import { renderMessage } from './views/parts.js';
import { renderStats } from './views/stats.js';

const FILTERS_KEY = 'library-filters';
const main = document.getElementById('main');

/** State that concerns only the screen, not the library itself. */
const ui = {
  status: 'loading',
  filters: { query: '', type: '', status: '', sort: 'recent' },
  openSeason: {},
  openEpisode: {},
  drafts: {},
  editingComment: null,
  refreshing: new Set(),
};
let hasPendingRender = false;
let visitedPages = 0;

/* Routing -------------------------------------------------------------- */

const getRoute = () => {
  const hash = location.hash.slice(1);
  if (hash.startsWith('title-')) return { page: 'title', id: hash.slice('title-'.length) };
  return { page: ['library', 'stats'].includes(hash) ? hash : 'watch' };
};

const navigate = (hash) => {
  visitedPages += 1;
  location.hash = hash;
};
const openTitle = (id) => navigate(`title-${id}`);

/* Drawing -------------------------------------------------------------- */

const isTyping = () =>
  main.contains(document.activeElement) &&
  /^(INPUT|TEXTAREA|SELECT)$/.test(document.activeElement.tagName);

const renderPage = ({ page, id }) => {
  if (ui.status === 'loading') return renderMessage(t('loading.title'));
  if (ui.status === 'unavailable') {
    return renderMessage(t('unavailable.title'), t('unavailable.text'));
  }
  if (page === 'title') return renderDetails(id, ui);
  if (page === 'library') return renderLibrary(ui);
  if (page === 'stats') return renderStats();
  return renderHome();
};

const render = () => {
  hasPendingRender = false;
  const route = getRoute();
  document.body.dataset.page = route.page;
  const activeTab = route.page === 'title' ? 'library' : route.page;
  for (const link of document.querySelectorAll('.navigation a')) {
    if (link.hash === `#${activeTab}`) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  }

  // Redrawing must not lose a keyboard user's place or the scroll position of the filters.
  const focused = document.activeElement;
  const focusKey =
    focused?.dataset.action && main.contains(focused) ? JSON.stringify(focused.dataset) : null;
  const filterScroll = main.querySelector('.filters')?.scrollLeft ?? 0;

  main.innerHTML = renderPage(route);

  if (filterScroll) main.querySelector('.filters')?.scrollTo(filterScroll, 0);
  if (focusKey) {
    [...main.querySelectorAll('[data-action]')]
      .find((button) => JSON.stringify(button.dataset) === focusKey)
      ?.focus({ preventScroll: true });
  }
};

/** Changes that arrive in the background wait while the user is typing. */
const renderWhenIdle = () => {
  if (isTyping()) hasPendingRender = true;
  else render();
};

const renderLibraryGrid = () => {
  document.getElementById('library-grid').innerHTML = renderGrid(ui.filters);
};

const saveFilters = () => {
  const { query, ...lasting } = ui.filters;
  try {
    localStorage.setItem(FILTERS_KEY, JSON.stringify(lasting));
  } catch {
    // Remembering filters is a convenience; the app works fine without it.
  }
};
const loadFilters = () => {
  try {
    Object.assign(ui.filters, JSON.parse(localStorage.getItem(FILTERS_KEY)));
  } catch {
    // A damaged entry is ignored and the default filters are used.
  }
};

/* TMDB updates --------------------------------------------------------- */

const undo = (previous) => ({ label: t('common.undo'), run: () => store.putTitle(previous) });

/** Brings a title up to date with TMDB, keeping watch marks, ratings and comments. */
const refreshTitle = async (id) => {
  const title = store.getTitle(id);
  const tmdbId = title.tmdbId ?? (await tmdb.findId(title));
  const details = await tmdb.fetchDetails(title.type, tmdbId);
  if (!store.getTitle(id)) return;
  store.updateTitle(
    id,
    (draft) => {
      draft.tmdbId = tmdbId;
      if (needsTranslation(draft, details.language) && !draft.customText) {
        draft.title = details.title || draft.title;
        draft.summary = details.summary || draft.summary;
      }
      draft.language = details.language;
      draft.refreshedAt = Date.now();
      draft.poster = details.poster || draft.poster;
      draft.minutes ??= details.minutes;
      if (isShow(draft) && details.seasons.length) {
        draft.seasons = mergeSeasons(draft, details.seasons);
      }
    },
    { touch: false, defer: true },
  );
};

const isStale = (title) => {
  if (!title.tmdbId) return false;
  if (needsTranslation(title, getLanguage())) return true;
  const age = Date.now() - (title.refreshedAt ?? 0);
  return isShow(title) && !title.dropped && age > REFRESH_INTERVAL_MS;
};

let isRefreshing = false;

/** Quietly refreshes followed shows once a day, and everything after a language change. */
const refreshStaleTitles = async () => {
  if (isRefreshing || !store.getApiKey()) return;
  isRefreshing = true;
  const attempted = new Set();
  const attemptKey = (title) => `${title.id} ${getLanguage()}`;
  const findNext = () =>
    store.allTitles().find((title) => isStale(title) && !attempted.has(attemptKey(title)));

  // Looked up again each time, because the language may change along the way.
  for (let title = findNext(); title && navigator.onLine !== false; title = findNext()) {
    attempted.add(attemptKey(title));
    try {
      await refreshTitle(title.id);
    } catch (error) {
      // The user didn't ask for this, so errors stay silent and it tries again next time.
      if (error.status !== 404) break;
    }
  }
  isRefreshing = false;
};

/* User actions ---------------------------------------------------------- */

const toggleWatched = ({ id, key }) => {
  const title = store.getTitle(id);
  const wasWatched = Boolean(title.watched[key]);
  const { episodes } = getProgress(title);
  const index = episodes.findIndex((episode) => episode.key === key);
  const episode = episodes[index];
  const skipped = wasWatched
    ? []
    : episodes.slice(0, Math.max(index, 0)).filter((item) => !title.watched[item.key]);

  // Marking the last episode of a season must not switch the open season.
  if (episode && getRoute().page === 'title') ui.openSeason[id] ??= episode.season;

  const previous = store.updateTitle(id, (draft) => {
    if (wasWatched) delete draft.watched[key];
    else draft.watched[key] = Date.now();
  });

  if (skipped.length) {
    showToast(t('toast.watched'), {
      label: t('toast.markPrevious', skipped.length),
      run: () =>
        store.updateTitle(id, (draft) => {
          for (const item of skipped) draft.watched[item.key] = UNKNOWN_DATE;
        }),
    });
    return;
  }
  const watchedMessage = episode
    ? t('episode.watchedLabel', episode.season, episode.number)
    : t('toast.watched');
  showToast(wasWatched ? t('toast.unwatched') : watchedMessage, undo(previous));
};

const toggleSeason = ({ id, season }) => {
  const title = store.getTitle(id);
  const episodes = getProgress(title).episodes.filter((item) => item.season === Number(season));
  const unwatched = episodes.filter((item) => !title.watched[item.key] && isAired(item));
  if (!unwatched.length && !episodes.some((item) => title.watched[item.key])) {
    showToast(t('toast.seasonUnaired'));
    return;
  }
  ui.openSeason[id] ??= getOpenSeason(title, ui);
  const previous = store.updateTitle(id, (draft) => {
    if (unwatched.length) for (const item of unwatched) draft.watched[item.key] = UNKNOWN_DATE;
    else for (const item of episodes) delete draft.watched[item.key];
  });
  const message = unwatched.length ? 'toast.seasonWatched' : 'toast.seasonUnwatched';
  showToast(t(message, season), undo(previous));
};

const addComment = ({ id, key }) => {
  const field = document.getElementById(`new_${id}_${key}`);
  const text = field.value.trim();
  if (!text) {
    field.focus();
    return;
  }
  delete ui.drafts[field.id];
  store.updateTitle(id, (draft) => {
    draft.comments[key] ??= [];
    draft.comments[key].push({ id: newId(), text, at: Date.now() });
  });
  showToast(t('toast.commentSaved'));
};

const saveComment = ({ id, key, comment: commentId }) => {
  const field = document.getElementById(`edit_${commentId}`);
  const text = field.value.trim();
  if (!text) return;
  delete ui.drafts[field.id];
  ui.editingComment = null;
  store.updateTitle(id, (draft) => {
    const comment = draft.comments[key]?.find((item) => item.id === commentId);
    if (comment) comment.text = text;
  });
};

const deleteComment = ({ id, key, comment: commentId }) => {
  const previous = store.updateTitle(id, (draft) => {
    draft.comments[key] = draft.comments[key].filter((item) => item.id !== commentId);
    if (!draft.comments[key].length) delete draft.comments[key];
  });
  showToast(t('toast.commentDeleted'), undo(previous));
};

const refreshFromButton = async ({ id }) => {
  ui.refreshing.add(id);
  render();
  try {
    await refreshTitle(id);
    showToast(t('toast.upToDate'));
  } catch (error) {
    showToast(tmdb.errorMessage(error));
  } finally {
    ui.refreshing.delete(id);
    renderWhenIdle();
  }
};

const saveApiKey = async () => {
  const field = document.getElementById('api-key');
  const key = field.value.trim();
  if (!key) {
    field.focus();
    return;
  }
  showToast(t('toast.keyChecking'));
  try {
    await tmdb.verifyKey(key);
    await store.setApiKey(key);
  } catch (error) {
    showToast(error?.status === 401 ? t('toast.keyInvalid') : t('toast.keyUnchecked'));
    return;
  }
  field.blur();
  render();
  showToast(t('toast.keySaved'));
  refreshStaleTitles();
};

/** Switches the interface right away; TMDB text follows in the background. */
const changeLanguage = (language) => {
  setLanguage(language);
  translatePage();
  form.renderGenreOptions();
  render();
  document.getElementById(`language-${language}`)?.focus({ preventScroll: true });
  showToast(t('toast.language'));
  refreshStaleTitles();
};

const importBackup = async (file) => {
  let titles;
  try {
    titles = await readBackup(file);
  } catch {
    showToast(t('toast.backupInvalid'));
    return;
  }
  const previous = new Map(titles.map(({ id }) => [id, store.getTitle(id)]));
  store.putTitles(titles);
  showToast(t('toast.backupLoaded', titles.length), {
    label: t('common.undo'),
    run: () => {
      for (const [id, title] of previous) if (!title) store.removeTitle(id);
      store.putTitles([...previous.values()].filter(Boolean));
    },
  });
};

const actions = {
  add: () => form.openForm(),
  edit: ({ id }) => form.openForm(id),
  'close-form': () => form.closeForm(),
  'dismiss-install': () => {
    document.getElementById('install-hint').hidden = true;
  },
  search: () => form.searchTitles(),
  'pick-result': ({ index }) => form.pickResult(Number(index)),
  'add-season': () => form.addSeason(),
  'remove-season': () => form.removeSeason(),
  'open-settings': () => {
    form.closeForm();
    if (getRoute().page !== 'stats') navigate('stats');
    // The screen is drawn by the address change event, so wait a moment.
    setTimeout(() => {
      document.getElementById('settings')?.scrollIntoView();
      document.getElementById('api-key')?.focus();
    }, 80);
  },

  open: ({ id }) => openTitle(id),
  'open-comment': ({ id, key }) => {
    if (key !== WHOLE) {
      ui.openSeason[id] = Number(key.split('-')[0]);
      ui.openEpisode[id] = key;
    }
    openTitle(id);
  },
  back: () => {
    if (!visitedPages) {
      navigate('library');
      return;
    }
    visitedPages -= 1;
    history.back();
  },

  'toggle-watched': toggleWatched,
  'toggle-season': toggleSeason,
  'open-season': ({ id, season }) => {
    const isOpen = getOpenSeason(store.getTitle(id), ui) === Number(season);
    ui.openSeason[id] = isOpen ? 0 : Number(season);
    render();
  },
  'open-episode': ({ id, key }) => {
    ui.openEpisode[id] = ui.openEpisode[id] === key ? null : key;
    ui.openSeason[id] = Number(key.split('-')[0]);
    render();
  },
  rate: ({ id, key, value }) =>
    store.updateTitle(id, (draft) => {
      // Tapping the same star again clears the rating.
      if (draft.ratings[key] === Number(value)) delete draft.ratings[key];
      else draft.ratings[key] = Number(value);
    }),
  'toggle-favorite': ({ id }) =>
    store.updateTitle(id, (draft) => {
      draft.favorite = !draft.favorite;
    }),
  'toggle-dropped': ({ id }) =>
    store.updateTitle(id, (draft) => {
      draft.dropped = !draft.dropped;
    }),
  refresh: refreshFromButton,
  delete: ({ id }) => {
    navigate('library');
    showToast(t('toast.deleted'), undo(store.removeTitle(id)));
  },

  'add-comment': addComment,
  'edit-comment': ({ comment }) => {
    ui.editingComment = comment;
    render();
    document.getElementById(`edit_${comment}`)?.focus();
  },
  'cancel-comment': () => {
    delete ui.drafts[`edit_${ui.editingComment}`];
    ui.editingComment = null;
    render();
  },
  'save-comment': saveComment,
  'delete-comment': deleteComment,

  filter: ({ name, value }) => {
    ui.filters[name] = ui.filters[name] === value ? '' : value;
    saveFilters();
    render();
  },
  'clear-filters': () => {
    Object.assign(ui.filters, { query: '', type: '', status: '' });
    saveFilters();
    render();
  },

  'save-key': saveApiKey,
  'export-backup': exportBackup,
  'import-backup': () => document.getElementById('backup-file').click(),
};

/* Events ----------------------------------------------------------------- */

document.addEventListener('click', (event) => {
  const button = event.target.closest('[data-action]');
  if (button && ui.status === 'ready') actions[button.dataset.action]?.({ ...button.dataset });
});

main.addEventListener('input', ({ target }) => {
  if (target.id === 'library-search') {
    ui.filters.query = target.value;
    renderLibraryGrid();
  } else if (target.tagName === 'TEXTAREA') {
    ui.drafts[target.id] = target.value;
  }
});

main.addEventListener('change', ({ target }) => {
  if (target.id === 'library-sort') {
    ui.filters.sort = target.value;
    saveFilters();
    renderLibraryGrid();
  } else if (target.name === 'language') {
    changeLanguage(target.value);
  } else if (target.id === 'backup-file' && target.files[0]) {
    importBackup(target.files[0]);
  } else if (target.dataset.dateKey) {
    const time = target.value ? new Date(`${target.value}T12:00`).getTime() : UNKNOWN_DATE;
    // Redrawing right away would close the open date picker.
    store.updateTitle(
      target.dataset.id,
      (draft) => {
        draft.watched[target.dataset.dateKey] = time;
      },
      { defer: true },
    );
  }
});

main.addEventListener('focusout', () => {
  // If focus is moving to another field, drawing waits a little longer.
  setTimeout(() => {
    if (hasPendingRender && !isTyping()) render();
  }, 200);
});

window.addEventListener('hashchange', () => {
  ui.editingComment = null;
  window.scrollTo(0, 0);
  render();
  // The new screen fades in, unless the user prefers reduced motion.
  if (!matchMedia('(prefers-reduced-motion: reduce)').matches) {
    main.animate([{ opacity: 0.4 }, { opacity: 1 }], { duration: 220, easing: 'ease-out' });
  }
});

document.addEventListener('visibilitychange', () => {
  if (document.hidden || ui.status !== 'ready') return;
  // The app may stay open for days; episodes that have aired since should appear.
  if (!form.isFormOpen()) renderWhenIdle();
  refreshStaleTitles();
});

/* Start ------------------------------------------------------------------ */

/** On iPhone, Safari and the Home Screen app keep separate libraries, so installing comes first. */
const showInstallHint = () => {
  const isInstalled = matchMedia('(display-mode: standalone)').matches || navigator.standalone;
  const isApplePhone = /iPhone|iPad/.test(navigator.userAgent);
  document.getElementById('install-hint').hidden = isInstalled || !isApplePhone;
};

const start = async () => {
  store.configure({
    onChange: ({ defer }) => (defer ? renderWhenIdle() : render()),
    onSaveError: (error, retry) =>
      showToast(
        error?.name === 'QuotaExceededError' ? t('toast.storageFull') : t('toast.saveFailed'),
        { label: t('common.retry'), run: retry },
      ),
  });
  translatePage();
  form.initForm({ onSaved: (title) => openTitle(title.id) });
  watchBrokenPosters();
  showInstallHint();
  loadFilters();
  render();

  try {
    await store.load();
    ui.status = 'ready';
  } catch {
    ui.status = 'unavailable';
  }
  render();

  // Asks the browser not to clear the library when the device runs low on space.
  navigator.storage?.persist?.().catch(() => {});
  navigator.serviceWorker?.register('sw.js').catch(() => {});
  refreshStaleTitles();
};

start();
