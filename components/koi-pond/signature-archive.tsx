"use client";

import { useEffect, useState } from "react";
import Image from "next/image";
import DrawingReplay from "@/components/drawing-replay";
import { getGuestbookEntries } from "@/lib/db/actions";

export default function SignatureArchive() {
  const [open, setOpen] = useState(false);
  const [entries, setEntries] = useState<Awaited<
    ReturnType<typeof getGuestbookEntries>
  > | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!open || entries) return;
    let active = true;
    setFailed(false);
    getGuestbookEntries()
      .then((rows) => {
        if (active) setEntries(rows);
      })
      .catch(() => {
        if (active) setFailed(true);
      });
    return () => {
      active = false;
    };
  }, [open, entries]);

  return (
    <details
      className="text-xs text-muted-foreground"
      onToggle={(event) => setOpen(event.currentTarget.open)}
    >
      <summary className="w-fit cursor-pointer">
        Earlier guestbook signatures
      </summary>
      {open && (
        <div className="mt-2 max-h-64 overflow-y-auto">
          {entries === null && (
            <p role="status">
              {failed
                ? "Couldn’t load signatures. Reopen to retry."
                : "Loading signatures…"}
            </p>
          )}
          {entries?.length === 0 && <p>No earlier signatures.</p>}
          {entries?.map((entry) => (
            <article
              key={entry.id}
              className="space-y-1.5 border-t py-3 text-sm"
            >
              <div className="flex items-center gap-2">
                <span
                  className="size-2 shrink-0 rounded-full"
                  style={{ backgroundColor: entry.color }}
                />
                <strong className="break-all text-foreground">
                  {entry.name}
                </strong>
                <time
                  className="ml-auto shrink-0 text-xs"
                  dateTime={entry.createdAt.toISOString()}
                >
                  {entry.createdAt.toLocaleDateString(undefined, {
                    year: "numeric",
                    month: "short",
                    day: "numeric",
                  })}
                </time>
              </div>
              <p className="whitespace-pre-wrap break-words">{entry.message}</p>
              {entry.drawingCommands.length > 0 ? (
                <DrawingReplay
                  commands={entry.drawingCommands}
                  width={220}
                  height={160}
                />
              ) : (
                entry.drawingUrl && (
                  <Image
                    unoptimized
                    src={entry.drawingUrl}
                    alt={`Drawing by ${entry.name}`}
                    width={220}
                    height={160}
                  />
                )
              )}
            </article>
          ))}
        </div>
      )}
    </details>
  );
}
