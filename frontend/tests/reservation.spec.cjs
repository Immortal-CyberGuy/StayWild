const { test, expect } = require("@playwright/test");

const property = {
  _id: "507f1f77bcf86cd799439011",
  title: "Lake House",
  location: { city: "Manali", country: "India" },
  description: "A quiet mountain stay.",
  pricePerNight: 24500,
  maxGuests: 5,
  host: { name: "Test Host" },
  propertyType: "Cabins",
  images: Array.from({ length: 6 }, () => ({ url: "/stay-placeholder.svg" })),
};

async function mockAPI(page, { offlineCatalogue = false } = {}) {
  const bookings = [];
  await page.route(/^https:\/\/fonts\.(googleapis|gstatic)\.com\//, route => route.abort());
  await page.route("**/api/**", async route => {
    const request = route.request();
    const path = new URL(request.url()).pathname;
    if (path === "/api/properties") {
      if (offlineCatalogue) return route.abort();
      return route.fulfill({ json: [property] });
    }
    if (path === "/api/properties/" + property._id) return route.fulfill({ json: property });
    if (path === "/api/auth/login") {
      return route.fulfill({ json: { token: "fixture", user: { id: "guest", name: "Guest" } } });
    }
    if (path === "/api/bookings/me") return route.fulfill({ json: bookings });
    if (path === "/api/bookings" && request.method() === "POST") {
      const body = request.postDataJSON();
      const record = { ...body, _id: "reservation", property, totalPrice: 49000, status: "confirmed" };
      bookings.push(record);
      return route.fulfill({ status: 201, json: record });
    }
    return route.fulfill({ status: 404, json: {} });
  });
  return bookings;
}

test("an uncapped search keeps the dates, guests and total through sign-in", async ({ page }) => {
  const bookings = await mockAPI(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { name: property.title })).toBeVisible();
  await page.getByLabel("Check in", { exact: true }).fill("2099-06-01");
  await page.getByLabel("Check out", { exact: true }).fill("2099-06-03");
  await page.getByLabel("Guests", { exact: true }).selectOption("3");
  await page.getByRole("button", { name: "Search stays" }).click();
  await expect(page.locator(".stay-price")).toContainText("49,000");
  await page.getByRole("heading", { name: property.title }).click();
  await page.getByRole("button", { name: "Sign in to reserve" }).click();
  await page.getByLabel("Email address").fill("guest@example.test");
  await page.getByLabel("Password").fill("example-password");
  await page.getByRole("button", { name: "Log in" }).click();
  await expect(page.getByLabel("Check in", { exact: true })).toHaveValue("2099-06-01");
  await expect(page.getByLabel("Check out", { exact: true })).toHaveValue("2099-06-03");
  await expect(page.getByLabel("Guests", { exact: true })).toHaveValue("3");
  await page.getByRole("button", { name: "Reserve this stay" }).click();
  await expect(page.locator(".trip-card")).toContainText(property.title);
  expect(bookings).toHaveLength(1);
  expect(bookings[0]).toMatchObject({ guests: 3, startDate: "2099-06-01", endDate: "2099-06-03" });
});

test("a reachable live detail keeps its live reservation action during catalogue failure", async ({ page }) => {
  await mockAPI(page, { offlineCatalogue: true });
  await page.goto("/");
  await expect(page.getByText("Sample collection", { exact: true })).toBeVisible();
  await page.goto("/properties/" + property._id);
  await expect(page.getByRole("button", { name: "Sign in to reserve" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Plan a demo trip" })).toHaveCount(0);
});

test("all six gallery photos can be selected at phone width", async ({ page }) => {
  await mockAPI(page);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/properties/" + property._id);
  const last = page.getByRole("button", { name: "Show photo 6 of 6" });
  await last.click();
  await expect(last).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByRole("img", { name: "Lake House, photo 6 of 6" })).toBeVisible();
});
