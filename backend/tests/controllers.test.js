const test = require("node:test");
const assert = require("node:assert/strict");
const Property = require("../models/Property");
const Booking = require("../models/Booking");
const properties = require("../controllers/propertyController");
const bookings = require("../controllers/bookingController");
const pid = "507f1f77bcf86cd799439011",
  uid = "507f1f77bcf86cd799439012";
function response() {
  return {
    code: 200,
    body: null,
    status(n) {
      this.code = n;
      return this;
    },
    json(value) {
      this.body = value;
      return this;
    },
  };
}
function fail(err) {
  throw err;
}
const mongoose = require("mongoose");
const originals = {
  transaction: mongoose.connection.transaction,
  acquire: Property.findOneAndUpdate,
  exists: Booking.exists,
  pf: Property.find,
  pid: Property.findById,
  pc: Property.create,
  bf: Booking.find,
  bc: Booking.create,
  bfo: Booking.findOne,
};
test.afterEach(() => {
  mongoose.connection.transaction = originals.transaction;
  Property.findOneAndUpdate = originals.acquire;
  Booking.exists = originals.exists;
  Property.find = originals.pf;
  Property.findById = originals.pid;
  Property.create = originals.pc;
  Booking.find = originals.bf;
  Booking.create = originals.bc;
  Booking.findOne = originals.bfo;
});
test("search targets nested location fields and treats regex characters literally", async () => {
  let filter;
  Property.find = (value) => {
    filter = value;
    return {
      populate() {
        return { sort: async () => [] };
      },
    };
  };
  const res = response();
  await properties.getProperties({ query: { q: "Goa.*" } }, res, fail);
  assert.equal(res.code, 200);
  assert.ok(filter.$or[1]["location.city"].test("Goa.*"));
  assert.equal(filter.$or[1]["location.city"].test("Goaaaa"), false);
});
test("listing creation stores structured location and capacity", async () => {
  let stored;
  Property.create = async (value) => {
    stored = value;
    return { _id: pid, ...value };
  };
  const res = response();
  await properties.createProperty(
    {
      user: { _id: uid, isHost: true },
      body: {
        title: "Forest cabin",
        city: "Manali",
        country: "India",
        pricePerNight: "4200",
        maxGuests: "4",
        amenities: "WiFi, Kitchen",
      },
      files: [],
    },
    res,
    fail,
  );
  assert.equal(res.code, 201);
  assert.equal(stored.location.city, "Manali");
  assert.equal(stored.pricePerNight, 4200);
  assert.equal(stored.maxGuests, 4);
  assert.deepEqual(stored.amenities, ["WiFi", "Kitchen"]);
});
test("invalid price range is rejected before a database query", async () => {
  const res = response();
  await properties.getProperties({ query: { minPrice: "NaN" } }, res, fail);
  assert.equal(res.code, 400);
});
function stubInventory(capacity, collision = false) {
  const session = {};
  mongoose.connection.transaction = (fn) => fn(session);
  Property.findOneAndUpdate = async (filter, update, options) => {
    assert.equal(filter._id, pid);
    assert.equal(options.session, session);
    assert.equal(update.$inc.inventoryRevision, 1);
    return { pricePerNight: 4200, maxGuests: capacity };
  };
  Booking.exists = (filter) => ({
    session: async (active) => {
      assert.equal(active, session);
      assert.deepEqual(filter.status, { $ne: "cancelled" });
      assert.equal(
        filter.startDate.$lt.toISOString().slice(0, 10),
        "2099-01-13",
      );
      assert.equal(filter.endDate.$gt.toISOString().slice(0, 10), "2099-01-10");
      return collision;
    },
  });
  return session;
}
function requestStay(guests = 2) {
  return {
    user: { _id: uid },
    body: {
      propertyId: pid,
      startDate: "2099-01-10",
      endDate: "2099-01-13",
      guests,
      totalPrice: 1,
    },
  };
}
test("server calculates the total and inserts in the inventory transaction", async () => {
  const session = stubInventory(4);
  let stored;
  Booking.create = async (values, options) => {
    assert.equal(options.session, session);
    [stored] = values;
    return values;
  };
  const res = response();
  await bookings.createBooking(requestStay(), res, fail);
  assert.equal(res.code, 201);
  assert.equal(stored.totalPrice, 12600);
});
test("overlapping reservations return conflict", async () => {
  stubInventory(4, true);
  let issue;
  await bookings.createBooking(requestStay(), response(), (err) => {
    issue = err;
  });
  assert.equal(issue.status, 409);
});
test("guest capacity is enforced on the server", async () => {
  stubInventory(2);
  let issue;
  await bookings.createBooking(requestStay(3), response(), (err) => {
    issue = err;
  });
  assert.equal(issue.status, 400);
});
test("only listing owner can inspect reservation guest details", async () => {
  Property.findById = async () => ({ host: uid });
  const res = response();
  await bookings.getPropertyBookings(
    { params: { propertyId: pid }, user: { _id: pid } },
    res,
    fail,
  );
  assert.equal(res.code, 403);
});
test("cancellation scopes the query to the authenticated guest", async () => {
  let filter;
  const booking = {
    startDate: new Date("2099-01-10"),
    status: "confirmed",
    save: async () => {},
  };
  Booking.findOne = async (value) => {
    filter = value;
    return booking;
  };
  const res = response();
  await bookings.cancelBooking(
    { params: { id: pid }, user: { _id: uid } },
    res,
    fail,
  );
  assert.equal(res.code, 200);
  assert.equal(filter.guest, uid);
  assert.equal(booking.status, "cancelled");
});
test("all route modules load without Stripe credentials", () => {
  delete process.env.STRIPE_SECRET_KEY;
  assert.doesNotThrow(() => {
    require("../routes/paymentRoutes");
    require("../routes/propertyRoutes");
    require("../routes/bookingRoutes");
  });
});
