/** Saving the library to a file and restoring it. */

import { APP_ID } from './config.js';
import { sanitizeTitle } from './model.js';
import { allTitles } from './store.js';
import { isoDay } from './utils.js';

const FORMAT_VERSION = 1;

/** Opens the share sheet on iPhone; downloads the file where sharing isn't supported. */
export const exportBackup = async () => {
  const content = JSON.stringify({
    app: APP_ID,
    version: FORMAT_VERSION,
    exportedAt: new Date().toISOString(),
    titles: allTitles(),
  });
  const file = new File([content], `${APP_ID}-backup-${isoDay()}.json`, {
    type: 'application/json',
  });

  if (navigator.canShare?.({ files: [file] })) {
    try {
      await navigator.share({ files: [file] });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }

  const link = document.createElement('a');
  link.href = URL.createObjectURL(file);
  link.download = file.name;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
};

/** Returns the valid titles in a backup file, or throws if the file isn't a backup. */
export const readBackup = async (file) => {
  const backup = JSON.parse(await file.text());
  const titles = backup.titles.map(sanitizeTitle).filter(Boolean);
  if (backup.app !== APP_ID || !titles.length) throw new Error('Invalid backup');
  return titles;
};
