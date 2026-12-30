import { chrome, graphite, ivory, orange, Parts, type Point, walnut, type Workshop } from './parts'

// Metres at the designed waterline. Positive X is starboard, negative Z is forward.
// Each station specifies Z, half beam and sheer height.
const stations = [
  [-2.4, 0, 0.845], [-2.34, 0.11, 0.836], [-2.19, 0.283, 0.819],
  [-1.98, 0.455, 0.792], [-1.72, 0.617, 0.763], [-1.43, 0.743, 0.728],
  [-1.17, 0.82, 0.703], [-0.9, 0.87, 0.681], [-0.54, 0.917, 0.652],
  [-0.14, 0.942, 0.627], [0.31, 0.95, 0.604], [0.85, 0.942, 0.588],
  [1.35, 0.918, 0.58], [1.78, 0.886, 0.58], [2.12, 0.85, 0.58],
  [2.29, 0.812, 0.58], [2.37, 0.752, 0.58], [2.4, 0.68, 0.58],
]
const dashboard = 7
const locker = 13

function section([z, w, y]: number[]): Point[] {
  const rake = Math.max(0, -z - 1) ** 2
  const stern = Math.max(0, z - 1.78)
  const inset = 0.055 * rake - 0.14 * stern
  return [
    [0, -0.43 + 0.21 * rake, z + 0.32 * rake - 0.22 * stern],
    [w * 0.73, -0.145 + 0.09 * rake, z + 0.21 * rake - 0.18 * stern],
    [w * 0.827, -0.065 + 0.055 * rake, z + 0.18 * rake - 0.15 * stern],
    [w * 0.88, 0.052 + 0.042 * rake, z + 0.135 * rake - 0.12 * stern],
    [w * 0.90, 0.107 + 0.054 * rake, z + 0.112 * rake - 0.1 * stern],
    [w * 0.97, y - 0.241, z + 0.053 * rake - 0.056 * stern],
    [w * 0.988, y - 0.119, z + 0.025 * rake - 0.03 * stern],
    [w * 0.992, y - 0.089, z + 0.012 * rake - 0.01 * stern],
    [w, y - 0.072, z], [w, y - 0.035, z], [w * 0.975, y - 0.012, z + 0.16 * inset],
    [w * 0.95, y, z + 0.33 * inset], [w * 0.86, y, z + 0.8 * inset],
    [w * 0.835, y - 0.025, z + inset], [w * 0.81, 0.16, z + inset],
  ]
}

const edges = stations.map(section)
const other = ([x, y, z]: Point): Point => [-x, y, z]
const port = edges.map(row => row.map(other))

export function createHull(shop: Workshop) {
  const hull = new Parts(shop)
  const colors = [0x23636c, 0x346b73, 0x96c4be, 0xe1eddf, ivory, orange, ivory,
    graphite, graphite, ivory, ivory, ivory, walnut, 0xf5e6c7]
  colors.forEach((color, i) => {
    const finish = color === graphite ? 'rubber' : color === walnut ? 'timber' : 'enamel'
    // Only the open well needs a lining. Extending it under the foredeck
    // would put its straight lower edge outside the raked stem.
    const lining = i === 13
    const span = lining ? edges.slice(dashboard, locker + 1) : edges
    const lower = span.map(station => station[i])
    const upper = span.map(station => station[i + 1])
    hull.strip(lower, upper, color, finish)
    hull.strip(upper.map(other), lower.map(other), color, finish)
    if (lining) return
    // Close the transom back to the keel, preserving the wraparound stripes.
    const a = lower.at(-1)!
    const b = upper.at(-1)!
    hull.panel(i ? [a, b, other(b), other(a)] : [a, b, other(b)], color, finish)
  })
  // Close the cockpit well under the dash and at the aft locker.
  for (const i of [dashboard, locker]) {
    const end = [port[i][14], edges[i][14], edges[i][13], port[i][13]]
    hull.panel(i === dashboard ? end : end.reverse(), 0xcba778, 'timber')
  }
  return hull.build('Visual hull')
}

// Clip each straight plank to the changing width of a deck bay.
function clip(points: Point[], edge: number, sign: number) {
  const result: Point[] = []
  let prev = points.at(-1)!
  for (const p of points) {
    const a = sign * (prev[0] - edge)
    const b = sign * (p[0] - edge)
    if (a * b < 0) {
      const t = a / (a - b)
      result.push([edge, prev[1] + t * (p[1] - prev[1]), prev[2] + t * (p[2] - prev[2])])
    }
    if (b >= 0) result.push(p)
    prev = p
  }
  return result
}

export function createDeck(shop: Workshop) {
  const deck = new Parts(shop)
  const boards = [0xfff8ed, 0xfff6e7, 0xf5eada, 0xfff8ed, 0xfff3e1]
  for (let i = 0; i < edges.length - 1; i++) {
    const inside = i >= dashboard && i < locker
    const edge = inside ? 14 : 13
    const bay = [edges[i][edge], port[i][edge], port[i + 1][edge], edges[i + 1][edge]]
    if (!i) bay.shift()
    deck.panel(bay, 0xd0c2ae, 'timber')
    for (let j = -6; j <= 6; j++) {
      const left = 0.126 * j - 0.058
      const plank = clip(clip(bay, left, 1), left + 0.116, -1)
      if (plank.length < 3) continue
      const color = !j && i < dashboard ? 0xfff9ef : boards[(j + 6) % boards.length]
      const raised = plank.map(([x, y, z]): Point => [x, y + 0.01, z])
      deck.panel(raised, color, 'timber')
      plank.forEach((p, k) => {
        const next = (k + 1) % plank.length
        if (Math.abs(p[0] - plank[next][0]) < 1e-6) {
          deck.panel([p, plank[next], raised[next], raised[k]], walnut, 'timber')
        }
      })
    }
  }
  // The aft deck doubles as a hinged locker.
  deck.block([0, 0.38, 2.015], [1.29, 0.36, 0.45], 0.045, walnut, 'timber')
  for (const x of [-0.42, 0.42]) {
    deck.block([x, 0.571, 2.242], [0.11, 0.018, 0.07], 0.007, chrome, 'steel')
  }
  deck.block([0, 0.572, 1.876], [0.16, 0.021, 0.077], 0.01, graphite, 'rubber')
  deck.rod([-0.064, 0.588, 1.875], [0.064, 0.588, 1.875], 0.013)
  return deck.build('Deck and locker')
}
