const mongoose = require("mongoose");
const Property = require("../models/Property");
const Booking = require("../models/Booking");
const { withPropertyInventory, problem } = require("../utils/inventory");
const {
  bookingDates,
  parseDate,
  todayInIndia,
} = require("../utils/bookingDates");
const {
  ensureOpen,
  overlap,
  nextWindows,
  day,
} = require("../utils/availability");
const flagKeys = ["stepFree", "petsAllowed", "powerBackup"];
const numberLimits = {
  steps: 10000,
  beds: 100,
  bedrooms: 100,
  wifiMbps: 100000,
  parkingWalkMeters: 100000,
};
function text(value, max, required = false) {
  if (
    typeof value !== "string" ||
    value.length > max ||
    (required && !value.trim())
  )
    throw problem(400, "Check the listing text and field lengths.");
  return value.trim();
}
function number(value, min, max, integer = false) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max ||
    (integer && !Number.isInteger(value))
  )
    throw problem(400, "A listing number is outside its allowed range.");
  return value;
}
function practicalFields(input) {
  if (!input || typeof input !== "object" || Array.isArray(input))
    throw problem(400, "Invalid practical details.");
  const data = {};
  for (const k of flagKeys)
    if (input[k] != null) {
      if (typeof input[k] !== "boolean")
        throw problem(400, "Invalid host confirmation.");
      data[k] = input[k];
    }
  for (const [k, max] of Object.entries(numberLimits))
    if (input[k] != null) data[k] = number(input[k], 0, max, true);
  if (data.stepFree && data.steps > 0)
    throw problem(400, "A step-free entrance must have zero entrance steps.");
  return data;
}
function arrivalFields(input, p) {
  if (!input || typeof input !== "object")
    throw problem(400, "Invalid arrival guide.");
  const data = {};
  for (const k of ["address", "lastTurn", "parking", "checkIn"])
    if (input[k] != null) data[k] = text(input[k], 1000);
  if ((input.lat != null) !== (input.lng != null))
    throw problem(400, "Enter both map coordinates.");
  if (input.lat != null) {
    data.lat = number(input.lat, -90, 90);
    data.lng = number(input.lng, -180, 180);
  }
  if (input.entrancePhoto) {
    if (!p.images.some((i) => i.url === input.entrancePhoto))
      throw problem(400, "Choose an entrance photo from the gallery.");
    data.entrancePhoto = input.entrancePhoto;
  }
  return data;
}
function id(value) {
  if (!mongoose.isValidObjectId(value))
    throw problem(400, "Invalid identifier.");
  return value;
}
function owner(p, user) {
  if (!p || String(p.host) !== String(user._id))
    throw problem(404, "Listing not found.");
}
const route = (fn) => async (req, res, next) => {
  try {
    await fn(req, res);
  } catch (error) {
    next(error);
  }
};
exports.manage = route(async (req, res) => {
  const p = await Property.findById(id(req.params.id));
  owner(p, req.user);
  res.json(p);
});
exports.edit = route(async (req, res) => {
  const updated = await withPropertyInventory(
    id(req.params.id),
    async (p, session) => {
      owner(p, req.user);
      if (p.retiredAt) throw problem(409, "This listing has been withdrawn.");
      const v = req.body;
      if (
        v.listingVersion != null &&
        v.listingVersion !== (p.listingVersion || 0)
      )
        throw problem(
          409,
          "Another edit has been saved. Reload the listing before saving your changes.",
        );
      for (const [key, limit] of [
        ["title", 120],
        ["description", 10000],
      ])
        if (key in v) p[key] = text(v[key], limit, key === "title");
      if ("pricePerNight" in v)
        p.pricePerNight = number(v.pricePerNight, 1, 100000000);
      if ("amenities" in v) {
        if (!Array.isArray(v.amenities) || v.amenities.length > 100)
          throw problem(400, "Invalid amenities.");
        p.amenities = v.amenities.map((x) => text(x, 100, true));
      }
      if ("photoOrder" in v) {
        const order = v.photoOrder;
        if (
          !Array.isArray(order) ||
          order.length !== p.images.length ||
          new Set(order).size !== order.length ||
          order.some(
            (i) => !Number.isInteger(i) || i < 0 || i >= p.images.length,
          )
        )
          throw problem(400, "Invalid photo order.");
        p.images = order.map((i) => p.images[i].toObject());
      }
      if ("practical" in v) p.practical = practicalFields(v.practical);
      if ("arrival" in v) {
        p.arrival = arrivalFields(v.arrival, p);
        p.location.address = undefined;
        p.location.coordinates = undefined;
      }
      p.listingVersion = (p.listingVersion || 0) + 1;
      await p.save({ session });
      return p;
    },
  );
  res.json(updated);
});
exports.calendar = route(async (req, res) => {
  const p = await Property.findById(id(req.params.id));
  owner(p, req.user);
  const month = req.query.month || todayInIndia().slice(0, 7),
    start = parseDate(month + "-01");
  if (!start) throw problem(400, "Choose a valid month.");
  const end = new Date(start);
  end.setUTCMonth(end.getUTCMonth() + 1);
  const reservations = await Booking.find({
    property: p._id,
    status: { $ne: "cancelled" },
    ...overlap(start, end),
  })
    .select("startDate endDate guests")
    .populate("guest", "name")
    .sort({ startDate: 1 });
  res.json({
    reservations,
    blocks: p.blocks.filter((b) => b.startDate < end && start < b.endDate),
  });
});
exports.block = route(async (req, res) => {
  const dates = bookingDates(req.body.startDate, req.body.endDate);
  if (!dates) throw problem(400, "Choose valid block dates.");
  const block = await withPropertyInventory(
    id(req.params.id),
    async (p, session) => {
      owner(p, req.user);
      if (p.retiredAt) throw problem(409, "This listing has been withdrawn.");
      await ensureOpen(p, dates, session);
      p.blocks.push({
        startDate: dates.start,
        endDate: dates.end,
        note: text(req.body.note || "", 160),
      });
      await p.save({ session });
      return p.blocks[p.blocks.length - 1];
    },
  );
  res.status(201).json(block);
});
exports.unblock = route(async (req, res) => {
  await withPropertyInventory(id(req.params.id), async (p, session) => {
    owner(p, req.user);
    const b = p.blocks.id(id(req.params.block));
    if (!b) throw problem(404, "Block not found.");
    b.deleteOne();
    await p.save({ session });
  });
  res.sendStatus(204);
});
exports.windows = route(async (req, res) => {
  const dates = bookingDates(req.query.startDate, req.query.endDate);
  if (!dates) throw problem(400, "Choose valid dates.");
  const p = await Property.findOne({ _id: id(req.params.id), retiredAt: null });
  if (!p) throw problem(404, "Listing not found.");
  const party = Number(req.query.guests || 1);
  if (!Number.isInteger(party) || party < 1)
    throw problem(400, "Choose a valid party size.");
  if (party > p.maxGuests)
    return res.json({ available: false, alternatives: [] });
  const bookings = await Booking.find({
    property: p._id,
    status: { $ne: "cancelled" },
    ...overlap(dates.start, new Date(+dates.end + 90 * day)),
  })
    .select("startDate endDate")
    .lean();
  const occupied = [...p.blocks, ...bookings];
  res.json({
    available: !occupied.some(
      (b) => b.startDate < dates.end && dates.start < b.endDate,
    ),
    alternatives: nextWindows(dates, occupied, p.pricePerNight),
    totalPrice: dates.nights * p.pricePerNight,
  });
});
exports.reviews = route(async (req, res) => {
  const property = id(req.params.id);
  const result = await Booking.aggregate([
    {
      $match: {
        property: new mongoose.Types.ObjectId(property),
        status: { $ne: "cancelled" },
        "review.rating": { $exists: true },
      },
    },
    {
      $facet: {
        summary: [
          {
            $group: {
              _id: null,
              count: { $sum: 1 },
              average: { $avg: "$review.rating" },
            },
          },
        ],
        latest: [
          { $sort: { "review.createdAt": -1 } },
          { $limit: 50 },
          {
            $lookup: {
              from: "users",
              localField: "guest",
              foreignField: "_id",
              as: "writer",
            },
          },
          {
            $project: {
              _id: 0,
              review: 1,
              name: { $arrayElemAt: ["$writer.name", 0] },
            },
          },
        ],
      },
    },
  ]);
  const [r] = result;
  res.json({
    count: r.summary[0]?.count || 0,
    average: r.summary[0]?.average || null,
    reviews: r.latest.map((x) => ({
      ...x.review,
      name: x.name?.trim().split(/\s+/)[0] || "Guest",
    })),
  });
});
exports.route = route;
exports.id = id;
exports.text = text;
