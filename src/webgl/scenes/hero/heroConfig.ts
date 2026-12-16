/**
 * HERO — the authored numbers.
 *
 * Everything the sequence does is a keyframe in this file. No component below
 * invents a position, an angle, a colour or a duration; they interpolate what
 * is written here. That is the difference between a scene that can be
 * art-directed and one that can only be debugged.
 */

import { Color, Vector3 } from "three";

/* ── Palette ─────────────────────────────────────────────────────────────────
   Resolved from tokens.css, not approximated. `zenith` *is* `--depth`, which
   is also the hero section's background: above the horizon the canvas and the
   DOM are the same colour, so the band has no visible top edge.

   Colours are constructed through THREE.Color, which — with the colour
   management react-three-fiber enables by default — converts these sRGB hex
   values into the renderer's linear working space. The output transform puts
   them back. `--depth` in, `--depth` out.                                    */

export const PALETTE = {
  /** --depth */
  zenith: new Color("#0a0e0f"),
  /** Overcast lift at the horizon: the Danube's green-black, one step up. */
  horizon: new Color("#1d2725"),
  /** The far shore, standing on the horizon. Barely above the water itself. */
  bank: new Color("#0c1211"),
  /** Late-day key through cloud. Never warm, never bright. */
  key: new Color("#7d8a80"),
  /** The body of the river, looking straight down into it. */
  deep: new Color("#060a0b"),
  /** Light that comes back *out* of the water off a wave face. */
  scatter: new Color("#17211f"),
  /** Aerated water. Overcast, so it is bone rather than white. */
  foam: new Color("#c6cbc4"),
  /** --signal. The colour the wake becomes when it hands over to the DOM. */
  line: new Color("#f1f0eb"),
  /** --paper. The colour the surviving annotation line is set against. */
  paper: new Color("#f1f0eb"),
  /** --ink. The colour the surviving line becomes once the ground is light. */
  ink: new Color("#101111"),
} as const;

/* ── THE INSPECTION WORLD ────────────────────────────────────────────────────
   THE CURRENT §9. The other end of proof moment B, and it is a WORLD rather
   than a background colour.

   The old chapter 02 crossed to one flat `--paper`, which is the correct
   colour for a sheet of paper and the wrong thing entirely for a space: mixing
   every part of a scene toward a single constant is how a river becomes a grey
   card with a boat standing on it, and it is exactly the "presentation slide"
   structure this reset exists to delete. So the ivory end state is authored
   the way the river is authored — as a small palette with a top, a fold and a
   floor, which a gradient can be built out of and light can be read against.

   WARM, AND NOT WHITE. `#f1f0eb` is the site's paper and it is very nearly
   neutral; a studio painted in it reads as an infinity cyc, which §9 rules out
   by name. Everything below is pulled toward the timber the boat is trimmed in
   — three to five points of yellow-red over the blue — which is what makes the
   space feel architectural rather than rendered, and what keeps a white hull
   from disappearing into its own background.

   NOT A SECOND SCENE. These are mixed INTO the same functions the river uses,
   fragment by fragment, on the same `uPaper` the whole world crosses on. There
   is no ivory layer to fade up; there is one atmosphere whose material state
   travels. See `dunaInspectionSky` and the studio branch of the water. */
export const INSPECTION = {
  /** The soft field overhead. The large diffuse source, seen directly. */
  zenith: new Color("#f2ede4"),
  /** Where the space folds down. A touch deeper, and warmer than the top. */
  horizon: new Color("#e7dfd0"),
  /** The body of the inspection ground, directly under the vessel. */
  floor: new Color("#d9cfbb"),
  /**
   * The ground far from the subject — the far edge of the sweep.
   *
   * IT IS THE WIDEST INTERVAL IN THIS PALETTE, and the first version of it was
   * not. Four colours within eight levels of each other produced a room with no
   * value structure in it, and a near-white hull standing in that room had
   * nothing to be a value against: measured off the capture, the topsides came
   * back at 0.93 relative luminance against a floor at 0.84, and the chine, the
   * tumblehome and the run of the sheer were all inside that nine per cent.
   * §11's "ivory background and white hull must not merge into one shape",
   * arrived at by being too polite about the background.
   *
   * Deepening the far end of the sweep fixes it without touching the hull, the
   * key or the exposure: the ground the vessel is seen against now falls away
   * from a warm ivory under the boat to something a third darker at the edges
   * of the frame, which is what a cyclorama actually does and what gives a
   * white object a room to be white IN.
   */
  far: new Color("#c3b69c"),
} as const;

