/**
 * THE SITE'S ADDRESSES, AND WHAT IS BEHIND THEM.
 *
 * One table, imported by the navigation, the sitemap, the footer, the menu and
 * the page-transition layer. Phase One had a `NAV` tree with `phase: 2` entries
 * pointing at homepage anchors, which was the honest shape for a one-page site
 * — a link that scrolls is better than a link that 404s. Phase Four builds the
 * pages, so the anchors become routes and this file is where the two facts a
 * route carries live: whether it EXISTS, and whether it may be INDEXED.
 *
 * WHY THOSE TWO ARE SEPARATE. `/preview/pxl` exists and must never be indexed;
 * `/boats/pxl` is reserved, does not exist, and will be indexable the day it
 * does. Collapsing them into one boolean is how an unannounced product ends up
 * in a search index — see `publication.ts`, which owns the disallow list this
 * agrees with.
 *
 * This module imports NOTHING, so `npm test` can assert that every navigation
 * destination resolves to a route that is declared here, and that nothing
 * declared unindexed is reachable from the public navigation.
 */

export type RouteId =
  | "home"
  | "boats"
  | "cabin"
  | "kadet"
  | "craft"
  | "craftManufacturing"
  | "craftMaterials"
  | "story"
  | "heritage"
  | "awards"
  | "suzuki"
  | "projects"
  | "contact"
  | "privateViewing";

export interface RouteSpec {
  id: RouteId;
  path: string;
  /**
   * The page's character. §B22 asks that every page belong to Duna without
   * every page looking identical, and that the difference come from emphasis
   * rather than from a second design system. This is that emphasis, as data:
   * one token the page's shell reads to set its ground, its image scale and
   * its motion cadence.
   */
  tone: "paper" | "depth" | "warm" | "technical" | "archival";
  /** False for a route that is declared but not built. */
  built: boolean;
  /** False for a route that must not appear in the sitemap or be indexed. */
  indexable: boolean;
  /** True when the route mounts a WebGL scene. Read by the performance audit. */
  webgl: boolean;
}

