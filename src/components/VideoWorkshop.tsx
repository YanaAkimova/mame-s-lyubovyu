import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  ArrowRight,
  Check,
  Download,
  Film,
  ImagePlus,
  LoaderCircle,
  LockKeyhole,
  Monitor,
  Pause,
  Play,
  Replace,
  ShieldCheck,
  Shuffle,
  Smartphone,
  Square,
  Trash2,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import { templates } from "../data";
import {
  createAudioBridge,
  createVideoBackdrop,
  downloadBlob,
  drawVideoFrame,
  formatTime,
  getVideoFormat,
  initialVideoSettings,
  MAX_CLIP_SECONDS,
  readVideo,
  recordingFormat,
  recordVideoGreeting,
  seekVideo,
  suggestVideoFormat,
  videoFormats,
  videoStyles,
  type AudioBridge,
  type VideoClip,
  type VideoFormatId,
  type VideoSettings,
  type VideoText,
} from "../video";

interface Props {
  active: boolean;
  sourceText: VideoText;
  onBusyChange: (busy: boolean) => void;
  onNotify: (text: string, error?: boolean) => void;
}

export default function VideoWorkshop({
  active,
  sourceText,
  onBusyChange,
  onNotify,
}: Props) {
  const [settings, setSettings] = useState<VideoSettings>(initialVideoSettings);
  const [clip, setClip] = useState<VideoClip | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragging, setDragging] = useState(false);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(false);
  const [start, setStart] = useState(0);
  const [end, setEnd] = useState(0);
  const [currentTime, setCurrentTime] = useState(0);
  const [exporting, setExporting] = useState(false);
  const [progress, setProgress] = useState(0);
  const [fontReady, setFontReady] = useState(false);
  const [placeholderReady, setPlaceholderReady] = useState(false);
  const [customText, setCustomText] = useState(false);
  const [wishIndex, setWishIndex] = useState(0);
  const input = useRef<HTMLInputElement>(null);
  const video = useRef<HTMLVideoElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const placeholder = useRef<HTMLImageElement | null>(null);
  const audio = useRef<AudioBridge | null>(null);
  const controller = useRef<AbortController | null>(null);
  const formatTouched = useRef(false);
  const uploadLock = useRef(false);
  const exportLock = useRef(false);
  const format = getVideoFormat(settings.format);
  const recorderFormat = useMemo(recordingFormat, []);
  const backdrop = useMemo(
    () => createVideoBackdrop(settings),
    [settings, fontReady],
  );

  useEffect(() => {
    let live = true;
    setPlaceholderReady(false);
    void document.fonts.ready.then(() => {
      if (live) setFontReady(true);
    });
    const image = new Image();
    image.src =
      settings.format === "portrait"
        ? `${import.meta.env.BASE_URL}images/mother-hug.jpg`
        : `${import.meta.env.BASE_URL}images/mother-together.jpg`;
    void image
      .decode()
      .then(() => {
        if (live) {
          placeholder.current = image;
          setPlaceholderReady(true);
        }
      })
      .catch(() => undefined);
    return () => {
      live = false;
    };
  }, [settings.format]);

  useEffect(() => {
    if (!clip) return;
    return () => URL.revokeObjectURL(clip.url);
  }, [clip]);

  useEffect(
    () => () => {
      controller.current?.abort();
      if (audio.current) {
        audio.current.source.disconnect();
        audio.current.destination.stream
          .getTracks()
          .forEach((track) => track.stop());
        void audio.current.context.close();
      }
    },
    [],
  );

  useEffect(() => {
    if (!active) {
      video.current?.pause();
      setPlaying(false);
    }
  }, [active]);

  useEffect(() => {
    if (!exporting) return;
    const warn = (event: BeforeUnloadEvent) => {
      event.preventDefault();
      event.returnValue = "";
    };
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [exporting]);

  const render = useCallback(() => {
    if (!canvas.current) return;
    drawVideoFrame(
      canvas.current,
      backdrop,
      clip ? video.current : placeholder.current,
      settings,
    );
  }, [backdrop, clip, settings, placeholderReady]);

  useEffect(() => {
    if (exporting) return;
    render();
    if (!active || !playing) return;
    let frame = 0;
    const tick = () => {
      render();
      frame = requestAnimationFrame(tick);
    };
    frame = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frame);
  }, [active, exporting, playing, render]);

  async function upload(files: FileList | File[]) {
    const file = Array.from(files)[0];
    if (!file || uploadLock.current || exportLock.current) return;
    uploadLock.current = true;
    setUploading(true);
    try {
      const next = await readVideo(file);
      video.current?.pause();
      setReady(false);
      setClip(next);
      setStart(0);
      setEnd(Math.min(next.duration, MAX_CLIP_SECONDS));
      setCurrentTime(0);
      if (!formatTouched.current)
        setSettings((previous) => ({
          ...previous,
          format: suggestVideoFormat(next.width, next.height),
        }));
      onNotify(
        next.duration > MAX_CLIP_SECONDS
          ? "Видео добавлено. Выбери фрагмент до 60 секунд для подарка."
          : "Видео добавлено. Кадр сохранён целиком, без обрезки.",
      );
      if (files.length > 1)
        onNotify(
          "Добавлен первый ролик. В одной видеооткрытке используется одно видео.",
        );
    } catch (error) {
      onNotify(
        error instanceof Error
          ? error.message
          : "Не удалось открыть видео. Попробуй другой файл.",
        true,
      );
    } finally {
      setUploading(false);
      uploadLock.current = false;
      if (input.current) input.current.value = "";
    }
  }

  function removeVideo() {
    if (exporting) return;
    video.current?.pause();
    video.current?.removeAttribute("src");
    video.current?.load();
    setClip(null);
    setReady(false);
    setPlaying(false);
    setStart(0);
    setEnd(0);
    setCurrentTime(0);
  }

  function chooseFormat(id: VideoFormatId) {
    formatTouched.current = true;
    setSettings((previous) => ({ ...previous, format: id }));
  }

  async function togglePlayback() {
    if (!video.current || !clip || !ready || exporting) return;
    if (!video.current.paused) {
      video.current.pause();
      return;
    }
    try {
      if (audio.current?.context.state === "suspended")
        await audio.current.context.resume();
      if (
        video.current.currentTime < start ||
        video.current.currentTime >= end - 0.03
      )
        await seekVideo(video.current, start);
      await video.current.play();
    } catch {
      onNotify(
        "Не получилось запустить ролик. Попробуй нажать воспроизведение ещё раз.",
        true,
      );
    }
  }

  function editRange(which: "start" | "end", value: string) {
    if (!clip) return;
    video.current?.pause();
    const number = Number(value);
    if (!Number.isFinite(number)) return;
    if (which === "start") {
      const next = Math.max(0, Math.min(number, clip.duration - 0.2));
      setStart(next);
      setEnd(
        end <= next
          ? Math.min(clip.duration, next + MAX_CLIP_SECONDS)
          : Math.min(end, next + MAX_CLIP_SECONDS),
      );
      if (video.current)
        void seekVideo(video.current, next)
          .then(render)
          .catch(() => undefined);
    } else {
      setEnd(
        Math.max(
          start + 0.2,
          Math.min(number, clip.duration, start + MAX_CLIP_SECONDS),
        ),
      );
    }
  }

  async function saveVideo() {
    if (
      !clip ||
      !video.current ||
      !canvas.current ||
      !ready ||
      exportLock.current
    )
      return;
    exportLock.current = true;
    const abort = new AbortController();
    controller.current = abort;
    setExporting(true);
    setProgress(0);
    onBusyChange(true);
    video.current.pause();
    try {
      if (settings.includeAudio) {
        if (!audio.current) audio.current = createAudioBridge(video.current);
        await audio.current.context.resume();
      }
      const result = await recordVideoGreeting({
        canvas: canvas.current,
        video: video.current,
        settings: { ...settings },
        start,
        end,
        audio: settings.includeAudio
          ? audio.current?.destination.stream
          : undefined,
        signal: abort.signal,
        onProgress: (value) =>
          setProgress((previous) =>
            value === 1 || value - previous >= 0.01 ? value : previous,
          ),
      });
      if (abort.signal.aborted)
        throw new DOMException("Отменено", "AbortError");
      downloadBlob(
        result.blob,
        `mame-video-${format.ratio.replace(":", "x")}.${result.extension}`,
      );
      onNotify(
        `Видеооткрытка готова! Файл ${result.extension.toUpperCase()} можно отправить маме.`,
      );
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError")
        onNotify(
          "Сохранение отменено. Твой ролик и настройки остались на месте.",
        );
      else
        onNotify(
          error instanceof Error
            ? error.message
            : "Не получилось сохранить видео. Попробуй короткий фрагмент без звука.",
          true,
        );
    } finally {
      exportLock.current = false;
      setExporting(false);
      onBusyChange(false);
      setPlaying(false);
      controller.current = null;
      if (video.current)
        void seekVideo(video.current, start)
          .then(render)
          .catch(() => undefined);
    }
  }

  function editText(changes: Partial<VideoText>) {
    setCustomText(true);
    setSettings((previous) => ({ ...previous, ...changes }));
  }

  return (
    <div
      className="video-workshop workshop"
      aria-label="Редактор видеооткрытки"
    >
      <section className="video-controls editor-panel">
        <div className="step-heading">
          <div>
            <h2>Подарок, который оживает</h2>
            <p>Ваш голос. Ваши улыбки. Мамин счастливый день.</p>
          </div>
          <Film size={22} strokeWidth={1.3} className="video-heading-icon" />
        </div>
        <fieldset disabled={exporting} className="video-fields">
          <div className="video-section-heading">
            <span>01</span>
            <h3>Добавь свой ролик</h3>
          </div>
          <input
            ref={input}
            type="file"
            className="sr-only"
            accept="video/mp4,video/webm,video/quicktime,video/x-m4v,.mp4,.webm,.mov,.m4v"
            aria-label="Загрузить видео для мамы"
            onChange={(event) => {
              if (event.target.files) void upload(event.target.files);
            }}
          />
          {!clip ? (
            <button
              className={`upload-area video-upload ${dragging ? "is-dragging" : ""}`}
              disabled={uploading}
              onClick={() => input.current?.click()}
              onDragOver={(event) => {
                event.preventDefault();
                setDragging(true);
              }}
              onDragLeave={() => setDragging(false)}
              onDrop={(event) => {
                event.preventDefault();
                setDragging(false);
                void upload(event.dataTransfer.files);
              }}
            >
              {uploading ? (
                <LoaderCircle className="spin" size={30} />
              ) : (
                <Film size={31} strokeWidth={1.3} />
              )}
              <strong>
                {uploading ? "Знакомимся с твоим видео..." : "Выбрать видео"}
              </strong>
              <span>или перетащи ролик сюда</span>
              <small>MP4, WebM, MOV* · до 100 МБ · до 3 минут</small>
            </button>
          ) : (
            <div className="video-file">
              <div className="video-file-icon">
                <Film size={25} strokeWidth={1.3} />
              </div>
              <div className="video-file-info">
                <strong title={clip.name}>{clip.name}</strong>
                <span>
                  {formatTime(clip.duration)} · {clip.width} × {clip.height} ·{" "}
                  {(clip.file.size / 1024 / 1024).toFixed(1)} МБ
                </span>
              </div>
              <button
                className="icon-button"
                aria-label="Заменить видео"
                title="Заменить видео"
                onClick={() => input.current?.click()}
                disabled={uploading}
              >
                {uploading ? (
                  <LoaderCircle size={18} className="spin" />
                ) : (
                  <Replace size={18} />
                )}
              </button>
              <button
                className="icon-button"
                aria-label="Удалить видео"
                onClick={removeVideo}
              >
                <Trash2 size={17} />
              </button>
            </div>
          )}
          <p className="video-file-help">
            * MOV откроется, если его кодек поддерживает браузер. Надёжнее всего
            MP4 (H.264). Фото и видео никуда не отправляются.
          </p>
          {clip && (
            <div className="video-trim">
              <div className="small-section-heading">
                <h3>Какой момент подарим?</h3>
                <span>
                  {(end - start).toFixed(1)} сек. из {clip.duration.toFixed(1)}
                </span>
              </div>
              <div className="video-trim-inputs">
                <label className="field-label">
                  Начало, сек.
                  <input
                    type="number"
                    step="0.01"
                    min="0"
                    max={Math.max(0, clip.duration - 0.2)}
                    value={Number(start.toFixed(2))}
                    onChange={(event) => editRange("start", event.target.value)}
                  />
                </label>
                <label className="field-label">
                  Конец, сек.
                  <input
                    type="number"
                    step="0.01"
                    min={start + 0.2}
                    max={Math.min(clip.duration, start + MAX_CLIP_SECONDS)}
                    value={Number(end.toFixed(2))}
                    onChange={(event) => editRange("end", event.target.value)}
                  />
                </label>
              </div>
              <p className="fit-hint">
                В открытку войдёт выбранный фрагмент до 60 секунд.
              </p>
            </div>
          )}

          <div className="video-section-heading">
            <span>02</span>
            <h3>Выбери формат подарка</h3>
          </div>
          <div
            className="video-format-options"
            role="radiogroup"
            aria-label="Формат видеооткрытки"
          >
            {videoFormats.map((item) => (
              <button
                key={item.id}
                role="radio"
                aria-checked={settings.format === item.id}
                className={settings.format === item.id ? "selected" : ""}
                onClick={() => chooseFormat(item.id)}
              >
                {item.id === "portrait" ? (
                  <Smartphone size={26} strokeWidth={1.2} />
                ) : item.id === "square" ? (
                  <Square size={25} strokeWidth={1.2} />
                ) : (
                  <Monitor size={29} strokeWidth={1.2} />
                )}
                <strong>{item.ratio}</strong>
                <span>{item.detail}</span>
                {settings.format === item.id && (
                  <Check className="format-check" size={12} />
                )}
              </button>
            ))}
          </div>
          {clip && (
            <button
              className="text-button video-auto-format"
              onClick={() =>
                chooseFormat(suggestVideoFormat(clip.width, clip.height))
              }
            >
              Подобрать формат к ролику <ArrowRight size={13} />
            </button>
          )}
          <div className="video-theme-options" aria-label="Стиль видеооткрытки">
            {videoStyles.map((style) => (
              <button
                key={style.id}
                className={settings.style === style.id ? "selected" : ""}
                aria-pressed={settings.style === style.id}
                onClick={() =>
                  setSettings((previous) => ({
                    ...previous,
                    style: style.id,
                    ...(!customText
                      ? { greeting: style.greeting, wish: style.wish }
                      : {}),
                  }))
                }
              >
                <span
                  style={{
                    backgroundColor: style.background,
                    borderColor: style.accent,
                  }}
                />
                {style.title}
              </button>
            ))}
          </div>
          <div className="video-safety">
            <ShieldCheck size={17} strokeWidth={1.4} />
            <p>
              Видео всегда целиком. Без обрезки, растягивания и надписей поверх
              лиц. Свободное место становится аккуратным паспарту.
            </p>
          </div>

          <div className="video-section-heading">
            <span>03</span>
            <h3>Добавь тёплые слова</h3>
          </div>
          <div className="text-fields">
            <label className="field-label">
              Заголовок видео <span>{settings.greeting.length}/70</span>
              <textarea
                rows={2}
                maxLength={70}
                value={settings.greeting}
                onChange={(event) => editText({ greeting: event.target.value })}
              />
            </label>
            <label className="field-label">
              Пожелание в видео <span>{settings.wish.length}/220</span>
              <textarea
                rows={3}
                maxLength={220}
                value={settings.wish}
                onChange={(event) => editText({ wish: event.target.value })}
              />
            </label>
            <label className="field-label">
              Подпись в видео <span>{settings.signature.length}/48</span>
              <input
                maxLength={48}
                value={settings.signature}
                onChange={(event) =>
                  editText({ signature: event.target.value })
                }
              />
            </label>
          </div>
          <div className="video-text-actions">
            <button
              className="text-button"
              onClick={() => {
                const list = templates.filter((template) => template.isNew);
                editText({ wish: list[wishIndex % list.length].wish });
                setWishIndex(wishIndex + 1);
              }}
            >
              <Shuffle size={13} /> Другое пожелание
            </button>
            <button
              className="text-button"
              onClick={() => {
                editText(sourceText);
                onNotify("Слова с плаката перенесены в видеооткрытку.");
              }}
            >
              Взять слова с плаката <ArrowRight size={13} />
            </button>
          </div>
          <label className="checkbox-label video-audio-setting">
            <input
              type="checkbox"
              checked={settings.includeAudio}
              onChange={(event) =>
                setSettings((previous) => ({
                  ...previous,
                  includeAudio: event.target.checked,
                }))
              }
            />{" "}
            Сохранить звук из ролика
          </label>
          <p className="video-file-help">
            Микрофон не включается. Используется только звук уже загруженного
            видео.
          </p>
        </fieldset>
      </section>

      <aside
        className="preview-column video-preview-column"
        aria-label="Предпросмотр видеооткрытки"
      >
        <div className="preview-board video-preview-board">
          <div className="preview-toolbar">
            <span>
              <span className="live-dot" /> Твоя живая открытка
            </span>
            <span className="paper-format">
              {format.ratio}
              <span>
                {format.width} × {format.height}
              </span>
            </span>
          </div>
          <div className={`video-stage video-stage-${settings.format}`}>
            <canvas
              ref={canvas}
              width={format.width}
              height={format.height}
              className="video-canvas"
              role="img"
              aria-label={`Видеооткрытка ${format.ratio}: ${settings.greeting}`}
            />
            {!clip && (
              <button
                className="video-placeholder-action"
                onClick={() => input.current?.click()}
                disabled={uploading}
              >
                <ImagePlus size={16} /> Здесь будет твоё видео
              </button>
            )}
          </div>
          <div className="video-player">
            <button
              className="video-play"
              aria-label={playing ? "Пауза видео" : "Воспроизвести видео"}
              disabled={!clip || !ready || exporting}
              onClick={() => void togglePlayback()}
            >
              {playing ? (
                <Pause size={18} fill="currentColor" />
              ) : (
                <Play size={18} fill="currentColor" />
              )}
            </button>
            <span className="video-time">
              {formatTime(Math.max(0, currentTime - start))}
            </span>
            <input
              type="range"
              aria-label="Позиция в видео"
              min={start}
              max={end || 1}
              step="0.01"
              value={Math.max(start, Math.min(currentTime, end || 1))}
              disabled={!clip || !ready || exporting}
              onChange={(event) => {
                const element = video.current;
                if (!element) return;
                element.pause();
                setCurrentTime(Number(event.target.value));
                void seekVideo(element, Number(event.target.value))
                  .then(render)
                  .catch(() => undefined);
              }}
            />
            <span className="video-time">{formatTime(end - start)}</span>
            <button
              className="icon-button"
              aria-label={
                settings.includeAudio
                  ? "Выключить звук видео"
                  : "Включить звук видео"
              }
              disabled={exporting}
              onClick={() =>
                setSettings((previous) => ({
                  ...previous,
                  includeAudio: !previous.includeAudio,
                }))
              }
            >
              {settings.includeAudio ? (
                <Volume2 size={18} />
              ) : (
                <VolumeX size={18} />
              )}
            </button>
          </div>
        </div>
        <p className="preview-caption">
          <ShieldCheck size={13} />{" "}
          {clip
            ? "Все края исходного кадра сохранены"
            : "Пока это фото-пример. Добавь свой ролик."}
        </p>
        {exporting ? (
          <div className="video-export-progress" role="status">
            <div>
              <strong>Сохраняем твой подарок</strong>
              <span>{Math.round(progress * 100)}%</span>
            </div>
            <progress max="1" value={progress} aria-label="Сохранение видео" />
            <p>
              Это займёт примерно {Math.ceil(end - start)} сек. Не закрывай и не
              переключай вкладку.
            </p>
            <button
              className="text-button"
              onClick={() => controller.current?.abort()}
            >
              <X size={14} /> Отменить сохранение
            </button>
          </div>
        ) : (
          <>
            <button
              className="primary-button video-download-button"
              disabled={!clip || !ready || !recorderFormat || uploading}
              onClick={() => void saveVideo()}
            >
              <Download size={18} /> Скачать видео
              {recorderFormat
                ? ` · ${recorderFormat.extension.toUpperCase()}`
                : ""}
            </button>
            <p className="print-note">
              {recorderFormat
                ? `Готовый файл ${recorderFormat.extension.toUpperCase()} с оформлением, пожеланием${settings.includeAudio ? " и звуком" : ""}`
                : "Сохранение видео недоступно в этом браузере."}
            </p>
          </>
        )}
        {!recorderFormat && clip && (
          <button
            className="text-button original-video"
            onClick={() => downloadBlob(clip.file, clip.name)}
          >
            Скачать исходный ролик <Download size={13} />
          </button>
        )}
        <div className="video-privacy">
          <LockKeyhole size={16} />
          <p>
            Видео обрабатывается на твоём устройстве и остаётся только в этой
            вкладке. Скачай открытку перед закрытием страницы.
          </p>
        </div>
      </aside>
      <video
        ref={video}
        src={clip?.url}
        className="video-source"
        playsInline
        preload="auto"
        muted={!settings.includeAudio}
        aria-hidden="true"
        tabIndex={-1}
        onLoadedData={() => {
          setReady(true);
          render();
        }}
        onSeeked={render}
        onPlay={() => setPlaying(true)}
        onPause={() => setPlaying(false)}
        onEnded={() => setPlaying(false)}
        onTimeUpdate={(event) => {
          const time = event.currentTarget.currentTime;
          setCurrentTime(time);
          if (!exporting && time >= end - 0.02 && !event.currentTarget.paused)
            event.currentTarget.pause();
        }}
        onError={() => {
          if (clip && !uploading) {
            setReady(false);
            onNotify(
              "Браузер не смог воспроизвести этот ролик. Выбери MP4 (H.264) или WebM.",
              true,
            );
          }
        }}
      />
    </div>
  );
}
