const mongoose = require("mongoose");
const Property = require("../models/Property");
function problem(status, message) {
  return Object.assign(new Error(message), { status });
}
// Writing the same property serializes booking and removal. A retried transaction
// takes a new snapshot and sees the winner's committed reservation.
async function withPropertyInventory(id, operation) {
  let result;
  await mongoose.connection.transaction(
    async (session) => {
      const property = await Property.findOneAndUpdate(
        { _id: id },
        { $inc: { inventoryRevision: 1 } },
        { new: true, session },
      );
      if (!property) throw problem(404, "Property not found");
      result = await operation(property, session);
    },
    { readPreference: "primary", writeConcern: { w: "majority" } },
  );
  return result;
}
module.exports = { withPropertyInventory, problem };
