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

test.describe("mobile successful login announcement", () => {
  test("keeps the payment update popup medium-sized and usable", async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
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
