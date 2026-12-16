"use client";

/**
 * The bridge between the page and the renderer.
 *
 * Everything that changes per frame — scroll progress, the measured position
 * of a SceneSlot, the size of the viewport — lives in this plain mutable
 * object, not in React state. A `setState` per frame would re-render the tree
 * sixty times a second to move a camera, which is the single most common way
 * a React 3D scene ends up janky. GSAP writes here; `useFrame` reads here;
 * React is only told about things that change a handful of times per session
 * (visibility, quality tier, whether a scene is mounted at all).
 */

import type { SceneId } from "@/components/scene/SceneSlot";
import type { QualityTier } from "./quality";

export interface SlotBounds {
  /** Slot top edge, in CSS pixels from the top of the viewport. */
  top: number;
  left: number;
  width: number;
  height: number;
  /** True once the slot has been measured at a usable size. */
  measured: boolean;
  /** Inside the viewport, plus a margin — see `measureSlot`. */
  visible: boolean;
}

/** How the vessel is currently represented. This governs the camera limits. */
export type VesselSource = "plate" | "model" | "loading" | "error";

/** Why the renderer is, or isn't, running. Surfaced by the debug panel. */
export type WebGLStatus = "boot" | "running" | "unsupported" | "lost" | "failed";

export interface StageState {
  /** 0 → 1 across the hero's scroll range. The scene's master clock. */
  heroProgress: number;
  /**
   * 0 → 1 across chapter 11's scroll range. The closing scene's master clock.
   *
   * A SECOND NUMBER RATHER THAN MORE OF THE FIRST, and the distinction is the
   * same one that decides which chapters share a scene. `heroProgress` runs
   * 0 → 2 because chapters 01 and 02 are one continuous sequence in one sticky
   * stage, and the claim of that hand-off is that nothing was swapped. Chapter
   * 11 is a different slot, fourteen screens away, and the visitor can be
   * looking at neither, either or — during a fast scroll on a short page — at
   * the tail of one while the other is measuring itself. One shared progress
   * would make those two states the same state.
   */
  departureProgress: number;
  /**
   * 0 → 2 across THE CURRENT / PROTOTYPE II's own range.
   *
   * A third number for the same reason `departureProgress` is a second one:
   * the prototype is a separate route with a separate slot, and one shared
   * progress would make two unrelated states the same state. Scene 01 occupies
   * the first unit and Scene 02 the second, and they are one axis on purpose —
   * §2 asks that the visitor not feel a chapter boundary, and the cheapest way
   * to guarantee that is for there not to be one.
   */
  proofProgress: number;
  /** Seconds since the stage started, paused when nothing is visible. */
  time: number;
  /** Viewport, in CSS pixels. */
  viewportWidth: number;
  viewportHeight: number;
  /** Device pixel ratio actually handed to the renderer, after clamping. */
  dpr: number;
  /** Measured bounds of each registered SceneSlot, refreshed every frame. */
  slots: Partial<Record<SceneId, SlotBounds>>;
  /** Set by the renderer once it has drawn a frame the visitor can trust. */
  ready: boolean;

  quality: QualityTier;
  reducedMotion: boolean;
  status: WebGLStatus;
  vesselSource: VesselSource;

  /** Rolling frame time in milliseconds. Debug only — nothing renders off it. */
  frameMs: number;
  /** Read back from the renderer's own counters after the last frame. */
  drawCalls: number;
  triangles: number;

  /**
   * WHERE THE SCENE PUT THE RIVER, last frame.
   *
   * Published by `HeroVesselScene` so the relationship between the canvas and
   * the drawn line is an observable number rather than an assumption. `wanted`
   * is the canonical fraction the stylesheet is hung against; `actual` is where
   * the solved camera really lands the vessel's waterline. They should agree to
   * well inside a pixel, and `npm run home:qa` fails if they do not — which is
   * the regression test for a class of defect that had previously survived two
   * phases precisely because each half of it was internally consistent.
   */
  /**
   * THE REFLECTION PASS, AS A COST. §35.
   *
   * Published rather than assumed, for the same reason `water` is: a second
   * render of a 248 k-triangle model is the single largest thing this scene
   * spends a frame on, and "half resolution" is a claim until something states
   * the pixels. Zeroes mean the pass is not running — no model, no WebGL, or a
   * quality tier that has switched it off.
   */
  reflection: {
    /** Device pixels of the target actually allocated. */
    width: number;
    height: number;
    /** The fraction of the slot's device resolution that represents. */
    scale: number;
  };

  /**
   * THE WATER PASS, AS A COST. PHASE C5.1 §28–§32.
   *
   * Same contract as `reflection` above and for the same reason: "the water is
   * rendered at a lower internal resolution" is a claim, and a claim about
   * pixels has to be answerable in pixels. `scale` 0 means the pass is not
   * running and the surface is drawing itself inline at full resolution.
   */
  waterPass: {
    /** Device pixels of the target actually allocated. */
    width: number;
    height: number;
    /** The fraction of it the last frame drew into. 0 when the pass is off. */
    scale: number;
  };

