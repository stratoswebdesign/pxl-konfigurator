"use client";

/**
 * One pool of uniforms, shared by reference across every material in the hero.
 *
 * The backdrop, the water, the vessel plate and its reflection all hold the
 * *same* `{ value }` objects for time, for the sky, for the water's colours and
 * for the rake mask. That is not a micro-optimisation — it is the mechanism
 * that makes the composite hold together. There is no way for the hull to be
 * hazed by a different sky than the water is reflecting, or for the reflection
 * to tear on a different clock than the surface, because there is only one of
 * each number in the process.
 *
 * It is also why the whole sequence updates from a single `useFrame`: one
 * function writes this object, and four materials are current.
 */

import { Color, Matrix4, Vector2, Vector4, type IUniform, type Texture } from "three";
import { SHEER_LIGHT, SHEER_WALL, sheerProfile } from "@/webgl/duna/dunaSheerLight";
import { INSPECTION, KEY_DIR, PALETTE, VESSEL } from "./heroConfig";

export type HeroUniforms = ReturnType<typeof createHeroUniforms>;

export function createHeroUniforms() {
  return {
    /* Shared clock and atmosphere. */
    uTime: { value: 0 } as IUniform<number>,
    uZenith: { value: PALETTE.zenith.clone() },
    uHorizon: { value: PALETTE.horizon.clone() },
    uKeyColor: { value: PALETTE.key.clone() },
    uKeyDir: { value: KEY_DIR.clone() },
    uBankColor: { value: PALETTE.bank.clone() },
    uDeepColor: { value: PALETTE.deep.clone() },
    uScatterColor: { value: PALETTE.scatter.clone() },

    /* CHAPTER 02 — THE WORLD'S MATERIAL STATE.
       One number, and it is not a fade: `uPaper` is how far the river has
       become an inspection space. Every material that makes up the world reads
       it — the sky sphere, the surface, the environment probe the hull is lit
       by, the reflection's own focus — so there is no frame in which one of
       them has arrived and another has not, and no layer anywhere that is
       being crossfaded over another. See `glsl/atmosphere.ts`. */
    uPaper: { value: 0 } as IUniform<number>,
    /* The ivory world's own small palette. Four colours, because a space needs
       a top, a fold and a floor and a single constant is a grey card. */
    uIvoryZenith: { value: INSPECTION.zenith.clone() },
    uIvoryHorizon: { value: INSPECTION.horizon.clone() },
    uIvoryFloor: { value: INSPECTION.floor.clone() },
    uIvoryFar: { value: INSPECTION.far.clone() },
    /* `--paper` and `--ink` are no longer grounds. They are what the surviving
       annotation line is drawn in, at either end of the crossing. */
    uPaperColor: { value: PALETTE.paper.clone() },
    uInkColor: { value: PALETTE.ink.clone() },

    /* ── PROTOTYPE II — THREE CHANNELS THE HERO PINS AND THE PROOF MOVES ────
       All three default to the value that makes this pool describe exactly the
       river the hero has always drawn, so adding them changed no frame of the
       homepage. What they buy is the ability for a second sequence to take the
       same world somewhere else without a second set of shaders. */

    /** §22 — the inspection hall's own light level. 1 is fully lit. */
    uRoom: { value: 1 } as IUniform<number>,
    /** What the hall settles to on standby. See `CURRENT_PALETTE.void`. */
    uVoidColor: { value: new Color("#0b100f") },
    /**
     * §11 — how far the ground's own normals move, as its own channel.
     *
     * Was `mix(1.0, 0.09, smoothstep(0.05, 0.95, uPaper))` inside the water's
     * fragment shader. The hero writes precisely that expression every frame,
     * so its river is unchanged; the proof authors it independently, which is
     * what lets "reflection, then normal deformation, then Fresnel" be an order
     * rather than three consequences of one number.
     */
    uSlope: { value: 1 } as IUniform<number>,
    /**
     * §22 — the long overhead diffusion bank. 0 for the homepage.
     *
     * The hero's chapter 02 inspection state is canon and was measured against
     * a room without one, so it keeps the room it was solved in.
     */
    uBank: { value: 0 } as IUniform<number>,
    /* §18, §21 — 0 the homepage's measured inspection state, 1 the room the
       Duna 6.1 was photographed in. See `dunaInspectionSky`. */
    uRoomDepth: { value: 0 } as IUniform<number>,
    /* §50, §51, §52 — 0 the homepage, ungraded. See `dunaGrade`. */
    uGrade: { value: 0 } as IUniform<number>,
    /* ── §25, §26 — SHEER LIGHT ───────────────────────────────────────────
       The overhead panel's lower edge, as the Duna's own extracted sheer.
       Zero for the homepage: the hero's chapter 02 inspection state is canon
       and was measured in a room with a rectangular bank, so it keeps it. */
    uSheerProfile: { value: sheerProfile() },
    uSheerLight: { value: 0 } as IUniform<number>,
    uSheerPanel: {
      value: new Vector4(
        SHEER_LIGHT.height, SHEER_LIGHT.length, SHEER_LIGHT.centreX, SHEER_LIGHT.edgeSpan,
      ),
    },
    uSheerSoft: { value: SHEER_LIGHT.softness } as IUniform<number>,
    /* §19, §20 — the wall beside the camera. See `SHEER_WALL`. */
    uSheerWall: {
      value: new Vector4(
        SHEER_WALL.edge, SHEER_WALL.span, SHEER_WALL.softness, SHEER_WALL.height,
      ),
    },
    /** §13 — the waterline camera event. 0 closed. See `glsl/submerged.ts`. */
    uSubmerge: { value: 0 } as IUniform<number>,
    /** Metres of river that halve what comes back out of it. */
    uAbsorb: { value: 1.45 } as IUniform<number>,

    /* The slot's raked top edge, in device pixels. See glsl/rake.ts. */
    uRake: { value: new Vector4(0, 0, 1, 0) },

    /* Scene opacity — the crossfade in over the photograph, and the exit. */
    uFade: { value: 0 } as IUniform<number>,

    /* Water surface. */
    uCenter: { value: new Vector2(0, 0) },
    uWaveAmp: { value: 0.42 } as IUniform<number>,
    uDrift: { value: 0 } as IUniform<number>,
    uDetail: { value: 1 } as IUniform<number>,

    /* Wake. `uWakeAxis` points astern; the bow faces +X, so it starts at -X. */
    uWakeOrigin: { value: new Vector2(0, 0) },
    uWakeAxis: { value: new Vector2(-1, 0) },
    uWakeLength: { value: 10 } as IUniform<number>,
    uWakeSpeed: { value: 0 } as IUniform<number>,
    uWakeLift: { value: 0.05 } as IUniform<number>,
    /* ── PHASE C5 §48–§50 — THE PROPELLER ───────────────────────────────
       Both default to a value that makes the term evaluate to nothing, so the
       homepage's hero — which never writes either — draws exactly the river it
       always drew. See `dunaThrust` in `glsl/wake.ts`. */
    uThrust: { value: 0 } as IUniform<number>,
    /* PHASE C6 §8, §76 — the arm foam's texture. 0 everywhere but THE
       CURRENT's final act; see the uniform's own note in `wake.ts`. */
    uWakeGrain: { value: 0 } as IUniform<number>,
    uThrustAt: { value: new Vector2(0, 0) },
    uLineify: { value: 0 } as IUniform<number>,
    /* 0 = the six-curve Duna wake, 1 = one straight line. Chapter 02. */
    uDrain: { value: 0 } as IUniform<number>,
    uLinePixelScale: { value: 0.001 } as IUniform<number>,
    uFoamColor: { value: PALETTE.foam.clone() },
    uLineColor: { value: PALETTE.line.clone() },

    /* The hull's occlusion patch on the water. */
    uHullCentre: { value: new Vector2(0, 0) },
    uHullHalf: { value: new Vector2(VESSEL.hullHalf[0], VESSEL.hullHalf[1]) },
    uHullShade: { value: 0 } as IUniform<number>,

    /* ── THE HULL'S REFLECTION IN THE RIVER ─────────────────────────────────
       §15. Not a screen-space stack and not a mirror: the vessel is drawn once
       more per frame through a camera reflected in the y = 0 plane, into a
       half-resolution target, and the surface projects that target back onto
       itself. See `VesselReflection`.

       `uReflMatrix` maps a world position to that target's clip space, so the
       water samples the reflection at the point it is actually reflecting
       rather than at a screen coordinate that only happens to line up. The two
       scalars are the art direction: how much of it survives, and how far the
       surface's own normals are allowed to tear it apart. Both travel with
       `uPaper` — the river breaks the reflection, the inspection floor does
       not. */
    uReflMap: { value: null as Texture | null },
    uReflMatrix: { value: new Matrix4() },
    /** Master weight of the vessel's reflection, 0 when there is no target. */
    uReflAmount: { value: 0 } as IUniform<number>,
    /** Lateral displacement of the sample by the surface normal, metres. */
    uReflDistort: { value: 0.22 } as IUniform<number>,

    /* Vessel plate. */
    uMap: { value: null as Texture | null },
    uHaze: { value: 0 } as IUniform<number>,
    uExposure: { value: 1 } as IUniform<number>,
    uWaterline: { value: VESSEL.waterline } as IUniform<number>,
    uReflStrength: { value: 0 } as IUniform<number>,
    uBreakup: { value: 0 } as IUniform<number>,
  };
}

/** Convenience for building a material's uniform map from the shared pool. */
export function pick<K extends keyof HeroUniforms>(
  u: HeroUniforms,
  keys: readonly K[],
): Pick<HeroUniforms, K> {
  const out = {} as Pick<HeroUniforms, K>;
  for (const key of keys) out[key] = u[key];
  return out;
}
