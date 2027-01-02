"use client";

import { useEffect } from "react";

export default function GlobalError({
  error,
  retry,
}: {
  error: Error & { digest?: string };
  retry: () => void;
}) {
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_SENTRY_DSN) return;
    void import("@sentry/nextjs").then((Sentry) => {
      Sentry.captureException(error);
    });
  }, [error]);

  return (
    <html lang="ro">
      <body
        style={{
          margin: 0,
          minHeight: "100vh",
          display: "grid",
          placeItems: "center",
          fontFamily: "system-ui, sans-serif",
          background: "#0b0b0f",
          color: "#f5f5f5",
        }}
      >
        <title>Eroare · REDLINE</title>
        <div style={{ textAlign: "center", padding: 24 }}>
          <h1 style={{ fontSize: 28, marginBottom: 8 }}>Nu am putut încărca pagina.</h1>
          <p style={{ opacity: 0.75 }}>The page could not be loaded.</p>
          <button
            type="button"
            onClick={() => retry()}
            style={{
              marginTop: 16,
              background: "transparent",
              color: "inherit",
              border: 0,
              textDecoration: "underline",
              cursor: "pointer",
            }}
          >
            Reîncearcă / Try again
          </button>
        </div>
      </body>
    </html>
  );
}
