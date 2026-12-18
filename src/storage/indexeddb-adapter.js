import { StorageError } from './database.js';

const requestResult = (request) => new Promise((resolve, reject) => {
  request.onsuccess = () => resolve(request.result);
  request.onerror = () => reject(request.error || new Error('IndexedDB request failed'));
});

export class IndexedDBAdapter {
  constructor({ indexedDB = globalThis.indexedDB, name, version, stores }) {
    if (!indexedDB) throw new StorageError('IndexedDB is unavailable in this environment.');
    Object.assign(this, { indexedDB, name, version, stores });
    this.db = null;
  }
  async open() {
    this.db = await new Promise((resolve, reject) => {
      const request = this.indexedDB.open(this.name, this.version);
      request.onupgradeneeded = () => {
        const db = request.result;
        for (const store of this.stores) if (!db.objectStoreNames.contains(store)) db.createObjectStore(store);
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => reject(request.error || new Error('Unable to open IndexedDB'));
      request.onblocked = () => reject(new Error('IndexedDB upgrade is blocked by another tab'));
    });
    return this;
  }
  #store(name, mode = 'readonly') { if (!this.db?.objectStoreNames.contains(name)) throw new Error(`Unknown object store: ${name}`); return this.db.transaction(name, mode).objectStore(name); }
  get(name, key) { return requestResult(this.#store(name).get(key)); }
  getAll(name) { return requestResult(this.#store(name).getAll()); }
  count(name) { return requestResult(this.#store(name).count()); }
  put(name, value, key) { const s = this.#store(name, 'readwrite'); return requestResult(key === undefined ? s.put(value) : s.put(value, key)); }
  add(name, value, key) { const s = this.#store(name, 'readwrite'); return requestResult(key === undefined ? s.add(value) : s.add(value, key)); }
  delete(name, key) { return requestResult(this.#store(name, 'readwrite').delete(key)); }
  async transaction(names, mode, callback) {
    const tx = this.db.transaction(names, mode);
    const facade = Object.fromEntries(names.map(name => [name, {
      get: key => requestResult(tx.objectStore(name).get(key)),
      getAll: () => requestResult(tx.objectStore(name).getAll()),
      put: (value, key) => requestResult(key === undefined ? tx.objectStore(name).put(value) : tx.objectStore(name).put(value, key)),
      add: (value, key) => requestResult(key === undefined ? tx.objectStore(name).add(value) : tx.objectStore(name).add(value, key)),
      delete: key => requestResult(tx.objectStore(name).delete(key)),
      count: () => requestResult(tx.objectStore(name).count())
    }]));
    const completion = new Promise((resolve, reject) => {
      tx.oncomplete = resolve;
      tx.onabort = tx.onerror = () => reject(tx.error || new Error('IndexedDB transaction aborted'));
    });
    let result;
    try { result = await callback(facade); }
    catch (error) {
      try { tx.abort(); } catch {}
      await completion.catch(() => {});
      throw error;
    }
    await completion;
    return result;
  }
  close() { this.db?.close(); }
}
