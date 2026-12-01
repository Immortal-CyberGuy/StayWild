const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Property = require("../models/Property");
const { withPropertyInventory, problem } = require("../utils/inventory");
const { bookingDates } = require("../utils/bookingDates");
const { ensureOpen } = require("../utils/availability");
const { scheduleMail } = require("../utils/mailer");
exports.createBooking = async (req, res, next) => {
  try {
    const { propertyId, startDate, endDate, guests = 1 } = req.body;
    if (!mongoose.isValidObjectId(propertyId))
      return res.status(400).json({ message: "Invalid property ID" });
    const dates = bookingDates(startDate, endDate);
    if (!dates)
      return res.status(400).json({
        message: "Choose a valid future check-in and a later check-out",
      });
    const booking = await withPropertyInventory(
      propertyId,
      async (property, session) => {
        if (property.retiredAt)
          throw problem(404, "This stay is no longer listed.");
        const party = Number(guests);
        if (
          !Number.isInteger(party) ||
          party < 1 ||
          party > (property.maxGuests || 2)
        )
          throw problem(
            400,
            "Choose a guest count within this stay’s capacity.",
          );
        if (String(property.host) === String(req.user._id))
          throw problem(400, "You cannot book your own listing.");
        if (
          req.body.expectedTotal != null &&
          req.body.expectedTotal !== dates.nights * property.pricePerNight
        )
          throw problem(
            409,
            "The nightly rate changed. Reload this stay to review the new total.",
          );
        await ensureOpen(property, dates, session);
        const [record] = await Booking.create(
          [
            {
              property: propertyId,
              guest: req.user._id,
              startDate: dates.start,
              endDate: dates.end,
              totalPrice: dates.nights * property.pricePerNight,
              guests: party,
            },
          ],
          { session },
        );
        await scheduleMail(record, property, "confirmation", session);
        return record;
      },
    );
    res.status(201).json(booking);
  } catch (err) {
    next(err);
  }
};
exports.getUserBookings = async (req, res, next) => {
  try {
    res.json(
      await Booking.find({ guest: req.user._id })
        .populate(
          "property",
          "-arrival -blocks -location.address -location.coordinates",
        )
        .sort({ startDate: 1 }),
    );
  } catch (err) {
    next(err);
  }
};
exports.getPropertyBookings = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.propertyId))
      return res.status(400).json({ message: "Invalid property ID" });
    const property = await Property.findById(req.params.propertyId);
    if (!property)
      return res.status(404).json({ message: "Property not found" });
    if (String(property.host) !== String(req.user._id))
      return res.status(403).json({
        message: "Only the host can view this property’s reservations",
      });
    res.json(
      await Booking.find({ property: property._id }).populate(
        "guest",
        "name email",
      ),
    );
  } catch (err) {
    next(err);
  }
};
exports.cancelBooking = async (req, res, next) => {
  try {
    res.json(await require("./stayTools").cancel(req));
  } catch (err) {
    next(err);
  }
};
