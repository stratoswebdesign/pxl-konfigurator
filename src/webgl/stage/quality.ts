"use client";

/**
 * Quality tiers.
 *
 * Resolved once, from things the browser already tells every page: viewport
 * size, pointer type, reported core count, and the reduced-motion preference.
 * Nothing is probed, timed or reported anywhere — this is a rendering budget,
 * not a profile of the visitor.
 *
 * The governing constraint is fill rate, not geometry. The water is a
 * full-screen, multi-octave fragment shader, so device pixel ratio is the
 * single most expensive dial on the board: a 3× retina phone would otherwise
 * ask the GPU for nine times the shader work of the same layout at 1×, for a
 * surface whose highest-frequency content is deliberately soft. Hence the caps
 * below, which are well under `window.devicePixelRatio` on every modern
 * display and still resolve the hull edge cleanly.
 */

export type QualityTier = "high" | "medium" | "low";

export interface QualityProfile {
  tier: QualityTier;
  /** Upper bound handed to the renderer's DPR clamp. */
  maxDpr: number;
  /** Radial rings in the water disc. */
  rings: number;
  /** Angular segments in the water disc. */
  segments: number;
  /** Scales the number of wave octaves evaluated per fragment. */
  detail: number;
  /** Displace the water surface, or shade a flat plane. */
  vertexWaves: boolean;
  /** Draw the vessel's mirrored reflection. */
  reflection: boolean;
  /**
   * Fraction of the slot's device resolution the reflection is rendered at.
   *
   * §16 asks for a measured quality setting rather than a native-resolution
   * pass. Everything sampled out of this target is displaced by a wave normal
   * and averaged over three taps before it reaches a pixel, so resolution buys
   * far less here than it does anywhere else in the frame — and the pass is a
   * second draw of a 248 k-triangle model, which is the most expensive thing
   * the hero could possibly spend it on.
   */
  reflectionScale: number;
  /** MSAA samples on the reflection target. The silhouette is its whole job. */
  reflectionSamples: number;
  /** Longest edge of the vessel plate texture. */
  plateTextureWidth: number;
}

const PROFILES: Record<QualityTier, Omit<QualityProfile, "tier">> = {
  high: {
    maxDpr: 1.6,
    rings: 128,
    segments: 168,
    detail: 1,
    vertexWaves: true,
    reflection: true,
    reflectionScale: 0.5,
    reflectionSamples: 4,
    plateTextureWidth: 1049,
  },
  medium: {
    maxDpr: 1.35,
    rings: 96,
    segments: 120,
    detail: 0.68,
    vertexWaves: true,
    reflection: true,
    reflectionScale: 0.5,
    reflectionSamples: 2,
    plateTextureWidth: 1049,
  },
  low: {
    maxDpr: 1.2,
    rings: 64,
    segments: 80,
    detail: 0.42,
    // Off: the vertex pass only carries the silhouette of a 4.5 cm swell, and
    // the shading — which is analytic, per fragment — is unchanged without it.
    // All that is lost is a horizon line that undulates.
    vertexWaves: false,
    // On, even here. It is one small transparent quad with a cheap shader, and
    // it is the single strongest cue that the vessel is *in* the water rather
    // than in front of it. Dropping it to save a draw call would cost the
    // phone composition the one thing it is built around.
    //
    // It is now a second render of the vessel rather than a mirrored quad, so
    // the tier that cannot afford it pays a smaller target instead of losing
    // it: a third of the slot's device resolution and no multisampling. The
    // reflection is the strongest single cue that the boat is IN the river,
    // and a phone is where the composition depends on it most.
    reflection: true,
    reflectionScale: 0.34,
    reflectionSamples: 0,
    plateTextureWidth: 1049,
  },
};

/** A still frame costs one render, so it can afford the full treatment. */
const REDUCED_MOTION_PROFILE: Omit<QualityProfile, "tier"> = {
  ...PROFILES.high,
  maxDpr: 2,
};

export function detectQuality(reducedMotion: boolean): QualityProfile {
  if (typeof window === "undefined") return { tier: "high", ...PROFILES.high };
  if (reducedMotion) return { tier: "high", ...REDUCED_MOTION_PROFILE };

  const coarse = window.matchMedia("(pointer: coarse)").matches;
  const narrow = window.innerWidth < 768;
  const cores = navigator.hardwareConcurrency ?? 8;

  // Phones and low-core machines: the smaller composition, cheaply rendered.
  if ((coarse && narrow) || cores <= 4) return sharpened("low");
  // Tablets, and laptops that report a modest core count.
  if (coarse || cores <= 8) return sharpened("medium");

  return sharpened("high");
}

/**
 * 2026-12-16 — THE PIXEL RATIO FOLLOWS THE SCREEN'S SIZE, NOT ONLY ITS TIER. Artúr, on an iPhone: the boat was
 * "brutál pixeles". The tier caps were set for the Duna site's full-screen water, where a phone was held to 1.2 —
 * and on a 3× screen that is one rendered pixel to every two and a half shown, with no edge smoothing. A phone
 * screen holds few pixels, though: what the cap really guards is the canvas's total size. So a tier's cap is a
 * floor, and a small screen may go up to 2× as long as the canvas stays within what the desktop's high tier
 * draws (1440 × 900 at 1.6, about 3.3 megapixels). A phone gets 2×; a desktop keeps its own cap.
 */
