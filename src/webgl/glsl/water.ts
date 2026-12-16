/**
 * The river surface.
 *
 * Not an ocean. The Danube at Győr on a still evening is a *large, slow,
 * architectural* body of water: long, very low swell with almost no steepness,
 * a fine chop riding on it that exists mainly to catch light, and a slow
 * downstream drift that moves the whole field sideways. Six sine trains carry
 * all of that, at real dispersion speeds — c = √(gλ/2π) — so the long swell
 * genuinely outruns the chop and the surface never beats in a visible cycle.
 *
 * Every wavelength is chosen against the vessel: the longest train is 9.5 m,
 * a little longer than the 6.1 m hull, and the largest amplitude is 4.5 cm.
 * Get this wrong and a perfectly good boat instantly reads as a bath toy.
 *
 * Normals are analytic ("slope" accumulates ∂h/∂x, ∂h/∂z alongside the height)
 * because the surface has to be shaded per fragment while being displaced per
 * vertex, and the two must agree. The high-frequency trains are attenuated by
 * distance — an unattenuated 0.4 m ripple a hundred metres out is pure aliasing
 * and it is what makes cheap water look like tinfoil.
 */

export const WATER_GLSL = /* glsl */ `
uniform float uWaveAmp;    // master amplitude, 0 = glass
uniform float uDrift;      // downstream advection, metres

struct SwellTrain {
  vec2  dir;
  float wavelength;
  float amp;
  float speed;   // √(gλ/2π)
};

/**
 * "att" is the distance attenuation applied to the three detail trains only:
 * the swell keeps its full amplitude to the horizon, the ripple does not.
 * Returns height; accumulates slope.
 */
float dunaSwell(vec2 p, float t, float att, inout vec2 slope, out vec2 broad) {
  /* PHASE C6 §21, §22 — the three river-scale trains, kept apart.
     Trains 6, 7 and 8 are 26, 15.5 and 62 metres long and they are the only
     structure in this field sized against the DANUBE rather than against the
     6.10 m hull. Every caller that shades the surface from a low camera wants
     the sum and gets it in "slope"; the final act's high cameras need these
     three ON THEIR OWN — see "dunaColumn" — because a body colour modulated by
     the whole field is modulated mostly by the 5.2 m and 2.9 m trains, which
     from 72 m up is a regular diagonal corduroy rather than a river. Measured
     on the first capture of the top-down hero, which had exactly that.
     It is an out-parameter and not an inout: it is written unconditionally below. */
  broad = vec2(0.0);
  /* ── §36 — WHAT MAKES A RIVER READ AS FLOWING ─────────────────────────

     *"The river should visually FLOW. Very subtly. Directional motion should
     be readable over time. Not obvious looping noise."*

     Advecting the whole field downstream — which is what this line did on its
     own — is a TRANSLATION, and a translation of a stationary pattern is
     exactly what the eye refuses to read as flow: everything moves at one
     speed, nothing overtakes anything, and the surface slides like a printed
     sheet. What a river actually looks like is differential: the long swell
     is a wave train and travels at its own celerity, while the fine chop is
     carried BY THE WATER and goes downstream with it.

     So there are two advections. The whole field takes the slow one, and the
     three detail trains take an extra 55 per cent on top of it — see the
     loop. What that produces is chop visibly overtaking swell, which is the
     one cue that says "current" rather than "wind", and it costs one vec2
     add. */
  vec2 pSwell = p + vec2(uDrift, uDrift * 0.22);
  vec2 pChop  = p + vec2(uDrift * 1.55, uDrift * 0.30);

  /* ── PHASE C5 §7 — SMALL DIRECTIONAL CURRENT VARIATION ─────────────────

     *"small directional current variation"*, and it is the cheapest of the six
     far-field terms and one of the two a viewer can actually NAME. A river
     does not advect as a slab: the thread runs faster than the margins, and
     what you see from the bank is long, soft, streamwise bands travelling at
     visibly different speeds.

     One term does it. The advection is scaled by a very low-frequency function
     of the ACROSS-stream coordinate — 82 m between bands, 13 % of the drift —
     so a band of water 40 m out is a few metres ahead of the band beside it
     after half a minute. The bands themselves are invisible; what is visible
     is that the far field stops moving as one object, which is most of what
     separates a river from a translating texture.

     It is applied to the position rather than to the time, so it costs one
     sine and cannot desynchronise the trains from each other. */
  float dunaThread = 1.0 + 0.13 * sin(p.y * 0.0766) + 0.05 * sin(p.y * 0.211 + 1.7);
  pSwell.x = p.x + uDrift * dunaThread;
  pChop.x  = p.x + uDrift * 1.55 * dunaThread;

  /* ── §35 — THREE PERCEPTUAL SCALES, AND THE ONE THAT WAS MISSING ──────

     *"Use at least three perceptual scales: broad low-frequency river
     movement, medium directional surface texture, tiny restrained specular
     breakup."*

     The six trains below are the medium and the fine, and they were the whole
     field: the longest was 9.5 m, which is 1.5 boats, so at the framings this
     act holds the surface has NO structure larger than the vessel and the far
     water resolves into regular horizontal banding — six sines beating
     against each other with nothing under them. That banding is most of why
     the Danube reads as a reflective plane rather than as a river.

     Trains 6 and 7 are the broad scale: 26 m and 15.5 m, at oblique angles to
     the stream and to each other, with amplitudes that put almost nothing in
     the silhouette and a great deal in the NORMAL. A 26 m swell 55 mm high is
     invisible as a wave and unmistakable as a slow bending of everything
     reflected in it, which is what a large body of moving water does and what
     the frame was missing.

     Their wavelengths are deliberately not harmonics of the six below. The
     field's beat period is the least common multiple of eight incommensurate
     numbers, which is to say there isn't one. */
  SwellTrain trains[9];
  trains[0] = SwellTrain(vec2( 0.998,  0.060), 9.50, 0.0450, 3.85);
  trains[1] = SwellTrain(vec2( 0.860, -0.510), 5.20, 0.0290, 2.85);
  trains[2] = SwellTrain(vec2( 0.620,  0.784), 2.90, 0.0165, 2.13);
  trains[3] = SwellTrain(vec2( 0.940, -0.341), 1.35, 0.0082, 1.45);
  trains[4] = SwellTrain(vec2( 0.350,  0.937), 0.72, 0.0040, 1.06);
  trains[5] = SwellTrain(vec2(-0.707,  0.707), 0.41, 0.0021, 0.80);
  trains[6] = SwellTrain(vec2( 0.966,  0.259), 26.00, 0.0550, 6.37);
  trains[7] = SwellTrain(vec2( 0.788, -0.616), 15.50, 0.0330, 4.92);
  /* ── PHASE C5 §7, §8 — THE TRAIN THE FAR FIELD IS MADE OF ──────────────

     C4 closes with the far field beyond about forty metres reported as
     *"flatter than a river of this size should be"*, and the broad pair above
     — 26 m and 15.5 m — as helping and not finishing the job. This is the
     rest of it, and §8 is the constraint on it: *"DO NOT ADD LARGE WAVES.
     Depth comes from optical hierarchy, not wave amplitude."*

     So this train is 62 metres long and 78 millimetres high. Its steepness is
     0.13 %, which is to say it is INVISIBLE as a wave: at any camera in this
     act it puts nothing at all in the silhouette and it cannot be picked out
     of the surface as a crest. What it does is bend the NORMAL by half a
     degree over a sixty-metre period — and half a degree of normal, at the
     grazing angles a 0.6-to-2.6 m eye height sees the far field at, moves the
     reflected ray by a full degree through the steepest part of the sky's
     gradient. The far water stops being one value and acquires long, soft,
     slowly travelling bands of light and dark at a scale no other train in
     the field can produce.

     62 m is chosen against the DANUBE and not against the boat. The river at
     Győr is of the order of a hundred metres across; a swell whose period is
     most of the width of the water is the largest structure the surface can
     honestly carry, and it is the one that says how wide the river is. Every
     other train in this list is sized against a 6.10 m hull.

     Its direction is 11 degrees off the stream, which is the only reason it
     reads as a river's own movement rather than as a ground-plane wobble: a
     broad train running exactly downstream is a translation, and §36 already
     records what a translation looks like. */
  trains[8] = SwellTrain(vec2( 0.981,  0.194), 62.00, 0.0780, 9.83);

  float h = 0.0;
  for (int i = 0; i < 9; i++) {
    /* The detail trains attenuate with distance; the swell does not, and the
       two broad trains least of all — a 26 m swell is the one thing in this
       field that is still legible at the far bank. */
    float fade = (i >= 3 && i < 6) ? att : 1.0;
    if (fade < 0.004) continue;

    /* §36 — the chop is carried by the water; the swell is a wave train. */
    vec2 q = (i >= 3 && i < 6) ? pChop : pSwell;

    float k = 6.2831853 / trains[i].wavelength;
    float phase = dot(trains[i].dir, q) * k - t * trains[i].speed * k;
    float a = trains[i].amp * uWaveAmp * fade;

    h += a * sin(phase);
    vec2 ds = trains[i].dir * (a * k * cos(phase));
    slope += ds;
    if (i >= 6) broad += ds;
  }
  return h;
}
`;

