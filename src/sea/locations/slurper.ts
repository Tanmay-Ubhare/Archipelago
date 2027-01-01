import {
  BufferGeometry, CatmullRomCurve3, Color, DynamicDrawUsage, Float32BufferAttribute, Group,
  InstancedMesh, MathUtils, Mesh, MeshStandardMaterial, Object3D, SphereGeometry, TorusGeometry,
  TubeGeometry, Vector3, type BufferAttribute,
} from 'three'
import { landmarks, slurperVortex } from '../world/geography'
import type { Point } from '../terrain/geometry'

const tau = Math.PI * 2
const origin = landmarks.slurper.anchor
// The Slurper faces north, so its local X/Z axes both oppose world X/Z.
const tip = new Vector3(origin.x - slurperVortex.x, -.14, origin.z - slurperVortex.z)
const mouthPoint: Point = [-1.06, 5.8, 4.16]
const material = (color: number, roughness = .66) => new MeshStandardMaterial({ color, roughness })

function lump(parent: Group, shape: SphereGeometry, skin: MeshStandardMaterial, at: Point, size: Point) {
  const mesh = new Mesh(shape, skin)
  mesh.position.set(...at)
  mesh.scale.set(...size)
  mesh.castShadow = mesh.receiveShadow = true
  parent.add(mesh)
  return mesh
}

function torso() {
  const rows = [
    [.63, 4.07, 2.76], [.91, 4.77, 3.37], [1.63, 5.12, 3.82], [2.79, 5.05, 4.03],
    [4.07, 4.87, 4.15], [5.39, 4.55, 3.96], [6.64, 4.24, 3.74], [7.84, 3.88, 3.44],
    [8.91, 3.22, 2.97], [9.79, 2.49, 2.38], [10.39, 1.61, 1.63], [10.69, .61, .66],
  ]
  const count = 40
  const vertices: number[] = [], colors: number[] = [], indices: number[] = []
  const berry = new Color(0xc04376), cheek = new Color(0xfb6487), belly = new Color(0xff9351)
  const base = new Color(0xab425e), tint = new Color()
  function color(y: number, a: number) {
    const facing = MathUtils.smoothstep(Math.cos(a), -.25, 1)
    const warm = facing * (1 - MathUtils.smoothstep(y, 2.45, 6.3))
    tint.copy(berry).lerp(cheek, .15 + .62 * facing).lerp(belly, warm)
      .lerp(base, .46 * (1 - MathUtils.smoothstep(y, .65, 2.25)))
      .multiplyScalar(1 + .037 * Math.sin(a * 4 + y * .91) + .025 * Math.cos(a * 9 - y * .49))
    colors.push(tint.r, tint.g, tint.b)
  }
  rows.forEach(([y, w, d], row) => {
    for (let i = 0; i < count; i++) {
      const a = i * tau / count
      const swell = 1 + .044 * Math.cos(3 * a + y * .47) + .029 * Math.sin(7 * a - y * .39)
      vertices.push(w * Math.sin(a) * swell - .27 * MathUtils.smoothstep(y, 3, 10),
        y + .08 * Math.sin(a * 5 + y), d * Math.cos(a) * swell)
      color(y, a)
      if (row === 0) continue
      const c = row * count + i, next = row * count + (i + 1) % count
      indices.push(c - count, next - count, c, next - count, next, c)
    }
  })
  const crown = vertices.length / 3
  vertices.push(-.27, 10.77, .03)
  color(10.77, .7)
  for (let i = 0; i < count; i++) {
    indices.push(crown - count + i, crown - count + (i + 1) % count, crown)
  }
  const geometry = new BufferGeometry()
  geometry.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('color', new Float32BufferAttribute(colors, 3))
  geometry.setIndex(indices)
  geometry.computeVertexNormals()
  const body = new Mesh(geometry, new MeshStandardMaterial({ vertexColors: true, roughness: .68 }))
  body.castShadow = body.receiveShadow = true
  return body
}

