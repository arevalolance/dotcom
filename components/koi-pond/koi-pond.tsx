"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { listPond, releaseKoi } from "@/lib/db/koi";
import type { KoiDesign } from "@/lib/koi-design";
import type { createWorld } from "./scene/world";
import styles from "./pond.module.css";

const StudioDialog = dynamic(() => import("./studio-dialog"), { ssr: false });
const bucketSeenKey = "pond.bucket.seen";
type World = ReturnType<typeof createWorld>;
type PondState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; world: World; next: number | null };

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
  const [hint, setHint] = useState<"new" | "available" | "dismissed">("new");
  const [pages, setPages] = useState<(number | null)[]>([null]);
  const [attempt, setAttempt] = useState(0);
  const [state, setState] = useState<PondState>({ kind: "loading" });
  const [note, setNote] = useState("");
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const before = pages[pages.length - 1];

  const announce = useCallback((message: string) => {
    clearTimeout(timer.current);
    setNote(message);
    timer.current = setTimeout(() => setNote(""), 3500);
  }, []);

  function enableBucketHint() {
    if (hint === "dismissed") setHint("available");
  }

  const openStudio = useCallback(() => {
    setHint("available");
    setStudio(true);
    try {
      localStorage.setItem(bucketSeenKey, "1");
    } catch {
      // The hint can still be dismissed for this visit if storage is disabled.
    }
  }, []);

  useEffect(() => {
    try {
      if (localStorage.getItem(bucketSeenKey)) setHint("available");
    } catch {
      // First-time guidance also works without browser storage.
    }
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
        openStudio();
      }
    }
    checkStudioLink();
    window.addEventListener("hashchange", checkStudioLink);
    return () => {
      observer.disconnect();
      window.removeEventListener("hashchange", checkStudioLink);
      clearTimeout(timer.current);
    };
  }, [openStudio]);

  useEffect(() => {
    if (!bucket || studio) return;
    function dismissHint(event: KeyboardEvent) {
      if (event.key === "Escape" && !event.defaultPrevented)
        setHint("dismissed");
    }
    document.addEventListener("keydown", dismissHint);
    return () => document.removeEventListener("keydown", dismissHint);
  }, [bucket, studio]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!nearby || !canvas) return;
    let active = true;
    setState({ kind: "loading" });
    setNote("");
    clearTimeout(timer.current);
    async function load(canvas: HTMLCanvasElement) {
      const [module, school] = await Promise.all([
        import("./scene/world"),
        listPond(before),
      ]);
      if (!active) return;
      try {
        const world = module.createWorld(
          canvas,
          school.fish,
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
        setState({ kind: "ready", world, next: school.next });
      } catch {
        setState({
          kind: "error",
          message:
            "The garden needs WebGL 2. Enable hardware acceleration to see the pond.",
        });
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
  }, [nearby, before, attempt, announce]);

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
          aria-label="Overhead koi pond with an autumn maple and a footbridge. Tap the water to feed the koi."
        />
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
            aria-labelledby="koi-bucket-label"
            aria-haspopup="dialog"
            aria-expanded={studio}
            data-hint={hint}
            onPointerEnter={enableBucketHint}
            onFocus={enableBucketHint}
            onClick={openStudio}
          >
            <span id="koi-bucket-label" className={styles.bucketLabel}>
              Design your own koi
            </span>
          </button>
        )}
        {!ready && (
          <div className={styles.stageMessage} role="status">
            {state.kind === "error" ? (
              <>
                {state.message}{" "}
                <button type="button" onClick={() => setAttempt((n) => n + 1)}>
                  Retry
                </button>
              </>
            ) : (
              "Opening the garden…"
            )}
          </div>
        )}
        <span role="status" className={styles.note}>
          {note}
        </span>
      </div>
      {ready && (pages.length > 1 || ready.next !== null) && (
        <nav className={styles.pagination} aria-label="Schools of koi">
          {pages.length > 1 && (
            <button onClick={() => setPages((p) => p.slice(0, -1))}>
              Newer koi
            </button>
          )}
          {ready.next !== null && (
            <button onClick={() => setPages((p) => [...p, ready.next])}>
              Earlier koi
            </button>
          )}
        </nav>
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
