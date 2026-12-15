import { expect, test, type Page } from "@playwright/test";

const testEmail = process.env.EJF_E2E_EMAIL;
const testPassword = process.env.EJF_E2E_PASSWORD;

async function mockSupabaseAuthIfNeeded(page: Page) {
  if (testEmail && testPassword) return;

  const user = {
    id: "mobile-e2e-user",
    aud: "authenticated",
    role: "authenticated",
    email: "mobile-e2e@example.com",
    email_confirmed_at: "2026-01-01T00:00:00.000Z",
    user_metadata: { full_name: "Mobile E2E User" },
    app_metadata: { provider: "email", providers: ["email"] },
    created_at: "2026-01-01T00:00:00.000Z",
    updated_at: "2026-01-01T00:00:00.000Z",
  };
  const accessToken = "eyJhbGciOiJub25lIiwidHlwIjoiSldUIn0.eyJleHAiOjQxMDI0NDQ4MDB9.";
  const session = { access_token: accessToken, token_type: "bearer", expires_in: 3600, expires_at: 4102444800, refresh_token: "mobile-e2e-refresh", user };

  await page.route("**/auth/v1/token*", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(session) }));
  await page.route("**/auth/v1/user*", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify(user) }));
  await page.route("**/rest/v1/users*", (route) => route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify([{ is_admin: false }]) }));
}

async function suppressWelcomeOverlay(page: Page) {
  await page.addInitScript(() => localStorage.setItem("ejf_last_visit", String(Date.now())));
}

test.describe("protected routes", () => {
  for (const route of ["/profile", "/admin"]) {
    test(`${route} shows a login-first gate and redirects to sign in`, async ({ page }) => {
      await page.goto(route);

      await expect(page.getByRole("heading", { name: "Please sign in first" })).toBeVisible();
      await expect(page.getByText("You need to be signed in to access this page.")).toBeVisible();

      await page.getByRole("button", { name: "Sign In" }).click();
      await expect(page).toHaveURL(/\/login$/);
      await expect(page.getByRole("heading", { name: "Welcome back" })).toBeVisible();
    });
  }
});

test.describe("public navigation and donation access", () => {
  test("signed-out visitors can use the Donate navbar link and see no private profile link", async ({ page }) => {
    await suppressWelcomeOverlay(page);
    await page.goto("/");

    await expect(page.getByRole("link", { name: "Profile" })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Login" }).first()).toBeVisible();
    const donateLink = page.locator('a[href="/donate"]:visible').first();
    await expect(donateLink).toHaveAttribute("href", "/donate");
    await page.goto("/donate");
    await expect(page).toHaveURL(/\/donate$/);
    await expect(page.getByRole("heading", { name: /Green Digital Justice Hub/ })).toBeVisible();
  });

  test("Paystack outage submits the selected Kenya donation through Courtney M-Pesa", async ({ page }) => {
    let initiatePayload: Record<string, unknown> | null = null;
    await page.route("**/api/donations/config", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({
        ok: true,
        autoFailover: true,
        providers: [
          { provider: "paystack", enabled: true, scope: "global", health: "down" },
          { provider: "courtney", enabled: true, scope: "kenya_stk", health: "healthy" },
        ],
      }),
    }));
    await page.route("**/api/donations/initiate", async (route) => {
      initiatePayload = route.request().postDataJSON() as Record<string, unknown>;
      await route.fulfill({ status: 200, contentType: "application/json", body: JSON.stringify({ ok: true, provider: "courtney", reference: "EJFMPTEST", checkoutRequestId: "checkout-test" }) });
    });
    await page.route("**/api/donations/status", (route) => route.fulfill({
      status: 200,
      contentType: "application/json",
      body: JSON.stringify({ ok: true, status: "completed", receipt: "MPESA-TEST" }),
    }));

    await suppressWelcomeOverlay(page);
    await page.goto("/donate");
    const cookieConsent = page.getByRole("dialog", { name: "Cookie consent" });
    if (await cookieConsent.isVisible()) await cookieConsent.getByRole("button", { name: /Accept All/ }).click();
    await page.getByRole("button", { name: "KES 1,000" }).first().click();
    await expect(page.getByRole("button", { name: /Continue with M-Pesa/ })).toBeVisible();
    await expect(page.getByText("Paystack is currently unavailable")).toBeVisible();
    await page.getByPlaceholder("Full Name").fill("Fallback Donor");
    await page.getByPlaceholder("M-Pesa Phone (only needed for local M-Pesa)").fill("0712345678");
    await page.getByRole("button", { name: /Continue with M-Pesa/ }).click();

    await expect.poll(() => initiatePayload?.provider).toBe("mpesa");
    await expect(page.getByRole("heading", { name: "Thank You!" })).toBeVisible();
  });

  test("the footer What’s New link opens the public updates page", async ({ page }) => {
    await suppressWelcomeOverlay(page);
    await page.goto("/");
    await page.getByRole("contentinfo").getByRole("link", { name: "What’s New in EJF" }).click();
    await expect(page).toHaveURL(/\/updates$/);
    await expect(page.getByRole("heading", { name: "What’s new in EJF" })).toBeVisible();
  });

  test("a signed-in visitor can access donations and other important public pages", async ({ page }) => {
    await suppressWelcomeOverlay(page);
    await mockSupabaseAuthIfNeeded(page);
    await page.goto("/login");
    await page.locator('input[type="email"]').first().fill(testEmail ?? "mobile-e2e@example.com");
    await page.locator('input[type="password"]').first().fill(testPassword ?? "password123");
    await page.locator("form").getByRole("button", { name: /Sign In/ }).click();
    await expect(page).toHaveURL(/\/profile$/);

    for (const [route, heading] of [
      ["/donate", /Green Digital/],
      ["/research", /Generating Ideas\.\s*Informing Policy\.\s*Inspiring Action\./],
      ["/events", /Events &\s*Engagements/],
      ["/contact", /Let's Shape the\s*Future Together/],
    ] as const) {
      await page.goto(route);
      await expect(page.getByRole("heading", { name: heading })).toBeVisible();
    }
  });
});

test.describe("mobile successful login announcement", () => {
  test("keeps the payment update popup medium-sized and usable", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await suppressWelcomeOverlay(page);
    await mockSupabaseAuthIfNeeded(page);
    await page.goto("/");
    await page.evaluate(() => localStorage.clear());
    await page.goto("/login");

    await page.locator('input[type="email"]').first().fill(testEmail ?? "mobile-e2e@example.com");
    await page.locator('input[type="password"]').first().fill(testPassword ?? "password123");
    await page.locator("form").getByRole("button", { name: /Sign In/ }).click();

    await expect(page).toHaveURL(/\/profile$/);
    const popup = page.getByRole("dialog");
    await expect(popup).toBeVisible();

    const bounds = await popup.boundingBox();
    const viewport = page.viewportSize();
    expect(bounds).not.toBeNull();
    expect(bounds!.width).toBeLessThanOrEqual((viewport?.width ?? 390) - 30);
    expect(bounds!.height).toBeLessThanOrEqual((viewport?.height ?? 844) * 0.84 + 2);
    await expect(popup).toHaveCSS("overflow-y", "auto");
    await expect(popup.getByRole("heading", { name: "Safer, simpler giving is here." })).toBeVisible();
  });
});
