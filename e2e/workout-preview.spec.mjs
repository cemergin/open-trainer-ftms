import { expect, test } from "@playwright/test";

test("FTP previews the mix before applying, then a new preset returns to Auto", async ({
  page,
}) => {
  await page.goto("./");
  const select = async (name) =>
    page.locator("#workout-options").getByText(name, { exact: true }).click();
  const watts = page.locator("#base-power");
  await select("Five efforts");
  await page.locator("#duration").selectOption("60");
  await page.locator("label:has(#spice-hot)").click();
  await expect(page.locator("#effort-preview")).toHaveText(/25:00 hard · .+ longest · 125 W peak/);
  await page.locator("#rider-settings summary").click();
  await page.locator("#rider-ftp").fill("250");
  await page.locator("#save-ftp").click();
  await expect(watts).toHaveValue("");
  await expect(page.locator("#planned-zones")).toContainText("Z1 60:00");
  const mixZones = "Z1 33:00 · Z2 02:00 · Z3 15:19 · Z4 09:41";
  await expect(page.locator("#ftp-proposal")).toContainText("250 W peak · " + mixZones);
  await page.getByRole("button", { name: "Apply 200 W reference" }).click();
  await expect(watts).toHaveValue("200");
  await expect(page.locator("#planned-zones")).toContainText(mixZones);
  await select("Tempo cruise");
  await expect(watts).toHaveValue("");
  await expect(page.locator("#ftp-proposal")).toContainText("185 W reference");
  await watts.fill("90");
  await select("Steady ride");
  await expect(watts).toHaveValue("90");
  await page.locator("#ride-mode").selectOption("resistance");
  await expect(page.locator("#planned-zones")).toBeHidden();
  await expect(page.locator("#use-ftp")).toBeHidden();
});
