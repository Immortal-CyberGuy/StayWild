const { test } = require("node:test");
const assert = require("node:assert/strict");
const { randomUUID } = require("node:crypto");
const mongoose = require("mongoose");
const jwt = require("jsonwebtoken");
const { app } = require("../server");
const User = require("../models/User");
const Property = require("../models/Property");
const Booking = require("../models/Booking");
const MailJob = require("../models/MailJob");
const Message = require("../models/Message");
const { deliverOne } = require("../utils/mailer");
const nodemailer = require("nodemailer");
const uri = process.env.TEST_MONGODB_URI;

test(
  "live guest and host workflows share inventory, privacy, reviews and email events",
  { skip: !uri },
  async (t) => {
    const dbName = "staywild_features_" + randomUUID().replaceAll("-", "");
    process.env.JWT_SECRET = randomUUID();
    process.env.SMTP_HOST = "localhost";
    process.env.MAIL_FROM = "Staywild <test@example.test>";
    await mongoose.connect(uri, { dbName });
    const server = app.listen(0, "127.0.0.1");
    await new Promise((resolve) => server.once("listening", resolve));
    const base = "http://127.0.0.1:" + server.address().port + "/api";
    try {
      await Promise.all(
        [User, Booking, Property, Message, MailJob].map((m) => m.init()),
      );
      async function person(name, isHost = false) {
        const u = await User.create({
          name,
          email: name.split(" ")[0] + "@example.test",
          password: randomUUID(),
          isHost,
        });
        return {
          id: u.id,
          token: jwt.sign({ id: u.id }, process.env.JWT_SECRET),
        };
      }
      const host = await person("Host", true),
        guest = await person("Gita Walker"),
        other = await person("Other");
      async function call(method, path, user, body, status = 200) {
        const response = await fetch(base + path, {
          method,
          headers: {
            "Content-Type": "application/json",
            ...(user ? { Authorization: "Bearer " + user.token } : {}),
          },
          body: body === undefined ? undefined : JSON.stringify(body),
        });
        const data = response.status === 204 ? null : await response.json();
        assert.equal(
          response.status,
          status,
          method + " " + path + " " + JSON.stringify(data),
        );
        return data;
      }
      const photos = [
        { url: "https://example.test/one.webp" },
        { url: "https://example.test/two.webp" },
      ];
      const p = await Property.create({
        title: "Cedar Cottage",
        host: host.id,
        maxGuests: 4,
        pricePerNight: 2000,
        images: photos,
        location: {
          address: "Old private address",
          city: "Goa",
          country: "India",
        },
      });
      const prop = "/properties/" + p.id,
        dates = { startDate: "2099-06-05", endDate: "2099-06-07", guests: 2 };
      const book = (user, r, status = 201) =>
        call("POST", "/bookings", user, { propertyId: p.id, ...r }, status);
      let b, booking, change, block;
      await t.test(
        "owner edits gallery, facts and private directions; public filters exclude unknowns",
        async () => {
          await call("PATCH", prop, other, { pricePerNight: 1 }, 404);
          await call("PATCH", prop, host, { photoOrder: [0, 0] }, 400);
          const edit = await call("PATCH", prop, host, {
            photoOrder: [1, 0],
            amenities: ["Kitchen"],
            description: "By the orchard",
            practical: {
              steps: 0,
              stepFree: true,
              petsAllowed: false,
              wifiMbps: 50,
            },
            arrival: {
              address: "Private lane",
              lastTurn: "Turn at oak",
              lat: 12,
              lng: 74,
              entrancePhoto: photos[0].url,
            },
          });
          assert.equal(edit.images[0].url, photos[1].url);
          const pub = await call("GET", prop);
          assert.equal(pub.arrival, undefined);
          assert.equal(pub.location.address, undefined);
          assert.equal(pub.blocks, undefined);
          assert.equal(
            (await call("GET", "/properties?stepFree=true&wifiMbps=50&steps=0"))
              .length,
            1,
          );
          assert.equal(
            (await call("GET", "/properties?powerBackup=true")).length,
            0,
          );
        },
      );
      await t.test(
        "blocks hide inventory, protect private notes and return priced same-length alternatives",
        async () => {
          block = await call(
            "POST",
            prop + "/blocks",
            host,
            { ...dates, note: "Floor repair" },
            201,
          );
          await book(guest, dates, 409);
          assert.equal(
            (
              await call(
                "GET",
                "/properties?startDate=" +
                  dates.startDate +
                  "&endDate=" +
                  dates.endDate,
              )
            ).length,
            0,
          );
          const windows = await call(
            "GET",
            prop +
              "/availability?startDate=" +
              dates.startDate +
              "&endDate=" +
              dates.endDate,
          );
          assert.equal(windows.available, false);
          assert.deepEqual(windows.alternatives[0], {
            startDate: "2099-06-07",
            endDate: "2099-06-09",
            totalPrice: 4000,
          });
          await call(
            "GET",
            prop + "/calendar?month=2099-06",
            other,
            undefined,
            404,
          );
          assert.equal(
            (await call("GET", prop + "/calendar?month=2099-06", host))
              .blocks[0].note,
            "Floor repair",
          );
          await call(
            "DELETE",
            prop + "/blocks/" + block._id,
            host,
            undefined,
            204,
          );
          b = await book(guest, dates);
          booking = "/bookings/" + b._id;
          await call("POST", prop + "/blocks", host, dates, 409);
          assert.equal(
            (await call("GET", prop + "/calendar?month=2099-06", host))
              .reservations.length,
            1,
          );
        },
      );
      const delivered = [];
      const stream = nodemailer.createTransport({
        streamTransport: true,
        buffer: true,
        newline: "unix",
      });
      const capture = {
        sendMail: async (mail) => {
          const info = await stream.sendMail(mail);
          delivered.push({ mail, raw: info.message.toString() });
        },
      };
      await t.test(
        "confirmation, check-in reminder and retry survive independent worker runs",
        async () => {
          assert.equal(await MailJob.countDocuments({ booking: b._id }), 2);
          await deliverOne({
            sendMail: async () => {
              throw Error("temporarily unavailable");
            },
          });
          assert.equal(await MailJob.countDocuments({ booking: b._id }), 2);
          await deliverOne(capture, new Date(Date.now() + 5 * 60000));
          await deliverOne(capture, new Date("2099-06-04T02:00:00Z"));
          assert.match(delivered[0].raw, /Reservation confirmed/);
          assert.match(delivered[0].raw, /00:00 India time/);
          assert.match(delivered[1].mail.subject, /reminder/);
          assert.equal(await MailJob.countDocuments({ booking: b._id }), 0);
        },
      );
      await t.test(
        "only participants can read directions and exchange messages",
        async () => {
          assert.equal(
            (await call("GET", booking, guest)).arrival.lastTurn,
            "Turn at oak",
          );
          await call("GET", booking, other, undefined, 404);
          assert.equal(
            (await call("GET", "/bookings/me", guest))[0].property.arrival,
            undefined,
          );
          await call(
            "POST",
            booking + "/messages",
            guest,
            { text: "Where do we park?" },
            201,
          );
          await call(
            "POST",
            booking + "/messages",
            host,
            { text: "Under the oak." },
            201,
          );
          const thread = await call("GET", booking + "/messages", guest);
          assert.deepEqual(
            thread.messages.map((x) => x.author),
            ["Guest", "Host"],
          );
          await call("GET", booking + "/messages", other, undefined, 404);
          await call("POST", booking + "/messages", other, { text: "hi" }, 404);
          await call(
            "POST",
            booking + "/review",
            guest,
            { rating: 5, text: "Too early" },
            409,
          );
        },
      );
      await t.test(
        "arrival coordination is scoped to the stay and the host's daily board",
        async () => {
          const date = dates.startDate;
          const eta = {
              checkInDate: date,
              window: { from: "15:00", until: "16:30" },
            },
            ready = { checkInDate: date, ready: true };
          const arrival = booking + "/arrival-window",
            readiness = booking + "/readiness",
            day = "/bookings/host/day?date=" + date;
          await call("PUT", arrival, host, eta, 403);
          await call("PUT", arrival, other, eta, 404);
          await call(
            "PUT",
            arrival,
            guest,
            { ...eta, window: { from: "25:00", until: "27:00" } },
            400,
          );
          await call(
            "PUT",
            arrival,
            guest,
            { ...eta, window: { from: "16:00", until: "15:00" } },
            400,
          );
          await call("PUT", arrival, guest, eta);
          await call("PUT", arrival, guest, { ...eta, window: null });
          assert.equal(
            (await call("GET", booking, guest)).arrivalWindow,
            undefined,
          );
          await call("PUT", arrival, guest, eta);
          await call("PUT", readiness, guest, ready, 403);
          await call("PUT", readiness, host, ready);
          const foreign = await person("AnotherHost", true);
          assert.deepEqual((await call("GET", day, foreign)).arrivals, []);
          await call("GET", day, guest, undefined, 403);
          await call(
            "GET",
            "/bookings/host/day?date=2099-02-30",
            host,
            undefined,
            400,
          );
          const adjacent = await Booking.create({
            property: p.id,
            guest: other.id,
            startDate: new Date("2099-06-03"),
            endDate: new Date(date),
            guests: 1,
            totalPrice: 2000,
          });
          const secondListing = await Property.create({
            host: host.id,
            title: "Hill annex",
            pricePerNight: 1000,
          });
          const foreignListing = await Property.create({
            host: foreign.id,
            title: "Other host’s listing",
            pricePerNight: 1000,
          });
          const insertArrival = (property) =>
            Booking.create({
              property,
              guest: other.id,
              startDate: new Date(date),
              endDate: new Date(dates.endDate),
              totalPrice: 2000,
            });
          const [secondArrival, foreignArrival] = await Promise.all([
            insertArrival(secondListing.id),
            insertArrival(foreignListing.id),
          ]);
          assert.deepEqual(
            (await call("GET", day, foreign)).arrivals.map((row) => row.id),
            [foreignArrival.id],
          );
          const board = await call("GET", day, host);
          assert.deepEqual(
            board.arrivals.map((row) => row.id),
            [b._id, secondArrival.id],
          );
          assert.equal(board.arrivals[0].id, b._id);
          assert.equal(board.arrivals[0].ready, true);
          assert.deepEqual(board.arrivals[0].window, eta.window);
          assert.equal(board.departures[0].id, adjacent.id);
          assert.equal((await call("GET", booking, guest)).checkInReady, true);
        },
      );
      await t.test(
        "requests preserve the original, recheck blocks, and honor the accepted quote",
        async () => {
          await call("PATCH", prop, host, { pricePerNight: 3000 });
          assert.equal((await call("GET", booking, guest)).totalPrice, 4000);
          const proposed = {
            startDate: "2099-06-08",
            endDate: "2099-06-11",
            guests: 3,
          };
          const request = () =>
            call("POST", booking + "/change", guest, proposed, 201);
          change = await request();
          assert.equal(change.totalPrice, 9000);
          assert.equal(
            (await call("GET", booking, guest)).startDate.slice(0, 10),
            dates.startDate,
          );
          const decision = (action, who = host, status = 200) =>
            call(
              "PATCH",
              booking + "/change/" + change._id,
              who,
              { decision: action },
              status,
            );
          await decision("accepted", guest, 403);
          await decision("declined");
          change = await request();
          await decision("withdrawn", guest);
          change = await request();
          const block = await call(
            "POST",
            prop + "/blocks",
            host,
            proposed,
            201,
          );
          await decision("accepted", host, 409);
          assert.equal((await call("GET", booking, guest)).totalPrice, 4000);
          await call(
            "DELETE",
            prop + "/blocks/" + block._id,
            host,
            undefined,
            204,
          );
          await call("PATCH", prop, host, { pricePerNight: 5000 });
          await decision("accepted");
          await decision("accepted", host, 409);
          const revised = await call("GET", booking, guest);
          assert.equal(revised.arrivalWindow, undefined);
          assert.equal(revised.checkInReady, false);
          await call(
            "PUT",
            booking + "/arrival-window",
            guest,
            { checkInDate: dates.startDate, window: null },
            409,
          );
          await call(
            "PUT",
            booking + "/readiness",
            host,
            { checkInDate: dates.startDate, ready: true },
            409,
          );
          assert.equal(revised.totalPrice, 9000);
          assert.equal(revised.guests, 3);
          assert.equal(revised.endDate.slice(0, 10), proposed.endDate);
          assert.equal(
            await MailJob.countDocuments({ kind: "reminder", booking: b._id }),
            1,
          );
          await call("PATCH", booking + "/cancel", other, undefined, 404);
          await call("PATCH", booking + "/cancel", guest);
          await call("PATCH", booking + "/cancel", guest);
          assert.equal((await call("GET", booking, guest)).arrival, null);
          assert.deepEqual(
            (
              await call(
                "GET",
                "/bookings/host/day?date=" + proposed.startDate,
                host,
              )
            ).arrivals,
            [],
          );
          await call(
            "PUT",
            booking + "/readiness",
            host,
            { checkInDate: proposed.startDate, ready: true },
            409,
          );
          assert.equal(await MailJob.countDocuments({ booking: b._id }), 1);
          await deliverOne(capture);
          assert.equal(delivered.at(-1).mail.to, "host@example.test");
        },
      );
      await t.test(
        "group polls keep one vote per account, private ballots and immutable final results",
        async () => {
          const second = await Property.create({
            title: "Garden room",
            host: host.id,
            pricePerNight: 1200,
          });
          const options = { properties: [p.id, second.id], ...dates };
          await call("POST", "/polls", null, options, 401);
          await call(
            "POST",
            "/polls",
            guest,
            { ...options, properties: [p.id, p.id] },
            400,
          );
          const created = await call("POST", "/polls", guest, options, 201),
            path = "/polls/" + created.code;
          assert.equal(created.organizer, true);
          assert.equal(created.startDate, dates.startDate);
          await call("PUT", path + "/vote", null, { property: p.id }, 401);
          await call("PUT", path + "/vote", guest, { property: other.id }, 409);
          const vote = (who, property) =>
            call("PUT", path + "/vote", who, { property });
          await Promise.all([
            vote(host, p.id),
            vote(other, second.id),
            vote(guest, p.id),
          ]);
          await vote(guest, second.id);
          await vote(guest, second.id);
          const publicView = await call("GET", path);
          assert.deepEqual(
            publicView.choices.map((c) => c.count),
            [1, 2],
          );
          assert.equal(publicView.mine, null);
          assert.equal(publicView.organizer, false);
          assert.equal(publicView.votes, undefined);
          assert.equal(publicView.owner, undefined);
          assert.equal((await call("GET", path, guest)).mine, second.id);
          assert.equal(
            (await call("GET", "/polls/mine", guest))[0].code,
            created.code,
          );
          assert.deepEqual(await call("GET", "/polls/mine", other), []);
          await call("PUT", path + "/close", other, {}, 404);
          await call("PUT", path + "/close", guest, {});
          await call("PUT", path + "/close", guest, {});
          await call("PUT", path + "/vote", guest, { property: p.id }, 409);
          assert.equal((await call("GET", path)).closed, true);
        },
      );
      await t.test(
        "only the guest can publish one review after checkout",
        async () => {
          const past = await Booking.create({
            property: p.id,
            guest: guest.id,
            startDate: new Date("2020-01-01"),
            endDate: new Date("2020-01-02"),
            totalPrice: 1000,
            guests: 1,
          });
          const path = "/bookings/" + past.id + "/review",
            review = { rating: 4, text: "Clear directions and a quiet night." };
          await call("POST", path, host, review, 409);
          await call("POST", path, guest, review, 201);
          await call("POST", path, guest, review, 409);
          const r = await call("GET", prop + "/reviews");
          assert.equal(r.count, 1);
          assert.equal(r.average, 4);
          assert.equal(r.reviews[0].name, "Gita");
          assert.equal(r.reviews[0].text, review.text);
          assert.equal(r.reviews[0].guest, undefined);
        },
      );
    } finally {
      await new Promise((resolve) => server.close(resolve));
      try {
        if (mongoose.connection.name === dbName)
          await mongoose.connection.dropDatabase();
      } finally {
        await mongoose.disconnect();
      }
    }
  },
);
