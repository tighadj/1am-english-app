import { BaseRepository } from './base-repository.js';
export class ProgressRepository extends BaseRepository { constructor(db){super(db,'courseProgress','progressId');} saveProgress(progress){return this.save(progress);} }
