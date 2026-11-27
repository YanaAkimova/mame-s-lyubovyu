import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

// Распаковываем RGB-картинку из PDF, чтобы проверять само фото, а не размер файла.
function countRedPdfPixels(buffer: Buffer) {
  const text = buffer.toString("latin1");
  const start = text.indexOf("/Subtype /Image");
  const stream = text.indexOf("stream\n", start);
  const dictionary = text.slice(start, stream);
  expect(dictionary).toContain("/DeviceRGB");
  const width = Number(dictionary.match(/\/Width (\d+)/)![1]);
  const height = Number(dictionary.match(/\/Height (\d+)/)![1]);
  const length = Number(dictionary.match(/\/Length (\d+)/)![1]);
  const data = inflateSync(buffer.subarray(stream + 7, stream + 7 + length));
  expect(width).toBe(1400);
  expect(height).toBe(1980);
  const stride = width * 3;
  expect(data.length).toBe(height * (stride + 1));
  let previous = new Uint8Array(stride);
  let offset = 0;
  let red = 0;
  const corners = [0, 0, 0, 0];
  for (let y = 0; y < height; y++) {
    const filter = data[offset++];
    if (filter > 4) throw new Error("Неизвестный PNG-фильтр");
    const row = new Uint8Array(stride);
    for (let x = 0; x < stride; x++) {
      const left = x >= 3 ? row[x - 3] : 0;
      const up = previous[x];
      const upperLeft = x >= 3 ? previous[x - 3] : 0;
      const p = left + up - upperLeft;
      const pa = Math.abs(p - left), pb = Math.abs(p - up), pc = Math.abs(p - upperLeft);
      const paeth = pa <= pb && pa <= pc ? left : pb <= pc ? up : upperLeft;
      const predictor = [0, left, up, Math.floor((left + up) / 2), paeth][filter];
      row[x] = (data[offset++] + predictor) & 255;
    }
    for (let x = 0; x < stride; x += 3) {
      const r = row[x], g = row[x + 1], b = row[x + 2];
      if (r > 240 && g < 20 && b < 20) { red++; corners[0]++; }
      if (r < 20 && g > 240 && b < 20) corners[1]++;
      if (r < 20 && g < 20 && b > 240) corners[2]++;
      if (r > 240 && g < 20 && b > 240) corners[3]++;
    }
    previous = row;
  }
  return { width, red, corners };
}

test.describe("Мобильный PDF", () => {
    test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

    for (const landscape of [false, true]) {
    test(`Фото ${landscape ? "горизонтальное" : "вертикальное"}: края не обрезаются в PDF и PNG`, async ({ page }) => {
      await page.goto("/");
      await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
      const base64 = await page.evaluate((landscape) => {
        const canvas = document.createElement("canvas");
        canvas.width = landscape ? 1200 : 800;
        canvas.height = landscape ? 800 : 1200;
        const context = canvas.getContext("2d")!;
        context.fillStyle = "#dddddd";
        context.fillRect(0, 0, canvas.width, canvas.height);
        const size = 200;
        for (const [color, x, y] of [
          ["#ff0000", 0, 0],
          ["#00ff00", canvas.width - size, 0],
          ["#0000ff", 0, canvas.height - size],
          ["#ff00ff", canvas.width - size, canvas.height - size],
        ] as const) {
          context.fillStyle = color;
          context.fillRect(x, y, size, size);
        }
        return canvas.toDataURL("image/png").split(",")[1];
      }, landscape);
      await page.getByLabel("Загрузить фотографии мамы").setInputFiles({
        name: "test-photo.png", mimeType: "image/png", buffer: Buffer.from(base64, "base64"),
      });
      await expect(page.locator(".photo-item")).toHaveCount(1);
      // Касание фотографии не должно самопроизвольно включать cover или zoom.
      const preview = page.locator(".preview-board .photo-clip").first();
      await expect(page.locator(".preview-board .photo-gesture")).toHaveCount(0);
      await preview.dispatchEvent("pointerdown", { pointerId: 1, pointerType: "touch", clientX: 100, clientY: 100, bubbles: true });
      await preview.dispatchEvent("pointermove", { pointerId: 1, pointerType: "touch", clientX: 140, clientY: 140, bubbles: true });
      await preview.dispatchEvent("pointerup", { pointerId: 1, pointerType: "touch", clientX: 140, clientY: 140, bubbles: true });
      await expect(preview).toHaveClass(/fit-contain/);
      await expect(page.locator("#export-poster img")).toHaveCSS("object-fit", "contain");
      await page.getByRole("button", { name: "Ручная обрезка", exact: true }).click();
      await expect(page.locator(".preview-board .photo-gesture")).toHaveCount(1);
      await page.getByRole("button", { name: "Фото целиком", exact: true }).click();
      await expect(page.locator(".preview-board .photo-gesture")).toHaveCount(0);
      await page.getByRole("button", { name: "Скачать PDF", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Плакат готов!" });
      await expect(dialog).toBeVisible({ timeout: 45000 });
      await expect(page.getByRole("button", { name: "Скачать PDF", exact: true })).toBeEnabled();
      const pdfEvent = page.waitForEvent("download");
      await dialog.getByRole("button", { name: "Сохранить PDF на устройство", exact: true }).click();
      const pdfDownload = await pdfEvent;
      expect(pdfDownload.suggestedFilename()).toBe("mame-s-lyubovyu-A4.pdf");
      const pdf = await readFile((await pdfDownload.path())!);
      expect(pdf.subarray(0, 4).toString()).toBe("%PDF");
      expect(pdf.toString("latin1")).toMatch(/\/Count 1/);
      expect(pdf.toString("latin1")).toMatch(/\/MediaBox\s*\[0 0 595\.2\d+ 841\.8\d+\]/);
      const pixels = countRedPdfPixels(pdf);
      expect(pixels.width).toBe(1400);
      expect(pixels.red).toBeGreaterThan(10000);
      for (const count of pixels.corners) expect(count).toBeGreaterThan(10000);
      const pngEvent = page.waitForEvent("download");
      await dialog.getByRole("button", { name: "Сохранить плакат картинкой", exact: true }).click();
      const pngDownload = await pngEvent;
      expect(pngDownload.suggestedFilename()).toBe("mame-s-lyubovyu.png");
      const png = await readFile((await pngDownload.path())!);
      const red = await page.evaluate(async (encoded) => {
        const image = new Image();
        image.src = "data:image/png;base64," + encoded;
        await image.decode();
        const canvas = document.createElement("canvas");
        canvas.width = image.naturalWidth;
        canvas.height = image.naturalHeight;
        const context = canvas.getContext("2d")!;
        context.drawImage(image, 0, 0);
        const data = context.getImageData(0, 0, canvas.width, canvas.height).data;
        const counts = [0, 0, 0, 0];
        for (let i = 0; i < data.length; i += 4) {
          const r = data[i], g = data[i + 1], b = data[i + 2];
          if (r > 240 && g < 20 && b < 20) counts[0]++;
          if (r < 20 && g > 240 && b < 20) counts[1]++;
          if (r < 20 && g < 20 && b > 240) counts[2]++;
          if (r > 240 && g < 20 && b > 240) counts[3]++;
        }
        return counts;
      }, png.toString("base64"));
      for (const count of red) expect(count).toBeGreaterThan(10000);
      expect(page.context().pages()).toHaveLength(1);
      await expect(page.locator(".holiday-author-name")).toHaveText("Яна Акимова");
    });
    }
 });
