export type VideoFormatId = "portrait" | "square" | "landscape";
export type VideoStyleId = "letter" | "cinema" | "garden";
export interface VideoText {
  greeting: string;
  wish: string;
  signature: string;
}
export interface VideoSettings extends VideoText {
  format: VideoFormatId;
  style: VideoStyleId;
  includeAudio: boolean;
}
export interface VideoClip {
  file: File;
  url: string;
  name: string;
  duration: number;
  width: number;
  height: number;
}
export interface Rectangle {
  x: number;
  y: number;
  width: number;
  height: number;
}
export interface AudioBridge {
  context: AudioContext;
  source: MediaElementAudioSourceNode;
  destination: MediaStreamAudioDestinationNode;
}

export const MAX_VIDEO_BYTES = 100 * 1024 * 1024;
export const MAX_VIDEO_SECONDS = 180;
export const MAX_CLIP_SECONDS = 60;

export const videoFormats = [
  {
    id: "portrait" as const,
    title: "Вертикальная",
    ratio: "9:16",
    width: 720,
    height: 1280,
    detail: "Для телефона",
  },
  {
    id: "square" as const,
    title: "Квадратная",
    ratio: "1:1",
    width: 1080,
    height: 1080,
    detail: "Для переписки",
  },
  {
    id: "landscape" as const,
    title: "Горизонтальная",
    ratio: "16:9",
    width: 1280,
    height: 720,
    detail: "Для большого экрана",
  },
];

export const videoStyles = [
  {
    id: "letter" as const,
    title: "Живое письмо",
    background: "#f8f4ed",
    ink: "#594b3f",
    accent: "#ac946d",
    mat: "#f1ebdf",
    greeting: "Мамочка,\nя тебя люблю!",
    wish: "Пусть этот маленький фильм\nподарит тебе большую улыбку.\nТы мой самый любимый человек.",
  },
  {
    id: "cinema" as const,
    title: "Наше кино",
    background: "#293630",
    ink: "#f5eee1",
    accent: "#c8b48e",
    mat: "#35433b",
    greeting: "В главной роли:\nмоя мама",
    wish: "Самые счастливые моменты\nмоей жизни случаются рядом с тобой.\nСпасибо, что ты есть.",
  },
  {
    id: "garden" as const,
    title: "Нежность в движении",
    background: "#edf0e6",
    ink: "#4f5b43",
    accent: "#9a9c77",
    mat: "#e4e8dc",
    greeting: "Маме.\nОт всего сердца.",
    wish: "С тобой так легко быть счастливым.\nЖелаю тебе здоровья, спокойствия\nи добрых новостей каждый день.",
  },
];

export const initialVideoSettings: VideoSettings = {
  format: "portrait",
  style: "letter",
  includeAudio: true,
  greeting: videoStyles[0].greeting,
  wish: videoStyles[0].wish,
  signature: "С любовью, твой ребёнок",
};

