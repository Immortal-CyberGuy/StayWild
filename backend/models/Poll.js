const mongoose = require("mongoose");
const { randomUUID } = require("node:crypto");
const schema = new mongoose.Schema(
  {
    _id: { type: String, default: () => randomUUID() },
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
    },
    choices: [
      new mongoose.Schema(
        {
          property: { type: mongoose.Schema.Types.ObjectId, required: true },
          title: { type: String, required: true },
        },
        { _id: false },
      ),
    ],
    startDate: String,
    endDate: String,
    guests: { type: Number, required: true },
    votes: { type: Map, of: String, default: () => ({}) },
    closedAt: Date,
  },
  { timestamps: true },
);
schema.index({ owner: 1, createdAt: -1 });
module.exports = mongoose.model("Poll", schema);
