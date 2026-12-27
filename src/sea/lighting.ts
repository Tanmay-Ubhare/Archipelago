import { Color, DirectionalLight, Fog, HemisphereLight, Mesh, ShaderMaterial, SphereGeometry, BackSide, Vector3, type Scene } from 'three'

// To the south-west, low enough to separate the planes of the roofs and cliffs.
export const sunDirection = new Vector3(-.62, .63, .46).normalize()
export const sunTint = new Color(0xffe3bc)
const haze = new Color(0xc6dce1)

// Used by the sky dome and water reflections. The clouds are evaluated only
// on the dome, where their silhouettes can be read.
export const skyGradient = /* glsl */ `
vec3 coastalSky(vec3 ray, vec3 sun) {
  float altitude = max(ray.y, 0.);
  float horizonBand = exp(-altitude * 8.);
  float towardSun = max(dot(ray, sun), 0.);
  vec3 blue = mix(vec3(.345,.615,.82), vec3(.16,.41,.67), smoothstep(.12,.88,altitude));
  vec3 horizon = mix(vec3(.59,.728,.772), vec3(.90,.79,.61), .2 + .63 * pow(towardSun, 3.));
  return mix(blue, horizon, horizonBand) + vec3(.45,.30,.16) * pow(towardSun, 34.);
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
    vec3 cloudColor = mix(vec3(.68,.76,.82),vec3(1.,.925,.80),smoothstep(.68,.86,body));
    sky = mix(sky,cloudColor,cloud * .8);
  }
  float disc = smoothstep(.99978,.99993,dot(ray,sun));
  gl_FragColor = vec4(sky + vec3(.78,.6,.37) * disc, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function lightHarbour(scene: Scene, low: boolean) {
  scene.background = haze.clone()
  scene.fog = new Fog(haze, 33, 167)
  const sky = new Mesh(new SphereGeometry(8, 20, 12), new ShaderMaterial({
    vertexShader: skyVertex, fragmentShader: skyFragment, side: BackSide,
    depthWrite: false, uniforms: { sun: { value: sunDirection } },
  }))
  sky.name = 'Coastal sky'
  sky.frustumCulled = false
  sky.renderOrder = 900

  const sun = new DirectionalLight(sunTint, 2.26)
  sun.castShadow = true
  const size = low ? 1024 : 1536
  const width = 56, height = 50
  sun.shadow.mapSize.set(size, size)
  Object.assign(sun.shadow.camera, {
    left: -width / 2, right: width / 2, top: height / 2, bottom: -height / 2, near: 5, far: 83,
  })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.radius = low ? 2.2 : 3.3
  sun.shadow.bias = -.00014
  sun.shadow.normalBias = .029
  sun.shadow.autoUpdate = false

  const bounce = new DirectionalLight(0xfff3df, .57)
  bounce.position.set(9, 4, 11)
  scene.add(sky, sun, sun.target, bounce, new HemisphereLight(0xd5eaff, 0x9daeba, 1.65))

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
      centre.set(x - 5, 1, z - 2)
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

