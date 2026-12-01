module.exports = (err, req, res, next) => {
  console.error(err.message);
  const bad =
    err.name === "ValidationError" ||
    err.name === "CastError" ||
    err.name === "MulterError";
  const status = err.code === 11000 ? 409 : err.status || (bad ? 400 : 500);
  res
    .status(status)
    .json({
      message:
        err.code === 11000
          ? "An account with this email already exists"
          : status < 500
            ? err.message
            : "Something went wrong. Please try again.",
    });
};
