const { test, expect } = require("@playwright/test");
const { randomUUID } = require("node:crypto");
const { readFile } = require("node:fs/promises");
const uri = process.env.TEST_MONGODB_URI;
test("host and guest use the same live calendar, guide, conversation and shortlist", async ({
  browser,
}) => {
  test.skip(
    !uri,
    "Set TEST_MONGODB_URI to run against a disposable MongoDB replica set.",
  );
  test.setTimeout(150000);
  const mongoose = require("../../backend/node_modules/mongoose");
  const jwt = require("../../backend/node_modules/jsonwebtoken");
  const { app } = require("../../backend/server");
  const User = require("../../backend/models/User"),
    Property = require("../../backend/models/Property"),
    Booking = require("../../backend/models/Booking");
  process.env.JWT_SECRET = randomUUID();
  process.env.SMTP_HOST = "";
  const dbName = "staywild_browser_" + randomUUID().replaceAll("-", "");
  await mongoose.connect(uri, { dbName });
  const server = app.listen(0, "127.0.0.1");
  await new Promise((resolve) => server.once("listening", resolve));
  const endpoint = "http://127.0.0.1:" + server.address().port;
  const contexts = [],
    errors = [];
  async function visit(user, width = 1100) {
    const ctx = await browser.newContext({
      baseURL: "http://127.0.0.1:4817",
      viewport: { width, height: 850 },
    });
    contexts.push(ctx);
    if (user)
      await ctx.addInitScript(
        ({ account, token }) => {
          if (location.origin !== "http://127.0.0.1:4817") return;
          localStorage.setItem("user", JSON.stringify(account));
          localStorage.setItem("token", token);
        },
        {
          account: { id: user.id, name: user.name, isHost: user.isHost },
          token: jwt.sign({ id: user.id }, process.env.JWT_SECRET),
        },
      );
    await ctx.route(/^https:\/\/fonts\./, (r) => r.abort());
    await ctx.route("**/api/**", async (r) => {
      const u = new URL(r.request().url());
      try {
        await r.fulfill({
          response: await r.fetch({ url: endpoint + u.pathname + u.search }),
        });
      } catch (err) {
        if (!r.request().failure() && !ctx.pages().every((p) => p.isClosed()))
          throw err;
      }
    });
    const page = await ctx.newPage();
    page.setDefaultTimeout(12000);
    page.on("pageerror", (error) => errors.push(error.message));
    return page;
  }
  try {
    const user = async (name, isHost) =>
      User.create({
        name,
        isHost,
        password: randomUUID(),
        email: name + "@example.test",
      });
    const host = await user("Host", true),
      guest = await user("Guest", false);
    const img = "/photos/photo-1449158743715-0a90ebb6d2d8.webp";
    const stay = await Property.create({
      host: host.id,
      title: "Hill Cabin",
      pricePerNight: 1000,
      maxGuests: 4,
      location: { city: "Manali", country: "India" },
      images: [{ url: img }],
    });
    await Property.create({
      host: host.id,
      title: "Valley Cottage",
      pricePerNight: 1800,
      maxGuests: 4,
      location: { city: "Manali", country: "India" },
    });
    const hp = await visit(host),
      gp = await visit(guest, 390);
    await hp.goto("/hosting");
    await hp
      .locator(".host-listing")
      .filter({ hasText: "Hill Cabin" })
      .getByRole("link", { name: /Manage listing/ })
      .click();
    await hp.getByRole("button", { name: "Edit listing" }).click();
    await hp.getByLabel("Nightly rate").fill("1200");
    await hp.getByLabel("Step-free entrance").selectOption("true");
    await hp.getByLabel("Exact address").fill("Orchard Lane");
    await hp.getByLabel("Last turn or landmark").fill("Turn at the oak");
    await hp.getByLabel("Entrance photo").selectOption(img);
    await hp.getByRole("button", { name: "Save listing changes" }).click();
    await expect(hp.getByText("Listing changes saved.")).toBeVisible();
    await hp.getByRole("button", { name: "Calendar", exact: true }).click();
    await hp.getByLabel("First blocked night").fill("2099-05-01");
    await hp.getByLabel("Reopen on").fill("2099-05-03");
    await hp.getByRole("button", { name: "Block dates" }).click();
    await expect(hp.locator(".cal-day.blocked")).toHaveCount(2);
    await gp.goto("/?stepFree=1");
    await expect(gp.locator(".stay-card")).toHaveCount(1);
    await gp.goto(
      "/properties/" +
        stay.id +
        "?startDate=2099-05-01&endDate=2099-05-03&guests=2",
    );
    await expect(
      gp.getByRole("heading", { name: "These dates are unavailable" }),
    ).toBeVisible();
    await gp.locator(".option-row").first().click();
    await expect(gp.getByLabel("Check in", { exact: true })).toHaveValue(
      "2099-05-03",
    );
    await gp.getByRole("button", { name: "Reserve this stay" }).click();
    await gp.getByRole("link", { name: "Open reservation" }).click();
    await expect(gp.getByText("Turn at the oak")).toBeVisible();
    await gp.getByLabel("Arriving from").fill("15:00");
    await gp.getByLabel("Arriving by").fill("17:00");
    await gp.getByRole("button", { name: "Share arrival window" }).click();
    await expect(
      gp.getByText("Expected arrival 15:00–17:00 IST"),
    ).toBeVisible();
    const calendarPage = hp.url();
    await hp.goto("/hosting");
    await hp.getByRole("link", { name: "Arrivals and departures" }).click();
    await hp.getByLabel("Board date").fill("2099-05-03");
    await expect(hp.getByText("15:00–17:00 IST")).toBeVisible();
    await hp.getByRole("button", { name: "Mark ready", exact: true }).click();
    await expect(
      hp.getByText("Ready for check-in", { exact: true }),
    ).toBeVisible();
    await gp.getByRole("button", { name: "Refresh reservation" }).click();
    await expect(
      gp.getByText("Your host marked this stay ready for check-in."),
    ).toBeVisible();
    await hp.goto(calendarPage);
    const download = gp.waitForEvent("download");
    await gp.getByRole("button", { name: "Download offline guide" }).click();
    const file = await download;
    const html = await readFile(await file.path(), "utf8");
    expect(html).toContain("data:image/webp;base64,");
    expect(html).toContain("Orchard Lane");
    await gp.getByLabel("Your message").fill("Is there a kettle?");
    await gp.getByRole("button", { name: "Send message" }).click();
    await gp.getByLabel("Requested checkout").fill("2099-05-06");
    await gp.getByRole("button", { name: "Request change" }).click();
    await expect(
      gp.getByText("Request pending", { exact: true }),
    ).toBeVisible();
    await hp.reload();
    await hp.getByLabel("Month", { exact: true }).fill("2099-05");
    await hp.locator(".agenda-list").getByRole("link").click();
    await expect(hp.getByText("Is there a kettle?")).toBeVisible();
    await hp.getByLabel("Your message").fill("Yes, in the kitchen.");
    await hp.getByRole("button", { name: "Send message" }).click();
    await hp.getByRole("button", { name: "Accept change" }).click();
    await expect(
      hp.getByText("Request accepted", { exact: true }),
    ).toBeVisible();
    await gp.reload();
    await expect(gp.getByText("Yes, in the kitchen.")).toBeVisible();
    await expect(gp.locator(".page-intro")).toContainText("3,600");
    const past = await Booking.create({
      property: stay.id,
      guest: guest.id,
      startDate: new Date("2020-04-05"),
      endDate: new Date("2020-04-06"),
      guests: 1,
      totalPrice: 1200,
    });
    await gp.goto("/trips/" + past.id);
    await expect(
      gp.getByRole("heading", { name: "Your stay review" }),
    ).toBeVisible();
    await gp
      .getByRole("combobox", { name: "Rating", exact: true })
      .selectOption("5");
    await gp
      .getByLabel("Your experience")
      .fill("The trail directions were excellent.");
    await gp.getByRole("button", { name: "Publish review" }).click();
    await expect(
      gp.getByText("The trail directions were excellent."),
    ).toBeVisible();
    await gp.goto("/properties/" + stay.id);
    await expect(gp.locator(".guest-review")).toContainText(
      "The trail directions were excellent.",
    );
    await gp.goto("/");
    await gp
      .getByRole("button", { name: "Save Hill Cabin", exact: true })
      .click();
    await gp
      .getByRole("button", { name: "Save Valley Cottage", exact: true })
      .click();
    await gp.goto("/wishlists");
    await gp.getByText("Compare and share saved stays").click();
    await gp.getByLabel("Hill Cabin", { exact: true }).check();
    await gp.getByLabel("Valley Cottage", { exact: true }).check();
    await gp.getByRole("link", { name: "Compare selected stays" }).click();
    await gp.getByLabel("Compare check-in").fill("2099-05-10");
    await gp.getByLabel("Compare checkout").fill("2099-05-12");
    await expect(gp.locator(".compare-column")).toHaveCount(2);
    const outsider = await visit(null);
    await outsider.goto(gp.url());
    await expect(
      outsider.locator(".compare-column").filter({ hasText: "Hill Cabin" }),
    ).toContainText("2,400");
    await expect(
      outsider.locator(".compare-column").filter({ hasText: "Valley Cottage" }),
    ).toContainText("3,600");
    await gp.getByRole("button", { name: "Start a group poll" }).click();
    await expect(
      gp.getByRole("heading", { name: "Group votes" }),
    ).toBeVisible();
    const pollUrl = gp.url();
    await outsider.goto(pollUrl);
    await expect(
      outsider.getByRole("link", { name: "Sign in to vote" }),
    ).toBeVisible();
    await gp.getByRole("button", { name: "Vote for Hill Cabin" }).click();
    await expect(
      gp.getByRole("button", { name: "Vote for Hill Cabin" }),
    ).toHaveAttribute("aria-pressed", "true");
    await hp.goto(pollUrl);
    await hp.getByRole("button", { name: "Vote for Valley Cottage" }).click();
    await expect(hp.getByText("2 votes · Tied for first")).toBeVisible();
    await hp.getByRole("button", { name: "Vote for Hill Cabin" }).click();
    await expect(hp.getByText("2 votes · Hill Cabin leads")).toBeVisible();
    await gp.getByRole("button", { name: "Close poll" }).click();
    await gp.getByRole("button", { name: "Confirm close" }).click();
    await expect(
      gp.getByRole("heading", { name: "Final results" }),
    ).toBeVisible();
    await outsider.reload();
    await expect(outsider.getByText("2 votes · Hill Cabin wins")).toBeVisible();
    await gp.goto("/wishlists");
    await expect(
      gp.getByRole("link", { name: "Hill Cabin or Valley Cottage" }),
    ).toBeVisible();
    expect(errors).toEqual([]);
  } finally {
    await Promise.all(contexts.map((c) => c.close()));
    await new Promise((resolve) => server.close(resolve));
    try {
      if (mongoose.connection.name === dbName)
        await mongoose.connection.dropDatabase();
    } finally {
      await mongoose.disconnect();
    }
  }
});
