import { Color } from 'three'
import type { Geometry, Point } from './geometry'

// Adjacent courses share vertices. Lighting follows the ledge profiles
// continuously across each face without picking out the triangle diagonals.
export function rockCourses(g: Geometry, profiles: readonly Point[][], bands: readonly number[], closed = true) {
  const vertices = profiles.flat()
  const height = bands.length
  const palette = bands.map(tint => new Color(tint))
  const colors = vertices.map(([x, y, z], i) => palette[i % height].clone().multiplyScalar(
    1 + .051 * Math.sin(x * .58 + z * .72 + y * .59) + .032 * Math.cos(x * 1.2 - z * 1.54 + y * .38),
  ))
  const indices: number[] = []
  const span = closed ? profiles.length : profiles.length - 1
  for (let i = 0; i < span; i++) {
    for (let j = 0; j < height - 1; j++) {
      const a = i * height + j
      const b = ((i + 1) % profiles.length) * height + j
      indices.push(a, b, b + 1, a, b + 1, a + 1)
    }
  }
  g.surface(vertices, colors, indices)
}

// Overlapping bedrock outcrops with a broad shoulder and an offset crown.
export function rockMound(
  g: Geometry, [x, y, z]: Point, [w, h, d]: Point, angle: number, bands: readonly number[],
) {
  const count = 32
  const courses = [
    [1, 0], [.96, .18], [.9, .34], [.73, .56], [.60, .66], [.49, .79], [.28, .94], [.10, 1],
  ]
  const crest: Point = [x + w * .18 * Math.sin(angle), y + h, z + d * .18 * Math.cos(angle)]
  const profiles = Array.from({ length: count }, (_, i) => {
    const a = i * Math.PI * 2 / count
    const shoulder = 1 + .11 * Math.cos(a * 3 + angle) + .068 * Math.sin(a * 7 - angle)
    return courses.map(([radius, rise], row): Point => {
      const turn = a + angle + rise * .28
      const r = radius * shoulder * (1 + .048 * Math.sin(a * 5 + row * .72))
      const height = y + h * (rise + .064 * Math.sin(a * 3 + angle + row * .31) * (1 - rise))
      return [
        x + w * r * Math.sin(turn) + (crest[0] - x) * rise,
        height,
        z + d * r * Math.cos(turn) + (crest[2] - z) * rise,
      ]
    })
  })
  rockCourses(g, profiles, bands)
  for (let i = 0; i < count; i++) {
    g.face(bands[7], crest, profiles[i][7], profiles[(i + 1) % count][7])
  }
}
