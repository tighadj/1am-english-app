import { BaseRepository } from './base-repository.js';
export class BadgesRepository extends BaseRepository { constructor(db){super(db,'badges','badgeId');} }
