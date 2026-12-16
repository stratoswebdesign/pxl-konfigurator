"use client";

/**
 * SceneSlot — the seam for the Phase Two WebGL layer.
 *
 * Phase One ships zero 3D dependencies. But every place a real-time scene is
 * planned is already declared here, with:
 *
 *   • a measured, positioned box the renderer can project into,
 *   • the static art direction that currently occupies it (children), which
 *     doubles as the permanent no-WebGL / reduced-motion / low-power fallback,
 *   • a stable `scene` id, published on the DOM as `data-scene`.
 *
 * Phase Two built that renderer. <WebGLStage> mounts one fixed canvas at the
 * document root, subscribes here to find every registered box, and drives
 * cameras from their bounding rects. Nothing in the sections had to change: a
 * slot that gains a renderer hides its fallback via `data-scene-active`.
 */

import { useEffect, useRef, type ReactNode } from "react";
import styles from "./SceneSlot.module.css";

/**
 * Every scene the experience has.
 *
 * ── PHASE C7 §3 — AND IT IS TWO, NOT SEVEN ────────────────────────────────
 *
 * Phase One declared this list in full before any of it existed, which was the
 * right shape for a plan: seven slots, one per planned chapter, so a harness
 * could report what was MISSING rather than only what was present.
 *
 * Five of them are now gone, and the reason is that the thing they were a plan
 * FOR is not how this site works any more. `hero-vessel`, `product-morph`,
 * `material-explorer`, `drivetrain` and `wake-water` are five chapters of a
 * scrolling document, each with its own box, its own camera and its own scene
 * — and `current-proof` is one continuous world that contains every one of
 * those moments without a boundary between them. A declared slot for "the
 * Cabin ↔ Kadét transformation" is not a plan any more; it is an invitation to
 * rebuild, as a section, something the film already does better.
 *
 * WHAT IS LEFT IS THE TRUTH ABOUT THIS SITE. One film, on the homepage, and
 * one product scene, on the configurator.
 */
export type SceneId =
  /* THE CURRENT — the homepage. Sketch to wake on one continuous axis. See
     `webgl/scenes/current` and `components/current/CurrentFilm`. The id is
     unchanged from the prototype so that every capture script written between
     C3 and C6 still addresses it, which is what makes §67's comparison
     possible. */
  | "current-proof"
  /**
   * PHASE D1 — THE PRODUCT ROUTES' INSPECTION SCENE.
   *
   * A third slot, and the note above explains why adding one is not a
   * reversal of §3. What C7 deleted were five slots that were a PLAN for
   * chapters of a scrolling homepage, all of which the film now does better
   * without a boundary between them. This is not one of those: it is on a
   * different route, it shows a different thing — one boat, held still, from
   * five authored angles, cut on its own caprail — and it is the surface §11
   * asks the product pages to have. The homepage has no `product-inspection`
   * slot and this scene has no place on it.
   *
   * ONE ID FOR BOTH BOATS. Which boat is in it is `productView.variant`, not a
   * second id, because the two routes never coexist and a `cabin-inspection`
   * and a `kadet-inspection` would be one scene declared twice.
   */
  | "product-inspection"
  /**
   * PHASE D2 — THE CRAFT ROUTE'S LAYER READING.
   *
   * One boat, five material systems, one working light that picks out a system
   * at a time. It is on `/craft` and nowhere else, and it is a
   * different scene from `product-inspection` rather than a mode of it: the
   * product scene's whole apparatus is five camera positions and a clipping
   * plane, and this one's is an emphasis uniform per mesh and a 26 mm
   * separation. Sharing an id would mean one component with a branch in it,
   * which is the second monolith §50 forbids.
   */
  | "craft-layers"
  /**
   * PHASE D2 — THE MATERIALS ROUTE'S LIGHT INSPECTION.
   *
   * §13: *"The material remains still. The LIGHT changes."*  The object here
   * does not move at all — there is no camera control on the page — and what
   * the visitor drives is one rect-area light on an authored arc. It is a
   * third slot because it is a third ROOM: a dark studio with one softbox in
   * it, against the craft route's even inspection light.
   */
  | "material-light"
  /**
   * PHASE D3 — THE PROPULSION ROUTE'S TRANSOM-TO-THRUST SEQUENCE.
   *
   * One boat on the real river with the drive on its transom, five authored
   * cameras descending from the stern to the waterline, and two water channels
   * the visitor drives. It is on `/suzuki-marine` and nowhere else.
   *
   * ── AND IT IS THE ONE SLOT THAT MAY NOT EXIST AT ALL ──────────────────
   *
   * §6 requires the propulsion route to ship whether or not approved engine
   * geometry has arrived. On a public build the drive is a development proxy
   * that may not be shown, so the route renders its PHOTOGRAPHIC mode and does
   * not publish this slot — which is also how §50 is satisfied, because a slot
   * that is never published is a scene that is never mounted and a GLB that is
   * never fetched.
   */
  | "propulsion-system"
  /** Duna PXL — the real GLB, studio-lit, configurable. */
  | "pxl-product";

