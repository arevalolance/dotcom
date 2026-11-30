"use client";

import { useEffect, useRef } from "react";
import {
  X,
  Paintbrush,
  Eraser,
  PaintBucket,
  Undo2,
  Redo2,
  Fish,
} from "lucide-react";
import type { KoiDesign } from "@/lib/koi-design";
import { initStudio } from "./studio";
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
      <div className="studio-heading">
        <div>
          <h2 id="studio-title">Koi studio</h2>
          <p>
            Paint your koi and give it a name. It will swim here for the next
            visitor.
          </p>
        </div>
        <button
          type="button"
          id="close-studio"
          className="studio-icon"
          aria-label="Close koi studio"
        >
          <X aria-hidden="true" />
        </button>
      </div>
      <form>
        <fieldset>
          <div className="studio-workspace">
            <div className="fish-workspace">
              <div className="fish-preview">
                <canvas
                  id="paint-canvas"
                  tabIndex={0}
                  aria-label="Paint on the koi. Use arrow keys to move the brush and Space to paint."
                  aria-describedby="paint-tip"
                ></canvas>
                <div id="brush-cursor" hidden></div>
                <div className="view-switch" aria-label="Koi preview mode">
                  <button type="button" id="paint-view" aria-pressed="true">
                    Paint
                  </button>
                  <button type="button" id="swim-view" aria-pressed="false">
                    Test swim
                  </button>
                </div>
              </div>
              <div className="paint-toolbar">
                <div
                  className="paint-tools"
                  role="group"
                  aria-label="Painting tool"
                >
                  <button type="button" id="brush" aria-pressed="true">
                    <Paintbrush aria-hidden="true" />
                    Brush
                  </button>
                  <button type="button" id="eraser" aria-pressed="false">
                    <Eraser aria-hidden="true" />
                    Eraser
                  </button>
                  <button
                    type="button"
                    id="fill"
                    title="Fill the entire koi with this pigment"
                  >
                    <PaintBucket aria-hidden="true" />
                    Fill coat
                  </button>
                </div>
                <div className="history-tools">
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
              <p id="paint-tip">Drag across the fish to paint its markings.</p>
            </div>
            <div className="studio-controls">
              <label className="field-label" htmlFor="koi-source">
                Starting koi
              </label>
              <select id="koi-source"></select>
              <div className="pigment-label">
                <span className="field-label" id="pigment-label">
                  Pigment
                </span>
                <span id="pigment-name"></span>
              </div>
              <div id="pigments" role="group" aria-labelledby="pigment-label">
                <label
                  className="custom-pigment"
                  title="Choose a custom pigment"
                >
                  <span aria-hidden="true">+</span>
                  <input
                    type="color"
                    id="custom-ink"
                    aria-label="Custom pigment"
                    defaultValue="#c36b85"
                  />
                </label>
              </div>
              <span className="field-label" id="size-label">
                Brush size
              </span>
              <div
                className="brush-sizes"
                role="group"
                aria-labelledby="size-label"
              >
                <button type="button" data-radius="0" aria-pressed="false">
                  <i></i>Fine
                </button>
                <button type="button" data-radius="1" aria-pressed="true">
                  <i></i>Medium
                </button>
                <button type="button" data-radius="2" aria-pressed="false">
                  <i></i>Broad
                </button>
              </div>
            </div>
          </div>
          <div className="studio-footer">
            <div className="name-field">
              <label className="field-label" htmlFor="koi-name">
                Koi name
              </label>
              <input
                id="koi-name"
                required
                maxLength={36}
                placeholder="Name your koi"
                autoComplete="off"
              />
            </div>
            <button type="submit" className="release-button" id="release">
              <Fish aria-hidden="true" />
              <span id="release-label">Release into pond</span>
            </button>
          </div>
        </fieldset>
      </form>
      <p id="studio-error" role="alert" hidden></p>
    </dialog>
  );
}
