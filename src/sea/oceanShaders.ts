import { waveGLSL } from './waves'
import { skyGradient } from './lighting'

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
    float rays = 1. - smoothstep(.01,.135,cells);
    floorTint += vec3(.32,.46,.28) * rays * (.6 + bend.x);
  #endif
  gl_FragColor = vec4(mix(vec3(.015,.32,.34), floorTint, exp(bed.y * .78)), 1.);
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
uniform sampler2D shore, ripples;
uniform vec4 region, hull, markers;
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

void main() {
  vec2 p = surface.xz;
  vec3 eye = normalize(cameraPosition - surface);
  float detail = 1. - smoothstep(24.,93.,length(cameraPosition - surface));
  float d = texture2D(shore, (p - region.xy) / region.zw).r;
  mat2 turn = mat2(.8,.6,-.6,.8);
  vec4 swell = texture2D(ripples, p * vec2(.015,.028) + seconds * vec2(.004,-.006));
  vec4 chop = texture2D(ripples, turn * p * vec2(.044,.081) + seconds * vec2(-.008,.013) + swell.b * .035);
  vec2 slopes = (swell.rg - .5) * vec2(.23,.36) + (chop.rg - .5) * turn * .28;
  float lace = chop.b;
  #ifndef LOW_WATER
    vec4 fine = texture2D(ripples, p * turn * vec2(.12,.31) + seconds * vec2(.018,-.027) + chop.b * .024);
    slopes += turn * (fine.rg - .5) * vec2(.09,.18) * detail;
    lace = mix(chop.b, fine.b, .49);
  #endif
  // Attenuate the shortest highlights towards the horizon.
  slopes *= .54 + .46 * detail;
  vec3 n = normalize(vec3(slopes.x - waveSlope.x,1.,slopes.y - waveSlope.y));
  float facing = clamp(dot(n,eye),0.,1.);
  float fresnel = pow(1. - facing,5.);
  float depth = max(0., d + (swell.b - .5) * min(3., d * .55));
  vec3 tint = mix(vec3(.10,.82,.68),vec3(.003,.30,.46),smoothstep(.5,6.,depth));
  tint = mix(tint,vec3(.002,.087,.235),smoothstep(5.,18.,depth));
  tint *= .84 + .31 * swell.b + .15 * chop.b - .4 * slopes.x - .72 * slopes.y;
  vec3 reflection = reflect(-eye,n);
  vec3 sky = coastalSky(reflection, sun);
  tint = mix(tint, sky, .018 + .40 * fresnel);

  float spec = max(dot(reflection,sun),0.);
  float glint = .10 * pow(spec,16.) + .36 * pow(spec,145.);
  #ifndef LOW_WATER
    glint += detail * smoothstep(.65,.76,lace) * pow(spec,8.) * .12;
    // Broken reflections of the bright horizon on short ripples away from
    // the sun. Keep these cool and weaker than the direct glint.
    tint += sky * detail * smoothstep(.63,.76,lace) * smoothstep(.075,.19,length(slopes)) * .115;
  #endif
  tint += sunTint * glint / (1. + glint);

  float wash = .15 + .66 * swell.b + .24 * (chop.b - .5);
  float edge = abs(d - wash + .16 * (.5 - lace));
  float foam = (1. - smoothstep(.015,.145,edge)) * smoothstep(.23,.57,lace);
  foam += (1. - smoothstep(.0,wash,d)) * (.16 + .55 * lace);
  vec2 buoy = vec2(abs(p.x) - markers.x, min(abs(p.y - markers.y),abs(p.y - markers.z)));
  foam += .55 * (1. - smoothstep(.0,.13,abs(length(buoy) - .68))) * lace;

  vec2 delta = p - hull.xy;
  // A crest can reach the recessed sole during a hard bank. Mask only the
  // interior above the floor, in the rocking hull's frame, not the sea plane.
  if (dot(delta,delta) < 4.5) {
    vec3 boat = (worldToBoat * vec4(surface,1.)).xyz;
    if (boat.y > .155 && abs(boat.x) < .775 && boat.z > -.91 && boat.z < 1.79) discard;
  }
  vec2 local = vec2(dot(delta,hull.zw),dot(delta,vec2(-hull.w,hull.z)));
  float side = hullDistance(local);
  tint *= .63 + .37 * smoothstep(-.06,.54,side);
  float film = 1. - smoothstep(.015,.08 + .27 * lace,side);
  foam += film * (.12 + .63 * smoothstep(.31,.68,lace) + .16 * (1. - smoothstep(.0,.14,chop.a)));
  tint = mix(tint,vec3(.86,.99,.94),clamp(foam,0.,.88));
  tint *= mix(vec3(.51,.65,.74),vec3(1.),getShadowMask());
  float clearWater = (1. - smoothstep(.4,6.4,depth)) * smoothstep(.2,.72,eye.y);
  gl_FragColor = vec4(tint,1. - .49 * clearWater * (1. - min(foam,1.)));
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`
