import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

test("brief holiday history and the author's greeting appear before the editor", async ({
  page,
}) => {
  const welcome = page.locator(".holiday-welcome");
  await expect(welcome).toBeVisible();
  await expect(welcome).toContainText("официально учреждён в 1998 году");
  await expect(welcome).toContainText("последнее воскресенье ноября");
  await expect(welcome.locator(".holiday-author-name")).toHaveText(
    "Яна Акимова",
  );
  await expect(welcome.locator(".holiday-greeting p")).toContainText(
    "Дорогие мамы, желаю вам",
  );
  expect(
    await welcome.evaluate((node) =>
      Boolean(
        node.compareDocumentPosition(document.getElementById("studio")!) &
        Node.DOCUMENT_POSITION_FOLLOWING,
      ),
    ),
  ).toBe(true);
  const words = await welcome.locator("p").allTextContents();
  expect(words.join(" ").trim().split(/\s+/).length).toBeLessThan(70);
});

test("the small introduction remains readable on mobile without changing school credit", async ({
  page,
}) => {
  for (const width of [360, 390, 768]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(
      page.getByRole("heading", { name: "Немного истории", exact: true }),
    ).toBeVisible();
    await expect(
      page.getByRole("heading", { name: "С Днём матери!", exact: true }),
    ).toBeVisible();
    await expect(page.locator(".project-support-name")).toHaveText(
      "ГБОУ СО «Гимназия № 11 (Базовая школа РАН)»",
    );
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
  }
});

test("the introductory texts do not enter the child's printable gift", async ({
  page,
}) => {
  await expect(page.locator("#export-poster")).not.toContainText("1998");
  await expect(page.locator("#export-poster")).not.toContainText("Яна Акимова");
  await expect(page.locator("#export-poster")).not.toContainText(
    "Дорогие мамы, желаю вам",
  );
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".holiday-welcome")).not.toBeVisible();
  await expect(page.locator("#print-area")).toBeVisible();
});
