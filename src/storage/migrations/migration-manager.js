import { readLegacyV21, LegacyDataError } from './legacy-v21-reader.js';
import { migrateV1 } from './migration-v1.js';
export const MIGRATION_STATUS=Object.freeze({NOT_STARTED:'NOT_STARTED',IN_PROGRESS:'IN_PROGRESS',COMPLETED:'COMPLETED',FAILED:'FAILED',NEEDS_REVIEW:'NEEDS_REVIEW'});
export class MigrationManager {
  constructor({db,storage}){this.db=db;this.storage=storage;}
  async getStatus(){return (await this.db.get('meta','migration-v21'))?.status || MIGRATION_STATUS.NOT_STARTED;}
  async run(){
    try { readLegacyV21(this.storage); }
    catch(error){ if(error instanceof LegacyDataError){await this.db.put('meta',{id:'migration-v21',status:'NEEDS_REVIEW',errorMessage:error.message},'migration-v21');return {status:MIGRATION_STATUS.NEEDS_REVIEW,error};} throw error; }
    try{return await migrateV1({db:this.db,storage:this.storage});}
    catch(error){return {status:MIGRATION_STATUS.FAILED,error};}
  }
}
