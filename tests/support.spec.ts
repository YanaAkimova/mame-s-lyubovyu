import { expect, test } from "@playwright/test";

const schoolName = "ГБОУ СО «Гимназия № 11 (Базовая школа РАН)»";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

test("the collection heading and visible school support credit match the request", async ({
  page,
}) => {
  await expect(page.locator(".intro .eyebrow")).toHaveText(
    "КОЛЛЕКЦИЯ · 25 МАКЕТОВ",
  );
  await expect(page.locator(".project-support-label")).toHaveText(
    "Создано при поддержке",
  );
  await expect(page.locator(".project-support-name")).toHaveText(schoolName);
  const logo = page.getByRole("img", {
    name: "Логотип гимназии № 11",
    exact: true,
  });
  await expect(logo).toBeInViewport();
  await expect(logo).toHaveAttribute("src", "/images/gymnasium-11-logo.jpg");
  await expect
    .poll(() =>
      logo.evaluate(
        (image: HTMLImageElement) => image.complete && image.naturalWidth > 0,
      ),
    )
    .toBe(true);
  await expect(logo).toHaveCSS("object-fit", "contain");
});

test("the full credit remains visible and the logo keeps its proportions on mobile", async ({
  page,
}) => {
  for (const width of [360, 390, 768, 1024]) {
    await page.setViewportSize({ width, height: 900 });
    await expect(page.locator(".project-support")).toBeInViewport();
    await expect(page.locator(".project-support-name")).toHaveText(schoolName);
    expect(
      await page.evaluate(() => document.documentElement.scrollWidth),
    ).toBe(width);
    const bounds = await page.locator(".project-support-logo").boundingBox();
    expect(bounds!.width).toBeCloseTo(bounds!.height, 2);
  }
});

test("institutional credit does not replace authorship or appear on personal gifts", async ({
  page,
}) => {
  await expect(page.locator('meta[name="author"]')).toHaveAttribute(
    "content",
    "Яна Акимова",
  );
  await expect(page.locator(".author-signature strong")).toHaveText(
    "Яна Акимова",
  );
  await expect(page.locator("#export-poster")).not.toContainText("Гимназия");
  await expect(
    page.locator("#export-poster img[src*='gymnasium']"),
  ).toHaveCount(0);
  await expect(page.locator("#print-area")).not.toContainText("Гимназия");
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".project-support")).not.toBeVisible();
  await expect(page.locator("#print-area")).toBeVisible();
});
