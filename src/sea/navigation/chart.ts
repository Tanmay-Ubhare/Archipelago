import { railOffset } from '../racing/raceCourse'
import { limits, safeSpawn, type Boundaries } from './collisions'
import { coasts, destinations, radius, type Destination } from '../world/world'
import { buoyStations, geographicRoutes, passages, raceMark } from './routes'
import { landmarks } from '../world/geography'
import type { Pose } from './simulation'

// One SVG unit per metre. Include the northern ridge beyond the sailing limit.
const [west, north, east, south] = limits
const top = Math.min(north, ...coasts.map(c => c.z - c.rz * 1.12))
export const frame = { x: west - 8, z: top - 8, width: east - west + 16, height: south - top + 16 }

export function project({ x, z }: Pick<Pose, 'x' | 'z'>) {
  return { left: (x - frame.x) / frame.width * 100, top: (z - frame.z) / frame.height * 100 }
}

export function range(p: Pose, d: {dock: Pick<Pose,'x'|'z'>}) {
  return Math.hypot(d.dock.x - p.x, d.dock.z - p.z)
}

export function available(id: string) {
  return destinations.find(d => d.id === id && d.enabled && d.id !== 'secret')
}

export async function prepareTravel(id: string, load: (dock: Destination) => Promise<void>, bounds: Boundaries) {
  const dock = available(id)
  if (!dock) throw Error('Unavailable harbour')
  await load(dock)
  if (!available(id) || !safeSpawn(dock.spawn, [dock], bounds)) throw Error('Unsafe departure')
  return dock
}

export function seascape() {
  const shore = coasts.map(c => {
    const points = c.outline ?? Array.from({ length: 48 }, (_, i) => {
      const a = i * Math.PI / 24
      const r = radius(a, c.x)
      return [c.x + c.rx * r * Math.cos(a), c.z + c.rz * r * Math.sin(a)]
    })
    return `<polygon points="${points.join(' ')}"/>`
  }).join('')
  const piers = destinations.filter(d => available(d.id)).flatMap(d => d.boundaries.piers.map(
    ([x,z,r,b]) => `<rect x="${x}" y="${z}" width="${r-x}" height="${b-z}"/>`)).join('')
  const gates = buoyStations.filter(buoy=>available(buoy.id)).map(buoy =>
    `<circle cx="${buoy.x}" cy="${buoy.z}" r="1.25" fill="${buoy.port ? '#b43921' : '#087053'}" stroke="#fff9ed" stroke-width=".5"/>`).join('')
  const track = (points: readonly Pick<Pose,'x'|'z'>[]) =>
    `<polyline points="${points.map(({x,z})=>x+','+z).join(' ')}"/>`
  const tracks = passages.filter(p=>available(p.id)).map(p=>track(p.points)).join('')
  const geographicTracks = geographicRoutes.map(p=>track(p.points)).join('')
  const sites = Object.values(landmarks).map(({name,anchor})=>
    `<text x="${anchor.x}" y="${anchor.z}" text-anchor="middle">${name}</text>`).join('')
  return `<svg class="waters" viewBox="${frame.x} ${frame.z} ${frame.width} ${frame.height}" aria-hidden="true">
    <defs>
      <pattern id="lat" width="20" height="20" patternUnits="userSpaceOnUse"><path d="M0 20V0H20" fill="none" stroke="#206a68" stroke-width=".32"/></pattern>
      <pattern id="hatch" width="2" height="2" patternUnits="userSpaceOnUse" patternTransform="rotate(36)"><path d="M0 0V2" stroke="#925238" stroke-width=".35"/></pattern>
      <g id="land" stroke-linejoin="round">${shore}</g>
    </defs>
    <use href="#land" stroke="#92cfc6" stroke-width="14"/>
    <use href="#land" stroke="#b8e1cc" stroke-width="8"/>
    <rect x="${frame.x}" y="${frame.z}" width="${frame.width}" height="${frame.height}" fill="url(#lat)"/>
    <rect x="${west}" y="${north}" width="${east-west}" height="${south-north}" stroke="#316e70" stroke-width=".32" stroke-dasharray="2 1" fill="none"/>
    <use href="#land" stroke="#914f3d" stroke-width=".62" fill="#efcf96"/>
    <use href="#land" fill="url(#hatch)"/>
    <g fill="#80513e">${piers}</g>
    <g stroke="#175d63" stroke-width=".7" stroke-dasharray="2 2" fill="none">${tracks}</g>
    <g stroke="#397b75" stroke-width=".65" stroke-dasharray="1.2 1.8" fill="none">${geographicTracks}</g>
    <g fill="#174955" stroke="#afd5ce" stroke-width=".65" paint-order="stroke" font-size="3.8">${sites}</g>
    <path d="M${raceMark.x} ${raceMark.z-railOffset}v${railOffset*2}" stroke="#a4422d" stroke-width="1" stroke-dasharray="1.3 1.3"/>
    ${gates}
    <g transform="translate(-151 47)" fill="#174955" text-anchor="middle">
      <circle r="10" fill="none" stroke="currentColor" stroke-width=".3"/>
      <path d="M0 -14L2 -2L14 0L2 2L0 14L-2 2L-14 0L-2 -2Z"/>
      <path d="M0 0V-14L2 -2Z" fill="#bf4424"/>
      <text y="-15" font-size="5" font-weight="bold">N</text>
    </g>
    <g transform="translate(81 63)" fill="#144755" font-size="5">
      <path d="M0 -2V0H40V-2M20 0V-2" stroke="#144755" stroke-width=".65" fill="none"/>
      <text y="6">0</text><text x="40" y="6" text-anchor="end">40 m</text>
    </g>
    <g id="vessel" fill="#f66621" stroke="#102d38" stroke-width=".7">
      <circle r="5.7" fill="#fff9ed" stroke-width=".35"/>
      <path d="M0 -5 L3.1 3.7 L0 2.5 L-3.1 3.7Z"/>
    </g>
  </svg>`
}
