"use client";

import { buildBookingUrl } from "@/lib/utmStorage";

/** Header link to book a call. Opens in a new tab with stored UTM tags. */
export function BookingLink({
  href,
  onBook,
}: {
  href: string;
  onBook: () => void;
}) {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      onClick={(e) => {
        e.preventDefault();
        onBook();
        window.open(buildBookingUrl(href), "_blank", "noopener,noreferrer");
      }}
      className="whitespace-nowrap rounded-full border border-gold/60 px-3 py-1.5 text-sm font-medium text-gold-ink transition-colors hover:bg-gold/10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-gold"
    >
      {/* The shorter label keeps the header on one line on the narrowest phones. */}
      <span className="min-[380px]:hidden">Book a call</span>
      <span className="hidden min-[380px]:inline">Book a free call</span>
    </a>
  );
}
