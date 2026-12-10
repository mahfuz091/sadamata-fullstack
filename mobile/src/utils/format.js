export function formatPrice(value) {
  const amount = Number(value);
  if (!Number.isFinite(amount)) return "৳0";
  const rounded = Math.round(amount * 100) / 100;
  const formatted = rounded.toLocaleString("en-US", {
    minimumFractionDigits: Number.isInteger(rounded) ? 0 : 2,
    maximumFractionDigits: 2,
  });
  return `৳${formatted}`;
}

export function formatDate(value) {
  if (!value) return "";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleDateString("en-GB", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
}

export function variantLabel(color, fit, size) {
  return [color, fit, size].filter(Boolean).join(" · ");
}
