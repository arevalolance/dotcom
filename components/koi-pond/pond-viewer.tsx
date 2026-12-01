"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import {
  ChevronDown,
  EyeOff,
  Maximize,
  Minimize,
  Pause,
  Play,
} from "lucide-react"

import { listPond } from "@/lib/db/koi"

import type { createViewer } from "./scene/viewer"
import { shots } from "./viewer-shots"
import { skies, skyById } from "./viewer-skies"
import styles from "./viewer.module.css"

export function PondViewer({ initiallyClean }: { initiallyClean: boolean }) {
  const stage = useRef<HTMLElement>(null)
  const canvas = useRef<HTMLCanvasElement>(null)
  const viewer = useRef<ReturnType<typeof createViewer> | null>(null)
  const hideButton = useRef<HTMLButtonElement>(null)
  const tap = useRef<{ x: number; y: number } | null>(null)
  const [status, setStatus] = useState<"loading" | "ready" | "error">("loading")
  const [attempt, setAttempt] = useState(0)
  const [active, setActive] = useState<string | null>(shots[0].name)
  const [sky, setSky] = useState(skies[0])
  const [orbit, setOrbit] = useState(false)
  const [clean, setClean] = useState(initiallyClean)
  const [fullscreen, setFullscreen] = useState(false)
  const [canExpand, setCanExpand] = useState(false)

  useEffect(() => {
    const element = canvas.current
    if (!element) return
    let live = true
    const initialSky = skyById(new URLSearchParams(location.search).get("sky"))
    setSky(initialSky)
    setStatus("loading")
    Promise.all([import("./scene/viewer"), listPond()])
      .then(([{ createViewer }, fish]) => {
        if (!live) return
        viewer.current = createViewer(
          element,
          fish,
          () => setActive(null),
          initialSky
        )
        setStatus("ready")
      })
      .catch(() => {
        if (live) setStatus("error")
      })
    return () => {
      live = false
      viewer.current?.dispose()
      viewer.current = null
    }
  }, [attempt])

  const select = useCallback((shot: (typeof shots)[number]) => {
    viewer.current?.selectShot(shot)
    setActive(shot.name)
  }, [])

  const showControls = useCallback(() => {
    setClean(false)
    requestAnimationFrame(
      () => hideButton.current?.focus({ preventScroll: true })
    )
  }, [])
  const hideControls = useCallback(() => {
    setClean(true)
    canvas.current?.focus({ preventScroll: true })
  }, [])

  useEffect(() => {
    const sync = () => setFullscreen(Boolean(document.fullscreenElement))
    setCanExpand(document.fullscreenEnabled)
    document.addEventListener("fullscreenchange", sync)
    return () => document.removeEventListener("fullscreenchange", sync)
  }, [])

  useEffect(() => {
    function key(event: KeyboardEvent) {
      if (
        event.metaKey ||
        event.ctrlKey ||
        event.altKey ||
        event.defaultPrevented ||
        event.repeat ||
        status !== "ready"
      )
        return
      const digit = /^Digit([1-4])$/.exec(event.code)?.[1] ?? event.key
      if (/^[1-4]$/.test(digit)) {
        event.preventDefault()
        hideControls()
        select(shots[Number(digit) - 1])
      } else if (event.key.toLowerCase() === "h") {
        clean ? showControls() : hideControls()
      } else if (event.key === "Escape" && clean) {
        showControls()
      }
    }
    window.addEventListener("keydown", key)
    return () => window.removeEventListener("keydown", key)
  }, [clean, hideControls, select, showControls, status])

  return (
    <main
      ref={stage}
      className={styles.viewer}
      aria-label="Koi pond viewer"
      data-clean={clean}
      data-sky={sky.id}
    >
      <canvas
        ref={canvas}
        tabIndex={0}
        aria-label="Koi pond. Press 1 for Garden, 2 for Bridge, 3 for Water, or 4 for Overhead with the controls hidden. Drag or use arrow keys to orbit. Pinch, scroll, or use plus and minus to zoom. Press H or tap the touchscreen to restore the controls."
        onPointerDown={(e) => {
          tap.current =
            clean && e.isPrimary && e.pointerType !== "mouse"
              ? { x: e.clientX, y: e.clientY }
              : null
        }}
        onPointerCancel={() => {
          tap.current = null
        }}
        onPointerUp={(e) => {
          if (
            clean &&
            tap.current &&
            Math.hypot(e.clientX - tap.current.x, e.clientY - tap.current.y) < 5
          )
            showControls()
          tap.current = null
        }}
      />
      {!clean && (
        <header className={styles.header}>
          <div className={styles.heading}>
            <h1>Koi pond</h1>
            {status === "ready" && (
              <label className={styles.skyPicker}>
                <span>Sky</span>
                <select
                  value={sky.id}
                  onChange={(event) => {
                    const choice = skyById(event.target.value)
                    viewer.current?.setSky(choice)
                    setSky(choice)
                    const url = new URL(location.href)
                    url.searchParams.set("sky", choice.id)
                    history.replaceState(history.state, "", url)
                  }}
                >
                  {skies.map((choice) => (
                    <option key={choice.id} value={choice.id}>
                      {choice.name}
                    </option>
                  ))}
                </select>
                <ChevronDown size={13} aria-hidden="true" />
              </label>
            )}
          </div>
          {status === "ready" && (
            <div className={styles.tools}>
              <button
                ref={hideButton}
                type="button"
                onClick={hideControls}
                aria-keyshortcuts="H"
                title="Hide controls. Press H or tap the touchscreen to bring them back."
              >
                <EyeOff size={16} aria-hidden="true" /> Hide controls{" "}
                <kbd>H</kbd>
              </button>
              {canExpand && (
                <button
                  type="button"
                  aria-label={
                    fullscreen ? "Exit fullscreen" : "Enter fullscreen"
                  }
                  title={fullscreen ? "Exit fullscreen" : "Enter fullscreen"}
                  onClick={() => {
                    const change = document.fullscreenElement
                      ? document.exitFullscreen()
                      : stage.current?.requestFullscreen()
                    change?.catch(() => setCanExpand(false))
                  }}
                >
                  {fullscreen ? <Minimize size={16} /> : <Maximize size={16} />}
                </button>
              )}
            </div>
          )}
        </header>
      )}
      {status === "ready" ? (
        !clean && (
          <div className={styles.dock}>
            <div className={styles.controls}>
              <div
                className={styles.shots}
                role="group"
                aria-label="Camera views"
              >
                {shots.map((shot, i) => (
                  <button
                    type="button"
                    key={shot.name}
                    aria-pressed={active === shot.name}
                    aria-keyshortcuts={String(i + 1)}
                    title={shot.name + " (" + (i + 1) + ")"}
                    onClick={() => select(shot)}
                  >
                    {shot.name}
                  </button>
                ))}
              </div>
              <button
                className={styles.orbit}
                type="button"
                aria-pressed={orbit}
                onClick={() => {
                  viewer.current?.setOrbit(!orbit)
                  setOrbit(!orbit)
                }}
              >
                {orbit ? <Pause size={14} /> : <Play size={14} />} Orbit
              </button>
            </div>
            <p>
              <span className={styles.recordHint}>1–4 for a clean shot · </span>
              Drag to rotate <span>·</span> Scroll or pinch to zoom
            </p>
          </div>
        )
      ) : (
        <div
          className={clean && status === "loading" ? "sr-only" : styles.status}
          role="status"
        >
          {status === "loading" ? (
            "Opening the pond…"
          ) : (
            <>
              The pond couldn’t open. It needs WebGL 2.{" "}
              <button type="button" onClick={() => setAttempt(attempt + 1)}>
                Retry
              </button>
            </>
          )}
        </div>
      )}
    </main>
  )
}
