import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";
import {
  applyTemplate,
  DESIGN_COMBINATIONS,
  getClassDesign,
  initialState,
  templates,
} from "../src/data";

function firstPdfPixel(pdf: Buffer) {
  const text = pdf.toString("latin1");
  const image = text.indexOf("/Subtype /Image");
  const stream = text.indexOf("stream\n", image);
  const dictionary = text.slice(image, stream);
  expect(dictionary).toContain("/ColorSpace /DeviceRGB");
  const length = Number(dictionary.match(/\/Length (\d+)/)![1]);
  const decoded = inflateSync(pdf.subarray(stream + 7, stream + 7 + length));
  // The first pixel of the first PNG scanline has no preceding pixels to predict.
  return [...decoded.subarray(1, 4)];
}

test("class numbers produce 450 distinct premium combinations", () => {
  const designs = Array.from({ length: DESIGN_COMBINATIONS }, (_, index) =>
    JSON.stringify(getClassDesign("3Б", index + 1)),
  );
  expect(DESIGN_COMBINATIONS).toBe(450);
  expect(new Set(designs).size).toBe(DESIGN_COMBINATIONS);
  expect(templates).toHaveLength(25);
  expect(templates.filter((template) => template.isNew)).toHaveLength(10);
  expect(new Set(templates.map((template) => template.motif)).size).toBe(25);
  expect(new Set(templates.map((template) => template.greeting)).size).toBe(25);
  expect(new Set(templates.map((template) => template.wish)).size).toBe(25);
  expect(getClassDesign("3 Б", 3)).toEqual(getClassDesign("3б", 3));
  expect(getClassDesign("3Б", 1.5)).toEqual(getClassDesign("3Б", 1));
  expect(getClassDesign("3Б", NaN)).toEqual(getClassDesign("3Б", 1));
  expect(getClassDesign("3Б", 500)).toEqual(
    getClassDesign("3Б", DESIGN_COMBINATIONS),
  );
});

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
});

test("template filtering, selection, palettes and shuffle update the poster", async ({
  page,
}) => {
  await expect(page.locator(".template-option")).toHaveCount(6);
  await page
    .getByRole("button", { name: "Выбрать дизайн «Золотая арка»", exact: true })
    .click();
  await expect(page.locator("#export-poster")).toHaveClass(/motif-arch/);
  await page
    .getByRole("button", { name: "Лавандовый туман", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Лавандовый туман", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByRole("tab", { name: "Мама + ребёнок", exact: true }).click();
  await expect(page.locator(".template-option")).toHaveCount(6);
  await page.getByRole("tab", { name: "Все макеты", exact: true }).click();
  await page.getByRole("button", { name: "Ещё 19 макетов" }).click();
  await expect(page.locator(".template-option")).toHaveCount(25);
  const before = await page.locator("#export-poster").getAttribute("class");
  await page.getByRole("button", { name: "Удиви меня" }).click();
  expect(await page.locator("#export-poster").getAttribute("class")).not.toBe(
    before,
  );
});

test("uploads, cropping, multiple-photo layout and removal work", async ({
  page,
}) => {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles("public/images/mother-hug.jpg");
  await expect(page.locator(".photo-item")).toHaveCount(1);
  await expect(
    page.locator("#export-poster .poster-photo img"),
  ).toHaveAttribute("src", /^data:image\/jpeg/);
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "object-fit",
    "contain",
  );
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "transform",
    "none",
  );
  await page
    .getByRole("button", { name: "Ручная обрезка", exact: true })
    .click();
  const zoom = page.getByRole("slider", { name: "Приблизить" });
  await zoom.fill("1.5");
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "transform",
    "matrix(1.5, 0, 0, 1.5, 0, 0)",
  );
  await page.getByRole("button", { name: "Сбросить", exact: true }).click();
  await expect(page.locator(".manual-crop-controls")).not.toBeVisible();
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "transform",
    "none",
  );
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles([
      "public/images/mother-hug.jpg",
      "public/images/mother-hug.jpg",
      "public/images/mother-hug.jpg",
    ]);
  await expect(page.locator(".photo-item")).toHaveCount(4);
  await expect(page.locator("#export-poster .poster-photo")).toHaveCount(4);
  await page.getByRole("button", { name: "Главное фото", exact: true }).click();
  await expect(page.locator("#export-poster .poster-photo")).toHaveCount(1);
  await page.getByRole("button", { name: "Первые два", exact: true }).click();
  await expect(page.locator("#export-poster .poster-photo")).toHaveCount(2);
  await page
    .getByRole("button", { name: "Удалить фото 2", exact: true })
    .click();
  await expect(page.locator(".photo-item")).toHaveCount(3);
  await expect(page.locator("#export-poster .poster-photo")).toHaveCount(3);
});

