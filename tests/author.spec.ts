import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

test("project authorship and first-person purpose are easy to find", async ({
  page,
}) => {
  await expect(page.locator('meta[name="author"]')).toHaveAttribute(
    "content",
    "Яна Акимова",
  );
  await expect(page).toHaveTitle(/Проект Яны Акимовой/);
  await page.getByRole("button", { name: "О проекте", exact: true }).click();
  const story = page.locator("#about-project");
  await expect(story).toBeInViewport();
  await expect(story).toBeFocused();
  await expect(story.locator(".author-note-copy > p")).toHaveCount(4);
  await expect(story).toContainText("Я создала проект «Маме. С любовью.»");
  await expect(story).toContainText("Для меня ценность этой мастерской");
  await expect(story).toContainText(
    "говорить о любви важно не только в праздник",
  );
  await expect(story.locator(".author-signature strong")).toHaveText(
    "Яна Акимова",
  );
  await page
    .getByRole("button", {
      name: "Об авторе проекта: Яна Акимова",
      exact: true,
    })
    .click();
  await expect(story).toBeInViewport();
});

test("the author section is accessible from the mobile menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Открыть меню", exact: true }).click();
  await page.getByRole("button", { name: "О проекте", exact: true }).click();
  await expect(page.locator(".mobile-nav")).toHaveCount(0);
  await expect(page.locator("#about-project")).toBeInViewport();
  await expect(page.locator(".author-signature strong")).toHaveText(
    "Яна Акимова",
  );
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
});

test("project credit never replaces the child's gift signature or prints on the gift", async ({
  page,
}) => {
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page.getByLabel("От кого этот подарок").fill("С любовью, твоя Маша");
  await expect(page.locator("#export-poster .poster-signature")).toHaveText(
    "С любовью, твоя Маша",
  );
  await expect(page.locator("#export-poster")).not.toContainText("Яна Акимова");
  await expect(page.locator("#print-area")).not.toContainText("Яна Акимова");
  await expect(page.locator(".video-canvas")).not.toHaveAttribute(
    "aria-label",
    /Яна Акимова/,
  );
  await page.emulateMedia({ media: "print" });
  await expect(page.locator("#about-project")).not.toBeVisible();
  await expect(page.locator("#print-area")).toBeVisible();
  await expect(page.locator("#print-area")).toContainText(
    "С любовью, твоя Маша",
  );
});
