/**
 * SHEER LIGHT.  PHASE C3, §25, §26.
 *
 * *"Build ONE Duna-specific spatial signature. Preferred concept: SHEER LIGHT.
 * Take the REAL extracted Duna sheer curve. Use it to drive a large
 * architectural soft light in the inspection world. Not a visible neon outline
 * floating over the boat. The shape of the light source / reflected highlight
 * is derived from the sheer. The visitor may not consciously identify it. But
 * the space belongs to the product."*
 *
 * ── WHAT WAS ALREADY THERE, AND WHY IT WAS NOT ENOUGH ─────────────────────
 *
 * The inspection world already had a soft overhead bank — `uBank` in
 * `atmosphere.ts` — described in its own comment as *"a diffusion panel,
 * narrow across the vessel and effectively unbounded along it"*. It is a good
 * light and it is the right kind of light, and it is also a RECTANGLE. Every
 * product studio on earth has one. §25's complaint that the ivory world
 * *"remains too generic"* is exactly that rectangle.
 *
 * So the panel keeps its position, its softness, its colour and its falloff
 * across the boat, and one thing about it changes: its LOWER EDGE is no longer
 * a straight line. It is the Duna 6.1's own extracted sheer, hung four metres
 * up and eleven metres long. What that produces on the boat is a long
 * highlight down the clear-coated topsides whose brightest run is where the
 * hull's own sheer is — because it is the same curve, at altitude.
 *
 * ── WHY A LOOKUP AND NOT A POLYNOMIAL ─────────────────────────────────────
 *
 * The obvious implementation is a least-squares polynomial, and it was built
 * and thrown away. A cubic fits this curve to 45 mm and a quartic to 33 mm,
 * and BOTH put nearly all of their residual in the same place: the forward
 * eighth, where the curve leaves a long flat run and hooks up into the stem in
 * about 400 mm. That hook is the most characteristic thing about this profile.
 * A fit that loses it is a light shaped like a generic boat, which is a worse
 * failure than the rectangle it replaced.
 *
 * Twenty-four samples of the real polyline cost one uniform array and a `mix`,
 * they carry the hook exactly, and they cannot drift from the geometry because
 * they are read out of the same generated file the drawing is drawn from.
 *
 * ── AND IT IS DELIBERATELY NOT A VISIBLE OBJECT ───────────────────────────
 *
 * §26: *"Not a visible neon outline floating over the boat."* This is a term
 * inside `dunaInspectionSky`, so it reaches the frame by exactly two routes —
 * the environment probe that lights the hull, and the backdrop behind it — and
 * by no third. There is no mesh, nothing casts it, and nothing occludes it. At
 * the camera heights this act uses, the panel itself is above the top of frame
 * in every composition; what is in frame is only ever its reflection.
 */

import { DUNA61_SHEER } from "@/webgl/scenes/current/duna61Lines.generated";

/** How many samples the shader carries. Must match `SHEER_N` in the GLSL. */
export const SHEER_SAMPLES = 24;

/**
 * The extracted sheer, binned at its crown and normalised to 0 → 1 in both
 * axes, transom first.
 *
 * BINNED AT THE CROWN, and both halves of that matter. The family carries the
 * curve twice — the hull has two sheers — and their samples interleave
 * irregularly, so an unbinned read is weighted by wherever the tessellation
 * happened to be dense. Taking the highest sample in each bin also drops the
 * transom corner, where the extracted edge runs on past the sheer proper and
 * plunges toward the platform. That corner is a real edge of this hull and it
 * is not the sheer, and it is what a draughtsman tracing this curve with a
 * pencil would leave out.
 */
export function sheerProfile(): Float32Array {
  const raw: [number, number][] = [];
  for (const line of DUNA61_SHEER) {
    for (let n = 0; n < line.length; n += 3) raw.push([line[n], line[n + 1]]);
  }

  let x0 = Infinity, x1 = -Infinity;
  for (const [x] of raw) {
    if (x < x0) x0 = x;
    if (x > x1) x1 = x;
  }

  const crown = new Array<number>(SHEER_SAMPLES).fill(Number.NEGATIVE_INFINITY);
  for (const [x, y] of raw) {
    const b = Math.min(
      SHEER_SAMPLES - 1,
      Math.max(0, Math.floor(((x - x0) / (x1 - x0)) * SHEER_SAMPLES)),
    );
    if (y > crown[b]) crown[b] = y;
  }
  /* A bin the tessellation missed takes its neighbour's value rather than
     minus infinity. On this mesh it never happens; a re-export at a coarser
     tessellation is exactly when it would, silently, once. */
  for (let i = 0; i < SHEER_SAMPLES; i++) {
    if (Number.isFinite(crown[i])) continue;
    crown[i] = i > 0 ? crown[i - 1] : crown.find((v) => Number.isFinite(v))!;
  }

  let y0 = Infinity, y1 = -Infinity;
  for (const y of crown) {
    if (y < y0) y0 = y;
    if (y > y1) y1 = y;
  }

  const out = new Float32Array(SHEER_SAMPLES);
  for (let i = 0; i < SHEER_SAMPLES; i++) out[i] = (crown[i] - y0) / (y1 - y0);
  return out;
}

