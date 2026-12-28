# World layout and landmarks

## Shared coordinates

Metres, Y up, north along negative Z. All points below are safe boat centres in water. Heading is degrees clockwise from north. Place land beyond the berth, except at Home where the jetty lies west and the boat faces out. Treat positions as starting values. Update one registry when tests require changes.

| ID | X | Z | Heading | Placement and cue |
|---|---:|---:|---:|---|
| home | 0 | 0 | 0 | Jetty west, boathouse beyond it |
| projects | 0 | -64 | 0 | Pier north, yellow crane just west of centre |
| technology | 52 | -12.5 | 0 | Eastern headland, settle at (52, -15) |
| experience | 60.5 | 35 | 90 | Port Authority landing, settle at (63, 35) |
| open-source | -64 | -1.5 | 0 | Western shipyard, settle at (-64, -4) |
| lighthouse | -49.5 | 46 | 270 | Face the radio office, settle at (-52, 46) |
| secret | -110 | 65 | 270 | Western arch and secluded inlet |

The lighthouse is south-west of spawn. Keep the chart north-up. Subtract minX and minZ, multiply both axes by the same fit scale, then centre with padding. Increasing Z moves down the chart. Include boat bounds and reserved map padding in the projection. Do not reveal the secret marker until discovered.

## Registry and travel

Each record stores ID, label, enabled flag, water position, heading, approach point, safe hull clearance, land polygons, interaction radii, camera focus, content key, lightweight marker and asynchronous scene loader. Derive chart markers, travel targets, dock prompts and respawn from this data. Hide destinations with no published material, except the early development docks and explicitly optional experiences.

Keep a 12 m wide clear channel from home to projects. Place the first buoy pair at X ±6 and Z -18, the second near Z -46. Begin with at least 8 m of turning space on each approach. Leave the nose clear of a front-facing pier by placing its edge at least 4 m ahead of the resting centre. Validate against actual colliders, including rocks and posts. Keep decorative ropes out of channels.

Select a destination, load the arrival assets, validate safe water and only then move the boat. Reset wake, speed, input and follow camera together. Discard stale async completions if another destination was selected. On failure keep the previous location with Retry and Cancel. Keep simple distant shapes visible. Share resources and dispose only assets no longer referenced.

The chart and buoy placements use the same marked passages. Red marks port on the inbound leg. For a manual waypoint, join a visible approach and follow the bends in open water. The guide shows distance along those legs. Leave the harbour from the same fairway.

The Home jetty has a bell and the lighthouse landing has a hoistable signal. Use F or the visible action when close. Buoys remain tethered, while loose equipment reacts to the hull and passing wake. A short notice marks the edge of charted water.

## Building each destination

- **Home** — Use a roughly 12 m jetty parallel to Z, with inner edge near X -4. Put the sign above the boathouse door. Keep steps and palms west of the pier. Home opens About and brief control guidance.
- **Projects** — One open arrival berth at (0, −64) serves the entire portfolio. The crane frames the west edge. Face the shared timber exhibition pavilion at (1.6, −72). Leave the east channel open. Select projects by published slug inside this location. Never allocate project-specific docks, buildings, islands, routes or interaction zones.
- **Technology** — Approach the south landing from open water near Z −9. The segmented dome and brass telescope sit above a shared waterfront skills console. Links open published work and return to the same category.
- **Experience** — Approach the west landing from open water along Z 35. A square clock tower marks the Port Authority above the stone promenade. One waterfront timeline presents approved professional roles and links to related work.
- **Open source** — Sail south of Home, then west along Z 23 and north to the working landing. The half-built timber hull stands beside one shared contribution workbench with verified pull request links.
- **Lighthouse** — Sail south from Home to Z 46, then west to the radio office on the east landing. The registered spawn leaves room to pivot or reverse east. The striped tower and keeper’s house overlook the contact plaques. Use the same published profiles as the HTML homepage.
- **Secret** — Use an opening wider than twice the hull beam plus a clearance margin. Check overhead clearance and camera clipping. One hidden keepsake is enough.

## Optional route and checks

Place a short buoy course in unused water south of Home. Sample proposed gates against the actual coast before enabling. Require crossing a finite gate segment from the correct side in order. Separate racing colours from navigation markers. No career information depends on the race.

At each enabled dock test direct approach, departure, recovery and chart arrival. A collider-free spawn alone is insufficient. Sail out of the berth and verify a path to the open channel. Record any renamed ID so shared URLs remain valid.
