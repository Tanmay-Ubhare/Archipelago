import {
  BoxGeometry, CanvasTexture, Color, Group, Mesh, MeshStandardMaterial, PlaneGeometry,
  SRGBColorSpace, type Scene,
} from 'three'
import { Geometry } from '../terrain/geometry'
import type { Pose } from '../navigation/simulation'
import { destinations, type Destination, type DestinationId } from './world'

const timber = 0x6b442b
const brass = 0xd69a4b
const darkGreen = '#143b2e'
const cream = '#fff4d8'
const warmAccent = '#ffd37a'

function paintTexture(width: number, height: number, draw: (ctx: CanvasRenderingContext2D) => void,
    disposables: CanvasTexture[]) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  draw(canvas.getContext('2d')!)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  disposables.push(texture)
  return texture
}

function addBoardFace(parent: Group, width: number, height: number, texture: CanvasTexture,
    emissiveHex = 0xffe09c, y = 0, z = .06, pitch = 0) {
  const material = new MeshStandardMaterial({
    map: texture,
    roughness: .65,
    emissive: new Color(emissiveHex),
    emissiveMap: texture,
    emissiveIntensity: .08,
  })
  const face = new Mesh(new PlaneGeometry(width, height), material)
  face.position.set(0, y, z)
  face.rotation.x = pitch
  parent.add(face)
  return { face, material }
}

const dockSignTitle: Partial<Record<DestinationId, string>> = {
  home: 'EXPLORE HARBOUR',
  projects: 'VIEW PROJECTS',
  technology: 'BROWSE SKILLS',
  experience: 'EXPERIENCE',
  'open-source': 'OPEN SOURCE',
  lighthouse: 'CONTACT',
}

const deckHeights: Record<DestinationId, number> = {
  home: .96,
  projects: 1.48,
  technology: 1.37,
  experience: 1.38,
  'open-source': 1.39,
  lighthouse: 1.37,
  secret: 1.3,
}

export type DockSign = {
  dock: Destination
  group: Group
  update: (near: boolean, hover: number, time: number, dt: number, reduced: boolean) => void
}

function approachScale(group: Group, near: boolean, hover: number, dt: number, reduced: boolean) {
  const target = near || hover ? 1.13 : 1
  const next = reduced ? target : group.scale.x + (target - group.scale.x) * (1 - Math.exp(-8 * dt))
  group.scale.setScalar(next)
}

