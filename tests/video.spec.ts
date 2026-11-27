import { expect, test, type Page } from "@playwright/test";
import { readFileSync } from "node:fs";
import { readFile } from "node:fs/promises";
import { containRectangle, videoFormats, videoGeometry } from "../src/video";

const landscape = {
  name: "family.mp4",
  mimeType: "video/mp4",
  buffer: Buffer.from(
    readFileSync("tests/fixtures/landscape.mp4.b64", "utf8"),
    "base64",
  ),
};
const portrait = {
  name: "portrait.webm",
  mimeType: "video/webm",
  buffer: Buffer.from(
    readFileSync("tests/fixtures/portrait.webm.b64", "utf8"),
    "base64",
  ),
};

async function addVideo(page: Page, fixture = landscape) {
  await page.getByLabel("Загрузить видео для мамы").setInputFiles(fixture);
  await expect(page.locator(".video-file-info strong")).toHaveText(
    fixture.name,
  );
  await expect(
    page.getByRole("button", { name: "Воспроизвести видео", exact: true }),
  ).toBeEnabled();
}

async function inspectDownload(page: Page, filename: string) {
  const buffer = await readFile(filename);
  expect(buffer.byteLength).toBeGreaterThan(5000);
  return page.evaluate(
    async ({ base64, mime }) => {
      const bytes = Uint8Array.from(atob(base64), (character) =>
        character.charCodeAt(0),
      );
      const url = URL.createObjectURL(new Blob([bytes], { type: mime }));
      const video = document.createElement("video");
      video.preload = "auto";
      try {
        const metadata = await new Promise<{
          width: number;
          height: number;
          duration: number;
        }>((resolve, reject) => {
          const timer = window.setTimeout(
            () => reject(new Error("Export metadata timed out")),
            10000,
          );
          video.onloadedmetadata = () => {
            clearTimeout(timer);
            resolve({
              width: video.videoWidth,
              height: video.videoHeight,
              duration: video.duration,
            });
          };
          video.onerror = () => {
            clearTimeout(timer);
            reject(new Error("The exported file cannot be decoded"));
          };
          video.src = url;
        });
        const seeked = await new Promise<boolean>((resolve, reject) => {
          const timer = window.setTimeout(
            () => reject(new Error("Export seeking timed out")),
            10000,
          );
          video.onseeked = () => {
            clearTimeout(timer);
            resolve(Math.abs(video.currentTime - metadata.duration / 2) < 0.1);
          };
          video.currentTime = metadata.duration / 2;
        });
        let hasAudio = false;
        let audioPeak = 0;
        try {
          const context = new OfflineAudioContext(1, 16000, 16000);
          const samples = (
            await context.decodeAudioData(bytes.buffer.slice(0))
          ).getChannelData(0);
          hasAudio = true;
          for (const sample of samples)
            audioPeak = Math.max(audioPeak, Math.abs(sample));
        } catch {
          /* A muted export correctly has no decodable audio stream. */
        }
        return { ...metadata, seeked, hasAudio, audioPeak };
      } finally {
        video.removeAttribute("src");
        video.load();
        URL.revokeObjectURL(url);
      }
    },
    {
      base64: buffer.toString("base64"),
      mime: filename.endsWith(".mp4") ? "video/mp4" : "video/webm",
    },
  );
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() => document.fonts.ready);
  await page.getByRole("tab", { name: /Видеооткрытка/ }).click();
});

test("all video formats preserve every source edge and aspect ratio", () => {
  for (const format of videoFormats) {
    const box = videoGeometry(format.id).media;
    for (const [width, height] of [
      [1920, 1080],
      [1080, 1920],
      [1000, 1000],
      [4096, 256],
    ]) {
      const result = containRectangle(width, height, box);
      expect(result.x).toBeGreaterThanOrEqual(box.x - 0.001);
      expect(result.y).toBeGreaterThanOrEqual(box.y - 0.001);
      expect(result.x + result.width).toBeLessThanOrEqual(
        box.x + box.width + 0.001,
      );
      expect(result.y + result.height).toBeLessThanOrEqual(
        box.y + box.height + 0.001,
      );
      expect(result.width / result.height).toBeCloseTo(width / height, 7);
    }
  }
});

