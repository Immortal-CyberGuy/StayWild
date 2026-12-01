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
const tools = require("../controllers/stayTools");
router.get("/host/day", auth, tools.hostDay);
router.put("/:id/arrival-window", auth, tools.arrivalWindow);
router.put("/:id/readiness", auth, tools.readiness);
router.get("/:id", auth, tools.details);
router.get("/:id/messages", auth, tools.messages);
router.post("/:id/messages", auth, tools.send);
router.post("/:id/change", auth, tools.requestChange);
router.patch("/:id/change/:change", auth, tools.decide);
router.post("/:id/review", auth, tools.review);
module.exports = router;
