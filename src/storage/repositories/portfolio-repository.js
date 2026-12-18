import { BaseRepository } from './base-repository.js';
export class PortfolioRepository extends BaseRepository { constructor(db){super(db,'portfolioItems','itemId');} saveItem(item){return this.save(item);} deleteItem(itemId){return this.remove(itemId);} }
