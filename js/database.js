/**
 * A thin layer over IndexedDB.
 * Everything stays on the user's device; nothing is sent to a server.
 */

import { APP_ID } from './config.js';

const VERSION = 1;
const TITLES = 'titles';
const SETTINGS = 'settings';

let connection = null;

const connect = () => {
  connection ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(APP_ID, VERSION);
    request.onupgradeneeded = () => {
      request.result.createObjectStore(TITLES, { keyPath: 'id' });
      request.result.createObjectStore(SETTINGS);
    };
    request.onsuccess = () => {
      // iOS may close the connection of a backgrounded app; the next operation reopens it.
      request.result.onclose = () => {
        connection = null;
      };
      resolve(request.result);
    };
    request.onerror = () => {
      connection = null;
      reject(request.error);
    };
  });
  return connection;
};

const run = async (storeName, mode, operation) => {
  const database = await connect();
  return new Promise((resolve, reject) => {
    let transaction;
    try {
      transaction = database.transaction(storeName, mode);
    } catch (error) {
      connection = null;
      reject(error);
      return;
    }
    const request = operation(transaction.objectStore(storeName));
    transaction.oncomplete = () => resolve(request.result);
    transaction.onerror = () => reject(transaction.error);
    transaction.onabort = () => reject(transaction.error);
  });
};

export const loadTitles = () => run(TITLES, 'readonly', (store) => store.getAll());
export const saveTitle = (title) => run(TITLES, 'readwrite', (store) => store.put(title));
export const deleteTitle = (id) => run(TITLES, 'readwrite', (store) => store.delete(id));
export const loadSetting = (key) => run(SETTINGS, 'readonly', (store) => store.get(key));
export const saveSetting = (key, value) =>
  run(SETTINGS, 'readwrite', (store) => store.put(value, key));