export const ROUTES: Readonly<Record<RouteId, RouteSpec>> = {
  home: { id: "home", path: "/", tone: "depth", built: true, indexable: true, webgl: true },

  boats: { id: "boats", path: "/boats", tone: "paper", built: true, indexable: true, webgl: false },
  cabin: {
    id: "cabin",
    path: "/boats/duna-61-cabin",
    /**
     * §B22 declared this `warm` — teak joinery in an enclosed hull, the page
     * graded toward the timber. PHASE D1 §46 forbids a per-variant colour
     * theme, so the monograph's ground is a RHYTHM rather than a setting and
     * nothing on the page reads this field any more. It stays because the
     * shape of this table is asserted by `npm test` and because a route that
     * declared no tone would be a route the assertion could not check.
     */
    tone: "warm",
    built: true,
    indexable: true,
    /* PHASE D1 — the product inspection scene. Read by the performance audit,
       which is the only consumer, and it must not disagree with the page. */
    webgl: true,
  },
  kadet: {
    id: "kadet",
    path: "/boats/duna-61-kadet",
    // As the Cabin's: declared, no longer read by the page, still asserted.
    tone: "depth",
    built: true,
    indexable: true,
    webgl: true,
  },

  /**
   * PHASE D3 §0 — THE CRAFT ROUTE MOVED TO `/craft`.
   *
   * *"The homepage footer currently labels a destination CRAFT but routes it
   * to `/craft/materials`. D2 has now established `/craft` as a legitimate
   * primary route. Correct the footer destination to `/craft` unless the
   * current information architecture contains a documented contrary reason."*
   *
   * ── THE CONTRARY REASON EXISTED, AND IT WAS THAT `/craft` DID NOT ───────
   *
   * D2 gave this route the job of the Craft section — *how the object is
   * composed* — but left it at the path Phase Four had given it when it was a
   * five-movement company history called "Design". So there were two defects
   * sitting on top of each other: a footer pointing at the wrong one of three
   * craft pages, and a section root whose URL and whose navigation label both
   * described a page that no longer existed.
   *
   * Pointing the footer at `/craft/design` would have fixed the first and
   * entrenched the second. So the route moved instead: `/craft` is the section
   * root, `/craft/materials` and `/craft/manufacturing` sit under it, and the
   * navigation label is COMPOSITION, which is what the page is about.
   *
   * The site has not been published at this domain — the legacy WordPress is
   * still live — so no indexed URL is being broken. See
   * `PHASE_D3_SUZUKI_PROPULSION_REPORT.md` §A.
   */
  craft: {
    id: "craft",
    path: "/craft",
    tone: "technical",
    built: true,
    indexable: true,
    webgl: false,
  },
  craftManufacturing: {
    id: "craftManufacturing",
    path: "/craft/manufacturing",
    tone: "depth",
    built: true,
    indexable: true,
    webgl: false,
  },
  craftMaterials: {
    id: "craftMaterials",
    path: "/craft/materials",
    tone: "warm",
    built: true,
    indexable: true,
    webgl: false,
  },

  /**
   * PHASE D4 §4 — THE STORY SECTION GETS A ROOT.
   *
   * *"STORY = WHY DUNA EXISTS / BRAND LINEAGE / POINT OF VIEW. HERITAGE =
   * VERIFIED CHRONOLOGY. AWARDS = EXTERNAL RECOGNITION. Same family. Different
   * purpose."*
   *
   * Three jobs, and before D4 the site had two pages. "Story" was a NAVIGATION
   * LABEL pointing at `/story/heritage`, so the section's parent link was one
   * of its own children, the menu's top-level entry and its first child were
   * the same URL, and the job §4 calls *why Duna exists* was done nowhere.
   *
   * That is the same defect D3 fixed at `/craft`, one level up: a section whose
   * root does not exist. It is fixed the same way — the root is built, the
   * navigation points at it, and the two existing pages keep their addresses.
   * NOTHING MOVES. `/story/heritage` and `/story/awards` are the URLs they have
   * always been, so unlike D3's craft move there is no redirect to write.
   */
  story: {
    id: "story",
    tone: "archival",
    path: "/story",
    built: true,
    indexable: true,
    webgl: false,
  },
  heritage: {
    id: "heritage",
    path: "/story/heritage",
    tone: "archival",
    built: true,
    indexable: true,
    webgl: false,
  },
  awards: {
    id: "awards",
    path: "/story/awards",
    tone: "paper",
    built: true,
    indexable: true,
    webgl: false,
  },

  suzuki: {
    id: "suzuki",
    path: "/suzuki-marine",
    tone: "technical",
    built: true,
    indexable: true,
    webgl: false,
  },

  /**
   * PHASE D6 — `/projects` KEPT, `/journal` WITHDRAWN.
   *
   * The two routes went into D6 in the same condition: an architecture with an
   * empty array behind it. They came out differently, because the audits found
   * different things.
   *
   * Projects had a project — the Hableány, rebuilt at Gönyű in 2025 — sitting
   * unrecognised in the Hungarian edition of the source site and, as three
   * mis-captioned photographs, in this repository already. So the route stays,
   * with `/projects/[slug]` live for the first time.
   *
   * The Journal had nothing, and never had: Duna Hajók has not published an
   * article in any language. §43 forbids keeping a weak destination merely
   * because the header contains it, so the route is gone rather than hidden —
   * a hidden route is still a live URL whose only content is an apology.
   * `PHASE_D6_JOURNAL_CONTENT_AUDIT.md` carries the search and the reasoning.
   */
  projects: {
    id: "projects",
    path: "/projects",
    tone: "paper",
    built: true,
    indexable: true,
    webgl: false,
  },

  contact: {
    id: "contact",
    path: "/contact",
    tone: "depth",
    built: true,
    indexable: true,
    webgl: false,
  },
  privateViewing: {
    id: "privateViewing",
    path: "/contact/private-viewing",
    tone: "depth",
    built: true,
    indexable: true,
    webgl: false,
  },
};

export const ROUTE_LIST: readonly RouteSpec[] = Object.values(ROUTES);

/** Everything the sitemap may carry. Built, indexable, and nothing else. */
export const INDEXABLE_ROUTES: readonly RouteSpec[] = ROUTE_LIST.filter(
  (r) => r.built && r.indexable,
);

export function routePath(id: RouteId): string {
  return ROUTES[id].path;
}
