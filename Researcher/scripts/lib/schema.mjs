"use strict";

// Resolve a dotted path, but also support flat dotted keys at the leaf — i18n
// keys are stored flat (e.g. research.i18n.en["meta.title"]), so "i18n.en.meta.title"
// must fall back to joining the remaining segments as one key.
function get(obj, pathStr) {
  if (obj == null) return undefined;
  const parts = pathStr.split(".");
  let o = obj;
  for (let i = 0; i < parts.length; i++) {
    if (o == null || typeof o !== "object") return undefined;
    if (o[parts[i]] !== undefined) { o = o[parts[i]]; continue; }
    const rest = parts.slice(i).join("."); // try remaining as a single flat key
    return o[rest];
  }
  return o;
}

// The recorded source for a path: exact match, else the longest fieldSources
// prefix (so "i18n.en" marked "drafted" covers "i18n.en.meta.title").
function sourceFor(research, pathStr) {
  const fs = (research._meta && research._meta.fieldSources) || {};
  if (fs[pathStr] != null) return fs[pathStr];
  let best = null;
  for (const k of Object.keys(fs)) {
    if (pathStr === k || pathStr.startsWith(k + ".")) {
      if (!best || k.length > best.length) best = k;
    }
  }
  return best ? fs[best] : null;
}

function isBlank(v) {
  if (v === null || v === undefined) return true;
  if (typeof v === "string") return v.trim() === "";
  if (Array.isArray(v)) return v.length === 0;
  if (typeof v === "object") return Object.keys(v).length === 0;
  return false;
}

/** Basic structural validation before apply. */
export function validateResearch(research) {
  const errors = [];
  if (!research || typeof research !== "object") {
    return ["research.json is not an object"];
  }
  if (!research.config?.name) errors.push("config.name is required");
  if (!research.config?.address) errors.push("config.address is required");
  if (!research.config?.geo?.lat && research.config?.geo?.lat !== 0) errors.push("config.geo.lat is required");
  if (!research.config?.geo?.lng && research.config?.geo?.lng !== 0) errors.push("config.geo.lng is required");
  if (!Array.isArray(research.menu?.categories)) errors.push("menu.categories must be an array");
  if (!Array.isArray(research.menu?.items)) errors.push("menu.items must be an array");
  return errors;
}

/** Classify each required field for CHECKLIST.md. */
export function classifyFields(research, spec) {
  const rows = [];
  for (const field of spec.fields || []) {
    const value = get(research, field.path);
    const src = sourceFor(research, field.path);
    let status = "found";
    if (isBlank(value)) {
      status = "missing";
    } else if (src === "drafted") {
      status = "drafted";
    } else if (field.source === "manual" && field.required) {
      status = "needs-confirm";
    }
    rows.push({
      path: field.path,
      label: field.label,
      status,
      value: summarise(value),
      source: src || field.source,
      required: !!field.required,
    });
  }
  return rows;
}

function summarise(v) {
  if (v == null) return "";
  if (typeof v === "string") return v.length > 80 ? v.slice(0, 77) + "…" : v;
  if (Array.isArray(v)) return `[${v.length} items]`;
  if (typeof v === "object") return JSON.stringify(v).slice(0, 80);
  return String(v);
}

export function buildMissing(rows, hints) {
  const missing = rows.filter((r) => r.status === "missing" || (r.required && r.status === "needs-confirm"));
  return missing.map((r) => ({
    path: r.path,
    label: r.label,
    hint: hints[r.path] || `Set ${r.path} before deploy.`,
  }));
}