export function getVideoFormat(id: VideoFormatId) {
  return videoFormats.find((format) => format.id === id) || videoFormats[0];
}
export function getVideoStyle(id: VideoStyleId) {
  return videoStyles.find((style) => style.id === id) || videoStyles[0];
}
export function suggestVideoFormat(
  width: number,
  height: number,
): VideoFormatId {
  const ratio = width / height;
  return ratio > 1.3 ? "landscape" : ratio < 0.8 ? "portrait" : "square";
}
export function formatTime(value: number) {
  const seconds = Math.max(0, Math.floor(Number.isFinite(value) ? value : 0));
  return `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
}

export function containRectangle(
  sourceWidth: number,
  sourceHeight: number,
  box: Rectangle,
): Rectangle {
  const scale = Math.min(
    box.width / Math.max(1, sourceWidth),
    box.height / Math.max(1, sourceHeight),
  );
  const width = sourceWidth * scale;
  const height = sourceHeight * scale;
  return {
    x: box.x + (box.width - width) / 2,
    y: box.y + (box.height - height) / 2,
    width,
    height,
  };
}

function waitForMedia(
  video: HTMLVideoElement,
  event: "loadedmetadata" | "loadeddata" | "seeked",
  signal?: AbortSignal,
  timeout = 15000,
) {
  return new Promise<void>((resolve, reject) => {
    const cleanup = () => {
      clearTimeout(timer);
      video.removeEventListener(event, ready);
      video.removeEventListener("error", failed);
      signal?.removeEventListener("abort", aborted);
    };
    const ready = () => {
      cleanup();
      resolve();
    };
    const failed = () => {
      cleanup();
      reject(
        new Error(
          "Этот ролик не воспроизводится в браузере. Попробуй MP4 с кодеком H.264 или WebM. MOV поддерживается не на всех устройствах.",
        ),
      );
    };
    const aborted = () => {
      cleanup();
      reject(new DOMException("Отменено", "AbortError"));
    };
    const timer = window.setTimeout(() => {
      cleanup();
      reject(
        new Error(
          "Не удалось прочитать видео. Попробуй другой файл или ролик поменьше.",
        ),
      );
    }, timeout);
    video.addEventListener(event, ready, { once: true });
    video.addEventListener("error", failed, { once: true });
    signal?.addEventListener("abort", aborted, { once: true });
    if (signal?.aborted) aborted();
  });
}

export async function readVideo(file: File): Promise<VideoClip> {
  if (
    !/\.(mp4|m4v|webm|mov)$/i.test(file.name) &&
    !["video/mp4", "video/webm", "video/quicktime", "video/x-m4v"].includes(
      file.type,
    )
  ) {
    throw new Error(
      "Выбери видео MP4, WebM или MOV. Фотографии добавляются в разделе «Плакат А4».",
    );
  }
  if (file.size > MAX_VIDEO_BYTES)
    throw new Error(
      "Видео больше 100 МБ. Выбери короткий ролик или уменьши размер файла.",
    );
  const url = URL.createObjectURL(file);
  const video = document.createElement("video");
  video.preload = "auto";
  video.muted = true;
  video.playsInline = true;
  try {
    const metadata = waitForMedia(video, "loadedmetadata");
    video.src = url;
    video.load();
    await metadata;
    if (!Number.isFinite(video.duration)) {
      const end = waitForMedia(video, "seeked", undefined, 5000);
      video.currentTime = 1e10;
      await end;
    }
    const duration = Number.isFinite(video.duration)
      ? video.duration
      : video.currentTime;
    if (
      !Number.isFinite(duration) ||
      duration <= 0 ||
      !video.videoWidth ||
      !video.videoHeight
    )
      throw new Error(
        "Не удалось прочитать длительность или изображение видео. Попробуй обычный файл MP4.",
      );
    if (duration < 0.5)
      throw new Error(
        "Ролик слишком короткий. Выбери видео длительностью хотя бы полсекунды.",
      );
    if (duration > MAX_VIDEO_SECONDS)
      throw new Error(
        "Ролик длиннее 3 минут. Выбери короткое поздравление: в открытку можно включить фрагмент до 60 секунд.",
      );
    return {
      file,
      url,
      name: file.name,
      duration,
      width: video.videoWidth,
      height: video.videoHeight,
    };
  } catch (error) {
    URL.revokeObjectURL(url);
    throw error;
  } finally {
    video.pause();
    video.removeAttribute("src");
    video.load();
  }
}

export async function seekVideo(
  video: HTMLVideoElement,
  time: number,
  signal?: AbortSignal,
) {
  if (signal?.aborted) throw new DOMException("Отменено", "AbortError");
  if (video.readyState < 1) await waitForMedia(video, "loadedmetadata", signal);
  if (Math.abs(video.currentTime - time) > 0.025) {
    const sought = waitForMedia(video, "seeked", signal);
    video.currentTime = Math.max(0, time);
    await sought;
  }
  if (video.readyState < 2) await waitForMedia(video, "loadeddata", signal);
}

export function recordingFormat() {
  if (
    typeof MediaRecorder === "undefined" ||
    typeof HTMLCanvasElement === "undefined" ||
    !HTMLCanvasElement.prototype.captureStream
  )
    return null;
  const mime = [
    "video/mp4;codecs=avc1.42E01E,mp4a.40.2",
    "video/webm;codecs=vp8,opus",
    "video/webm;codecs=vp9,opus",
    "video/webm",
    "video/mp4",
  ].find((type) => MediaRecorder.isTypeSupported(type));
  return mime
    ? { mime, extension: mime.includes("mp4") ? "mp4" : "webm" }
    : null;
}

export function createAudioBridge(video: HTMLVideoElement): AudioBridge {
  const context = new AudioContext();
  const source = context.createMediaElementSource(video);
  const destination = context.createMediaStreamDestination();
  source.connect(destination);
  source.connect(context.destination);
  return { context, source, destination };
}

export function videoGeometry(format: VideoFormatId) {
  if (format === "landscape")
    return {
      media: { x: 38, y: 88, width: 772, height: 544 },
      greeting: { x: 866, y: 135, width: 350, height: 155 },
      wish: { x: 870, y: 325, width: 342, height: 158 },
      signature: { x: 870, y: 591, width: 342, height: 42 },
      love: { x: 870, y: 528, width: 342, height: 34 },
      eyebrow: { x: 870, y: 72, width: 342, height: 24 },
    };
  if (format === "square")
    return {
      media: { x: 54, y: 218, width: 972, height: 566 },
      greeting: { x: 90, y: 84, width: 900, height: 108 },
      wish: { x: 103, y: 807, width: 874, height: 107 },
      signature: { x: 105, y: 1004, width: 870, height: 35 },
      love: { x: 100, y: 947, width: 880, height: 34 },
      eyebrow: { x: 90, y: 35, width: 900, height: 24 },
    };
  return {
    media: { x: 42, y: 205, width: 636, height: 766 },
    greeting: { x: 52, y: 80, width: 616, height: 104 },
    wish: { x: 72, y: 998, width: 576, height: 112 },
    signature: { x: 70, y: 1199, width: 580, height: 37 },
    love: { x: 70, y: 1145, width: 580, height: 32 },
    eyebrow: { x: 60, y: 32, width: 600, height: 24 },
  };
}

function wrapText(
  context: CanvasRenderingContext2D,
  text: string,
  width: number,
) {
  const lines: string[] = [];
  for (const paragraph of text.split("\n")) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      const candidate = line ? `${line} ${word}` : word;
      if (context.measureText(candidate).width <= width) {
        line = candidate;
        continue;
      }
      if (line) lines.push(line);
      line = "";
      for (const char of word) {
        if (context.measureText(line + char).width > width && line) {
          lines.push(line);
          line = char;
        } else line += char;
      }
    }
    lines.push(line);
  }
  return lines;
}

function drawFittedText(
  context: CanvasRenderingContext2D,
  text: string,
  rect: Rectangle,
  initialSize: number,
  options: {
    italic?: boolean;
    family?: string;
    align?: "left" | "center";
    lineHeight?: number;
  } = {},
) {
  context.save();
  context.beginPath();
  context.rect(rect.x, rect.y, rect.width, rect.height);
  context.clip();
  let size = initialSize;
  const lineFactor = options.lineHeight || 1.35;
  let lines: string[] = [];
  while (size >= 8) {
    context.font = `${options.italic ? "italic " : ""}400 ${size}px ${options.family || "Lora"}`;
    lines = wrapText(context, text, rect.width);
    if (lines.length * size * lineFactor <= rect.height) break;
    size -= 0.5;
  }
  context.textAlign = options.align || "center";
  context.textBaseline = "middle";
  const lineHeight = size * lineFactor;
  const y =
    rect.y + (rect.height - lines.length * lineHeight) / 2 + lineHeight / 2;
  const x = options.align === "left" ? rect.x : rect.x + rect.width / 2;
  lines.forEach((line, index) =>
    context.fillText(line, x, y + index * lineHeight),
  );
  context.restore();
}

export function createVideoBackdrop(settings: VideoSettings) {
  const format = getVideoFormat(settings.format);
  const style = getVideoStyle(settings.style);
  const geometry = videoGeometry(settings.format);
  const canvas = document.createElement("canvas");
  canvas.width = format.width;
  canvas.height = format.height;
  const context = canvas.getContext("2d");
  if (!context)
    throw new Error("Браузер не поддерживает создание видеооткрытки.");
  context.fillStyle = style.background;
  context.fillRect(0, 0, format.width, format.height);
  context.strokeStyle = style.accent;
  context.lineWidth = 1.2;
  context.globalAlpha = 0.55;
  context.strokeRect(21, 21, format.width - 42, format.height - 42);
  context.globalAlpha = 1;
  context.fillStyle = style.mat;
  context.fillRect(
    geometry.media.x,
    geometry.media.y,
    geometry.media.width,
    geometry.media.height,
  );
  context.strokeStyle = style.accent;
  context.globalAlpha = 0.5;
  context.strokeRect(
    geometry.media.x - 6,
    geometry.media.y - 6,
    geometry.media.width + 12,
    geometry.media.height + 12,
  );
  context.globalAlpha = 1;
  if (settings.style === "garden") {
    context.strokeStyle = style.accent;
    context.lineWidth = 1.3;
    context.globalAlpha = 0.55;
    for (let side = 0; side < 2; side++) {
      const x = side ? format.width - 12 : 12;
      context.beginPath();
      context.moveTo(x, format.height * 0.3);
      context.bezierCurveTo(
        x + (side ? -8 : 8),
        format.height * 0.4,
        x - (side ? -8 : 8),
        format.height * 0.6,
        x,
        format.height * 0.7,
      );
      context.stroke();
      for (let i = 0; i < 8; i++) {
        context.beginPath();
        context.ellipse(
          x,
          format.height * (0.32 + i * 0.047),
          5,
          13,
          side ? -0.7 : 0.7,
          0,
          Math.PI * 2,
        );
        context.stroke();
      }
    }
    context.globalAlpha = 1;
  }
  context.fillStyle = style.accent;
  drawFittedText(context, "С  Д Н Ё М  М А Т Е Р И", geometry.eyebrow, 14, {
    family: "Manrope",
    align: settings.format === "landscape" ? "left" : "center",
  });
  context.fillStyle = style.ink;
  const align = settings.format === "landscape" ? "left" : "center";
  drawFittedText(
    context,
    settings.greeting.trim() || style.greeting,
    geometry.greeting,
    settings.format === "square"
      ? 57
      : settings.format === "landscape"
        ? 44
        : 49,
    { italic: settings.style === "letter", align, lineHeight: 1.12 },
  );
  drawFittedText(
    context,
    settings.wish,
    geometry.wish,
    settings.format === "square" ? 29 : 24,
    { align, lineHeight: 1.45 },
  );
  drawFittedText(context, "Я тебя люблю", geometry.love, 25, {
    italic: true,
    align,
  });
  drawFittedText(
    context,
    settings.signature,
    geometry.signature,
    settings.format === "square" ? 22 : 20,
    { italic: true, align },
  );
  return canvas;
}

export function drawVideoFrame(
  canvas: HTMLCanvasElement,
  backdrop: HTMLCanvasElement,
  source: HTMLVideoElement | HTMLImageElement | null,
  settings: VideoSettings,
) {
  const context = canvas.getContext("2d");
  if (!context) return;
  if (canvas.width !== backdrop.width || canvas.height !== backdrop.height) {
    canvas.width = backdrop.width;
    canvas.height = backdrop.height;
  }
  context.drawImage(backdrop, 0, 0);
  if (!source) return;
  const width =
    source instanceof HTMLVideoElement
      ? source.videoWidth
      : source.naturalWidth;
  const height =
    source instanceof HTMLVideoElement
      ? source.videoHeight
      : source.naturalHeight;
  if (
    !width ||
    !height ||
    (source instanceof HTMLVideoElement && source.readyState < 2)
  )
    return;
  const rect = containRectangle(
    width,
    height,
    videoGeometry(settings.format).media,
  );
  // Five-argument drawImage preserves the entire source; no source crop is ever used.
  context.drawImage(source, rect.x, rect.y, rect.width, rect.height);
}

export async function recordVideoGreeting(options: {
  canvas: HTMLCanvasElement;
  video: HTMLVideoElement;
  settings: VideoSettings;
  start: number;
  end: number;
  audio?: MediaStream;
  signal: AbortSignal;
  onProgress: (value: number) => void;
}) {
  const { canvas, video, settings, start, end, audio, signal, onProgress } =
    options;
  const format = recordingFormat();
  if (!format)
    throw new Error(
      "Этот браузер не поддерживает сохранение видео. Открой мастерскую в свежем Chrome, Edge, Firefox или Safari.",
    );
  await document.fonts.ready;
  if (
    !Number.isFinite(start) ||
    !Number.isFinite(end) ||
    start < 0 ||
    end <= start ||
    end - start > MAX_CLIP_SECONDS + 0.05
  )
    throw new Error("Выбери фрагмент длительностью до 60 секунд.");
  if (document.hidden)
    throw new Error(
      "Вернись во вкладку мастерской и попробуй сохранить видео ещё раз.",
    );
  video.pause();
  video.playbackRate = 1;
  await seekVideo(video, start, signal);
  const backdrop = createVideoBackdrop(settings);
  drawVideoFrame(canvas, backdrop, video, settings);
  const stream = canvas.captureStream(30);
  if (settings.includeAudio && audio)
    audio.getAudioTracks().forEach((track) => stream.addTrack(track.clone()));
  const chunks: BlobPart[] = [];
  let recorder: MediaRecorder;
  try {
    recorder = new MediaRecorder(stream, {
      mimeType: format.mime,
      videoBitsPerSecond: 4_000_000,
      audioBitsPerSecond: 128_000,
    });
  } catch {
    stream.getTracks().forEach((track) => track.stop());
    throw new Error(
      "Не удалось запустить запись в этом браузере. Попробуй свежий Chrome, Firefox или Safari.",
    );
  }
  let recordingStarted = 0;
  let failure: Error | DOMException | null = null;
  let frame = 0;
  let timeout = 0;
  let stopping = false;
  return new Promise<{ blob: Blob; extension: string }>((resolve, reject) => {
    const cleanup = () => {
      cancelAnimationFrame(frame);
      clearTimeout(timeout);
      video.removeEventListener("ended", finish);
      video.removeEventListener("error", mediaError);
      signal.removeEventListener("abort", abort);
      document.removeEventListener("visibilitychange", visibility);
      stream.getTracks().forEach((track) => track.stop());
      video.pause();
    };
    const finish = () => {
      if (stopping) return;
      stopping = true;
      video.pause();
      cancelAnimationFrame(frame);
      if (recorder.state !== "inactive") recorder.stop();
      else {
        cleanup();
        reject(failure || new Error("Не удалось записать видео."));
      }
    };
    const abort = () => {
      failure = new DOMException("Отменено", "AbortError");
      finish();
    };
    const mediaError = () => {
      failure = new Error(
        "Воспроизведение ролика прервалось. Попробуй другой файл или экспорт без звука.",
      );
      finish();
    };
    const visibility = () => {
      if (document.hidden) {
        failure = new Error(
          "Сохранение остановлено при переключении вкладки. Повтори его и оставь мастерскую открытой до конца.",
        );
        finish();
      }
    };
    recorder.ondataavailable = (event) => {
      if (event.data.size) chunks.push(event.data);
    };
    recorder.onerror = () => {
      failure = new Error(
        "Браузеру не удалось сохранить видео. Попробуй более короткий фрагмент или другой браузер.",
      );
      finish();
    };
    recorder.onstop = async () => {
      const duration = Math.max(100, performance.now() - recordingStarted);
      cleanup();
      if (failure) {
        reject(failure);
        return;
      }
      try {
        let blob = new Blob(chunks, { type: recorder.mimeType || format.mime });
        if (blob.size < 1000)
          throw new Error(
            "Получился пустой файл. Попробуй сохранить ролик ещё раз.",
          );
        if (format.extension === "webm") {
          const { fixWebmDuration } = await import("@fix-webm-duration/fix");
          blob = await fixWebmDuration(blob, duration, { logger: false });
        }
        onProgress(1);
        resolve({ blob, extension: format.extension });
      } catch (error) {
        reject(error);
      }
    };
    const draw = () => {
      if (stopping) return;
      drawVideoFrame(canvas, backdrop, video, settings);
      onProgress(
        Math.min(1, Math.max(0, (video.currentTime - start) / (end - start))),
      );
      if (video.currentTime >= end - 0.02 || video.ended) {
        finish();
        return;
      }
      frame = requestAnimationFrame(draw);
    };
    video.addEventListener("ended", finish, { once: true });
    video.addEventListener("error", mediaError, { once: true });
    signal.addEventListener("abort", abort, { once: true });
    document.addEventListener("visibilitychange", visibility);
    if (signal.aborted) {
      failure = new DOMException("Отменено", "AbortError");
      cleanup();
      reject(failure);
      return;
    }
    recordingStarted = performance.now();
    recorder.start(200);
    timeout = window.setTimeout(
      () => {
        failure = new Error(
          "Видео слишком долго загружается. Попробуй более короткий фрагмент.",
        );
        finish();
      },
      (end - start) * 1000 + 15000,
    );
    void video
      .play()
      .then(() => {
        frame = requestAnimationFrame(draw);
      })
      .catch((error: unknown) => {
        failure =
          error instanceof Error
            ? error
            : new Error("Не удалось запустить видео.");
        finish();
      });
  });
}

export function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 60000);
}
