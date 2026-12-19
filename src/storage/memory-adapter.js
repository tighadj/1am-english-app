export class InMemoryAdapter {
  constructor({ stores = [], failWrites = false } = {}) { this.data = new Map(stores.map(s => [s, new Map()])); this.failWrites = failWrites; }
  async open() { return this; }
  #map(name) { if (!this.data.has(name)) throw new Error(`Unknown object store: ${name}`); return this.data.get(name); }
  #write() { if (this.failWrites) { const e = new Error('Mock write failure'); e.name = 'QuotaExceededError'; throw e; } }
  async get(s,k) { return structuredClone(this.#map(s).get(k)); }
  async getAll(s) { return [...this.#map(s).values()].map(value => structuredClone(value)); }
  async count(s) { return this.#map(s).size; }
  async put(s,v,k=v.id) { this.#write(); this.#map(s).set(k,structuredClone(v)); return k; }
  async add(s,v,k=v.id) { this.#write(); if (this.#map(s).has(k)) { const e=new Error('Key already exists'); e.name='ConstraintError'; throw e; } this.#map(s).set(k,structuredClone(v)); return k; }
  async delete(s,k) { this.#write(); return this.#map(s).delete(k); }
  async transaction(names, mode, callback) {
    const snapshot = new Map(names.map(n => [n,new Map([...this.#map(n)].map(([k,v])=>[k,structuredClone(v)]))]));
    const facade = Object.fromEntries(names.map(n => [n, {
      get: async k => structuredClone(snapshot.get(n).get(k)), getAll: async () => [...snapshot.get(n).values()].map(value => structuredClone(value)), count: async () => snapshot.get(n).size,
      put: async (v,k=v.id) => { if(mode!=='readwrite') throw new Error('Readonly transaction'); this.#write(); snapshot.get(n).set(k,structuredClone(v)); return k; },
      add: async (v,k=v.id) => { if(mode!=='readwrite') throw new Error('Readonly transaction'); this.#write(); if(snapshot.get(n).has(k)) {const e=new Error('Key exists');e.name='ConstraintError';throw e;} snapshot.get(n).set(k,structuredClone(v)); return k; },
      delete: async k => { if(mode!=='readwrite') throw new Error('Readonly transaction'); this.#write(); return snapshot.get(n).delete(k); }
    }]));
    const result = await callback(facade);
    if (mode === 'readwrite') for (const [n,m] of snapshot) this.data.set(n,m);
    return result;
  }
  close() {}
}
