"use client";

import Link from "next/link";
import { useCallback, useEffect, useRef } from "react";
import type { PopularItem } from "@/lib/types";
import Cover from "./Cover";

const AUTOPLAY_MS = 6000;   // move one cover every 6 seconds
const SLIDE_MS = 700;       // how long one autoplay slide takes
const DRAG_THRESHOLD = 6;   // pixels before a press counts as a drag (not a click)

// Endless row of the most popular series.
// There is no scrollbar: the covers sit on a "track" that we move with CSS transform.
// The list is repeated a few times, and the position wraps around (modulo one list width),
// so after the last manga the first one simply comes again — in both directions.
export default function PopularCarousel({ items }: { items: PopularItem[] }) {
  const trackRef = useRef<HTMLDivElement>(null);
  const offset = useRef(0);          // how far we've moved, in pixels
  const hovering = useRef(false);
  const animation = useRef<number | null>(null);
  const drag = useRef({ active: false, moved: false, startX: 0, startOffset: 0, pointerId: -1 });
  const suppressClick = useRef(false);

  // Enough copies that even a very wide screen is always full of covers
  const copies = Math.max(3, Math.ceil(40 / Math.max(items.length, 1)) + 1);
  const looped = Array.from({ length: copies }, (_, copy) => items.map((item) => ({ item, copy }))).flat();

  // Width of one full copy of the list, and of one card + gap
  const measure = useCallback(() => {
    const track = trackRef.current;
    const first = track?.children[0] as HTMLElement | undefined;
    const second = track?.children[1] as HTMLElement | undefined;
    const nextCopy = track?.children[items.length] as HTMLElement | undefined;
    return {
      set: first && nextCopy ? nextCopy.offsetLeft - first.offsetLeft : 0,
      step: first && second ? second.offsetLeft - first.offsetLeft : 200,
    };
  }, [items.length]);

  // Draw the track at the current offset, wrapped into one list width
  const render = useCallback(() => {
    const track = trackRef.current;
    const { set } = measure();
    if (!track || !set) return;
    const wrapped = ((offset.current % set) + set) % set;
    track.style.transform = `translate3d(${-set - wrapped}px, 0, 0)`;   // show from copy #2
  }, [measure]);

  const stopAnimation = () => {
    if (animation.current !== null) cancelAnimationFrame(animation.current);
    animation.current = null;
  };

  // Smoothly move by `distance` pixels
  const slide = useCallback(
    (distance: number) => {
      stopAnimation();
      const from = offset.current;
      const start = performance.now();
      const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const frame = (now: number) => {
        const t = reduceMotion ? 1 : Math.min(1, (now - start) / SLIDE_MS);
        const eased = t < 0.5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2;   // ease in-out
        offset.current = from + distance * eased;
        render();
        animation.current = t < 1 ? requestAnimationFrame(frame) : null;
      };
      animation.current = requestAnimationFrame(frame);
    },
    [render],
  );

  // First draw + redraw when the window size changes
  useEffect(() => {
    render();
    window.addEventListener("resize", render);
    return () => {
      window.removeEventListener("resize", render);
      stopAnimation();
    };
  }, [render, items.length]);

  // Autoplay
  useEffect(() => {
    if (items.length === 0) return;
    const timer = setInterval(() => {
      if (hovering.current || drag.current.active || document.hidden) return;
      slide(measure().step);
    }, AUTOPLAY_MS);
    return () => clearInterval(timer);
  }, [items.length, measure, slide]);

  // Sideways trackpad / shift+mouse-wheel moves the row (vertical wheel still scrolls the page)
  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const onWheel = (e: WheelEvent) => {
      const dx = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.shiftKey ? e.deltaY : 0;
      if (!dx) return;
      e.preventDefault();
      stopAnimation();
      offset.current += dx;
      render();
    };
    track.addEventListener("wheel", onWheel, { passive: false });
    return () => track.removeEventListener("wheel", onWheel);
  }, [render]);

  // ---------- Click-and-hold dragging (mouse, pen and touch) ----------
  function onPointerDown(e: React.PointerEvent<HTMLDivElement>) {
    if (e.pointerType === "mouse" && e.button !== 0) return;
    stopAnimation();
    drag.current = { active: true, moved: false, startX: e.clientX, startOffset: offset.current, pointerId: e.pointerId };
  }

  function onPointerMove(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    const dx = e.clientX - d.startX;
    if (!d.moved && Math.abs(dx) > DRAG_THRESHOLD) {
      d.moved = true;
      trackRef.current!.setPointerCapture(e.pointerId);   // keep dragging even if the pointer leaves the row
    }
    if (d.moved) {
      offset.current = d.startOffset - dx;
      render();
    }
  }

  function endDrag(e: React.PointerEvent<HTMLDivElement>) {
    const d = drag.current;
    if (!d.active || e.pointerId !== d.pointerId) return;
    if (d.moved) suppressClick.current = true;   // letting go after a drag shouldn't open a manga
    d.active = false;
    if (trackRef.current?.hasPointerCapture(e.pointerId)) trackRef.current.releasePointerCapture(e.pointerId);
  }

  function onClickCapture(e: React.MouseEvent) {
    if (suppressClick.current) {
      e.preventDefault();
      e.stopPropagation();
      suppressClick.current = false;
    }
  }

  return (
    // Same width as the page content; overflow clip = nothing sticks out and there is never a scrollbar
    <div
      className="relative overflow-clip"
      role="region"
      aria-label="Popular manga, moves automatically"
      onPointerEnter={() => (hovering.current = true)}
      onPointerLeave={() => (hovering.current = false)}
    >
      <div
        ref={trackRef}
        className="flex w-max cursor-grab touch-pan-y select-none gap-4 py-5 will-change-transform active:cursor-grabbing"
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={endDrag}
        onPointerCancel={endDrag}
        onClickCapture={onClickCapture}
        onDragStart={(e) => e.preventDefault()}   // stop the browser's own image dragging
      >
        {looped.map(({ item, copy }) => (
          <Link
            key={`${copy}-${item.id}`}
            href={`/series/${item.id}`}
            draggable={false}
            aria-hidden={copy !== 1 || undefined}
            tabIndex={copy !== 1 ? -1 : undefined}
            className="group relative w-36 shrink-0 overflow-hidden rounded-xl border border-line bg-surface-2 transition-[transform,border-color,box-shadow] duration-300 hover:z-10 hover:scale-[1.07] hover:border-accent/70 hover:shadow-2xl hover:shadow-black/60 sm:w-44"
          >
            <Cover url={item.coverImageUrl} title={item.title} className="pointer-events-none aspect-[2/3] w-full" />
            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/90 via-black/20 to-transparent" />
            <span className="absolute left-2 top-2 rounded-md bg-black/70 px-1.5 py-0.5 text-xs font-bold text-white backdrop-blur-sm">
              #{item.rank}
            </span>
            <div className="absolute inset-x-0 bottom-0 p-3">
              <p className="truncate font-display text-sm font-semibold text-white sm:text-base">{item.title}</p>
              <p className="truncate text-xs text-slate-300">{item.genre}</p>
            </div>
          </Link>
        ))}
      </div>

      {/* Fade at the edges */}
      <div className="pointer-events-none absolute inset-y-0 left-0 w-10 bg-gradient-to-r from-bg to-transparent" />
      <div className="pointer-events-none absolute inset-y-0 right-0 w-10 bg-gradient-to-l from-bg to-transparent" />
    </div>
  );
}
