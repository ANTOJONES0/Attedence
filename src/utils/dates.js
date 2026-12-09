export function toIsoDate(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function parseIsoDate(dateStr) {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, m - 1, d);
}

export function getMostRecentSunday(refDate = new Date()) {
  const d = new Date(refDate.getFullYear(), refDate.getMonth(), refDate.getDate());
  const day = d.getDay(); // 0 = Sunday
  d.setDate(d.getDate() - day);
  return toIsoDate(d);
}

export function shiftSunday(dateStr, deltaWeeks) {
  const d = parseIsoDate(dateStr);
  const day = d.getDay();
  if (day !== 0) {
    d.setDate(d.getDate() - day);
  }
  d.setDate(d.getDate() + deltaWeeks * 7);
  return toIsoDate(d);
}

export function snapToNearestSunday(dateStr) {
  const d = parseIsoDate(dateStr);
  const day = d.getDay();
  if (day === 0) return dateStr;
  // Snap backward to Sunday of that week
  d.setDate(d.getDate() - day);
  return toIsoDate(d);
}

export function isSundayDate(dateStr) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return false;
  return parseIsoDate(dateStr).getDay() === 0;
}

export function formatDisplayDate(dateStr) {
  if (!dateStr) return '';
  const d = parseIsoDate(dateStr);
  return d.toLocaleDateString(undefined, {
    weekday: 'long',
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}

export function formatShortDate(dateStr) {
  if (!dateStr) return '';
  const d = parseIsoDate(dateStr);
  return d.toLocaleDateString(undefined, {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
  });
}
