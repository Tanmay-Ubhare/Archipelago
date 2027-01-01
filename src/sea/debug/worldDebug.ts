import { BufferGeometry, DynamicDrawUsage, Float32BufferAttribute, LineBasicMaterial, LineSegments, OrthographicCamera, type Scene } from 'three'
import { hull, limits, type Boundaries } from '../navigation/collisions'
import type { Pose } from '../navigation/simulation'
import { channel, destinations, world } from '../world/world'
import { sign } from '../world/markers'
import { clearLeg, geographicRoutes, passages } from '../navigation/routes'
import { explorationSites, landmarks } from '../world/geography'

// Near-parallel projection for aligning shore contours. The reference lives
// only in a dev-page overlay, never in the WebGL scene or production bundle.
export function createLayoutView(scene:Scene,signal:AbortSignal){
  const camera=new OrthographicCamera(-1,1,1,-1,1,950)
  const tilt=40*Math.PI/180
  camera.position.set(-21,440*Math.sin(tilt),-73+440*Math.cos(tilt))
  camera.lookAt(-21,0,-73)
  const labels=([
    ['Home Harbour',-20,-12],['Shipyard',-66,-53],['Project Island',0,-95],
    ['Port Authority',52,-126],['Observatory',108,-103],['Lighthouse',110,8],
    ...Object.entries(landmarks).filter(([key])=>key!=='falls').map(([key,{name,anchor}])=>
      [name,anchor.x+(key==='race'?13:0),anchor.z-(key==='fire'?16:key==='race'?19:11)] as const),
  ] as const).map(([name,x,z])=>{
    const sprite=sign(name,signal,'#153c42',false)
    sprite.position.set(x,10,z)
    sprite.scale.set(31,8.72,1)
    sprite.visible=false
    scene.add(sprite)
    return sprite
  })
  window.addEventListener('keydown',e=>{
    if(e.code==='KeyL'&&!e.repeat)for(const label of labels)label.visible=!label.visible
  },{signal})
  const overlay=new Image()
  overlay.alt=''
  overlay.style.cssText='position:fixed;inset:0;margin:auto;pointer-events:none;z-index:1000;opacity:.42'
  function toggle(){
    if(overlay.isConnected)return overlay.remove()
    overlay.src=new URL('../../../design/locations/map.png',import.meta.url).href
    // The sea is a modal dialog in the top layer.
    ;(document.querySelector('#sea')??document.body).append(overlay)
  }
  if(new URLSearchParams(location.search).has('overlay'))toggle()
  window.addEventListener('keydown',e=>{if(e.code==='KeyO'&&!e.repeat)toggle()},{signal})
  signal.addEventListener('abort',()=>overlay.remove(),{once:true})
  return {camera,resize(width:number,height:number){
    if(!width||!height)return
    const w=Math.min(width,height*16/9)
    overlay.style.width=w+'px'
    overlay.style.height=w*9/16+'px'
    camera.right=179*width/w
    camera.left=-camera.right
    camera.top=179*height/w
    camera.bottom=-camera.top
    camera.updateProjectionMatrix()
  }}
}

export function createWorldSurvey(bounds: Boundaries) {
  let [west, north, east, south]: number[] = [...limits]
  for (const { x, z, dx, dz, radius } of bounds.footprints) {
    west = Math.min(west, x - radius, x + dx - radius)
    north = Math.min(north, z - radius, z + dz - radius)
    east = Math.max(east, x + radius, x + dx + radius)
    south = Math.max(south, z + radius, z + dz + radius)
  }
  const camera = new OrthographicCamera(-1, 1, 1, -1, .1, 450)
  camera.position.set((west + east) / 2, 34, (north + south) / 2)
  camera.up.set(0, 0, -1)
  camera.lookAt(camera.position.x, 0, camera.position.z)

  return {
    camera,
    resize(width: number, height: number) {
      if (!width || !height) return
      const aspect = width / height
      const halfHeight = Math.max((south - north) / 2 + 16, ((east - west) / 2 + 12) / aspect)
      camera.top = halfHeight
      camera.bottom = -halfHeight
      camera.left = -halfHeight * aspect
      camera.right = halfHeight * aspect
      camera.updateProjectionMatrix()
    },
  }
}

export function addSurveyRoutes(scene: Scene, bounds: Boundaries, signal: AbortSignal) {
  const clear: number[] = []
  const circuit: number[] = []
  const blocked: number[] = []
  const results = [...passages, ...geographicRoutes].flatMap(({ id, points }) => points.slice(1).map((end, index) => {
    const start = points[index]
    const outbound = clearLeg(start, end, bounds)
    const inbound = clearLeg(end, start, bounds)
    const positions = outbound && inbound ? id === 'race' ? circuit : clear : blocked
    positions.push(start.x, .17, start.z, end.x, .17, end.z)
    return { route: id, leg: index + 1, metres: Math.hypot(end.x - start.x, end.z - start.z).toFixed(1), outbound, inbound }
  }))
  console.table(results)
  for (const [positions, color] of [[clear, 0x0cfcc0], [circuit, 0xffe073], [blocked, 0xff340a]] as const) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    const material = new LineBasicMaterial({ color, depthTest: false, depthWrite: false, fog: false, transparent: true })
    const lines = new LineSegments(geometry, material)
    lines.name = 'Survey route hull sweep'
    lines.renderOrder = 9
    scene.add(lines)
    signal.addEventListener('abort', () => {
      lines.removeFromParent()
      geometry.dispose()
      material.dispose()
    }, { once: true })
  }

}

