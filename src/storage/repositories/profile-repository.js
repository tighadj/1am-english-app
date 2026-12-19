import { BaseRepository } from './base-repository.js';
export class ProfileRepository extends BaseRepository { constructor(db){super(db,'profiles','profileId');} getCurrent(){return this.get('current');} saveProfile(profile){return this.save({...profile,profileId:'current'});} }
