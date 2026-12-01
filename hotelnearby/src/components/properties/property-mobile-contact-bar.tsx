"use client";

import Link from "next/link";

export function PropertyMobileContactBar({
  price,
  whatsappHref,
  propertyName,
  propertyId,
}: {
  price: string;
  whatsappHref: string | null;
  propertyName: string;
  propertyId?: string;
}) {
  function track(eventType: "whatsapp_click" | "phone_click") {
    if (!propertyId) return;
    void fetch("/api/engagement", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ propertyId, eventType }),
    }).catch(() => undefined);
  }

  return (
    <>
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-border bg-background/95 px-4 py-3 shadow-[0_-8px_24px_rgba(15,23,42,0.08)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-7xl items-center gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">Listed price</p>
            <p className="truncate text-sm font-extrabold text-primary" aria-label={`${propertyName}: ${price}`}>
              {price}
            </p>
          </div>
          {whatsappHref ? (
            <a
              href={whatsappHref}
              target="_blank"
              rel="noreferrer"
              onClick={() => track("whatsapp_click")}
              className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-[#16734c] px-4 text-sm font-extrabold text-white"
            >
              WhatsApp
            </a>
          ) : null}
          <Link
            href="#contact-property"
            className="inline-flex min-h-11 shrink-0 items-center justify-center rounded-lg bg-primary px-4 text-sm font-extrabold text-primary-foreground"
          >
            Enquire
          </Link>
        </div>
      </div>
      <div className="h-20 lg:hidden" aria-hidden="true" />
    </>
  );
}
