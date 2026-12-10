export function asString(value, max = 500) {
  if (value == null) return "";
  const text = String(value).trim();
  return text.length > max ? text.slice(0, max) : text;
}

export function asOptionalString(value, max = 500) {
  return asString(value, max) || null;
}

export function asInt(value, { min = Number.MIN_SAFE_INTEGER, max = Number.MAX_SAFE_INTEGER, fallback = 0 } = {}) {
  const number = Number(value);
  if (!Number.isFinite(number)) return fallback;
  return Math.min(max, Math.max(min, Math.trunc(number)));
}

export function asArray(value) {
  if (Array.isArray(value)) return value;
  if (typeof value === "string" && value) {
    try {
      const parsed = JSON.parse(value);
      if (Array.isArray(parsed)) return parsed;
    } catch {
      // fall through to comma splitting
    }
    return value.split(",").map((item) => item.trim()).filter(Boolean);
  }
  return [];
}

export function asBool(value) {
  return value === true || value === "true" || value === 1 || value === "1";
}
