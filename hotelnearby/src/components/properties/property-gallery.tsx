"use client";

import { useEffect, useState } from "react";

import type { PropertyMedia } from "@/features/properties/types";

export function PropertyGallery({ media, propertyName }: { media: PropertyMedia[]; propertyName: string }) {
  const images = media.filter((item) => item.type === "image");
  const videos = media.filter((item) => item.type === "video");
  const [active, setActive] = useState(0);
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const current = images[active];

  useEffect(() => {
    if (!lightboxOpen) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLightboxOpen(false);
      if (event.key === "ArrowRight") setActive((index) => (index + 1) % images.length);
      if (event.key === "ArrowLeft") setActive((index) => (index - 1 + images.length) % images.length);
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [images.length, lightboxOpen]);

  const videoEmbed = (url: string) => {
    try {
      const parsed = new URL(url);
      if (parsed.hostname === "youtu.be") return `https://www.youtube-nocookie.com/embed/${parsed.pathname.slice(1)}`;
      if (["youtube.com", "www.youtube.com", "m.youtube.com", "youtube-nocookie.com", "www.youtube-nocookie.com"].includes(parsed.hostname)) {
        const id = parsed.searchParams.get("v");
        if (id) return `https://www.youtube-nocookie.com/embed/${id}`;
        if (parsed.pathname.startsWith("/embed/")) return `https://www.youtube-nocookie.com${parsed.pathname}`;
      }
      if (["vimeo.com", "www.vimeo.com"].includes(parsed.hostname)) {
        const id = parsed.pathname.split("/").filter(Boolean).at(-1);
        if (id && /^\d+$/.test(id)) return `https://player.vimeo.com/video/${id}`;
      }
    } catch { return null; }
    return null;
  };

  return (
    <div className="grid gap-3">
      <div className="relative min-h-64 overflow-hidden rounded-2xl bg-surface-muted sm:min-h-[430px]">
        {current ? (
          <button type="button" onClick={() => setLightboxOpen(true)} className="group block h-full min-h-64 w-full cursor-zoom-in text-left sm:min-h-[430px]" aria-label={`View larger image of ${propertyName}`}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.url} alt={current.alt || `${propertyName} accommodation`} className="h-full min-h-64 w-full object-cover transition-transform duration-500 group-hover:scale-[1.02] sm:min-h-[430px]" loading="eager" fetchPriority="high" decoding="async" />
            <span className="absolute bottom-3 right-3 rounded-full bg-black/65 px-3 py-2 text-xs font-bold text-white">View photos <span aria-hidden="true">↗</span></span>
          </button>
        ) : (
          <div className="flex min-h-64 items-center justify-center text-6xl text-accent-text sm:min-h-[430px]" aria-label="No property images available">⌂</div>
        )}
        {current?.caption ? <p className="pointer-events-none absolute inset-x-0 bottom-0 bg-black/60 px-4 py-3 text-sm text-white">{current.caption}</p> : null}
        {images.length > 1 ? <p className="pointer-events-none absolute right-3 top-3 rounded-full bg-black/65 px-3 py-1 text-xs font-bold text-white">{active + 1} / {images.length}</p> : null}
      </div>
      {images.length > 1 ? (
        <div className="grid grid-cols-4 gap-2 sm:grid-cols-6" aria-label="Property image gallery">
          {images.map((image, index) => (
            <button key={image.id} type="button" onClick={() => setActive(index)} aria-label={`Show image ${index + 1}`} aria-pressed={active === index} className={`overflow-hidden rounded-lg border-2 ${active === index ? "border-accent" : "border-transparent"}`}>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={image.thumbnail_url || image.url} alt={image.alt || `${propertyName} image ${index + 1}`} className="h-16 w-full object-cover sm:h-20" loading="lazy" decoding="async" />
            </button>
          ))}
        </div>
      ) : null}
      {videos.length ? (
        <div className="grid gap-3 sm:grid-cols-2">
          {videos.map((video) => {
            const embed = videoEmbed(video.url);
            const isDirectVideo = /\.(mp4|webm|ogg)(?:$|\?)/i.test(video.url);
            return (
              <div key={video.id} className="overflow-hidden rounded-xl border border-border bg-surface">
                {embed ? <iframe src={embed} title={video.caption || `${propertyName} video tour`} loading="lazy" allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share" allowFullScreen className="aspect-video w-full" /> : isDirectVideo ? <video controls preload="metadata" poster={video.thumbnail_url || undefined} className="aspect-video w-full"><source src={video.url} /></video> : <a href={video.url} target="_blank" rel="noreferrer" className="flex min-h-16 items-center gap-3 p-3 text-sm font-bold hover:bg-surface-muted"><span className="flex size-10 items-center justify-center rounded-full bg-primary text-white" aria-hidden="true">▶</span><span>{video.caption || "Watch property video tour"}</span><span className="ml-auto text-muted-foreground" aria-hidden="true">↗</span></a>}
                {video.caption ? <p className="px-3 py-2 text-sm font-semibold">{video.caption}</p> : null}
              </div>
            );
          })}
        </div>
      ) : null}
      {lightboxOpen && current ? (
        <div className="fixed inset-0 z-[100] flex items-center justify-center bg-black/95 p-4" role="dialog" aria-modal="true" aria-label={`${propertyName} photo viewer`} onClick={() => setLightboxOpen(false)}>
          <button type="button" onClick={() => setLightboxOpen(false)} aria-label="Close photo viewer" className="absolute right-4 top-4 z-10 flex size-11 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25">×</button>
          {images.length > 1 ? <button type="button" onClick={(event) => { event.stopPropagation(); setActive((index) => (index - 1 + images.length) % images.length); }} aria-label="Previous photo" className="absolute left-3 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25 sm:left-6">‹</button> : null}
          <figure className="flex max-h-full max-w-full flex-col items-center justify-center" onClick={(event) => event.stopPropagation()}>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={current.url} alt={current.alt || `${propertyName} accommodation`} className="max-h-[82vh] max-w-full rounded-lg object-contain" />
            <figcaption className="mt-3 text-center text-sm text-white/80">{current.caption || `${propertyName} · Photo ${active + 1} of ${images.length}`}</figcaption>
          </figure>
          {images.length > 1 ? <button type="button" onClick={(event) => { event.stopPropagation(); setActive((index) => (index + 1) % images.length); }} aria-label="Next photo" className="absolute right-3 top-1/2 z-10 flex size-11 -translate-y-1/2 items-center justify-center rounded-full bg-white/15 text-2xl text-white hover:bg-white/25 sm:right-6">›</button> : null}
        </div>
      ) : null}
    </div>
  );
}
