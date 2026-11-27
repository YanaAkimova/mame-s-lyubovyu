import type { Draft, Photo } from "./data";
import { getTemplate, palettes, safePhoto, isPhotoCropped } from "./data";

const STORAGE_KEY = "mame-posters-v1";

export function loadDrafts(): Draft[] {
  try {
    const value: unknown = JSON.parse(
      localStorage.getItem(STORAGE_KEY) || "[]",
    );
    if (!Array.isArray(value)) return [];
    return value
      .filter((draft): draft is Draft => {
        const state = draft?.state;
        return (
          typeof draft?.id === "string" &&
          typeof draft?.name === "string" &&
          typeof draft?.savedAt === "string" &&
          state &&
          typeof state.templateId === "string" &&
          palettes.some((p) => p.id === state.paletteId) &&
          ["serif", "hand", "sans"].includes(state.font) &&
          ["auto", "single", "duo", "collage"].includes(state.layout) &&
          typeof state.greeting === "string" &&
          typeof state.wish === "string" &&
          typeof state.signature === "string" &&
          Array.isArray(state.photos) &&
          state.photos.length <= 4 &&
          state.photos.every(
            (photo: Photo) =>
              typeof photo.id === "string" &&
              typeof photo.src === "string" &&
              photo.src.startsWith("data:image/") &&
              Number.isFinite(photo.x) &&
              Number.isFinite(photo.y) &&
              Number.isFinite(photo.zoom),
          )
        );
      })
      .slice(0, 8)
      .map((draft) => {
        const template = getTemplate(draft.state.templateId);
        return {
          ...draft,
          state: {
            ...draft.state,
            templateId: template.id,
            photos: draft.state.photos.map((photo) =>
              isPhotoCropped(photo) ? photo : safePhoto(photo),
            ),
            photoMode:
              draft.state.photoMode === "portrait" ||
              draft.state.photoMode === "together"
                ? draft.state.photoMode
                : template.subject,
            // Older gifts keep their personal text when migrated to the new collection.
            customGreeting:
              typeof draft.state.customGreeting === "boolean"
                ? draft.state.customGreeting
                : true,
            customWish:
              typeof draft.state.customWish === "boolean"
                ? draft.state.customWish
                : true,
          },
        };
      });
  } catch {
    return [];
  }
}

export function persistDrafts(drafts: Draft[]) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(drafts));
}

export async function readPhoto(file: File): Promise<Photo> {
  if (!["image/jpeg", "image/png", "image/webp"].includes(file.type))
    throw new Error("Выбери фотографию в формате JPG, PNG или WebP.");
  if (file.size > 15 * 1024 * 1024)
    throw new Error(`Фото «${file.name}» больше 15 МБ. Выбери файл поменьше.`);
  const url = URL.createObjectURL(file);
  try {
    const image = new Image();
    image.src = url;
    await image.decode();
    const ratio = Math.min(
      1,
      1800 / Math.max(image.naturalWidth, image.naturalHeight),
    );
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.naturalWidth * ratio);
    canvas.height = Math.round(image.naturalHeight * ratio);
    const context = canvas.getContext("2d");
    if (!context)
      throw new Error(
        "Браузер не смог открыть фотографию. Попробуй другой файл.",
      );
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(image, 0, 0, canvas.width, canvas.height);
    return {
      id: crypto.randomUUID(),
      src: canvas.toDataURL("image/jpeg", 0.88),
      name: file.name,
      x: 50,
      y: 50,
      zoom: 1,
      fit: "contain",
      cropConfirmed: false,
      width: canvas.width,
      height: canvas.height,
    };
  } catch (error) {
    if (error instanceof Error && error.message.startsWith("Браузер"))
      throw error;
    throw new Error(`Не удалось открыть «${file.name}». Попробуй другое фото.`);
  } finally {
    URL.revokeObjectURL(url);
  }
}

const POSTER_PDF_NAME = "mame-s-lyubovyu-A4.pdf";
const POSTER_IMAGE_NAME = "mame-s-lyubovyu.png";

export interface PosterAssets {
  pdfBlob: Blob;
  imageBlob: Blob;
  pdfName: string;
  imageName: string;
}

