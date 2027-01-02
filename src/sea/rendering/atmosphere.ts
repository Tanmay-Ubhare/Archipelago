import {
  DepthTexture, HalfFloatType, LinearFilter, LinearMipmapLinearFilter, Matrix4, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderer, WebGLRenderTarget, type Camera, type Object3D,
} from 'three'

const sunlightVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`

// Extract highlights in linear light before display compression. A mip
// pyramid supplies the two bloom radii without blurring the actual scene.
const highlightFragment = /* glsl */ `
uniform sampler2D tDiffuse;
varying vec2 vUv;
void main() {
  vec3 rgb = texture2D(tDiffuse, vUv).rgb;
  float brightness = dot(rgb, vec3(.2126,.7152,.0722));
  gl_FragColor = vec4(min(rgb, vec3(2.)) * smoothstep(.72,1.24,brightness), 1.);
}
`

const sunlightFragment = /* glsl */ `
uniform sampler2D tDiffuse, tDepth, tGlow;
uniform vec2 pixel;
uniform mat4 inverseProjection;
uniform float bloomLevel;
varying vec2 vUv;

// Reconstruct view space with the active lens, including the off-centre
// framing of the follow camera and the different dock exhibit cameras.
vec3 viewPoint(vec2 uv) {
  float z = texture2D(tDepth, uv).x;
  vec4 p = inverseProjection * vec4(vec3(uv,z) * 2. - 1., 1.);
  return p.xyz / p.w;
}

vec3 tangent(vec3 centre, vec2 offset) {
  vec3 a = viewPoint(vUv + offset) - centre;
  vec3 b = centre - viewPoint(vUv - offset);
  return abs(a.z) < abs(b.z) ? a : b;
}

float occlusion() {
  vec3 p = viewPoint(vUv);
  if (p.z < -120.) return 0.;
  vec3 dx = tangent(p, vec2(pixel.x,0.));
  vec3 dy = tangent(p, vec2(0.,pixel.y));
  vec3 n = cross(dx,dy);
  n *= inversesqrt(max(dot(n,n),1.e-16));
  float metresPerPixel = -2. * p.z * inverseProjection[1][1] * pixel.y;
  float radius = clamp(.94 / metresPerPixel, 3., 28.);
  float amount = 0.;
  for (int i = 0; i < SAMPLES_AO; ++i) {
    float a = float(i) * 2.399963;
    float t = (float(i)+.5) / float(SAMPLES_AO);
    vec2 offset = round(vec2(cos(a),sin(a)) * (1. + radius * t));
    vec2 uv = clamp(vUv + pixel * offset, .5 * pixel, 1. - .5 * pixel);
    vec3 delta = viewPoint(uv) - p;
    float d2 = dot(delta,delta);
    float facing = dot(n,delta) * inversesqrt(max(.000001,d2));
    amount += max(0.,facing - .085) * (1. - smoothstep(.04,1.44,d2));
  }
  return min(.44, 2.35 * amount / float(SAMPLES_AO)) * (1. - smoothstep(76.,120.,-p.z));
}

vec3 bloom(float level) {
  vec2 d = pixel * exp2(level);
  return .25 * (textureLod(tGlow,vUv+d,level).rgb + textureLod(tGlow,vUv-d,level).rgb
    + textureLod(tGlow,vUv+vec2(d.x,-d.y),level).rgb + textureLod(tGlow,vUv+vec2(-d.x,d.y),level).rgb);
}

// The sun's filtered shadow map rotates its samples per pixel. Average
// small variations on bright surfaces, rejecting high-contrast edges.
vec3 smoothSunlight(vec3 centre) {
  vec3 correction = vec3(0.);
  for (int i = 0; i < 4; i++) {
    vec2 offset = vec2(i < 2 ? -.8 : .8, i % 2 == 0 ? -.8 : .8);
    vec3 delta = texture2D(tDiffuse, vUv + pixel * offset).rgb - centre;
    correction += delta * (1. - smoothstep(.014,.096,dot(delta,delta)));
  }
  return centre + correction * (.17 * smoothstep(.12,.5,centre.g));
}

void main() {
  vec3 color = smoothSunlight(texture2D(tDiffuse, vUv).rgb);
  color *= 1. - vec3(1.,.93,.82) * occlusion();
  vec3 spill = .092 * bloom(bloomLevel) + .062 * bloom(bloomLevel + 1.65);
  color += spill * vec3(1.,.94,.83);
  // Round off the brightest sand and foam while preserving water hues.
  vec3 excess = max(color - .76,0.);
  color = min(color,vec3(.76)) + excess / (1. + 3.2 * excess);
  gl_FragColor = vec4(color + vec3(.006,.009,.016), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function createSunlightPass(renderer: WebGLRenderer, low: boolean) {
  const hdr = renderer.extensions.has('EXT_color_buffer_half_float') ||
    renderer.extensions.has('EXT_color_buffer_float')
  const target = new WebGLRenderTarget(1, 1, {
    type: hdr ? HalfFloatType : UnsignedByteType,
    colorSpace: NoColorSpace,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    depthTexture: new DepthTexture(1, 1),
    samples: low ? 2 : 4,
  })
  const glow = new WebGLRenderTarget(1, 1, {
    type: target.texture.type, depthBuffer: false,
    generateMipmaps: true, minFilter: LinearMipmapLinearFilter,
  })
  const highlights = new ShaderMaterial({
    vertexShader: sunlightVertex, fragmentShader: highlightFragment,
    depthTest: false, depthWrite: false,
    uniforms: { tDiffuse: { value: target.texture } },
  })
  const pixel = new Vector2(1, 1)
  const inverseProjection = new Matrix4()
  const material = new ShaderMaterial({
    vertexShader: sunlightVertex,
    fragmentShader: sunlightFragment,
    defines: { SAMPLES_AO: low ? 8 : 16 },
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: target.texture },
      tDepth: { value: target.depthTexture },
      tGlow: { value: glow.texture },
      bloomLevel: { value: 2 },
      inverseProjection: { value: inverseProjection },
      pixel: { value: pixel },
    },
  })
  const quad = new Mesh(new PlaneGeometry(2, 2), material)
  const postScene = new Scene()
  postScene.add(quad)
  const postCamera = new OrthographicCamera(-1, 1, 1, -1, 0, 1)

  return {
    resize(width: number, height: number, pixelRatio: number) {
      const w = Math.max(1, Math.floor(width * pixelRatio))
      const h = Math.max(1, Math.floor(height * pixelRatio))
      target.setSize(w, h)
      glow.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
      pixel.set(1 / w, 1 / h)
      material.uniforms.bloomLevel.value = 2 + Math.log2(pixelRatio)
    },
    render(scene: Scene, camera: Camera, warmup?: Object3D[]) {
      renderer.setRenderTarget(target)
      // Compile initially hidden effects against the same output format and
      // lighting as the world. They can finish linking before the first throttle.
      if (warmup) for (const effect of warmup) renderer.compile(effect, camera, scene)
      renderer.render(scene, camera)
      const { calls, triangles } = renderer.info.render
      inverseProjection.copy(camera.projectionMatrixInverse)
      quad.material = highlights
      renderer.setRenderTarget(glow)
      renderer.render(postScene, postCamera)
      quad.material = material
      renderer.setRenderTarget(null)
      renderer.render(postScene, postCamera)
      return { calls, triangles }
    },
    dispose() {
      target.dispose()
      glow.dispose()
      highlights.dispose()
      quad.geometry.dispose()
      material.dispose()
    },
  }
}
