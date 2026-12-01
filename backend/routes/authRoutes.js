const express = require("express");
const router = express.Router();
const {
  register,
  login,
  getProfile,
} = require("../controllers/authController");
const auth = require("../middleware/auth");
const { rateLimit } = require("express-rate-limit");
const limitAttempts = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 30,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  skipSuccessfulRequests: true,
  message: { message: "Too many attempts. Try again in 15 minutes." },
});

router.post("/register", limitAttempts, register);
router.post("/login", limitAttempts, login);
router.get("/me", auth, getProfile);

module.exports = router;
