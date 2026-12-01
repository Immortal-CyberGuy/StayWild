function parseDate(value) {
  if (typeof value !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(value))
    return null;
  const date = new Date(value + "T00:00:00.000Z");
  return Number.isFinite(date.getTime()) &&
    date.toISOString().slice(0, 10) === value
    ? date
    : null;
}
function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
function bookingDates(start, end, now = new Date()) {
  const s = parseDate(start),
    e = parseDate(end);
  const today = parseDate(todayInIndia(now));
  if (!s || !e || s < today || e <= s) return null;
  return { start: s, end: e, nights: Math.round((e - s) / 86400000) };
}
function isOverlapping(aStart, aEnd, bStart, bEnd) {
  return aStart < bEnd && bStart < aEnd;
}
module.exports = { parseDate, bookingDates, isOverlapping, todayInIndia };
