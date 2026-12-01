const router = require("express").Router();
const auth = require("../middleware/auth");
const {
  createBooking,
  getUserBookings,
  getPropertyBookings,
  cancelBooking,
} = require("../controllers/bookingController");
router.post("/", auth, createBooking);
router.get("/me", auth, getUserBookings);
router.get("/property/:propertyId", auth, getPropertyBookings);
router.patch("/:id/cancel", auth, cancelBooking);
module.exports = router;
