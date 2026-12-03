"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { getLatestThread, createThread } from "@/lib/chat/thread-store";

export default function ChatRedirectPage() {
  const router = useRouter();
  const [ready, setReady] = useState(false);

  useEffect(() => {
    if (ready) return;
    setReady(true);

    (async () => {
      const latest = await getLatestThread();
      if (latest) {
        router.replace(`/chat/${latest.id}`);
      } else {
        const id = await createThread();
        router.replace(`/chat/${id}`);
      }
    })();
  }, [ready, router]);

  return (
    <div
      className="flex min-h-dvh items-center justify-center bg-background"
      role="status"
      aria-live="polite"
    >
      <div
        className="size-8 rounded-full border-2 border-gold/25 border-t-gold motion-safe:animate-spin"
        aria-hidden="true"
      />
      <span className="sr-only">Opening your conversations…</span>
    </div>
  );
}