const PIXEL_BUDGET = 1440 * 900 * 1.6 * 1.6;
const DPR_CEILING = 2;

function sharpened(tier: QualityTier): QualityProfile {
  const base = PROFILES[tier];
  const area = Math.max(1, window.innerWidth * window.innerHeight);
  const fits = Math.sqrt(PIXEL_BUDGET / area);
  const screen = window.devicePixelRatio || 1;
  const maxDpr = Math.min(screen, Math.max(base.maxDpr, Math.min(DPR_CEILING, fits)));
  return { tier, ...base, maxDpr: Math.max(1, maxDpr) };
}

/**
 * Development QA override: keep drawing even when the tab reports hidden.
 *
 * `StageRuntime` skips every frame while `document.hidden` is true, which is
 * correct — a backgrounded tab still gets rAF in some browsers and has nothing
 * to show for the work. It also makes the scene invisible to any *offscreen*
 * renderer: an automated browser capturing screenshots is, as far as the page
 * is concerned, permanently backgrounded, so the canvas never composes and
 * every review frame comes back showing the static fallback.
 *
 * `?render=always` turns the guard off, on the same terms as `?webgl=off` and
 * `?motion=reduce`: development only, stripped from production builds, and
 * reachable only on purpose.
 */
export function rendersWhenHidden(): boolean {
  if (process.env.NODE_ENV === "production") return false;
  if (typeof window === "undefined") return false;
  return new URLSearchParams(window.location.search).get("render") === "always";
}

/**
 * UNBLOCK react-three-fiber IN A TAB THAT REPORTS ITSELF HIDDEN. §23.
 *
 * ── WHAT IS ACTUALLY BROKEN, AS OPPOSED TO WHAT WAS ASSUMED ───────────────
 *
 * Three phases of this project have recorded that the WebGL scene cannot be
 * reviewed in an automated browser, and all three attributed it to
 * `document.hidden` and to requestAnimationFrame throttling. `rendersWhenHidden`
 * above was written for that diagnosis and it does not work, because the
 * diagnosis is incomplete.
 *
 * R3F's `<Canvas>` does not render its children until it has measured itself,
 * and it measures with a ResizeObserver. In a browser reporting a permanently
 * hidden document THE OBSERVER NEVER DELIVERS. The canvas keeps the HTML default
 * 300 × 150 backing store, R3F stays blocked, and `StageRuntime`,
 * `PxlProductScene` and the whole scene graph are NEVER MOUNTED. No flag inside
 * them can help; they do not exist. `?render=always` turns off a guard in a
 * callback that is never called, and `PxlProductScene`'s chunk is never even
 * fetched, because a lazy element that is not rendered is not loaded.
 *
 * Measured, in that state: the canvas element is 1280 × 720 in CSS and 300 × 150
 * in its backing store, and one synthetic `resize` takes it to 2048 × 1152 and
 * mounts everything.
 *
 * ── THE FIX, AND WHY IT IS SAFE ───────────────────────────────────────────
 *
 * react-use-measure — which R3F uses — re-measures on `resize` as well as on the
 * observer, so one synthetic event is enough. It retries on a backing-off timer
 * because the canvas may not be in the document on the first attempt, and it
 * stops as soon as the backing store is real.
 *
 * `setTimeout` rather than `requestAnimationFrame`, deliberately: rAF is the
 * other half of what is broken here.
 *
 * It is development-only and it is a no-op in a healthy tab, where the first
 * check already finds a measured canvas. §23 asks that production behaviour not
 * change, and in a production build this function's body is removed.
 */
const MEASUREMENT_KICKS = [0, 60, 200, 600, 1600] as const;

export function kickCanvasMeasurement(): void {
  if (process.env.NODE_ENV === "production") return;
  if (typeof window === "undefined") return;
  for (const delay of MEASUREMENT_KICKS) {
    window.setTimeout(() => {
      const canvas = document.querySelector("canvas");
      // A backing store still at the HTML default means R3F has not measured.
      if (canvas && canvas.width > 300) return;
      window.dispatchEvent(new Event("resize"));
    }, delay);
  }
}

/** WebGL2 with a working context, or the site keeps its Phase One hero. */
export function supportsWebGL(): boolean {
  if (typeof window === "undefined") return false;

  // Development QA override, matching the `?motion=reduce` convention Phase
  // One established: `?webgl=off` exercises the no-WebGL path on a machine
  // that has perfectly good WebGL. The fallback is the most important
  // behaviour in this layer and the hardest to reach by accident, so it needs
  // to be reachable on purpose. Stripped from production builds.
  if (process.env.NODE_ENV !== "production") {
    if (new URLSearchParams(window.location.search).get("webgl") === "off") return false;
  }

  try {
    const canvas = document.createElement("canvas");
    const gl = canvas.getContext("webgl2");
    if (!gl) return false;
    gl.getExtension("WEBGL_lose_context")?.loseContext();
    return true;
  } catch {
    return false;
  }
}
