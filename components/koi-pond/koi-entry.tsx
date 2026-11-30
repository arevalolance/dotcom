"use client";

import { useLayoutEffect, useRef, useState } from "react";
import { Arrow, Close } from "@radix-ui/react-popover";
import { X } from "lucide-react";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import type { KoiDesign } from "@/lib/koi-design";
import type { createWorld } from "./scene/world";
import styles from "./pond.module.css";

export type KoiEntry = Pick<KoiDesign, "id" | "name" | "message" | "creator">;

function EntryText({ entry }: { entry: KoiEntry }) {
  return (
    <>
      <h3 className="pr-7 font-semibold">{entry.name}</h3>
      <p className="text-xs text-muted-foreground">
        By {entry.creator ?? "Anonymous"}
      </p>
      {entry.message && (
        <p className="mt-2 whitespace-pre-wrap">{entry.message}</p>
      )}
    </>
  );
}

export function KoiEntryButton({
  entry,
  world,
}: {
  entry: KoiEntry;
  world: ReturnType<typeof createWorld>;
}) {
  const buttonRef = useRef<HTMLButtonElement>(null);
  useLayoutEffect(() => {
    if (buttonRef.current) return world.bindEntryButton(entry.id, buttonRef.current);
  }, [entry.id, world]);
  return (
    <Popover onOpenChange={(open) => world.readEntry(entry.id, open)}>
      <PopoverTrigger asChild>
        <button
          type="button"
          ref={buttonRef}
          data-koi-entry=""
          className={styles.fishButton}
          aria-label={`Read guestbook entry from ${entry.name}`}
          onPointerEnter={(event) => {
            if (event.pointerType !== "touch") world.hoverEntry(entry.id);
          }}
          onPointerLeave={() => world.hoverEntry(null)}
          onFocus={(event) =>
            world.focusEntry(
              event.currentTarget.matches(":focus-visible") ? entry.id : null,
            )
          }
          onBlur={() => world.focusEntry(null)}
        >
          <span className={styles.letterTarget} aria-hidden="true" />
        </button>
      </PopoverTrigger>
      <PopoverContent
        side="top"
        sideOffset={5}
        collisionPadding={12}
        aria-label={`Guestbook entry from ${entry.name}`}
        className="w-64 max-w-[calc(100vw-24px)] p-0 text-sm [overflow-wrap:anywhere]"
      >
        <div className="max-h-[var(--radix-popover-content-available-height)] overflow-y-auto p-3">
          <EntryText entry={entry} />
        </div>
        <Close
          className="absolute right-1.5 top-1.5 grid size-8 cursor-pointer place-items-center rounded-full hover:bg-muted"
          aria-label="Close entry"
        >
          <X size={15} aria-hidden="true" />
        </Close>
        <Arrow className="fill-popover" />
      </PopoverContent>
    </Popover>
  );
}

export function StillPondEntries({ entries }: { entries: KoiEntry[] }) {
  const [index, setIndex] = useState(0);
  if (!entries.length) return null;
  return (
    <div className="mx-auto mt-3 w-full max-w-64 border-t border-border pt-2 text-left text-sm [overflow-wrap:anywhere]">
      <div aria-live="polite">
        <EntryText entry={entries[index]} />
      </div>
      {entries.length > 1 && (
        <button
          type="button"
          onClick={() => setIndex((i) => (i + 1) % entries.length)}
          className="mt-2"
        >
          Next koi
        </button>
      )}
    </div>
  );
}
