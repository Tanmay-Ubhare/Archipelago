import type { Boundaries } from '../navigation/collisions'
import type { Point } from '../terrain/geometry'
import type { Coast } from '../water/oceanFields'
import type { Pose } from '../navigation/simulation'
import type { Object3D } from 'three'

type WaterPoint = Readonly<Pick<Pose, 'x' | 'z'>>
type Rect = readonly [number, number, number, number]

// Sites authored in legacy world coordinates can be placed as a unit.
// Half turns preserve axis-aligned pier boundaries.
export function siteFrame(east: number, south: number, sign: 1 | -1 = 1) {
  const yaw = sign === 1 ? 0 : Math.PI
  const point = (x: number, z: number) => ({ x: east + sign * x, z: south + sign * z })
  const place = (p: WaterPoint) => point(p.x, p.z)
  const ring = (points: readonly Point[]): Point[] => points.map(([x, y, z]) => {
    const p = point(x, z)
    return [p.x, y, p.z]
  })
  return {
    yaw, point, place,
    pose: (pose: Readonly<Pose>) => ({ ...place(pose), yaw: pose.yaw + yaw }),
    coast: ({ outline, ...coast }: Coast): Coast => ({
      ...coast, ...place(coast),
      outline: outline?.map(([x, z]) => {
        const p = point(x, z)
        return [p.x, p.z]
      }),
    }),
    rectangle: ([west, north, east, south]: Rect): Rect => {
      const a = point(west, north), b = point(east, south)
      return [Math.min(a.x, b.x), Math.min(a.z, b.z), Math.max(a.x, b.x), Math.max(a.z, b.z)]
    },
    mount: (model: Object3D) => {
      model.position.set(east, 0, south)
      model.rotation.y = yaw
    },
    collision: (bounds: Boundaries): Pick<Boundaries, 'shore' | 'outline'> => ({
      shore: points => bounds.shore(ring(points)),
      outline: (points, radius, solid, beach) => bounds.outline(ring(points), radius, solid, beach),
    }),
  }
}
