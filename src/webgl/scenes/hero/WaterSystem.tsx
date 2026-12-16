"use client";

/**
 * WATER SYSTEM — geometry and material assembly.
 *
 * The physics is in `glsl/water.ts` and `glsl/wake.ts`; this file decides what
 * mesh they run on and which chunks are compiled together.
 *
 * THE DISC. A radial grid, not a plane. Rings are placed by `t^falloff`, so
 * ring spacing is centimetres where the vessel is and hundreds of metres at
 * the horizon — which is what the perspective is doing anyway. A uniform grid
 * dense enough for the foreground would spend most of its vertices a kilometre
 * away, and one coarse enough to afford that has a visibly polygonal near edge.
 *
 * The disc is also open-centred and closed-edged: the innermost ring is small
 * and the outermost is 1.5 km, at which distance the shader has already
 * resolved the surface into the sky it is reflecting, so there is no rim.
 *
 * ── THE INNER RADIUS IS A PROPERTY OF THE CAMERA, NOT OF THE WATER ────────
 *
 * It was 30 cm, on the stated grounds that "the camera never gets closer to the
 * water than a metre". True of the homepage hero and false of PROTOTYPE II,
 * whose opening stands 1.05 m off a caprail and whose §13 puts the eye NINE
 * CENTIMETRES above the surface. At those distances a 30 cm hole in the middle
 * of the ground is a half-metre ellipse of sky lying on the floor next to the
 * boat — which is exactly what the first capture of the prototype showed, and
 * which reads as a rendering failure because it is one.
 *
 * So the scene states it. The hero keeps 30 cm, which costs it nothing and
 * saves a ring of vertices under a camera that can never see them.
 *
 * GEOMETRY BARELY MATTERS HERE, and that is deliberate. Normals are analytic —
 * computed per fragment from the same closed form that displaces the vertices —
 * so the mesh only ever carries the *silhouette* of a 4.5 cm swell. That is why
 * the low tier can switch vertex displacement off entirely and lose almost
 * nothing: the shading is identical, only the horizon line stops undulating.
 */

import { useEffect, useMemo } from "react";
import { BufferAttribute, BufferGeometry, DoubleSide, ShaderMaterial } from "three";
import { ATMOSPHERE_GLSL, NOISE_GLSL } from "@/webgl/glsl/atmosphere";
import { RAKE_GLSL } from "@/webgl/glsl/rake";
import { WAKE_GLSL } from "@/webgl/glsl/wake";
import { WATER_FRAGMENT, WATER_GLSL, WATER_VERTEX } from "@/webgl/glsl/water";
import type { QualityProfile } from "@/webgl/stage/quality";
import { WATER } from "./heroConfig";
import { pick, type HeroUniforms } from "./heroUniforms";

/**
 * A radial disc in the XZ plane, centred on the origin.
 *
 * Positions are stored as local offsets; the vertex shader adds `uCenter`, so
 * the whole field can be re-centred without touching a buffer. Wave phase is
 * computed from the resulting world position, so re-centring never makes the
 * water swim.
 */
function radialDisc(
  rings: number,
  segments: number,
  radius: number,
  falloff: number,
  inner: number,
) {
  const geometry = new BufferGeometry();
  const vertexCount = (rings + 1) * (segments + 1);
  const positions = new Float32Array(vertexCount * 3);

  for (let r = 0; r <= rings; r++) {
    const t = r / rings;
    const dist = inner + (radius - inner) * Math.pow(t, falloff);
    for (let s = 0; s <= segments; s++) {
      const angle = (s / segments) * Math.PI * 2;
      const i = (r * (segments + 1) + s) * 3;
      positions[i] = Math.cos(angle) * dist;
      positions[i + 1] = 0;
      positions[i + 2] = Math.sin(angle) * dist;
    }
  }

  const indices = new Uint32Array(rings * segments * 6);
  let n = 0;
  for (let r = 0; r < rings; r++) {
    for (let s = 0; s < segments; s++) {
      const a = r * (segments + 1) + s;
      const b = a + segments + 1;
      indices[n++] = a;
      indices[n++] = b;
      indices[n++] = a + 1;
      indices[n++] = b;
      indices[n++] = b + 1;
      indices[n++] = a + 1;
    }
  }

  geometry.setAttribute("position", new BufferAttribute(positions, 3));
  geometry.setIndex(new BufferAttribute(indices, 1));
  return geometry;
}

/** Chunks the vertex stage needs. The wake displaces vertices, so it is here. */
const VERTEX_CHUNKS = [NOISE_GLSL, ATMOSPHERE_GLSL, WAKE_GLSL, WATER_GLSL];
/** The fragment stage additionally owns the rake mask and the shading. */
const FRAGMENT_CHUNKS = [NOISE_GLSL, ATMOSPHERE_GLSL, RAKE_GLSL, WAKE_GLSL, WATER_GLSL];

