/**
 * Project-scoped, dependency-free validator for the JSON Schema keywords
 * currently used by DATA_SCHEMA_V1.json. This is not a general JSON Schema
 * implementation; extend its tests when the schema vocabulary changes.
 */
function resolveRef(root, ref) {
  if (!ref.startsWith("#/")) throw new Error("Unsupported schema reference: " + ref);
  return ref.slice(2).split("/").reduce((value, part) => {
    const key = part.replaceAll("~1", "/").replaceAll("~0", "~");
    return value == null ? undefined : value[key];
  }, root);
}

function hasType(value, type) {
  return (Array.isArray(type) ? type : [type]).some((kind) => {
    if (kind === "object") return value !== null && typeof value === "object" && !Array.isArray(value);
    if (kind === "array") return Array.isArray(value);
    if (kind === "integer") return Number.isInteger(value);
    if (kind === "number") return typeof value === "number" && Number.isFinite(value);
    if (kind === "string") return typeof value === "string";
    if (kind === "boolean") return typeof value === "boolean";
    if (kind === "null") return value === null;
    return false;
  });
}

function validateNode(value, rule, root, path, errors) {
  if (!rule || typeof rule !== "object") return;
  if (rule.$ref) {
    const target = resolveRef(root, rule.$ref);
    if (!target) { errors.push(path + ": unresolved $ref " + rule.$ref); return; }
    validateNode(value, target, root, path, errors);
  }
  for (const subRule of rule.allOf || []) validateNode(value, subRule, root, path, errors);
  if (rule.type && !hasType(value, rule.type)) {
    errors.push(path + ": expected " + [].concat(rule.type).join(" or "));
    return;
  }
  if (Object.hasOwn(rule, "const") && value !== rule.const) errors.push(path + ": const mismatch");
  if (rule.enum && !rule.enum.includes(value)) errors.push(path + ": value is not allowed");
  if (typeof value === "string") {
    if (rule.minLength !== undefined && value.length < rule.minLength) errors.push(path + ": below minLength");
    if (rule.maxLength !== undefined && value.length > rule.maxLength) errors.push(path + ": exceeds maxLength");
    if (rule.pattern && !new RegExp(rule.pattern).test(value)) errors.push(path + ": pattern mismatch");
  }
  if (typeof value === "number") {
    if (rule.minimum !== undefined && value < rule.minimum) errors.push(path + ": below minimum");
    if (rule.maximum !== undefined && value > rule.maximum) errors.push(path + ": exceeds maximum");
  }
  if (Array.isArray(value)) {
    if (rule.minItems !== undefined && value.length < rule.minItems) errors.push(path + ": below minItems");
    if (rule.maxItems !== undefined && value.length > rule.maxItems) errors.push(path + ": exceeds maxItems");
    if (rule.uniqueItems && new Set(value.map((item) => JSON.stringify(item))).size !== value.length) {
      errors.push(path + ": items are not unique");
    }
    if (rule.items) value.forEach((item, index) => validateNode(item, rule.items, root, path + "[" + index + "]", errors));
    if (rule.contains) {
      const count = value.filter((item) => {
        const localErrors = [];
        validateNode(item, rule.contains, root, path, localErrors);
        return localErrors.length === 0;
      }).length;
      const min = rule.minContains === undefined ? 1 : rule.minContains;
      const max = rule.maxContains === undefined ? Infinity : rule.maxContains;
      if (count < min || count > max) errors.push(path + ": contains count outside permitted range");
    }
  }
  if (value !== null && typeof value === "object" && !Array.isArray(value)) {
    for (const key of rule.required || []) {
      if (!Object.hasOwn(value, key)) errors.push(path + "." + key + ": required");
    }
    for (const [key, child] of Object.entries(value)) {
      const childRule = rule.properties && rule.properties[key];
      if (childRule) validateNode(child, childRule, root, path + "." + key, errors);
      else if (rule.additionalProperties === false) errors.push(path + "." + key + ": additional property");
      else if (rule.additionalProperties && typeof rule.additionalProperties === "object") {
        validateNode(child, rule.additionalProperties, root, path + "." + key, errors);
      }
    }
  }
}

export function validateSequenceSchema(sequence, rootSchema) {
  const errors = [];
  const rule = rootSchema && rootSchema.$defs && rootSchema.$defs.sequence;
  if (!rule) return { valid: false, errors: ["schema.$defs.sequence is missing"] };
  validateNode(sequence, rule, rootSchema, "$", errors);
  return { valid: errors.length === 0, errors };
}
