// Generated from src/wire.ts by build.js — do not edit directly.
export const PACKAGE_NAME = "dsh-prompt-edit";
export const SERVICE_KEY = "promptEdit";
export const RESOLVE_ID = "dsh-prompt-edit#promptEdit/resolve";
export const DETACH_ID = "dsh-prompt-edit#promptEdit/detach";

export function isRecord(value         )                                   {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseNonEmptyString(value         , label        )         {
  if (typeof value !== "string" || value.length === 0) {
    throw new TypeError(`${label} must be a non-empty string`);
  }
  return value;
}

export function parseString(value         , label        )         {
  if (typeof value !== "string") {
    throw new TypeError(`${label} must be a string`);
  }
  return value;
}

export function parseSeq(value         , label = "seq")         {
  if (typeof value !== "number" || !Number.isFinite(value) || value < 0) {
    throw new TypeError(`${label} must be a non-negative number`);
  }
  return Math.floor(value);
}

export function parseResolveOutcome(value         )                 {
  if (!isRecord(value) || typeof value.ok !== "boolean") {
    throw new TypeError("resolve result must be an object with boolean ok");
  }
  if (value.ok === true) {
    if (value.mode !== "fork" && value.mode !== "fresh") {
      throw new TypeError("resolve result mode must be fork or fresh");
    }
    return {
      ok: true,
      mode: value.mode,
      childId: parseNonEmptyString(value.childId, "childId"),
      oldSessionId: parseNonEmptyString(value.oldSessionId, "oldSessionId"),
    };
  }
  return {
    ok: false,
    error: parseString(value.error, "error"),
  };
}

export function parseDetachOutcome(value         )                {
  if (!isRecord(value) || typeof value.ok !== "boolean") {
    throw new TypeError("detach result must be an object with boolean ok");
  }
  if (value.ok === true) {
    return { ok: true };
  }
  return {
    ok: false,
    error: parseString(value.error, "error"),
  };
}