test("invalid uploads give a useful error without changing the poster", async ({
  page,
}) => {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page.getByLabel("Загрузить фотографии мамы").setInputFiles({
    name: "not-a-photo.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Hello"),
  });
  await expect(page.getByRole("alert")).toContainText("JPG, PNG или WebP");
  await expect(page.locator(".photo-item")).toHaveCount(0);
});

test("personal wishes and font selection update the preview", async ({
  page,
}) => {
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page.getByLabel("Обращение к маме").fill("Мамочка,\nя тебя люблю!");
  await page
    .getByLabel("Твои пожелания")
    .fill("Спасибо за твою любовь и заботу! Будь счастлива каждый день.");
  await page.getByLabel("От кого этот подарок").fill("С любовью, твоя Маша");
  await expect(page.locator("#export-poster .poster-signature")).toHaveText(
    "С любовью, твоя Маша",
  );
  await page.getByRole("button", { name: "Маме От руки" }).click();
  await expect(page.locator("#export-poster")).toHaveClass(/font-hand/);
  await page.getByRole("button", { name: "Все пожелания" }).click();
  await page.getByRole("tab", { name: "Весёлые", exact: true }).click();
  const wish = await page.locator(".wish-option > span").first().innerText();
  await page.locator(".wish-option").first().click();
  await expect(page.locator("#export-poster .poster-wish")).toHaveText(wish);
});

test("drafts survive reloading and can be opened and deleted", async ({
  page,
}) => {
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page.getByLabel("От кого этот подарок").fill("С любовью, твой Миша");
  await page
    .getByRole("button", { name: "Сохранить плакат", exact: true })
    .click();
  await page.getByLabel("Название плаката").fill("Подарок от Миши");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить плакат", exact: true })
    .click();
  await page.reload();
  await page.getByRole("button", { name: "Мои плакаты" }).click();
  await page
    .getByRole("button", { name: "Открыть плакат «Подарок от Миши»" })
    .click();
  await expect(page.locator("#export-poster .poster-signature")).toHaveText(
    "С любовью, твой Миша",
  );
  await page.getByRole("button", { name: "Мои плакаты" }).click();
  await page
    .getByRole("button", { name: "Удалить плакат «Подарок от Миши»" })
    .click();
  await page.getByRole("button", { name: "Да", exact: true }).click();
  await expect(page.getByText("Первый подарок ещё впереди")).toBeVisible();
});

test("class mode applies the allocated combination", async ({ page }) => {
  await page
    .getByRole("button", { name: "Для всего класса", exact: true })
    .click();
  await page.getByLabel("Твой класс", { exact: true }).fill("5А");
  await page.getByLabel("Твой номер в списке").fill("17");
  const expected = getClassDesign("5А", 17);
  await page.getByRole("button", { name: "Это будет мой дизайн" }).click();
  const template = templates.find((item) => item.id === expected.templateId)!;
  await expect(page.locator("#export-poster")).toHaveClass(
    new RegExp(`motif-${template.motif}`),
  );
  await expect(page.locator("#export-poster")).toHaveClass(
    new RegExp(`font-${expected.font}`),
  );
});

