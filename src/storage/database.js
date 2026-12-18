import { IndexedDBAdapter } from './indexeddb-adapter.js';

export const DATABASE_NAME = '1am-english-learning';
export const SCHEMA_VERSION = 1;
export const STORE_NAMES = Object.freeze(['profiles','courseProgress','activityAttempts','xpEvents','badges','remediationResults','portfolioItems','settings','meta']);

export class StorageError extends Error {
  constructor(message, cause) { super(message, { cause }); this.name = 'StorageError'; }
}

export class StorageDatabase {
  constructor(adapter) {
    if (!adapter) throw new TypeError('A storage adapter is required');
    this.adapter = adapter;
  }
  static async open({ adapter, indexedDB = globalThis.indexedDB, name = DATABASE_NAME, version = SCHEMA_VERSION } = {}) {
    const backend = adapter || new IndexedDBAdapter({ indexedDB, name, version, stores: STORE_NAMES });
    await backend.open();
    return new StorageDatabase(backend);
  }
  get(store, key) { return this.#run(() => this.adapter.get(store, key)); }
  getAll(store) { return this.#run(() => this.adapter.getAll(store)); }
  count(store) { return this.#run(() => this.adapter.count(store)); }
  put(store, value, key) { return this.#run(() => this.adapter.put(store, value, key)); }
  add(store, value, key) { return this.#run(() => this.adapter.add(store, value, key)); }
  delete(store, key) { return this.#run(() => this.adapter.delete(store, key)); }
  transaction(stores, mode, callback) { return this.#run(() => this.adapter.transaction(stores, mode, callback)); }
  async #run(operation) {
    try { return await operation(); }
    catch (error) {
      if (error instanceof StorageError) throw error;
      const quota = error?.name === 'QuotaExceededError';
      throw new StorageError(quota ? 'Storage quota exceeded; data was not saved.' : 'Storage operation failed; data was not saved.', error);
    }
  }
  close() { this.adapter.close?.(); }
}