/**
 * The key light direction.
 *
 * Low (y = 0.13) and behind the vessel's departure side, so its specular path
 * on the water runs from the horizon toward the camera through the area the
 * wake will open into. The sky's own broad lobe lifts that same quadrant, which
 * is what silhouettes the dark hull without lighting anything artificially.
 */
export const KEY_DIR = new Vector3(-0.45, 0.13, -0.88).normalize();

/* ── The vessel in the world ───────────────────────────────────────────────
   +X is downstream and screen-right; the vessel's bow points that way, which
   is the direction the studio plate was photographed facing. The wake
   therefore opens astern, to screen-left, across the frame the boat is
   leaving. The camera sits on +Z.                                            */

export const VESSEL = {
  /**
   * Length overall of the vessel, metres — the world scale everything else is
   * solved against.
   *
   * This was 6.72 until the model arrived, and 6.72 was never a measurement.
   * It was an assumption written into `build-vessel-plate.mjs`: "the 6.1 in the
   * name is the hull; the plate also carries the teak bathing platform, so the
   * matte is wider than the hull LOA." The delivered geometry says the opposite
   * — 6.127 m overall, of which the hull is 5.39 m and the platform 0.74 m — so
   * 6.1 is the OVERALL length and the platform is inside it, not added to it.
   *
   * The official specification confirms 6.10 m LOA, and that is now the
   * canonical figure: wake wavelengths, water scale and every camera distance
   * in this file are derived from it. The old number made all of them 10% too
   * large, against a boat that does not exist.
   *
   * `hullHalf` below was already 3.05 — half of 6.10 — which is why the wake
   * footprint looked right while the plate did not.
   */
  length: 6.10,
  /** Transom inset from the matte's stern edge — where the wake is born. */
  transomInset: 0.28,
  /** Hull footprint on the water, half-extents along × across, metres. */
  hullHalf: [3.05, 1.12] as const,
  /** How deep the hull dissolves into the surface, metres. */
  waterline: 0.16,
  /** Sink the plate slightly so the surface closes over its cut edge. */
  drop: 0.05,
} as const;

/**
 * How far the camera may swing when the vessel is a photograph.
 *
 * A plate has one point of view baked into it. Authored azimuths below carry
 * the full cinematic intent — around 24° of travel — and are scaled by this
 * factor while the vessel is a plate, which lands them at roughly 8°: enough
 * that the camera is unmistakably moving relative to the water and the wake,
 * far short of the angle at which a flat element starts to shear.
 *
 * When `Duna61Cabin.glb` arrives, `VesselModel` reports `source: "model"` and
 * the scale becomes 1. Nothing else in the choreography changes.
 */
export const AZIMUTH_SCALE = { plate: 0.34, model: 1 } as const;

/* ── Camera states ──────────────────────────────────────────────────────────

   Authored in the terms a camera operator would use, not as raw matrices:
   where the camera stands (height above the water, distance out, angle round),
   what it is pointed at, and how long the lens is. Interpolating *these*
   is what keeps the boat's proportions believable — lerping two world-space
   positions and two look-at targets does not, because the distance to the
   subject drifts and the vessel breathes in and out of the frame.

   `hfov` is the HORIZONTAL field of view. The band is a 3.5:1 letterbox on a
   laptop and closer to 1.5:1 on a phone; locking the horizontal angle is what
   keeps a 6.72 m boat the same fraction of the frame's *width* on both, which
   is the dimension the eye judges a hull's length against.                    */

export interface CameraState {
  /** Where in the hero's 0–1 scroll range this composition is exact. */
  at: number;
  /** Degrees around the vessel. 0 is dead abeam; negative swings astern. */
  azimuth: number;
  /** Eye height above the waterline, metres. */
  height: number;
  /** Horizontal distance from the look-at point, metres. */
  distance: number;
  /** Horizontal field of view, degrees. */
  hfov: number;
  /**
   * DERIVED — do not author this.
   *
   * The look-at height is solved by `applyState` from `HERO_WATERLINE`, so that
   * the surface of the river lands on the same fraction of the frame that the
   * stylesheet hangs the drawn hairline, the wordmark and the DOM wake against.
   * It is the one field of this interface the camera rig *computes*; the value
   * in the literals below is `0` and is overwritten every frame.
   *
   * It stays on the interface because the solved number is what the QA probe
   * reads back to check the canvas and the CSS still describe one river. See
   * `heroWaterline` for why solving the pitch disturbs nothing else.
   */
  targetY: number;
  /**
   * Look-at offset from the vessel along X, metres. Negative pushes the
   * vessel to the right of frame and opens the space its wake fills.
   */
  targetOffset: number;