function slurperEyes(body: Group, globe: SphereGeometry) {
  const pink = material(0xeb6484), socket = material(0x8e254f), white = material(0xffefca, .38)
  const iris = material(0x577d72, .37), black = material(0x182132, .33)
  const gleam = new MeshStandardMaterial({ color: 0xfff9ec, emissive: 0xfff9ec, emissiveIntensity: .22 })
  const eyeSet: { at: Point; scale: number; yaw: number; tilt: number }[] = [
    { at: [-2.73, 7.31, 2.96], scale: .90, yaw: -.43, tilt: -.05 },
    { at: [.06, 8.0, 3.51], scale: 1.26, yaw: .03, tilt: -.15 },
    { at: [2.78, 7.24, 2.79], scale: .93, yaw: .48, tilt: -.08 },
    { at: [-1.91, 9.61, 1.93], scale: .71, yaw: -.29, tilt: -.49 },
    { at: [1.51, 9.83, 1.89], scale: .79, yaw: .21, tilt: -.40 },
  ]
  return eyeSet.map(({ at, scale, yaw, tilt }) => {
    const eye = new Group()
    eye.position.set(...at)
    eye.scale.setScalar(scale)
    eye.rotation.set(tilt, yaw, 0)
    lump(eye, globe, pink, [0, 0, 0], [1.16, 1.12, .45])
    lump(eye, globe, socket, [0, 0, .19], [1.0, .96, .35])
    const lid = lump(eye, globe, pink, [0, 0, .27], [.98, .92, .32])
    const open = new Group()
    lump(open, globe, white, [0, 0, .28], [.89, .86, .52])
    const pupil = new Group()
    lump(pupil, globe, iris, [0, 0, 0], [.38, .40, .115])
    lump(pupil, globe, black, [0, 0, .085], [.252, .28, .071])
    lump(pupil, globe, gleam, [-.12, .14, .143], [.102, .107, .042])
    lump(pupil, globe, gleam, [.139, -.1, .14], [.047, .05, .026])
    open.add(pupil)
    eye.add(open)
    body.add(eye)
    return { open, pupil, lid }
  })
}

function limbs(body: Group, globe: SphereGeometry) {
  const deep = material(0xc7476b), rose = material(0xe85d81), toe = material(0xff956f)
  const tail = lump(body, globe, deep, [4.1, 1.4, -1.76], [2.28, .8, 1.21])
  tail.rotation.y = .22
  lump(body, globe, rose, [5.56, 1.12, -2.1], [1.18, .41, .72])
  return [-1, 1].map(side => {
    const foot = lump(body, globe, rose, [side * 3.12, 1.24, 2.74], [1.79, .95, 1.98])
    foot.rotation.y = side * .34
    for (let j = 0; j < 3; j++) {
      lump(body, globe, toe, [side * (2.39 + .56 * j), 1.21 - .055 * j, 4.23 - .23 * j], [.42, .22, .36])
    }
    const arm = new Group()
    arm.position.set(side * 3.93, 4.17, 2.23)
    const forearm = lump(arm, globe, deep, [-side * .25, -.09, .55], [.72, .67, 1.38])
    forearm.rotation.y = -side * .55
    const palm = lump(arm, globe, rose, [-side * .94, -.28, 1.48], [.94, .51, .63])
    palm.rotation.z = side * .34
    for (let j = 0; j < 3; j++) {
      const finger = lump(arm, globe, toe, [-side * (1.52 + .16 * Math.sin(j * 1.25)), -.12 - .26 * j, 1.83 - .13 * j],
        [.42, .16, .18])
      finger.rotation.z = side * (.17 - j * .31)
    }
    const thumb = lump(arm, globe, rose, [-side * 1.14, .22, 1.56], [.26, .37, .21])
    thumb.rotation.z = side * .56
    body.add(arm)
    return arm
  })
}

