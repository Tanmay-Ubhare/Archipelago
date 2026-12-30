import {
  HalfFloatType, LinearFilter, Mesh, NoColorSpace, OrthographicCamera, PlaneGeometry,
  Scene, ShaderMaterial, UnsignedByteType, Vector2, WebGLRenderer, WebGLRenderTarget, type Camera,
} from 'three'

const sunlightVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`

const sunlightFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 texelSize;
varying vec2 vUv;

void main() {
  vec3 color = texture2D(tDiffuse, vUv).rgb;
  // Soft spill just outside a bright shoreline. Retain the original edge
  // and the small silhouettes of leaves and deck planks at every depth.
  vec3 glow = vec3(0.);
  for (int i = 0; i < 12; i++) {
    float a = float(i) * 2.39996;
    vec2 offset = vec2(cos(a),sin(a)) * (1.5 + float(i) * .72);
    vec3 light = texture2D(tDiffuse, vUv + offset * texelSize).rgb;
    glow += max(light - .72, 0.);
  }
  color += glow * .019;
  // A light film of sea haze lifts the deepest shadows.
  gl_FragColor = vec4(color * .97 + vec3(.012, .016, .026), 1.);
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
    samples: low ? 2 : 4,
  })
  const texelSize = new Vector2(1, 1)
  const material = new ShaderMaterial({
    vertexShader: sunlightVertex,
    fragmentShader: sunlightFragment,
    depthTest: false,
    depthWrite: false,
    uniforms: {
      tDiffuse: { value: target.texture },
      texelSize: { value: texelSize },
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
      texelSize.set(pixelRatio / w, pixelRatio / h)
    },
    render(scene: Scene, camera: Camera) {
      renderer.setRenderTarget(target)
      renderer.render(scene, camera)
      const { calls, triangles } = renderer.info.render
      renderer.setRenderTarget(null)
      renderer.render(postScene, postCamera)
      return { calls, triangles }
    },
    dispose() {
      target.dispose()
      quad.geometry.dispose()
      material.dispose()
    },
  }
}
