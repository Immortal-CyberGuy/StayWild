const Booking = require("../models/Booking");
const Property = require("../models/Property");
const Message = require("../models/Message");
const { id, route, text } = require("./listingTools");
const { withPropertyInventory, problem } = require("../utils/inventory");
const { ensureOpen, publicListing } = require("../utils/availability");
const {
  todayInIndia,
  bookingDates,
  parseDate,
} = require("../utils/bookingDates");
const { scheduleMail } = require("../utils/mailer");
const iso = (date) => date.toISOString().slice(0, 10);
async function participant(req) {
  const booking = await Booking.findById(id(req.params.id))
    .populate("property")
    .populate("guest", "name");
  const guest =
    booking?.guest && String(booking.guest._id) === String(req.user._id);
  const host =
    booking?.property && String(booking.property.host) === String(req.user._id);
  if (!guest && !host) throw problem(404, "Reservation not found.");
  return { booking, role: guest ? "guest" : "host" };
}
exports.details = route(async (req, res) => {
  const { booking: b, role } = await participant(req),
    p = b.property;
  const guide =
    b.status !== "cancelled" && iso(b.endDate) > todayInIndia() && p
      ? {
          address: p.location?.address,
          lat: p.location?.coordinates?.lat,
          lng: p.location?.coordinates?.lng,
          ...p.toObject().arrival,
        }
      : null;
  res.set("Cache-Control", "no-store").json({
    ...b.toObject(),
    property: p ? publicListing(p) : null,
    role,
    arrival: guide,
  });
});
exports.messages = route(async (req, res) => {
  const { booking } = await participant(req);
  const query = { booking: booking._id };
  if (req.query.before) query._id = { $lt: id(req.query.before) };
  const rows = await Message.find(query).sort({ _id: -1 }).limit(51).lean();
  res.set("Cache-Control", "no-store").json({
    more: rows.length > 50,
    messages: rows
      .slice(0, 50)
      .reverse()
      .map((m) => ({
        _id: m._id,
        text: m.text,
        createdAt: m.createdAt,
        author:
          String(m.author) === String(booking.guest?._id) ? "Guest" : "Host",
      })),
  });
});
exports.send = route(async (req, res) => {
  const { booking, role } = await participant(req);
  const m = await Message.create({
    booking: booking._id,
    author: req.user._id,
    text: text(req.body.text, 2000, true),
  });
  res.status(201).json({
    _id: m._id,
    text: m.text,
    createdAt: m.createdAt,
    author: role === "guest" ? "Guest" : "Host",
  });
});
async function locked(req, action) {
  const key = await Booking.findById(id(req.params.id)).select("property");
  if (!key) throw problem(404, "Reservation not found.");
  return withPropertyInventory(key.property, async (p, session) => {
    const b = await Booking.findById(key._id).session(session);
    const role =
      String(b.guest) === String(req.user._id)
        ? "guest"
        : String(p.host) === String(req.user._id)
          ? "host"
          : null;
    if (!role) throw problem(404, "Reservation not found.");
    return action(b, p, session, role);
  });
}
function checkArrivalDate(b, expected) {
  if (
    b.status === "cancelled" ||
    iso(b.startDate) < todayInIndia() ||
    iso(b.startDate) !== expected
  )
    throw problem(
      409,
      "Check-in has passed or the reservation changed. Refresh the reservation.",
    );
}
exports.arrivalWindow = route(async (req, res) => {
  const { window, checkInDate } = req.body;
  const clock = (value) =>
    typeof value === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
  if (
    window !== null &&
    (!window ||
      !clock(window.from) ||
      !clock(window.until) ||
      window.from >= window.until)
  )
    throw problem(400, "Choose a start and a later end time on check-in day.");
  const saved = await locked(req, async (b, p, session, role) => {
    if (role !== "guest")
      throw problem(
        403,
        "Only the booking guest can change their arrival window.",
      );
    checkArrivalDate(b, checkInDate);
    b.arrivalWindow = window
      ? { from: window.from, until: window.until }
      : undefined;
    await b.save({ session });
    return b.arrivalWindow || null;
  });
  res.json({ window: saved });
});
exports.readiness = route(async (req, res) => {
  const { ready, checkInDate } = req.body;
  if (typeof ready !== "boolean")
    throw problem(400, "Choose a readiness status.");
  const saved = await locked(req, async (b, p, session, role) => {
    if (role !== "host")
      throw problem(403, "Only the listing host can mark a stay ready.");
    checkArrivalDate(b, checkInDate);
    b.checkInReady = ready;
    await b.save({ session });
    return ready;
  });
  res.json({ ready: saved });
});
exports.hostDay = route(async (req, res) => {
  if (!req.user.isHost) throw problem(403, "A host account is required.");
  const day = req.query.date ?? todayInIndia(),
    date = parseDate(day);
  if (!date) throw problem(400, "Choose a valid calendar date.");
  const properties = await Property.find({ host: req.user._id })
    .select("title")
    .lean();
  const titles = new Map(properties.map((p) => [String(p._id), p.title]));
  const rows = await Booking.find({
    property: { $in: properties.map((p) => p._id) },
    status: { $ne: "cancelled" },
    $or: [{ startDate: date }, { endDate: date }],
  })
    .select(
      "property guest startDate endDate guests arrivalWindow checkInReady",
    )
    .populate("guest", "name")
    .lean();
  const arrivals = [],
    departures = [];
  for (const b of rows) {
    const item = {
      id: b._id,
      title: titles.get(String(b.property)),
      guestName: b.guest?.name || "Guest",
      guests: b.guests || 1,
    };
    if (iso(b.startDate) === day)
      arrivals.push({
        ...item,
        window: b.arrivalWindow || null,
        ready: Boolean(b.checkInReady),
      });
    if (iso(b.endDate) === day) departures.push(item);
  }
  arrivals.sort(
    (a, b) =>
      (a.window?.from || "99").localeCompare(b.window?.from || "99") ||
      a.title.localeCompare(b.title),
  );
  departures.sort((a, b) => a.title.localeCompare(b.title));
  res
    .set("Cache-Control", "no-store")
    .json({ date: day, arrivals, departures });
});
function changeable(b) {
  if (b.status === "cancelled" || iso(b.startDate) <= todayInIndia())
    throw problem(409, "Changes close when check-in day starts.");
}
exports.requestChange = route(async (req, res) => {
  const change = await locked(req, async (b, p, session, role) => {
    if (role !== "guest")
      throw problem(403, "Only the guest can request changes.");
    changeable(b);
    if (b.change?.status === "pending")
      throw problem(409, "A change is already awaiting a decision.");
    const dates = bookingDates(req.body.startDate, req.body.endDate),
      guests = req.body.guests;
    if (
      !dates ||
      !Number.isInteger(guests) ||
      guests < 1 ||
      guests > p.maxGuests
    )
      throw problem(400, "Check the dates and guest count.");
    if (
      +dates.start === +b.startDate &&
      +dates.end === +b.endDate &&
      guests === b.guests
    )
      throw problem(400, "Choose a change to dates or party size.");
    if (
      req.body.expectedTotal != null &&
      req.body.expectedTotal !== dates.nights * p.pricePerNight
    )
      throw problem(
        409,
        "The nightly rate changed. Reload the reservation to review the revised estimate.",
      );
    await ensureOpen(p, dates, session, b._id);
    b.change = {
      startDate: dates.start,
      endDate: dates.end,
      guests,
      totalPrice: dates.nights * p.pricePerNight,
      status: "pending",
    };
    await b.save({ session });
    return b.change;
  });
  res.status(201).json(change);
});
exports.decide = route(async (req, res) => {
  const decision = req.body.decision;
  const result = await locked(req, async (b, p, session, role) => {
    if (
      !(role === "host" ? ["accepted", "declined"] : ["withdrawn"]).includes(
        decision,
      )
    )
      throw problem(403, "This decision is unavailable for your account.");
    if (
      b.status === "cancelled" ||
      b.change?.status !== "pending" ||
      String(b.change._id) !== req.params.change
    )
      throw problem(409, "This request is no longer pending.");
    const c = b.change;
    if (decision === "accepted") {
      changeable(b);
      if (iso(c.startDate) < todayInIndia() || c.guests > p.maxGuests)
        throw problem(409, "The requested stay is no longer available.");
      await ensureOpen(
        p,
        { start: c.startDate, end: c.endDate },
        session,
        b._id,
      );
      if (+b.startDate !== +c.startDate) {
        b.arrivalWindow = undefined;
        b.checkInReady = false;
      }
      if (b.guests !== c.guests) b.checkInReady = false;
      Object.assign(b, {
        startDate: c.startDate,
        endDate: c.endDate,
        guests: c.guests,
        totalPrice: c.totalPrice,
      });
      await scheduleMail(b, p, "changed", session);
    }
    c.status = decision;
    await b.save({ session });
    return c;
  });
  res.json(result);
});
exports.review = route(async (req, res) => {
  const rating = req.body.rating,
    body = text(req.body.text, 3000, true);
  if (!Number.isInteger(rating) || rating < 1 || rating > 5)
    throw problem(400, "Choose a rating from one to five.");
  const r = await Booking.findOneAndUpdate(
    {
      _id: id(req.params.id),
      guest: req.user._id,
      status: { $ne: "cancelled" },
      endDate: { $lte: parseDate(todayInIndia()) },
      "review.rating": { $exists: false },
    },
    { $set: { review: { rating, text: body, createdAt: new Date() } } },
    { new: true },
  );
  if (!r)
    throw problem(
      409,
      "One review is available to the booking guest after a completed stay.",
    );
  res.status(201).json(r.review);
});
exports.cancel = async (req) => {
  return locked(req, async (b, p, session, role) => {
    if (role !== "guest") throw problem(404, "Reservation not found.");
    if (b.status === "cancelled") return b;
    if (iso(b.startDate) <= todayInIndia())
      throw problem(
        400,
        "Cancellation closes at the start of check-in day (India time).",
      );
    b.status = "cancelled";
    b.arrivalWindow = undefined;
    b.checkInReady = false;
    if (b.change?.status === "pending") b.change.status = "withdrawn";
    await b.save({ session });
    await scheduleMail(b, p, "cancellation", session);
    return b;
  });
};