export interface SceneSlotMeta {
  id: SceneId;
  el: HTMLElement;
  /** Scroll progress 0–1 across the slot, maintained by the future renderer. */
  priority: number;
}

const registry = new Map<SceneId, SceneSlotMeta>();
const listeners = new Set<() => void>();

function publish(): void {
  listeners.forEach((fn) => fn());
}

/** Phase Two entry point: every slot currently mounted, in document order. */
export function getSceneSlots(): SceneSlotMeta[] {
  return [...registry.values()].sort((a, b) => a.priority - b.priority);
}

export function getSceneSlot(scene: SceneId): SceneSlotMeta | undefined {
  return registry.get(scene);
}

/**
 * Notified whenever a slot mounts or unmounts. The renderer lives outside
 * <main> and mounts independently of the sections, so it cannot assume a slot
 * exists when it starts — it waits to be told.
 */
export function subscribeSceneSlots(fn: () => void): () => void {
  listeners.add(fn);
  return () => {
    listeners.delete(fn);
  };
}

/**
 * Hand a slot over to the renderer, or give it back. Setting this fades out
 * the static art direction; clearing it (on WebGL failure, or a lost context)
 * brings the Phase One visual straight back.
 */
export function setSceneActive(scene: SceneId, active: boolean): void {
  const meta = registry.get(scene);
  if (!meta) return;
  if (active) meta.el.dataset.sceneActive = "true";
  else delete meta.el.dataset.sceneActive;
}

interface SceneSlotProps {
  scene: SceneId;
  /** Static art direction shown until (and unless) a renderer claims the slot. */
  children: ReactNode;
  /** Document-order hint for the renderer's scheduling. */
  priority?: number;
  /**
   * The slot takes pointer input, and a scene reads it from this element.
   *
   * The canvas cannot: it is one element covering every section of the site
   * and is `pointer-events: none` so that the document underneath keeps
   * working. A scene that wants to be turned by hand therefore listens on its
   * own slot, which is a normal box in normal flow — and needs the box to stop
   * behaving like text while it is being dragged.
   */
  interactive?: boolean;
  className?: string;
  /**
   * Accessible name for the box, when it is a product visualisation rather
   * than decoration. Set it and the slot becomes a single `img` node carrying
   * that sentence — which is what a screen reader should meet here, instead of
   * either a canvas it cannot read or a fallback photograph's alt text
   * describing a still that sighted users are no longer looking at.
   */
  label?: string;
}

export function SceneSlot({
  scene,
  children,
  priority = 0,
  interactive = false,
  className,
  label,
}: SceneSlotProps) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    registry.set(scene, { id: scene, el, priority });
    publish();
    return () => {
      registry.delete(scene);
      publish();
    };
  }, [scene, priority]);

  return (
    <div
      ref={ref}
      className={[styles.slot, interactive && styles.interactive, className]
        .filter(Boolean)
        .join(" ")}
      data-scene={scene}
      role={label ? "img" : undefined}
      aria-label={label}
    >
      {/* `data-scene-fallback`, so the capture harness has a stable hook.
          The class is a CSS-module hash and a QA selector written against a
          hash breaks on a build nobody changed — the same reasoning as
          `#hero-waterline` and `#hero-survivor`. What the harness needs to
          know is not that this element exists but WHEN IT HAS FINISHED
          LEAVING: handing the slot over starts a `--dur-3` crossfade, and a
          screenshot taken during it is a photograph of the static art
          direction blended over the live scene at whatever ratio the timing
          happened to land on. Two frames were lost to exactly that. */}
      <div
        className={styles.fallback}
        data-scene-fallback=""
        aria-hidden={label ? true : undefined}
      >
        {children}
      </div>
    </div>
  );
}
