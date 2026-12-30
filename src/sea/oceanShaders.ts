import { waveGLSL } from './waves'
import { skyGradient } from './lighting'
import { bedProfile } from './oceanFields'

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
  vec3 deepBed = mix(vec3(.08,.62,.70), vec3(.14,.74,.77), smoothstep(.35,.72,shelfField));
  vec3 floorTint = mix(shallowSand, deepBed, smoothstep(.22, .95, depth));

  // Broad terraced underwater rock/coral shelves with glowing cyan contour rims.
  float terrace = shelfField * 2.5 - depth * .08;
  float tier = fract(terrace);
  float rim = (1. - smoothstep(.018, .065, abs(tier - .5))) * smoothstep(.28, .64, shelfField);
  float stepShade = mix(.93, 1.07, step(.5, tier));
  floorTint *= mix(1., stepShade, smoothstep(.45, 1.6, depth));
  floorTint = mix(floorTint, vec3(.34,.95,.90), rim * .40 * smoothstep(.30, 1.1, depth) * exp(-depth * .16));

  // Tiny scattered coral cups & pebbles along reef shelves.
  #ifndef LOW_WATER
    float spots = texture2D(ripples, p * .21 + contour * .12).a;
    float coralDot = (1. - smoothstep(.045, .085, spots)) * smoothstep(.52, .70, shelfField);
    floorTint = mix(floorTint, vec3(.28,.86,.74), coralDot * .38 * exp(-depth * .24));
  #endif

  // Gentle soft caustic shimmer (no harsh wireframe grid).
  vec2 bend = texture2D(ripples, p * .042 + seconds * vec2(.007,-.004)).rg - .5;
  float shimmer = smoothstep(.54, .86, texture2D(ripples, p * .068 + bend * .03).b);
  floorTint += vec3(.06,.14,.14) * shimmer * exp(-depth * .55);

  float relief = dot(normalize(slope), sun);
  floorTint *= .97 + .03 * relief;
  gl_FragColor = vec4(mix(vec3(.07,.55,.66), floorTint, exp(-depth * .26)), 1.);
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
uniform vec3 sun, sunTint;
${skyGradient}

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
  vec3 eye = normalize(cameraPosition - surface);
  float detail = 1. - smoothstep(24.,93.,length(cameraPosition - surface));
  vec2 uv = (p - region.xy) / region.zw;
  float d = texture2D(shore, uv).r;
  // The texture has 16 primary noise cells per repeat. Both sample fields
  // are anchored in world metres even as the water mesh follows the launch.
  mat2 turn = mat2(.8,.6,-.6,.8);
  vec4 swell = texture2D(ripples, (p - seconds * vec2(.25,.10)) / 34.);
  vec4 chop = texture2D(ripples, turn * (p - seconds * vec2(-.09,.18)) / 9.6);
  vec2 slopes = (swell.rg - .5) * .28 + (chop.rg - .5) * turn * (.21 * detail);
  #ifndef LOW_WATER
    vec4 glaze = texture2D(ripples, turn * (p + seconds * vec2(.14,-.08)) / 4.8);
    slopes += (glaze.rg - .5) * (.10 * detail);
  #endif
  slopes *= .66 + .34 * detail;
  float lace = swell.b * .38 + chop.b * .62;
  vec2 gradient = slopes * .45 - waveSlope * mix(.34,.22,detail);
  vec3 n = normalize(vec3(gradient.x,1.,gradient.y));
  float facing = clamp(dot(n,eye),0.,1.);
  float fresnel = pow(1. - facing,5.);
  float depth = ${bedProfile.toe} + max(0., d) * ${bedProfile.beachSlope} +
    max(0., d - ${bedProfile.shelfEdge.toFixed(1)}) * ${bedProfile.offshoreSlope};
  vec3 tint = mix(oceanPalette[0],oceanPalette[1],smoothstep(.18,.58,depth));
  tint = mix(tint,oceanPalette[2],smoothstep(.52,1.35,depth));
  tint = mix(tint,oceanPalette[3],smoothstep(2.1,5.6,depth));
  tint *= .97 + .04 * swell.b + .02 * chop.b - dot(slopes,vec2(.08,.10));
  vec3 reflection = reflect(-eye,n);
  vec3 sky = coastalSky(reflection, sun);
  tint = mix(tint, sky, .01 + .16 * fresnel);

  float spec = max(dot(reflection,sun),0.);
  float glint = .04 * pow(spec,32.) + .18 * pow(spec,110.);
  #ifndef LOW_WATER
    glint += detail * smoothstep(.62,.82,lace) * pow(spec,16.) * .04;
  #endif
  tint += sunTint * glint / (1. + glint);

  // Crisp graphic animated white foam ring hugging the entire shoreline + outer wave scallops.
  float aa = clamp(fwidth(d) * .60, .012, .032);
  float shorePin = smoothstep(-.10, .015, d);
  float surge = .46 + .20 * swell.b + .15 * sin(seconds * 1.85 + p.x * .50 + p.z * .44)
    + .08 * cos(p.x * 1.1 - p.z * .95 + seconds * 1.2);
  float collar = (1. - smoothstep(surge, surge + aa, d)) * shorePin;
  float breakWave = smoothstep(.42, .52, chop.b + .16 * sin(seconds * 1.9 + p.x * .58 - p.z * .48));
  float outerRibbon = crestBand(d, surge + .32, .105, aa) * breakWave * shorePin;
  float foamPills = crestBand(d, surge + .66, .076, aa) * smoothstep(.54, .61, chop.b + .16 * swell.b) * shorePin;
  float foam = max(collar, max(outerRibbon, foamPills));

  float contact = texture2D(contacts,uv).r - .5;
  float poleAA = clamp(fwidth(contact) * .70, .014, .038);
  float contactWave = .11 + .06 * chop.b + .028 * sin(seconds*2.0 + swell.b*6.);
  float contactRing = (1. - smoothstep(contactWave, contactWave + poleAA, contact)) * smoothstep(-.03, .02, contact);
  float contactOuter = crestBand(contact, contactWave + .18, .042, poleAA) * smoothstep(-.02, .03, contact) * breakWave;
  foam = max(foam, max(contactRing, contactOuter) * shorePin);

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
  foam = max(foam, film * (.45 + .55 * breakWave) * shorePin);
  tint = mix(tint,oceanPalette[4],clamp(foam,0.,1.));
  // Soft blue-tinted shadow leaves shaded water bright turquoise.
  tint *= mix(vec3(.74,.88,.99),vec3(1.),getShadowMask());
  float clearWater = (1. - smoothstep(.85,3.1,depth)) * exp(-depth * .32) *
    smoothstep(.24,.60,eye.y) * (1. - .86*fresnel);
  gl_FragColor = vec4(tint,1. - .58 * clearWater * (1. - min(foam,1.)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
