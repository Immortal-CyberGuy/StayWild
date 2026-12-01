const Booking = require("../models/Booking");
const { problem } = require("./inventory");
const { isOverlapping } = require("./bookingDates");
const day = 86400000;
function overlap(start, end) {
  return { startDate: { $lt: end }, endDate: { $gt: start } };
}
async function ensureOpen(property, dates, session, except) {
  const occupied = (property.blocks || []).some((b) =>
    isOverlapping(dates.start, dates.end, b.startDate, b.endDate),
  );
  const query = {
    property: property._id,
    status: { $ne: "cancelled" },
    ...overlap(dates.start, dates.end),
  };
  if (except) query._id = { $ne: except };
  if (occupied || (await Booking.exists(query).session(session)))
    throw problem(
      409,
      "These dates are unavailable. Choose another date range.",
    );
}
function nextWindows(dates, occupied, price) {
  const windows = [];
  for (let offset = 1; offset <= 90 && windows.length < 3; offset++) {
    const start = new Date(+dates.start + offset * day),
      end = new Date(+dates.end + offset * day);
    if (
      !occupied.some((b) => isOverlapping(start, end, b.startDate, b.endDate))
    ) {
      windows.push({
        startDate: start.toISOString().slice(0, 10),
        endDate: end.toISOString().slice(0, 10),
        totalPrice: dates.nights * price,
      });
    }
  }
  return windows;
}
function publicListing(item) {
  const data = item.toObject ? item.toObject() : { ...item };
  delete data.arrival;
  delete data.blocks;
  delete data.inventoryRevision;
  delete data.listingVersion;
  if (data.location)
    data.location = {
      city: data.location.city,
      country: data.location.country,
    };
  return data;
}
module.exports = { overlap, ensureOpen, nextWindows, publicListing, day };
