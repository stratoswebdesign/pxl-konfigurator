/**
 * The atmosphere the whole scene shares.
 *
 * One function returns the colour of the sky in any direction, and everything
 * else asks it: the backdrop asks along the view ray, the water asks along the
 * reflected ray, the vessel asks along its own view ray to work out how much
 * haze sits between it and the camera. That is what stops a WebGL layer from
 * looking like a separate render pasted over a photograph — the reflection in
 * the water and the light on the hull are provably the same sky.
 *
 * The look is an overcast, late-day river: a very dark zenith that resolves to
 * exactly the site's "--depth" so the canvas and the DOM ground are
 * indistinguishable, a slightly lifted, faintly green band at the horizon, and
 * one broad soft key low in the west. No sun disc, no sci-fi gradient.
 */

export const ATMOSPHERE_GLSL = /* glsl */ `
uniform vec3 uZenith;
uniform vec3 uHorizon;
uniform vec3 uKeyColor;
uniform vec3 uKeyDir;

// The body of the river. Declared with the sky rather than with the water,
// because the vessel plate needs them too: a hull sinking into the surface and
// its own reflection are both tinted by the water they are sitting in, and all
// three materials must be reading the same two colours to agree.
uniform vec3 uDeepColor;
uniform vec3 uScatterColor;

// The far shore. See dunaSky.
uniform vec3 uBankColor;

/* ── CHAPTER 02 — THE PAPER FIELD ───────────────────────────────────────────
   Declared in the shared atmosphere chunk because all three materials that
   make up the river — the backdrop sphere, the water disc and the vessel plate
   — have to cross to paper on exactly the same number at exactly the same
   moment. A separate uniform per material is a separate opportunity for the
   sky to have finished the transition while the water is still halfway through
   it, and that boundary would be visible along the horizon as a hard step.

   "uPaper" is 0 for the whole of chapter 01 and does not exist as far as the
   hero is concerned; the branch it drives compiles to a mix by zero. */
uniform float uPaper;
uniform vec3  uPaperColor;
uniform vec3  uInkColor;

/* THE INSPECTION WORLD'S OWN PALETTE — a top, a fold and a floor.
   The crossing does NOT go to "uPaperColor". It used to, and one constant is
   why the middle of the old chapter measured five levels of variation from the
   top of the frame to the bottom: a colour has no shape, so mixing a world
   toward one collapses the world. "dunaInspectionSky" builds a space out of
   these four, and the crossing goes there instead. */
uniform vec3 uIvoryZenith;
uniform vec3 uIvoryHorizon;
uniform vec3 uIvoryFloor;
uniform vec3 uIvoryFar;

/* ── PROTOTYPE II §5, §22 — THE HALL'S OWN LIGHT LEVEL ───────────────────────
   SCENE 01 opens inside the geometry, before the object exists, with only the
   Duna's own drawn lines in the frame. That opening cannot happen in a fully
   lit inspection bay — a bright ivory room with nothing standing in it is an
   empty room, and it tells the visitor the scene has failed to load.

   So the room is the same room with its lights down, and "uRoom" is the
   dimmer. It is NOT a fade to black and NOT a second world crossfaded over the
   first: "dunaInspectionSky" computes the hall exactly as it always did — the
   diffusion bank, the fold, the floor, the one direction — and the last thing
   it does is put the sources at their actual output. The room's structure is
   fully present at every level, which is why the lines in the opening are
   standing in a SPACE rather than on a black card, and why raising the light
   through §7's formation reads as an inspection bay coming up rather than as
   an opacity ramp.

   §23 is the standing constraint on this: darkness is not a substitute for
   quality. The dark end is only ever occupied while there is no surface in
   frame to hide. By the time the hull has a skin, "uRoom" is most of the way
   up, and by the hero state it is exactly 1 — at which point this expression
   is the identity and the inspection world is bit-for-bit what Proof B
   authored.                                                                  */
uniform float uRoom;
/** The mineral green-black the hall settles to on standby. §27. */
uniform vec3  uVoidColor;

/* ── §22 — THE OVERHEAD BANK ────────────────────────────────────────────────
   "Inspection state: large soft architectural sources, hull curvature clearly
   modeled, no white-on-white disappearance."

   The room already has a bank of diffusion across its whole upper hemisphere,
   and that is the wrong shape for this object. A hemisphere of even light gives
   a hull ONE value from sheer to waterline — every normal on a nearly vertical
   topside sees about the same amount of it — which is precisely the flat frame
   §11 warns about, arriving from the light rather than from the background.

   What models a long curved panel is a LONG NARROW SOURCE hung above it and
   running along it. That is what every automotive studio in the world puts over
   a car, and the reason is the highlight: a strip source reflected in a curved
   surface is a bright band that travels along the curve and reports its
   curvature back to the camera. It is the single strongest cue that a surface
   is a sprayed, clear-coated panel rather than a coloured shape.

   Narrow in Z (across the boat) and long in X (fore and aft), so the highlight
   runs the length of the topside — which is also the direction the sheer runs,
   and therefore the direction the eye is already travelling.

   ZERO FOR THE HOMEPAGE. "uBank" is 0 in the hero's pool, so its chapter 02
   inspection state — which is canon and measured — is untouched. */
uniform float uBank;

/* ── §25, §26 — SHEER LIGHT ────────────────────────────────────────────────
   The overhead diffusion panel's lower edge, as twenty-four normalised
   samples of the Duna 6.1's own extracted sheer. Transom at index 0, stem at
   23. See "duna/dunaSheerLight.ts" for where they come from and why they are
   a lookup rather than a fitted curve.

   "uSheerLight" is how present the panel's SHAPE is, not how bright the panel
   is — at 0 the lower edge is straight and the room is the generic studio it
   was, at 1 it is this boat's. That is what makes it authorable as a beat
   rather than as a constant. */
#ifndef DUNA_SHEER_N
#define DUNA_SHEER_N 24
#endif
uniform float uSheerProfile[DUNA_SHEER_N];
uniform float uSheerLight;
/* (height m, length m, centre x m, edge span). The first three place the
   panel in the room; the fourth is how much of the sky's vertical the sheer's
   own rise is worth, in direction units. */
uniform vec4  uSheerPanel;
uniform float uSheerSoft;
/* ── §19, §20 — THE SHEER WALL ───────────────────────────────────────────
   (edge floor, edge span, softness, top) in direction units. The tall soft
   vertical source beside the camera whose lower edge is the boat's own sheer
   — the thing a topside actually reflects. See dunaInspectionSky below. */
uniform vec4  uSheerWall;

/* ── §18, §21 — HOW MUCH OF A ROOM THIS ROOM IS ──────────────────────────
   0 is the homepage hero's inspection state, which is canon and was measured,
   and which this file must return bit for bit. 1 is the prototype's, which is
   the room the Duna 6.1 was actually photographed in: a bright cyclorama over
   a deep polished floor, with a cove where the two meet.

   IT IS A UNIFORM AND NOT A NEW FUNCTION because both ends have to be the same
   expression — see the note on the crossing below. Two sky functions is two
   rooms, and the whole architecture of this atmosphere is that there is one
   world whose material state travels. */
uniform float uRoomDepth;

/**
 * WHAT A DIFFERENCE TERM IS A DIFFERENCE FROM.
 *
 * The room's directional lift, its overhead bank, its sheer wall and the
 * ground's own sheen are all expressed as "how much brighter than the room" —
 * which is correct, and which was written as (zenith − FLOOR) throughout,
 * which is not. It couples every additive light in the space to the colour of
 * the ground, so taking the ground down two and a half stops takes every one
 * of them UP by the same amount and the room does not get darker. Measured:
 * driving uIvoryFloor to near-black moved the rendered floor by three levels
 * out of 255.
 *
 * So the reference is the FOLD, which is the value the room is seen against
 * and the one thing in the palette that does not move when the ground does.
 * At uRoomDepth 0 it is the floor, exactly as the homepage's canon state has
 * always had it.
 */
vec3 dunaRoomBase() {
  return mix(uIvoryFloor, uIvoryHorizon, uRoomDepth);
}

/**
 * The panel's lower edge at a point along the boat, in normalised height.
 *
 * Linear between samples, and deliberately not smoothstepped: the curve is
 * already smooth and the samples are 46 cm apart on an 11 m panel seen from
 * eight metres away, so the interpolant is well below anything a reflection in
 * a clear-coated surface can resolve. What a smoothstep here WOULD do is round
 * off the forward hook, which is the one feature the lookup exists to keep.
 */
float dunaSheerEdge(float u) {
  float t = clamp(u, 0.0, 1.0) * float(DUNA_SHEER_N - 1);
  float i = floor(t);
  int a = int(i);
  int b = min(a + 1, DUNA_SHEER_N - 1);
  return mix(uSheerProfile[a], uSheerProfile[b], t - i);
}

/* ── HOW THE CROSSING TRAVELS ACROSS THE FRAME ────────────────────────────
   The transformation must not happen everywhere at once. Driving every part of
   the river to paper by one number at one rate collapses the whole frame to a
   single value, and the middle of chapter 02 was measured at eleven levels of
   variation from top to bottom against a hundred and twenty-two a beat earlier
   — a dead field with a photographic boat standing on it, and the weakest still
   on the homepage.

   IT IS KEYED ON THE RIVER'S OWN LIGHT. The obvious variable is distance, and
   distance is useless here: this camera sits seven metres up and looks very
   nearly along the surface, so "far" saturates at 1 across essentially the whole
   frame and a sweep keyed on it is the flat crossing again under a longer name.
   That was measured, not assumed. What does vary — strongly, and in exactly the
   places composition cares about — is how bright the river already is: the
   horizon slit, the far bank, the lit wave faces, the dark body underneath.

   So the bright parts cross first and the dark parts cross last. The river's own
   modelling is not merely preserved through the transition, it is briefly
   exaggerated, which is why the middle now reads as light coming up off water
   rather than as a grey card.

   BOTH END STATES ARE EXACT. At uPaper 0 the second term is ≤ 0 and clamps to 0;
   at uPaper 1 the expression is ≥ 1 and clamps to 1. Nothing this function does
   can move the frame the chapter opens on or the one it lands on — which is the
   condition §25 sets: fix the composition, do not disturb what works. */
const float PAPER_SWEEP = 0.45;

/**
 * THE DIMMER, as a gain and as a transform.
 *
 * Two functions because the hall's light has to be applied to two different
 * kinds of quantity, and applying the wrong one is a visible bug rather than a
 * rounding error:
 *
 *   dunaRoomLit   for a COLOUR — a piece of ground, a piece of sky. Sources at
 *                 their real output, plus the standby ambient underneath.
 *   dunaRoomGain  for a DIFFERENCE — a highlight, a sheen, anything that is
 *                 already expressed as "how much brighter than its
 *                 surroundings". Adding the standby ambient to one of those
 *                 would put a floor under a term whose whole meaning is that it
 *                 goes to zero.
 */
float dunaRoomGain() {
  return mix(0.022, 1.0, uRoom);
}

vec3 dunaRoomLit(vec3 c) {
  return c * dunaRoomGain() + uVoidColor * (1.0 - uRoom);
}

/* Relative luminance, Rec. 709. */
float dunaLuma(vec3 c) {
  return dot(c, vec3(0.2126, 0.7152, 0.0722));
}

/* ── PHASE C4 §50, §51, §52 — ONE GRADE OVER TWO WORLDS ──────────────────

   *"Ivory and Danube currently feel like two well-rendered worlds. They need
   to feel like two states of the SAME visual universe. Create a consistent
   grade philosophy."*

   The two worlds are already one expression — every fragment of both is
   computed by the same functions on the same uPaper — and they still read as
   two, because what separates them is not hue, it is the SHAPE OF THE VALUE
   RANGE. Measured on the C4 heroes: the ivory frame puts 0.09 per cent of its
   pixels below RGB 4 and the Danube frame puts 2.27 per cent below it. One
   world has a floor and the other has a hole, and no amount of shared colour
   makes those look like the same camera.

   §49 rules out a postprocessing stack and it is right to: a LUT over the
   whole canvas is exactly the "cinematic dependency" that makes a piece of
   real-time work look like a piece of real-time work with a filter on it. So
   the grade is applied where the world is COMPUTED, in linear radiance, before
   any tone mapping — three lines, no second pass, no render target.

     THE LIFT (§51)   nothing in either world is allowed to be nothing. The
       floor is a cool near-neutral rather than a grey, because a lifted black
       that is neutral reads as fog and a lifted black that is slightly cool
       reads as a shadow with air in it. It is keyed on how dark a fragment
       already is, so it is worth its full value in the river's body and
       nothing at all anywhere above about six per cent — the ivory world's
       midtones cannot move.
     THE SHOULDER (§52)  a soft roll above 0.82 instead of a clip at 1. The
       ivory hero measures 0.001 per cent clipped without it and that is a
       measurement of the current cameras, not a property of the room; a
       shoulder is what makes it a property of the room.
     THE SPLIT (§50)  the highlights take a trace of the inspection world's
       warmth and the shadows a trace of the river's green. That is what one
       camera with one profile does to two locations, and it is the only part
       of this function whose job is to make the two feel related rather than
       to protect the ends of the range.

   uGrade is 0 in the homepage's pool. Its chapter 02 inspection state is canon
   and this function is the identity there.                                  */
uniform float uGrade;

vec3 dunaGrade(vec3 c) {
  if (uGrade <= 0.0) return c;
  float y = dunaLuma(c);

  /* §51 — the floor. Cool, small, and gone by six per cent. */
  vec3 g = c + vec3(0.0026, 0.0034, 0.0041) * (1.0 - smoothstep(0.0, 0.06, y));

  /* §52 — the shoulder. */
  g = g / (1.0 + max(vec3(0.0), g - 0.82) * 0.85);

  /* §50 — one camera over two locations. */
  float hi = smoothstep(0.30, 0.95, y);
  float lo = 1.0 - smoothstep(0.0, 0.22, y);
  g *= mix(vec3(1.0), vec3(1.012, 1.004, 0.988), hi);
  g *= mix(vec3(1.0), vec3(0.982, 1.004, 1.000), lo);

  return mix(c, g, uGrade);
}

/**
 * How far the crossing has reached on ground of a given brightness.
 *
 * The 5.0 puts the river's useful range — a near-black body up to the lit slit
 * on the horizon — across the whole 0 → 1 of the key. The river is dark enough
 * that without it almost every pixel would key at nearly zero and the sweep
 * would, once again, do nothing.
 */
float dunaPaperAt(vec3 ground) {
  float key = clamp(dunaLuma(ground) * 5.0, 0.0, 1.0);
  return clamp(uPaper * (1.0 + PAPER_SWEEP) - PAPER_SWEEP * (1.0 - key), 0.0, 1.0);
}

/* The leading edge — where the crossing has reached on the brightest ground.
   What the sky, the plate and its reflection are tied to, so that the things
   standing IN the river leave with the light rather than after it. */
float dunaPaperFar() {
  return clamp(uPaper * (1.0 + PAPER_SWEEP), 0.0, 1.0);
}

/**
 * THE WARM IVORY INSPECTION SPACE. §9.
 *
 * A museum room, an automotive studio, an industrial-design inspection bay —
 * and none of them is an infinity cyc, which is what a single light constant
 * produces and what §9 rules out by name. This is a SPACE: a bank of diffusion
 * overhead, a soft wide fold where the field meets the ground, a floor that
 * deepens away from the subject, and one direction in the room.
 *
 * It shares "uKeyDir" with the river deliberately. The break in the cloud and
 * the near edge of the diffusion are the same axis, so when the world changes
 * state the light does not swing — the key softens where it stands. §10 asks
 * for exactly that: the product light evolves with the environment, and no
 * light is ever switched.
 *
 * Its gradient is also what does the work §11 is worried about. A white hull
 * against a flat ivory field merges into one shape; against a field that is
 * lighter above the sheer and deeper below it, the topsides have something to
 * be a value against at every height, and the separation is the environment's
 * rather than an outline's.
 */
vec3 dunaInspectionSky(vec3 dir) {
  float h = dir.y;

  /* ── THE ONE THING THIS ROOM HAS TO GET RIGHT ────────────────────────────
     A HARD CHINE IS A NORMAL THAT TIPS FROM SLIGHTLY UP TO SLIGHTLY DOWN. It
     is visible if and only if those two directions return different values.

     The first version of this function was too polite about that. Measured off
     the capture: the field two degrees above level came back at 0.758 relative
     luminance and the floor two degrees below at 0.734, so the chine — the
     single most characteristic line on this hull — had a two per cent value
     break to live in and did not appear at all. Nor did the run of the
     topsides: sheer to waterline varied by 2.6 %, against 20 % bow to stern.
     A boat that models along its length and not across it is a flat shape with
     a gradient on it, which is §11's "hull and background merge" arriving from
     the inside.

     So the fold is asymmetric, and it is FAST. Above it the field opens quickly
     toward the diffusion overhead; below it the floor arrives within a degree
     and keeps deepening. A ray a couple of degrees above level now returns
     about 0.79 and one the same distance below about 0.60 — a quarter of the
     scale, across exactly the boundary the hull's own geometry crosses. That
     single break is what draws the chine, the tuck of the topsides, the
     underside of the caprail and the flare at the bow, and it draws them with
     light rather than with an edge. */

  /* ABOVE — the diffusion, opening quickly. The river closes into its zenith at
     26x because six degrees of sky in a letterbox has to BE the page's
     background; this world has the whole upper frame to describe a room in,
     and it has to be measurably brighter than the floor within a couple of
     degrees of level for anything on the hull to read against it. */
  /* ── §21 — AND WHY THE UPPER FIELD HAD NO GRADIENT IN IT ────────────────
     At 5.0 the field reaches its zenith value inside twelve degrees of level,
     so everything above that — which at these cameras is the top forty per
     cent of the picture — is ONE VALUE. That is a cyclorama, and §21 asks for
     it to stop being one. At 2.2 the wall takes about twenty-seven degrees to
     open, which is what a real painted cyc does and what gives the frame a
     low-contrast vertical gradient to compose a white hull against.

     The hero's own room keeps 5.0 exactly. */
  float rise = mix(5.0, 2.2, uRoomDepth);
  vec3 sky = mix(uIvoryHorizon, uIvoryZenith, pow(clamp(h * rise, 0.0, 1.0), 0.55));

  /* THE FOLD, WHICH IS NOT A HORIZON. Still soft, and now much shallower — it
     seats the two hemispheres against each other rather than drawing a band
     between them. §5 asks the horizon to become abstract, not to be replaced
     by a second one. */
  sky = mix(sky, uIvoryHorizon, exp(-abs(h) * 30.0) * 0.22);

  /* BELOW — the floor, arriving inside a degree and deepening toward the
     sweep's far edge. This is what a reflected ray that dips under level lands
     on, and it is why the tuck of the topsides, the chine and the inside of
     the sheer are modelled in the inspection state rather than going flat. */
  sky = mix(
    sky,
    mix(uIvoryFloor, uIvoryFar, clamp(-h * 6.0, 0.0, 1.0)),
    smoothstep(0.0, 0.012, -h)
  );

  /* ── §21 — THE COVE ─────────────────────────────────────────────────────

     *"one geometry-derived architectural boundary… do not create a physical
     showroom."*

     A cyclorama is not a wall meeting a floor at a corner; it is a wall
     CURVING into a floor, and the curve is why a cyc has no visible join.
     What it does have — in every photograph ever taken in one, including the
     plate this act is registered to — is a soft dark run just under the
     tangent point, where the sweep turns away from the overhead bank and
     stops receiving it. That run is the only architecture in the room, it is
     a LIGHTING fact rather than a drawn line, and it is what tells the eye
     the ground has an extent.

     Two degrees wide and worth about eight per cent, on a room whose fold is
     already asymmetric. It is deliberately below anything a viewer will
     notice as a feature and precisely enough that they will stop reading the
     ground as infinite. */
  sky *= 1.0 - 0.085 * uRoomDepth * exp(-pow((h + 0.035) / 0.030, 2.0));

  /* ONE DIRECTION. Broad and faint — the diffusion bank standing closer on one
     side, not a second light. Without it the room is isotropic, and an
     isotropic room is the grey CGI studio again in a warmer colour. */
  float g = max(dot(dir, uKeyDir), 0.0);
  sky += (uIvoryZenith - dunaRoomBase()) * pow(g, 3.0) * 0.35;

  /* ── THE BANK, WHICH IS NOW THIS BOAT'S. §25, §26. ───────────────────────

     Above the fold only — a source below the horizon is a floor, not a light —
     narrow across the vessel and effectively unbounded along it. The falloff
     across stays Gaussian, because the thing being described is a diffusion
     panel and a hard-edged reflection of one in a clear-coated hull reads as a
     mirror rather than as a highlight.

     WHAT CHANGED IS THE LOWER EDGE. It was smoothstep(0.18, 0.72, dir.y) —
     a straight line, i.e. a rectangle, i.e. the panel every product studio on
     earth already owns, which is precisely §25's complaint that the ivory
     world "remains too generic". It is now the Duna's own sheer, hung four
     metres up and eleven long.

     THE DIRECTION IS TURNED INTO A STATION FIRST. A ray leaving the hull
     toward the panel meets it at a height of uSheerPanel.x, so where along
     the boat it lands is height/dir.y along dir.x — a real intersection
     with a real plane, not a reprojection of the direction itself. Without it
     the curve is painted on the inside of a sphere and slides across the boat
     as the camera moves, which is the tell of a matte rather than a light. */
  float bankAcross = exp(-dir.z * dir.z * 7.5);

  float bankUp = smoothstep(0.18, 0.72, dir.y);
  if (uSheerLight > 0.0 && dir.y > 0.02) {
    float station = (uSheerPanel.x / max(dir.y, 0.02)) * dir.x;
    float u = clamp((station - uSheerPanel.z) / uSheerPanel.y + 0.5, 0.0, 1.0);

    /* ── THE EDGE, IN DIRECTION UNITS, AND WHY IT IS AUTHORED THERE ────────

       Solving the edge in METRES and dividing by the panel's height is the
       obvious construction and produces a room with no signature in it at
       all: the sheer is 670 mm of rise on a panel four metres up, so the
       whole curve moves the edge by 0.13 of a direction unit while the
       softness is 0.42 — the shape a tenth of the size of the blur over it.
       So the edge is authored where it is SEEN. */
    float edge = 0.20 + uSheerPanel.w * dunaSheerEdge(u);
    float shaped = smoothstep(edge - uSheerSoft, edge + uSheerSoft, dir.y);
    bankUp = mix(bankUp, shaped, uSheerLight);
  }

  sky += (uIvoryZenith - uIvoryHorizon) * bankUp * bankAcross * 3.2 * uBank;

  /* ── PHASE C4 §19, §20 — THE SHEER WALL ─────────────────────────────────

     *"Implement the previously proposed SHEER LIGHT if not already visually
     effective… create a large architectural emitter whose shape is derived
     from the Duna sheer. The effect should be visible primarily ON THE BOAT."*
     And §20: *"a long highlight travels across the hull flare… describing bow
     volume, chine, topside curvature as the camera moves."*

     THE OVERHEAD PANEL ABOVE CANNOT DO THAT, AND THE REASON IS GEOMETRY. A
     hull's topsides are very nearly vertical. A ray leaving one toward a
     camera a little above it reflects to about six degrees BELOW level on the
     CAMERA'S OWN SIDE of the room — reflect(-V, N) with N ≈ +Z and V ≈ +Z is
     ≈ +Z. bankAcross is exp(−7.5·dir.z²), which at dir.z = 1 is 0.0006. The
     overhead bank is therefore worth nothing at all on the largest surface in
     every frame of this act, and C3's captures show exactly that: a flat
     topside with no highlight anywhere on it.

     What models a topside is what every automotive studio in the world puts
     beside the camera and no product render ever remembers: a TALL SOFT
     VERTICAL SOURCE — a wall of diffusion — running the length of the object.
     Its reflection in a clear-coated topside is a long bright band, and where
     the surface turns (the flare at the bow, the tumblehome aft, the chine)
     that band's edge MOVES, which is how a photograph reports curvature.

     SO THE SHEER GOES ON THE WALL, NOT ON THE CEILING. The band's lower edge
     is the Duna 6.1's own extracted sheer, sampled along the boat. As the
     hull's flare varies from stem to transom the reflected ray crosses that
     edge at different heights, and what lands on the topsides is a highlight
     whose crown is where the boat's own sheer crowns. The visitor sees a hull
     that is beautifully lit; the room is what makes it so.

     ── AND IT IS STILL NOT A VISIBLE OBJECT ──────────────────────────────
     §26 stands. This is a term inside the sky function, so it reaches the
     frame by the environment probe and the backdrop and by nothing else. At
     every camera in this act the wall is behind the viewer.

     ── WHAT u IS, HONESTLY ─────────────────────────────────────────────
     A probe is direction-only: there is no origin to intersect a plane with,
     which is why the overhead panel's station solve above cannot be reused
     here. dir.x is used directly, and it is a monotone stand-in for station
     rather than a station: the surfaces that return this band sweep from
     about −0.35 (a topside turned aft) to +0.55 (the flare at the stem) as
     you walk the hull, so the sheer's run maps onto the hull's run in the
     right order and at roughly the right rate. The crown lands a little
     forward of the hull's own, which is what a real bank hung over a real
     boat does — see SHEER_LIGHT.                                          */
  if (uSheerLight > 0.0) {
    /* The camera's side of the room. Broad — a wall, not a strip light — and
       gone entirely on the far side, so the shadow side of the hull stays a
       shadow side. */
    float wallSide = smoothstep(-0.10, 0.62, dir.z);
    float u = clamp(dir.x * 1.10 + 0.42, 0.0, 1.0);
    /* The lower edge: the Duna sheer, hung so its lowest run sits a little
       under level and its crown a little over. That places the band exactly
       across the elevations a topside returns. */
    float edge = uSheerWall.x + uSheerWall.y * dunaSheerEdge(u);
    /* ── IT IS A STRIP, AND BOTH OF ITS EDGES CARRY THE SHEER ─────────────

       The first version gave the source a lower edge cut to the sheer and a
       top four fifths of the way up the sky, and what that is is a WALL —
       every ray that clears the edge is lit, so the topsides came back with a
       broad even wash on them and no travelling highlight anywhere. §20 does
       not ask for a brighter hull; it asks for *"a long highlight that
       describes bow volume, chine and topside curvature AS THE CAMERA
       MOVES"*, and a wash cannot describe anything because it has only one
       edge and that edge is off the top of the surface.

       So it is a strip of constant angular height whose BOTH edges are the
       Duna sheer, which is what a studio hangs beside a car and is the exact
       shape of the highlight that appears in the topsides. Where the hull's
       flare tips the reflected ray off the strip, the highlight ends, and
       that is the boat reporting its own curvature. */
    float top = edge + uSheerWall.w;
    float strip = smoothstep(edge - uSheerWall.z, edge + uSheerWall.z, dir.y)
                * (1.0 - smoothstep(top - uSheerWall.z, top + uSheerWall.z, dir.y));

    /* ── AND THE WALL THE STRIP HANGS IN FRONT OF ─────────────────────────

       Deepening the ground two and a half stops (§18) did the composition
       exactly the good it was meant to and did the HULL a harm nobody had
       priced: a topside is a near-vertical surface facing outward and a
       little down, so most of its diffuse light comes from the LOWER
       hemisphere, and taking that hemisphere down took the boat with it.
       Measured on the first capture at the new floor: the hull's lit topside
       came back at 0.63 relative luminance against a ground at 0.72 — a white
       boat darker than the floor it is standing on, which is not a lighting
       decision, it is an error.

       What a photographer does about that is not turn the floor back up. It
       is to put a large white bounce beside the camera, which is the same
       object this term already is: a studio wall is a big pale surface with a
       strip light in front of it, and C4 had built only the strip.

       So the source has two parts, and the ratio between them is the art
       direction. The BODY is broad and low — it fills the topsides and gives
       them somewhere to be white — and the STRIP is the sheer-shaped
       highlight that describes the flare (§20). Take the body away and the
       hull is grey; take the strip away and the hull is evenly lit and
       featureless. Both, and the object is modelled AND lit. */
    float body = smoothstep(-0.34, 0.10, dir.y) * (1.0 - smoothstep(0.30, 0.75, dir.y));

    sky += (uIvoryZenith - dunaRoomBase())
         * (strip * 3.1 + body * 0.95) * wallSide
         * uSheerLight * uBank;
  }

  /* ── THE LIGHTS COME UP ──────────────────────────────────────────────────
     A DIMMER, NOT A DISSOLVE, and the distinction is the whole reason this is
     one line of arithmetic rather than a second sky function.

     The sources are put at their real output — one multiply, which is what
     dimming a light bank does to every surface it illuminates simultaneously —
     and the standby ambient is added underneath, which is what remains in a
     hall when the working lights are off. So the room at "uRoom" = 0 is not a
     darker picture of the room: it is the same geometry of light at four per
     cent, and the fold, the direction and the floor's fall-off are all still
     in it, three stops down. Turn the dimmer up and the frame opens into the
     bay it was already standing in.

     Both ends are exact, which matters because Proof B's ivory end state is
     canon and this must not move it: at "uRoom" = 1 the second term is zero
     and the first is "sky × 1".                                              */
  return dunaRoomLit(sky);
}

vec3 dunaSky(vec3 dir) {
  float h = dir.y;

  /* ── THE RIVER'S OWN SKY LOSES DEPTH BEFORE IT LOSES COLOUR ──────────────
     §4: "the sky loses atmospheric depth". Two things go, on "uPaper", before
     the ivory has arrived anywhere:

       THE CLOSURE OPENS.  The overcast lid lifts from 26× to 5×, so the lit
         band stops being a slit standing on a bank and becomes a broad, shallow
         gradient — which is what a diffused studio field looks like from
         inside a river's colours.
       THE SHORE GOES.     The far bank and the near shore are the strongest
         horizontals in the frame and they are the last thing that would cross
         under a luminance-keyed sweep, being the darkest ground in it. Left
         alone they would survive as a hard dark line across an ivory field at
         B 0.90 — a horizon in a room. So they are faded on their own schedule,
         and by 0.78 the world has no shore in it at all.

     Both are zero-cost at "uPaper" 0: "close" is 26 and "shore" is 1, which is
     the river exactly as it was authored. */
  float close = mix(26.0, 5.0, smoothstep(0.10, 0.80, uPaper));
  float shore = 1.0 - smoothstep(0.30, 0.78, uPaper);

  // Overcast closes into the zenith almost immediately: two degrees above the
  // horizon the sky is already the site's --depth.
  //
  // That number is set by the composition, not by meteorology. The band is a
  // letterbox and the camera is a metre above the water, so the sky inside the
  // frame is barely six degrees tall — the whole of it. Let the lift spread
  // across that and the band's upper half is a wash several stops brighter
  // than the hero section it sits inside, and the join between canvas and DOM
  // becomes a visible shelf. Closed up this tightly, the sky in frame *is* the
  // page's background, and all that remains of the lift is a luminous slit
  // standing on the far bank — which is what a river at dusk actually looks
  // like, and which reads as one horizon rather than two.
  float t = clamp(h * close, 0.0, 1.0);
  vec3 sky = mix(uHorizon, uZenith, pow(t, 0.55));

  // THE FAR BANK.
  //
  // The Danube at Győr is a river, not an ocean: something always stands on
  // the other side of it. A dark strip a degree and a half high is the whole
  // difference between water with a shore and a gradient that happens to be
  // green. It also does most of the work in the surface itself — at one metre
  // of eye height almost every reflected ray leaves at a grazing angle, and a
  // grazing ray lands here rather than in the sky.
  float bank = 1.0 - smoothstep(0.0, 0.013, h);
  sky = mix(sky, uBankColor, bank * 0.92 * shore);

  // Rays that dip below the horizon — a steep reflection off a wave face —
  // see the near shore instead. Darker still, and with no lift at all.
  float below = clamp(-h * 9.0, 0.0, 1.0);
  sky = mix(sky, uBankColor * 0.5, below * shore);

  // One break in the cloud. Two lobes: a tight core the water can throw a
  // specular path off, and a wider one that lifts the quadrant around it.
  // Held above the bank, because a gap in cloud is in the sky and not in the
  // treeline, and kept narrow — a soft patch of light this large in a six
  // degree frame stops being weather and becomes a vignette.
  float g = max(dot(dir, uKeyDir), 0.0);
  /* The break in the cloud closes as the world becomes a room: a hard gap in
     weather has no meaning in a studio, and "dunaInspectionSky" carries the
     direction from here on. */
  sky += uKeyColor * (pow(g, 34.0) * 0.5 + pow(g, 11.0) * 0.045)
       * smoothstep(0.0, 0.03, h) * mix(1.0, 0.22, uPaper);

  return sky;
}
`;

