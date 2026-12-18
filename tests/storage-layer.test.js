import test from 'node:test';
import assert from 'node:assert/strict';
import { StorageDatabase, STORE_NAMES, InMemoryAdapter, ProfileRepository, ProgressRepository, AttemptsRepository, XpEventsRepository, PortfolioRepository, MigrationManager, MIGRATION_STATUS, LEGACY_STORAGE_KEY } from '../src/storage/index.js';

async function setup(options={}) { const adapter=new InMemoryAdapter({stores:STORE_NAMES,...options}); const db=await StorageDatabase.open({adapter}); return {db,adapter}; }
const fakeStorage = value => ({value, getItem(key){assert.equal(key,LEGACY_STORAGE_KEY);return this.value;}, setItem(){throw new Error('legacy source must not be written');}, removeItem(){throw new Error('legacy source must not be removed');}});

test('creates nine stores and saves/reads learner profile and course progress',async()=>{
 const {db,adapter}=await setup(); assert.equal(adapter.data.size,9);
 const profiles=new ProfileRepository(db); await profiles.saveProfile({name:'Learner'}); assert.deepEqual(await profiles.getCurrent(),{name:'Learner',profileId:'current'});
 const progress=new ProgressRepository(db); await progress.saveProgress({progressId:'p1',sequenceId:'sequence-1',completed:2}); assert.equal((await progress.get('p1')).completed,2);
});
test('stores multiple attempts without replacing earlier attempts',async()=>{const {db}=await setup();const repo=new AttemptsRepository(db);await repo.saveAttempt({attemptId:'a1',answer:'a'});await repo.saveAttempt({attemptId:'a2',answer:'b'});assert.equal((await repo.list()).length,2);});
test('rejects duplicate XP eventId values',async()=>{const {db}=await setup();const repo=new XpEventsRepository(db);await repo.recordEvent({eventId:'evt-1',points:5});await assert.rejects(repo.recordEvent({eventId:'evt-1',points:5}),e=>e.cause?.name==='ConstraintError');assert.equal(await db.count('xpEvents'),1);});
test('saves and locally deletes portfolio items',async()=>{const {db}=await setup();const repo=new PortfolioRepository(db);await repo.saveItem({itemId:'work-1',title:'My work'});assert.equal((await repo.get('work-1')).title,'My work');await repo.deleteItem('work-1');assert.equal(await repo.get('work-1'),undefined);});
test('migrates legacy v21 data, records status, and preserves the source',async()=>{
 const raw=JSON.stringify({name:'Amine',cls:'1AM 2',xp:25,badges:2,seq:{seq1:{correct:4,exam:null},seq2:{correct:1,exam:{score:8}}}});const storage=fakeStorage(raw);const {db}=await setup();const manager=new MigrationManager({db,storage});
 const result=await manager.run();assert.equal(result.status,MIGRATION_STATUS.COMPLETED);assert.equal(await manager.getStatus(),'COMPLETED');assert.equal(storage.getItem(LEGACY_STORAGE_KEY),raw);
 assert.equal((await db.get('profiles','current')).name,'Amine');assert.equal(await db.count('courseProgress'),2);assert.equal((await db.get('settings','legacy-xp')).value,25);
});
test('handles write failure without reporting a successful save',async()=>{const {db}=await setup({failWrites:true});const repo=new ProfileRepository(db);await assert.rejects(repo.saveProfile({name:'No save'}),e=>e.name==='StorageError' && /not saved/.test(e.message));assert.equal(await db.count('profiles'),0);});
test('marks malformed legacy JSON as NEEDS_REVIEW without touching source',async()=>{const storage=fakeStorage('{bad json');const {db}=await setup();const manager=new MigrationManager({db,storage});const result=await manager.run();assert.equal(result.status,MIGRATION_STATUS.NEEDS_REVIEW);assert.equal(storage.getItem(LEGACY_STORAGE_KEY),'{bad json');});
test('records COMPLETED when no legacy source exists',async()=>{const storage=fakeStorage(null);const {db}=await setup();const manager=new MigrationManager({db,storage});const result=await manager.run();assert.equal(result.status,MIGRATION_STATUS.COMPLETED);assert.equal(await manager.getStatus(),MIGRATION_STATUS.COMPLETED);});