export const WATER_VERTEX = /* glsl */ `
uniform vec2  uCenter;
uniform float uTime;
uniform float uDetail;

varying vec3 vWorld;

void main() {
  vec2 world = position.xz + uCenter;
  float h = 0.0;

#ifdef VERTEX_WAVES
  vec2 slope = vec2(0.0);
  // The vertex pass only carries the silhouette, so the detail trains are
  // switched off here (att = 0) — the disc's rings are metres apart at the
  // distances that matter and would alias them into noise. The fragment pass
  // puts them back into the normal, where they belong.
  vec2 dunaBroadV;
  h = dunaSwell(world, uTime, 0.0, slope, dunaBroadV);
  WakeSample wk = dunaWake(world, uTime, 0.0);
  h += wk.height;
#endif

  vWorld = vec3(world.x, h, world.y);
  gl_Position = projectionMatrix * viewMatrix * vec4(vWorld, 1.0);
}
`;

export const WATER_FRAGMENT = /* glsl */ `
uniform float uTime;
uniform float uDetail;
uniform float uOpacity;

// The hull's footprint on the water: centre in world XZ, and half-extents
// along and across the vessel axis. A boat this dark sitting on water this
// dark still occludes the sky it would otherwise be reflecting, and without
// that patch of shadow underneath it the vessel never quite lands.
//
// IT SURVIVES THE CROSSING, and becomes the contact shadow the inspection
// floor needs. Same ellipse, tightened and lifted — an object on a studio
// floor has a shadow under it for exactly the same reason an object on a river
// does, which is that it is standing in front of the light the ground would
// otherwise be reflecting.
uniform vec2  uHullCentre;
uniform vec2  uHullHalf;
uniform float uHullShade;

/* ── THE VESSEL'S REFLECTION ─────────────────────────────────────────────────
   §15–§17. A half-resolution render of the vessel through a camera reflected
   in the y = 0 plane; "uReflMatrix" maps a world position into that render's
   own clip space. See "VesselReflection" for why it is a mirrored camera and
   not a screen-space stack. */
uniform sampler2D uReflMap;
uniform mat4      uReflMatrix;
uniform float     uReflAmount;
uniform float     uReflDistort;

/* How far the surface's own normals are allowed to move the shading. Authored
   per state rather than derived, so §11's order can be an order. See below. */
uniform float uSlope;

varying vec3 vWorld;

/**
 * THE HULL, IN THE WATER. Restrained, and never a mirror.
 *
 * Three things keep it subordinate to the real boat, and all three are the
 * river's own doing rather than a fudge:
 *
 *   IT IS BROKEN BY THE SURFACE.  The sample point is displaced along the
 *     water's own normal — the same analytic normal the shading uses, carrying
 *     every wave train in the field — so the reflection tears exactly where the
 *     surface is steep and holds together where it is flat. Three taps at
 *     increasing displacement average that into a low-frequency smear rather
 *     than a sharp second boat.
 *   IT OBEYS FRESNEL.  Weighted by the same term the sky reflection is, so it
 *     is faint where the surface faces the camera and strong at grazing, which
 *     is where a real reflection lives.
 *   IT DIES WITH DISTANCE.  Beyond the near field the target has no resolution
 *     left to give and a sharp reflection out there is aliasing with a story.
 *
 * "uReflDistort" and the tap spread both travel with "uPaper": the Danube
 * shreds the reflection, the inspection floor returns it almost intact. §18 —
 * the reflection is one of the things that makes the crossing legible.
 */
vec3 dunaVesselReflection(vec3 world, vec3 N, float dist, out float mask) {
  mask = 0.0;
  /* ── PHASE C5 §66 — AND THE DISTANCE TEST IS AT THE TOP ────────────────
     The falloff below already takes this term to exactly zero beyond forty
     metres — "1.0 - smoothstep(14.0, 40.0, dist)" — and it did so AFTER three
     dependent texture fetches, a matrix multiply and a clip-space divide per
     tap. Moving one comparison changes no pixel and stops the whole 1.5 km
     disc paying for a reflection it is about to multiply by nought. */
  if (uReflAmount <= 0.001 || dist > 40.0) return vec3(0.0);

  /* CLAMPED, because the wake's arms are steep. A crest slope of 1.4 through a
     river-sized distortion factor would displace the sample eight metres and
     sample another part of the boat entirely, which reads as a second hull
     rather than as broken water. Half a metre is the most any of this is
     allowed to move a reflection, and on flat water it moves it by nothing. */
  vec2 push = N.xz * uReflDistort;
  float pushLen = length(push);
  if (pushLen > 0.45) push *= 0.45 / pushLen;
  /* …and a floor under it, because a floor is not a mirror either. With the
     surface flat the three taps land on the same texel and the reflection
     inherits the target's own resolution — which at half res, on a 25 mm teak
     post, is a dotted line. Three centimetres of spread costs nothing and
     keeps the reflection soft at both ends of the crossing. */
  else if (pushLen < 0.03) push = vec2(0.0, 0.03);

  vec3 sum = vec3(0.0);
  float wsum = 0.0;

  for (int i = 0; i < 3; i++) {
    float k = float(i) * 0.5;
    vec4 clip = uReflMatrix * vec4(world + vec3(push.x, 0.0, push.y) * k, 1.0);
    if (clip.w <= 0.0001) continue;
    vec2 uv = clip.xy / clip.w;
    if (uv.x < 0.0 || uv.x > 1.0 || uv.y < 0.0 || uv.y > 1.0) continue;
    vec4 t = texture2D(uReflMap, uv);
    float w = i == 0 ? 0.5 : 0.25;
    sum += t.rgb * t.a * w;
    wsum += t.a * w;
  }

  if (wsum <= 0.0001) return vec3(0.0);
  /* Two falloffs, and the second is the art direction.
     The first is honest housekeeping: past the near field the target has no
     resolution left to give, and a sharp reflection out there is aliasing with
     a story. The second is §18 — a reflection on a studio floor FADES as it
     travels away from the object it belongs to, which is most of the
     difference between a product shot and a hall of mirrors. It runs on
     "uPaper", so the river keeps the long broken reflection it should have and
     the inspection floor returns a short, clean one under the hull. */
  float toward = max(world.z - uHullCentre.y, 0.0);
  mask = clamp(wsum, 0.0, 1.0) * uReflAmount
       * (1.0 - smoothstep(14.0, 40.0, dist))
       * exp(-toward * mix(0.05, 0.17, uPaper));
  return sum / wsum;
}

/**
 * THE INSPECTION FLOOR — the same ground, as a different material. §7.
 *
 * The water plane is NOT removed and NOT replaced. It keeps its geometry, its
 * displacement, its normals and its position in the world; what changes is
 * what those normals are asked to do. That is the entire mechanism of proof
 * moment B on the ground plane: there is nothing to crossfade because there is
 * only ever one surface.
 *
 * What a sealed studio floor does differently from a river:
 *
 *   REFLECTANCE  About 5 % face-on rather than water's 2 %, and it stops well
 *                short of a mirror at grazing. A floor that went to 100 % at
 *                grazing would be a black-mirror parody; §9 rules that out.
 *   BODY         A warm ivory that deepens away from the subject — a sweep,
 *                not an infinity plane. This is what gives the end frame a
 *                centre and stops the ground reading as a flat fill.
 *   HIGHLIGHT    One broad sheen off the diffusion bank instead of the river's
 *                340-exponent specular path.
 */
vec3 dunaInspectionGround(vec3 world, vec3 N, vec3 V, float fresnel) {
  /* THE SWEEP. Warm ivory under the boat, falling away to the sweep's far
     edge inside about thirteen metres — which is roughly the frame, so the
     ground has a centre and the corners of the picture are deeper than the
     middle of it. A floor that is one value everywhere is an infinity plane,
     and an infinity plane is the generic CGI studio §9 rules out. */
  float away = clamp(length(world.xz - uHullCentre) / 13.0, 0.0, 1.0);
  /* THE FLOOR IS IN THE ROOM, and the room has a dimmer on it.
     "dunaInspectionSky" already carries it, so the reflected term below arrives
     at the right level on its own; this is the only part of the ground that is
     its own colour rather than a reflection of one, and without this line the
     hall goes dark while its floor stays fully lit — which is a bright ivory
     shape with no light falling on it, in an unlit room. */
  vec3 body = dunaRoomLit(mix(uIvoryFloor, uIvoryFar, pow(away, 0.85)));

  vec3 R = reflect(-V, N);
  vec3 room = dunaInspectionSky(R);

  /* ── §5, §21 — WHAT THE GROUND RETURNS, AND WHY IT HAD TO COME DOWN ─────

     0.58 at grazing is a SEALED epoxy floor, and at the cameras this act
     holds — 1.1 to 2.6 m of eye height over a ground that fills the bottom
     half of the frame — almost every fragment of it IS grazing. So the floor
     returned the sky at better than half strength everywhere, arrived at the
     same value as the field above the fold, and the room came back milky:
     one pale field over another pale field with a white boat between them.
     Measured off the first C4 capture, floor 0.80 against zenith 0.94.

     cabin-studio-profile — the plate — is polished concrete, which returns
     a good deal less: the floor in that photograph sits at about 0.45 of the
     wall behind it and the boat's reflection is clearly IN something rather
     than floating on a mirror. 0.34 at grazing is that floor.

     THE HERO'S ROOM IS UNCHANGED. uRoomDepth is 0 in its pool, and at 0
     both ends of the mix below are exactly the numbers this line has always
     carried. */
  float faceOn  = 0.05;
  float grazing = mix(0.58, 0.30, uRoomDepth);
  vec3 col = mix(body, room, mix(faceOn, grazing, fresnel));

  float sheen = pow(max(dot(R, uKeyDir), 0.0), 26.0);
  /* A DIFFERENCE, so the gain rather than the transform — see dunaRoomGain. */
  col += (uIvoryZenith - dunaRoomBase()) * sheen * 0.55 * dunaRoomGain();

  return col;
}

void main() {
  vec3 toCam = cameraPosition - vWorld;
  float dist = length(toCam);
  vec3 V = toCam / dist;

  /* ── PHASE C5 §66 — THE FAR FIELD LEAVES BEFORE IT IS PAID FOR ──────────

     Past "far" = 1 this shader's entire output is the sky it is resolving
     into: nine wave trains, two advections, a wake, a crossing between two
     ground materials, three reflection taps and a hull shadow are all computed
     and then multiplied by zero. That was always true and it was always
     affordable, because every camera in C3 and C4 stood high enough that the
     fully-resolved band was a strip at the top of the frame. The propulsion
     chapter's cameras stand 0.42 to 1.02 m above the surface, where it is not.

     0.998 rather than 1.0 because the mix is continuous and a hard threshold
     at exactly 1 would leave a seam one fragment wide where the two paths
     disagree in the last thousandth. */
  float far = smoothstep(mix(210.0, 16.0, uPaper), mix(1500.0, 75.0, uPaper), dist);
  if (far > 0.998) {
    vec3 farDir = normalize(vec3(-V.x, 0.012, -V.z));
    vec3 farOnly = dunaSky(farDir);
    farOnly = mix(farOnly, dunaInspectionSky(farDir), dunaPaperAt(farOnly));
    gl_FragColor = vec4(dunaGrade(farOnly), uOpacity * dunaRakeMask());
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    return;
  }

  // Two falloffs. "att" kills the ripple trains before they alias; "flatten"
  // eases the whole normal towards vertical much further out, so the far field
  // resolves into a calm sheet rather than a field of sparkle.
  //
  // The attenuation is deliberately gentler than the aliasing limit alone
  // would ask for. From a metre above the surface almost the entire frame is
  // *far* water, so an aggressive cutoff leaves a smooth Fresnel ramp with no
  // surface in it at all — which is how calm water ends up looking like a
  // gradient with a boat on it. Texture is kept out to a hundred metres and
  // "flatten" is left to take the normal down from there.
  float att = 1.0 / (1.0 + dist * dist * 0.00055);
  /* ── PHASE C5 §7 — DISTANCE-COMPRESSED NORMAL RESPONSE ──────────────────

     *"distance-compressed normal response"* — and the word is COMPRESSED, not
     removed, which is exactly what this line used to get wrong.

     0.0075 takes the normal to 57 % of itself at a hundred metres and to 12 %
     at a kilometre, which is a plane. It was there to stop the medium trains
     from sparkling, and it did — by deleting the surface along with the
     sparkle. But the two are different problems: sparkle is what happens when
     a normal varies faster than a pixel can resolve, and the cure for that is
     to ROUGHEN what the normal returns, not to straighten the normal. See
     "dunaRough" below, which is the other half of this change and is the one
     doing the anti-aliasing now.

     At 0.0022 the same surface keeps 82 % of its normal at a hundred metres
     and 60 % at three hundred — so the 62 m and 26 m trains, which are
     resolved perfectly well at those distances, survive to describe the water,
     while the fine trains have already been taken out by "att" two hundred
     metres earlier. That is a hierarchy rather than a fade, which is what §7
     asks for by name. */
  float flatten = 1.0 / (1.0 + dist * 0.0022);

  /* ── §7 — REFLECTION ROUGHENING WITH DISTANCE ───────────────────────────

     A pixel two hundred metres out covers several metres of water and many
     wavelengths of the trains "att" has just removed. What a real camera
     records there is not a sharp reflection of one direction; it is the
     AVERAGE of a spread of directions, which is a rough mirror.

     So the reflected ray is bent toward the horizon as distance grows — the
     direction the spread averages to, because the surface's mean normal is
     vertical and the sky's own gradient is vertical. It is a one-sample
     stand-in for a blur, it is what lets "flatten" be gentle without the far
     field breaking into sparkle, and it is the term that makes the far water
     read as further away rather than merely as calmer. */
  float dunaRough = smoothstep(22.0, 340.0, dist) * 0.72;

  vec2 slope = vec2(0.0);
  vec2 dunaBroad;
  float h = dunaSwell(vWorld.xz, uTime, att, slope, dunaBroad);

  WakeSample wk = dunaWake(vWorld.xz, uTime, uDetail);
  slope += wk.slope;
  h += wk.height;

  /* ── §7: THE SURFACE GIVES UP ITS NORMAL ENERGY ───────────────────────────
     Amplitude is choreographed in the state list and takes the DISPLACEMENT
     down; this takes the SHADING down with it. The two are separate on
     purpose — a surface whose crests have shrunk but whose normals still swing
     the full amount reads as small choppy water rather than as calm water, and
     the difference between a river and an inspection floor is much more about
     how far the normal moves than about how tall the wave is.

     ── WHY IT IS A UNIFORM AND NOT A FUNCTION OF "uPaper" ──────────────────
     It was "mix(1.0, 0.09, smoothstep(0.05, 0.95, uPaper))", and for the
     hero — where the crossing runs river → studio and the only question is
     that the normals go quiet — that was exactly right.

     PROTOTYPE II §11 runs the crossing the other way and asks for an ORDER
     inside it: *"Reflection appears first. Then: normal deformation, Fresnel,
     directional movement, river colour, wake response."* An order is a
     statement about five things happening at five different times, and five
     things derived from one number happen at one time. So the shading slope
     becomes its own authored channel, and the identity of the ground stays on
     "uPaper".

     THE HERO IS UNCHANGED, BIT FOR BIT: "HeroVesselScene" writes precisely the
     expression that used to be here, so the river it produces is the same
     river. What moved is where the number is decided, not what it is.        */
  slope *= uSlope;

  vec3 N = normalize(vec3(-slope.x, 1.0, -slope.y));
  N = normalize(mix(vec3(0.0, 1.0, 0.0), N, flatten));

  // Fresnel, from water's real 0.02 reflectance at normal incidence up to a
  // full mirror at grazing. At a 1.2 m eye height almost the whole surface is
  // grazing, which is exactly why calm river water reads as dark sky.
  float f = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 5.0);
  float fresnel = mix(0.021, 1.0, f);

  vec3 R = reflect(-V, N);
  /* §7 — and what is SAMPLED is the roughened ray. The sharp one is kept for
     the specular lobes below, because a highlight is a light source and not a
     texture: roughening a 340-exponent lobe would put the sun in the wrong
     place rather than blurring it. */
  vec3 Rs = normalize(mix(R, normalize(vec3(R.x, 0.028, R.z)), dunaRough));
  vec3 reflected = dunaSky(Rs);

  /* ── §7: THE DEEP RIVER COLOUR LIFTS TOWARD WARM NEUTRAL ──────────────────
     Done to the RIVER's own colours rather than left to the crossing, and the
     reason is the crossing's own rule. "dunaPaperAt" is keyed on how bright a
     piece of ground already is, so the darkest ground — the body of the water
     directly under the near wake — is the last thing to cross. Left alone it
     survives as a black pool in an ivory room at B 0.90. Lifting the body
     colour first raises that ground's own luminance, which raises its key,
     which brings it across with everything else. The sweep completes itself
     instead of leaving a hole in the middle of the frame. */
  float warm = smoothstep(0.15, 0.9, uPaper);
  vec3 deep = mix(uDeepColor, uIvoryFloor * 0.30, warm);
  vec3 scatter = mix(uScatterColor, uIvoryFloor * 0.55, warm);

  // What comes back up out of the river: near-black, lifted slightly on the
  // wave faces that are turned towards the light.
  float upwell = clamp(dot(N, V), 0.0, 1.0);

  /* ── PHASE C6 §21, §22 — AND WHAT A RIVER LOOKS LIKE FROM ABOVE ─────────

     *"The final river environment must be the most convincing water
     environment on the site… increase the feeling of scale, distance,
     direction, atmosphere. Not wave height."*

     "upwell" is dot(N, V), and for five phases it was the whole of the body
     colour's modulation because for five phases the eye was never more than
     2.6 m above the surface. At those cameras almost every fragment is
     grazing, "fresnel" is close to 1, and the body is a term the picture
     barely contains — the note on the grazing highlight thirty lines below
     even says so in passing: *"face on — the near water at the shallow
     cameras, ALL OF IT AT THE HIGH ONES"*. There were no high ones.

     THE FINAL ACT PUTS THE EYE AT 122 m. Face on, fresnel is 0.021: the body
     colour is now 98 per cent of the picture, and "dot(N, V)" is the one
     function of the surface that carries no information there. With V within
     a few degrees of vertical and the far field's normals within one degree of
     it, "upwell" is 0.999 across the entire frame. The first capture of the
     top-down hero is what that looks like: a black field with a wake painted
     on it. The surface's whole structure is in its SLOPE, and the term that
     was supposed to be reading the surface had saturated.

     So the column is lit by the slope, directly. Physically this is the
     refracted path — a facet tilted toward the light admits more of it, and a
     silty river returns most of what it admits, which is why an aerial
     photograph of the Danube is a field of long soft luminance bands rather
     than a dark mirror. What it makes visible is nothing new: it is the 62 m
     and 26 m trains that have been in "dunaSwell" since C5, finally legible
     from a direction other than along the water.

     ── IT IS UNCONDITIONAL, AND THAT IS WHY IT IS SAFE ────────────────────

     There is no camera-height gate on it and there must not be one. The term
     is folded into "body", and "body" is weighted by "1 - fresnel" three lines
     below, so it is loudest exactly where the reflection is quietest.

     WHAT IT ACTUALLY DOES TO THE APPROVED FRAMES, MEASURED. scripts/c6/regress.mjs diffs the three C5.1 propulsion frames before and after this
     change and the two below it: mean differences of 1.2, 1.8 and 4.0 8-bit
     levels at 5.44, 5.60 and 6.00, with a maximum of 34 on the last. That is
     NOT nothing and it should not be written down as nothing. It is a change
     to a shared shader and it changes the C5.1 frames.

     It is kept because of WHAT it changes. The 4.0 is at first thrust, whose
     lower two thirds are near water at half a metre of eye — the one C5.1
     composition with a large area of surface between grazing and face-on — and
     what the difference consists of is that surface acquiring the broad
     structure it was always displacing and never showing. The frames are in
     .qa/c6/cameras/ref and refafter; the boat, the paint division, the
     drive and the reflection are identical to the last level in all three, and
     the difference is entirely in the water, and the water is better. §0's bar
     is that the final act must be at least as strong as the best frames
     already produced; this makes one of those frames stronger.

     The high camera is not being given a special surface. It is being given
     the surface, from the only direction that can see it.

     0.62 IS THE GAIN AND IT IS NOT LARGER. §8 and §23: the depth comes from
     the optical hierarchy and not from the amplitude, and a river whose body
     swings the full deep→scatter interval on every swell is a river with
     stripes painted on it. At this gain the 62 m train moves the body colour
     about a third of the way across that interval, which on a #060a0b to
     #17211f range is four levels of 8-bit green — soft, large, and
     unmistakably a surface. */
  /* THE THREE RIVER-SCALE TRAINS, AND A QUARTER OF THE WAKE'S OWN CRESTS.
     The first capture at full-field gain came back as a regular diagonal
     corduroy: the 5.2 m and 2.9 m trains are the largest terms in the total
     slope and they are near-sinusoidal, so from 72 m up they beat into a
     brushed-metal pattern. "broad" is the 26 m, 15.5 m and 62 m trains alone —
     the only ones in the field sized against the river — and what they draw is
     long, soft, slowly travelling bands at a scale a river actually has.
     The wake's slope is added at a quarter weight so that the transverse
     crests inside the V, which are 28 mm high and invisible in any other term
     at this distance, light the column too. They are surface slopes; there is
     no reason for the water to treat them as a different kind of thing. */
  vec2 dunaLit = dunaBroad * uSlope + wk.slope * 0.25;
  float dunaColumn = clamp(dot(-dunaLit, uKeyDir.xz) * 19.0 + 0.5, 0.0, 1.0);
  vec3 body = mix(
    deep, scatter,
    clamp(upwell * 0.55 + clamp(h * 3.4, 0.0, 0.35) + (dunaColumn - 0.5) * 0.62, 0.0, 1.0)
  );

  vec3 col = mix(body, reflected, fresnel);

  // One tight specular lobe. Broad enough to survive the flattening far out,
  // tight enough that it never becomes a highlight field.
  float spec = pow(max(dot(R, uKeyDir), 0.0), 340.0);
  col += uKeyColor * spec * 0.75 * flatten;

  /* ── PHASE C5 §7 — THE LONG GRAZING HIGHLIGHT ───────────────────────────

     *"long grazing highlights"*. The 340-exponent lobe above is a sun disc: it
     produces a small bright glitter and nothing else, and at the far field
     "flatten" used to take even that away. What a large body of water actually
     shows toward a low light is a PATH — a luminous road running from the
     horizon toward the viewer, tens of metres wide and hundreds long, made of
     the whole distribution of wave slopes rather than of the few facets that
     happen to be aimed exactly at the sun.

     A 24-exponent lobe is that distribution. "KEY_DIR" sits 7.5 degrees above
     the horizon on the far side of the vessel, so the path runs up the frame
     toward the camera, which is the composition every river photograph taken
     into the light has.

     Three things keep it from becoming a glow:

       IT IS WEIGHTED BY FRESNEL. A grazing highlight exists at grazing. Face
         on — the near water at the shallow cameras, all of it at the high
         ones — it is worth almost nothing.
       IT SURVIVES DISTANCE ON PURPOSE. Unlike the tight lobe it is multiplied
         by "mix(flatten, 1.0, 0.55)", because a real glitter path does not
         stop at the far field — the far field is where it is WIDEST, since
         that is where the surface is seen most obliquely.
       IT IS 0.11 AND NOT 0.5. A value in the top quarter of the range over a
         river already at the bottom of it. §8: the depth comes from the
         hierarchy, not from the amplitude. */
  float dunaPath = pow(max(dot(R, uKeyDir), 0.0), 24.0);
  col += uKeyColor * dunaPath * 0.11 * fresnel * mix(flatten, 1.0, 0.55);

  /* ── PHASE C6 §21, §22 — AND THE OTHER HALF OF THE HIGH CAMERA ──────────

     The line above is the grazing highlight and it is weighted by "fresnel",
     which is the correct weighting and is also the reason it contributes
     nothing at all to the departure: at 72 m of eye, fresnel is 0.021 across
     the whole frame. Between them, that term and the reflected sky are every
     source of light this surface has — so the top-down frame arrived as a
     3 %-luminance field with a wake painted on it. Not dark: EMPTY. The
     structure "dunaColumn" recovered was there and there was not enough light
     in the picture for any of it to be seen.

     This is the transmitted half of the same lighting. Light that enters the
     water is not lost; a silty river returns a good deal of it diffusely, and
     that return is at its strongest exactly where the specular reflection is
     at its weakest — face on. So the weighting is "1 - fresnel", which is the
     complement of the line above and not a second guess at it: at the grazing
     cameras of every earlier act this is worth between nothing and 2 % of a
     pixel, and at the departure it is most of what the river is made of.

     SQUARED, AND 0.15. The square is what makes it a SURFACE rather than a
     lift: a linear term raises the whole field and produces grey water, while
     the square selects the facets actually turned toward the light and leaves
     the rest where the palette put them. What that draws is the 26 m, 15.5 m
     and 62 m trains as broad soft bands of returned light — which is what a
     large river looks like from the air, and it is the one thing §22's
     far-field system had no way of showing from above.

     IT IS THE KEY'S OWN COLOUR. Not a new one. #7d8a80 is the late-day light
     through cloud that every other surface in this world is lit by, and a
     river returning a colour no light in the scene emits would be the one
     thing §21's *"do not introduce a new shader look"* actually forbids. */
  col += uKeyColor * dunaColumn * dunaColumn * 0.15 * (1.0 - fresnel);

  // Foam sits on top of everything, and fades with distance rather than
  // dissolving into single bright pixels.
  float foam = clamp(wk.foam, 0.0, 1.0) * (0.35 + 0.65 * flatten);
  col = mix(col, uFoamColor, foam * 0.66);

  /* ── THE RIVER BECOMES AN INSPECTION SURFACE ──────────────────────────────
     THE MIDDLE OF THIS TRANSITION IS A COMPOSITION, NOT AN AVERAGE.
     ------------------------------------------------------------------------
     Both ends of the mix are FUNCTIONS OF THE SAME SURFACE — the same world
     position, the same analytic normal, the same view vector, the same
     Fresnel term. Neither is a layer and neither is a colour. So a fragment
     half way through the crossing is not "half a river plus half a beige
     card": it is one surface whose reflectance, whose body colour and whose
     highlight are each half way between two materials, shaded by a normal
     that is itself part way through flattening. That is a legitimate
     intermediate material state, which is what §6 asks for and what a
     crossfade cannot produce however it is eased.

     WHERE the crossing has reached is keyed on how bright this piece of the
     surface already is — see "dunaPaperAt". The bright parts go first and the
     dark parts go last, so the transformation TRAVELS across the frame from
     the lit horizon toward the viewer instead of happening everywhere at once,
     and the surface's own modelling is exaggerated rather than erased on the
     way through. Both end states are exact: at "uPaper" 0 the clamp puts
     "local" at 0 everywhere and this is the Danube, bit for bit; at 1 it is 1
     everywhere and there is no river left in the expression at all. */
  float local = dunaPaperAt(col);
  col = mix(col, dunaInspectionGround(vWorld, N, V, fresnel), local);

  /* THE HULL'S OWN SHADOW, and then its reflection, in that order — both after
     the crossing, because both belong to the object rather than to the ground
     and neither should change identity when the ground does.

     The ellipse is in the vessel's frame rather than the world's, so it stays
     under the boat as the boat travels. It TIGHTENS as the world becomes a
     room: ambient occlusion of a whole overcast sky is broad and soft, contact
     shadow under a diffusion bank is smaller and better defined, and an object
     whose shadow does not tighten with its light floats. */
  vec2  hrel  = vWorld.xz - uHullCentre;
  vec2  hside = vec2(-uWakeAxis.y, uWakeAxis.x);
  float hu    = dot(hrel, uWakeAxis) / max(uHullHalf.x, 0.01);
  float hv    = dot(hrel, hside)     / max(uHullHalf.y, 0.01);
  col *= 1.0 - exp(-(hu * hu + hv * hv) * mix(1.35, 2.7, uPaper))
             * uHullShade * mix(1.0, 0.78, uPaper);

  float reflMask = 0.0;
  vec3 vessel = dunaVesselReflection(vWorld, N, dist, reflMask);
  /* Weighted by Fresnel like everything else the surface returns, and tinted
     by the body it is seen through — a reflection in a river is IN the river.
     On the inspection floor the tint goes and the weight comes up, because a
     sealed floor returns the object rather than absorbing it. */
  vec3 vesselTinted = mix(mix(vessel, deep, 0.30), vessel, uPaper);
  col = mix(col, vesselTinted, reflMask * mix(fresnel, 0.55 + 0.45 * fresnel, uPaper));

  /* The horizon. The surface resolves into the sky it is reflecting, so there
     is no seam where the disc ends — and the sky it resolves into is the same
     expression the backdrop is drawing at that direction, crossing on the same
     number, so the agreement holds through the whole of proof moment B. */
  vec3 hdir = normalize(vec3(-V.x, 0.012, -V.z));
  vec3 farBase = dunaSky(hdir);
  vec3 farSky = mix(farBase, dunaInspectionSky(hdir), dunaPaperAt(farBase));

  /* ── AND THE DISTANCE IT RESOLVES OVER IS ITSELF A MATERIAL PROPERTY ──────
     A RIVER HAS A HORIZON. A STUDIO HAS A SWEEP. That difference is not a
     colour, it is a DISTANCE — the length over which the ground stops being
     ground and becomes the field behind it. On the Danube that is hundreds of
     metres and the join is a horizon, correctly. In an inspection bay the
     floor curves up into the wall within a few tens of metres and there is no
     join at all, which is the whole reason a cyclorama exists.

     Left at the river's 260–1500 m the ivory world kept a horizon, and on a
     phone — where the camera stands higher and the far water is seen at a much
     less grazing angle — it was not soft: it was a hard horizontal step across
     the middle of the frame, dividing the picture into a pale band over a tan
     one. §5 asks the horizon to disappear; a flat plane meeting a sky sphere
     cannot make it disappear however the two are coloured.

     So the resolve distance travels with the world. By the end of the crossing
     the ground has curved into the field inside seventy metres, and the frame
     has a continuous surface in it instead of two bands with a line between
     them. */
  /* ── PHASE C5 §7 — SUBTLE ATMOSPHERIC VALUE FALLOFF ─────────────────────

     *"subtle atmospheric value falloff"*, and it goes BEFORE the horizon
     resolve because the two are different facts. "far" below is where the
     ground stops being ground; this is what a kilometre of air does to the
     ground on the way there.

     A river three hundred metres out is seen through three hundred metres of
     valley air, and what that air does is not fog: it adds a little of the
     sky's own light to every ray and takes a little contrast out. It is the
     single strongest depth cue in any photograph of a large landscape, and
     the C4 far field — which crossed straight from full-contrast water to sky
     at 260 m — had none of it.

     The e-folding length is 620 m, which puts the effect at 6 % at forty
     metres, 15 % at a hundred, and 38 % at three hundred: nothing at all where
     the boat is, and a visible lift where §6 says the water is too flat. It is
     capped at 0.62 rather than allowed to reach 1, because air that fully
     replaces the ground is a white-out and this is a clear evening.

     IT IS OFF IN THE INSPECTION WORLD, entirely. A studio is thirty metres of
     conditioned air and has no aerial perspective in it; running this over the
     ivory ground would put a haze into a room, which is exactly the milky
     cyclorama C4 spent the phase removing. Hence "(1.0 - uPaper)". */
  float dunaAir = (1.0 - exp(-dist * 0.00161)) * 0.62 * (1.0 - uPaper);
  col = mix(col, farBase, dunaAir);

  col = mix(col, farSky, far);

  /* ── §12: THE LINE IS SECONDARY NOW ───────────────────────────────────────
     The surviving wake arm stays, and it stays for a reason — it is the only
     thing in the inspection world that remembers there was a river, which is
     what makes the two ends of proof moment B one place rather than two. But
     it is an ANNOTATION on a product composition, not the composition. Its
     weight falls by nearly two thirds as the world becomes a room, and its
     colour is resolved against the ground it is actually drawn on rather than
     against a global number, so it never crosses its own background. */
  vec3 lineCol = mix(uLineColor, uInkColor, smoothstep(0.34, 0.66, local));
  float lineWeight = wk.line * uLineify * mix(0.9, 0.34, uPaper)
                   * mix(1.0 - far, 1.0, uPaper);
  col = mix(col, lineCol, lineWeight);

  /* §50 — the same grade the sky is drawn through. Applied here rather than
     over the canvas because §49 rules out a postprocessing stack, and because
     a grade applied to the WORLD is one the vessel inherits through the light
     it is lit by. */
  gl_FragColor = vec4(dunaGrade(col), uOpacity * dunaRakeMask());
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`;