  /** Vessel travel downstream from its opening position, metres. */
  vesselAlong: number;
  /** 0 at rest, 1 at cruising. Drives the entire wake, not just its size. */
  speed: number;
  /** Master water amplitude. 0.45 is close to glass; 1 is a working river. */
  waveAmp: number;
  /** Length of the wake behind the transom, metres. */
  wakeLength: number;
  /** Wake displacement amplitude, metres. */
  wakeLift: number;
  /** 0 physical wake, 1 graphic hairline. The handoff to the DOM. */
  lineify: number;
  /**
   * CHAPTER 02. 0 is the full six-curve wake; 1 is one straight line.
   *
   * Removes the inner arms, then the far side, and eases the divergence
   * exponent to 1 so the survivor is a straight world-space ray. See the
   * uniform's note in `glsl/wake.ts`.
   */
  drain: number;
  /**
   * CHAPTER 02. 0 is the Danube; 1 is `--paper`.
   *
   * Sky, water and the photographic plate all cross on this one number, so
   * there is no frame in which one of them has arrived and another has not.
   */
  paper: number;
  /** Scene opacity. Ramps up over the photograph, and out at the very end. */
  fade: number;
}

/**
 * DESKTOP — the 3.5:1 river band.
 *
 * ENTRY      Almost nothing happens. A boat sitting on controlled water before
 *            anyone has touched the throttle. The camera is abeam and low, the
 *            water barely moving, no wake at all.
 * REVEAL     The stern begins to disturb. The camera lifts a few centimetres
 *            and drifts a degree. The lens has not changed.
 * PROFILE    The camera swings astern and up, and the hull turns from an
 *            elevation into a three-quarter view. The wake opens into the Duna
 *            geometry. This is the composition the section is really about.
 * DEPARTURE  The vessel leaves the opening frame entirely. What is left is the
 *            wake, and the wake is already becoming a drawing.
 */
/* ── THE CURRENT §10–§12: THE CAMERA IS THE LAYOUT ─────────────────────────

   Every distance below was re-solved against ONE number. The frame is
   W = 2·distance·tan(hfov/2) metres wide at the subject, so the vessel occupies
   6.10/W of it, and §10 asks for 75–110 %. The old edit stood 22.5 m off at 43°
   — a 17.7 m frame, with the boat across 34 % of it. That is the whole of "the
   hero vessel is too small and distant": not a lighting problem, not a
   composition problem, an arithmetic one. Nothing here is a scale factor on the
   boat; the camera simply comes in to where a 6 m object is a 6 m object.

       state          d      hfov   vessel   clear frame
       arrival       3.5      52     179 %   partial hull (§11)
       reveal        8.65     47      88 %   5.7 %
       profile      10.35     46      76 %   5.0 %
       making way   11.4      47      63 %   5.1 %
       departure    12.4      47      56 %   5.2 %
       inspection    9.55     46      84 %   8.0 %   (§13)

   THE PERCENTAGES ARE THE COMPOSITION; THE DISTANCES ARE SOLVED FROM THEM.
   That is the correction this table carries, and it is the one number in it
   that changed. The previous edit computed the vessel's share of the frame as

       W = 2·d·tan(hfov/2)          vessel = 6.10 / W

   which is the frame's width at the LOOK-AT PLANE, against a hull that is
   neither at the look-at plane nor a line. Two things it cannot see:

     THE LOOK-AT IS NOT THE BOAT.  `targetOffset` pushes it astern to open
       frame for the wake, so the bow stands `|offset| + 3.05` off the centre
       of the picture rather than 3.05. At the departure state that was 6.45 m
       against a 5.48 m half-frame: the bow was a metre outside the photograph,
       and had been since these states were authored.
     A HULL HAS BEAM.  Its near topside stands about a metre in front of the
       look-at plane, where the frame is correspondingly narrower, and its
       four waterplane corners project to four different places.

   So `npm run frame` projects the hull's actual waterplane through the camera
   `applyState` actually builds, and every distance above is solved against the
   measured share rather than the arithmetic one. §1's percentages are
   preserved exactly. Its distances are not, because under a correct projection
   the two cannot both be true — and of the pair, the percentage is what the
   art direction is about.

   THE ARRIVAL IS NOT A CATALOGUE VIEW. §11 asks the visitor to begin already
   inside the object's personal space: water surface, part of a hull, the rail
   and the teak above it, and no way to read the whole boat. At 3.5 m with a
   52° lens the vessel is 179 % of the frame — it CANNOT be read whole, which is
   the point. The reveal is then a genuine reveal rather than a zoom on
   something already understood.                                              */
