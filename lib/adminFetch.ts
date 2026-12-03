// lib/adminFetch.ts

/**
 * Headers for a request to an /api/admin route. The password travels in the
 * Authorization header; it is percent-encoded because a header can only
 * carry Latin-1 characters. Checked by server/adminAuth.ts.
 */
export function adminHeaders(password: string): Record<string, string> {
  return { Authorization: `Bearer ${encodeURIComponent(password)}` };
}
