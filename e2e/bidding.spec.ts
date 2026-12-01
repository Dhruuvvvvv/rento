import { test, expect, type Page } from "@playwright/test";

async function loginAs(page: Page, email: string, password = "password123") {
  const res = await page.request.post("/api/auth/login", {
    data: { email, password },
  });
  expect(res.ok()).toBeTruthy();
}

test.describe("Rento 2.0 — Peer-to-Peer Multi-Bid Negotiation & Escrow Checkout", () => {
  test("Desktop (1440px): Competing bids → Owner nudge → Renter raise → Owner accept → Outbid → Razorpay Checkout", async ({
    browser,
  }) => {
    test.setTimeout(90_000);
    const runOffset = Math.floor((Date.now() % 180) + 1);
    const startA = new Date(Date.UTC(2027, 4, 1 + runOffset)).toISOString().slice(0, 10);
    const endA = new Date(Date.UTC(2027, 4, 4 + runOffset)).toISOString().slice(0, 10);
    const startB = new Date(Date.UTC(2027, 4, 2 + runOffset)).toISOString().slice(0, 10);
    const endB = new Date(Date.UTC(2027, 4, 5 + runOffset)).toISOString().slice(0, 10);
    const renterAContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const renterBContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });
    const ownerContext = await browser.newContext({
      viewport: { width: 1440, height: 900 },
    });

    const pageA = await renterAContext.newPage();
    const pageB = await renterBContext.newPage();
    const pageOwner = await ownerContext.newPage();

    try {
      // 1. Renter A (Rahul) logs in and places a bid on listing-3 (₹600/day base, owned by Arjun)
      await loginAs(pageA, "rahul@example.com");
      await pageA.goto("/listing/listing-3");
      await expect(pageA.getByRole("button", { name: /Account menu for/i })).toBeVisible({ timeout: 10000 });
      await pageA.getByRole("tab", { name: /Make an Offer/i }).click();
      await pageA.locator("#start").fill(startA);
      await pageA.locator("#end").fill(endA);
      await pageA.locator("#bid-rate").fill("550");
      await pageA.locator("#bid-note").fill("E2E projector shoot in Patiala");
      await pageA.getByRole("button", { name: /Submit Offer/i }).click();
      await expect(pageA.getByText(/Your Active Offer/i)).toBeVisible({
        timeout: 10000,
      });

      // 2. Renter B (Vikram) logs in and places a competing bid for overlapping dates
      await loginAs(pageB, "vikram@example.com");
      await pageB.goto("/listing/listing-3");
      await expect(pageB.getByRole("button", { name: /Account menu for/i })).toBeVisible({ timeout: 10000 });
      await pageB.getByRole("tab", { name: /Make an Offer/i }).click();
      await pageB.locator("#start").fill(startB);
      await pageB.locator("#end").fill(endB);
      await pageB.locator("#bid-rate").fill("520");
      await pageB.getByRole("button", { name: /Submit Offer/i }).click();
      await expect(pageB.getByText(/Your Active Offer/i)).toBeVisible({
        timeout: 10000,
      });

      // 3. Owner (Arjun) opens Owner Studio → Bids & Negotiations tab and nudges Renter A on Epson Projector
      await loginAs(pageOwner, "arjun@example.com");
      await pageOwner.goto("/owner?tab=bids");
      await expect(
        pageOwner.getByText(/Incoming Bids & Negotiations/i)
      ).toBeVisible({ timeout: 10000 });

      const projectorSection = pageOwner
        .locator("section")
        .filter({ hasText: "Epson EB-X51 3800-Lumen Projector" });
      await expect(projectorSection).toBeVisible({ timeout: 10000 });

      const rahulBidCard = projectorSection
        .locator("div")
        .filter({ hasText: "Rahul Singh" })
        .filter({ hasText: "₹550" })
        .filter({ has: pageOwner.getByRole("button", { name: /Request Higher Bid/i }) })
        .last();

      await rahulBidCard
        .getByRole("button", { name: /Request Higher Bid/i })
        .click();
      await pageOwner.locator("#nudge-rate").fill("590");
      await pageOwner
        .getByRole("button", { name: /Send Counter-Offer Alert/i })
        .click();
      await expect(pageOwner.getByText(/Higher Bid Requested/i)).toBeVisible({
        timeout: 10000,
      });

      // 4. Renter A sees COUNTERED bid in /rentals?tab=bids and raises bid
      await pageA.goto("/rentals?tab=bids");
      await expect(
        pageA.getByText(/Owner Requested ₹590\/day/i).first()
      ).toBeVisible({
        timeout: 10000,
      });
      await pageA
        .getByRole("button", { name: /Match ₹590\/day/i })
        .first()
        .click();
      await expect(pageA.getByText(/Bid Increased/i)).toBeVisible({
        timeout: 10000,
      });

      // 5. Owner accepts Renter A's raised bid
      await pageOwner.reload();
      await expect(projectorSection).toBeVisible({ timeout: 10000 });
      const rahulRaisedCard = projectorSection
        .locator("div")
        .filter({ hasText: "Rahul Singh" })
        .filter({ hasText: "₹590" })
        .filter({ has: pageOwner.getByRole("button", { name: /Accept & Lock Price/i }) })
        .last();
      await rahulRaisedCard
        .getByRole("button", { name: /Accept & Lock Price/i })
        .click();
      await pageOwner
        .getByRole("button", { name: /Confirm & Lock Price/i })
        .click();
      await expect(pageOwner.getByText(/Winning Bid Locked/i)).toBeVisible({
        timeout: 15000,
      });

      // 6. Renter B sees OUTBID status on /rentals?tab=bids
      await pageB.goto("/rentals?tab=bids");
      await expect(pageB.getByText("OUTBID").first()).toBeVisible({
        timeout: 10000,
      });

      // 7. Renter A navigates to locked-price Razorpay checkout
      await pageA.goto("/rentals?tab=bids");
      const checkoutLink = pageA
        .getByRole("link", { name: /Complete Escrow Checkout/i })
        .first();
      await expect(checkoutLink).toBeVisible({ timeout: 10000 });
      await checkoutLink.click();

      await expect(
        pageA.getByText(/Negotiated Rate \(Accepted Bid\)/i)
      ).toBeVisible({ timeout: 10000 });
      await expect(pageA.getByText(/₹4,265/).first()).toBeVisible({
        timeout: 10000,
      });
      await pageA.getByRole("button", { name: /Continue to Payment/i }).click();
      await expect(pageA.getByRole("button", { name: /Pay ₹4,265/i })).toBeVisible({
        timeout: 10000,
      });
      await pageA.getByRole("button", { name: /Pay ₹4,265/i }).click();
      await expect(
        pageA
          .getByText(/Booking Confirmed!|Payment gateway is not configured/i)
          .first()
      ).toBeVisible({
        timeout: 15000,
      });
    } finally {
      await renterAContext.close();
      await renterBContext.close();
      await ownerContext.close();
    }
  });

  test("Mobile (390px): Explore Negotiable filter & Listing Bid Mode render cleanly", async ({
    browser,
  }) => {
    const mobileContext = await browser.newContext({
      viewport: { width: 390, height: 844 },
    });
    const page = await mobileContext.newPage();

    try {
      await page.goto("/browse");
      await expect(page.getByText(/Negotiable/i).first()).toBeVisible({
        timeout: 10000,
      });

      await page.goto("/listing/listing-1");
      await page.getByRole("tab", { name: /Make an Offer/i }).click();
      await expect(page.locator("#bid-rate")).toBeVisible();
    } finally {
      await mobileContext.close();
    }
  });
});
