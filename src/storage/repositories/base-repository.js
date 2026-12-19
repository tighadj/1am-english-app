export class BaseRepository {
  constructor(db, store, keyField = 'id') { this.db=db; this.store=store; this.keyField=keyField; }
  get(id) { return this.db.get(this.store,id); }
  list() { return this.db.getAll(this.store); }
  save(record) { if (!record || record[this.keyField] == null) throw new TypeError(`${this.keyField} is required`); return this.db.put(this.store,record,record[this.keyField]); }
  remove(id) { return this.db.delete(this.store,id); }
}
