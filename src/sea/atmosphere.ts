import {
  BufferAttribute, BufferGeometry, Color, DoubleSide, DynamicDrawUsage, Euler, HalfFloatType,
  InstancedMesh, LinearFilter, Matrix4, Mesh, MeshStandardMaterial, NoColorSpace, OrthographicCamera,
  PlaneGeometry, Quaternion, Scene, ShaderMaterial, UnsignedByteType, Vector2, Vector3,
  WebGLRenderer, WebGLRenderTarget, type Camera,
} from 'three'
import { coastWind } from './coastWind'
import { randomSequence } from './geometry'

const leafPalette = [0x7a0c28, 0xf47a78, 0xd9a525, 0xe87a35]

function leafGeometry() {
  // Small tapered 4-vertex leaf card with a natural camber.
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new BufferAttribute(new Float32Array([
    0, 0, .095,
    .055, .01, 0,
    0, 0, -.095,
    -.055, .01, 0,
  ]), 3))
  geometry.setIndex([0, 1, 2, 0, 2, 3])
  geometry.computeVertexNormals()
  return geometry
}

export function createDriftingLeaves(low: boolean) {
  const count = low ? 18 : 30
  const mesh = new InstancedMesh(
    leafGeometry(),
    new MeshStandardMaterial({ roughness: .72, side: DoubleSide }),
    count,
  )
  mesh.name = 'Drifting autumn leaves'
  mesh.frustumCulled = false
  mesh.instanceMatrix.setUsage(DynamicDrawUsage)

  const rand = randomSequence(91042)
  const color = new Color()
  const leaves = Array.from({ length: count }, (_, i) => {
    color.setHex(leafPalette[i % leafPalette.length])
    mesh.setColorAt(i, color)
    return {
      x: (rand() - .5) * 34,
      y: 1 + rand() * 8.5,
      z: (rand() - .5) * 34,
      speed: .48 + rand() * .42,
      fall: .14 + rand() * .16,
      phase: rand() * Math.PI * 2,
      spin: (.8 + rand() * 1.4) * (rand() < .5 ? -1 : 1),
      scale: .75 + rand() * .55,
    }
  })
  if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true

  const matrix = new Matrix4()
  const pos = new Vector3()
  const rot = new Euler()
  const quat = new Quaternion()
  const scl = new Vector3()
  const span = 34
  const wrap = (v: number, center: number) =>
    center + ((((v - center + span * .5) % span) + span) % span) - span * .5

  return {
    mesh,
    update(focusX: number, focusZ: number, time: number, dt: number, reduced: boolean) {
      const step = reduced ? 0 : dt
      for (let i = 0; i < count; i++) {
        const leaf = leaves[i]
        leaf.x = wrap(leaf.x + coastWind.x * leaf.speed * step, focusX)
        leaf.z = wrap(leaf.z + coastWind.z * leaf.speed * step, focusZ)
        leaf.y -= leaf.fall * step
        if (leaf.y < .45) leaf.y += 8.6
        const swayX = Math.sin(time * 1.4 + leaf.phase) * .35
        const swayZ = Math.cos(time * 1.15 + leaf.phase) * .35
        pos.set(leaf.x + swayX, leaf.y + Math.sin(time * 1.9 + leaf.phase) * .18, leaf.z + swayZ)
        rot.set(
          Math.sin(time * 2.1 + leaf.phase) * .65,
          time * leaf.spin + leaf.phase,
          Math.cos(time * 1.7 + leaf.phase) * .55,
        )
        quat.setFromEuler(rot)
        scl.setScalar(leaf.scale)
        matrix.compose(pos, quat, scl)
        mesh.setMatrixAt(i, matrix)
      }
      mesh.instanceMatrix.needsUpdate = true
    },
  }
}

const tiltShiftVertex = /* glsl */ `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = vec4(position.xy, 0., 1.);
}
`

const tiltShiftFragment = /* glsl */ `
uniform sampler2D tDiffuse;
uniform vec2 texelSize;
varying vec2 vUv;

void main() {
  // Keep the boat, jetty and mid-harbour crisp; soften only top/bottom bands.
  float band = abs(vUv.y - .46);
  float blur = smoothstep(.23, .54, band);
  vec4 center = texture2D(tDiffuse, vUv);
  if (blur < .01) {
    gl_FragColor = center;
  } else {
    float r = blur * 2.35;
    vec3 sum = center.rgb * .22;
    const float w = .78 / 8.;
    sum += texture2D(tDiffuse, vUv + vec2( 1.00,  .00) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2(-1.00,  .00) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2(  .00,  1.00) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2(  .00, -1.00) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2(  .71,  .71) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2( -.71,  .71) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2(  .71, -.71) * r * texelSize).rgb * w;
    sum += texture2D(tDiffuse, vUv + vec2( -.71, -.71) * r * texelSize).rgb * w;
    gl_FragColor = vec4(sum, center.a);
  }
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export function createTiltShift(renderer: WebGLRenderer, low: boolean) {
  const hdr = renderer.extensions.has('EXT_color_buffer_half_float') ||
    renderer.extensions.has('EXT_color_buffer_float')
  const target = new WebGLRenderTarget(1, 1, {
    type: hdr ? HalfFloatType : UnsignedByteType,
    colorSpace: NoColorSpace,
    minFilter: LinearFilter,
    magFilter: LinearFilter,
    samples: 0,
  })
  const texelSize = new Vector2(1, 1)
  const material = new ShaderMaterial({
    vertexShader: tiltShiftVertex,
    fragmentShader: tiltShiftFragment,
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
