import { AmbientLight, Color, DirectionalLight, Fog, HemisphereLight, Mesh, ShaderMaterial, SphereGeometry, BackSide, MathUtils, Vector3, type Scene } from 'three'
import { coastalPalette } from './coastalPalette'
import { coastalBackdrop } from './backdrop'

// Bright high daylight sun casts soft blue-tinted shadows across clear shallow water.
const elevation = MathUtils.degToRad(46), bearing = MathUtils.degToRad(28)
export const sunDirection = new Vector3(Math.cos(elevation)*Math.cos(bearing),
  Math.sin(elevation), Math.cos(elevation)*Math.sin(bearing))
export const sunTint = new Color(coastalPalette.sun)
const haze = new Color(coastalPalette.horizon)

// Used by the sky dome and water reflections. The clouds are evaluated only
// on the dome, where their silhouettes can be read.
export const skyGradient = /* glsl */ `
vec3 coastalSky(vec3 ray, vec3 sun) {
  float altitude = max(ray.y, 0.);
  float horizonBand = exp(-altitude * 5.2);
  float towardSun = max(dot(ray, sun), 0.);
  vec3 blue = mix(vec3(.30,.72,.94), vec3(.14,.52,.86), smoothstep(.10,.88,altitude));
  vec3 mist = mix(vec3(.72,.93,.97), vec3(.86,.97,.98), .30 + .55 * pow(towardSun, 2.0));
  return mix(blue, mist, horizonBand) + vec3(.22,.20,.14) * pow(towardSun, 18.);
}
`

const skyVertex = /* glsl */ `
varying vec3 viewRay;
void main() {
  viewRay = position;
  vec4 clip = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  gl_Position = clip.xyww;
}
`

const skyFragment = /* glsl */ `
varying vec3 viewRay;
uniform vec3 sun;
uniform vec3 horizonHaze;
${skyGradient}

float cell(vec2 p) {
  vec3 v = fract(p.xyx * .1031);
  v += dot(v,v.yzx + 33.33);
  return fract((v.x + v.y) * v.z);
}
float cloudNoise(vec2 p) {
  vec2 id = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(cell(id),cell(id+vec2(1,0)),f.x),
    mix(cell(id+vec2(0,1)),cell(id+vec2(1,1)),f.x),f.y);
}

void main() {
  vec3 ray = normalize(viewRay);
  vec3 sky = coastalSky(ray, sun);
  if (ray.y > .038) {
    // Sight lines intersect a high cloud layer. Flatten the forms toward
    // the horizon and fade them into the same haze as the headlands.
    vec2 p = ray.xz / (ray.y + .16) * vec2(2.7,5.4) + vec2(4.4,21.7);
    float body = cloudNoise(p) * .71 + cloudNoise(p * 2.3) * .22 + cloudNoise(p * 5.7) * .07;
    float cloud = smoothstep(.61,.78,body) * smoothstep(.04,.30,ray.y);
    vec3 cloudColor = mix(vec3(.84,.93,.98),vec3(1.,.99,.97),smoothstep(.68,.86,body));
    sky = mix(sky,cloudColor,cloud * .72);
  }
  float disc = smoothstep(.99978,.99993,dot(ray,sun));
  gl_FragColor = vec4(sky + vec3(.85,.82,.65) * disc, 1.);
  #include <tonemapping_fragment>
  // Fog uses the display color of the authored haze. Blend to that same
  // value in linear space after tone mapping, then encode the result once.
  gl_FragColor.rgb = mix(horizonHaze,
    gl_FragColor.rgb,smoothstep(-.018,.058,ray.y));
  #include <colorspace_fragment>
}
`

export function lightHarbour(scene: Scene, low: boolean) {
  scene.background = haze.clone()
  scene.fog = new Fog(haze, 92, 305)
  const sky = new Mesh(new SphereGeometry(8, 20, 12), new ShaderMaterial({
    vertexShader: skyVertex, fragmentShader: skyFragment, side: BackSide,
    depthWrite: false, uniforms: { sun: { value: sunDirection }, horizonHaze: { value: haze } },
  }))
  sky.name = 'Coastal sky'
  sky.frustumCulled = false
  sky.renderOrder = 900

  const sun = new DirectionalLight(sunTint, 2.45)
  sun.castShadow = true
  const size = low ? 1024 : 2048
  const width = 54, height = 48
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, {
    left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2, near: 12, far: 86,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.radius = low ? 1.25 : 1.85
  // The shore has double-sided, faceted bands. Prefer a small depth
  // offset so their back-facing vertex normals do not pull the bias
  // into the surface. Baked deck contacts cover the nearest joins.
  sun.shadow.bias = -.00032
  sun.shadow.normalBias = .012
  sun.shadow.intensity = .96
  sun.shadow.autoUpdate = false

  // Cool blue-violet skylight and bounce tint shadowed areas toward #4A2FA8
  // while the low #FFB066 sun dominates lit faces.
  scene.add(sky, coastalBackdrop(), sun, sun.target,
    new HemisphereLight(coastalPalette.skylight, coastalPalette.bounce, 1.05),
    new AmbientLight(coastalPalette.shadow, 0.36))

  const right = new Vector3(0, 1, 0).cross(sunDirection).normalize()
  const up = new Vector3().crossVectors(sunDirection, right)
  const centre = new Vector3()
  let lastShadow = -Infinity
  return {
    update(eye: Vector3, x: number, z: number, speed: number, now: number, reset: boolean) {
      sky.position.copy(eye)
      const interval = low ? 32 : Math.abs(speed) < .3 ? 32 : 14
      if (!reset && now - lastShadow + .05 < interval) return
      lastShadow = now
      // Snap only the light-space axes which affect texel positions. The sun
      // direction stays fixed while the small shadow volume follows the boat.
      // While the boat is in the Home basin, hold the projection over the
      // landing. Fade to boat-relative coverage outside the opening shot.
      const follow = MathUtils.smoothstep(Math.hypot(x,z), 9, 25)
      centre.set(MathUtils.lerp(-11, x - 4, follow), 1.25, MathUtils.lerp(-1, z - 2, follow))
      const u = centre.dot(right), v = centre.dot(up)
      const texelX = width / size, texelY = height / size
      centre.addScaledVector(right, Math.round(u / texelX) * texelX - u)
      centre.addScaledVector(up, Math.round(v / texelY) * texelY - v)
      sun.target.position.copy(centre)
      sun.position.copy(centre).addScaledVector(sunDirection, 46)
      sun.shadow.needsUpdate = true
    },
  }
}

