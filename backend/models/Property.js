const mongoose = require("mongoose");

const imageSchema = new mongoose.Schema(
  {
    url: String,
    public_id: String,
  },
  { _id: false },
);

const propertySchema = new mongoose.Schema({
  host: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  title: { type: String, required: true },
  description: { type: String },
  location: {
    address: String,
    city: String,
    country: String,
    coordinates: { lat: Number, lng: Number },
  },
  pricePerNight: { type: Number, required: true, min: 1 },
  inventoryRevision: { type: Number, default: 0, select: false },
  listingVersion: { type: Number, default: 0 },
  retiredAt: Date,
  practical: {
    petsAllowed: Boolean,
    stepFree: Boolean,
    powerBackup: Boolean,
    parkingWalkMeters: Number,
    wifiMbps: Number,
    steps: Number,
    beds: Number,
    bedrooms: Number,
  },
  arrival: {
    address: String,
    lat: Number,
    lng: Number,
    lastTurn: String,
    parking: String,
    checkIn: String,
    entrancePhoto: String,
  },
  blocks: [{ startDate: Date, endDate: Date, note: String }],
  images: [imageSchema],
  amenities: [String],
  propertyType: String,
  maxGuests: { type: Number, default: 2, min: 1, max: 30 },
  createdAt: { type: Date, default: Date.now },
});

module.exports = mongoose.model("Property", propertySchema);
