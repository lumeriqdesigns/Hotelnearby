"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";
import { Container, Section } from "@/components/ui/container";
import { Heading, Text } from "@/components/ui/typography";

const EVENT_TYPES = [
  "concert",
  "festival",
  "conference",
  "exhibition",
  "sports",
  "trade_fair",
  "cultural",
  "community",
  "other",
] as const;

export default function EventSubmitPage() {
  const [status, setStatus] = useState<"idle" | "sending" | "success" | "error">("idle");
  const [message, setMessage] = useState("");

  async function onSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setStatus("sending");
    setMessage("");
    const form = new FormData(event.currentTarget);
    const payload = Object.fromEntries(form.entries());
    try {
      const response = await fetch("/api/events/submit", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          title: payload.title,
          eventType: payload.eventType,
          cityName: payload.cityName,
          venueName: payload.venueName,
          startsAt: payload.startsAt,
          endsAt: payload.endsAt || null,
          description: payload.description,
          organiserName: payload.organiserName,
          organiserContact: payload.organiserContact,
          officialWebsite: payload.officialWebsite || "",
          ticketUrl: payload.ticketUrl || "",
          submitterName: payload.submitterName,
          submitterContact: payload.submitterContact,
          companyWebsite: payload.companyWebsite || "",
        }),
      });
      const result = (await response.json()) as { ok?: boolean; message?: string };
      if (!response.ok || !result.ok) throw new Error(result.message || "Submission failed.");
      setStatus("success");
      setMessage(result.message || "Submitted for review.");
      event.currentTarget.reset();
    } catch (err) {
      setStatus("error");
      setMessage(err instanceof Error ? err.message : "Could not submit.");
    }
  }

  return (
    <>
      <Section spacing="md">
        <Container size="narrow">
          <p className="text-xs font-extrabold uppercase tracking-[.18em] text-accent-text">Events</p>
          <Heading as="h1" size="display" className="mt-2">
            Submit an event
          </Heading>
          <Text tone="muted" className="mt-3">
            Propose a public event for the Hotelnearby directory. Submissions are reviewed before publication.
            Hotelnearby does not sell tickets or process payments.
          </Text>
        </Container>
      </Section>
      <Section spacing="lg">
        <Container size="narrow">
          <form onSubmit={onSubmit} className="grid gap-4 rounded-2xl border border-border bg-surface p-5 sm:p-7">
            <div aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 overflow-hidden">
              <label>
                Company website
                <input name="companyWebsite" tabIndex={-1} autoComplete="off" defaultValue="" />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-semibold">
              Event title
              <input name="title" required minLength={3} maxLength={160} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">
                Type
                <select name="eventType" required className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal">
                  {EVENT_TYPES.map((t) => (
                    <option key={t} value={t}>
                      {t.replace("_", " ")}
                    </option>
                  ))}
                </select>
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                City / town
                <input name="cityName" required minLength={2} maxLength={120} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-semibold">
              Venue (optional)
              <input name="venueName" maxLength={160} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">
                Starts
                <input name="startsAt" type="datetime-local" required className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Ends (optional)
                <input name="endsAt" type="datetime-local" className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
            </div>
            <label className="grid gap-1 text-sm font-semibold">
              Description
              <textarea name="description" required minLength={40} maxLength={3000} rows={5} className="rounded-lg border border-input-border bg-background px-3 py-2 font-normal" />
            </label>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">
                Organiser name
                <input name="organiserName" required minLength={2} maxLength={120} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Organiser contact
                <input name="organiserContact" required minLength={5} maxLength={180} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">
                Official website (https)
                <input name="officialWebsite" type="url" placeholder="https://" className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Ticket URL (https, optional)
                <input name="ticketUrl" type="url" placeholder="https://" className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
            </div>
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="grid gap-1 text-sm font-semibold">
                Your name
                <input name="submitterName" required minLength={2} maxLength={120} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
              <label className="grid gap-1 text-sm font-semibold">
                Your contact
                <input name="submitterContact" required minLength={5} maxLength={180} className="min-h-11 rounded-lg border border-input-border bg-background px-3 font-normal" />
              </label>
            </div>
            {message ? (
              <p role={status === "error" ? "alert" : "status"} className={`text-sm ${status === "error" ? "text-red-700" : "text-emerald-700"}`}>
                {message}
              </p>
            ) : null}
            <button
              type="submit"
              disabled={status === "sending"}
              className="min-h-12 rounded-lg bg-primary px-5 text-sm font-extrabold text-primary-foreground hover:bg-primary-hover disabled:opacity-60"
            >
              {status === "sending" ? "Submitting…" : "Submit event for review"}
            </button>
            <p className="text-xs text-muted-foreground">
              By submitting you confirm the details are accurate. Hotelnearby may edit or decline listings that fail verification.
              <Link href="/events" className="ml-1 font-bold text-accent-text underline">
                Browse events
              </Link>
            </p>
          </form>
        </Container>
      </Section>
    </>
  );
}