test("downloads a real single-page A4 PDF with the uploaded photograph", async ({
  page,
}) => {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles("public/images/mother-hug.jpg");
  await expect(page.locator(".photo-item")).toHaveCount(1);
  const expectedBackground = await page
    .locator("#export-poster")
    .evaluate((node) =>
      getComputedStyle(node)
        .backgroundColor.match(/\d+/g)!
        .slice(0, 3)
        .map(Number),
    );
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать PDF", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("mame-s-lyubovyu-A4.pdf");
  await download.saveAs("artifacts/poster-a4.pdf");
  const buffer = await readFile("artifacts/poster-a4.pdf");
  const pdf = buffer.toString("latin1");
  expect(pdf.startsWith("%PDF")).toBeTruthy();
  expect(pdf).toMatch(/\/MediaBox\s*\[0 0 595\.2\d+ 841\.8\d+\]/);
  expect(pdf).toMatch(/\/Count 1/);
  expect(pdf).toContain("/Width 2480");
  expect(firstPdfPixel(buffer)).toEqual(expectedBackground);
});

test("PDF downloads automatically, with no extra confirmation dialogs", async ({
  page,
}) => {
  // Фотография-пример уже стоит в рамке: никаких вопросов перед скачиванием.
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCount(1);
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await page.locator(".step-button").first().click();
  await expect(page.getByRole("dialog")).toHaveCount(0);

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать PDF", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("mame-s-lyubovyu-A4.pdf");
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.locator(".toast")).toContainText("PDF скачан");
  await expect(
    page.getByRole("button", { name: "Скачать PDF", exact: true }),
  ).toBeEnabled();
});

test("on a phone the poster is offered straight to the photo library", async ({
  page,
}) => {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles("public/images/mother-hug.jpg");
  await expect(page.locator(".photo-item")).toHaveCount(1);
  // Эмулируем телефон: системное меню «Сохранить изображение» доступно сразу.
  await page.evaluate(() => {
    let latest: { files: File[] } | null = null;
    Object.defineProperty(navigator, "canShare", {
      configurable: true,
      value: (data?: { files?: File[] }) => Boolean(data?.files?.length),
    });
    Object.defineProperty(navigator, "userActivation", {
      configurable: true,
      value: { isActive: true, hasBeenActive: true },
    });
    Object.defineProperty(navigator, "share", {
      configurable: true,
      value: async (data?: { files?: File[] }) => {
        latest = { files: data?.files ?? [] };
        window.dispatchEvent(new CustomEvent("poster-shared"));
        return Promise.resolve();
      },
    });
    (
      window as unknown as { __sharedPoster?: { files: File[] } }
    ).__sharedPoster = null as never;
    (
      window as unknown as { __getSharedPoster?: () => unknown }
    ).__getSharedPoster = () => latest;
  });
  await page.setViewportSize({ width: 390, height: 844 });

  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать PDF", exact: true }).click();
  // PDF сохраняется автоматически, как и раньше.
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toBe("mame-s-lyubovyu-A4.pdf");
  await page.waitForFunction(
    () =>
      Boolean(
        (
          window as unknown as { __getSharedPoster?: () => unknown }
        ).__getSharedPoster?.(),
      ),
    undefined,
    { timeout: 15000 },
  );
  const shared = await page.evaluate(() => {
    const get = (
      window as unknown as {
        __getSharedPoster?: () => { files: File[] } | null;
      }
    ).__getSharedPoster;
    const shared = get?.();
    const file = shared?.files?.[0];
    return {
      count: shared?.files?.length ?? 0,
      name: file?.name ?? "",
      type: file?.type ?? "",
    };
  });
  expect(shared.count).toBe(1);
  expect(shared.name).toBe("mame-s-lyubovyu.png");
  expect(shared.type).toBe("image/png");
  await expect(page.locator(".toast")).toContainText("фотопленку");
});

test("dark premium designs retain their exact background in the PDF", async ({
  page,
}) => {
  await page
    .getByRole("button", {
      name: "Выбрать дизайн «Бархатный вечер»",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles("public/images/mother-portrait.jpg");
  await expect(page.locator(".photo-item")).toHaveCount(1);
  const expected = await page
    .locator("#export-poster")
    .evaluate((node) =>
      getComputedStyle(node)
        .backgroundColor.match(/\d+/g)!
        .slice(0, 3)
        .map(Number),
    );
  expect(Math.max(...expected)).toBeLessThan(100);
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "Скачать PDF", exact: true }).click();
  const download = await downloadPromise;
  await download.saveAs("artifacts/premium-dark.pdf");
  expect(firstPdfPixel(await readFile("artifacts/premium-dark.pdf"))).toEqual(
    expected,
  );
});

