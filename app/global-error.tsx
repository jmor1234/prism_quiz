"use client";

import { useEffect } from "react";

// Shown when the root layout itself fails, so the site's stylesheet and
// fonts may not have loaded. Everything here is styled inline.
export default function GlobalError({
  error,
  reset,
}: {
  error: Error & { digest?: string };
  reset: () => void;
}) {
  useEffect(() => {
    console.error("Global error:", error);
  }, [error]);

  return (
    <html lang="en">
      <body
        style={{
          margin: 0,
          minHeight: "100dvh",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          padding: 24,
          background: "#FAF7F2",
          color: "#211D18",
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
        }}
      >
        <div style={{ maxWidth: 420, textAlign: "center" }}>
          <h1
            style={{
              margin: 0,
              fontFamily: 'Georgia, "Times New Roman", serif',
              fontSize: 30,
              lineHeight: 1.2,
            }}
          >
            Something went wrong
          </h1>
          <p
            style={{
              margin: "16px 0 0",
              fontSize: 16,
              lineHeight: 1.6,
              color: "#6E655B",
            }}
          >
            The page could not load. Trying again usually fixes it.
          </p>
          <button
            type="button"
            onClick={reset}
            style={{
              marginTop: 32,
              height: 48,
              padding: "0 28px",
              border: 0,
              borderRadius: 999,
              background: "#C9A36A",
              color: "#3D3225",
              fontSize: 15,
              fontWeight: 600,
              cursor: "pointer",
            }}
          >
            Try again
          </button>
        </div>
      </body>
    </html>
  );
}
