import { shoreBreak } from './shoreBreak'
import { landmarks, slurperVortex } from '../world/geography'
import { bedProfile } from './oceanFields'
import { waveGLSL } from './waves'

const vortexGLSL = /* glsl */ `
const vec2 slurperCenter = vec2(${slurperVortex.x.toFixed(2)}, ${slurperVortex.z.toFixed(2)});
const float slurperRadius = ${slurperVortex.radius.toFixed(2)};
`

export const bedVertex = /* glsl */ `
#include <fog_pars_vertex>
varying vec3 bed, slope;
void main() {
  bed = position;
  slope = normal;
  vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
  gl_Position = projectionMatrix * mvPosition;
  #include <fog_vertex>
}
`

export const bedFragment = /* glsl */ `
#include <fog_pars_fragment>
uniform sampler2D ripples;
uniform float seconds;
uniform vec3 sun;
varying vec3 bed, slope;
void main() {
  vec2 p = bed.xz;
  float depth = max(-bed.y, 0.);
  float shoal = texture2D(ripples, p * .018).b;
  float micro = texture2D(ripples, p * .072 + shoal * .08).b;
  float contour = texture2D(ripples, p * .0085 + vec2(.17, .31)).b;
  float shelfField = contour * .72 + shoal * .28;

  // Sunlit cream beach sand smoothly fading into clear turquoise-teal sea floor.
  vec3 shallowSand = mix(vec3(.24,.88,.82), vec3(.90,.87,.65),
    smoothstep(.28,.70,shoal * .55 + micro * .45));
  vec3 deepBed = mix(vec3(.001,.44,.51), vec3(.014,.68,.65), smoothstep(.35,.72,shelfField));
  vec3 floorTint = mix(shallowSand, deepBed, smoothstep(.37, 1.46, depth));

  // Broad terraced underwater rock/coral shelves with glowing cyan contour rims.
  float terrace = shelfField * 2.5 - depth * .08;
  float tier = fract(terrace);
  float rim = (1. - smoothstep(.018, .065, abs(tier - .5))) * smoothstep(.28, .64, shelfField);
  float stepShade = mix(.93, 1.07, step(.5, tier));
  floorTint *= mix(1., stepShade, smoothstep(.45, 1.6, depth));
  floorTint = mix(floorTint, vec3(.34,.95,.90), rim * .40 * smoothstep(.30, 1.1, depth) * exp(-depth * .16));

  float relief = dot(normalize(slope), sun);
  floorTint *= .97 + .03 * relief;
  gl_FragColor = vec4(mix(vec3(.003,.14,.31), floorTint, exp(-depth * .26)), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

export const surfaceVertex = /* glsl */ `
#include <common>
#include <fog_pars_vertex>
#include <shadowmap_pars_vertex>
${waveGLSL}
${vortexGLSL}
uniform sampler2D shore;
uniform vec4 region, hull;
uniform float waveScale;
varying vec2 waveSlope;
varying vec3 surface;
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vec2 p = worldPosition.xz;
  float d = texture2D(shore, (p - region.xy) / region.zw).r;
  float strength = waveScale * smoothstep(.0,1.2,d) * (1. - smoothstep(48.,56.,length(p - hull.xy)));
  vec3 wave = waveSample(p) * strength;
  vec2 drain = p - slurperCenter;
  float r = length(drain) / slurperRadius;
  if (r < 1.) {
    float depth = ${slurperVortex.depth.toFixed(2)};
    wave.x -= depth * (1. - smoothstep(0.,1.,r));
    wave.yz += drain * (6. * depth * (1. - r) / (slurperRadius * slurperRadius));
  }
  worldPosition.y += wave.x;
  waveSlope = wave.yz;
  vec3 transformedNormal = normalMatrix * normalize(vec3(-waveSlope.x,1.,-waveSlope.y));
  surface = worldPosition.xyz;
  vec4 mvPosition = viewMatrix * worldPosition;
  gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
  #include <fog_vertex>
}
`

export const surfaceFragment = /* glsl */ `
#include <common>
#include <fog_pars_fragment>
#include <bsdfs>
#include <lights_pars_begin>
#include <shadowmap_pars_fragment>
#include <shadowmask_pars_fragment>
varying vec2 waveSlope;
varying vec3 surface;
uniform sampler2D shore, ripples, contacts;
uniform vec4 region, hull;
uniform vec3 oceanPalette[5];
uniform mat4 worldToBoat;
uniform float seconds;


