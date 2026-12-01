"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { listPond, releaseKoi } from "@/lib/db/koi";
import type { KoiDesign } from "@/lib/koi-design";
import type { createWorld } from "./scene/world";
import { KoiEntryButton, StillPondEntries, type KoiEntry } from "./koi-entry";
import styles from "./pond.module.css";

const StudioDialog = dynamic(() => import("./studio-dialog"), { ssr: false });
type World = ReturnType<typeof createWorld>;
type PondState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "still"; entries: KoiEntry[] }
  | { kind: "ready"; world: World; entries: KoiEntry[] };

export default function KoiPond() {
  const sectionRef = useRef<HTMLElement>(null);
  const bucketRef = useRef<HTMLButtonElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const [nearby, setNearby] = useState(false);
  const [bucket, setBucket] = useState<{
    x: number;
    y: number;
    width: number;
  } | null>(null);
  const [studio, setStudio] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<PondState>({ kind: "loading" });
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  const announce = useCallback((message: string) => {
    clearTimeout(timer.current);
    setNote(message);
    timer.current = setTimeout(() => setNote(""), 3500);
  }, []);

  useEffect(() => {
    const section = sectionRef.current;
    if (!section) return;
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setNearby(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(section);
    function checkStudioLink() {
      if (location.hash === "#studio") {
        section?.scrollIntoView({ block: "center" });
        setNearby(true);
        setStudio(true);
      }
    }
    checkStudioLink();
    window.addEventListener("hashchange", checkStudioLink);
    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", checkStudioLink);
      clearTimeout(timer.current);
    };
  }, []);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!nearby || !canvas) return;
    let active = true;
    setState({ kind: "loading" });
    setNote("");
    clearTimeout(timer.current);
    async function load(canvas: HTMLCanvasElement) {
      const [module, fish] = await Promise.all([
        import("./scene/world"),
        listPond(),
      ]);
      if (!active) return;
      const entries = fish.filter((koi) => koi.creator || koi.message);
      try {
        const world = module.createWorld(
          canvas,
          fish,
          () => announce("Food scattered"),
          (name: string, phase: string) =>
            announce(
              phase === "carrying"
                ? `The keeper is bringing ${name}.`
                : `${name} joined the pond.`,
            ),
          setBucket,
        );
        worldRef.current = world;
        setState({ kind: "ready", world, entries });
      } catch {
        setState({ kind: "still", entries });
      }
    }
    load(canvas).catch(() => {
      if (active)
        setState({ kind: "error", message: "The shared pond couldn’t load." });
    });
    return () => {
      active = false;
      worldRef.current?.dispose();
      worldRef.current = null;
    };
  }, [nearby, attempt, announce]);

  const dismiss = useCallback(() => {
    setStudio(false);
    const target = worldRef.current?.bucketParked
      ? bucketRef.current
      : sectionRef.current;
    target?.focus({ preventScroll: true });
    if (location.hash === "#studio")
      history.replaceState(history.state, "", "#guestbook");
  }, []);
  const release = useCallback(async (design: KoiDesign) => {
    const world = worldRef.current;
    const saved = await releaseKoi(design);
    if (!world || worldRef.current !== world) return;
    // Only start the keeper's walk once the shared guestbook has the painting.
    world.release(saved);
    if (saved.creator || saved.message) {
      setState((current) =>
        current.kind === "ready" && current.world === world
          ? {
              ...current,
              entries: [
                saved,
                ...current.entries.filter((entry) => entry.id !== saved.id),
              ],
            }
          : current,
      );
    }
  }, []);

  const ready = state.kind === "ready" ? state : null;
  return (
    <section
      id="guestbook"
      ref={sectionRef}
      className={styles.pond}
      tabIndex={-1}
      aria-label="Koi pond"
    >
      <div className={styles.stage}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Overhead koi pond with an autumn maple and a footbridge. Select a guest’s koi to read its message, or tap the water to feed the koi."
        />
        {ready?.entries.map((entry) => (
          <KoiEntryButton key={entry.id} entry={entry} world={ready.world} />
        ))}
        {ready && bucket && (
          <button
            ref={bucketRef}
            type="button"
            className={styles.bucket}
            style={{
              left: bucket.x + "%",
              top: bucket.y + "%",
              width: bucket.width + "%",
            }}
            aria-haspopup="dialog"
            aria-expanded={studio}
            onClick={() => setStudio(true)}
          >
            <span className={styles.bucketLabel}>Design your own koi</span>
          </button>
        )}
        {!ready && (
          <div
            className={
              state.kind === "still" ? styles.stillPond : styles.stageMessage
            }
          >
            {state.kind === "still" ? (
              <>
                <p>
                  The garden needs WebGL 2 to show the swimming koi.{" "}
                  <button
                    type="button"
                    onClick={() => setAttempt((n) => n + 1)}
                  >
                    Retry
                  </button>
                </p>
                <StillPondEntries entries={state.entries} />
              </>
            ) : state.kind === "error" ? (
              <>
                <span role="status">{state.message}</span>{" "}
                <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                  Retry
                </button>
              </>
            ) : (
              <span role="status">Opening the garden…</span>
            )}
          </div>
        )}
        <span role="status" className={styles.note}>
          {note}
        </span>
      </div>
      {ready && ready.entries.length > 0 && (
        <p className={styles.touchHint}>Tap the water to find messages.</p>
      )}
      {studio && ready && (
        <StudioDialog
          templates={ready.world.templates}
          onRelease={release}
          onDismiss={dismiss}
        />
      )}
    </section>
  );
}
