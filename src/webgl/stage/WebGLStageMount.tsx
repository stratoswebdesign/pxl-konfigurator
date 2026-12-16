"use client";

/**
 * The canvas, code-split and client-only, so the page's own markup never waits on a renderer. (On the Duna Hajók
 * site this waited for the preloader's intro; there is no preloader here.)
 */
import dynamic from "next/dynamic";

const WebGLStage = dynamic(() => import("./WebGLStage").then((m) => m.WebGLStage), { ssr: false });

export function WebGLStageMount() {
  return <WebGLStage />;
}
