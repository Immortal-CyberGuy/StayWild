const router = require("express").Router();
const auth = require("../middleware/auth");
const multer = require("multer");
const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 5 * 1024 * 1024, files: 6 },
  fileFilter: (req, file, cb) => {
    if (["image/jpeg", "image/png", "image/webp"].includes(file.mimetype))
      cb(null, true);
    else
      cb(
        Object.assign(new Error("Use JPEG, PNG, or WebP images"), {
          status: 400,
        }),
      );
  },
});
const {
  createProperty,
  getProperties,
  getMyProperties,
  getPropertyById,
  deleteProperty,
} = require("../controllers/propertyController");
router.post(
  "/",
  auth,
  (req, res, next) =>
    req.user.isHost
      ? next()
      : res.status(403).json({ message: "A host account is required" }),
  upload.array("images", 6),
  createProperty,
);
router.get("/", getProperties);
router.get("/mine", auth, getMyProperties);
const tools = require("../controllers/listingTools");
router.get("/:id/manage", auth, tools.manage);
router.patch("/:id", auth, tools.edit);
router.get("/:id/calendar", auth, tools.calendar);
router.post("/:id/blocks", auth, tools.block);
router.delete("/:id/blocks/:block", auth, tools.unblock);
router.get("/:id/availability", tools.windows);
router.get("/:id/reviews", tools.reviews);
router.get("/:id", getPropertyById);
router.delete("/:id", auth, deleteProperty);
module.exports = router;
