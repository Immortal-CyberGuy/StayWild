const nodemailer = require("nodemailer");
const { randomUUID } = require("node:crypto");
const MailJob = require("../models/MailJob");
const User = require("../models/User");
const { todayInIndia } = require("./bookingDates");
function configured() {
  return Boolean(process.env.SMTP_HOST && process.env.MAIL_FROM);
}
async function scheduleMail(b, p, event, session) {
  const now = new Date();
  if (event !== "confirmation")
    await MailJob.deleteMany(
      {
        booking: b._id,
        kind: { $in: ["reminder", "confirmation", "changed"] },
      },
      { session },
    );
  if (!configured()) return;
  const snapshot = {
    booking: b._id,
    recipient: b.guest,
    title: p.title,
    startDate: b.startDate,
    endDate: b.endDate,
    guests: b.guests,
    totalPrice: b.totalPrice,
  };
  const jobs = [{ ...snapshot, kind: event, due: now }];
  if (event === "cancellation") jobs[0].recipient = p.host;
  else {
    const cutoff = Date.parse(
      b.startDate.toISOString().slice(0, 10) + "T00:00:00+05:30",
    );
    const due = new Date(cutoff - 86400000);
    if (due > now) jobs.push({ ...snapshot, kind: "reminder", due });
  }
  await MailJob.create(jobs, { session, ordered: true });
}
function envelope(job, email) {
  const title = {
    confirmation: "Reservation confirmed",
    reminder: "Check-in reminder",
    changed: "Reservation updated",
    cancellation: "Guest cancelled a reservation",
  }[job.kind];
  const start = job.startDate.toISOString().slice(0, 10),
    end = job.endDate.toISOString().slice(0, 10);
  return {
    from: process.env.MAIL_FROM,
    to: email,
    messageId: "<" + job._id + "@staywild.invalid>",
    subject: title + " · " + job.title,
    text: [
      title,
      job.title,
      "Reservation " + job.booking,
      start + " to " + end,
      job.guests + " guest(s) · INR " + job.totalPrice,
      "Guest cancellation closes at 00:00 India time on " + start + ".",
    ].join("\n"),
  };
}
async function deliverOne(transport, now = new Date()) {
  const lease = randomUUID();
  const job = await MailJob.findOneAndUpdate(
    { due: { $lte: now } },
    { $set: { lease, due: new Date(+now + 180000) }, $inc: { attempts: 1 } },
    { new: true, sort: { due: 1 } },
  );
  if (!job) return false;
  const locked = { _id: job._id, lease };
  try {
    const user = await User.findById(job.recipient).select("email");
    if (
      user?.email &&
      (job.kind !== "reminder" ||
        job.startDate.toISOString().slice(0, 10) > todayInIndia(now))
    )
      await transport.sendMail(envelope(job, user.email));
    await MailJob.deleteOne(locked);
  } catch {
    await MailJob.updateOne(locked, {
      $set: {
        due: new Date(
          +now + Math.min(3600000, 60000 * 2 ** Math.min(job.attempts, 6)),
        ),
        lease: null,
      },
    });
    console.warn("Reservation email delivery deferred", String(job._id));
  }
  return true;
}
function startMailer() {
  if (!configured()) return () => {};
  const port = Number(process.env.SMTP_PORT || 587);
  const transport = nodemailer.createTransport({
    host: process.env.SMTP_HOST,
    port,
    secure: port === 465,
    requireTLS: process.env.SMTP_REQUIRE_TLS !== "false" && port !== 465,
    connectionTimeout: 15000,
    socketTimeout: 45000,
    auth: process.env.SMTP_USER
      ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
      : undefined,
  });
  let running = false;
  async function tick() {
    if (running) return;
    running = true;
    try {
      for (let i = 0; i < 50; i++) if (!(await deliverOne(transport))) break;
    } catch {
      console.warn("Reservation email queue unavailable");
    } finally {
      running = false;
    }
  }
  const timer = setInterval(tick, 30000);
  timer.unref();
  tick();
  return () => {
    clearInterval(timer);
    transport.close();
  };
}
module.exports = { scheduleMail, startMailer, deliverOne, envelope };
