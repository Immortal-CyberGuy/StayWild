const mongoose = require("mongoose");
const Property = require("../models/Property");
const Booking = require("../models/Booking");
const cloudinary = require("../config/cloudinary");
const { withPropertyInventory, problem } = require("../utils/inventory");
const {
  bookingDates,
  todayInIndia,
  parseDate,
} = require("../utils/bookingDates");
const { publicListing, overlap } = require("../utils/availability");
const escapeRegex = (value) => value.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
exports.createProperty = async (req, res, next) => {
  const images = [];
  try {
    if (!req.user.isHost)
      return res.status(403).json({ message: "A host account is required" });
    const { title, description, pricePerNight, amenities, propertyType } =
      req.body;
    let location;
    try {
      location =
        typeof req.body.location === "string"
          ? JSON.parse(req.body.location)
          : req.body.location;
    } catch {
      location = {
        city: req.body.location,
        country: req.body.country || "India",
      };
    }
    location = location || {
      city: req.body.city,
      country: req.body.country,
      address: req.body.address,
    };
    const maxGuests = Number(req.body.maxGuests || 2);
    if (
      typeof title !== "string" ||
      !title.trim() ||
      title.length > 120 ||
      typeof location.city !== "string" ||
      !location.city.trim() ||
      typeof location.country !== "string" ||
      !location.country.trim() ||
      !Number.isFinite(Number(pricePerNight)) ||
      Number(pricePerNight) < 1 ||
      !Number.isInteger(maxGuests) ||
      maxGuests < 1 ||
      maxGuests > 30
    )
      return res.status(400).json({
        message:
          "Provide a title, city, country, positive nightly rate, and 1–30 guests",
      });
    for (const file of req.files || []) {
      const result = await cloudinary.uploader.upload(
        `data:${file.mimetype};base64,${file.buffer.toString("base64")}`,
        { folder: "staywild/properties" },
      );
      images.push({ url: result.secure_url, public_id: result.public_id });
    }
    const property = await Property.create({
      title: title.trim(),
      description,
      location,
      pricePerNight: Number(pricePerNight),
      amenities:
        typeof amenities === "string"
          ? amenities
              .split(",")
              .map((a) => a.trim())
              .filter(Boolean)
          : [],
      propertyType,
      maxGuests,
      images,
      host: req.user._id,
    });
    res.status(201).json(property);
  } catch (err) {
    await Promise.allSettled(
      images.map((img) => cloudinary.uploader.destroy(img.public_id)),
    );
    next(err);
  }
};
exports.getProperties = async (req, res, next) => {
  try {
    const { q, location, minPrice, maxPrice } = req.query;
    const filter = { retiredAt: null };
    if (req.query.startDate !== undefined || req.query.endDate !== undefined) {
      const dates = bookingDates(req.query.startDate, req.query.endDate);
      if (!dates)
        return res
          .status(400)
          .json({ message: "Choose a valid check-in and a later checkout." });
      filter.blocks = { $not: { $elemMatch: overlap(dates.start, dates.end) } };
      filter._id = {
        $nin: await Booking.distinct("property", {
          status: { $ne: "cancelled" },
          startDate: { $lt: dates.end },
          endDate: { $gt: dates.start },
        }),
      };
    }
    for (const key of ["stepFree", "petsAllowed", "powerBackup"]) {
      const v = req.query[key];
      if (v !== undefined) {
        if (!["true", "false", "1", "0"].includes(v))
          return res.status(400).json({ message: "Invalid practical filter." });
        filter["practical." + key] = v === "true" || v === "1";
      }
    }
    for (const key of ["steps", "parkingWalkMeters", "wifiMbps"]) {
      const v = req.query[key];
      if (v !== undefined) {
        if (
          typeof v !== "string" ||
          !v.trim() ||
          !Number.isFinite(+v) ||
          +v < 0
        )
          return res.status(400).json({ message: "Invalid practical filter." });
        filter["practical." + key] = {
          [key === "wifiMbps" ? "$gte" : "$lte"]: +v,
          $type: "number",
        };
      }
    }
    if (q) {
      if (typeof q !== "string" || q.length > 200)
        return res
          .status(400)
          .json({ message: "Search must be under 200 characters" });
      const pattern = new RegExp(escapeRegex(q), "i");
      filter.$or = [
        { title: pattern },
        { "location.city": pattern },
        { "location.country": pattern },
      ];
    }
    if (location) {
      if (typeof location !== "string" || location.length > 200)
        return res.status(400).json({ message: "Invalid location" });
      filter["location.city"] = new RegExp(escapeRegex(location), "i");
    }
    if (minPrice !== undefined || maxPrice !== undefined) {
      filter.pricePerNight = {};
      for (const [key, value] of [
        ["$gte", minPrice],
        ["$lte", maxPrice],
      ]) {
        if (value !== undefined) {
          if (
            typeof value !== "string" ||
            !Number.isFinite(Number(value)) ||
            Number(value) < 0
          )
            return res.status(400).json({ message: "Invalid price range" });
          filter.pricePerNight[key] = Number(value);
        }
      }
    }
    res.json(
      (
        await Property.find(filter)
          .populate("host", "name")
          .sort({ createdAt: -1 })
      ).map(publicListing),
    );
  } catch (err) {
    next(err);
  }
};
exports.getPropertyById = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      return res.status(400).json({ message: "Invalid property ID" });
    const property = await Property.findOne({
      _id: req.params.id,
      retiredAt: null,
    }).populate("host", "name");
    if (!property)
      return res.status(404).json({ message: "Property not found" });
    res.json(publicListing(property));
  } catch (err) {
    next(err);
  }
};
exports.getMyProperties = async (req, res, next) => {
  try {
    res.json(
      await Property.find({
        host: req.user._id,
        $or: [{ retiredAt: null }, { "images.0": { $exists: true } }],
      }).sort({ createdAt: -1 }),
    );
  } catch (err) {
    next(err);
  }
};

exports.deleteProperty = async (req, res, next) => {
  try {
    if (!mongoose.isValidObjectId(req.params.id))
      throw problem(400, "Invalid property ID");
    const property = await withPropertyInventory(
      req.params.id,
      async (item, session) => {
        if (String(item.host) !== String(req.user._id))
          throw problem(403, "Only the owner can remove this stay.");
        if (!item.retiredAt) {
          const active = await Booking.exists({
            property: item._id,
            status: { $ne: "cancelled" },
            endDate: { $gt: parseDate(todayInIndia()) },
          }).session(session);
          if (active)
            throw problem(
              409,
              "This stay has an upcoming or ongoing reservation.",
            );
          item.retiredAt = new Date();
          await item.save({ session });
        }
        return { id: item._id, images: item.images.toObject() };
      },
    );
    // External side effects run after commit. The archive retains any failed IDs for retry.
    const removed = [];
    for (const img of property.images) {
      if (!img.public_id) continue;
      try {
        const result = await cloudinary.uploader.destroy(img.public_id);
        if (["ok", "not found"].includes(result?.result))
          removed.push(img.public_id);
      } catch {
        /* Owner can retry the remaining media from the host dashboard. */
      }
    }
    await Property.updateOne(
      { _id: property.id },
      {
        $pull: {
          images: { public_id: { $in: [...removed, null] } },
        },
      },
    );
    const pending = await Property.exists({
      _id: property.id,
      "images.0": { $exists: true },
    });
    res.status(pending ? 202 : 200).json({
      message: pending
        ? "Listing withdrawn. Retry photo cleanup in your host dashboard."
        : "Listing removed.",
    });
  } catch (err) {
    next(err);
  }
};
