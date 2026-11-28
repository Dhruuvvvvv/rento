import { test, expect } from "@playwright/test";

test.describe("Rento 2.0 — Immersive 3D Experience Upgrade Verification", () => {
  test("Hero 3D Showcase, 3D Category Illustrations, Card Tilt & Zero Console Errors", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    await page.setViewportSize({ width: 1440, height: 900 });
    await page.goto("/");

    // Preserved Hero Headline, Search, Stats & Pricing
    await expect(
      page.getByRole("heading", { name: /Access studio-grade gear/i })
    ).toBeVisible();
    await expect(page.getByText(/Sony Alpha A7 III \+ 28-70mm OSS Lens/i)).toBeVisible();
    await expect(page.getByText(/Arjun Sharma/i)).toBeVisible();

    // Verify 3D Hero Camera Showcase or graceful fallback renders without blocking interaction
    await expect(
      page.getByRole("img", {
        name: /Interactive 3D Sony Alpha A7 III Full-Frame Camera Showcase/i,
      })
    ).toBeVisible();

    // Toggle to Studio Photograph and back to 3D Rig
    await page
      .getByRole("button", { name: /Switch to studio photograph/i })
      .click();
    await page
      .getByRole("button", { name: /Switch to 3D interactive model/i })
      .click();

    // Verify all 7 Department Category cards render
    for (const dept of [
      "Cameras",
      "Electronics",
      "Tools",
      "Camping",
      "Event Equipment",
      "Gaming",
      "Musical Instruments",
    ]) {
      await expect(page.getByRole("heading", { name: dept, exact: true })).toBeVisible();
    }

    expect(pageErrors).toHaveLength(0);
  });

  test("Explore Gear, 3D Equipment Detail Viewer, Photo Fallback & Dashboards", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // 1. Explore Gear
    await page.goto("/browse");
    await expect(
      page.getByRole("heading", { name: /Explore Marketplace/i })
    ).toBeVisible();
    await page.getByRole("button", { name: "Cameras", exact: true }).click();
    await expect(page.getByText(/Canon EOS 1500D DSLR Camera/i).first()).toBeVisible();

    // 2. Listing WITH 3D GLB Model (/listing/listing-1)
    await page.goto("/listing/listing-1");
    await expect(
      page.getByRole("heading", { name: /Canon EOS 1500D DSLR Camera/i })
    ).toBeVisible();
    await expect(
      page.getByRole("button", { name: /3D Studio/i })
    ).toBeVisible({ timeout: 15000 });
    await page.getByRole("button", { name: /Zoom in 3D model/i }).click();
    await page.getByRole("button", { name: /Reset 3D camera view/i }).click();
    await page.getByRole("button", { name: /Photos \(/i }).click();
    await page.getByRole("button", { name: /3D Studio/i }).click();

    // 3. Listing WITHOUT 3D Model (/listing/listing-10 -> Automatic Photo Gallery Fallback)
    await page.goto("/listing/listing-10");
    await expect(
      page.getByRole("heading", { name: /Kärcher K2 Compact/i })
    ).toBeVisible();
    await expect(page.getByRole("button", { name: /3D Studio/i })).toHaveCount(0);
    await expect(
      page.getByRole("button", { name: /Inspect Full Resolution/i })
    ).toBeVisible();

    expect(pageErrors).toHaveLength(0);
  });

  test("Dashboards (My Rentals, Messages, Wishlist, Owner Studio) & Responsive Viewports", async ({
    page,
  }) => {
    const pageErrors: string[] = [];
    page.on("pageerror", (err) => pageErrors.push(err.message));

    // Dashboards: My Rentals, Messages, Wishlist & Owner Studio
    await page.goto("/rentals");
    await expect(
      page.getByRole("heading", { name: /My Rentals/i })
    ).toBeVisible();

    await page.goto("/messages");
    await expect(
      page.getByRole("heading", { name: /Messages & Pickup Chat/i })
    ).toBeVisible();

    await page.goto("/wishlist");
    await expect(
      page.getByRole("heading", { name: /My Wishlist/i })
    ).toBeVisible();

    await page.goto("/owner");
    await expect(
      page.getByRole("heading", { name: /My Listings/i })
    ).toBeVisible();

    // 5. Responsive Viewports (Mobile 390px, Tablet 768px, Desktop 1440px)
    for (const vp of [
      { width: 390, height: 844 },
      { width: 768, height: 1024 },
      { width: 1440, height: 900 },
    ]) {
      await page.setViewportSize(vp);
      await page.goto("/");
      await expect(page.locator("header")).toBeVisible();
    }

    expect(pageErrors).toHaveLength(0);
  });
});
