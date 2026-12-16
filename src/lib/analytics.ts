/**
 * The analytics seam.
 *
 * THERE IS NO ANALYTICS PROVIDER IN THIS PROJECT, and §60 is explicit that this
 * phase must not add one. What it asks for instead is a contract: a named set
 * of semantic events, defined once, so that wiring a provider later is an
 * implementation of `PxlAnalyticsSink` rather than a search through components
 * for the places something interesting happens.
 *
 * So this file is a list of events and a `track` that, by default, does
 * nothing. That is not a placeholder — it is the correct behaviour for a site
 * with no consent banner, no provider and no data-processing agreement. A
 * default that silently queued events for a future flush would be a default
 * that starts collecting the moment somebody adds a provider, without anyone
 * deciding to.
 *
 * WHAT IS AND IS NOT IN A PAYLOAD. Slugs, preset ids and counts. No permalink
 * with a query string that could later carry a name, no free text from a form,
 * no identifiers of any kind. Every field below is derivable from state the
 * page already holds and describes the *product interaction*, not the person.
 */

/* ── The events ────────────────────────────────────────────────────────────*/

export type PxlAnalyticsEvent =
  /** The configurator became interactive. Once per entry. */
  | { name: "pxl_configurator_open"; surface: "preview"; entry: "direct" | "product" }
  /**
   * An option was selected. Slugs, because they are the stable ids.
   *
   * `category` is `"<category>/<control>"` from Phase Four on — the INTERIOR
   * category owns three controls, and an event that named only the category
   * could not distinguish a cockpit colour from a console one.
   */
  | { name: "pxl_finish_change"; category: string; from: string; to: string }
  /** A configuration category was opened in the rail. */
  | { name: "pxl_category_open"; category: string }
  /**
   * A camera preset was chosen, or the viewer took the camera themselves.
   *
   * `"category"` is the composition offered the first time a category is
   * opened (§A26). Distinguished from `"control"` because the two answer
   * different questions: one is a viewer choosing a shot, the other is the
   * art direction choosing one for them.
   */
  | { name: "pxl_camera_change"; preset: string; source: "control" | "drag" | "category" }
  /** The configuration link was copied. `query` is the serialised choice. */
  | { name: "pxl_share"; query: string; method: "clipboard" | "share-sheet" }
  /** RESET returned the configuration to the delivered boat. */
  | { name: "pxl_reset"; from: string }
  /** The request flow was opened. Nothing is transmitted by opening it. */
  | { name: "pxl_request_start"; query: string }
  /** The immersive product-focus view was entered or left. */
  | { name: "pxl_focus"; on: boolean }
  /** A client-side snapshot was produced, or could not be. */
  | { name: "pxl_snapshot"; ok: boolean };

/**
 * ── PHASE D5 §49, §50 — THE COMMERCIAL EVENTS ─────────────────────────────
 *
 * §49 asks for the enquiry funnel *"according to the project's existing
 * analytics conventions"*, and the convention this file establishes is the one
 * in the header: slugs, presets and counts, never a field and never a person.
 *
 * §50 is absolute — *"NEVER SEND MESSAGE CONTENT TO ANALYTICS. No PII. No
 * email. No phone. No free-text message."* — and the way it is kept is that the
 * payloads below have nowhere to put any of it. `enquiry_invalid` carries the
 * NUMBER of fields that failed and not which, because "the email field was
 * rejected" is one bit away from the address itself in a session recording.
 * `enquiry_result` carries the failure code, which is a fact about the server.
 *
 * The reference is not here either. It is in the message the yard receives and
 * on the visitor's screen; putting it in an event would make it the join key
 * between an analytics profile and a named person.
 */
export type EnquiryAnalyticsEvent =
  /** The visitor touched the form. `carried` says whether context arrived. */
  | { name: "enquiry_start"; intent: "viewing" | "general"; carried: boolean }
  /** A valid request left the page, by whichever transport this build has. */
  | { name: "enquiry_submit"; intent: "viewing" | "general"; transport: "post" | "mail" }
  /** Validation stopped a submit. A count, never a field name. */
  | { name: "enquiry_invalid"; intent: "viewing" | "general"; fields: number }
  /** What the endpoint said. */
  | {
      name: "enquiry_result";
      intent: "viewing" | "general";
      ok: boolean;
      code?: string;
    };

/** Everything this site may record. */
export type DunaAnalyticsEvent = PxlAnalyticsEvent | EnquiryAnalyticsEvent;

export type PxlAnalyticsSink = (event: DunaAnalyticsEvent) => void;

/* ── The seam ──────────────────────────────────────────────────────────────*/

let sink: PxlAnalyticsSink | null = null;

/**
 * Install the provider. Called by nobody today.
 *
 * One function, one module-level variable, no registry of subscribers: there is
 * exactly one analytics destination in any site that has one, and a fan-out
 * this file cannot test is a fan-out this file should not have.
 */
export function setAnalyticsSink(next: PxlAnalyticsSink | null): void {
  sink = next;
}

/**
 * Record an event, if anything is listening.
 *
 * Never throws. A provider that fails is a provider that fails; it is not a
 * reason for a swatch to stop working, and a configurator that breaks because a
 * tag manager 404'd is the single most avoidable outage on a marketing site.
 */
export function track(event: DunaAnalyticsEvent): void {
  if (process.env.NODE_ENV !== "production" && typeof window !== "undefined") {
    // The development mirror. Not a queue and not persisted — a bounded ring on
    // `window` so that the event contract can be *verified* in a browser
    // ("interact, then read `__dunaEvents`") without a provider existing.
    const w = window as unknown as { __dunaEvents?: DunaAnalyticsEvent[] };
    const log = (w.__dunaEvents ??= []);
    log.push(event);
    if (log.length > 100) log.shift();
  }
  if (!sink) return;
  try {
    sink(event);
  } catch {
    /* see the note above */
  }
}
