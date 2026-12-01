"use client";

import { useState } from "react";

export function SharePropertyButton({
  title,
  propertyId,
  slug,
}: {
  title: string;
  propertyId?: string;
  slug?: string;
}) {
  const [message, setMessage] = useState("");

  function record(eventType: "share" | "copy_link") {
    if (!propertyId) return;
    void fetch("/api/engagement", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ propertyId, eventType }),
    }).catch(() => undefined);
  }

  async function shareNative() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({
          title: `${title} | Hotelnearby`,
          text: `View ${title} on Hotelnearby`,
          url,
        });
        setMessage("Share options opened.");
        record("share");
      } else {
        await navigator.clipboard.writeText(url);
        setMessage("Property link copied.");
        record("copy_link");
      }
    } catch {
      setMessage("Sharing was cancelled or unavailable. You can copy the page address from your browser.");
    }
  }

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setMessage("Property link copied.");
      record("copy_link");
    } catch {
      setMessage("Could not copy automatically. Copy the address from your browser.");
    }
  }

  function shareWhatsApp() {
    const url = encodeURIComponent(window.location.href);
    const text = encodeURIComponent(`View ${title} on Hotelnearby`);
    window.open(`https://wa.me/?text=${text}%20${url}`, "_blank", "noopener,noreferrer");
    setMessage("WhatsApp share opened.");
    record("share");
  }

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={shareNative}
        className="inline-flex min-h-10 items-center rounded-lg border border-input-border px-3 text-sm font-bold hover:bg-surface-muted"
      >
        Share listing ↗
      </button>
      <button
        type="button"
        onClick={copyLink}
        className="inline-flex min-h-10 items-center rounded-lg border border-input-border px-3 text-sm font-bold hover:bg-surface-muted"
      >
        Copy link
      </button>
      <button
        type="button"
        onClick={shareWhatsApp}
        className="inline-flex min-h-10 items-center rounded-lg border border-input-border px-3 text-sm font-bold hover:bg-surface-muted"
      >
        WhatsApp
      </button>
      {message ? (
        <span role="status" className="w-full text-xs text-muted-foreground">
          {message}
        </span>
      ) : null}
    </div>
  );
}
