"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, ShoppingBag, X } from "lucide-react";
import { AppImage } from "@/components/ui/app-image";
import { cn } from "@/lib/utils";

/**
 * Product photos: a thumbnail rail beside a large photo on desktop, a swipeable
 * strip on phones, and a full-screen viewer with arrow-key navigation.
 */
export function ProductGallery({ images, name }: { images: string[]; name: string }) {
  const [index, setIndex] = useState(0);
  const [viewerOpen, setViewerOpen] = useState(false);
  const strip = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const closeButton = useRef<HTMLButtonElement>(null);
  const count = images.length;

  const go = (next: number) => setIndex(((next % count) + count) % count);

  const openViewer = (at: number) => {
    opener.current = document.activeElement as HTMLElement | null;
    setIndex(at);
    setViewerOpen(true);
  };
  const closeViewer = () => {
    setViewerOpen(false);
    opener.current?.focus();
  };

  useEffect(() => {
    if (!viewerOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    closeButton.current?.focus();
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        setViewerOpen(false);
        opener.current?.focus();
      }
      if (event.key === "ArrowRight") setIndex((i) => (i + 1) % count);
      if (event.key === "ArrowLeft") setIndex((i) => (i - 1 + count) % count);
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", onKey);
    };
  }, [viewerOpen, count]);

  if (count === 0) {
    return (
      <div className="bead-panel flex aspect-[4/5] items-center justify-center rounded-3xl sm:aspect-[4/3]">
        <ShoppingBag className="h-10 w-10 text-foreground/40" aria-hidden />
      </div>
    );
  }

  const onStripScroll = () => {
    const el = strip.current;
    if (!el) return;
    setIndex(Math.round(el.scrollLeft / el.clientWidth));
  };

  return (
    <>
      {/* Phones: swipe through the photos */}
      <div className="lg:hidden">
        <div
          ref={strip}
          onScroll={onStripScroll}
          className="flex snap-x snap-mandatory overflow-x-auto rounded-3xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {images.map((src, i) => (
            <button
              key={src}
              type="button"
              onClick={() => openViewer(i)}
              className="relative aspect-[4/5] w-full shrink-0 snap-center bg-secondary"
              aria-label={`Open photo ${i + 1} of ${count} full screen`}
            >
              <AppImage src={src} alt={i === 0 ? name : `${name}, photo ${i + 1}`} fill priority={i === 0} sizes="100vw" className="object-cover" />
            </button>
          ))}
        </div>
        {count > 1 && (
          <div className="mt-3 flex justify-center gap-1.5" aria-hidden>
            {images.map((src, i) => (
              <span key={src} className={cn("h-1.5 rounded-full transition-all", i === index ? "w-5 bg-foreground" : "w-1.5 bg-border")} />
            ))}
          </div>
        )}
      </div>

      {/* Desktop: thumbnail rail and a large photo */}
      <div className="hidden gap-4 lg:flex">
        {count > 1 && (
          <ul className="flex w-20 shrink-0 flex-col gap-3" aria-label="Product photos">
            {images.map((src, i) => (
              <li key={src}>
                <button
                  type="button"
                  onClick={() => setIndex(i)}
                  aria-label={`Show photo ${i + 1}`}
                  aria-current={i === index}
                  className={cn(
                    "relative block aspect-square w-full overflow-hidden rounded-xl bg-secondary ring-offset-2 ring-offset-background transition",
                    i === index ? "ring-2 ring-foreground" : "opacity-70 hover:opacity-100",
                  )}
                >
                  <AppImage src={src} alt="" fill sizes="80px" className="object-cover" />
                </button>
              </li>
            ))}
          </ul>
        )}
        <button
          type="button"
          onClick={() => openViewer(index)}
          className="group relative aspect-[4/5] min-w-0 flex-1 cursor-zoom-in overflow-hidden rounded-3xl bg-secondary"
          aria-label="Open photo full screen"
        >
          <AppImage src={images[index]} alt={name} fill priority sizes="55vw" className="object-cover transition-transform duration-700 ease-out group-hover:scale-[1.02]" />
          <span className="absolute bottom-4 right-4 flex h-10 w-10 items-center justify-center rounded-full bg-background/90 text-foreground opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100">
            <Expand className="h-4 w-4" aria-hidden />
          </span>
        </button>
      </div>

      {viewerOpen && (
        <div role="dialog" aria-modal="true" aria-label={`${name} photos`} className="fixed inset-0 z-[70] flex flex-col bg-black/95 text-white">
          <div className="flex items-center justify-between px-4 py-3 sm:px-6">
            <p className="text-sm tabular-nums text-white/70" aria-live="polite">
              {index + 1} / {count}
            </p>
            <button
              ref={closeButton}
              type="button"
              onClick={closeViewer}
              aria-label="Close"
              className="flex h-10 w-10 items-center justify-center rounded-full hover:bg-white/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <X className="h-5 w-5" aria-hidden />
            </button>
          </div>
          <div className="relative min-h-0 flex-1">
            <AppImage src={images[index]} alt={`${name}, photo ${index + 1}`} fill sizes="100vw" className="object-contain" />
            {count > 1 && (
              <>
                <button
                  type="button"
                  onClick={() => go(index - 1)}
                  aria-label="Previous photo"
                  className="absolute left-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20 sm:left-6"
                >
                  <ChevronLeft className="h-5 w-5" aria-hidden />
                </button>
                <button
                  type="button"
                  onClick={() => go(index + 1)}
                  aria-label="Next photo"
                  className="absolute right-3 top-1/2 flex h-11 w-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/10 backdrop-blur hover:bg-white/20 sm:right-6"
                >
                  <ChevronRight className="h-5 w-5" aria-hidden />
                </button>
              </>
            )}
          </div>
          {count > 1 && (
            <ul className="flex justify-center gap-2 overflow-x-auto px-4 py-4" aria-label="Photos">
              {images.map((src, i) => (
                <li key={src}>
                  <button
                    type="button"
                    onClick={() => setIndex(i)}
                    aria-label={`Show photo ${i + 1}`}
                    className={cn("relative block h-14 w-14 overflow-hidden rounded-lg", i === index ? "ring-2 ring-white" : "opacity-50 hover:opacity-100")}
                  >
                    <AppImage src={src} alt="" fill sizes="56px" className="object-cover" />
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      )}
    </>
  );
}