export const DESKTOP_STATES: readonly CameraState[] = [
  {
    /* ARRIVAL. Forward of amidships, a shade above the water, looking up the
       sheer. `targetOffset` is positive here — the only state where it is —
       because the look-at is pulled toward the bow so the frame fills with
       topsides, caprail and the water breaking along them. */
    at: 0,
    azimuth: 30,
    height: 0.58,
    distance: 3.5,
    hfov: 52,
    targetY: 0,
    targetOffset: 0.95,
    vesselAlong: 0,
    speed: 0,
    waveAmp: 0.36,
    wakeLength: 6,
    wakeLift: 0.03,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    /* REVEAL. The camera withdraws to exactly the distance at which the whole
       vessel first fits, and stops there. 88 % of the frame's width. */
    at: 0.3,
    azimuth: 17,
    height: 1.2,
    distance: 8.65,
    hfov: 47,
    targetY: 0,
    targetOffset: 0.0,
    vesselAlong: 0,
    speed: 0.18,
    waveAmp: 0.6,
    wakeLength: 12,
    wakeLift: 0.07,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    /* PROFILE. Swings abeam and lifts. Still 76 % — the vessel does not shrink
       to make room for the camera move. */
    at: 0.58,
    azimuth: -3,
    height: 2.2,
    distance: 10.35,
    hfov: 46,
    targetY: 0,
    targetOffset: -0.55,
    vesselAlong: 1.8,
    speed: 0.6,
    waveAmp: 0.9,
    wakeLength: 20,
    wakeLift: 0.16,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    /* MAKING WAY. The wake becomes a real object and needs frame to live in,
       so this is the first state where the vessel gives any width back. */
    at: 0.82,
    azimuth: -12,
    height: 3.1,
    distance: 11.4,
    hfov: 47,
    targetY: 0,
    targetOffset: -1.3,
    vesselAlong: 4.6,
    speed: 0.88,
    waveAmp: 1,
    wakeLength: 30,
    wakeLift: 0.21,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    at: 1,
    azimuth: -17,
    height: 3.9,
    distance: 12.4,
    hfov: 47,
    targetY: 0,
    targetOffset: -2.0,
    vesselAlong: 7.4,
    speed: 1,
    waveAmp: 1.05,
    wakeLength: 38,
    wakeLift: 0.24,
    lineify: 0,
    drain: 0,
    paper: 0,
    /* Held at full. The hero no longer dims itself on the way out: the
       hand-off is chapter 02's, and a scene that had already faded to 0.82
       let the DOM fallback wake show faintly through the last quarter of the
       chapter — two wakes at different geometry, which is finding 4.2. */
    fade: 1,
  },

  /* ═══════════════════════════════════════════════════════════════════════
     CHAPTER 02 — THE WORLD CHANGES AROUND THE BOAT.  Progress 1 → 2.
     -----------------------------------------------------------------------
     THE SAME SCENE, AND — THE WHOLE POINT — THE SAME OBJECT. There is no
     second canvas, no second camera, no crossfade between two sections and no
     release to the DOM, because each of those is a way of transitioning AWAY
     from the boat. `stage.heroProgress` keeps counting past 1, the same rig
     samples the same list, and the Duna 6.1 is drawn in every frame of it,
     including the last one.

     WHAT THIS REPLACED, AND WHY. The previous edit had two states here — one
     at 1.5, one at 2.0 — and everything material happened between them: the
     river held its own appearance for the whole first half of the chapter and
     then crossed to a flat `--paper` in the second, at which point the vessel
     dissolved, the scene released, and a DOM field with one hairline on it
     took the frame. Three separate faults, and they are the same fault:

       • THE TRANSFORMATION WAS COMPRESSED into the back half of an axis it
         had the whole of. Half a chapter of nothing, then a rush.
       • THE MIDPOINT WAS AN AVERAGE. Two end states mixed by one number is a
         crossfade however it is dressed, and it photographs as one.
       • THE END WAS A WEB PAGE. Object gone, world gone, a line on paper —
         which is the presentation-slide structure this art direction reset
         exists to remove.

     So the axis is now used from its first frame to its last. The nine states
     below are dramaturgy, not shader constants: the river gives up its motion
     first, then its normal energy, then its horizon, then its colour, and the
     camera walks in from the departure to the inspection view while it happens.
     At every one of them the boat is where it was, lit by the same environment,
     seen by the same lens.

     THE CAMERA ARRIVES, IT DOES NOT CUT. §13 fixes the inspection framing at
     8.6 m / 46° — 84 % of the frame's width — and the states between 1.00 and
     1.58 are the walk to it: distance closes from 12.6 to 8.6, the azimuth
     swings from 17° astern back to 6° forward of abeam, the eye drops from
     3.9 m to 1.75 m. It is one continuous move, and it is finished before the
     ivory dominates, so the last third of the chapter is a still camera in a
     changing world rather than two things moving at once.

     THE VESSEL KEEPS CREEPING, barely. `vesselAlong` travels 1.2 m across the
     whole chapter against 7.4 m in chapter 01 — enough that the world is not
     frozen at the moment it is being asked to change, far too little to be
     read as the boat still making way. §24: this is product presentation, not
     a boat simulator.

     `speed` NEVER REACHES ZERO, and that is deliberate rather than an
     oversight. The wake's whole geometry — including the surviving arm the
     annotation is drawn from — is gated on it (see `dunaWake`'s early return),
     so a wake that switches off takes the line with it. It decays to 0.12,
     which is a trace on a still surface: §12's "water residue", and the only
     thing left in the inspection world that remembers there was a river.
     ═══════════════════════════════════════════════════════════════════════ */
  {
    /* B 0.15 — THE WATER GOES QUIET FIRST.
       Nothing has changed colour. The swell is coming off, the wake is
       shortening its reach, and the camera has begun to close. The only thing
       crossing at this `paper` is the brightest ground in the frame — the slit
       on the horizon — because the sweep is keyed on the river's own light.
       What the eye reads is the sky beginning to lose its depth, which is
       exactly §5's first beat. */
    at: 1.15,
    azimuth: -12,
    height: 3.4,
    distance: 12.3,
    hfov: 46.6,
    targetY: 0,
    targetOffset: -1.68,
    vesselAlong: 7.9,
    speed: 0.9,
    waveAmp: 0.86,
    wakeLength: 42,
    wakeLift: 0.19,
    lineify: 0.1,
    drain: 0.06,
    paper: 0.09,
    fade: 1,
  },
  {
    /* B 0.30 — SURFACE ENERGY FALLS.
       Wave amplitude is down 40 % from the river and the normals are being
       eased toward vertical in the shader on the same number, so the surface
       is losing its texture as well as its swell. The background lifts
       subtly. Still unmistakably a river. */
    at: 1.3,
    azimuth: -6,
    height: 2.8,
    distance: 11.55,
    hfov: 46.3,
    targetY: 0,
    targetOffset: -1.08,
    vesselAlong: 8.2,
    speed: 0.78,
    waveAmp: 0.64,
    wakeLength: 46,
    wakeLift: 0.14,
    lineify: 0.22,
    drain: 0.16,
    paper: 0.22,
    fade: 1,
  },
  {
    /* B 0.45 — THE TRUE HYBRID. §6, and the most important frame in the
       chapter.
       It must not read as half a river laid over half a beige card. What is
       actually happening here is a MATERIAL in transition: the surface still
       carries a real, if small, swell; its Fresnel response has moved a third
       of the way from water's 0.02 toward a studio floor's broad soft
       reflectance; its specular lobe has begun to widen from a 340-exponent
       point highlight into a sheen; the sky above it has lost most of its
       green and none of its structure; and the reflection of the hull is
       already cleaner than the river would ever give. The frame has a
       gradient, a horizon, a light direction and a reflection, all consistent
       with each other. It is one place, halfway through becoming another. */
    at: 1.45,
    azimuth: 0,
    height: 2.3,
    distance: 10.8,
    hfov: 46.1,
    targetY: 0,
    targetOffset: -0.58,
    vesselAlong: 8.4,
    speed: 0.62,
    waveAmp: 0.44,
    wakeLength: 50,
    wakeLift: 0.1,
    lineify: 0.38,
    drain: 0.3,
    paper: 0.4,
    fade: 1,
  },
  {
    /* B 0.58 — THE CAMERA LANDS. Inspection framing from here to the end:
       8.6 m, 46°, 84 % of the frame. Everything after this is the world. */
    at: 1.58,
    azimuth: 4,
    height: 1.95,
    distance: 10.0,
    hfov: 46,
    targetY: 0,
    targetOffset: -0.2,
    vesselAlong: 8.55,
    speed: 0.46,
    waveAmp: 0.29,
    wakeLength: 54,
    wakeLift: 0.07,
    lineify: 0.55,
    drain: 0.45,
    paper: 0.56,
    fade: 1,
  },
  {
    /* B 0.72 — THE HORIZON GOES.
       The far bank and the sub-horizon shore are faded out of `dunaSky` on
       this same number, so what was the strongest horizontal in the frame
       becomes an open, soft fold between the ivory field and the ivory floor.
       The river now reads much more as a reflective ground the object is
       standing on than as water it is floating in — which is the sentence §7
       asks the surface to say before it says anything else. */
    at: 1.72,
    azimuth: 6,
    height: 1.8,
    distance: 9.55,
    hfov: 46,
    targetY: 0,
    targetOffset: 0.0,
    vesselAlong: 8.6,
    speed: 0.32,
    waveAmp: 0.18,
    wakeLength: 58,
    wakeLift: 0.045,
    lineify: 0.72,
    drain: 0.62,
    paper: 0.72,
    fade: 1,
  },
  {
    /* B 0.86 — WATER IDENTITY ALMOST GONE.
       A 1 cm swell on a surface whose normals are 88 % flattened. What is
       left of the river is a very slight low-frequency break in an otherwise
       clean reflection, which is the last thing that should go and the first
       thing that would be missed. */
    at: 1.86,
    azimuth: 6,
    height: 1.75,
    distance: 9.55,
    hfov: 46,
    targetY: 0,
    targetOffset: 0.0,
    vesselAlong: 8.6,
    speed: 0.2,
    waveAmp: 0.1,
    wakeLength: 60,
    wakeLift: 0.025,
    lineify: 0.88,
    drain: 0.8,
    paper: 0.88,
    fade: 1,
  },
  {
    /* B 1.00 — THE INSPECTION WORLD.
       Warm ivory overhead, a warm ivory floor with the hull's reflection in
       it, the Duna 6.1 at 84 % of the frame, lit by a key that has softened
       and a fill that has come up to meet it. `fade` is 1 and stays 1: nothing
       is released, nothing is covered, and there is no DOM section underneath
       this waiting to be revealed. What the visitor is looking at is the same
       boat in the same place, and the only thing that changed is everything
       around it. */
    at: 2,
    azimuth: 6,
    height: 1.75,
    distance: 9.55,
    hfov: 46,
    targetY: 0,
    targetOffset: 0.0,
    vesselAlong: 8.6,
    speed: 0.12,
    waveAmp: 0.045,
    wakeLength: 62,
    wakeLift: 0.012,
    lineify: 1,
    drain: 1,
    paper: 1,
    fade: 1,
  },
];