function straw() {
  const curve = new CatmullRomCurve3([
    new Vector3(...mouthPoint),
    ...[
      [-2.14, 6.07, 4.8], [-3.54, 6.65, 5.31], [-5.1, 7.32, 5.51],
      [-6.55, 7.35, 5.62], [-7.77, 7.0, 5.76], [-8.24, 6.04, 5.91],
      [-7.92, 5.21, 6.04], [-7.1, 5.11, 6.15], [-6.58, 5.78, 6.23],
      [-6.97, 6.46, 6.31], [-7.96, 6.52, 6.41], [-8.98, 5.97, 6.39],
      [-9.41, 5.1, 6.28], [-9.21, 4.28, 6.25], [-8.51, 3.98, 6.15],
      [-7.99, 4.41, 6.07], [-8.27, 5.01, 5.95], [-9.03, 5.07, 5.79],
      [-9.83, 4.51, 5.64], [-10.23, 3.39, 5.55], [-10.48, 1.68, 5.34],
    ].map(([x, y, z]) => new Vector3(x, y, z)),
    tip,
  ])
  const geometry = new TubeGeometry(curve, 160, .255, 12)
  const position = (geometry.attributes.position as BufferAttribute).setUsage(DynamicDrawUsage)
  const rest = new Float32Array(position.array)
  const along = geometry.attributes.uv
  const skin = material(0xffecd0, .43)
  skin.onBeforeCompile = shader => {
    shader.uniforms.strawStripe = { value: new Color(0xdd4d4e) }
    shader.vertexShader = 'varying vec2 strawUV;\n' + shader.vertexShader.replace('#include <uv_vertex>',
      '#include <uv_vertex>\nstrawUV = uv;')
    shader.fragmentShader = 'uniform vec3 strawStripe; varying vec2 strawUV;\n' +
      shader.fragmentShader.replace('#include <color_fragment>', `
        #include <color_fragment>
        float stripe = sin(6.2831853 * (strawUV.x * 24. - strawUV.y));
        diffuseColor.rgb = mix(diffuseColor.rgb, strawStripe, smoothstep(-.11,.11,stripe));
      `)
  }
  const mesh = new Mesh(geometry, skin)
  mesh.castShadow = mesh.receiveShadow = true
  mesh.name = 'Looped straw'
  // Deform the existing buffer; the UV stripes stay wrapped around each loop.
  const weights = Array.from({ length: position.count }, (_, i) => {
    const u = along.getX(i)
    return [1 - MathUtils.smoothstep(u, 0, .42), MathUtils.smoothstep(u, .74, 1), Math.sin(Math.PI * u)]
  })
  return {
    mesh,
    update(mouthDelta: Vector3, waterline: number, flex: number) {
      for (let i = 0; i < position.count; i++) {
        const [start, end, bend] = weights[i], j = i * 3
        position.setXYZ(i, rest[j] + start * mouthDelta.x, rest[j + 1] + start * mouthDelta.y + end * waterline + bend * flex,
          rest[j + 2] + start * mouthDelta.z + .65 * bend * flex)
      }
      position.needsUpdate = true
    },
  }
}

function spray() {
  const drops = new InstancedMesh(new SphereGeometry(1, 8, 5), material(0xbffef3, .31), 16)
  const dummy = new Object3D()
  drops.name = 'Vortex spray'
  drops.userData.ignoreCamera = true
  drops.frustumCulled = false
  drops.instanceMatrix.setUsage(DynamicDrawUsage)
  return {
    drops,
    update(time: number, sip: number, heightAt: (x: number, z: number) => number) {
      for (let i = 0; i < drops.count; i++) {
        const age = (time * (.64 + .09 * (i % 3)) + i * .618) % 1
        const a = i * 2.4 + time * 1.46 - age * 1.18
        const distance = .28 + (.49 + .13 * (i % 6)) * age
        const x = Math.cos(a) * distance, z = Math.sin(a) * distance
        const surface = heightAt(slurperVortex.x - x, slurperVortex.z - z)
        const arc = 4 * age * (1 - age), loft = (.27 + .12 * (i % 4)) * (1 + sip * .83)
        dummy.position.set(tip.x + x, surface + arc * loft, tip.z + z)
        dummy.rotation.set(z * .63, 0, -x * .68)
        const size = (.065 + .021 * (i % 4)) * arc
        dummy.scale.set(size, size * (1.25 + age * .67), size)
        dummy.updateMatrix()
        drops.setMatrixAt(i, dummy.matrix)
      }
      drops.instanceMatrix.needsUpdate = true
    },
  }
}

