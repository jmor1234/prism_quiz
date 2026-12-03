// server/adminAuth.ts
//
// The one check every /api/admin route runs. The admin pages send the
// password in the Authorization header (lib/adminFetch.ts), never in the
// address, so it does not end up in server logs or browser history.

import { timingSafeEqual } from "crypto";

function matches(provided: string, expected: string): boolean {
  const a = Buffer.from(provided);
  const b = Buffer.from(expected);
  return a.length === b.length && timingSafeEqual(a, b);
}

/**
 * Returns the response to send when the request is not allowed, or null
 * when it carries the admin password.
 */
export function rejectUnlessAdmin(request: Request): Response | null {
  const expected = process.env.ADMIN_PASSWORD;
  if (!expected) {
    console.error("[Admin] ADMIN_PASSWORD is not set");
    return Response.json(
      { error: "Admin access not configured" },
      { status: 500 }
    );
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice(7) : "";
  let provided = "";
  try {
    provided = decodeURIComponent(token);
  } catch {
    // A malformed value is simply a wrong password.
  }

  if (!provided || !matches(provided, expected)) {
    return Response.json({ error: "Unauthorized" }, { status: 401 });
  }
  return null;
}
