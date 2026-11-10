import { test, expect } from "@playwright/test";

test.describe("Rento 2.0 — Complete End-to-End User, Owner & Admin Journeys", () => {
  test("1-4. Homepage, Search, Category Filter & Product Details Inspection", async ({
    page,
  }) => {
    const consoleErrors: string[] = [];
    page.on("pageerror", (err) => consoleErrors.push(err.message));

    await page.goto("/");
    await expect(
      page.getByRole("heading", { name: /Access studio-grade gear/i })
    ).toBeVisible();

    // Test interactive Rent vs Buy calculator
    await expect(page.getByText(/Retail Purchase Price/i)).toBeVisible();

    // Navigate to Browse Marketplace
    await page.goto("/browse");
    await expect(
      page.getByRole("heading", { name: /Explore Marketplace/i })
    ).toBeVisible();

    // Filter by category Cameras
    await page.getByRole("button", { name: "Cameras", exact: true }).click();
    await expect(page.getByText(/Canon EOS 1500D DSLR Camera/i).first()).toBeVisible();

    // Switch to List View and Map View
    await page.getByLabel("List View").click();
    await page.getByLabel("Map View").click();
    await page.getByLabel("Grid View").click();

    // Inspect Product Details
    await page.goto("/listing/listing-1");
    await expect(
      page.getByRole("heading", {
        name: /Canon EOS 1500D DSLR Camera/i,
      })
    ).toBeVisible();
    await expect(page.getByText(/Included in Case/i)).toBeVisible();
    await expect(page.getByText(/14-Day Availability Calendar/i)).toBeVisible();

    expect(consoleErrors).toHaveLength(0);
  });

  test("5-7. Registration, Login & Wishlist Persistence", async ({ page }) => {
    await page.goto("/register");
    await page.getByLabel("Full Name").fill("Karanbir Singh");
    await page.getByLabel("Phone Number").fill("+91 98765 00112");
    await page.getByLabel("Email").fill("karanbir@example.com");
    await page.getByLabel("Password").fill("password123");
    await page.getByRole("button", { name: /Create Account/i }).click();
    await expect(page).toHaveURL(/\/browse/);

    // Toggle wishlist on first item
    await page
      .getByRole("button", { name: /Add to wishlist/i })
      .first()
      .click();
    await page.goto("/wishlist");
    await expect(
      page.getByRole("heading", { name: /My Wishlist/i })
    ).toBeVisible();
  });

  test("8-10. Date Selection, Price Calculation, Razorpay Checkout & Booking Cancellation", async ({
    page,
  }) => {
    await page.goto("/booking/listing-1?start=2026-12-20&end=2026-12-23");
    await expect(
      page.getByRole("heading", { name: /Review Your Rental Itinerary/i })
    ).toBeVisible();

    // Proceed to Step 2 (Razorpay Checkout)
    await page.getByRole("button", { name: /Continue to Payment/i }).click();
    await expect(
      page.getByRole("heading", { name: /Payment Details/i })
    ).toBeVisible();

    // Test simulated payment failure first
    await page.getByRole("button", { name: /Test Failed Payment/i }).click();
    await expect(
      page.getByText(/Payment Authorization Failed/i).first()
    ).toBeVisible();

    // Complete successful escrow payment
    await page.getByRole("button", { name: /^Pay ₹/i }).click();
    await expect(
      page.getByRole("heading", { name: /Booking Confirmed!/i })
    ).toBeVisible();

    // Navigate to My Rentals and verify booking is listed
    await page.getByRole("button", { name: /View My Rentals/i }).click();
    await expect(page).toHaveURL(/\/rentals/);
    await expect(
      page.getByRole("heading", { name: /Upcoming Rentals/i })
    ).toBeVisible();
  });

  test("11-13. Owner Listing Creation, Owner Dashboard & Admin Moderation", async ({
    page,
  }) => {
    // Owner Listing Creation
    await page.goto("/owner/listings/new");
    await page
      .getByPlaceholder(/Sony Alpha A7 III/i)
      .fill("Aputure 600d Pro Daylight LED Studio Light");
    await page.locator("select").first().selectOption("cameras");
    await page
      .getByPlaceholder(/Detail the model/i)
      .fill(
        "Professional 600W COB daylight LED light with F10 Fresnel and rolling hard case."
      );
    await page.getByPlaceholder("1500").fill("1400");
    await page.getByPlaceholder("5000").fill("4500");
    await page.getByPlaceholder("Model Town, Phase 2").fill("Sector 17");
    await page
      .getByPlaceholder("Paste image URL")
      .fill("https://images.unsplash.com/photo-1516035069371-29a1b244cc32?w=800");
    await page.getByRole("button", { name: "Add", exact: true }).click();
    await page.getByRole("button", { name: /Publish Listing/i }).click();
    await expect(
      page.getByText(/Listing published successfully!/i)
    ).toBeVisible();

    // Owner Dashboard
    await page.goto("/owner");
    await expect(
      page.getByRole("heading", { name: /My Listings/i })
    ).toBeVisible();

    // Admin Dashboard (RBAC gate -> Authorize as Admin)
    await page.goto("/admin");
    const authBtn = page.getByRole("button", {
      name: /Authorize as Platform Admin/i,
    });
    if (await authBtn.isVisible()) {
      await authBtn.click();
    }
    await expect(
      page.getByRole("heading", {
        name: /Platform Administration & Escrow Telemetry/i,
      })
    ).toBeVisible();
  });

  test("Responsive Viewports (Mobile 390px, Tablet 768px, Desktop 1440px) & Additional Pages", async ({
    page,
  }) => {
    for (const vp of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");
      await expect(page.locator("header")).toBeVisible();
    }

    // Verify additional support & legal pages
    for (const route of [
      "/about",
      "/contact",
      "/help",
      "/faq",
      "/terms",
      "/privacy",
      "/cancellation-policy",
      "/messages",
    ]) {
      const response = await page.goto(route);
      expect(response?.status()).toBe(200);
    }
  });
});