test("upload, playback, scrubbing, formats and text are functional", async ({
  page,
}) => {
  await expect(
    page.getByRole("button", { name: /Скачать видео/ }),
  ).toBeDisabled();
  await addVideo(page);
  await expect(page.getByRole("radio", { name: /16:9/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await page
    .getByRole("button", { name: "Воспроизвести видео", exact: true })
    .click();
  await expect
    .poll(() =>
      page
        .locator(".video-source")
        .evaluate((node: HTMLVideoElement) => node.currentTime),
    )
    .toBeGreaterThan(0.2);
  await page.getByRole("button", { name: "Пауза видео", exact: true }).click();
  await page.getByRole("slider", { name: "Позиция в видео" }).fill("1");
  await expect
    .poll(() =>
      page
        .locator(".video-source")
        .evaluate((node: HTMLVideoElement) => node.currentTime),
    )
    .toBeCloseTo(1, 1);
  for (const format of videoFormats) {
    await page.getByRole("radio", { name: new RegExp(format.ratio) }).click();
    await expect(page.locator(".video-canvas")).toHaveAttribute(
      "width",
      String(format.width),
    );
    await expect(page.locator(".video-canvas")).toHaveAttribute(
      "height",
      String(format.height),
    );
  }
  await page.getByLabel("Заголовок видео").fill("Моей самой любимой маме");
  await page.getByRole("button", { name: "Наше кино", exact: true }).click();
  await expect(page.getByLabel("Заголовок видео")).toHaveValue(
    "Моей самой любимой маме",
  );
  await page
    .getByRole("button", { name: "Другое пожелание", exact: true })
    .click();
  await expect(page.getByLabel("Пожелание в видео")).not.toBeEmpty();
  await page.getByRole("tab", { name: "Плакат А4", exact: true }).click();
  await expect(page.locator(".video-source")).toHaveJSProperty("paused", true);
  await page.getByRole("tab", { name: /Видеооткрытка/ }).click();
  await expect(page.locator(".video-file-info")).toContainText("family.mp4");
  await expect(page.getByLabel("Заголовок видео")).toHaveValue(
    "Моей самой любимой маме",
  );
});

test("invalid and corrupt files are rejected without losing a valid clip", async ({
  page,
}) => {
  await addVideo(page);
  await page.getByLabel("Загрузить видео для мамы").setInputFiles({
    name: "text.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("test"),
  });
  await expect(page.getByRole("alert")).toContainText("Выбери видео MP4");
  await expect(page.locator(".video-file-info")).toContainText("family.mp4");
  await page.getByLabel("Загрузить видео для мамы").setInputFiles({
    name: "broken.mp4",
    mimeType: "video/mp4",
    buffer: Buffer.from("invalid video"),
  });
  await expect(page.getByRole("alert")).toContainText("не воспроизводится");
  await expect(page.locator(".video-file-info")).toContainText("family.mp4");
});

test("trim ranges stay valid and copying poster words is explicit", async ({
  page,
}) => {
  await addVideo(page);
  await page.getByLabel("Начало, сек.").fill(".5");
  await page.getByLabel("Конец, сек.").fill("1.75");
  await expect(page.getByLabel("Начало, сек.")).toHaveJSProperty(
    "valueAsNumber",
    0.5,
  );
  await expect(page.getByLabel("Конец, сек.")).toHaveValue("1.75");
  await page.getByLabel("Конец, сек.").fill("1000");
  const end = Number(await page.getByLabel("Конец, сек.").inputValue());
  expect(end).toBeLessThan(3.2);
  await page.getByRole("tab", { name: "Плакат А4", exact: true }).click();
  await page.getByRole("button", { name: "3 Пожелания", exact: true }).click();
  await page.getByLabel("От кого этот подарок").fill("С любовью, твоя Аня");
  await page.getByRole("tab", { name: /Видеооткрытка/ }).click();
  await page
    .getByRole("button", { name: "Взять слова с плаката", exact: true })
    .click();
  await expect(page.getByLabel("Подпись в видео")).toHaveValue(
    "С любовью, твоя Аня",
  );
});

test("exports a real, seekable landscape video with the chosen fragment", async ({
  page,
}) => {
  await addVideo(page);
  await page.getByLabel("Начало, сек.").fill("0.2");
  await page.getByLabel("Конец, сек.").fill("1.7");
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: /Скачать видео ·/ }).click();
  await expect(
    page.getByRole("tab", { name: "Плакат А4", exact: true }),
  ).toBeDisabled();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toMatch(/^mame-video-16x9\.(webm|mp4)$/);
  const path = `artifacts/video-landscape.${download.suggestedFilename().split(".").pop()}`;
  await download.saveAs(path);
  const metadata = await inspectDownload(page, path);
  expect(metadata.width).toBe(1280);
  expect(metadata.height).toBe(720);
  expect(Number.isFinite(metadata.duration)).toBe(true);
  expect(metadata.duration).toBeGreaterThan(1);
  expect(metadata.duration).toBeLessThan(3.5);
  expect(metadata.seeked).toBe(true);
  expect(metadata.hasAudio).toBe(true);
  expect(metadata.audioPeak).toBeGreaterThan(0.01);
  await expect(
    page.getByRole("tab", { name: "Плакат А4", exact: true }),
  ).toBeEnabled();
});

test("exports portrait and square formats without an audio track when muted", async ({
  page,
}) => {
  await addVideo(page, portrait);
  await expect(page.getByRole("radio", { name: /9:16/ })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await addVideo(page, landscape);
  await page
    .getByRole("checkbox", { name: "Сохранить звук из ролика" })
    .uncheck();
  await page.getByLabel("Конец, сек.").fill("1.2");
  for (const id of ["portrait", "square"] as const) {
    const format = videoFormats.find((item) => item.id === id)!;
    await page.getByRole("radio", { name: new RegExp(format.ratio) }).click();
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: /Скачать видео ·/ }).click();
    const download = await downloadPromise;
    const path = `artifacts/video-${id}.${download.suggestedFilename().split(".").pop()}`;
    await download.saveAs(path);
    const metadata = await inspectDownload(page, path);
    expect(metadata.width).toBe(format.width);
    expect(metadata.height).toBe(format.height);
    expect(Number.isFinite(metadata.duration)).toBe(true);
    expect(metadata.duration).toBeGreaterThan(0.5);
    expect(metadata.seeked).toBe(true);
    expect(metadata.hasAudio).toBe(false);
  }
});

test("export can be cancelled without losing the clip or triggering a download", async ({
  page,
}) => {
  await addVideo(page);
  let downloaded = false;
  page.on("download", () => {
    downloaded = true;
  });
  await page.getByRole("button", { name: /Скачать видео ·/ }).click();
  await page
    .getByRole("button", { name: "Отменить сохранение", exact: true })
    .click();
  await expect(page.locator(".toast")).toContainText("Сохранение отменено");
  await expect(page.locator(".video-file-info")).toContainText("family.mp4");
  await expect(
    page.getByRole("button", { name: /Скачать видео ·/ }),
  ).toBeEnabled();
  await page.waitForTimeout(400);
  expect(downloaded).toBe(false);
});

test("mobile video controls fit the screen and removal releases the chosen file", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await addVideo(page);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(
    390,
  );
  await page
    .getByRole("button", { name: "Удалить видео", exact: true })
    .click();
  await expect(page.locator(".video-file")).not.toBeVisible();
  await expect(
    page.getByRole("button", { name: /Скачать видео/ }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Выбрать видео", exact: false }),
  ).toBeVisible();
});
