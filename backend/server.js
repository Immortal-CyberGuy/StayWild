require("dotenv").config();
const express = require("express");
const cors = require("cors");
const mongoose = require("mongoose");
const connectDB = require("./config/db");
const app = express();
if (process.env.BEHIND_LOCAL_PROXY === "true") app.set("trust proxy", 1);
const origins = (process.env.CLIENT_ORIGINS || "")
  .split(",")
  .map((x) => x.trim())
  .filter(Boolean);
app.disable("x-powered-by");
app.use(
  cors({
    origin(origin, done) {
      const local =
        !origins.length &&
        /^https?:\/\/(localhost|127\.0\.0\.1)(:\d+)?$/.test(origin || "");
      done(null, !origin || origins.includes(origin) || local);
    },
  }),
);
app.use(express.json());
app.get("/api/health", (req, res) => {
  const ready = mongoose.connection.readyState === 1;
  res.status(ready ? 200 : 503).json({ ready });
});
app.use("/api/auth", require("./routes/authRoutes"));
app.use("/api/properties", require("./routes/propertyRoutes"));
app.use("/api/bookings", require("./routes/bookingRoutes"));
app.use("/api/polls", require("./routes/pollRoutes"));
app.use("/api/payments", require("./routes/paymentRoutes"));
app.get("/", (req, res) => res.send("Staywild API"));
app.use(require("./middleware/errorHandler"));

async function start() {
  if (
    !process.env.JWT_SECRET ||
    process.env.JWT_SECRET === "replace-with-a-long-random-secret"
  )
    throw new Error(
      "Set JWT_SECRET to a private random value before starting Staywild.",
    );
  await connectDB(process.env.MONGODB_URI);
  const hello = await mongoose.connection.db.admin().command({ hello: 1 });
  if (!hello.setName && hello.msg !== "isdbgrid")
    throw new Error(
      "Live bookings require a MongoDB replica set. Use Docker Compose or a replica-set URI.",
    );
  await Promise.all([
    require("./models/User").init(),
    require("./models/Property").init(),
    require("./models/Booking").init(),
    require("./models/Message").init(),
    require("./models/MailJob").init(),
    require("./models/Poll").init(),
  ]);
  const port = Number(process.env.PORT || 5000);
  const server = app.listen(port, () =>
    console.log("Staywild API ready on port " + server.address().port),
  );
  const stopMailer = require("./utils/mailer").startMailer();
  server.once("close", stopMailer);
  return server;
}
if (require.main === module)
  start().catch(async (err) => {
    console.error("Staywild startup failed:", err.message);
    await mongoose.disconnect();
    process.exitCode = 1;
  });
module.exports = { app, start };
