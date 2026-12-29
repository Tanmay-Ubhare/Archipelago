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
  float shoal = texture2D(ripples, p * .024).b;
  float sand = texture2D(ripples, p * .083 + shoal * .06).b;
  vec3 floorTint = mix(vec3(.038,.24,.21), vec3(.84,.70,.39),
    smoothstep(.26,.62,shoal * .65 + sand * .35));
  float relief = dot(normalize(slope), sun);
  floorTint *= .68 + .35 * relief + .18 * sand;
  #ifndef LOW_WATER
    vec2 bend = texture2D(ripples, p * .056 + seconds * vec2(.008,-.005)).rg - .5;
    float cells = texture2D(ripples, p * .092 + bend * .026 + seconds * .003).a;
    float rays = 1. - smoothstep(.012,.110,cells);
    float depth = max(-bed.y, 0.);
    floorTint += vec3(.38,.47,.30) * rays * (.65 + bend.x) * exp(-depth * .57);
  #endif
  gl_FragColor = vec4(mix(vec3(.034,.24,.23), floorTint, exp(bed.y * .30)), 1.);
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
  vec4 swell = texture2D(ripples, (p - seconds * vec2(.17,.06)) / 48.);
  vec4 chop = texture2D(ripples, turn * (p - seconds * vec2(-.05,.11)) / 12.8);
  vec2 slopes = (swell.rg - .5) * .24 + (chop.rg - .5) * turn * (.17 * detail);
  slopes *= .64 + .36 * detail;
  float lace = swell.b * .36 + chop.b * .64;
  vec2 gradient = slopes - waveSlope * mix(.94,.71,detail);
  vec3 n = normalize(vec3(gradient.x,1.,gradient.y));
  float facing = clamp(dot(n,eye),0.,1.);
  float fresnel = pow(1. - facing,5.);
  float depth = ${bedProfile.toe} + max(0., d) * ${bedProfile.beachSlope} +
    max(0., d - ${bedProfile.shelfEdge.toFixed(1)}) * ${bedProfile.offshoreSlope};
  vec3 tint = mix(oceanPalette[0],oceanPalette[1],smoothstep(.17,1.2,depth));
  tint = mix(tint,oceanPalette[2],smoothstep(.9,3.4,depth));
  tint = mix(tint,oceanPalette[3],smoothstep(2.8,6.0,depth));
  tint *= .84 + .25 * swell.b + .10 * chop.b - dot(slopes,vec2(.46,.58));
  vec3 reflection = reflect(-eye,n);
  vec3 sky = coastalSky(reflection, sun);
  tint = mix(tint, sky, .015 + .55 * fresnel);

  float spec = max(dot(reflection,sun),0.);
  float glint = .08 * pow(spec,21.) + .32 * pow(spec,122.);
  #ifndef LOW_WATER
    glint += detail * smoothstep(.59,.76,lace) * pow(spec,11.) * .10;
  #endif
  tint += sunTint * glint / (1. + glint);

  float aa = clamp(fwidth(d),.035,.18);
  float wet = smoothstep(.015,.10 + aa,d);
  float wash = .14 + .32 * swell.b + .09 * sin(seconds*1.38 + chop.b*7.);
  float breakup = smoothstep(.29,.66,lace);
  float foam = crestBand(d,wash,.042,aa) * (.21 + breakup*.72);
  foam += .13 * (1. - smoothstep(.05,.62,d)) * breakup;
  float contact = texture2D(contacts,uv).r - .5;
  float poleAA = clamp(fwidth(contact),.034,.11);
  float contactFoam = crestBand(contact,.065 + .047*chop.b,.038,poleAA) *
    smoothstep(-.026,.047,contact) * (.12 + .64*breakup);
  foam = max(foam,contactFoam) * wet;

  vec2 delta = p - hull.xy;
  float side = 2.;
  // A crest can reach the recessed sole during a hard bank. Mask only the
  // interior above the floor, in the rocking hull's frame, not the sea plane.
  if (dot(delta,delta) < 10.5) {
    vec3 boat = (worldToBoat * vec4(surface,1.)).xyz;
    if (boat.y > .155 && abs(boat.x) < .775 && boat.z > -.91 && boat.z < 1.79) discard;
    side = hullDistance(boat.xz);
  }
  tint *= .72 + .28 * smoothstep(-.05,.39,side);
  float hullAA = clamp(fwidth(side),.026,.074);
  float film = crestBand(side,.055 + .10*chop.b,.038,hullAA) * smoothstep(-.04,.033,side);
  foam = max(foam, film * (.15 + .60 * breakup) * wet);
  tint = mix(tint,oceanPalette[4],clamp(foam,0.,.91));
  // The direct component falls in shadow, while sky reflection and
  // scattered light keep the shaded water bright.
  tint *= mix(vec3(.71,.81,.88),vec3(1.),getShadowMask());
  float clearWater = (1. - smoothstep(1.8,6.,depth)) * exp(-depth * .29) *
    smoothstep(.24,.66,eye.y) * (1. - .92*fresnel);
  gl_FragColor = vec4(tint,1. - .63 * clearWater * (1. - min(foam,1.)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
