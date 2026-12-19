import { readLegacyV21, LegacyDataError } from "./legacy-v21-reader.js";
import { migrateV1 } from "./migration-v1.js";

export const MIGRATION_STATUS = Object.freeze({
  NOT_STARTED: "NOT_STARTED",
  IN_PROGRESS: "IN_PROGRESS",
  COMPLETED: "COMPLETED",
  FAILED: "FAILED",
  NEEDS_REVIEW: "NEEDS_REVIEW"
});

export class MigrationManager {
  constructor({ db, storage }) {
    if (!db || !storage) throw new TypeError("db and storage are required");
    this.db = db;
    this.storage = storage;
  }
  async getStatus() {
    return (await this.db.get("meta", "migration-v21"))?.status || MIGRATION_STATUS.NOT_STARTED;
  }
  async run() {
    const previous = await this.db.get("meta", "migration-v21");
    if (previous?.status === MIGRATION_STATUS.COMPLETED) {
      return { ...previous, alreadyMigrated: true };
    }
    try {
      readLegacyV21(this.storage);
      return await migrateV1({ db: this.db, storage: this.storage });
    } catch (error) {
      if (error instanceof LegacyDataError) {
        const result = { id: "migration-v21", status: MIGRATION_STATUS.NEEDS_REVIEW, errorMessage: error.message, sourceKey: "1am_store_v21" };
        await this.db.put("meta", result, "migration-v21");
        return result;
      }
      return { status: MIGRATION_STATUS.FAILED, error };
    }
  }
}