export function createDockProps(scene: Scene, signal: AbortSignal) {
  const textures: CanvasTexture[] = []
  signal.addEventListener('abort', () => {
    for (const tex of textures) tex.dispose()
  }, { once: true })

  // 1. Larger Explore harbour wooden signboards (cream on dark green, angled to camera).
  const signs: DockSign[] = []
  for (const dock of destinations) {
    if (!dock.enabled || dock.id === 'secret') continue
    const label = dockSignTitle[dock.id] ?? ('EXPLORE ' + dock.name.toUpperCase())
    const group = new Group()
    group.name = 'Explore signboard · ' + dock.name
    // Keep the physical boards clear of the pavilion roof and the signal
    // mast from above, including when the launch faces out of the berth.
    const { x, z } = dock.id === 'home' ? { x: -4.75, z: 1.5 }
      : dock.marker
    const y = deckHeights[dock.id]
    group.position.set(x, y, z)
    // Present the Home sign to the arriving camera.
    group.rotation.y = dock.id === 'home'
      ? Math.atan2(32 - x, -32 - z)
      : Math.atan2(dock.approach.x - x, dock.approach.z - z)

    const pitch = -.42
    const frame = new Geometry()
    frame.post([-.94, -.06, -.12], [-.94, 1.88, -.12], .07, timber)
    frame.post([.94, -.06, -.12], [.94, 1.88, -.12], .07, timber)
    frame.beveledBox([0, 1.48, 0], [2.26, 1.08, .10], timber, [pitch, 0, 0])
    frame.beveledBox([0, 1.98, -.12], [.26, .12, .26], brass)
    const lanternMesh = frame.build('Signboard frame', true, .75)
    const bulbMat = new MeshStandardMaterial({
      color: 0xffd07a, emissive: new Color(0xffa63b), emissiveIntensity: .18, roughness: .4,
    })
    const bulb = new Mesh(new BoxGeometry(.18, .18, .18), bulbMat)
    bulb.position.set(0, 2.1, -.12)

    const tex = paintTexture(640, 320, ctx => {
      ctx.fillStyle = darkGreen
      ctx.fillRect(0, 0, 640, 320)
      ctx.strokeStyle = cream
      ctx.lineWidth = 12
      ctx.strokeRect(14, 14, 612, 292)
      ctx.fillStyle = cream
      ctx.font = 'bold 58px Georgia, serif'
      ctx.textAlign = 'center'
      ctx.textBaseline = 'middle'
      ctx.fillText(label, 320, 118, 570)
      ctx.fillStyle = warmAccent
      ctx.font = 'bold 42px "Segoe UI", sans-serif'
      ctx.fillText('PRESS E OR TAP', 320, 222, 540)
    }, textures)

    const front = addBoardFace(group, 2.12, .96, tex, 0xffd384, 1.48, .056, pitch)
    const back = addBoardFace(group, 2.12, .96, tex, 0xffd384, 1.48, -.056, -pitch)
    back.face.rotation.y = Math.PI
    group.add(lanternMesh, bulb)
    scene.add(group)

    signs.push({
      dock,
      group,
      update(near: boolean, hover: number, time: number, dt: number, reduced: boolean) {
        approachScale(group, near, hover, dt, reduced)
        const pulse = near ? .64 + (reduced ? 0 : .18 * Math.sin(time * 3.4)) : .08
        const glow = Math.max(pulse, hover ? .95 : 0)
        front.material.emissiveIntensity = back.material.emissiveIntensity = glow
        bulbMat.emissiveIntensity = near ? 1.2 + (reduced ? 0 : .35 * Math.sin(time * 3.4)) : hover ? 1.05 : .18
      },
    })
  }

  // 2. Larger chart table on the starting dock (cream on dark green, angled to camera).
  const chartTable = new Group()
  chartTable.name = 'Dock chart table'
  const chartX = -4.75, chartZ = -1.75
  chartTable.position.set(chartX, .96, chartZ)
  chartTable.rotation.y = Math.atan2(.74 - chartX, 14.1 - chartZ)
  const chartTilt = .44
  const tableGeo = new Geometry()
  for (const lx of [-.78, .78]) for (const lz of [-.52, .52]) {
    tableGeo.post([lx, -.05, lz], [lx, .98, lz], .06, timber)
  }
  tableGeo.beveledBox([0, 1.04, 0], [1.86, .11, 1.28], timber, [chartTilt, 0, 0])
  tableGeo.post([.76, 1.02, -.44], [.76, 1.28, -.44], .065, brass)
  chartTable.add(tableGeo.build('Chart table frame', true, .78))

  const chartTex = paintTexture(640, 440, ctx => {
    ctx.fillStyle = darkGreen
    ctx.fillRect(0, 0, 640, 440)
    ctx.strokeStyle = cream
    ctx.lineWidth = 12
    ctx.strokeRect(14, 14, 612, 412)
    ctx.strokeStyle = 'rgba(255, 244, 216, 0.22)'
    ctx.lineWidth = 2
    for (let x = 80; x < 600; x += 80) {
      ctx.beginPath(); ctx.moveTo(x, 28); ctx.lineTo(x, 412); ctx.stroke()
    }
    for (let y = 72; y < 390; y += 72) {
      ctx.beginPath(); ctx.moveTo(28, y); ctx.lineTo(612, y); ctx.stroke()
    }
    ctx.fillStyle = 'rgba(255, 244, 216, 0.28)'
    for (const [cx, cy, r] of [[175, 265, 42], [295, 165, 48], [455, 200, 38], [155, 165, 30], [450, 300, 30]]) {
      ctx.beginPath(); ctx.arc(cx, cy, r, 0, Math.PI * 2); ctx.fill()
    }
    ctx.setLineDash([12, 9])
    ctx.strokeStyle = warmAccent
    ctx.lineWidth = 5
    ctx.beginPath(); ctx.moveTo(195, 255); ctx.lineTo(295, 195); ctx.lineTo(430, 205); ctx.stroke()
    ctx.setLineDash([])
    ctx.fillStyle = cream
    ctx.font = 'bold 54px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('ARCHIPELAGO MAP', 320, 74)
    ctx.fillStyle = warmAccent
    ctx.font = 'bold 42px "Segoe UI", sans-serif'
    ctx.fillText('PRESS M OR TAP', 320, 376)
  }, textures)
  const chartMat = new MeshStandardMaterial({
    map: chartTex, roughness: .68, emissive: new Color(0xffe09c), emissiveMap: chartTex, emissiveIntensity: .14,
  })
  const chartTop = new Mesh(new PlaneGeometry(1.72, 1.14), chartMat)
  chartTop.rotation.x = -Math.PI / 2 + chartTilt
  chartTop.position.set(0, 1.105, .02)
  chartTable.add(chartTop)
  scene.add(chartTable)

  // 3. Large Controls board on the starting dock: few large lines, cream on dark green, angled to camera.
  const helpBoard = new Group()
  helpBoard.name = 'Starting dock controls board'
  const helpX = -4.65, helpZ = 4.05
  helpBoard.position.set(helpX, .96, helpZ)
  helpBoard.rotation.order = 'YXZ'
  helpBoard.rotation.y = Math.atan2(32 - helpX, -32 - helpZ)
  const helpPitch = -.48
  const helpGeo = new Geometry()
  helpGeo.post([-1.28, -.12, -.16], [-1.28, 2.18, -.16], .075, timber)
  helpGeo.post([1.28, -.12, -.16], [1.28, 2.18, -.16], .075, timber)
  helpGeo.beveledBox([0, 1.48, 0], [2.98, 1.76, .11], timber, [helpPitch, 0, 0])
  helpBoard.add(helpGeo.build('Controls board frame', true, .78))

  const helpTex = paintTexture(768, 448, ctx => {
    ctx.fillStyle = darkGreen
    ctx.fillRect(0, 0, 768, 448)
    ctx.strokeStyle = cream
    ctx.lineWidth = 12
    ctx.strokeRect(14, 14, 740, 420)
    ctx.fillStyle = warmAccent
    ctx.font = 'bold 54px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.fillText('SAILING CONTROLS', 384, 74)
    ctx.fillStyle = cream
    ctx.font = 'bold 46px "Segoe UI", sans-serif'
    const rows = [
      'WASD / DRAG · SAIL',
      'SPACE BRAKE · SHIFT BOOST',
      'E DOCK · F BELL · M MAP',
      'R RESET · C CAMERA · ESC EXIT',
    ]
    rows.forEach((line, i) => ctx.fillText(line, 384, 152 + i * 74, 710))
  }, textures)
  addBoardFace(helpBoard, 2.82, 1.62, helpTex, 0xffe09c, 1.48, .062, helpPitch).material.emissiveIntensity = .22
  const helpBack=addBoardFace(helpBoard,2.82,1.62,helpTex,0xffe09c,1.48,-.068,helpPitch)
  helpBack.face.rotation.y=Math.PI
  helpBack.material.emissiveIntensity=.22
  scene.add(helpBoard)

  // 4. Quick Portfolio signpost: side post so nothing crosses the cream-on-dark-green text.
  const portfolioSign = new Group()
  portfolioSign.name = 'Quick Portfolio signpost'
  const portX = 9.16, portZ = -.45
  portfolioSign.position.set(portX, .96, portZ)
  portfolioSign.rotation.order = 'YXZ'
  portfolioSign.rotation.y = Math.atan2(32 - portX, -32 - portZ)
  const portPitch = -.42
  const postGeo = new Geometry()
  // Place supporting timber post to the outer right (+X) and slightly behind (-Z), never crossing the sign text.
  postGeo.post([1.36, -.06, -.12], [1.36, 3.16, -.12], .09, timber)
  postGeo.post([1.36, 2.02, -.12], [.6, 2.02, -.05], .055, timber)
  postGeo.post([1.36, 2.52, -.12], [.6, 2.52, -.05], .055, timber)
  postGeo.beveledBox([-.08, 2.24, 0], [2.46, 1.08, .11], timber, [portPitch, 0, 0])
  postGeo.post([1.36, 3.12, -.12], [1.36, 3.30, -.12], .15, 0x2a454a)
  postGeo.post([1.36, 3.60, -.12], [1.36, 3.74, -.12], .18, 0x2a454a)
  postGeo.rock([1.36, 3.80, -.12], [.10, .14, .10], brass)
  portfolioSign.add(postGeo.build('Quick Portfolio post', true, .72))

  const beaconMat = new MeshStandardMaterial({
    color: 0xffd480, emissive: new Color(0xffa93d), emissiveIntensity: .85, roughness: .35,
  })
  const beaconCore = new Mesh(new BoxGeometry(.22, .30, .22), beaconMat)
  beaconCore.position.set(1.36, 3.45, -.12)

  const portfolioTex = paintTexture(640, 280, ctx => {
    ctx.fillStyle = darkGreen
    ctx.fillRect(0, 0, 640, 280)
    ctx.strokeStyle = cream
    ctx.lineWidth = 12
    ctx.strokeRect(14, 14, 612, 252)
    ctx.fillStyle = cream
    ctx.font = 'bold 54px Georgia, serif'
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText('QUICK PORTFOLIO →', 320, 108, 576)
    ctx.fillStyle = warmAccent
    ctx.font = 'bold 38px "Segoe UI", sans-serif'
    ctx.fillText('CLICK OR TAP', 320, 198, 520)
  }, textures)
  const portfolioFace = new Mesh(
    new PlaneGeometry(2.32, .95),
    new MeshStandardMaterial({
      map: portfolioTex, roughness: .64, emissive: new Color(0xffe09c), emissiveMap: portfolioTex, emissiveIntensity: .18,
    }),
  )
  portfolioFace.position.set(-.08, 2.24, .062)
  portfolioFace.rotation.x = portPitch
  const reverse=portfolioFace.clone()
  reverse.position.z=-.067
  reverse.rotation.y=Math.PI
  portfolioSign.add(beaconCore, portfolioFace, reverse)
  scene.add(portfolioSign)

  return {
    signs,
    chartTable,
    portfolioSign,
    updateChart(pose: Pose, hover: number, time: number, dt: number, reduced: boolean) {
      const near = Math.hypot(pose.x - chartX, pose.z - chartZ) < 9.5
      approachScale(chartTable, near, hover, dt, reduced)
      const pulse = near ? .62 + (reduced ? 0 : .16 * Math.sin(time * 3.2)) : .14
      chartMat.emissiveIntensity = Math.max(pulse, hover ? .92 : 0)
    },
    updatePortfolio(pose: Pose, hover: number, time: number, dt: number, reduced: boolean) {
      const near = Math.hypot(pose.x - portX, pose.z - portZ) < 9.5
      approachScale(portfolioSign, near, hover, dt, reduced)
      const pulse = .75 + (reduced ? 0 : .18 * Math.sin(time * 2.8))
      beaconMat.emissiveIntensity = hover ? 1.3 : near ? 1.15 : pulse
      portfolioFace.material.emissiveIntensity = hover ? .92 : near ? .62 : .18
    },
  }
}
