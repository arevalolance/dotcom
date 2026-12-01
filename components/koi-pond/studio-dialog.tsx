"use client";

import { useEffect, useRef } from "react";
import {
  ChevronDown,
  Dices,
  Eraser,
  Fish,
  MessageSquare,
  PaintBucket,
  Paintbrush,
  Plus,
  Redo2,
  Undo2,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { guestbookLimits, type KoiDesign } from "@/lib/koi-design";
import { initStudio } from "./studio";
import "allo-font";
import "./studio.css";

interface StudioProps {
  templates: KoiDesign["template"][];
  onRelease: (design: KoiDesign) => Promise<void>;
  onDismiss: () => void;
}

export default function StudioDialog({
  templates,
  onRelease,
  onDismiss,
}: StudioProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (dialogRef.current)
      return initStudio(dialogRef.current, templates, onRelease, onDismiss);
  }, [templates, onRelease, onDismiss]);

  return (
    <dialog ref={dialogRef} id="koi-studio" aria-labelledby="studio-title">
      <header className="studio-heading">
        <div>
          <h2 id="studio-title">Koi studio</h2>
          <p>Paint a koi for the next visitor to find.</p>
        </div>
        <button
          type="button"
          id="close-studio"
          className="studio-icon"
          aria-label="Close koi studio"
        >
          <X aria-hidden="true" />
        </button>
      </header>
      <form>
        <fieldset>
          <div className="studio-workspace">
            <div className="studio-preview-header">
              <label className="studio-template">
                <span className="sr-only">Starting koi</span>
                <Fish aria-hidden="true" />
                <select id="koi-source" />
                <ChevronDown aria-hidden="true" />
              </label>
              <div
                className="view-switch"
                role="group"
                aria-label="Koi preview mode"
              >
                <button type="button" id="paint-view" aria-pressed="true">
                  Paint
                </button>
                <button type="button" id="swim-view" aria-pressed="false">
                  Test swim
                </button>
              </div>
            </div>
            <div className="fish-preview">
              <canvas
                id="paint-canvas"
                tabIndex={0}
                aria-label="Paint on the koi. Use arrow keys to move the brush and Space to paint."
                aria-describedby="paint-tip"
              />
              <div id="brush-cursor" hidden />
              <p id="paint-tip">Drag on the koi to paint.</p>
            </div>
            <div className="paint-toolbar">
              <div
                className="paint-tools"
                role="group"
                aria-label="Painting tool"
              >
                <button type="button" id="brush" aria-pressed="true">
                  <Paintbrush aria-hidden="true" /> Brush
                </button>
                <button type="button" id="eraser" aria-pressed="false">
                  <Eraser aria-hidden="true" /> Eraser
                </button>
                <button
                  type="button"
                  id="fill"
                  title="Fill the entire koi with this pigment"
                >
                  <PaintBucket aria-hidden="true" /> Fill coat
                </button>
              </div>
              <div
                className="history-tools"
                role="group"
                aria-label="Stroke history"
              >
                <button
                  type="button"
                  id="undo"
                  className="studio-icon"
                  aria-label="Undo stroke"
                  title="Undo stroke"
                  disabled
                >
                  <Undo2 aria-hidden="true" />
                </button>
                <button
                  type="button"
                  id="redo"
                  className="studio-icon"
                  aria-label="Redo stroke"
                  title="Redo stroke"
                  disabled
                >
                  <Redo2 aria-hidden="true" />
                </button>
              </div>
            </div>
          </div>
          <div className="studio-settings">
            <div>
              <div className="studio-label">
                <span id="pigment-label">Pigment</span>
                <span id="pigment-name" />
              </div>
              <div id="pigments" role="group" aria-labelledby="pigment-label">
                <label
                  className="custom-pigment"
                  title="Choose a custom pigment"
                >
                  <Plus aria-hidden="true" />
                  <input
                    type="color"
                    id="custom-ink"
                    aria-label="Custom pigment"
                    defaultValue="#c36b85"
                  />
                </label>
              </div>
            </div>
            <div>
              <span className="studio-label" id="size-label">
                Brush size
              </span>
              <div
                className="brush-sizes"
                role="group"
                aria-labelledby="size-label"
              >
                <button type="button" data-radius="0" aria-pressed="false">
                  <i />
                  Fine
                </button>
                <button type="button" data-radius="1" aria-pressed="true">
                  <i />
                  Medium
                </button>
                <button type="button" data-radius="2" aria-pressed="false">
                  <i />
                  Broad
                </button>
              </div>
            </div>
          </div>
          <details className="guestbook-signature group border-t border-border">
            <summary className="flex min-h-11 items-center gap-2 cursor-pointer font-medium">
              <MessageSquare aria-hidden="true" />
              Sign the guestbook
              <span className="ml-auto text-xs font-normal text-muted-foreground">
                Optional
              </span>
              <ChevronDown
                aria-hidden="true"
                className="group-open:rotate-180"
              />
            </summary>
            <p className="mb-3 text-sm text-muted-foreground">
              Anyone who selects your koi in the pond can read your message and signature.
            </p>
            <label className="studio-label" htmlFor="guestbook-message">
              Message{" "}
              <span className="text-xs font-normal text-muted-foreground">
                Up to {guestbookLimits.message} characters
              </span>
            </label>
            <textarea
              id="guestbook-message"
              className="guestbook-input"
              rows={2}
              maxLength={guestbookLimits.message}
            />
            <label className="studio-label mt-3" htmlFor="guestbook-creator">
              Your name
            </label>
            <input
              id="guestbook-creator"
              className="guestbook-input mb-4"
              autoComplete="nickname"
              placeholder="Anonymous"
              maxLength={guestbookLimits.creator}
            />
          </details>
          <div className="studio-footer">
            <div className="name-field">
              <label className="studio-label" htmlFor="koi-name">
                Koi name
              </label>
              <div className="studio-name-input">
                <input
                  id="koi-name"
                  required
                  maxLength={36}
                  placeholder="Name your koi"
                  autoComplete="off"
                  spellCheck={false}
                />
                <button
                  type="button"
                  id="random-name"
                  aria-label="Suggest a random koi name"
                >
                  <Dices aria-hidden="true" /> Suggest
                </button>
              </div>
              <span id="name-suggestion" className="sr-only" role="status" />
            </div>
            <Button type="submit" className="rounded-full" id="release">
              <span id="release-label">Release into pond</span>
            </Button>
          </div>
        </fieldset>
      </form>
      <p id="studio-error" role="alert" hidden />
    </dialog>
  );
}
