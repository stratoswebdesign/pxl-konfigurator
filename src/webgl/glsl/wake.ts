/**
 * THE DUNA WAKE.
 *
 * This is the signature of the whole phase, so it is authored rather than
 * simulated. There is no fluid solver here and there does not need to be one:
 * a real displacement wake is a *stationary* pattern in the hull's frame, and
 * the shape of that pattern has been known since Kelvin. It is a set of
 * diverging arms inside a fixed half-angle, filled with transverse crests
 * whose curvature comes from the stationary-phase condition. Evaluate that
 * closed form per fragment and you get a wake that is physically plausible in
 * every frame, for the price of a few dozen instructions and no state at all.
 *
 * What makes it Duna rather than generic:
 *
 *   • THREE PAIRS OF ARMS, at 0.29 / 0.67 / 1.00 of the Kelvin half-angle,
 *     carrying the opacity ramp 1.00 / 0.87 / 0.74. Those are exactly the six
 *     curves and exactly the ramp of the Phase One <WakeLine> SVG. The 3D wake
 *     is not "like" the site's graphic motif; it is the same drawing, solved
 *     in world space.
 *   • THE DIVERGENCE PROFILE is "s^0.78", not a straight line — the arms leave
 *     the stern tight and open late, which is the concave attack of the
 *     authored SVG curves and of the hull's own sheer.
 *   • LINEIFY. At the end of the hero the arms narrow to a constant *screen*
 *     width and shift from foam to hairline. The physical wake becomes the
 *     graphic wake, and hands the page over to the DOM.
 *
 * Coordinates: "u" runs astern from the transom along the wake axis, "v" is
 * lateral. Everything is in metres, so a 6.1 m boat throws a 6.1 m boat's wake.
 *
 * Derivatives are analytic. Finite-differencing this field would mean
 * evaluating it three times per fragment for a normal, and the closed form is
 * short enough to differentiate by hand:
 *
 *   a(u)  = K·L·s^0.78                    arm offset,  s = u/L
 *   w(u)  = w0 + (w1−w0)·s                arm width
 *   q     = (|v| − a)/w
 *   E     = exp(−q²)                      the crest itself
 *   ∂E/∂v = −2q·sign(v)/w · E
 *   ∂E/∂u = 2q·(a′ + q·w′)/w · E          (using |v| − a = q·w)
 */

