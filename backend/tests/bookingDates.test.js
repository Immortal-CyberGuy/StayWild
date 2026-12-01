const test = require("node:test");
const assert = require("node:assert/strict");
const {
  parseDate,
  bookingDates,
  isOverlapping,
} = require("../utils/bookingDates");
const now = new Date("2026-11-29T12:00:00Z");
test("rejects missing, malformed, and non-calendar dates", () => {
  for (const value of [
    undefined,
    "",
    "bad",
    "2027-02-29",
    "2026-13-01",
    "2026-01-32",
    "2026-1-01",
  ])
    assert.equal(parseDate(value), null);
});
test("rejects past, reversed, and zero-night bookings", () => {
  for (const [s, e] of [
    ["2026-11-28", "2026-11-30"],
    ["2026-12-02", "2026-12-01"],
    ["2026-12-01", "2026-12-01"],
  ])
    assert.equal(bookingDates(s, e, now), null);
});
test("calculates exact nights across month and year boundaries", () => {
  assert.equal(bookingDates("2026-12-30", "2027-01-02", now).nights, 3);
  assert.equal(bookingDates("2026-11-29", "2026-11-30", now).nights, 1);
});
test("accepts leap days only in leap years", () => {
  assert.ok(parseDate("2028-02-29"));
  assert.equal(parseDate("2027-02-29"), null);
});
test("allows a new guest on the previous guest’s checkout day", () => {
  assert.equal(
    isOverlapping(
      new Date("2027-01-10"),
      new Date("2027-01-13"),
      new Date("2027-01-13"),
      new Date("2027-01-16"),
    ),
    false,
  );
});
test("detects partial, contained, and matching overlaps", () => {
  const d = (s) => new Date("2027-01-" + s);
  for (const [s, e] of [
    ["09", "11"],
    ["11", "12"],
    ["10", "13"],
    ["09", "14"],
  ])
    assert.equal(isOverlapping(d("10"), d("13"), d(s), d(e)), true);
});

test("the booking day changes at midnight in India", () => {
  assert.ok(
    bookingDates("2026-12-01", "2026-12-02", new Date("2026-12-01T18:29:59Z")),
  );
  assert.equal(
    bookingDates("2026-12-01", "2026-12-02", new Date("2026-12-01T18:30:00Z")),
    null,
  );
});
