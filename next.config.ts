import type { NextConfig } from "next";

/**
 * GITHUB_PAGES=true builds the static export served at stratoswebdesign.github.io/pxl-konfigurator/ — the
 * repository's name is the base path. Without it, `next dev` serves the app at the root.
 */
const pages = process.env.GITHUB_PAGES === "true";
const basePath = pages ? "/pxl-konfigurator" : "";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  poweredByHeader: false,
  ...(pages ? { output: "export" as const, basePath, trailingSlash: true } : {}),
  images: {
    formats: ["image/avif", "image/webp"],
    deviceSizes: [420, 640, 828, 1080, 1440, 1920, 2048],
    imageSizes: [220, 320, 480],
    qualities: [62, 75],
    ...(pages ? { unoptimized: true } : {}),
  },
  env: {
    NEXT_PUBLIC_BASE_PATH: basePath,
  },
  experimental: {
    optimizePackageImports: ["gsap"],
  },
};

export default nextConfig;
