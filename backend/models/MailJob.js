const mongoose = require("mongoose");
const schema = new mongoose.Schema({
  booking: {
    type: mongoose.Schema.Types.ObjectId,
    required: true,
    index: true,
  },
  recipient: {
    type: mongoose.Schema.Types.ObjectId,
    ref: "User",
    required: true,
  },
  kind: {
    type: String,
    enum: ["confirmation", "reminder", "changed", "cancellation"],
    required: true,
  },
  title: String,
  startDate: Date,
  endDate: Date,
  guests: Number,
  totalPrice: Number,
  due: Date,
  lease: String,
  attempts: { type: Number, default: 0 },
});
schema.index({ due: 1 });
module.exports = mongoose.model("MailJob", schema);