/**
 * Cheap value noise. Used only to break up foam and to keep the water from
 * showing the regular beat of its own sine trains — never as the primary
 * surface, which is why two octaves are enough.
 */
export const NOISE_GLSL = /* glsl */ `
float dunaHash(vec2 p) {
  p = fract(p * vec2(233.34, 851.73));
  p += dot(p, p + 23.45);
  return fract(p.x * p.y);
}

float dunaNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  vec2 u = f * f * (3.0 - 2.0 * f);
  return mix(
    mix(dunaHash(i), dunaHash(i + vec2(1.0, 0.0)), u.x),
    mix(dunaHash(i + vec2(0.0, 1.0)), dunaHash(i + vec2(1.0, 1.0)), u.x),
    u.y
  );
}

float dunaFbm2(vec2 p) {
  return dunaNoise(p) * 0.62 + dunaNoise(p * 2.17 + 11.3) * 0.38;
}
`;

/**
 * The backdrop: the sky, drawn once, behind everything.
 *
 * An inverted sphere rather than a screen-space quad, because the water is
 * already asking "dunaSky" for a *direction* and this way both are reading the
 * same function through the same interpolation. It is drawn first with depth
 * testing off, so it costs one untextured fill of the slot's rectangle and
 * nothing else.
 *
 * The zenith resolves to the site's "--depth", which is also the hero
 * section's own background colour. Above the horizon the WebGL band and the
 * DOM around it are therefore the same colour by construction, and the seam
 * between them cannot be found.
 */
export const BACKDROP_VERTEX = /* glsl */ `
varying vec3 vDir;

void main() {
  vDir = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`;

export const BACKDROP_FRAGMENT = /* glsl */ `
uniform float uOpacity;

varying vec3 vDir;

void main() {
  /* Keyed on its OWN brightness, by the same rule the surface uses — so the
     sky's structure (the lit slit, the bank, the closed zenith) survives the
     crossing instead of collapsing to one value, and so the two materials agree
     exactly along the horizon: out there the water has already resolved into
     this same sky colour, and an identical colour through an identical function
     cannot produce a step.

     WHAT IT CROSSES TO IS A SPACE, not "--paper". Both ends of the mix have
     structure — a lit band over a dark bank at one end, a diffusion bank over a
     warm floor at the other — so every frame in between has structure too. That
     is the difference between a world changing material state and two pictures
     dissolving into each other. */
  vec3 dir = normalize(vDir);
  vec3 base = dunaSky(dir);
  vec3 sky = mix(base, dunaInspectionSky(dir), dunaPaperAt(base));
  gl_FragColor = vec4(dunaGrade(sky), uOpacity * dunaRakeMask());
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
