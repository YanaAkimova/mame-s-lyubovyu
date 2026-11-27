import {
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type CSSProperties,
} from "react";
import {
  getDemoPhotos,
  getPalette,
  getTemplate,
  isPhotoCropped,
  type EditorState,
  type Motif,
} from "../data";
import PhotoGesture from "./PhotoGesture";

export const POSTER_WIDTH = 560;
export const POSTER_HEIGHT = 792;

export function DrawnHeart({ className = "" }: { className?: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 64 61"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M32 52C23 45 5 33 7 19C8 5 25 5 32 19C39 3 57 7 57 20C57 34 42 45 32 52Z"
        stroke="currentColor"
        strokeWidth="2.8"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <path
        d="M29 53C18 46 2 32 5 19"
        stroke="currentColor"
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

function BotanicalLine({ right = false }: { right?: boolean }) {
  return (
    <svg
      className={`botanical-line ${right ? "botanical-right" : "botanical-left"}`}
      viewBox="0 0 100 500"
      fill="none"
      aria-hidden="true"
    >
      <path
        d="M48 487C11 350 83 206 54 20"
        stroke="currentColor"
        strokeWidth="1.25"
      />
      {Array.from({ length: 9 }, (_, index) => (
        <g
          key={index}
          transform={`translate(${index % 2 ? 45 : 50} ${460 - index * 48}) scale(${index % 2 ? -1 : 1} 1)`}
        >
          <path
            d="M0 0C-34-9-44-33-35-54C-12-45-2-24 0 0ZM-3-5L-33-48"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          <path
            d="M-23-34L-24-17M-15-24L-15-8"
            stroke="currentColor"
            strokeWidth=".6"
            opacity=".6"
          />
        </g>
      ))}
    </svg>
  );
}

function Decoration({ motif }: { motif: Motif }) {
  return (
    <div className={`poster-decoration decor-${motif}`} aria-hidden="true">
      <div className="poster-keyline" />
      <div className="poster-accent-rule" />
      {["botanical", "arch", "herbarium"].includes(motif) && (
        <>
          <BotanicalLine />
          <BotanicalLine right />
        </>
      )}
      {motif === "deco" && (
        <svg className="deco-ornament" viewBox="0 0 560 792" fill="none">
          <path
            d="M22 112V22H112M448 22H538V112M22 680V770H112M448 770H538V680M32 100V32H100M460 32H528V100M32 692V760H100M460 760H528V692M42 88V42H88M472 42H518V88M42 704V750H88M472 750H518V704"
            stroke="currentColor"
            strokeWidth="1.1"
          />
          <path d="M280 28L285 33L280 38L275 33Z" stroke="currentColor" />
        </svg>
      )}
      {motif === "velvet" && (
        <svg className="velvet-emblem" viewBox="0 0 60 25" fill="none">
          <path
            d="M0 12.5H20L30 2.5L40 12.5H60M20 12.5L30 22.5L40 12.5M30 2.5V22.5"
            stroke="currentColor"
            strokeWidth=".8"
          />
        </svg>
      )}
      {motif === "correspondence" && <div className="letter-seal">М</div>}
      {motif === "moonlight" && (
        <svg className="moon-ornament" viewBox="0 0 80 70" fill="none">
          <path
            d="M48 7C17 8 13 48 44 59C6 61-2 15 27 5C34 3 41 4 48 7Z"
            stroke="currentColor"
            strokeWidth="1"
          />
          <path
            d="M65 19V29M60 24H70M58 46V52M55 49H61"
            stroke="currentColor"
            strokeWidth="1"
          />
        </svg>
      )}
    </div>
  );
}

export function Poster({
  state,
  id,
  className = "",
  interactive = false,
  onPhotoChange,
}: {
  state: EditorState;
  id?: string;
  className?: string;
  /** Включает управление жестами — только в живом предпросмотре. */
  interactive?: boolean;
  onPhotoChange?: (
    photoId: string,
    next: {
      x: number;
      y: number;
      zoom: number;
      fit?: "cover" | "contain";
      cropConfirmed?: boolean;
    },
  ) => void;
}) {
  const posterRef = useRef<HTMLDivElement>(null);
  const template = getTemplate(state.templateId);
  const palette = getPalette(state.paletteId);
  const photoMode = state.photoMode || template.subject;

  useLayoutEffect(() => {
    let active = true;
    const fitText = () => {
      if (!active || !posterRef.current) return;
      // Fit only the text, never the photo: portraits keep their generous size.
      posterRef.current
        .querySelectorAll<HTMLElement>(".poster-text")
        .forEach((box) => {
          const text = box.querySelector<HTMLElement>("span");
          if (!text || !box.clientHeight || !box.clientWidth) return;
          text.style.fontSize = "";
          const original = parseFloat(getComputedStyle(box).fontSize);
          const fits = () =>
            text.scrollHeight <= box.clientHeight + 1 &&
            text.scrollWidth <= box.clientWidth + 1;
          if (fits()) return;
          let low = 7;
          let high = original;
          for (let iteration = 0; iteration < 9; iteration++) {
            const middle = (low + high) / 2;
            text.style.fontSize = `${middle}px`;
            if (fits()) low = middle;
            else high = middle;
          }
          text.style.fontSize = `${Math.floor(low * 10) / 10}px`;
        });
    };
    fitText();
    void document.fonts.ready.then(fitText);
    return () => {
      active = false;
    };
  }, [
    state.greeting,
    state.wish,
    state.signature,
    state.font,
    state.templateId,
  ]);

  let photos = state.photos.length
    ? state.photos
    : getDemoPhotos(template, photoMode);
  if (state.layout === "single") photos = photos.slice(0, 1);
  if (state.layout === "duo") photos = photos.slice(0, 2);
  photos = photos.slice(0, 4);
  const isDark = template.motif === "velvet" || template.motif === "moonlight";
  const style = {
    "--poster-bg": isDark ? palette.deep : palette.background,
    "--poster-ink": isDark ? "#f3ecdf" : palette.ink,
    "--poster-accent": isDark ? "#c9b38a" : palette.accent,
    "--poster-soft": isDark ? "#766b54" : palette.soft,
  } as CSSProperties;

  return (
    <div
      ref={posterRef}
      id={id}
      data-template-id={template.id}
      className={`poster-art motif-${template.motif} font-${state.font} subject-${photoMode} photos-${photos.length} ${className}`}
      style={style}
      aria-label={`Плакат «${template.name}»: ${state.greeting}`}
    >
      <Decoration motif={template.motif} />
      <div className="poster-holiday">С ДНЁМ МАТЕРИ</div>
      <div className="poster-greeting poster-text">
        <span>{state.greeting || template.greeting}</span>
      </div>
      <div className={`poster-photos count-${photos.length}`}>
        {photos.map((photo, index) => {
          const cropped = isPhotoCropped(photo);
          const fit = cropped ? "cover" : "contain";
          const gestureReady =
            interactive &&
            typeof onPhotoChange === "function" &&
            photos.length === 1;
          const alt = state.photos.length
            ? `Фото ${index + 1} для мамы`
            : "Фотография для примера";
          return (
            <div className={`poster-photo photo-${index + 1}`} key={photo.id}>
              <div className={`photo-clip fit-${fit}`}>
                {gestureReady ? (
                  <PhotoGesture
                    src={photo.src}
                    alt={alt}
                    initialX={cropped ? photo.x : 50}
                    initialY={cropped ? photo.y : 50}
                    initialZoom={cropped ? photo.zoom : 1}
                    fit={fit}
                    onChange={(next) =>
                      onPhotoChange?.(
                        photo.id,
                        cropped
                          ? next
                          : { ...next, fit: "cover", cropConfirmed: true },
                      )
                    }
                  />
                ) : (
                  <img
                    src={photo.src}
                    alt={alt}
                    draggable={false}
                    style={{
                      objectFit: fit,
                      objectPosition: cropped
                        ? `${photo.x}% ${photo.y}%`
                        : "50% 50%",
                      transform: cropped ? `scale(${photo.zoom})` : "none",
                      transformOrigin: cropped
                        ? `${photo.x}% ${photo.y}%`
                        : "center",
                    }}
                  />
                )}
              </div>
            </div>
          );
        })}
      </div>
      <div className="poster-wish poster-text">
        <span>{state.wish}</span>
      </div>
      <div className="poster-love">Я тебя люблю</div>
      <div className="poster-signature poster-text">
        <span>{state.signature}</span>
      </div>
    </div>
  );
}

export function PosterFrame({
  state,
  className = "",
  interactive = false,
  onPhotoChange,
}: {
  state: EditorState;
  className?: string;
  interactive?: boolean;
  onPhotoChange?: (
    photoId: string,
    next: {
      x: number;
      y: number;
      zoom: number;
      fit?: "cover" | "contain";
      cropConfirmed?: boolean;
    },
  ) => void;
}) {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const node = ref.current;
    if (!node) return;
    const update = () => setScale(node.clientWidth / POSTER_WIDTH);
    update();
    const observer = new ResizeObserver(update);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className={`poster-frame ${className}`}>
      <div className="poster-scale" style={{ transform: `scale(${scale})` }}>
        <Poster
          state={state}
          interactive={interactive}
          onPhotoChange={onPhotoChange}
        />
      </div>
    </div>
  );
}
