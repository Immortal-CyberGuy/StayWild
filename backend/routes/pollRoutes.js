const router = require("express").Router();
const Poll = require("../models/Poll");
const Property = require("../models/Property");
const auth = require("../middleware/auth");
const { route } = require("../controllers/listingTools");
const { problem } = require("../utils/inventory");
const { bookingDates } = require("../utils/bookingDates");
const validId = (value) =>
  typeof value === "string" && /^[0-9a-f]{24}$/.test(value);
function result(p, user) {
  const counts = new Map();
  for (const choice of p.votes.values())
    counts.set(choice, (counts.get(choice) || 0) + 1);
  return {
    code: p._id,
    choices: p.choices.map((c) => ({
      property: c.property,
      title: c.title,
      count: counts.get(String(c.property)) || 0,
    })),
    startDate: p.startDate,
    endDate: p.endDate,
    guests: p.guests,
    closed: Boolean(p.closedAt),
    mine: user ? p.votes.get(String(user._id)) || null : null,
    organizer: user ? String(p.owner) === String(user._id) : false,
  };
}
router.use((req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
router.post(
  "/",
  auth,
  route(async (req, res) => {
    const { properties, startDate, endDate, guests = 1 } = req.body;
    if (
      !Array.isArray(properties) ||
      properties.length < 2 ||
      properties.length > 3 ||
      !properties.every(validId) ||
      new Set(properties).size !== properties.length
    )
      throw problem(400, "Choose two or three different live listings.");
    if (
      !Number.isInteger(guests) ||
      guests < 1 ||
      guests > 30 ||
      ((startDate || endDate) && !bookingDates(startDate, endDate))
    )
      throw problem(400, "Choose a valid party size and date range.");
    const listings = await Property.find({
      _id: { $in: properties },
      retiredAt: null,
    })
      .select("title")
      .lean();
    if (listings.length !== properties.length)
      throw problem(
        409,
        "One of these stays is no longer listed. Update the shortlist.",
      );
    const titles = new Map(listings.map((p) => [String(p._id), p.title]));
    const poll = await Poll.create({
      owner: req.user._id,
      guests,
      startDate: startDate || undefined,
      endDate: endDate || undefined,
      choices: properties.map((property) => ({
        property,
        title: titles.get(property),
      })),
    });
    res.status(201).json(result(poll, req.user));
  }),
);
router.get(
  "/mine",
  auth,
  route(async (req, res) => {
    const polls = await Poll.find({ owner: req.user._id })
      .sort({ createdAt: -1 })
      .select("choices.title closedAt")
      .limit(50)
      .lean();
    res.json(
      polls.map((p) => ({
        code: p._id,
        titles: p.choices.map((c) => c.title),
        closed: Boolean(p.closedAt),
      })),
    );
  }),
);
router.get(
  "/:code",
  (req, res, next) =>
    req.get("Authorization") ? auth(req, res, next) : next(),
  route(async (req, res) => {
    const poll = await Poll.findById(req.params.code);
    if (!poll) throw problem(404, "Poll not found.");
    res.json(result(poll, req.user));
  }),
);
router.put(
  "/:code/vote",
  auth,
  route(async (req, res) => {
    const choice = req.body.property;
    if (!validId(choice)) throw problem(400, "Choose a stay in this poll.");
    const poll = await Poll.findOneAndUpdate(
      { _id: req.params.code, closedAt: null, "choices.property": choice },
      { $set: { ["votes." + req.user._id]: choice } },
      { new: true },
    );
    if (!poll)
      throw problem(409, "Voting is closed or this choice is unavailable.");
    res.json(result(poll, req.user));
  }),
);
router.put(
  "/:code/close",
  auth,
  route(async (req, res) => {
    const poll =
      (await Poll.findOneAndUpdate(
        { _id: req.params.code, owner: req.user._id, closedAt: null },
        { $set: { closedAt: new Date() } },
        { new: true },
      )) || (await Poll.findOne({ _id: req.params.code, owner: req.user._id }));
    if (!poll) throw problem(404, "Poll not found.");
    res.json(result(poll, req.user));
  }),
);
module.exports = router;
