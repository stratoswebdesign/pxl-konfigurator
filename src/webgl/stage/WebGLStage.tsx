"use client";

/**
 * THE CANVAS — the PXL configurator on its own.
 *
 * Taken from the Duna Hajók site's shared stage, which also carried the homepage film, the product routes and the
 * craft scenes. Only the PXL slot is kept: one fixed, transparent canvas that draws the PXL product scene into the
 * rectangle a `pxl-product` SceneSlot occupies, and nothing else.
 */

import { Canvas } from "@react-three/fiber";
import { Suspense, lazy, useEffect, useState } from "react";
import { NeutralToneMapping, SRGBColorSpace } from "three";
import { getSceneSlot, setSceneActive, subscribeSceneSlots } from "@/components/scene/SceneSlot";
import { useReducedMotion } from "@/lib/hooks";
import { usePxlView } from "@/webgl/scenes/pxl/pxlView";
import { StageRuntime } from "./StageRuntime";
import { StageScene } from "./StageScene";
import { detectQuality, kickCanvasMeasurement, supportsWebGL, type QualityProfile } from "./quality";
import { readViewport, stage } from "./stageState";
import styles from "./WebGLStage.module.css";

/** Split out so the glTF loader and the material system load only once a PXL slot exists. */
const PxlProductScene = lazy(() =>
  import("@/webgl/scenes/pxl/PxlProductScene").then((m) => ({ default: m.PxlProductScene })),
);

export function WebGLStage() {
  const reducedMotion = useReducedMotion();
  const [enabled, setEnabled] = useState(false);
  const [quality, setQuality] = useState<QualityProfile | null>(null);
  const [pxlMounted, setPxlMounted] = useState(false);
  const pxlView = usePxlView();

  /* Should this run at all? */
  useEffect(() => {
    kickCanvasMeasurement();
    readViewport();
    if (!supportsWebGL()) {
      stage.status = "unsupported";
      return;
    }
    stage.status = "running";
    stage.reducedMotion = reducedMotion;
    setEnabled(true);
  }, [reducedMotion]);

  /* Quality, and re-resolving it when the viewport changes class. */
  useEffect(() => {
    if (!enabled) return;
    const resolve = () => {
      readViewport();
      const next = detectQuality(reducedMotion);
      setQuality((prev) => (prev?.tier === next.tier ? prev : next));
      stage.quality = next.tier;
      stage.reducedMotion = reducedMotion;
    };
    resolve();
    window.addEventListener("resize", resolve);
    window.addEventListener("orientationchange", resolve);
    return () => {
      window.removeEventListener("resize", resolve);
      window.removeEventListener("orientationchange", resolve);
    };
  }, [enabled, reducedMotion]);

  /* The PXL slot: the scene mounts when a page puts one on screen and unmounts with it. */
  useEffect(() => {
    if (!enabled) return;
    const sync = () => setPxlMounted(Boolean(getSceneSlot("pxl-product")));
    sync();
    const unsubscribe = subscribeSceneSlots(sync);
    return () => {
      unsubscribe();
      setSceneActive("pxl-product", false);
    };
  }, [enabled]);

  if (!enabled || !quality) return null;

  return (
    <div className={styles.stage} data-qa-stage="" aria-hidden="true">
      <Canvas
        gl={{
          alpha: true,
          /* Always: on a phone the long edges of the hull and the rails staircase without it (2026-12-16). */
          antialias: true,
          powerPreference: "high-performance",
          preserveDrawingBuffer: false,
          toneMapping: NeutralToneMapping,
          outputColorSpace: SRGBColorSpace,
        }}
        dpr={[1, quality.maxDpr]}
        frameloop="always"
        events={undefined}
        onCreated={({ gl }) => {
          gl.autoClear = false;
          gl.setClearColor(0x000000, 0);
          stage.dpr = gl.getPixelRatio();
        }}
      >
        <StageRuntime />
        {pxlMounted ? (
          /* `animated` follows the interaction: a still product shot nobody is touching is drawn once, and the
             scene asks for a frame itself whenever anything changes. */
          <StageScene
            id="pxl-product"
            priority={1}
            animated={!reducedMotion && (pxlView.interactive || pxlView.water)}
          >
            <Suspense fallback={null}>
              <PxlProductScene
                quality={quality}
                reducedMotion={reducedMotion}
                preset={pxlView.preset}
                shot={pxlView.shot}
                interactive={pxlView.interactive}
                water={pxlView.water}
                arrival={pxlView.arrival}
                adaptive={pxlView.adaptive}
                night={pxlView.night}
              />
            </Suspense>
          </StageScene>
        ) : null}
      </Canvas>
    </div>
  );
}
