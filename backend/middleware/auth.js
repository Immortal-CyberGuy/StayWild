const jwt = require("jsonwebtoken");
const User = require("../models/User");
module.exports = async function auth(req, res, next) {
  const token = req.get("Authorization")?.match(/^Bearer (.+)$/i)?.[1];
  if (!token)
    return res.status(401).json({ message: "Please sign in to continue." });
  let decoded;
  try {
    decoded = jwt.verify(token, process.env.JWT_SECRET);
  } catch {
    return res
      .status(401)
      .json({ message: "Your session has expired. Please sign in again." });
  }
  try {
    req.user = await User.findById(decoded.id).select("-password");
    if (!req.user)
      return res.status(401).json({ message: "Please sign in again." });
    next();
  } catch (err) {
    next(err);
  }
};
