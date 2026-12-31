import { expect, test as base, type Page } from "@playwright/test";

/**
 * Smoke flow (NLA-68): launch -> guest / sign-in -> onboarding -> home -> recipe and Fast Hack ->
 * track -> profile. Any API request that comes back 4xx or 5xx fails the step it happened in.
 */
const test = base.extend<{ apiFailures: void }>({
  apiFailures: [
    async ({ page }, use) => {
      const failed: string[] = [];
      page.on("response", (res) => {
        const url = new URL(res.url());
        if (url.pathname.includes("/api/") && res.status() >= 400)
          failed.push(`${res.status()} ${res.request().method()} ${url.pathname}${url.search}`);
      });
      await use();
      expect(failed, "API requests that failed").toEqual([]);
    },
    { auto: true },
  ],
});

async function continueAsGuest(page: Page) {
  await page.goto("/welcome");
  await page.getByRole("button", { name: "Continue as guest" }).click();
  await expect(page).toHaveURL(/\/home/);
}

async function openFirstRecipe(page: Page) {
  await page.goto("/recipes");
  await page.locator('a[href^="/recipes/"]:not([href$="/new"]):not([href*="/mine"])').first().click();
  // A local dev server builds this page on the first visit, which can take over 30s.
  await expect(page).toHaveURL(/\/recipes\/[^/]+$/, { timeout: 90_000 });
  await expect(page.getByRole("note", { name: "Allergens" }).filter({ visible: true }).first()).toBeVisible();
}

async function openTrackingAndProfile(page: Page) {
  await page.goto("/track");
  await expect(page.getByRole("heading", { name: /logthis/i }).first()).toBeVisible();
  await page.goto("/track/log-meal");
  await expect(page.getByRole("heading", { name: "Log Meal" }).first()).toBeVisible();
  await page.goto("/you");
  await expect(page.getByText("App & Support").filter({ visible: true }).first()).toBeVisible();
}

test("launches the landing and welcome pages", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await page.goto("/welcome");
  await expect(page.getByRole("button", { name: "Create a free account" })).toBeVisible();
});

test("shows the sign-up and sign-in forms", async ({ page }) => {
  await page.goto("/signup");
  await expect(page.getByRole("checkbox", { name: /agree to the terms/i })).toBeVisible();
  await page.goto("/signin");
  await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
});

test("signs in with the QA account", async ({ page }) => {
  const email = process.env.E2E_USER_EMAIL || process.env.QA_USER_EMAIL;
  const password = process.env.E2E_USER_PASSWORD || process.env.QA_USER_PASSWORD;
  test.skip(!email || !password, "No QA account (E2E_USER_EMAIL / E2E_USER_PASSWORD)");
  await page.goto("/signin");
  await page.locator('input[type="email"]').fill(email!);
  await page.locator('input[type="password"]').fill(password!);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page).toHaveURL(/\/home/);
});

test("journey: onboarding without an account, Home, a recipe, tracking and the profile", async ({ page }) => {
  await page.goto("/questionnaire");
  const next = page.getByRole("button", { name: "Continue", exact: true });

  await page.getByLabel("Month").fill("04");
  await page.getByLabel("Day").fill("12");
  await page.getByLabel("Year").fill("1990");
  await next.click();
  await page.getByRole("checkbox", { name: "Lose weight" }).click();
  await next.click();
  await expect(page.getByRole("heading", { name: /height and weight/i })).toBeVisible();
  await next.click();
  await page.getByRole("radio").first().click();
  await next.click();
  await page.getByRole("button", { name: /none of these apply/i }).or(
    page.getByRole("radio", { name: /none of these apply/i }),
  ).or(page.getByRole("checkbox", { name: /none of these apply/i })).click();
  await next.click();
  await expect(page.getByRole("heading", { name: "Review" })).toBeVisible();
  await next.click();
  await page.getByRole("button", { name: "Start using ForkThis" }).click();
  await page.getByRole("button", { name: "Continue without an account" }).click();
  await expect(page).toHaveURL(/\/home/);
  await openFirstRecipe(page);
  await openTrackingAndProfile(page);
});

test("opens a recipe", async ({ page }) => {
  await continueAsGuest(page);
  await openFirstRecipe(page);
});

test("opens a Fast Hack", async ({ page }) => {
  await continueAsGuest(page);
  await page.goto("/fast-hacks");
  await page.locator('a[href^="/hack/"]').first().click();
  await expect(page).toHaveURL(/\/hack\/[^/]+$/);
  await expect(page.getByRole("note", { name: "Allergens" }).filter({ visible: true }).first()).toBeVisible();
});

test("opens tracking and the profile", async ({ page }) => {
  await continueAsGuest(page);
  await openTrackingAndProfile(page);
});
