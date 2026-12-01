const router = require("express").Router();
const mongoose = require("mongoose");
const auth = require("../middleware/auth");
const Booking = require("../models/Booking");
// The app does not collect payments. Keep the endpoint disabled until payment
// confirmation, idempotency, and webhook reconciliation are implemented.
router.post("/create-payment-intent", auth, async (req, res) => {
  if (!mongoose.isValidObjectId(req.body.bookingId))
    return res.status(400).json({ message: "A valid booking ID is required" });
  try {
    const booking = await Booking.findOne({
      _id: req.body.bookingId,
      guest: req.user._id,
    });
    if (!booking) return res.status(404).json({ message: "Booking not found" });
    return res
      .status(503)
      .json({
        message:
          "Online payments are not enabled. No payment has been collected.",
      });
  } catch {
    res.status(500).json({ message: "Unable to check booking" });
  }
});
module.exports = router;
