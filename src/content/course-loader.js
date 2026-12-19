import { validateSequenceSchema } from "./schema-validator.js";
import { validateCrossReferences } from "./cross-reference-validator.js";

export class ContentValidationError extends Error {
  constructor(errors) {
    super("Course content validation failed:\n- " + errors.join("\n- "));
    this.name = "ContentValidationError";
    this.errors = errors;
  }
}

async function fetchJson(url, fetchImpl) {
  const response = await fetchImpl(url, { headers: { Accept: "application/json" } });
  if (!response.ok) throw new Error("Unable to load " + url + ": HTTP " + response.status);
  return response.json();
}

export async function loadSequence({ sequenceUrl, schemaUrl, fetchImpl = globalThis.fetch }) {
  if (typeof fetchImpl !== "function") throw new TypeError("A Fetch-compatible function is required");
  if (!sequenceUrl || !schemaUrl) throw new TypeError("sequenceUrl and schemaUrl are required");

  const [sequence, schema] = await Promise.all([
    fetchJson(sequenceUrl, fetchImpl),
    fetchJson(schemaUrl, fetchImpl)
  ]);
  const schemaResult = validateSequenceSchema(sequence, schema);
  const referenceResult = validateCrossReferences(sequence);
  const errors = schemaResult.errors.concat(referenceResult.errors);
  if (errors.length) throw new ContentValidationError(errors);
  return sequence;
}
