import type { Metadata, Viewport } from "next";
import { fontVariables } from "@/lib/fonts";
import { PREVIEW_ROBOTS } from "@/content/publication";
import { SITE } from "@/content/site";
import { WebGLStageMount } from "@/webgl/stage/WebGLStageMount";
import "./globals.css";

/**
 * THE PXL CONFIGURATOR, ON ITS OWN — taken out of the Duna Hajók site, where it stood at /preview/pxl/configure.
 *
 * The PXL is unannounced, so every page carries `noindex, nofollow, noarchive, nosnippet, noimageindex`: on a
 * GitHub Pages project site robots.txt is never read (crawlers only read it at a domain root), so the meta
 * directives are what keep it out of search results. The address itself is still reachable by anyone who has it.
 */
export const metadata: Metadata = {
  title: {
    default: "PXL configurator — preview",
    template: `%s — ${SITE.name}`,
  },
  robots: {
    ...PREVIEW_ROBOTS,
    googleBot: { index: false, follow: false, noimageindex: true },
  },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
  themeColor: "#0a0e0f",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang={SITE.locale} className={fontVariables}>
      <body>
        {/* One canvas, fixed at the root, transparent except inside a live SceneSlot. */}
        <WebGLStageMount />
        <main id="main">{children}</main>
      </body>
    </html>
  );
}
