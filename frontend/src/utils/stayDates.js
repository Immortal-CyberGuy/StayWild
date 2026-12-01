export function todayInIndia(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(now);
}
function validDay(day) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
  const d = new Date(day + "T00:00:00Z");
  return Number.isFinite(d.getTime()) && d.toISOString().slice(0, 10) === day;
}
export function nightsBetween(start, end) {
  return validDay(start) && validDay(end)
    ? Math.max(0, (Date.parse(end) - Date.parse(start)) / 86400000)
    : 0;
}
export function nextDay(day) {
  return validDay(day)
    ? new Date(Date.parse(day) + 86400000).toISOString().slice(0, 10)
    : todayInIndia();
}
export function displayDate(value) {
  return new Date(value).toLocaleDateString("en-IN", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "UTC",
  });
}
export function readPlan(params) {
  const guests = Number(params.get("guests") || 1);
  return {
    startDate: params.get("startDate") || "",
    endDate: params.get("endDate") || "",
    guests:
      Number.isInteger(guests) && guests >= 1 && guests <= 30 ? guests : 1,
  };
}
export function planQuery({ startDate, endDate, guests }) {
  const params = new URLSearchParams();
  if (startDate) params.set("startDate", startDate);
  if (endDate) params.set("endDate", endDate);
  if (guests > 1) params.set("guests", String(guests));
  return params.size ? "?" + params : "";
}
export function tripPeriod(trip, today = todayInIndia()) {
  if (trip.status === "cancelled") return "cancelled";
  if (trip.endDate.slice(0, 10) <= today) return "past";
  return trip.startDate.slice(0, 10) <= today ? "ongoing" : "upcoming";
}
