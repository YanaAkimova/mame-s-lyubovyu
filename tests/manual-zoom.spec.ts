import { expect, test, type Locator } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { inflateSync } from "node:zlib";

function decodePdf(buffer: Buffer) {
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
  const rgb = Buffer.alloc(width * height * 3);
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
    rgb.set(row, y * stride);
    previous = row;
  }
  return { width, height, rgb };
}


async function setRange(slider: Locator, value: string) {
  await slider.evaluate((element, value) => {
    const input = element as HTMLInputElement;
    const setter = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")!.set!;
    setter.call(input, value);
    input.dispatchEvent(new Event("input", { bubbles: true }));
    input.dispatchEvent(new Event("change", { bubbles: true }));
  }, value);
}

test.setTimeout(120000);
test.use({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });

for (const landscape of [false, true]) {
  test(`Ручной кадр: ${landscape ? "горизонтальное" : "вертикальное"} фото совпадает с PDF и PNG`, async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "2 Фотографии", exact: true }).click();
    const photo = await page.evaluate((landscape) => {
      const c = document.createElement("canvas");
      c.width = landscape ? 1200 : 800;
      c.height = landscape ? 800 : 1200;
      const ctx = c.getContext("2d")!;
      const colors = ["#e94040", "#28a050", "#2861d0", "#eed32d", "#d743c0", "#22bcc0"];
      for (let y = 0; y < 12; y++) for (let x = 0; x < 12; x++) {
        ctx.fillStyle = colors[(x + y * 2) % colors.length];
        ctx.fillRect(x * c.width / 12, y * c.height / 12, c.width / 12, c.height / 12);
      }
      return c.toDataURL().split(",")[1];
    }, landscape);
    await page.getByLabel("Загрузить фотографии мамы").setInputFiles({
      name: "frame.png", mimeType: "image/png", buffer: Buffer.from(photo, "base64"),
    });
    await expect(page.locator(".photo-item")).toHaveCount(1);
    await page.getByRole("button", { name: "Ручная обрезка", exact: true }).click();
    await setRange(page.getByRole("slider", { name: "Влево / вправо", exact: true }), "23");
    await setRange(page.getByRole("slider", { name: "Вверх / вниз", exact: true }), "72");
    for (const zoom of ["1.3", "2.1"]) {
      await setRange(page.getByRole("slider", { name: "Приблизить", exact: true }), zoom);
      const live = page.locator(".preview-board .photo-gesture img");
      const exported = page.locator("#export-poster img");
      await expect(live).toHaveCSS("object-fit", "cover");
      for (const property of ["object-fit", "object-position", "transform", "transform-origin"]) {
        const values = await page.evaluate((property) => {
          const a = document.querySelector(".preview-board .photo-gesture img")!;
          const b = document.querySelector("#export-poster img")!;
          return [getComputedStyle(a).getPropertyValue(property), getComputedStyle(b).getPropertyValue(property)];
        }, property);
        expect(values[0]).toBe(values[1]);
      }
      const reference = await page.locator(".preview-board .photo-clip").first().screenshot({ animations: "disabled" });
      const region = await page.locator("#export-poster").evaluate((node) => {
        const poster = node.getBoundingClientRect();
        const frame = node.querySelector(".photo-clip")!.getBoundingClientRect();
        return { x: frame.left - poster.left, y: frame.top - poster.top, width: frame.width, height: frame.height };
      });
      await page.getByRole("button", { name: "Скачать PDF", exact: true }).click();
      const dialog = page.getByRole("dialog", { name: "Плакат готов!" });
      await expect(dialog).toBeVisible({ timeout: 45000 });
      const pdfEvent = page.waitForEvent("download");
      await dialog.getByRole("button", { name: "Сохранить PDF на устройство", exact: true }).click();
      const pdfFile = await pdfEvent;
      const pdf = decodePdf(await readFile((await pdfFile.path())!));
      const pngEvent = page.waitForEvent("download");
      await dialog.getByRole("button", { name: "Сохранить плакат картинкой", exact: true }).click();
      const pngFile = await pngEvent;
      const png = await readFile((await pngFile.path())!);
      const difference = await page.evaluate(async ({ reference, png, rgb, region }) => {
        const load = async (encoded: string) => {
          const image = new Image();
          image.src = "data:image/png;base64," + encoded;
          await image.decode();
          return image;
        };
        const expected = await load(reference);
        const actual = await load(png);
        const pdf = document.createElement("canvas");
        pdf.width = 1400; pdf.height = 1980;
        const bytes = Uint8Array.from(atob(rgb), c => c.charCodeAt(0));
        const rgba = new Uint8ClampedArray(1400 * 1980 * 4);
        for (let i = 0, j = 0; i < bytes.length; i += 3, j += 4) {
          rgba[j] = bytes[i]; rgba[j + 1] = bytes[i + 1]; rgba[j + 2] = bytes[i + 2]; rgba[j + 3] = 255;
        }
        pdf.getContext("2d")!.putImageData(new ImageData(rgba, 1400, 1980), 0, 0);
        const sample = (image: CanvasImageSource, x: number, y: number, w: number, h: number) => {
          const c = document.createElement("canvas");c.width = c.height = 40;
          const ctx = c.getContext("2d")!;
          ctx.drawImage(image, x, y, w, h, 0, 0, 40, 40);
          return ctx.getImageData(0, 0, 40, 40).data;
        };
        const ref = sample(expected, 0, 0, expected.naturalWidth, expected.naturalHeight);
        return [actual, pdf].map(image => {
          const value = sample(image, region.x * 2.5, region.y * 2.5, region.width * 2.5, region.height * 2.5);
          // Сравниваем внутренние точки цветных ячеек: не смешанные пиксели границ
          // скриншота, который браузер округляет до целого экранного пикселя.
          let error = 0, samples = 0;
          for (let y = 1; y < 39; y++) for (let x = 1; x < 39; x++) {
            const i = (y * 40 + x) * 4;
            let uniform = true;
            for (const offset of [-164, -160, -156, -4, 4, 156, 160, 164]) {
              for (let c = 0; c < 3; c++) if (Math.abs(ref[i + c] - ref[i + offset + c]) > 15) uniform = false;
            }
            if (!uniform) continue;
            for (let c = 0; c < 3; c++) error += Math.abs(value[i + c] - ref[i + c]);
            samples++;
          }
          return { error: error / (samples * 3), samples };
        });
      }, { reference: reference.toString("base64"), png: png.toString("base64"), rgb: pdf.rgb.toString("base64"), region });
      for (const result of difference) {
        expect(result.samples).toBeGreaterThan(100);
        expect(result.error).toBeLessThan(10);
      }
      await dialog.getByRole("button", { name: "Закрыть окно", exact: true }).click();
      await expect(exported).toHaveCSS("transform", `matrix(${zoom}, 0, 0, ${zoom}, 0, 0)`);
    }
  });
}