// DEV only. X-ray outlines use the actual resolved shoreline, rock, post and pier edges.
export function addWorldDebug(scene: Scene, bounds: Boundaries, signal: AbortSignal, survey = false) {
  const batches = new Map<number, number[]>()
  function line(color: number, x: number, z: number, endX: number, endZ: number) {
    if (!batches.has(color)) batches.set(color, [])
    batches.get(color)!.push(x, .16, z, endX, .16, endZ)
  }
  function ring(color: number, x: number, z: number, radius: number) {
    const count = radius < 3 ? 16 : 72
    let a = x + radius, b = z
    for (let i = 1; i <= count; i++) {
      const angle = i * 2 * Math.PI / count
      const c = x + radius * Math.cos(angle), d = z + radius * Math.sin(angle)
      line(color, a, b, c, d)
      a = c
      b = d
    }
  }
  function arrow(color: number, x: number, z: number, dx: number, dz: number, length: number) {
    const a = x + dx * length, b = z + dz * length
    line(color, x, z, a, b)
    for (const s of [-.55,.55]) line(color, a, b, a - dx + s * dz, b - dz - s * dx)
  }
  for (const edge of bounds.footprints) {
    const { x, z, dx, dz, radius } = edge
    if (!edge.length2) ring(0xff374f, x, z, radius)
    else {
      const margin = radius / Math.sqrt(edge.length2)
      line(0xff374f, x + margin*dz, z - margin*dx, x + dx + margin*dz, z + dz - margin*dx)
      if (margin) line(0xff374f, x - margin*dz, z + margin*dx, x + dx - margin*dz, z + dz + margin*dx)
    }
  }
  for (const x of [-channel.halfWidth, 0, channel.halfWidth]) {
    line(0xffffff, x, world.home.dock.z, x, world.projects.dock.z)
  }
  const [west, north, east, south] = limits
  for (const x of [west, east]) line(0xff60df, x, north, x, south)
  for (const z of [north, south]) line(0xff60df, west, z, east, z)
  if (survey) for (const {name,anchor} of Object.values(explorationSites)) {
    const label = sign(name, signal, '#24585a', false)
    label.position.set(anchor.x, .9, anchor.z)
    label.scale.set(25, 7, 1)
    label.renderOrder = 8
    scene.add(label)
  }
  for (const d of destinations) {
    const { dock, approach, spawn, direction } = d
    const label = sign(d.id + (d.enabled ? '' : ' (off)'), signal, '#532058', false)
    label.position.set(dock.x + 2.5, .7, dock.z)
    label.material.sizeAttenuation = false
    if (survey) {
      label.position.set(dock.x, .7, dock.z + 7)
      label.scale.set(21, 5.9, 1)
    } else label.scale.set(.25, .07, 1)
    label.renderOrder = 6
    scene.add(label)
    if (!d.enabled) continue
    ring(0xffdc46, dock.x, dock.z, d.interactionRadius)
    ring(0xff8536, dock.x, dock.z, d.exitRadius)
    ring(0x67faff, approach.x, approach.z, d.clearance)
    arrow(0x67faff, approach.x, approach.z, direction.x, direction.z, 3.5)
    ring(0x67ff79, spawn.x, spawn.z, .85)
    arrow(0x67ff79, spawn.x, spawn.z, Math.sin(spawn.yaw), -Math.cos(spawn.yaw), 4)
  }
  function drawLines(color: number, positions: number[], name: string) {
    const geometry = new BufferGeometry()
    geometry.setAttribute('position', new Float32BufferAttribute(positions, 3))
    const lines = new LineSegments(geometry, new LineBasicMaterial({
      color, depthTest: false, depthWrite: false, transparent: true, opacity: .88, fog: false,
    }))
    lines.name = name
    lines.renderOrder = 5
    scene.add(lines)
    signal.addEventListener('abort', () => {
      lines.removeFromParent()
      lines.material.dispose()
      geometry.dispose()
    }, { once: true })
    return lines
  }
  for (const [color, positions] of batches) drawLines(color, positions, 'Dock planning overlay')

  const tint = 0x8effe8
  for (const [forward, right, radius] of hull) ring(tint, right, -forward, radius)
  const body = drawLines(tint, batches.get(tint)!, 'Launch collision circles')
  body.renderOrder = 7
  const normals = drawLines(0xfffd42, new Array(bounds.contacts.length * 5 * 6).fill(0), 'Contact normals')
  normals.frustumCulled = false
  normals.renderOrder = 8
  const points = normals.geometry.getAttribute('position') as Float32BufferAttribute
  points.setUsage(DynamicDrawUsage)
  return (pose: Pose) => {
    body.position.set(pose.x, 0, pose.z)
    body.rotation.y = -pose.yaw
    let count = 0
    for (let i = 0; i < bounds.contactCount; i++) {
      const { x, z, nx, nz } = bounds.contacts[i]
      const a = x + nx * 1.7, b = z + nz * 1.7
      points.setXYZ(count++, x, .17, z)
      points.setXYZ(count++, a, .17, b)
      for (let s = -1; s <= 1; s += 2) {
        points.setXYZ(count++, x - .18, .17, z + s * .18)
        points.setXYZ(count++, x + .18, .17, z - s * .18)
        points.setXYZ(count++, a, .17, b)
        points.setXYZ(count++, a - .4 * nx + .2 * s * nz, .17, b - .4 * nz - .2 * s * nx)
      }
    }
    normals.geometry.setDrawRange(0, count)
    if (count) points.needsUpdate = true
  }
}
