import { readLegacyV21 } from "./legacy-v21-reader.js";

export async function migrateV1({ db, storage, now = () => new Date().toISOString() }) {
  const existing = await db.get("meta", "migration-v21");
  if (existing?.status === "COMPLETED") return { ...existing, alreadyMigrated: true };
  const legacy = readLegacyV21(storage);
  if (!legacy.found) {
    const result = { id: "migration-v21", status: "COMPLETED", completedAt: now(), counts: { profiles: await db.count("profiles"), courseProgress: await db.count("courseProgress") }, sourceFound: false };
    await db.put("meta", result, "migration-v21");
    return result;
  }

  const data = legacy.data;
  const learnerId = "anonymous";
  const profile = { profileId: "current", name: data.name || "", className: data.cls || "1AM 1", legacyVersion: "v21", updatedAt: now() };
  const progress = Object.entries(data.seq || {}).map(([key, value]) => {
    const sequenceId = key.replace(/^seq/, "sequence-");
    return {
      progressId: learnerId + ":" + sequenceId, learnerId, sequenceId,
      completedActivityIds: [], masteredActivityIds: [], skillEvidence: {},
      legacyCorrectCount: Number.isFinite(value.correct) ? value.correct : 0,
      legacyExam: value.exam ?? null, legacyVersion: "v21", updatedAt: now()
    };
  });
  const legacyStats = {
    xp: Number.isFinite(data.xp) ? data.xp : 0,
    badgesCount: Number.isInteger(data.badges) ? data.badges : 0,
    source: "1am_store_v21", importedAt: now()
  };
  const profileBefore = await db.get("profiles", "current");
  const progressBefore = await Promise.all(progress.map(item => db.get("courseProgress", item.progressId)));
  const profileCountBefore = await db.count("profiles");
  const progressCountBefore = await db.count("courseProgress");
  await db.put("meta", { id: "migration-v21", status: "IN_PROGRESS", startedAt: now() }, "migration-v21");

  try {
    await db.transaction(["profiles", "courseProgress", "settings"], "readwrite", async stores => {
      if (!profileBefore) await stores.profiles.put(profile, "current");
      for (let i = 0; i < progress.length; i++) if (!progressBefore[i]) await stores.courseProgress.put(progress[i], progress[i].progressId);
      await stores.settings.put({ id: "legacy-stats", value: legacyStats }, "legacy-stats");
      // Retain the original settings keys as read-compatible historical aliases.
      await stores.settings.put({ id: "legacy-xp", value: legacyStats.xp }, "legacy-xp");
      await stores.settings.put({ id: "legacy-badges", value: legacyStats.badgesCount }, "legacy-badges");
    });

    const counts = { profiles: await db.count("profiles"), courseProgress: await db.count("courseProgress") };
    const expectedProfiles = profileCountBefore + (profileBefore ? 0 : 1);
    const expectedProgress = progressCountBefore + progressBefore.filter(item => !item).length;
    if (counts.profiles !== expectedProfiles || counts.courseProgress !== expectedProgress) throw new Error("Post-migration record count verification failed");
    if (!profileBefore && JSON.stringify(await db.get("profiles", "current")) !== JSON.stringify(profile)) throw new Error("Migrated profile verification failed");
    for (let i = 0; i < progress.length; i++) {
      const stored = await db.get("courseProgress", progress[i].progressId);
      if (!stored || stored.sequenceId !== progress[i].sequenceId || stored.legacyCorrectCount !== progress[i].legacyCorrectCount) {
        throw new Error("Migrated progress verification failed: " + progress[i].sequenceId);
      }
    }
    const storedStats = await db.get("settings", "legacy-stats");
    if (!storedStats || JSON.stringify(storedStats.value) !== JSON.stringify(legacyStats)) throw new Error("Legacy statistics verification failed");
    const result = {
      id: "migration-v21", status: "COMPLETED", completedAt: now(), counts,
      sourceFound: true, sourceKey: "1am_store_v21", sourceLength: legacy.raw.length, legacyStats
    };
    await db.put("meta", result, "migration-v21");
    return result;
  } catch (error) {
    await db.put("meta", { id: "migration-v21", status: "FAILED", failedAt: now(), errorMessage: error.message }, "migration-v21").catch(() => {});
    throw error;
  }
}
