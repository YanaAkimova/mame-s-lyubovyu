import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";

interface Gesture {
  pointerId: number;
  x: number;
  y: number;
}

const MIN_SCALE = 1;
const MAX_SCALE = 2.5;

function clamp(value: number, min: number, max: number) {
  return Math.min(max, Math.max(min, value));
}

function distance(a: Gesture, b: Gesture) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}

export default function PhotoGesture({
  src,
  alt,
  initialX,
  initialY,
  initialZoom,
  fit,
  onChange,
}: {
  src: string;
  alt: string;
  initialX: number;
  initialY: number;
  initialZoom: number;
  fit: "cover" | "contain";
  /** Вызывается на каждое изменение: значения в процентах и долях масштаба. */
  onChange: (next: { x: number; y: number; zoom: number }) => void;
}) {
  const frameRef = useRef<HTMLDivElement>(null);
  const pointers = useRef(new Map<number, Gesture>());
  const start = useRef({
    zoom: 1,
    x: 50,
    y: 50,
    distance: 0,
    center: { x: 0, y: 0 },
  });
  const [active, setActive] = useState(false);
  const [showHint, setShowHint] = useState(false);

  const current = useRef({ x: initialX, y: initialY, zoom: initialZoom });
  current.current = { x: initialX, y: initialY, zoom: initialZoom };

  const commit = useCallback(
    (x: number, y: number, zoom: number) => {
      current.current = { x, y, zoom };
      onChange({ x, y, zoom });
    },
    [onChange],
  );

  const begin = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (event.pointerType === "mouse") return;
    const frame = frameRef.current;
    if (!frame) return;
    event.preventDefault();
    frame.setPointerCapture(event.pointerId);
    pointers.current.set(event.pointerId, {
      pointerId: event.pointerId,
      x: event.clientX,
      y: event.clientY,
    });
    const list = [...pointers.current.values()];
    start.current = {
      zoom: current.current.zoom,
      x: current.current.x,
      y: current.current.y,
      distance: list.length > 1 ? distance(list[0], list[1]) : 0,
      center: { x: list[0].x, y: list[0].y },
    };
    setActive(true);
    setShowHint(false);
  }, []);

  const move = useCallback(
    (event: ReactPointerEvent<HTMLDivElement>) => {
      if (!pointers.current.has(event.pointerId)) return;
      event.preventDefault();
      const rect = frameRef.current?.getBoundingClientRect();
      if (!rect) return;
      pointers.current.set(event.pointerId, {
        pointerId: event.pointerId,
        x: event.clientX,
        y: event.clientY,
      });
      const list = [...pointers.current.values()];
      const base = start.current;
      if (list.length >= 2) {
        // Щипок: масштаб по расстоянию между пальцами, сдвиг — по центру щипка.
        const spread = Math.max(1, distance(list[0], list[1]));
        const scale = clamp(
          (base.zoom * spread) / Math.max(1, base.distance),
          MIN_SCALE,
          MAX_SCALE,
        );
        const center = {
          x: (list[0].x + list[1].x) / 2,
          y: (list[0].y + list[1].y) / 2,
        };
        const deltaX = ((center.x - base.center.x) / rect.width) * 100;
        const deltaY = ((center.y - base.center.y) / rect.height) * 100;
        commit(
          clamp(base.x + deltaX, 0, 100),
          clamp(base.y + deltaY, 0, 100),
          Number(scale.toFixed(2)),
        );
        return;
      }
      // Один палец: двигаем снимок.
      const point = list[0];
      const deltaX = ((point.x - base.center.x) / rect.width) * 100;
      const deltaY = ((point.y - base.center.y) / rect.height) * 100;
      commit(
        clamp(base.x + deltaX, 0, 100),
        clamp(base.y + deltaY, 0, 100),
        base.zoom,
      );
    },
    [commit],
  );

  const end = useCallback((event: ReactPointerEvent<HTMLDivElement>) => {
    if (!pointers.current.has(event.pointerId)) return;
    pointers.current.delete(event.pointerId);
    const list = [...pointers.current.values()];
    if (list.length > 0) {
      start.current = {
        ...start.current,
        zoom: current.current.zoom,
        x: current.current.x,
        y: current.current.y,
        distance: list.length > 1 ? distance(list[0], list[1]) : 0,
        center: { x: list[0].x, y: list[0].y },
      };
      return;
    }
    setActive(false);
  }, []);

  useEffect(() => {
    if (active || fit === "cover") return;
    setShowHint(true);
    const timer = window.setTimeout(() => setShowHint(false), 4200);
    return () => window.clearTimeout(timer);
  }, [active, fit]);

  const style = {
    objectFit: fit,
    objectPosition: `${initialX}% ${initialY}%`,
    transform: `scale(${initialZoom})`,
    transformOrigin: `${initialX}% ${initialY}%`,
  };

  return (
    <div
      ref={frameRef}
      className={`photo-gesture ${active ? "is-active" : ""}`}
      onPointerDown={begin}
      onPointerMove={move}
      onPointerUp={end}
      onPointerCancel={end}
      role="img"
      aria-label={`${alt}. Двигай пальцем и увеличивай щипком.`}
      style={{ touchAction: "none" }}
    >
      <img src={src} alt="" draggable={false} style={style} />
      {showHint && (
        <span className="photo-gesture-hint" aria-hidden="true">
          Двигай пальцем · увеличь щипком
        </span>
      )}
    </div>
  );
}