test("sample photo warning, print settings and print layout work", async ({
  page,
}) => {
  // Печать открывается сразу: окно-подтверждение с фотографией-примером убрано.
  await page.getByRole("button", { name: "Печать", exact: true }).click();
  await expect(page.getByRole("dialog")).toContainText(
    "Последний шаг до объятий",
  );
  await page.evaluate(() => {
    window.print = () => {
      document.body.setAttribute("data-print-called", "yes");
    };
  });
  await page.getByRole("button", { name: "Открыть окно печати" }).click();
  await expect(page.locator("body")).toHaveAttribute(
    "data-print-called",
    "yes",
  );
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".app-shell")).not.toBeVisible();
  await expect(page.locator("#print-area")).toBeVisible();
  await page.pdf({
    path: "artifacts/browser-print-a4.pdf",
    preferCSSPageSize: true,
    printBackground: true,
  });
});

test("mobile layout stays within the viewport and navigation is usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page.getByRole("button", { name: "Открыть меню" }).click();
  await page
    .getByRole("button", { name: "Как это работает", exact: true })
    .click();
  await expect(page.getByRole("dialog")).toContainText(
    "Подарок начинается с тебя",
  );
  await page.keyboard.press("Escape");
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page.getByRole("button", { name: "Посмотреть поближе" }).click();
  await expect(page.getByRole("dialog")).toContainText("Смотри, как красиво");
  await page.screenshot({ path: "artifacts/mobile-preview.png" });
});

test("a saved poster can be copied without replacing the original", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "Сохранить плакат", exact: true })
    .click();
  await page.getByLabel("Название плаката").fill("Первый подарок");
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить плакат", exact: true })
    .click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  await page
    .getByRole("button", { name: "Сохранить плакат", exact: true })
    .click();
  await page.getByLabel("Название плаката").fill("Ещё один подарок");
  await page.getByRole("checkbox").check();
  await page
    .getByRole("dialog")
    .getByRole("button", { name: "Сохранить плакат", exact: true })
    .click();
  await page.getByRole("button", { name: "Мои плакаты" }).click();
  await expect(page.locator(".draft-item")).toHaveCount(2);
  await expect(page.getByRole("dialog")).toContainText("Первый подарок");
  await expect(page.getByRole("dialog")).toContainText("Ещё один подарок");
});

test("fractional class numbers do not crash the preview", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page
    .getByRole("button", { name: "Для всего класса", exact: true })
    .click();
  await page.getByLabel("Твой номер в списке").fill("1.5");
  await expect(page.locator(".class-design-preview .poster-art")).toBeVisible();
  await page.getByRole("button", { name: "Это будет мой дизайн" }).click();
  await expect(page.getByRole("dialog")).toBeVisible();
  await page.getByLabel("Твой номер в списке").fill("2");
  await page.getByRole("button", { name: "Это будет мой дизайн" }).click();
  await expect(page.getByRole("dialog")).not.toBeVisible();
  expect(errors).toEqual([]);
});

test("long messages fit all 25 designs without shrinking the photographs", async ({
  page,
}) => {
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page
    .getByLabel("Обращение к маме")
    .fill(
      "Мамочка, самая любимая и замечательная на свете! Я тебя очень люблю!",
    );
  await page
    .getByLabel("Твои пожелания")
    .fill(
      "Спасибо за твою заботу и самые тёплые объятия! Пусть каждый день приносит радость, а мечты сбываются. "
        .repeat(3)
        .slice(0, 220),
    );
  await page
    .getByLabel("От кого этот подарок")
    .fill("С бесконечной любовью, твоя дочка Александра");
  await page.locator(".step-button").first().click();
  await page.getByRole("button", { name: "Ещё 19 макетов" }).click();
  for (let index = 0; index < 25; index++) {
    await page.locator(".template-option").nth(index).click();
    const bottom = await page.locator("#export-poster").evaluate((poster) => {
      const signature = poster.querySelector(".poster-signature")!;
      return (
        signature.getBoundingClientRect().bottom -
        poster.getBoundingClientRect().top
      );
    });
    expect(bottom).toBeLessThanOrEqual(758);
    const photo = await page
      .locator("#export-poster .poster-photos")
      .boundingBox();
    expect(photo!.width).toBeGreaterThanOrEqual(325);
    expect(photo!.height).toBeGreaterThanOrEqual(373);
    const overflowing = await page
      .locator("#export-poster .poster-text")
      .evaluateAll((boxes) =>
        boxes.some((box) => {
          const text = box.querySelector("span")!;
          return (
            text.scrollHeight > box.clientHeight + 1 ||
            text.scrollWidth > box.clientWidth + 1
          );
        }),
      );
    expect(overflowing).toBe(false);
  }
});