/**
 * MOBILE — a taller frame, and its own edit.
 *
 * Not the desktop camera cropped, and — since Phase 5.1 — not a letterboxed
 * band inside a black page either. The band was the mobile hero's central
 * fault: a 42 %-high strip of river with a hard horizontal edge on it, a black
 * slab above and a vertical seam where the wake's occlusion wedge ended. It
 * read as a broken layout. The scene is now full bleed on a phone exactly as it
 * is on a laptop, and it has no seam by construction, because above the horizon
 * the shader draws `--depth` and `--depth` is the section's own background.
 *
 * The camera is rebuilt around what a portrait frame can actually hold. A 6.7 m
 * hull seen from eye height in a 390 px-wide frame is a sliver; seen from three
 * and a half metres up it turns its deck toward the camera and reads as an
 * object with plan and volume, and the wake behind it reads as a shape rather
 * than as a texture at grazing incidence. The vertical field of view clamps to
 * 58° at these proportions, which *narrows* the horizontal angle — so the same
 * authored `hfov` puts the vessel across ~90 % of the width instead of ~70 %.
 * That is the whole of "the vessel is not substantial enough" (finding 4.4),
 * solved with the lens rather than with a scale factor.
 */
export const MOBILE_STATES: readonly CameraState[] = [
  {
    at: 0,
    azimuth: 4,
    height: 3.4,
    /* Far enough back that the whole hull is inside the frame at rest. The
       clamped 58° vertical view narrows the horizontal angle to about 29°, and
       a 6.72 m matte at 14.5 m subtends 26° of it — which put the bow through
       the right edge. At 16 m it is 24°, and the vessel reads bow to transom
       with a hand's width of water either side. */
    distance: 16.25,
    hfov: 34,
    targetY: 0,
    targetOffset: -0.58,
    vesselAlong: 0,
    speed: 0,
    waveAmp: 0.42,
    wakeLength: 9,
    wakeLift: 0.05,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    at: 0.26,
    azimuth: 2,
    height: 3.75,
    distance: 15.4,
    hfov: 35,
    targetY: 0,
    targetOffset: -0.39,
    vesselAlong: 0.5,
    speed: 0.24,
    waveAmp: 0.72,
    wakeLength: 16,
    wakeLift: 0.09,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    at: 0.6,
    azimuth: -5,
    height: 4.7,
    distance: 14.35,
    hfov: 38,
    targetY: 0,
    targetOffset: -0.17,
    vesselAlong: 2.6,
    speed: 0.74,
    waveAmp: 1,
    wakeLength: 27,
    wakeLift: 0.18,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },
  {
    at: 1,
    azimuth: -11,
    height: 6.6,
    distance: 18.7,
    hfov: 40,
    targetY: 0,
    targetOffset: -1.36,
    vesselAlong: 7.4,
    speed: 1,
    waveAmp: 1.05,
    wakeLength: 38,
    wakeLift: 0.22,
    lineify: 0,
    drain: 0,
    paper: 0,
    fade: 1,
  },

  /* CHAPTER 02 ON A PHONE. §36: the idea survives, the implementation is
     simpler — five states rather than seven, and the same dramaturgy.

     The camera does something the desktop's does not: it comes DOWN as well as
     in. Chapter 01 leaves the phone at 6.6 m of eye height, which is what a
     portrait frame needs to read a hull as an object with plan and volume
     while it is making way. An inspection view is a different question — the
     viewer is standing next to the boat, not above it — so the eye drops to
     4.6 m and the distance closes to 14 m, which at the clamped 58° vertical
     view is a 7.2 m frame and 85 % of it is vessel. The same figure §13 asks
     for on a laptop, reached with different numbers because the frame is a
     different shape. */
  {
    at: 1.15,
    azimuth: -9,
    height: 6.1,
    distance: 17.6,
    hfov: 40.5,
    targetY: 0,
    targetOffset: -1.04,
    vesselAlong: 7.8,
    speed: 0.9,
    waveAmp: 0.86,
    wakeLength: 40,
    wakeLift: 0.18,
    lineify: 0.12,
    drain: 0.08,
    paper: 0.1,
    fade: 1,
  },
  {
    at: 1.35,
    azimuth: -7,
    height: 5.5,
    distance: 15.85,
    hfov: 41,
    targetY: 0,
    targetOffset: -0.57,
    vesselAlong: 8.1,
    speed: 0.72,
    waveAmp: 0.58,
    wakeLength: 44,
    wakeLift: 0.12,
    lineify: 0.3,
    drain: 0.22,
    paper: 0.28,
    fade: 1,
  },
  {
    /* The hybrid, on a phone. Same claim as the desktop's 1.45. */
    at: 1.55,
    azimuth: -5,
    height: 5,
    distance: 14.75,
    hfov: 41.5,
    targetY: 0,
    targetOffset: -0.29,
    vesselAlong: 8.3,
    speed: 0.5,
    waveAmp: 0.36,
    wakeLength: 48,
    wakeLift: 0.08,
    lineify: 0.5,
    drain: 0.4,
    paper: 0.5,
    fade: 1,
  },
  {
    at: 1.78,
    azimuth: -4,
    height: 4.7,
    distance: 13.9,
    hfov: 42,
    targetY: 0,
    targetOffset: -0.07,
    vesselAlong: 8.4,
    speed: 0.28,
    waveAmp: 0.16,
    wakeLength: 52,
    wakeLift: 0.04,
    lineify: 0.75,
    drain: 0.68,
    paper: 0.78,
    fade: 1,
  },
  {
    at: 2,
    azimuth: -4,
    height: 4.6,
    distance: 13.5,
    hfov: 42,
    targetY: 0,
    targetOffset: 0.03,
    vesselAlong: 8.4,
    speed: 0.12,
    waveAmp: 0.045,
    wakeLength: 54,
    wakeLift: 0.012,
    lineify: 1,
    drain: 1,
    paper: 1,
    fade: 1,
  },
];

