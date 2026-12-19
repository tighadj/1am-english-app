import { BaseRepository } from './base-repository.js';
export class XpEventsRepository extends BaseRepository { constructor(db){super(db,'xpEvents','eventId');} async recordEvent(event){if(!event?.eventId) throw new TypeError('eventId is required'); return this.db.add(this.store,event,event.eventId);} }
