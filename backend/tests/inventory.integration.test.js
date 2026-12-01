const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const Property = require("../models/Property");
const Booking = require("../models/Booking");
const {
  createBooking,
  cancelBooking,
} = require("../controllers/bookingController");
const { deleteProperty } = require("../controllers/propertyController");

// The URI selects a test server. Every run owns a freshly named database.
const uri = process.env.TEST_MONGODB_URI;
async function call(controller, request) {
  const response = {
    code: 200,
    status(n) {
      this.code = n;
      return this;
    },
    json(body) {
      this.body = body;
      return this;
    },
  };
  await controller(request, response, (err) => {
    if (!err.status) throw err;
    response.status(err.status).json({ message: err.message });
  });
  return response;
}

test(
  "inventory serializes competing writes and respects pre-upgrade reservations",
  { skip: !uri },
  async () => {
    const dbName = "staywild_test_" + randomUUID().replaceAll("-", "");
    await mongoose.connect(uri, { dbName });
    try {
      await Promise.all([Booking.init(), Property.init()]);
      const host = new mongoose.Types.ObjectId();
      const guest = new mongoose.Types.ObjectId();
      const legacy = await Property.collection.insertOne({
        host,
        title: "Test cabin",
        pricePerNight: 4500,
        maxGuests: 2,
        images: [],
      });
      const propertyId = legacy.insertedId;
      const reserve = (startDate, endDate) =>
        call(createBooking, {
          user: { _id: guest },
          body: { propertyId, startDate, endDate, guests: 2 },
        });
      const remove = () =>
        call(deleteProperty, {
          user: { _id: host },
          params: { id: propertyId },
        });
      const old = await Booking.collection.insertOne({
        property: propertyId,
        guest,
        startDate: new Date("2099-06-01"),
        endDate: new Date("2099-06-03"),
        totalPrice: 9000,
        guests: 2,
      });
      assert.equal((await reserve("2099-06-01", "2099-06-02")).code, 409);
      const results = await Promise.all([
        reserve("2099-06-03", "2099-06-05"),
        reserve("2099-06-03", "2099-06-05"),
      ]);
      assert.deepEqual(results.map((r) => r.code).sort(), [201, 409]);
      const winner = results.find((r) => r.code === 201).body;
      assert.equal(winner.totalPrice, 9000);
      assert.equal((await remove()).code, 409);
      for (const id of [old.insertedId, winner._id]) {
        assert.equal(
          (await call(cancelBooking, { user: { _id: guest }, params: { id } }))
            .code,
          200,
        );
      }
      const [booking, removal] = await Promise.all([
        reserve("2099-06-03", "2099-06-05"),
        remove(),
      ]);
      assert.ok(
        (booking.code === 201 && removal.code === 409) ||
          (booking.code === 404 && removal.code === 200),
      );
      const active = await Booking.countDocuments({
        property: propertyId,
        status: { $ne: "cancelled" },
      });
      assert.equal(active, booking.code === 201 ? 1 : 0);
    } finally {
      try {
        if (mongoose.connection.name === dbName)
          await mongoose.connection.dropDatabase();
      } finally {
        await mongoose.disconnect();
      }
    }
  },
);