/**
 * The panel, in the room. Metres.
 *
 * FOUR METRES UP AND ELEVEN LONG — which is 1.8 times the boat, and that ratio
 * is the whole trick. Make the light the same size as the object and the
 * highlight on the topsides is a one-to-one copy of the sheer, which reads as
 * a decal. Make it much bigger and the curvature washes out into the
 * rectangle it replaced. At 1.8 the highlight's crown lands a little forward
 * of the hull's own, which is what a real diffusion bank hung over a real boat
 * does, and it is why nobody will consciously identify it.
 */
export const SHEER_LIGHT = {
  /** Height of the panel's mean line above the design waterline. */
  height: 4.05,
  /** Length along the vessel. */
  length: 11.0,
  /** Centre of the panel along the vessel. Slightly forward, as the sheer is. */
  centreX: 0.35,
  /**
   * How much of the sky's vertical the sheer's own rise is worth, in
   * direction units — see the note in `dunaInspectionSky`. 0.34 puts the
   * panel's crown at 0.54 and its low run at 0.20, which is a panel that
   * fills most of the room's ceiling and still has a legible curve in it.
   */
  edgeSpan: 0.34,
  /**
   * How soft the edge is. A DIFFUSION PANEL HAS A SOFT EDGE AND NOT NO EDGE,
   * and 0.11 is the distinction: about a third of the shape, so the curve
   * survives the blur instead of being erased by it.
   */
  softness: 0.11,
} as const;

/**
 * ── PHASE C4 §19, §20 — THE WALL ──────────────────────────────────────────
 *
 * The other half of the room, and the half that is actually seen on the hull.
 * `SHEER_LIGHT` above places the overhead panel, which models the DECK and the
 * caprail; this places the tall soft vertical source beside the camera, which
 * models the TOPSIDES — 70 % of the boat in every frame of this act, and the
 * surface C3's sheer light could not reach at all. `dunaInspectionSky` carries
 * the geometry of why.
 *
 * Authored in DIRECTION UNITS, the same lesson C3 paid for on the ceiling: an
 * environment probe has no origin, so the only frame available is the one the
 * reflection is seen in. A metre of anything is meaningless here.
 */
export const SHEER_WALL = {
  /**
   * Where the band's lower edge sits at the sheer's LOWEST run — a little
   * under level, because that is where a topside's reflected ray goes.
   *
   * −0.085 rather than 0: at 0 the edge is exactly at the fold, which is where
   * the room already has a value break, and the band's own edge is then
   * invisible under it. Below the fold it is a distinct feature and the
   * highlight has somewhere to travel.
   */
  edge: -0.085,
  /**
   * How far the sheer's rise moves it, in direction units.
   *
   * 0.135 is the number this was tuned to and the tuning is worth stating: at
   * 0.06 the band is straight for all practical purposes and this is a soft
   * box; at 0.30 the highlight leaves the topsides entirely at the bow and the
   * hull has a bright band aft and nothing forward. 0.135 puts the crown of
   * the highlight at about the fore quarter, which is where this hull's sheer
   * crowns.
   */
  span: 0.135,
  /** The edge's softness. A diffusion source has a soft edge and not no edge. */
  softness: 0.055,
  /**
   * The strip's angular HEIGHT, above its own lower edge.
   *
   * The number that decides whether §20 happens. Large — the first attempt put
   * the top at 0.46, i.e. most of the sky — and the strip is a wall: every ray
   * that clears the lower edge is lit, the topsides get a broad even wash, and
   * nothing travels. Small and it is a filament: a hard bright line with no
   * roll-off, which reads as a decal.
   *
   * 0.155 is a little over the sheer's own rise (0.135), so at the crown the
   * strip's top edge is where its bottom edge is at the low run. That is the
   * condition under which the highlight is a BAND at one end of the boat and
   * a THIN RUN at the other — which is precisely what a curved topside under
   * a straight strip does, and it is why this reads as light rather than as a
   * shape painted on a hull.
   */
  height: 0.155,
} as const;