test("each layout supplies its own greeting and preserves personal edits", async ({
  page,
}) => {
  const firstWish = await page
    .locator("#export-poster .poster-wish")
    .innerText();
  await page
    .getByRole("button", {
      name: "Выбрать дизайн «Тёплые объятия»",
      exact: true,
    })
    .click();
  expect(
    await page.locator("#export-poster .poster-wish").innerText(),
  ).not.toBe(firstWish);
  await expect(page.locator("#export-poster .poster-greeting")).toHaveText(
    "Счастье\nбыть рядом",
  );
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page.getByLabel("Обращение к маме").fill("Моей любимой маме Ане");
  await page
    .getByLabel("Твои пожелания")
    .fill("Будь счастлива! Спасибо за наши воскресные прогулки.");
  await page.locator(".step-button").first().click();
  await page
    .getByRole("button", { name: "Выбрать дизайн «Золотая арка»", exact: true })
    .click();
  await expect(page.locator("#export-poster .poster-greeting")).toHaveText(
    "Моей любимой маме Ане",
  );
  await expect(page.locator("#export-poster .poster-wish")).toContainText(
    "воскресные прогулки",
  );
  await page.locator(".step-button").nth(2).click();
  await page
    .getByRole("button", { name: "Вернуть текст макета", exact: true })
    .click();
  await expect(page.locator("#export-poster .poster-greeting")).toHaveText(
    "Самой\nлюбимой маме",
  );
});

test("switching to a joint-photo design safely resets portrait cropping", () => {
  const result = applyTemplate(
    {
      ...initialState,
      photos: [
        {
          id: "test",
          name: "С мамой",
          src: "data:image/jpeg;base64,test",
          x: 10,
          y: 80,
          zoom: 2,
          fit: "cover",
        },
      ],
    },
    templates.find((template) => template.id === "embrace")!,
  );
  expect(result.photoMode).toBe("together");
  expect(result.photos[0].fit).toBe("contain");
  expect(result.photos[0].zoom).toBe(1);
  expect(result.photos[0].x).toBe(50);
});

test("mother and child mode keeps the complete photograph in frame", async ({
  page,
}) => {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page.getByRole("radio", { name: "Мама + ребёнок" }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles("public/images/mother-hug.jpg");
  await expect(page.locator(".photo-item")).toHaveCount(1);
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "object-fit",
    "contain",
  );
  await page
    .getByRole("button", { name: "Ручная обрезка", exact: true })
    .click();
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "object-fit",
    "cover",
  );
  await page.getByRole("slider", { name: "Приблизить" }).fill("1.8");
  await page.getByRole("button", { name: "Фото целиком", exact: true }).click();
  await expect(page.locator(".manual-crop-controls")).not.toBeVisible();
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "transform",
    "none",
  );
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "object-fit",
    "contain",
  );
  await expect(page.locator("#export-poster .poster-love")).toHaveText(
    "Я тебя люблю",
  );
});