/**
 * The end of the river's progress axis.
 *
 * `stage.heroProgress` runs 0 → 2 across chapters 01 and 02 together, not 0 → 1
 * twice. One number, one list of authored states, one continuous sample — which
 * is what makes the hand-off physical rather than a dissolve between two
 * sections that happen to look alike.
 */
export const RIVER_END = 2;

/**
 * REDUCED MOTION — one frame, and it has to be the good one.
 *
 * Not "the sequence, paused at zero". Zero is deliberately the least
 * interesting composition in the sequence: it is stillness, and stillness only
 * means anything as the thing that gets broken. So the still frame is composed
 * at the point the sequence is *about* — the vessel abeam with the wake open —
 * with the water reduced to a slow, non-animating surface.
 *
 * IT IS THE PROFILE STATE, and it had drifted a long way from it. This used to
 * stand 21 m off with the look-at pushed 4.6 m astern, which under a correct
 * projection puts the bow well outside the picture — so the one frame a
 * reduced-motion visitor is ever shown was a wake with part of a boat at the
 * edge of it. It now shares the profile's geometry exactly, which is the
 * composition the chapter is about and the one `npm run frame` certifies.
 */
export const STILL_STATE: CameraState = {
  at: 0,
  azimuth: -4,
  height: 2.2,
  distance: 10.35,
  hfov: 46,
  targetY: 0,
  targetOffset: -0.55,
  vesselAlong: 1.6,
  speed: 0.5,
  waveAmp: 0.34,
  wakeLength: 27,
  wakeLift: 0.13,
  lineify: 0,
  drain: 0,
  paper: 0,
  fade: 1,
};

