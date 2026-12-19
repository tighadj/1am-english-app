import { loadCourse } from "../content/course-loader.js";
import { StorageDatabase, DATABASE_NAME, SCHEMA_VERSION, STORE_NAMES, IndexedDBAdapter, ProfileRepository, ProgressRepository, AttemptsRepository, XpEventsRepository, BadgesRepository, PortfolioRepository, MigrationManager, MIGRATION_STATUS } from "../storage/index.js";
import { ActivityEngine, FeedbackEngine, XpEngine, BadgesEngine, ProgressEngine, RemediationEngine, evaluateAnswer } from "../engines/index.js";
import { createSpeechService } from "../services/speech/speech-service.js";
import { PortfolioService } from "../services/portfolio-service.js";
import { createPrintService } from "../services/print-service.js";
import { createExportService } from "../services/export-service.js";

export async function bootstrapApp({
  baseUrl = new URL("../../", import.meta.url),
  fetchImpl = globalThis.fetch,
  indexedDB = globalThis.indexedDB,
  storage = globalThis.localStorage
} = {}) {
  const asset = path => new URL(path, baseUrl).href;
  const adapter = new IndexedDBAdapter({ indexedDB, name: DATABASE_NAME, version: SCHEMA_VERSION, stores: STORE_NAMES });
  const db = await StorageDatabase.open({ adapter });
  const migrationManager = new MigrationManager({ db, storage });
  const migration = await migrationManager.run();
  if (migration.status === MIGRATION_STATUS.FAILED) {
    db.close();
    throw migration.error || new Error("Learner data migration failed");
  }

  const { course, sequences } = await loadCourse({
    courseUrl: asset("data/courses/english/1am/course.json"),
    schemaUrl: asset("data/schemas/data-schema-v1.json"),
    fetchImpl
  });
  const repositories = {
    profiles: new ProfileRepository(db),
    progress: new ProgressRepository(db),
    attempts: new AttemptsRepository(db),
    xpEvents: new XpEventsRepository(db),
    badges: new BadgesRepository(db),
    portfolio: new PortfolioRepository(db)
  };
  const feedbackEngine = new FeedbackEngine();
  const xpEngine = new XpEngine({ xpEventsRepository: repositories.xpEvents });
  const progressEngine = new ProgressEngine({ progressRepository: repositories.progress });
  const badgesEngine = new BadgesEngine({ badgesRepository: repositories.badges });
  const remediationEngine = new RemediationEngine();
  const activityEngine = new ActivityEngine({
    attemptsRepository: repositories.attempts,
    xpEngine,
    progressEngine,
    feedbackEngine,
    answerEvaluator: evaluateAnswer,
    remediationEngine,
    badgesEngine
  });
  const portfolio = new PortfolioService({
    portfolioRepository: repositories.portfolio,
    attemptsRepository: repositories.attempts,
    badgesRepository: repositories.badges,
    progressRepository: repositories.progress,
    xpEventsRepository: repositories.xpEvents
  });
  const services = {
    speech: createSpeechService(),
    portfolio,
    print: createPrintService({ portfolioService: portfolio }),
    export: createExportService({ portfolioService: portfolio })
  };
  return {
    course,
    sequences,
    sequence: sequences[0],
    learnerId: "anonymous",
    migration,
    migrationStatus: migration.status || MIGRATION_STATUS.NOT_STARTED,
    db,
    repositories,
    services,
    engines: { activityEngine, feedbackEngine, xpEngine, progressEngine, badgesEngine, remediationEngine }
  };
}