${shoreBreak}
${vortexGLSL}

// Rounded transom and a tapered stem at the waterline.
float hullDistance(vec2 p) {
  float bow = max(0., .12 - p.y);
  float stern = max(p.y,0.);
  float width = .82 - .166 * bow * bow - .032 * stern * stern;
  vec2 edge = vec2(abs(p.x) - max(.07,width), abs(p.y - .14) - 2.18) + .105;
  return length(max(edge,0.)) + min(max(edge.x,edge.y),0.) - .105;
}

float crestBand(float distance, float centre, float width, float aa) {
  return 1. - smoothstep(width, width + aa, abs(distance - centre));
}

void main() {
  vec2 p = surface.xz;
  vec2 uv = (p - region.xy) / region.zw;
  float d = texture2D(shore, uv).r;
  // Broad ribbons of colour run across the current. A second, fixed field
  // breaks up the depth contours so a shoal isn't a uniform outline.
  vec4 swell = texture2D(ripples, (p - seconds * vec2(.22,.12)) / 45.);
  vec4 chop = texture2D(ripples, (p + seconds * vec2(.08,-.13)) / 14.);
  float shoal = texture2D(ripples, p / 183.).b;
  vec2 drift = vec2(p.x, p.y + .22 * p.x + shoal * 3.) - seconds * vec2(.42,.08);
  float streak = texture2D(ripples, drift / vec2(265.,43.)).b;
  float current = texture2D(ripples, drift / vec2(520.,178.)).b;
  // Use the same mean cross-section as the sand mesh. Vary the optical
  // path across shoals, keeping the deep channel tied to the coastline.
  float offshore = max(0., d);
  float depth = ${bedProfile.toe} + offshore * ${bedProfile.beachSlope}
    + max(0., offshore - ${bedProfile.shelfEdge.toFixed(2)}) * ${bedProfile.offshoreSlope};
  float path = depth * (.78 + .44 * shoal) + .07 * (swell.b - .5);
  // The flooded plaza stays shallow between the two beaches.
  vec2 ruinsDelta = (p - vec2(${landmarks.ruins.anchor.x.toFixed(1)}, ${landmarks.ruins.anchor.z.toFixed(1)})) / vec2(16.,15.);
  float atollDelta = length(p - vec2(${landmarks.atoll.anchor.x.toFixed(1)}, ${landmarks.atoll.anchor.z.toFixed(1)})) / 17.;
  float reefShelf = 1. - smoothstep(.85, 1.22, min(atollDelta, length(ruinsDelta)));
  path = mix(path, min(path, 1.02 + .45 * shoal), reefShelf);
  vec2 baseDelta = p - vec2(${landmarks.base.anchor.x.toFixed(1)}, ${landmarks.base.anchor.z.toFixed(1)});
  float cut = max(abs(baseDelta.x)/4.3, abs(baseDelta.y-7.6)/10.6);
  path = max(path, 2.34 * clamp((1.-cut)*4.,0.,1.) * min(1.,offshore));
  float deep = smoothstep(1.22, 5.35, path);
  vec3 lagoon = mix(oceanPalette[2], oceanPalette[3], deep);
  lagoon *= .81 + .26 * streak + .18 * current + .15 * (shoal - .5) - .18 * waveSlope.y;
  vec3 tint = mix(oceanPalette[0], oceanPalette[1], smoothstep(.18,.86,path));
  tint = mix(tint, lagoon, smoothstep(.58, 1.94, path));

  // Wide, shallow shelves under the surface. Refract their edges with
  // the waves, leaving small, broken patches of caustics on the sand.
  vec2 reef = p + (swell.rg - .5) * .58 + waveSlope * .46;
  float stone = texture2D(ripples, reef / 107. + shoal * .028 + .004 * swell.b).a;
  float outcrop = smoothstep(.52,.73,shoal) * smoothstep(1.6,4.,d);
  float slab = smoothstep(.046,.088,stone);
  float rim = smoothstep(.012,.042,stone) - slab;
  tint *= 1. - outcrop * (.07 * slab - .09 * rim);
  float shelf = smoothstep(.28,.34,shoal + d * .042 - .22);
  tint *= 1. - .12 * shelf * (1. - smoothstep(1.6,4.4,d));
  // Project moving light over both sand and coral. Opposing currents
  // stretch and break the bright arcs instead of sliding a rigid grid.
  vec2 lens = reef + .24 * (chop.rg - .5);
  float a = texture2D(ripples, lens / 29. + seconds * vec2(.005,-.003)).a;
  float b = texture2D(ripples, lens.yx / 37. + seconds * vec2(.002,-.006)).a;
  float arc = 1. - smoothstep(.02,.15,a);
  float glint = 1. - smoothstep(.01,.12,b);
  float pool = smoothstep(.25,.65,path) * (1. - smoothstep(1.6,3.65,path));
  float light = arc * (.04 + .95 * chop.b) + glint * (.22 + .68 * arc);
  tint += vec3(.12,.25,.23) * light * pool * smoothstep(.13,.59,swell.b);

  Wash surf = shoreWash(p,d,seconds,ripples);
  float aa = clamp(fwidth(d) * .62, .014, .09);
  float hullRipple = smoothstep(.32,.75, swell.b + .13 * sin(seconds * 1.7 + p.x * .68 + p.y * .37));
  float foam = surf.foam;
  tint = mix(tint, vec3(.16,.88,.82), .47 * surf.crest);
  float contact = texture2D(contacts,uv).r - .5;
  float edge = .06 + .13 * chop.b + .04 * surf.crest;
  foam = max(foam, 1. - smoothstep(edge,edge + aa,contact));

  // Broken spiral crests wind inward to the immersed straw. The tint and
  // foam are part of the water material and share its waves and shadows.
  vec2 drain = p - slurperCenter;
  float r = length(drain) / slurperRadius;
  if (r < 1.08) {
    float angle = atan(drain.y, drain.x + .0001);
    float spin = 2. * angle - r * 13. + seconds * 2.6;
    float thread = abs(sin(spin * .5 + .56 * (chop.b - .5)));
    float arms = 1. - smoothstep(.08,.24 + min(.12,fwidth(r) * 2.5),thread);
    float taper = smoothstep(.09,.24,r) * (1. - smoothstep(.74,1.04,r));
    float breakup = .48 + .52 * smoothstep(.27,.63,chop.a + .17 * sin(angle * 5. - seconds * 1.6));
    float collar = crestBand(r,.24 + .032 * sin(angle * 3. + seconds * 2.8),.026,.035);
    float outerWave = crestBand(r,.86 + .033 * sin(angle * 3. - seconds),.016,.028) *
      (.32 + .44 * cos(angle - seconds * 1.1) * cos(angle - seconds * 1.1));
    tint = mix(tint, vec3(.012,.25,.28), .52 * (1. - smoothstep(.10,.87,r)));
    tint = mix(tint, vec3(.14,.81,.71), taper * (.135 + .12 * cos(spin)));
    foam = max(foam,max(arms * taper * breakup,max(collar * .75,outerWave * .58)));
  }

  vec2 delta = p - hull.xy;
  float side = 2.;
  // A crest can reach the recessed sole during a hard bank. Mask only the
  // interior above the floor, in the rocking hull's frame, not the sea plane.
  if (dot(delta,delta) < 10.5) {
    vec3 boat = (worldToBoat * vec4(surface,1.)).xyz;
    if (boat.y > .155 && abs(boat.x) < .775 && boat.z > -.91 && boat.z < 1.79) discard;
    side = hullDistance(boat.xz);
  }
  tint *= .88 + .12 * smoothstep(-.04,.36,side);
  float hullAA = clamp(fwidth(side) * .80,.016,.048);
  float film = crestBand(side,.06 + .08*chop.b,.042,hullAA) * smoothstep(-.03,.03,side);
  foam = max(foam, film * (.48 + .52 * hullRipple));
  float basin = 1. - smoothstep(10.,17.,length(baseDelta-vec2(0.,8.)));
  tint *= mix(vec3(1.),vec3(.69,.67,.76),basin);
  float shade = getShadowMask();
  tint *= mix(vec3(.42,.61,.71),vec3(1.),shade);
  tint = mix(tint, oceanPalette[4] * 1.22, foam);
  // Soften the submerged edge of the beach mesh as it meets the sand bed.
  float transmission = .17 + .83 * smoothstep(.45,2.35,d);
  float clearWater = transmission * (.64 - .62 * smoothstep(1.25,4.6,path)) *
    smoothstep(.16,.56,normalize(cameraPosition - surface).y);
  clearWater = mix(clearWater, max(clearWater, .72 * transmission), reefShelf);
  gl_FragColor = vec4(tint, 1. - clearWater * (1. - foam));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