/** Рисуем прямо на canvas: фотографии не проходят через SVG foreignObject Safari. */
export async function renderPosterAssets(
  node: HTMLElement,
): Promise<PosterAssets> {
  await document.fonts.ready;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map(async (image) => {
      await image.decode();
      if (!image.naturalWidth || !image.naturalHeight) {
        throw new Error("Фотография ещё не загрузилась. Попробуй ещё раз.");
      }
    }),
  );
  const [{ default: html2canvas }, { jsPDF }] = await Promise.all([
    import("html2canvas-pro"),
    import("jspdf"),
  ]);
  const mobile = window.matchMedia("(pointer: coarse), (max-width: 820px)").matches;
  // На телефоне держим canvas меньше 3 Мп, чтобы не исчерпать память Safari.
  const width = mobile ? 1400 : 2480;
  // Берём размеры из предпросмотра, без повторного расчёта масштаба в копии.
  const photos = Array.from(
    node.querySelectorAll<HTMLImageElement>(".photo-clip img"),
  ).map((image) => {
    const style = getComputedStyle(image);
    return {
      image,
      width: Number.parseFloat(style.width),
      height: Number.parseFloat(style.height),
      filter: style.filter,
      fit: style.objectFit,
      position: style.objectPosition,
      transform: style.transform,
      origin: style.transformOrigin,
    };
  });
  const canvas = await html2canvas(node, {
    scale: width / 560,
    width: 560,
    height: 792,
    backgroundColor: getComputedStyle(node).backgroundColor,
    useCORS: true,
    allowTaint: false,
    foreignObjectRendering: false,
    imageTimeout: 20000,
    logging: false,
    scrollX: 0,
    scrollY: 0,
    windowWidth: Math.max(1280, document.documentElement.clientWidth),
    windowHeight: Math.max(1000, document.documentElement.clientHeight),
    onclone: (clonedDocument) => {
      const poster = clonedDocument.getElementById(node.id);
      if (!poster?.parentElement) throw new Error("Не найден макет плаката.");
      // Меняем только копию: исходный макет остаётся за экраном.
      poster.parentElement.style.cssText =
        "position:absolute;left:0;top:0;width:560px;height:792px;pointer-events:none;";
      poster.style.transform = "none";
      poster.style.margin = "0";
      freezePhotos(poster, photos, width / 560);
    },
  });
  try {
    const imageBlob = await new Promise<Blob>((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("Не получилось подготовить изображение плаката."));
      }, "image/png");
    });
    const pdf = new jsPDF({
      orientation: "portrait",
      unit: "mm",
      format: "a4",
      compress: true,
    });
    pdf.addImage(canvas, "PNG", 0, 0, 210, 297, undefined, "FAST");
    pdf.setProperties({
      title: "Маме. С любовью.",
      subject: "Плакат А4 ко Дню матери",
      creator: "Яна Акимова",
    });
    return {
      pdfBlob: pdf.output("blob"),
      imageBlob,
      pdfName: POSTER_PDF_NAME,
      imageName: POSTER_IMAGE_NAME,
    };
  } finally {
    // Освобождаем память после подготовки обоих файлов.
    canvas.width = 0;
    canvas.height = 0;
  }
}

/** Сохраняем уже выбранный кадр в canvas, не применяя CSS-масштаб второй раз. */
function freezePhotos(
  poster: HTMLElement,
  sources: {
    image: HTMLImageElement; width: number; height: number; filter: string;
    fit: string; position: string; transform: string; origin: string;
  }[],
  pixelRatio: number,
) {
  poster.querySelectorAll<HTMLImageElement>(".photo-clip img").forEach((image, index) => {
    const source = sources[index];
    if (!source || !Number.isFinite(source.width) || !Number.isFinite(source.height) || source.width <= 0 || source.height <= 0) {
      throw new Error("Не удалось определить размер фотографии.");
    }
    const photo = poster.ownerDocument.createElement("canvas");
    photo.width = Math.max(1, Math.round(source.width * pixelRatio));
    photo.height = Math.max(1, Math.round(source.height * pixelRatio));
    const context = photo.getContext("2d");
    if (!context) throw new Error("Не удалось подготовить фотографию.");
    const iw = source.image.naturalWidth, ih = source.image.naturalHeight;
    const ratio = source.fit === "cover"
      ? Math.max(source.width / iw, source.height / ih)
      : Math.min(source.width / iw, source.height / ih);
    const position = source.position.split(/\s+/).map(Number.parseFloat);
    const origin = source.origin.split(/\s+/).map(Number.parseFloat);
    const zoom = source.transform === "none" ? 1 : new DOMMatrixReadOnly(source.transform).a;
    const width = iw * ratio, height = ih * ratio;
    const x = (source.width - width) * (position[0] / 100) * zoom + origin[0] * (1 - zoom);
    const y = (source.height - height) * (position[1] / 100) * zoom + origin[1] * (1 - zoom);
    // Масштаб применяется один раз; рамка сама обрезает только выбранную область.
    context.scale(photo.width / source.width, photo.height / source.height);
    context.drawImage(source.image, x, y, width * zoom, height * zoom);
    photo.setAttribute("role", "img");
    photo.setAttribute("aria-label", image.alt);
    photo.style.cssText = "display:block;max-width:none;max-height:none;transform:none;border-radius:0;";
    photo.style.width = source.width + "px";
    photo.style.height = source.height + "px";
    photo.style.filter = source.filter;
    image.replaceWith(photo);
  });
}

export function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}

export type ShareResult = "shared" | "cancelled" | "unsupported" | "failed";

/**
 * Открывает системное меню «Сохранить изображение», чтобы плакат попал
 * в фотопленку телефона. Работает только по свежему касанию пользователя.
 */
export async function sharePosterImage(
  assets: PosterAssets,
): Promise<ShareResult> {
  if (typeof navigator === "undefined") return "unsupported";
  const share = navigator.share;
  if (typeof share !== "function") return "unsupported";
  const file = new File([assets.imageBlob], assets.imageName, {
    type: assets.imageBlob.type || "image/png",
  });
  const payload = { files: [file], title: "Маме. С любовью." };
  const canShare =
    typeof navigator.canShare === "function" && navigator.canShare(payload);
  if (!canShare) return "unsupported";
  // Свежее касание теряется, пока рендерится плакат: не показываем меню зря.
  if (!navigator.userActivation?.isActive) return "unsupported";
  try {
    await share(payload);
    return "shared";
  } catch (error) {
    if (
      error instanceof DOMException &&
      (error.name === "AbortError" || error.name === "NotAllowedError")
    ) {
      return error.name === "AbortError" ? "cancelled" : "failed";
    }
    return "failed";
  }
}