export function addSlurper(site: Group) {
  const body = new Group()
  body.name = 'Breathing Slurper'
  const globe = new SphereGeometry(1, 20, 14)
  body.add(torso())
  const arms = limbs(body, globe)
  const eyes = slurperEyes(body, globe)
  const lip = new Group()
  lip.position.set(...mouthPoint)
  lip.rotation.z = -.18
  lump(lip, globe, material(0x791e45), [0, 0, -.05], [.62, .52, .34])
  const rim = new Mesh(new TorusGeometry(.58, .15, 10, 28), material(0xf1808f))
  rim.scale.y = .82
  rim.castShadow = true
  lip.add(rim)
  body.add(lip)
  const blush = material(0xf7746a)
  const cheeks = [
    lump(body, globe, blush, [-2.71, 5.34, 3.21], [1.11, .84, .85]),
    lump(body, globe, blush, [2.02, 5.39, 3.58], [1.48, .98, .86]),
  ]
  const gold = material(0xffb75f), freckles = material(0xff8b6b)
  for (const [x, y, z, r] of [
    [-4.15, 4.66, 2.24, .23], [-4.33, 3.93, 1.91, .14], [-3.65, 3.44, 3.12, .21],
    [-2.08, 2.31, 3.78, .16], [-1.68, 2.89, 3.88, .11], [.39, 3.81, 4.12, .14],
    [.97, 3.57, 4.10, .27], [1.47, 3.16, 3.88, .16], [3.59, 3.23, 2.84, .24],
    [3.94, 2.69, 2.31, .12], [4.44, 5.53, 1.33, .18], [3.88, 6.46, 2.1, .18],
    [-3.62, 8.1, 1.35, .16], [-3.14, 8.74, 1.21, .13], [.57, 9.56, 2.34, .15],
  ]) {
    lump(body, globe, r >= .16 ? gold : freckles, [x, y, z], [r, r * .94, r * .48])
  }
  const tube = straw(), splash = spray()
  site.add(body, tube.mesh, splash.drops)
  const restMouth = new Vector3(...mouthPoint), shift = new Vector3()
  const neutralWater = () => -slurperVortex.depth
  function update(time: number, heightAt: (x: number, z: number) => number = neutralWater,
      player?: { x: number; z: number }) {
    if (player && Math.hypot(player.x - origin.x, player.z - origin.z) > 100) return
    const breath = Math.sin(time * 1.72)
    const sip = Math.pow(.5 + .5 * Math.sin(time * 1.42 - .85), 5)
    body.scale.set(1 + .024 * breath + .032 * sip, 1 - .017 * breath - .021 * sip, 1 + .016 * breath + .035 * sip)
    body.rotation.z = .018 * Math.sin(time * 1.35) - .018 * sip
    body.rotation.x = .011 * breath + .023 * sip
    body.updateMatrix()
    lip.scale.set(1 - .16 * sip, 1 - .12 * sip, 1)
    cheeks[0].scale.z = .85 + .24 * sip
    cheeks[1].scale.z = .86 + .30 * sip
    arms.forEach((arm, i) => {
      arm.rotation.z = (i ? -1 : 1) * (.04 * breath + .21 * sip)
      arm.rotation.y = .069 * Math.sin(time * 1.04 + i * 1.36)
    })
    eyes.forEach(({ open, pupil, lid }, i) => {
      const cycle = 4.6 + .46 * i
      const blink = 1 - MathUtils.smoothstep(Math.abs((time + .22 * i) % cycle - 2.9), .018, .145)
      open.scale.y = 1 - .94 * blink
      lid.visible = blink > .015
      lid.scale.y = .92 * blink
      const track = player ? MathUtils.clamp((origin.x - player.x) / 30, -.23, .23) : -.105
      const x = track + .075 * Math.sin(time * 1.09 + i * 1.48), y = -.075 + .105 * Math.cos(time * .74 + i * .92)
      pupil.position.set(x, y, .775 - .18 * Math.hypot(x, y))
      pupil.rotation.y = .34 * x
    })
    shift.copy(restMouth).applyMatrix4(body.matrix).sub(restMouth)
    tube.update(shift, heightAt(slurperVortex.x, slurperVortex.z), .14 * breath + .19 * sip)
    splash.update(time, sip, heightAt)
  }
  update(0)
  return update
}
