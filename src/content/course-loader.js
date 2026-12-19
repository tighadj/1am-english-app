import { validateSequenceSchema } from "./schema-validator.js";
import { validateCrossReferences } from "./cross-reference-validator.js";

export class ContentValidationError extends Error {
  constructor(errors) {
    super("Course content validation failed:\\n- " + errors.join("\\n- "));
    this.name = "ContentValidationError";
    this.errors = errors;
  }
}

async function fetchJson(url, fetchImpl) {
  const response = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!response || !response.ok) throw new Error("Unable to load " + url + ": HTTP " + (response?.status ?? "unknown"));
  try { return await response.json(); }
  catch (error) { throw new Error("Invalid JSON at " + url + ": " + error.message, { cause: error }); }
}

function validateManifest(course) {
  const errors = [];
  if (!course || typeof course !== "object" || Array.isArray(course)) return ["course manifest must be an object"];
  if (typeof course.courseId !== "string" || !course.courseId) errors.push("courseId is required");
  if (!Array.isArray(course.sequences) || course.sequences.length === 0) errors.push("course.sequences must be a non-empty array");
  const ids = new Set(), paths = new Set();
  for (const [index, item] of (course.sequences || []).entries()) {
    if (!item || typeof item !== "object") { errors.push("sequences[" + index + "] must be an object"); continue; }
    if (typeof item.sequenceId !== "string" || !item.sequenceId) errors.push("sequences[" + index + "].sequenceId is required");
    else if (ids.has(item.sequenceId)) errors.push("Duplicate manifest sequenceId: " + item.sequenceId);
    else ids.add(item.sequenceId);
    if (!Number.isInteger(item.sequenceOrder) || item.sequenceOrder < 1) errors.push("sequences[" + index + "].sequenceOrder must be a positive integer");
    if (typeof item.path !== "string" || !item.path || item.path.startsWith("/") || item.path.includes("\\\\")) errors.push("sequences[" + index + "].path must be a relative URL path");
    else if (paths.has(item.path)) errors.push("Duplicate sequence path: " + item.path);
    else paths.add(item.path);
  }
  const orders = (course.sequences || []).map(item => item?.sequenceOrder).filter(Number.isInteger);
  if (new Set(orders).size !== orders.length) errors.push("sequenceOrder values must be unique");
  return errors;
}

export async function loadSequence({ sequenceUrl, schemaUrl, fetchImpl = globalThis.fetch }) {
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible function is required");
  if (!sequenceUrl || !schemaUrl) throw new TypeError("sequenceUrl and schemaUrl are required");
  const [sequence, schema] = await Promise.all([fetchJson(sequenceUrl, fetchImpl), fetchJson(schemaUrl, fetchImpl)]);
  const schemaResult = validateSequenceSchema(sequence, schema);
  const referenceResult = validateCrossReferences(sequence);
  const errors = schemaResult.errors.concat(referenceResult.errors);
  if (errors.length) throw new ContentValidationError(errors);
  return sequence;
}

export async function loadCourse({ courseUrl, schemaUrl, fetchImpl = globalThis.fetch }) {
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible function is required");
  if (!courseUrl || !schemaUrl) throw new TypeError("courseUrl and schemaUrl are required");
  const course = await fetchJson(courseUrl, fetchImpl);
  const manifestErrors = validateManifest(course);
  if (manifestErrors.length) throw new ContentValidationError(manifestErrors);
  const schema = await fetchJson(schemaUrl, fetchImpl);
  const manifestBase = new URL(".", courseUrl);
  const entries = [...course.sequences].sort((a, b) => a.sequenceOrder - b.sequenceOrder);
  const sequences = [];
  const sequenceIds = new Set(), activityIds = new Set();
  for (const entry of entries) {
    const sequenceUrl = new URL(entry.path, manifestBase);
    if (sequenceUrl.origin !== manifestBase.origin || !sequenceUrl.href.startsWith(manifestBase.href)) {
      throw new ContentValidationError(["Sequence path escapes the course directory: " + entry.path]);
    }
    const sequence = await fetchJson(sequenceUrl.href, fetchImpl);
    const schemaResult = validateSequenceSchema(sequence, schema);
    const referenceResult = validateCrossReferences(sequence);
    const errors = schemaResult.errors.concat(referenceResult.errors);
    if (errors.length) throw new ContentValidationError([entry.sequenceId + ": " + errors.join("; ")]);
    if (sequence.sequenceId !== entry.sequenceId) {
      throw new ContentValidationError(["Manifest sequenceId " + entry.sequenceId + " does not match file sequenceId " + sequence.sequenceId]);
    }
    if (sequenceIds.has(sequence.sequenceId)) throw new ContentValidationError(["Duplicate sequenceId across course: " + sequence.sequenceId]);
    sequenceIds.add(sequence.sequenceId);
    for (const stage of sequence.learningStages) for (const activity of stage.activities || []) {
      if (activityIds.has(activity.activityId)) throw new ContentValidationError(["Duplicate activityId across course: " + activity.activityId]);
      activityIds.add(activity.activityId);
    }
    sequences.push(sequence);
  }
  return { course, sequences };
}
