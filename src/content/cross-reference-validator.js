export const EXPECTED_STAGE_IDS = Object.freeze([
  "get-ready", "listen-interact", "listen-consider", "read-interpret",
  "read-consider", "write-together", "write-alone", "check-progress", "remediation"
]);

export function validateCrossReferences(sequence) {
  const errors = [];
  const resources = Array.isArray(sequence && sequence.resources) ? sequence.resources : [];
  const stages = Array.isArray(sequence && sequence.learningStages) ? sequence.learningStages : [];
  const resourceIds = new Set();
  const activityIds = new Set();

  for (const resource of resources) {
    if (resourceIds.has(resource.resourceId)) errors.push("Duplicate resourceId: " + resource.resourceId);
    resourceIds.add(resource.resourceId);
  }

  const stageIds = stages.map((stage) => stage.stageId);
  if (stageIds.length !== EXPECTED_STAGE_IDS.length ||
      stageIds.some((id, index) => id !== EXPECTED_STAGE_IDS[index])) {
    errors.push("learningStages must use the approved nine-stage order");
  }

  stages.forEach((stage, index) => {
    if (stage.stageOrder !== index + 1) errors.push("Stage " + stage.stageId + ": stageOrder must be " + (index + 1));
    for (const activity of stage.activities || []) {
      if (activityIds.has(activity.activityId)) errors.push("Duplicate activityId: " + activity.activityId);
      activityIds.add(activity.activityId);
      for (const resourceId of activity.resourceIds || []) {
        if (!resourceIds.has(resourceId)) {
          errors.push("Activity " + activity.activityId + ": unknown resourceId " + resourceId);
        }
      }
    }
  });

  return { valid: errors.length === 0, errors };
}
