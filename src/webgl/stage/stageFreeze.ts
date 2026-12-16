"use client";

/**
 * THE ROUTE HAND-OFF FRAME.  PHASE C7 §26, §27, §28, §29.
 *
 * §27: *"When Cabin is the current product state, a route transition may
 * preserve camera, product crop, glass/detail into the Cabin product page. Do
 * not simply fade to black."*
 *
 * ── HOW A CAMERA IS PRESERVED ACROSS A ROUTE CHANGE ───────────────────────
 *
 * Not by rebuilding it on the other side. The Cabin page is Phase D (§78) and
 * has no scene in it; giving it one to receive a camera would be redesigning
 * it, which this phase is explicitly told not to do. And the canvas itself
 * cannot cross: `current-proof`'s slot unmounts with the homepage, and the
 * shared canvas clears the moment no slot is visible.
 *
 * So what crosses is the FRAME. At the instant the visitor activates a
 * gateway, the exact pixels they are looking at — the camera, the crop, the
 * glass, the water, the ink — are copied out of the drawing buffer and held
 * full-bleed over the navigation. The new route mounts underneath, and the
 * still dissolves off it.
 *
 * The visitor's experience is that the boat they were looking at stops, and
 * the product page resolves out of it. That is a preserved crop in the only
 * sense that matters — it is literally the same picture — and it is the
 * opposite of a fade to black, because the thing on screen throughout the
 * transition is the boat.
 *
 * ── THE ONE MOMENT THIS CAN BE READ ───────────────────────────────────────
 *
 * The canvas is created with `preserveDrawingBuffer: false`, which is correct
 * for a full-viewport canvas on every page of a site and means the drawing
 * buffer is valid only until the browser composites. `toDataURL` from a click
 * handler reads a blank buffer, reliably.
 *
 * `pxlSnapshot` solved this once already and this is the same technique
 * generalised: `StageRuntime` calls `captureStageFreeze` synchronously,
 * immediately after `gl.render`, and everything here is the machinery for
 * asking it to. The two are separate modules rather than one because they want
 * different outputs — the configurator wants a PNG blob a visitor can save,
 * and this wants a canvas it can paint immediately, in the same frame, without
 * waiting for an encoder.
 *
 * ── AND IF IT FAILS, THE NAVIGATION STILL HAPPENS ─────────────────────────
 *
 * Every path here resolves rather than throws, and the caller's response to a
 * null is to navigate normally with the site's own route veil. A hand-off is
 * an enhancement on a link; a link that does not work because a GPU read-back
 * failed is a broken link.
 */

import type { WebGLRenderer } from "three";
import type { SceneId } from "@/components/scene/SceneSlot";
import { invalidateStageScene } from "./sceneRegistry";
import type { SlotBounds } from "./stageState";

/**
 * Longest edge of the held frame, in device pixels.
 *
 * Smaller than the configurator's 2400: this is shown for 700 ms at viewport
 * size and then thrown away, so anything past a retina viewport is memory
 * nobody looks at. 1800 covers a 2× 1440-wide laptop at full width.
 */
const MAX_EDGE = 1800;

/** Frames to wait before giving up and letting the link behave normally. */
const TIMEOUT_MS = 700;

interface Pending {
  id: SceneId;
  resolve: (frame: HTMLCanvasElement | null) => void;
  timer: number;
}

let pending: Pending | null = null;

/** True when the render loop should copy this scene out on its next draw. */
export function stageFreezePending(id: SceneId): boolean {
  return pending !== null && pending.id === id;
}

/**
 * Ask for the next drawn frame of `id`, as a canvas.
 *
 * Resolves with null if the scene is not drawing, the frame never arrives, or
 * the browser refuses the read-back. Callers must handle null.
 */
export function requestStageFreeze(id: SceneId): Promise<HTMLCanvasElement | null> {
  if (typeof window === "undefined") return Promise.resolve(null);
  settle(null);
  return new Promise<HTMLCanvasElement | null>((resolve) => {
    const timer = window.setTimeout(() => settle(null), TIMEOUT_MS);
    pending = { id, resolve, timer };
    /* The film is an animated scene and is drawing anyway — but it is allowed
       to stop under the footer (§40, §41), and a request made there would wait
       for a frame that has no reason to happen. */
    invalidateStageScene(id);
  });
}

function settle(frame: HTMLCanvasElement | null): void {
  if (!pending) return;
  const { resolve, timer } = pending;
  pending = null;
  window.clearTimeout(timer);
  resolve(frame);
}

/**
 * Copy a scene's rectangle out of the drawing buffer.
 *
 * Called from the render loop, immediately after that scene has been drawn,
 * and from nowhere else. The `drawImage` is synchronous, which is the part
 * that has to happen inside the frame; the canvas it writes into is ours and
 * outlives the composite.
 */
export function captureStageFreeze(
  id: SceneId,
  gl: WebGLRenderer,
  bounds: SlotBounds,
): void {
  if (!pending || pending.id !== id) return;
  try {
    const source = gl.domElement;
    const dpr = gl.getPixelRatio();
    const sx = Math.round(bounds.left * dpr);
    const sy = Math.round(bounds.top * dpr);
    const sw = Math.round(bounds.width * dpr);
    const sh = Math.round(bounds.height * dpr);
    if (sw < 8 || sh < 8) return settle(null);

    const scale = Math.min(1, MAX_EDGE / Math.max(sw, sh));
    const out = document.createElement("canvas");
    out.width = Math.round(sw * scale);
    out.height = Math.round(sh * scale);
    const ctx = out.getContext("2d");
    if (!ctx) return settle(null);
    ctx.drawImage(source, sx, sy, sw, sh, 0, 0, out.width, out.height);
    settle(out);
  } catch {
    settle(null);
  }
}
