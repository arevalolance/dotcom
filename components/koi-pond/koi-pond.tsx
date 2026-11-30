"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import dynamic from "next/dynamic";
import { Fish, Paintbrush } from "lucide-react";
import { listPond, releaseKoi } from "@/lib/db/koi";
import type { KoiDesign } from "@/lib/koi-design";
import { templateNames } from "@/lib/koi-coat";
import type { createWorld } from "./scene/world";
import SignatureArchive from "./signature-archive";
import styles from "./pond.module.css";

const StudioDialog = dynamic(() => import("./studio-dialog"), { ssr: false });
type World = ReturnType<typeof createWorld>;
type School = Awaited<ReturnType<typeof listPond>>;
type PondState =
  | { kind: "loading" }
  | { kind: "error"; message: string }
  | { kind: "ready"; world: World; school: School };

export default function KoiPond() {
  const sectionRef = useRef<HTMLElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const worldRef = useRef<World | null>(null);
  const [nearby, setNearby] = useState(false);
  const [studio, setStudio] = useState(false);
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
        );
        worldRef.current = world;
        setState({ kind: "ready", world, school });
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
    if (location.hash === "#studio")
      history.replaceState(history.state, "", "#guestbook");
  }, []);
  const release = useCallback(async (design: KoiDesign) => {
    const world = worldRef.current;
    const saved = await releaseKoi(design);
    if (!world || worldRef.current !== world) return;
    // Only start the keeper's walk once the shared guestbook has the painting.
    world.release(saved);
    setState((current) =>
      current.kind === "ready"
        ? {
            ...current,
            school: {
              ...current.school,
              fish: [
                saved,
                ...current.school.fish.filter((fish) => fish.id !== saved.id),
              ],
            },
          }
        : current,
    );
  }, []);

  const ready = state.kind === "ready" ? state : null;
  return (
    <section
      id="guestbook"
      ref={sectionRef}
      className={styles.pond}
      aria-labelledby="guestbook-title"
    >
      <header className={styles.heading}>
        <div>
          <h2 id="guestbook-title">Guestbook pond</h2>
          <p>Paint a koi and leave it swimming here.</p>
        </div>
        <button
          type="button"
          className={styles.design}
          disabled={!ready}
          onClick={() => setStudio(true)}
        >
          <Paintbrush size={15} aria-hidden="true" /> Design a koi
        </button>
      </header>
      <div className={styles.stage}>
        <canvas
          ref={canvasRef}
          role="img"
          aria-label="Overhead koi pond with an autumn maple and a footbridge. Tap the water to feed the koi."
        />
        {ready ? (
          <>
            <span className={styles.count}>
              {templateNames.length + ready.school.fish.length} koi
            </span>
            <button
              type="button"
              className={styles.feed}
              onClick={() => ready.world.feed()}
            >
              <Fish size={15} aria-hidden="true" /> Feed koi
            </button>
          </>
        ) : (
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
      {ready && ready.school.fish.length > 0 && (
        <div className={styles.school}>
          <details>
            <summary>Koi in this school ({ready.school.fish.length})</summary>
            <ul>
              {ready.school.fish.map((fish) => (
                <li key={fish.id}>{fish.name}</li>
              ))}
            </ul>
          </details>
          <nav aria-label="Schools of koi">
            {pages.length > 1 && (
              <button onClick={() => setPages((p) => p.slice(0, -1))}>
                Newer koi
              </button>
            )}
            {ready.school.next !== null && (
              <button
                onClick={() => setPages((p) => [...p, ready.school.next])}
              >
                Earlier koi
              </button>
            )}
          </nav>
        </div>
      )}
      <SignatureArchive />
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
