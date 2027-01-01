import { CanvasTexture, MathUtils, Sprite, SpriteMaterial, SRGBColorSpace, Vector3,
  type PerspectiveCamera, type Scene } from 'three'
import { destinations, type Destination } from './world'
import type { Pose } from '../navigation/simulation'

// Rasterise once per sign. The bottom point stays attached to the pier in world space.
export function sign(text: string, signal: AbortSignal, background = '#102d38', anchor = true) {
  const canvas = document.createElement('canvas')
  canvas.width = 512
  canvas.height = 144
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = background
  ctx.strokeStyle = '#fff9ed'
  ctx.lineWidth = 5
  ctx.beginPath()
  ctx.roundRect(5, 5, 502, 106, 53)
  ctx.fill()
  ctx.stroke()
  ctx.fillStyle = '#fff9ed'
  ctx.beginPath()
  ctx.moveTo(237, 110)
  ctx.lineTo(256, 138)
  ctx.lineTo(275, 110)
  ctx.fill()
  ctx.font = '600 51px "Segoe UI", sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(text, anchor ? 291 : 256, 57, anchor ? 383 : 435)
  if (anchor) {
    ctx.strokeStyle = '#ffbd76'
    ctx.lineWidth = 7
    ctx.lineCap = 'round'
    ctx.beginPath()
    ctx.arc(62, 38, 9, 0, Math.PI * 2)
    ctx.moveTo(62, 48)
    ctx.lineTo(62, 83)
    ctx.moveTo(47, 56)
    ctx.lineTo(77, 56)
    ctx.moveTo(36, 67)
    ctx.quadraticCurveTo(62, 100, 88, 67)
    ctx.stroke()
  }
  const map = new CanvasTexture(canvas)
  map.colorSpace = SRGBColorSpace
  // Keep glyphs intact as the hook or rigging crosses the pier in projection.
  const material = new SpriteMaterial({ map, transparent: true, depthWrite: false, depthTest: false, fog: false })
  const sprite = new Sprite(material)
  sprite.renderOrder = 2
  sprite.center.set(.5, 0)
  sprite.name = text
  signal.addEventListener('abort', () => {
    sprite.removeFromParent()
    material.dispose()
    map.dispose()
  }, { once: true })
  return sprite
}

export function addMarkers(scene: Scene, camera: PerspectiveCamera, signal: AbortSignal) {
  const labels = destinations.filter(d => d.enabled).map(dock => {
    const sprite = sign(dock.name, signal)
    sprite.position.set(dock.marker.x, 1.96, dock.marker.z)
    sprite.material.opacity = 0
    scene.add(sprite)
    return { dock, sprite }
  })
  const eye = new Vector3()
  return (pose: Pose, active: Destination | undefined, dt: number, height: number, hide = false) => {
    camera.updateMatrixWorld()
    for (const { dock, sprite } of labels) {
      const range = Math.hypot(pose.x - dock.dock.x, pose.z - dock.dock.z)
      eye.copy(sprite.position).applyMatrix4(camera.matrixWorldInverse)
      const metresPerPixel = -2 * eye.z / (height * camera.projectionMatrix.elements[5])
      eye.applyMatrix4(camera.projectionMatrix)
      const edge = 1 - MathUtils.smoothstep(Math.abs(eye.x), .92, 1.06)
      const target = !hide && dock.enabled ? (active === dock ? 1 : .83) * (1 - MathUtils.smoothstep(range, 19, 44)) * edge : 0
      const material = sprite.material
      material.opacity += (target - material.opacity) * (1 - Math.exp(-8 * dt))
      sprite.visible = material.opacity > .01 && metresPerPixel > 0
      if (!sprite.visible) continue
      const width = Math.min(metresPerPixel * 134, 14)
      const inset = (.5 * height * camera.aspect * (1 - Math.abs(eye.x)) - 9) * metresPerPixel
      sprite.center.x = .5 + Math.sign(eye.x) * MathUtils.clamp(.5 - inset / width, 0, .45)
      sprite.scale.set(width, width * 144 / 512, 1)
    }
  }
}
