const mongoose = require("mongoose");

const bookingSchema = new mongoose.Schema({
  property: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "Property",
    required: true,
  },
  guest: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  startDate: { type: Date, required: true },
  endDate: { type: Date, required: true },
  totalPrice: { type: Number, required: true, min: 0 },
  guests: { type: Number, default: 1, min: 1 },
  status: {
    type: String,
    enum: ["confirmed", "cancelled"],
    default: "confirmed",
  },
  arrivalWindow: new mongoose.Schema(
    { from: String, until: String },
    { _id: false },
  ),
  checkInReady: { type: Boolean, default: false },
  change: new mongoose.Schema({
    startDate: Date,
    endDate: Date,
    guests: Number,
    totalPrice: Number,
    status: {
      type: String,
      enum: ["pending", "accepted", "declined", "withdrawn"],
    },
  }),
  review: new mongoose.Schema(
    { rating: Number, text: String, createdAt: Date },
    { _id: false },
  ),
  createdAt: { type: Date, default: Date.now },
});

bookingSchema.index({ property: 1, startDate: 1 });
bookingSchema.index({ property: 1, endDate: 1, startDate: 1 });
bookingSchema.index({ guest: 1, startDate: 1 });

module.exports = mongoose.model("Booking", bookingSchema);
