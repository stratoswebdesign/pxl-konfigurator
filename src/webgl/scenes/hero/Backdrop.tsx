"use client";

/**
 * The sky behind everything, and the horizon the water resolves into.
 *
 * It is not decoration: the water's Fresnel reflection, the hull's atmospheric
 * haze and this backdrop all call the same `dunaSky`, from the same uniforms.
 * That is what makes the reflection in the river provably the sky above it.
 *
 * ── WHY THIS IS NOW DEPTH-TESTED, AND WHY IT WAS NOT ──────────────────────
 *
 * It used to be a 3000 m sphere with `depthTest: false` — "it never occludes
 * anything and nothing occludes it". That was true for as long as every object
 * in the scene was a transparent `ShaderMaterial` drawn in a deliberate order.
 * The moment a real, opaque, physically lit glTF entered the scene it stopped
 * being true in the worst way: opaque geometry draws BEFORE the transparent
 * pass, so the sky was painted over the top of the Duna 6.1, in full, and the
 * hero rendered a boat-shaped hole in the river.
 *
 * The radius was the only thing forcing `depthTest: false`. The camera's far
 * plane is 1000 m, so a depth-tested sphere at 3000 m is clipped away entirely
 * and the sky vanishes. Since `dunaSky` is evaluated from the *direction* of
 * the fragment — `vDir = position`, normalised in the shader — the radius has
 * no effect whatsoever on what this draws. Only on where it sits in depth.
 *
 * So it moves inside the far plane and behaves like a sky:
 *
 *   RADIUS 900     inside the far plane, far outside the water disc and any
 *                  camera position in `heroConfig`
 *   depthTest ON   the vessel is opaque, writes depth first, and the sky is
 *                  rejected in front of it. This is the entire fix.
 *   depthWrite OFF it must never occlude anything itself
 *   renderOrder    −1000: first in its pass, before the water at 0
 *
 * It stays `transparent`, and that is a deliberate retention rather than an
 * oversight. Two responsibilities ride on its alpha — `uFade`, the scene's
 * crossfade in over the static photograph, and `dunaRakeMask`, the slot's
 * diagonal top edge — and an opaque sky can carry neither. What mattered was
 * that the mask stopped dictating the scene's DEPTH architecture, and with
 * `depthTest` on it no longer does: the vessel is an ordinary opaque object,
 * sorted against the water and the wake by the depth buffer like any other.
 */

import { useEffect, useMemo } from "react";
import { BackSide, ShaderMaterial, SphereGeometry } from "three";
import { ATMOSPHERE_GLSL, BACKDROP_FRAGMENT, BACKDROP_VERTEX } from "@/webgl/glsl/atmosphere";
import { RAKE_GLSL } from "@/webgl/glsl/rake";
import { pick, type HeroUniforms } from "./heroUniforms";

/**
 * Inside the camera's far plane (1000 m), outside the water disc and every
 * camera position the chapter authors. The shader reads direction, not
 * distance, so this number changes depth sorting and nothing else.
 */
const RADIUS = 900;

const KEYS = [
  "uZenith",
  "uHorizon",
  "uKeyColor",
  "uKeyDir",
  "uBankColor",
  "uDeepColor",
  "uScatterColor",
  "uRake",
  "uPaper",
  "uIvoryZenith",
  "uIvoryHorizon",
  "uIvoryFloor",
  "uIvoryFar",
  "uPaperColor",
  "uInkColor",
  /* PROTOTYPE II — the hall's light level. Pinned at 1 by the hero. */
  "uRoom",
  "uVoidColor",
  "uBank",
] as const;

export function Backdrop({ uniforms }: { uniforms: HeroUniforms }) {
  const geometry = useMemo(() => new SphereGeometry(RADIUS, 24, 16), []);

  const material = useMemo(
    () =>
      new ShaderMaterial({
        vertexShader: ATMOSPHERE_GLSL + BACKDROP_VERTEX,
        fragmentShader: ATMOSPHERE_GLSL + RAKE_GLSL + BACKDROP_FRAGMENT,
        uniforms: { ...pick(uniforms, KEYS), uOpacity: uniforms.uFade },
        side: BackSide,
        transparent: true,
        depthTest: true,
        depthWrite: false,
        fog: false,
      }),
    [uniforms],
  );

  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={-1000}
      /* Hidden from the mirrored pass. The surface computes its own sky term
         from "dunaSky" along the reflected ray, so a reflected backdrop would
         be the same answer at a much higher price — and it would fill the
         reflection target with sky, leaving nothing for its alpha to mean. */
      userData={{ reflectionHide: true, waterPass: true }}
    />
  );
}