const WATER_UNIFORM_KEYS = [
  "uTime",
  "uZenith",
  "uHorizon",
  "uKeyColor",
  "uKeyDir",
  "uBankColor",
  "uDeepColor",
  "uScatterColor",
  "uRake",
  "uCenter",
  "uWaveAmp",
  "uDrift",
  "uDetail",
  "uWakeOrigin",
  "uWakeAxis",
  "uWakeLength",
  "uWakeSpeed",
  "uWakeLift",
  /* PHASE C5 §48–§50 — the propeller. Both default to nothing. */
  "uThrust",
  "uWakeGrain",
  "uThrustAt",
  "uLineify",
  "uDrain",
  "uLinePixelScale",
  "uFoamColor",
  "uLineColor",
  "uPaper",
  "uIvoryZenith",
  "uIvoryHorizon",
  "uIvoryFloor",
  "uIvoryFar",
  "uPaperColor",
  "uInkColor",
  "uReflMap",
  "uReflMatrix",
  "uReflAmount",
  "uReflDistort",
  "uHullCentre",
  "uHullHalf",
  "uHullShade",
  /* PROTOTYPE II. Pinned by the hero, authored by the proof. */
  "uRoom",
  "uVoidColor",
  "uSlope",
  "uBank",
] as const;

interface WaterSystemProps {
  uniforms: HeroUniforms;
  quality: QualityProfile;
  /**
   * Handed the live material once, when it is built.
   *
   * PROTOTYPE II §13 needs the surface to stop writing depth for the duration
   * of the waterline event, so that the pass drawing the hull BELOW it is not
   * rejected by the water in front of it. That is a property of the material
   * rather than of any uniform, and a scene that owns a sequence has to be able
   * to reach it. The hero passes nothing and is unaffected.
   */
  onMaterial?: (material: ShaderMaterial) => void;
  /** Radius of the disc's open centre, metres. See `radialDisc`. */
  inner?: number;
}

export function WaterSystem({
  uniforms,
  quality,
  onMaterial,
  inner = 0.3,
}: WaterSystemProps) {
  const geometry = useMemo(
    () => radialDisc(quality.rings, quality.segments, WATER.radius, WATER.falloff, inner),
    [quality.rings, quality.segments, inner],
  );

  const material = useMemo(() => {
    const mat = new ShaderMaterial({
      vertexShader: VERTEX_CHUNKS.join("\n") + WATER_VERTEX,
      fragmentShader: FRAGMENT_CHUNKS.join("\n") + WATER_FRAGMENT,
      uniforms: {
        ...pick(uniforms, WATER_UNIFORM_KEYS),
        // The water's own alpha is the scene fade: there is nothing behind it
        // but the backdrop, which fades with the same number.
        uOpacity: uniforms.uFade,
      },
      transparent: true,
      depthWrite: true,
      // The camera is barely above the surface, so back faces are visible
      // wherever a crest rises past the eye line.
      side: DoubleSide,
    });
    if (quality.vertexWaves) mat.defines = { VERTEX_WAVES: "" };
    return mat;
  }, [uniforms, quality.vertexWaves]);

  useEffect(() => {
    onMaterial?.(material);
  }, [material, onMaterial]);

  // Disposal is explicit rather than left to react-three-fiber's automatic
  // pass, because both objects are memoised on the quality tier — which
  // changes when a resize crosses a breakpoint, not only on unmount. Without
  // this, every rotation of a tablet would leak a 1.5 km disc.
  useEffect(
    () => () => {
      geometry.dispose();
      material.dispose();
    },
    [geometry, material],
  );

  // Frustum culling is off because the disc is centred on the origin with a
  // 1.5 km radius while the camera sits inside it: the bounding sphere test
  // can only ever return "visible", so it is pure overhead.
  /* `reflectionHide` is read by `VesselReflection`: the mirrored pass draws the
     VESSEL and nothing else, because the sky's contribution to the surface is
     already computed analytically from `dunaSky` along the reflected ray, and
     a second copy of the water inside its own reflection is both meaningless
     and the most expensive thing in the frame. §16: render only what the river
     needs. */
  return (
    <mesh
      geometry={geometry}
      material={material}
      frustumCulled={false}
      renderOrder={0}
      /* `waterPass` is what PHASE C5.1 §29's low-resolution pass moves onto
         its own layer. It is declared here rather than discovered by the scene
         because "which objects are the expensive broad shading" is a fact
         about this mesh, not a guess for somebody else to make. The homepage
         reads it and does nothing with it. */
      userData={{ reflectionHide: true, waterPass: true }}
    />
  );
}
