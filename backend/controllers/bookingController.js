const mongoose = require("mongoose");
const Booking = require("../models/Booking");
const Property = require("../models/Property");
const { withPropertyInventory, problem } = require("../utils/inventory");
const { bookingDates, todayInIndia } = require("../utils/bookingDates");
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
        const overlaps = await Booking.exists({
          property: propertyId,
          status: { $ne: "cancelled" },
          startDate: { $lt: dates.end },
          endDate: { $gt: dates.start },
        }).session(session);
        if (overlaps)
          throw problem(
            409,
            "These dates have just been booked. Choose another date range.",
          );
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
        .populate("property")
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
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: "Invalid booking ID" });
    const booking = await Booking.findOne({
      _id: req.params.id,
      guest: req.user._id,
    });
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    if (booking.status === "cancelled") return res.json(booking);
    if (booking.startDate.toISOString().slice(0, 10) <= todayInIndia())
      return res
        .status(400)
        .json({
          message:
            "Cancellation closes at the start of check-in day (India time).",
        });
    booking.status = "cancelled";
    await booking.save();
    res.json(booking);
  } catch (err) {
    next(err);
  }
};
