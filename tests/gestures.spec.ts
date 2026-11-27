import { expect, test, type Page } from "@playwright/test";

// Сенсорное устройство: жесты включаются только по касанию.
test.use({ hasTouch: true });

// Валидный PNG 2×2: браузер должен уметь декодировать снимок.
const photoBytes = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAIAAAACCAYAAABytg0kAAAAF0lEQVR4nGP8z8DAwMDAxMDAwMDAxAAAJQcCAfZoG3sAAAAASUVORK5CYII=",
  "base64",
);
const photo = {
  name: "mama.jpg",
  mimeType: "image/jpeg",
  buffer: photoBytes,
};

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

async function upload(page: Page) {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page.getByLabel("Загрузить фотографии мамы").setInputFiles(photo);
  await expect(page.locator(".photo-item")).toHaveCount(1);
  await expect(page.locator(".preview-caption").first()).toContainText(
    "И немного твоей любви",
  );
  await page.getByRole("button", { name: "Ручная обрезка", exact: true }).click();
}

async function slideFinger(
  page: Page,
  centerX: number,
  centerY: number,
  dx: number,
  dy: number,
) {
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [{ x: centerX, y: centerY, id: 1 }],
  });
  for (const step of [0.25, 0.5, 0.75, 1]) {
    await client.send("Input.dispatchTouchEvent", {
      type: "touchMove",
      touchPoints: [{ x: centerX + dx * step, y: centerY + dy * step, id: 1 }],
    });
  }
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

async function pinch(page: Page, x: number, y: number, spread: number) {
  const client = await page.context().newCDPSession(page);
  await client.send("Input.dispatchTouchEvent", {
    type: "touchStart",
    touchPoints: [
      { x: x - spread / 2, y, id: 1 },
      { x: x + spread / 2, y, id: 2 },
    ],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchMove",
    touchPoints: [
      { x: x - spread / 2 - 12, y, id: 1 },
      { x: x + spread / 2 + 12, y, id: 2 },
    ],
  });
  await client.send("Input.dispatchTouchEvent", {
    type: "touchEnd",
    touchPoints: [],
  });
}

async function readZoom(page: Page) {
  return page
    .locator(".preview-board .photo-gesture img")
    .evaluate(
      (node) =>
        Number.parseFloat(node.style.transform.replace(/[^\d.]/g, "")) || 1,
    );
}

test("one finger moves the photo and the sliders match the gesture", async ({
  page,
}) => {
  await upload(page);
  const gesture = page.locator(".preview-board .photo-gesture");
  await expect(gesture).toBeVisible();
  const box = await gesture.boundingBox();
  expect(box).not.toBeNull();

  const before = await gesture
    .locator("img")
    .evaluate((node) => node.style.objectPosition);
  const centerX = box!.x + box!.width / 2;
  const centerY = box!.y + box!.height / 2;

  await slideFinger(page, centerX, centerY, 70, 55);
  await page.waitForTimeout(200);

  const after = await gesture
    .locator("img")
    .evaluate((node) => node.style.objectPosition);
  expect(after).not.toBe(before);
  const [x, y] = after.split(" ").map((part) => Number.parseFloat(part));
  expect(x).toBeGreaterThan(50);
  expect(y).toBeGreaterThan(50);
  expect(x).toBeLessThanOrEqual(100);
  expect(y).toBeLessThanOrEqual(100);
  // Слайдер ручной обрезки отражает то же положение, что и жест.
  await expect
    .poll(() =>
      page
        .getByRole("slider", { name: "Влево / вправо" })
        .evaluate((node) => Number(node.value)),
    )
    .toBeGreaterThan(50);
  // Плакат в PDF и в печати остаётся статичным.
  await expect(page.locator("#export-poster .photo-gesture")).toHaveCount(0);
});

test("pinch to zoom enlarges the photo and stays within the limit", async ({
  page,
}) => {
  await upload(page);
  const gesture = page.locator(".preview-board .photo-gesture");
  const box = await gesture.boundingBox();
  const x = box!.x + box!.width / 2;
  const y = box!.y + box!.height / 2;

  const zoomBefore = await readZoom(page);
  expect(zoomBefore).toBe(1);

  await pinch(page, x, y, 40);
  await page.waitForTimeout(250);
  const zoomAfter = await readZoom(page);
  expect(zoomAfter).toBeGreaterThan(zoomBefore);
  expect(zoomAfter).toBeLessThanOrEqual(2.5);
  // Жест сохраняет явно включённый режим ручной обрезки.
  await expect(
    page.getByRole("button", { name: "Ручная обрезка" }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("gestures are active only in the live preview", async ({ page }) => {
  await upload(page);
  await expect(page.locator("#export-poster .photo-gesture")).toHaveCount(0);
  await expect(page.locator("#print-area .photo-gesture")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Посмотреть поближе", exact: true })
    .click();
  await expect(page.locator(".large-preview .photo-gesture")).toHaveCount(0);
  await page.keyboard.press("Escape");
  // Миниатюры макетов и сохранённые плакаты тоже статичные.
  await page.locator(".step-button").first().click();
  await expect(page.locator(".template-thumbnail .photo-gesture")).toHaveCount(
    0,
  );
  // Подсказка про жесты появляется в предпросмотре.
  await expect(page.locator(".preview-board .photo-gesture")).toHaveCount(1);
});

test("gesture mode switches off for collages so layout stays predictable", async ({
  page,
}) => {
  await upload(page);
  await page.locator(".step-button").first().click();
  await page
    .getByRole("button", { name: "Выбрать дизайн «Ты и я»", exact: true })
    .click();
  await expect(page.locator("#export-poster")).toHaveAttribute(
    "data-template-id",
    "diptych",
  );
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles([photo, photo]);
  await expect(page.locator(".photo-item")).toHaveCount(3);
  await expect(page.locator("#export-poster .photo-gesture")).toHaveCount(0);
  await page.getByRole("button", { name: "Главное фото", exact: true }).click();
  await expect(page.locator("#export-poster .poster-photo")).toHaveCount(1);
});
