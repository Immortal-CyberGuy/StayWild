const mongoose = require("mongoose");
module.exports = async function connectDB(uri) {
  if (!uri)
    throw new Error("Set MONGODB_URI before connecting to the database.");
  await mongoose.connect(uri, { serverSelectionTimeoutMS: 15000 });
};
