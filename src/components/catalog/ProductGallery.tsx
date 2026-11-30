"use client";

import { Children, useEffect, useRef, useState, type ReactNode } from "react";

export type GalleryVideo = {
  src: string;
  poster: string;
  /** Button / accessible label, e.g. "شاهدي الفيديو". */
  label: string;
};

type Props = {
  children: ReactNode;
  /** Template for the dots' labels, e.g. "الصورة {n} من {total}". */
  photoLabel: string;
  /** Product slug: the gallery is the photo that flies into the basket. */
  flySource?: string;
  /** Optional product video, shown right after the main photo. */
  video?: GalleryVideo;
};

/** Video slide: plays silently in a loop while it is on screen, pauses when the customer swipes away. */
function VideoSlide({ video, active }: { video: GalleryVideo; active: boolean }) {
  const ref = useRef<HTMLVideoElement>(null);
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    const v = ref.current;
    if (!v) return;
    if (active && !paused) v.play().catch(() => setPaused(true)); // autoplay blocked: show the play button
    else v.pause();
  }, [active, paused]);

  return (
    <button
      type="button"
      onClick={() => setPaused((p) => !p)}
      aria-label={video.label}
      className="absolute inset-0 block size-full cursor-pointer"
    >
      <video
        ref={ref}
        src={video.src}
        poster={video.poster}
        muted
        loop
        playsInline
        preload="none"
        aria-hidden="true"
        className="size-full bg-noir-900 object-contain"
      />
      {paused && (
        <span
          aria-hidden="true"
          className="absolute inset-0 m-auto flex size-16 items-center justify-center rounded-full bg-noir-950/60 text-2xl text-gold-200"
        >
          ▶
        </span>
      )}
    </button>
  );
}

/**
 * Swipeable gallery: native horizontal scroll with snap (smooth on phones, works in RTL),
 * dots that show the current photo and jump to a photo when tapped.
 */
export function ProductGallery({ children, photoLabel, flySource, video }: Props) {
  const photos = Children.toArray(children);
  // The video comes right after the main photo.
  const videoIndex = video ? Math.min(1, photos.length) : -1;
  const slides: ReactNode[] = video
    ? [...photos.slice(0, videoIndex), "video", ...photos.slice(videoIndex)]
    : photos;
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);

  useEffect(() => {
    const track = trackRef.current;
    if (!track) return;
    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting) setActive(Number((entry.target as HTMLElement).dataset.index));
        }
      },
      { root: track, threshold: 0.6 },
    );
    track.querySelectorAll("[data-index]").forEach((el) => observer.observe(el));
    return () => observer.disconnect();
  }, []);

  const goTo = (i: number) => {
    const slide = trackRef.current?.querySelector<HTMLElement>(`[data-index="${i}"]`);
    slide?.scrollIntoView({ behavior: "smooth", block: "nearest", inline: "start" });
  };

  return (
    <div>
      <div className="relative">
        <div
          ref={trackRef}
          data-fly-source={flySource}
          className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-2xl [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
        >
          {slides.map((slide, i) => (
            <div key={i} data-index={i} className="relative aspect-[4/5] w-full shrink-0 snap-start overflow-hidden">
              {i === videoIndex && video ? <VideoSlide video={video} active={active === i} /> : slide}
            </div>
          ))}
        </div>

        {/* "Watch the video" chip on the photos, so customers know there is one. */}
        {video && active !== videoIndex && (
          <button
            type="button"
            onClick={() => goTo(videoIndex)}
            className="absolute top-3 start-3 inline-flex min-h-10 items-center gap-2 rounded-full bg-noir-950/70 px-4 text-sm font-semibold text-gold-100 backdrop-blur-sm hover:bg-noir-950/85"
          >
            <span aria-hidden="true">▶</span>
            {video.label}
          </button>
        )}
      </div>

      {slides.length > 1 && (
        <div className="mt-3 flex justify-center gap-1">
          {slides.map((_, i) => (
            <button
              key={i}
              type="button"
              onClick={() => goTo(i)}
              aria-label={
                i === videoIndex
                  ? video?.label
                  : photoLabel.replace("{n}", String(i + 1)).replace("{total}", String(slides.length))
              }
              aria-current={i === active ? "true" : undefined}
              className="flex size-11 items-center justify-center"
            >
              {i === videoIndex ? (
                <span
                  aria-hidden="true"
                  className={`text-[11px] leading-none transition-colors ${i === active ? "text-gold-400" : "text-gold-400/45"}`}
                >
                  ▶
                </span>
              ) : (
                <span
                  className={`block h-2 rounded-full transition-all ${i === active ? "w-6 bg-gold-400" : "w-2 bg-gold-400/30"}`}
                />
              )}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