  /**
   * THE PROTOTYPE'S INSTRUMENTS. §28, §29.
   *
   * The interface on `/prototype/the-current` is instrumentation rather than
   * layout, and instrumentation that is guessing is decoration. Every number
   * the station rule and the draft scale display is written here by the scene's
   * own update, off the camera it actually drew with.
   */
  proof: {
    /** Eye height above the waterline datum, metres. Goes negative at §13. */
    eye: number;
    /** Longitudinal position of the camera in the vessel's frame, metres. */
    station: number;
    /** §7's formation, 0 → 1. */
    form: number;
    /** 1 the inspection world, 0 the Danube. */
    paper: number;
    /** §22 — the hall's own light level, 0 standby, 1 full. */
    room: number;
    submerge: number;
    /** Metres from the look-at point. */
    distance: number;
    /** PHASE C3 §34 — 0 the Cabin, 1 the Kadét. */
    variant: number;
    /** PHASE C5 §11–§16 — 0 assembled, 1 fully opened, 2 assembled again. */
    craft: number;
    /** PHASE C5 §30 — 0 the product line, 1 the Danube. */
    origin: number;
    /**
     * PHASE C5 §28 — how far the product line has left the product.
     *
     * PHASE C7 §62 published it. It was authored from the first origin
     * keyframe and read only inside the scene, which was sufficient while the
     * only consumer was a shader — and is not sufficient for the authority
     * overlay, whose entire job is to say which classified component is
     * contributing to the current frame. The route's geometry is on screen
     * from the moment the sheer starts to leave the hull, which is `escape`,
     * a third of a unit before `origin` moves at all.
     */
    escape: number;
    /**
     * PHASE C5 §48 — how hard the propeller is working. 0 at rest, 1 thrust.
     *
     * Published in C7 for the same reason `escape` is: the propulsion module
     * is PROVISIONAL, the overlay has to be able to say when it is visible,
     * and "when the drive is turning" is the honest answer to that. Note that
     * this is deliberately not `speed` — see `ProofState.thrust`.
     */
    thrust: number;
    /* ── PHASE C6 — THE FINAL ACT'S FOUR CHANNELS ─────────────────────────
       Read by the prototype's head-up display, which cuts every one of its
       windows in these rather than in `proofProgress`. A window cut in the
       axis is a window that has to be re-cut by hand every time a keyframe
       moves; a window cut in the state is one that cannot come apart from the
       picture it is a caption on. The defect that motivates the rule is in
       `marks.ts` — a label keyed on the axis that ended up on the wrong
       frame at both ends of a re-authored chapter. */
    /** §9 — how far the wake is carrying its own history. */
    heritage: number;
    /** §14 — the one recognition beat. */
    award: number;
    /** §31 — 0 physical wake, 1 the surviving trace. */
    trace: number;
    /** §38 — how far the world has settled under the footer. */
    settle: number;
    /**
     * §28 — HOW ALONE THE RIVER IS. 0 the page is present, 1 nothing but water.
     *
     * *"After the vessel disappears: NO COPY. NO CTA. NO BUTTON. NO DATE. NO
     * AWARD."* Four of those five are windows that are already closed by then
     * and the fifth never opens until later, so the only thing left on screen
     * through the silence beat is the identity — two words of brand, 10 px, in
     * the top corner, which have been there since the first frame of the film.
     *
     * They are copy. §28 does not have a clause for "except the wordmark", and
     * the beat it is protecting is the single emotional payload of the whole
     * ending: the boat is gone, and for three quarters of a viewport there is
     * nothing in the world but a river and the mark a boat left on it. Two
     * words in the corner are the difference between that and a web page with
     * a very good picture on it.
     *
     * So the identity leaves too, and comes back with the footer. It is
     * derived here rather than in the interface because it is a statement
     * about the SCENE — how high the camera is, and how far the world has
     * settled — and the interface has no business deciding either.
     */
    alone: number;
  };

  water: {
    /** Canonical fraction of slot height. See `HERO_WATERLINE`. */
    wanted: number;
    /** Measured back off the camera the scene actually drew with. */
    actual: number;
    /** The true horizon, same units. Always above `actual`. */
    horizon: number;
    composition: "desktop" | "mobile";
  };
}

export const stage: StageState = {
  heroProgress: 0,
  departureProgress: 0,
  proofProgress: 0,
  time: 0,
  viewportWidth: 0,
  viewportHeight: 0,
  dpr: 1,
  slots: {},
  ready: false,
  quality: "high",
  reducedMotion: false,
  status: "boot",
  vesselSource: "loading",
  frameMs: 0,
  drawCalls: 0,
  triangles: 0,
  reflection: { width: 0, height: 0, scale: 0 },
  waterPass: { width: 0, height: 0, scale: 0 },
  proof: {
    eye: 0, station: 0, form: 0, paper: 1, room: 0, submerge: 0, distance: 0,
    variant: 0, craft: 0, origin: 0, escape: 0, thrust: 0,
    heritage: 0, award: 0, trace: 0, settle: 0, alone: 0,
  },
  water: { wanted: 0, actual: 0, horizon: 0, composition: "desktop" },
};

const EMPTY: SlotBounds = {
  top: 0,
  left: 0,
  width: 0,
  height: 0,
  measured: false,
  visible: false,
};

export function slotBounds(scene: SceneId): SlotBounds {
  return stage.slots[scene] ?? EMPTY;
}

/**
 * Measure a slot against the viewport.
 *
 * `visible` carries a generous margin: a scene one third of a screen away is
 * about to arrive, and the first frame the visitor sees should not be the one
 * where the water is still composing itself. Outside that margin the scene is
 * skipped entirely — no camera update, no draw call.
 */
export function measureSlot(scene: SceneId, el: HTMLElement): SlotBounds {
  const rect = el.getBoundingClientRect();
  const margin = stage.viewportHeight * 0.35;
  const usable = rect.width > 1 && rect.height > 1;
  const next: SlotBounds = {
    top: rect.top,
    left: rect.left,
    width: rect.width,
    height: rect.height,
    measured: usable,
    visible: usable && rect.bottom > -margin && rect.top < stage.viewportHeight + margin,
  };
  stage.slots[scene] = next;
  return next;
}

export function readViewport(): void {
  stage.viewportWidth = window.innerWidth;
  stage.viewportHeight = window.innerHeight;
}
