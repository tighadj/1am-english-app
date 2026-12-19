export const LEGACY_STORAGE_KEY = '1am_store_v21';
export class LegacyDataError extends Error { constructor(message){super(message);this.name='LegacyDataError';} }
export function readLegacyV21(storage = globalThis.localStorage) {
  if (!storage || typeof storage.getItem !== 'function') throw new TypeError('A Storage-compatible object is required');
  const raw = storage.getItem(LEGACY_STORAGE_KEY);
  if (raw == null) return { found:false, raw:null, data:null };
  let data; try { data=JSON.parse(raw); } catch { throw new LegacyDataError('Legacy v21 data is not valid JSON'); }
  if (!data || typeof data !== 'object' || Array.isArray(data)) throw new LegacyDataError('Legacy v21 root must be an object');
  if (data.name !== undefined && typeof data.name !== 'string') throw new LegacyDataError('Legacy name must be a string');
  if (data.cls !== undefined && typeof data.cls !== 'string') throw new LegacyDataError('Legacy cls must be a string');
  if (data.xp !== undefined && (!Number.isFinite(data.xp) || data.xp < 0)) throw new LegacyDataError('Legacy xp must be a non-negative number');
  if (data.badges !== undefined && (!Number.isInteger(data.badges) || data.badges < 0)) throw new LegacyDataError('Legacy badges must be a non-negative integer');
  if (data.seq !== undefined) {
    if (!data.seq || typeof data.seq !== 'object' || Array.isArray(data.seq)) throw new LegacyDataError('Legacy seq must be an object');
    for (const [key, entry] of Object.entries(data.seq)) {
      if (!/^seq[1-3]$/.test(key) || !entry || typeof entry !== 'object' || Array.isArray(entry)) throw new LegacyDataError(`Unsupported legacy sequence entry: ${key}`);
      if (entry.correct !== undefined && (!Number.isFinite(entry.correct) || entry.correct < 0)) throw new LegacyDataError(`Invalid correct counter in ${key}`);
      if (entry.exam !== undefined && entry.exam !== null && (typeof entry.exam !== 'object' || Array.isArray(entry.exam))) throw new LegacyDataError(`Invalid exam payload in ${key}`);
    }
  }
  return { found:true, raw, data };
}
