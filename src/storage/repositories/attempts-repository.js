import { BaseRepository } from './base-repository.js';
export class AttemptsRepository extends BaseRepository { constructor(db){super(db,'activityAttempts','attemptId');} saveAttempt(attempt){return this.save(attempt);} }
