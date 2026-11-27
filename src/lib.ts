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

export async function downloadPoster(node: HTMLElement) {
  await document.fonts.ready;
  await Promise.all(
    Array.from(node.querySelectorAll("img")).map((image) => image.decode()),
  );
  const [{ toPng }, { jsPDF }] = await Promise.all([
    import("html-to-image"),
    import("jspdf"),
  ]);
  // Render at A4's 300 dpi so Cyrillic lettering and photographs print crisply.
  const image = await toPng(node, {
    pixelRatio: 2480 / 560,
    backgroundColor: getComputedStyle(node).backgroundColor,
  });
  const pdf = new jsPDF({
    orientation: "portrait",
    unit: "mm",
    format: "a4",
    compress: true,
  });
  pdf.addImage(image, "PNG", 0, 0, 210, 297, undefined, "FAST");
  pdf.setProperties({
    title: "Mame. S lyubovyu",
    subject: "Mother's Day A4 poster",
    creator: "Mame",
  });
  pdf.save("mame-s-lyubovyu-A4.pdf");
}
