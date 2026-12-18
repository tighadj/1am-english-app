import { readLegacyV21 } from './legacy-v21-reader.js';
export async function migrateV1({ db, storage, now = () => new Date().toISOString() }) {
  const legacy = readLegacyV21(storage);
  if (!legacy.found) return { status:'COMPLETED', counts:{profiles:0,courseProgress:0}, sourceFound:false };
  const d=legacy.data;
  const profile={profileId:'current',name:d.name || '',className:d.cls || '1AM 1',legacyVersion:'v21',updatedAt:now()};
  const progress=[];
  for (const [key,value] of Object.entries(d.seq || {})) {
    progress.push({progressId:`legacy-${key}`,sequenceId:key.replace('seq','sequence-'),correct:Number.isFinite(value.correct)?value.correct:0,exam:value.exam ?? null,legacyVersion:'v21',updatedAt:now()});
  }
  const existing=await db.get('meta','migration-v21');
  if (existing?.status==='COMPLETED') return {status:'COMPLETED',counts:existing.counts,sourceFound:true,alreadyMigrated:true};
  await db.put('meta',{id:'migration-v21',status:'IN_PROGRESS',startedAt:now()},'migration-v21');
  try {
    await db.transaction(['profiles','courseProgress','settings','meta'],'readwrite',async stores=>{
      await stores.profiles.put(profile,'current');
      for(const item of progress) await stores.courseProgress.put(item,item.progressId);
      await stores.settings.put({id:'legacy-xp',value:Number.isFinite(d.xp)?d.xp:0},'legacy-xp');
      await stores.settings.put({id:'legacy-badges',value:Number.isInteger(d.badges)?d.badges:0},'legacy-badges');
    });
    const counts={profiles:await db.count('profiles'),courseProgress:await db.count('courseProgress')};
    if(counts.profiles<1 || counts.courseProgress<progress.length) throw new Error('Post-migration record count verification failed');
    const result={id:'migration-v21',status:'COMPLETED',completedAt:now(),counts,sourceFingerprintLength:legacy.raw.length};
    await db.put('meta',result,'migration-v21');
    return {...result,sourceFound:true};
  } catch(error) {
    await db.put('meta',{id:'migration-v21',status:'FAILED',failedAt:now(),errorMessage:error.message},'migration-v21').catch(()=>{});
    throw error;
  }
}
