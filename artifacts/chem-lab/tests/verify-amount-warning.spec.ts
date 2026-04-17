import { test, expect, type Locator, type Page } from "@playwright/test";

const PENDING_IMPORT_KEY = "mjlabs:pending-lab-import:v1";

const PENDING_PAYLOAD = {
  source: "scan" as const,
  title: "E2E verify-amount fixture",
  steps: [
    {
      label: "Step 1",
      materials: [
        { name: "Ethanol", unit: "mL" },
        { name: "Water", unit: "mL" },
      ],
    },
  ],
};

/** Reagent row inside the "Reagents in Vessel" panel for the given chemical
 *  name. The row is the outer `<div>` that contains the chemical-name
 *  `<span>`. Using `.filter` keeps the locator robust against re-renders. */
function reagentRow(page: Page, chemicalName: string): Locator {
  return page
    .locator(".bg-amber-500\\/10, .bg-muted\\/25")
    .filter({ has: page.locator("span", { hasText: new RegExp(`^${chemicalName}$`) }) })
    .first();
}

test.describe("VERIFY-amount warning after import", () => {
  test("shows amber pill + holographic VERIFY count, clears on edit", async ({ page }) => {
    await page.goto("/", { waitUntil: "domcontentloaded" });
    await expect(page.getByText("Reagents in Vessel", { exact: false })).toBeVisible({
      timeout: 30_000,
    });

    // Seed the pending import handoff and reload so LabPage consumes it on mount.
    await page.evaluate(
      ({ key, payload }) => sessionStorage.setItem(key, JSON.stringify(payload)),
      { key: PENDING_IMPORT_KEY, payload: PENDING_PAYLOAD },
    );
    await page.reload({ waitUntil: "domcontentloaded" });
    await expect(page.getByText("Reagents in Vessel", { exact: false })).toBeVisible({
      timeout: 30_000,
    });

    const ethanolRow = reagentRow(page, "Ethanol");
    const waterRow = reagentRow(page, "Water");

    // Both rows present; both should be the amber "defaulted" variant
    await expect(ethanolRow).toBeVisible({ timeout: 15_000 });
    await expect(waterRow).toBeVisible();
    await expect(ethanolRow).toHaveClass(/bg-amber-500\/10/);
    await expect(waterRow).toHaveClass(/bg-amber-500\/10/);

    const ethanolPill = ethanolRow.getByText(/^verify$/i);
    const waterPill = waterRow.getByText(/^verify$/i);
    await expect(ethanolPill).toBeVisible();
    await expect(waterPill).toBeVisible();

    // Holographic readout in the lab scene shows "VERIFY 2 AMOUNTS"
    const holoVerify = page.locator("p", { hasText: /^VERIFY \d+ AMOUNTS?$/ });
    await expect(holoVerify).toHaveText(/^VERIFY 2 AMOUNTS$/);

    // Edit Ethanol amount → its pill clears, holo readout drops to 1
    const ethanolAmount = ethanolRow.locator('input[type="number"]');
    await ethanolAmount.click();
    await ethanolAmount.fill("");
    await ethanolAmount.fill("5");
    await ethanolAmount.blur();

    await expect(ethanolPill).toHaveCount(0);
    await expect(ethanolRow).not.toHaveClass(/bg-amber-500\/10/);
    await expect(waterPill).toBeVisible();
    await expect(holoVerify).toHaveText(/^VERIFY 1 AMOUNT$/);

    // Edit Water amount → all indicators clear
    const waterAmount = waterRow.locator('input[type="number"]');
    await waterAmount.click();
    await waterAmount.fill("");
    await waterAmount.fill("10");
    await waterAmount.blur();

    await expect(waterPill).toHaveCount(0);
    await expect(waterRow).not.toHaveClass(/bg-amber-500\/10/);
    await expect(holoVerify).toHaveCount(0);
  });
});
