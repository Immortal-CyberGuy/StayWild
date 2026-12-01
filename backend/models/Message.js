const mongoose = require("mongoose");
const schema = new mongoose.Schema(
  {
    booking: { type: mongoose.Schema.Types.ObjectId, required: true },
    author: { type: mongoose.Schema.Types.ObjectId, required: true },
    text: { type: String, required: true, maxlength: 2000 },
  },
  { timestamps: true },
);
schema.index({ booking: 1, _id: -1 });
module.exports = mongoose.model("Message", schema);