export const STILL_STATE_MOBILE: CameraState = {
  ...STILL_STATE,
  azimuth: -5,
  height: 4.7,
  distance: 14.35,
  hfov: 38,
  targetOffset: -0.17,
  vesselAlong: 1.2,
  wakeLength: 21,
};

/* ── Water surface ───────────────────────────────────────────────────────── */

export const WATER = {
  /** Radius of the surface disc, metres. Beyond it the shader resolves to sky. */
  radius: 1500,
  /**
   * Radial distribution exponent. Rings are packed toward the centre so the
   * 60 m the composition actually contains gets the geometry, and the 1.4 km
   * behind it — which is at grazing incidence and analytically flattened by
   * the shader anyway — costs a handful of rings.
   */
  falloff: 3.6,
  /** Downstream drift of the whole field, metres per second. */
  drift: 0.16,
  /** How dark the hull's occlusion patch on the water gets, 0–1. */
  hullShade: 0.42,
} as const;

/**
 * On-screen weight of the graphic wake, in CSS pixels.
 *
 * Matched to the DOM WakeLine's 1px non-scaling stroke, plus the width the
 * gaussian falloff adds either side. The uniform the shader receives is
 * derived from this each frame against the live field of view — see
 * HeroVesselScene — so the hairline is the same weight in a 224 px laptop band
 * as in a 300 px phone one.
 */
export const LINE_WIDTH_PX = 1.7;

/** Per-metre atmospheric haze between the camera and the vessel. */
export const HAZE = 0.0042;

/* ── Timing ──────────────────────────────────────────────────────────────── */

export const TIMING = {
  /** Seconds the live scene takes to crossfade in over the photograph. */
  handover: 1.1,
  /** Frames rendered before the scene claims its slot, so it is never empty. */
  warmupFrames: 3,
} as const;