export const WAKE_GLSL = /* glsl */ `
uniform vec2  uWakeOrigin;    // transom, world XZ
uniform vec2  uWakeAxis;      // unit vector pointing astern
uniform float uWakeLength;    // metres of wake behind the transom
uniform float uWakeSpeed;     // 0 at rest, 1 at cruising — drives everything
uniform float uWakeLift;      // master amplitude, in metres
uniform float uLineify;       // 0 physical wake, 1 graphic hairlines
uniform float uLinePixelScale;// metres-per-pixel at unit distance
uniform vec3  uFoamColor;
uniform vec3  uLineColor;

/**
 * CHAPTER 02 — the drain. 0 is the full six-curve wake; 1 is one line.
 *
 * Three things happen along this one number, in an order that matters:
 *
 *   0.00 → 0.45  the innermost pair of arms goes
 *   0.25 → 0.75  the middle pair goes
 *   0.55 → 1.00  the far side goes, leaving the near arm alone
 *   0.00 → 1.00  the divergence exponent eases from s^0.78 to s^1.00
 *
 * The last of those is what makes the hand-off to the DOM possible at all. A
 * Kelvin arm is a curve, and matching a curve between a shader and an SVG means
 * agreeing on a sampling; at exponent 1.0 the arm is a straight world-space ray
 * from the transom, so the DOM only has to project two points to be drawing the
 * identical line. See "wakeProjection".
 */
uniform float uDrain;

/* ── PHASE C5 §48–§50 — THE PROPELLER ─────────────────────────────────────

   *"Create one subtle physical event… motor settles / engages, water near
   prop begins moving, local disturbance forms, stern reflection breaks, wake
   starts developing. Cause → effect."* And §50: *"The motor's primary visual
   consequence is not UI data. It is WATER MOVEMENT."*

   So the propulsion chapter's payoff is a term in the water shader and not a
   readout, an overlay, or a spinning propeller. "uThrust" is the cause;
   everything "dunaThrust" returns is the effect.

   "uThrustAt" is the PROPELLER's own world position, not the transom's.
   "PROPELLER" in "variantAssembly.ts" reads it off the file that builds the
   drive — x = −2.69 m, 0.35 m aft of the mounting station — and 350 mm is
   most of the frame at the propulsion camera. */
uniform float uThrust;
uniform vec2  uThrustAt;

/* ── PHASE C6 §8 — HOW FAR AWAY THE WAKE IS BEING LOOKED AT. 0 → 1. ───────

   The arm foam's own texture, switched on by the scene that wants it.

   It is a uniform and not a function of "uWakeLength", which is what the first
   version derived it from and is the wrong quantity. The question the term
   answers is whether a four-metre modulation of the crest is RESOLVABLE as
   texture or merely as blotching, and that is a property of the camera: at
   1.5 m from a transom, four metres is a third of everything in the frame; at
   ninety metres up it is one part in forty. A long wake seen from close is the
   first case and a short wake seen from far away is the second, so length
   answers it wrong in both directions — measured on THE CURRENT's own
   6.66 frame, where a 58 m wake at 13 m of camera lost its texture to a
   length gate and went back to reading as painted stripes.

   THE DEFAULT IS 0 AND THAT IS THE POINT. §76 — this shader is compiled by the
   public homepage's hero and departure scenes, and neither of them writes this
   uniform. At 0 the mix below is the constant 1.0 and the expression is
   arithmetically the one that shipped. The prototype writes it; nothing else
   does. */
uniform float uWakeGrain;

/** tan(19.47°) — the Kelvin half-angle, and the outermost Duna arm. */
const float WAKE_KELVIN = 0.35355;
/** Arm placement and opacity, lifted from the Phase One WakeLine geometry. */
const vec3  WAKE_ARM_K  = vec3(0.29, 0.67, 1.00) * WAKE_KELVIN;
const vec3  WAKE_ARM_OP = vec3(1.00, 0.87, 0.74);

struct WakeSample {
  float height;   // metres of displacement
  vec2  slope;    // d(height)/d(world x, z)
  float foam;     // 0–1 whitewater coverage
  float line;     // 0–1 graphic hairline coverage
};

/**
 * WHAT A PROPELLER DOES TO A RIVER BEFORE THE BOAT HAS MOVED.  §49.
 *
 * Three things, in the order the eye reads them, and they are three terms
 * rather than one because §49 asks for a SEQUENCE and a single blob is an
 * event with no parts.
 *
 *   THE DISC. Water is drawn INTO a propeller from all round it and expelled
 *     astern. What that looks like from above, with the hull stationary, is a
 *     tight patch of broken surface directly over the prop — a metre or so
 *     across, turning, and never smooth. It is the first thing to appear and
 *     it is what says the engine is running.
 *   THE RACE. The expelled column, astern. It is NARROW — about two propeller
 *     diameters — and it lengthens with thrust rather than widening, which is
 *     the difference between a boat under power and a boat in a chop. It
 *     carries the strongest slopes in the term, so it is what actually breaks
 *     the stern's reflection.
 *   THE AERATION. Last, least, and capped hard. A prop at idle in gear does
 *     not produce whitewater; it produces a matt patch where the surface has
 *     stopped being a mirror. §48 asks the chapter to begin with stillness and
 *     §53 stops it before departure, so the foam here never exceeds a third of
 *     what the wake's own boil reaches at speed.
 *
 * NOTHING HERE IS ROTATIONAL. There is no vortex, no swirl and no spiral: at
 * the framing this chapter holds, a visible rotating pattern in the water
 * reads as an effect applied to a surface rather than as a surface being
 * disturbed, and §48 rules out the *"spinning prop gimmick"* one level up.
 * What makes it read as churn is that the noise is advected in TWO directions
 * at two speeds — the disc's field drifts astern slowly and the race's runs
 * fast — so the boundary between them is continuously torn.
 */
WakeSample dunaThrust(vec2 world, float time) {
  WakeSample o;
  o.height = 0.0;
  o.slope = vec2(0.0);
  o.foam = 0.0;
  o.line = 0.0;
  if (uThrust <= 0.001) return o;

  vec2 axis = uWakeAxis;                 /* astern */
  vec2 side = vec2(-axis.y, axis.x);
  vec2 rel  = world - uThrustAt;
  float u = dot(rel, axis);              /* metres astern of the propeller */
  float v = dot(rel, side);

  /* THE DISC. Centred a little astern of the prop rather than on it, because
     the surface expression of a propeller is over the RACE and not over the
     hub. 0.42 m is a little over three blade radii. */
  float dr = 0.62 + 0.34 * uThrust;
  float disc = exp(-(((u - 0.42) * (u - 0.42)) / (dr * dr * 1.6) + (v * v) / (dr * dr)));

  /* THE RACE. It lengthens with thrust and does not widen: the half-width is
     fixed at 0.29 m, which is two propeller diameters, and the length runs
     from 1.1 m to 4.6 m. */
  float raceLen = 1.1 + 3.5 * uThrust;
  float along = clamp(u / max(raceLen, 0.1), 0.0, 1.0);
  float race = step(0.0, u) * (1.0 - along) * exp(-(v * v) / (0.29 * 0.29 * 2.0));

  /* ── §66 — AND THE TWO NOISE FIELDS ARE NOT EVALUATED ANYWHERE ELSE ───

     This function is called for every fragment of a 1.5 km water disc, of the
     submerged hull and of every surface on the boat, and the two fbm calls
     below are the most expensive thing in it. The first measurement of the
     propulsion chapter is what this line is: 20.3 ms median against 16.7 for
     every other chapter in the act, which is 49 fps against 60 and is exactly
     the C4 bar §66 forbids destroying.

     The disturbance occupies about eight square metres. Everything outside it
     multiplies the noise by zero and throws it away, so the test is: if
     neither the disc nor the race has anything here, leave before paying for
     them. 0.0015 is under half a millimetre of displacement — below what the
     surface can express and two orders under what it can show.

     It has to come AFTER the two shapes and BEFORE the two fields, which is
     the only ordering that works: the shapes are four multiplies and an exp,
     the fields are sixteen hashes each. */
  if (disc + race < 0.0015) return o;

  /* ── Two advections at two speeds, deliberately incommensurate ──────────

     ONE OCTAVE EACH, NOT TWO, AND THE REASON IS MEASURED. "dunaFbm2" is two
     "dunaNoise" calls and each of those is four hashes; two fbm fields is
     sixteen hashes per fragment. The early-out above confines them to the
     disturbance — but at the two cameras this chapter actually holds, 0.42 and
     0.66 m above the surface and 2.6 m from the drive, the disturbance IS most
     of the frame. Measured: 23.9 ms median across 5.70–5.90 against 16.7 for
     every other window in the act, which is 42 fps against 60.

     Single-octave value noise, at eight hashes, is 16.9 ms. And it is not a
     compromise here: what makes this term read as churn is that two fields
     travel at different speeds and tear against each other, which is a
     property of the ADVECTION and not of the spectrum. A second octave at
     twice the frequency, on a patch of water two metres across seen from two
     metres away, is under a pixel. */
  float slow = dunaNoise(vec2(u * 2.3 - time * 0.9, v * 2.7 + time * 0.21));
  float fast = dunaNoise(vec2(u * 3.1 - time * 4.7, v * 4.3 - time * 0.63));

  float churn = mix(slow, fast, 0.62 * race);
  float amp = uThrust * (disc * 0.028 + race * 0.021);
  o.height = amp * (churn - 0.5) * 2.0;

  /* THE SLOPE IS NOT THE HEIGHT'S DERIVATIVE, and it is not meant to be.
     What breaks a reflection is the surface's NORMAL, and a millimetre-scale
     ripple with a steep face breaks one far harder than a centimetre-scale
     swell with a gentle one. Deriving the slope analytically from an fbm
     costs four more samples and would give the correct — and far too small —
     answer for a disturbance whose real texture is an order of magnitude
     finer than anything this shader can afford to displace.

     So the slope is authored: it is what the surface of a prop race looks
     like, at the scale that matters to the mirror, laid over a displacement
     that is honest. §49's *"stern reflection breaks"* is this line. */
  float energy = uThrust * (disc * 0.55 + race * 1.0);
  o.slope = (axis * (fast - 0.5) * 4.3 + side * (slow - 0.5) * 2.8) * energy;

  /* ── §48, §50 — AND THE FOAM IS HALF WHAT IT WAS ─────────────────────
     The first capture of §71's C5-14 and C5-15 came back with a soft pale
     field astern of the drive, and a pale field is not water moving — it is
     fog. §50 asks the WATER to communicate propulsion, and what communicates
     it is the surface's normal breaking up, not its albedo going white: an
     idling prop makes a matt patch where a mirror was, and it makes almost no
     whitewater at all.

     So the slope came up by two thirds and the foam came down by half. The
     frame now reads as a broken reflection with a little aeration in it rather
     than as a bank of spray, which is what a boat at rest with the engine in
     gear actually looks like. */
  o.foam = clamp(energy * (0.05 + 0.13 * fast), 0.0, 0.16);
  return o;
}

WakeSample dunaWake(vec2 world, float time, float detail) {
  WakeSample o;
  o.height = 0.0;
  o.slope = vec2(0.0);
  o.foam = 0.0;
  o.line = 0.0;

  /* ── §49 — CAUSE, THEN EFFECT ────────────────────────────────────────
     The thrust term is added BEFORE the early return, and that is the whole
     of what makes the chapter read as cause and effect. At first thrust the
     vessel is still stationary — "speed" is 0 and this function would
     otherwise return an empty sample — so a disturbance computed after the
     return would not exist at the one moment it is the subject. The water
     moves first; the boat starts moving afterwards, out of the state list. */
  WakeSample thrust = dunaThrust(world, time);
  o.height += thrust.height;
  o.slope  += thrust.slope;
  o.foam   += thrust.foam;

  if (uWakeSpeed <= 0.001) return o;

  vec2 axis = uWakeAxis;
  vec2 side = vec2(-axis.y, axis.x);
  vec2 rel  = world - uWakeOrigin;

  float u = dot(rel, axis);
  float v = dot(rel, side);
  float L = uWakeLength;

  // ── The boil at the transom ────────────────────────────────────────────
  // Aerated water directly behind the hull, and THE ONE PART OF THE WAKE THAT
  // EXISTS ON BOTH SIDES OF u = 0. It is computed here, before the bow-wave
  // branch, for exactly that reason.
  //
  // It used to live at the bottom of the function, after the early return —
  // so a fragment at u = −0.01 got the bow wave and nothing else, and a
  // fragment at u = +0.01 got the boil at nearly full strength. A gaussian
  // centred ON the boundary, evaluated on only one side of it, is a step, and
  // what it drew was a hard straight edge through the transom running away
  // from the camera: the same class of seam the "uLineify" note below
  // records, at the same u = 0, found again in chapter 11's mobile
  // composition where the vessel sits closer to the lens and the junction is
  // several hundred pixels wide.
  //
  // Kept tight. A boil three metres across saturates the foam term over the
  // whole area the arms are trying to leave the hull from, and the wake reads
  // as a bank of fog with a boat in it rather than as water being displaced.
  float boilR = 0.85 + 1.35 * uWakeSpeed;
  float boil = exp(-((u * u) / (boilR * boilR * 2.4) + (v * v) / (boilR * boilR)));
  float churn = dunaFbm2(vec2(u * 1.5 - time * 1.3, v * 1.9 + time * 0.35));
  float boilFoam = boil * (0.22 + 0.45 * churn) * uWakeSpeed;
  float boilHeight = boil * uWakeLift * 0.35 * uWakeSpeed * (churn - 0.5);

  // ── The bow wave ───────────────────────────────────────────────────────
  // Ahead of the transom the hull is still pushing water aside. One compact
  // crest, so the vessel is not simply pasted onto a flat surface.
  //
  // THE LINEIFY FACTOR IS NOT OPTIONAL HERE, and its absence was a visible
  // defect for two phases. This branch returns EARLY, so it never reached the
  // foam suppression at the bottom of the function — which meant that during
  // the hand-off, when every other part of the wake had given up its
  // whitewater to become a hairline, the bow wave kept all of its. What
  // showed on screen was a hard straight edge along u = 0: a world-space line
  // through the transom, perpendicular to the wake axis, projecting as a sharp
  // diagonal running away from the boat with foam on one side of it and none on
  // the other. It was logged as "a hard vertical seam at the boundary of the
  // wake's dark occlusion wedge" and blamed on the occlusion, which was
  // innocent.
  if (u < 0.0) {
    /* THE NOSE RAMP. Without it the bow wave stands at full strength right up
       to u = 0 and then stops, because the arms take over on the other side of
       a branch — and the arms at u = 0+ are a narrow crest near v = 0 while the
       bow wave is a five-metre ellipse across every v. What the eye got was a
       straight edge through the transom, running away from the camera, with
       lifted water on the hull's side of it and true water astern. It is the
       third defect found at this one boundary; see the note above.

       Ramped to nothing at u = 0 and back to full a metre and a half forward,
       where it meets the arms' own birth ramp. Neither side owns the junction —
       the boil does, and the boil is centred exactly on it. */
    float nose = smoothstep(0.0, -1.5, u);
    float bow = exp(-(u * u) * 0.06 - (v * v) * 0.10) * (1.0 - uLineify) * nose;
    o.height += bow * uWakeLift * 0.55 * uWakeSpeed + boilHeight;
    o.foam += bow * 0.30 * uWakeSpeed + boilFoam;
    /* The same suppression the far end of the function applies. Reached by
       hand here because this branch returns early — which is precisely how the
       hard "u = 0" edge got in twice. */
    o.foam = clamp(o.foam * (1.0 - uLineify), 0.0, 1.0);
    return o;
  }
  /* Past the authored length the arms are gone, and so is the boil: the
     nearest this branch can be reached from is "u = L", and L is never less
     than twenty metres against a boil radius of at most 2.2. */
  if (u > L) return o;

  float s = clamp(u / L, 0.012, 1.0);
  float invL = 1.0 / L;

  /* THE ARMS' BIRTH RAMP — the other half of the junction fix.
     "decay" is 1.0 at s = 0, so without this the arms stand at full amplitude
     the instant u goes positive. Ramped over the same metre and a half the bow
     wave fades across, the two sides of the transom meet at the same value:
     zero from both, with the boil carrying the crossing.

     It is deliberately NOT applied to "o.line". The graphic register's head is
     the transom, and "wakeProjection" draws the DOM's copy of that arm from the
     transom outward with no equivalent ramp — fading the shader's head would
     put the two lines at different weights for the first metre and a half of a
     hand-off whose entire claim is that they are one line. The bow wave that
     the ramp exists to meet is multiplied by "(1.0 - uLineify)" and has already
     gone by then, so there is nothing there to be discontinuous with. */
  float birth = smoothstep(0.0, 1.5, u);

  // ── Three pairs of diverging arms ──────────────────────────────────────
  //
  // Width matters more than anything else here. The arms sit at 0.29 / 0.67 /
  // 1.00 of the Kelvin angle, which a third of the way down the wake puts
  // roughly 1.4 m of clear water between neighbours. Let each arm grow wider
  // than that gap and the three merge into one aerated wedge — physically
  // defensible, and the exact moment the wake stops being the Duna drawing and
  // becomes a generic patch of white behind a boat. Kept under the gap, the
  // six curves stay six curves all the way out.
  /* ── PHASE C6 §8 — AND THE ARMS HOLD THEIR WEIGHT AT FINALE SCALE ──────

     *"The wake must gain length, structure, direction, scale, spatial
     consequence."* The first of those is one number in a state list and the
     last four are consequences of what this shader does with it — and with a
     FIXED crest width, three of the four go the wrong way.

     The arms are placed at "K·L·s^0.78", so their separation scales with L: at
     14 m of wake the outer pair is 2.5 m off the axis at the tail and at 170 m
     it is 60. A crest that stays 1.05 m wide through that is 42 % of the gap
     between neighbours at first thrust and under 2 % of it at the departure —
     which on screen is a wake that starts as three legible curves and ends as
     three hairlines with a great deal of nothing between them. The wake gets
     LONGER and reads as THINNER, which is §8's *"not decoration"* failing in
     the one direction the brief did not think to forbid.

     So the width scales with the square root of the length, which is the rate
     that holds the crest's share of the envelope's AREA roughly constant. The
     exponent is not a measurement — a real wake's crests broaden by dispersion
     and this is nothing like a dispersion model — it is the weakest scaling
     that keeps the six curves reading as six curves at 170 m.

     ── AND IT IS CLAMPED AT 1.0 BELOW 80 m, WHICH IS THE WHOLE POINT ──────

     §76: C6 does not replace the public homepage, and the surest way to keep
     that true is for this file to be bit-identical everywhere the homepage
     uses it. The hero's longest authored wake is 62 m and the departure
     scene's is 72; both are under the threshold, so "widthScale" is exactly
     1.0 for every state either of them can reach and these two lines compile
     to the constants they replaced. Only THE CURRENT's final act, which is the
     only sequence in the project that goes past 80 m, is on the other side of
     the max(). */
  float widthScale = max(1.0, sqrt(L / 80.0));
  float widthNear = 0.30 * widthScale;
  float widthFar  = 1.05 * widthScale;
  float w      = widthNear + (widthFar - widthNear) * s;
  float dwdu   = (widthFar - widthNear) * invL;

  // Energy dies out along the wake: linear taper × exponential decay.
  //
  // The exponent is a look, not a measurement. A real displacement wake loses
  // amplitude roughly as u^-1/3 and persists for hundreds of metres; decaying
  // it steeply enough to be "safe" leaves foam on only the first few metres,
  // and then the V — the entire point of the feature — never opens where the
  // camera can see it. 1.15 keeps the arms legible across the authored length
  // and lets the length itself, which is choreographed, control the reach.
  float decay  = (1.0 - s) * exp(-1.15 * s);
  float ddecay = (-1.0 - 1.15 * (1.0 - s)) * exp(-1.15 * s) * invL;

  // A hairline that holds a constant width on screen, whatever the distance.
  //
  // Measured from the CAMERA, not from the transom: what a hairline has to
  // stay constant against is how far away it is from the eye. uLinePixelScale
  // is metres-per-pixel at one metre, recomputed each frame from the live
  // field of view and the band's real pixel height — so the graphic wake is
  // the same weight as the DOM's 1px SVG stroke on a phone and on a laptop.
  float lineW = clamp(
    uLinePixelScale * distance(vec3(world.x, 0.0, world.y), cameraPosition),
    0.008,
    0.4
  );
  float sv = v < 0.0 ? -1.0 : 1.0;
  float av = abs(v);

  /* The drain. "v < 0" is the near side — the wake axis points astern along
     −X and the side vector therefore points away from the camera, so negative
     v is the arm nearer the eye, which is the lower one on screen and the one
     with room beneath it to become chapter 03's line. That is the survivor. */
  vec3 armKeep = vec3(
    1.0 - smoothstep(0.00, 0.45, uDrain),
    1.0 - smoothstep(0.25, 0.75, uDrain),
    1.0
  );
  float sideKeep = v < 0.0 ? 1.0 : 1.0 - smoothstep(0.55, 1.0, uDrain);
  float spread = mix(0.78, 1.0, uDrain);

  float armOuter = WAKE_ARM_K.z * L * pow(s, spread);

  for (int k = 0; k < 3; k++) {
    float K  = k == 0 ? WAKE_ARM_K.x : (k == 1 ? WAKE_ARM_K.y : WAKE_ARM_K.z);
    float op = k == 0 ? WAKE_ARM_OP.x : (k == 1 ? WAKE_ARM_OP.y : WAKE_ARM_OP.z);

    float a    = K * L * pow(s, spread);
    float dadu = K * spread * pow(s, spread - 1.0);

    float q = (av - a) / w;
    float E = exp(-q * q);

    /* "birth" rides on the amplitude, so the height, both slope components and
       the foam below all inherit it from one place — a ramp applied to the
       displacement but not to its derivative is a normal that disagrees with
       the surface it is shading, which shows as a crease exactly where the ramp
       was supposed to remove one. */
    float amp   = uWakeLift * op * uWakeSpeed * birth;
    float shape = E * decay;

    o.height += amp * shape;

    // ∂/∂v and ∂/∂u of E·decay, then rotated back into world axes.
    float dEdv = -2.0 * q * sv / w * E;
    float dEdu = 2.0 * q * (dadu + q * dwdu) / w * E;
    float dhdu = amp * (dEdu * decay + E * ddecay);
    float dhdv = amp * dEdv * decay;
    o.slope += axis * dhdu + side * dhdv;

    // Whitewater where the crest is steep, weighted toward the inner arms —
    // the outermost is a swell that catches light rather than a break.
    /* ONLY THE STEEP PART BREAKS. The threshold used to open at 0.16, which on
       a 38 m wake at cruising speed put whitewater across most of the area the
       three arms occupy — and once neighbouring arms are both foaming, the
       clear water between them stops reading and the six curves become one
       aerated wedge. Captured at THE CURRENT's monumental scale that wedge is
       a slab of near-white the width of half the frame, which reads as fog
       rather than as water being displaced. Opened later and closed higher, the
       foam sits on the crests and the gaps between the arms survive, which is
       the whole of what makes this wake the Duna drawing rather than a patch of
       white behind a boat. */
    /* ── PHASE C6 §8 — AND THE CREST IS NOT A PAINTED STRIPE ─────────────

       *"Do not merely increase foam intensity. The wake must gain length,
       structure, direction, scale."*

       "shape" is E·decay and depends on neither the amplitude nor the speed,
       so the smoothstep below saturates at 1.0 over the whole inner half of
       every arm and stays there — which at the low cameras of every earlier
       act was a crest a few pixels wide and entirely correct, and at the
       departure's altitude is a hard-edged band of constant bone grey sixty
       pixels across and two hundred metres long. The first capture of the
       top-down hero reads as six painted stripes on black water, and the
       reason is that the foam term had no structure in it at any scale the
       high camera can resolve.

       "churn" is the field the boil is already made of — one dunaFbm2 at
       roughly a four-metre wavelength, advected astern, computed at the top of
       this function and paid for whether this line reads it or not. Its mean
       is 0.5, so the multiplier averages 0.81 and runs 0.42 to 1.20: the arm
       keeps its position, its width and very nearly its average weight, and
       stops being uniform along its length. §8's *"structure"*, at no cost.

       ── AND IT IS BEHIND "uWakeGrain", WHICH IS §76 MEASURED ─────────────

       The first version of this line was ungated, and this shader is compiled
       by the public homepage's hero and departure scenes.
       scripts/c6/homepage-diff.mjs captured the homepage at eight scroll
       positions before and after: the four with static water were identical to
       the 8-bit level, and the four with moving water could not be resolved —
       the harness's own noise floor at those positions, measured by running
       the SAME shaders twice, is mean 4.8 to 7.5 levels against a difference
       of 2.4 to 3.7. Inconclusive, in other words, and a prototype phase
       should not be leaving an inconclusive change in the shipped site's
       river. Behind a uniform that only this prototype writes, the question
       does not arise: the expression is arithmetically 1.0 everywhere else. */
    float breakable = k == 2 ? 0.34 : 1.0;
    o.foam += smoothstep(0.28, 0.82, shape) * breakable * op * uWakeSpeed * birth
      * mix(1.0, 0.42 + 0.78 * churn, uWakeGrain);

    // The graphic register: same arms, constant screen width, no falloff into
    // foam. Only evaluated when the handoff is actually happening.
    if (uLineify > 0.001) {
      float ql = (av - a) / lineW;
      float keep = (k == 0 ? armKeep.x : (k == 1 ? armKeep.y : armKeep.z)) * sideKeep;
      /* The survivor gains weight as the others leave, so the frame never
         passes through a state where the wake is simply faint. It thins out to
         ONE line rather than to nothing. */
      float gain = k == 2 ? 1.0 + 0.35 * uDrain : 1.0;
      o.line += exp(-ql * ql) * op * (0.35 + 0.65 * (1.0 - s)) * keep * gain;
    }
  }

  // ── Transverse system ──────────────────────────────────────────────────
  // The curved crests that fill the V. Their phase is the stationary-phase
  // condition for a point disturbance, which is why they arc rather than run
  // straight across, and why they stretch as they move outboard.
  if (detail > 0.35) {
    float uc = max(u, 0.9);
    float kt = 6.2831853 / (2.6 + 5.0 * uWakeSpeed);
    float ph = kt * (uc + (v * v) / (2.0 * uc));
    float env = exp(-1.9 * s) * (1.0 - smoothstep(0.55, 1.0, av / max(armOuter, 0.4)));
    float amp = uWakeLift * 0.30 * uWakeSpeed * env * (1.0 - uLineify);

    o.height += amp * sin(ph);
    float dphdu = kt * (1.0 - (v * v) / (2.0 * uc * uc));
    float dphdv = kt * (v / uc);
    float c = amp * cos(ph);
    o.slope += axis * (c * dphdu) + side * (c * dphdv);
  }

  // The boil, added on this side of the transom too. It is the only part of
  // the wake that is genuinely time-varying — everything above is stationary
  // in the hull's frame, as it should be — and it is computed at the top of the
  // function so that both sides of "u = 0" receive the same value.
  o.foam += boilFoam;
  o.height += boilHeight;

  o.foam = clamp(o.foam * (1.0 - uLineify), 0.0, 1.0);
  o.line = clamp(o.line, 0.0, 1.0);
  return o;
}
`;
