require("dotenv").config();
const connectDB = require("../config/db");
const User = require("../models/User");
const Property = require("../models/Property");
const Booking = require("../models/Booking");

(async () => {
  try {
    if (process.env.ALLOW_DESTRUCTIVE_SEED !== "true")
      throw new Error(
        "Seed clears bookings, users and listings. Set ALLOW_DESTRUCTIVE_SEED=true only for a disposable development database.",
      );
    await connectDB(process.env.MONGODB_URI || process.env.MONGO_URI);
    await require("../models/MailJob").deleteMany();
    await require("../models/Message").deleteMany();
    await require("../models/Poll").deleteMany();
    await Booking.deleteMany();
    await User.deleteMany();
    await Property.deleteMany();
    const hostPass = "HostPass123";
    const guestPass = "GuestPass123";
    const host = await User.create({
      name: "Demo Host",
      email: "host@example.com",
      password: hostPass,
      isHost: true,
    });
    const guest = await User.create({
      name: "Demo Guest",
      email: "guest@example.com",
      password: guestPass,
      isHost: false,
    });
    await Property.create({
      host: host._id,
      title: "Cozy 1BHK in Downtown",
      description: "Near metro and cafes",
      location: { city: "Mumbai", country: "India", address: "MG Road" },
      pricePerNight: 1500,
      maxGuests: 2,
      images: [],
      amenities: ["WiFi", "AC"],
    });
    console.log("Seed completed");
    process.exit();
  } catch (err) {
    console.error(err);
    process.exit(1);
  }
})();