test("previously saved gifts survive the premium collection update", async ({
  page,
}) => {
  await page.evaluate(() =>
    localStorage.setItem(
      "mame-posters-v1",
      JSON.stringify([
        {
          id: "legacy-gift",
          name: "Старый подарок",
          savedAt: new Date().toISOString(),
          state: {
            templateId: "flowers",
            paletteId: "rose",
            font: "serif",
            greeting: "Моей маме",
            wish: "Спасибо за нашу счастливую семью.",
            signature: "Твой Саша",
            photos: [],
            layout: "auto",
          },
        },
      ]),
    ),
  );
  await page.reload();
  await page.getByRole("button", { name: "Мои плакаты" }).click();
  await page
    .getByRole("button", { name: "Открыть плакат «Старый подарок»" })
    .click();
  await expect(page.locator("#export-poster")).toHaveClass(/motif-botanical/);
  await expect(page.locator("#export-poster .poster-signature")).toHaveText(
    "Твой Саша",
  );
  await page
    .getByRole("button", {
      name: "Выбрать дизайн «Портрет в ателье»",
      exact: true,
    })
    .click();
  await expect(page.locator("#export-poster .poster-wish")).toHaveText(
    "Спасибо за нашу счастливую семью.",
  );
});

test("ten new layouts and their ten new wishes are available", async ({
  page,
}) => {
  await page.getByRole("tab", { name: "Новинки", exact: true }).click();
  await page.getByRole("button", { name: "Ещё 4 макета", exact: true }).click();
  await expect(page.locator(".template-option")).toHaveCount(10);
  await page
    .getByRole("button", {
      name: "Выбрать дизайн «Лунный перламутр»",
      exact: true,
    })
    .click();
  await expect(page.locator("#export-poster")).toHaveAttribute(
    "data-template-id",
    "moonlight",
  );
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page
    .getByRole("button", { name: "Все пожелания", exact: true })
    .click();
  await page.getByRole("tab", { name: "Новые", exact: true }).click();
  await expect(page.locator(".wish-option")).toHaveCount(10);
});

test("uploads stay uncropped across all 25 designs and every photo mode", async ({
  page,
}) => {
  await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
  await page
    .getByLabel("Загрузить фотографии мамы")
    .setInputFiles([
      "public/images/mother-portrait.jpg",
      "public/images/mother-together.jpg",
    ]);
  await expect(page.locator(".photo-item")).toHaveCount(2);
  await page.getByRole("radio", { name: "Портрет мамы" }).click();
  await page.locator(".step-button").first().click();
  await page
    .getByRole("button", { name: "Ещё 19 макетов", exact: true })
    .click();
  for (let index = 0; index < templates.length; index++) {
    await page.locator(".template-option").nth(index).click();
    const images = page.locator("#export-poster .poster-photo img");
    await expect(images).toHaveCount(2);
    const safe = await images.evaluateAll((nodes) =>
      nodes.every((node) => {
        const style = getComputedStyle(node);
        const frame = getComputedStyle(node.parentElement!);
        const paper = node.closest(".poster-art")!.getBoundingClientRect();
        const image = node.getBoundingClientRect();
        return (
          style.objectFit === "contain" &&
          style.transform === "none" &&
          style.objectPosition === "50% 50%" &&
          frame.borderRadius === "0px" &&
          image.left - paper.left >= 20 &&
          paper.right - image.right >= 20 &&
          image.top - paper.top >= 20 &&
          paper.bottom - image.bottom >= 20
        );
      }),
    );
    expect(safe).toBe(true);
  }
});

test("old implicit crops are removed when saved gifts are opened", async ({
  page,
}) => {
  await page.evaluate(
    (state) =>
      localStorage.setItem(
        "mame-posters-v1",
        JSON.stringify([
          {
            id: "safe-migration",
            name: "Снимок целиком",
            savedAt: new Date().toISOString(),
            state: {
              ...state,
              photos: [
                {
                  id: "old",
                  name: "Фото",
                  src: "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///ywAAAAAAQABAAACAUwAOw==",
                  x: 10,
                  y: 80,
                  zoom: 2,
                  fit: "cover",
                },
              ],
            },
          },
        ]),
      ),
    initialState,
  );
  await page.reload();
  await page.getByRole("button", { name: "Мои плакаты" }).click();
  await page
    .getByRole("button", { name: "Открыть плакат «Снимок целиком»" })
    .click();
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "object-fit",
    "contain",
  );
  await expect(page.locator("#export-poster .poster-photo img")).toHaveCSS(
    "transform",
    "none",
  );
});
