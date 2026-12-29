# Archipelago • Implementation handbook

Read-only companion for Tanmay. Use the stage files in the ZIP for coding. The live checkpoint stays in the project root.

# Archipelago • Tanmay Ubhare

## Checkpoint
- Active A00 | READY | Existing Windows project, current build unverified.
- Next action — inspect workspace and run the baseline audit. No previous stage assumed complete.
- Paths and commands — pending audit
- Evidence and open issues — none yet
- Last results — none

## Session contract
This plan supersedes old stage numbers. Work inside the existing app. "Next" means execute ONE active card from archipelago-kit/stages/<ID>.txt. Read that file and open its listed PNGs individually using image viewing tools. No need to load the gallery, archive or other cards. Sol 6.2 Medium is the default preference. Search for relevant symbols before reading files. Reuse working code. Never restart the project.

1. Inspect status and relevant diffs. Keep existing edits, scripts, repo-specific instructions and license notices. If a feature exists, test it against the card and change only identified gaps.
2. Set checkpoint IN PROGRESS before editing. Each numbered instruction is a resumable substep. After a working slice record exact paths, outstanding check and next action. On low budget save PARTIAL and stop. On resume inspect diffs and verify last result first.
3. Run card checks and relevant existing tests. For graphics or integration changes also build production and inspect a running view. Compare the same camera before and after at 1440×900 and check 390×844. Keep evidence outside shipped assets. A green build cannot prove visual fidelity. Record unavailable checks as UNTESTED and keep the stage PARTIAL if acceptance remains uncertain. On a blocker save the cause and what would unblock it. Do not silently advance.
4. On success set Active to the card's successor and state READY. Replace the checkpoint only. Keep at most three recent results plus permanent commands, key paths and unresolved issues. End with DONE after the last card. Report changes, test outcomes and next action in under 100 words. No extra planning logs, destructive cleanup, push or deployment.

## Product rules
- Original fictional islands. Remove regional branding from user-facing art and copy. Retain Tanmay's identity. R22 governs geography, R14 chart interaction, R18 shared materials, R13 boat, R12 water, individual sheets local compositions. Archive is excluded. Skip the customization workshop and dedicated mobile HUD redesign. Preserve usable touch input. Generated lettering, metrics, locations and props are art direction. Use real content and real text.
- Keep one shared Project Island gallery for every project. No separate project islands. Portfolio content, navigation and contact stay available without winning, discovery or audio. Preserve the accessible HTML Quick Portfolio, deep links, Back and approved content. No education or achievements sections. Never infer public email, dates or claims from a render.
- Use the installed engine and conventions. Preserve current Three.js/WebGL and TypeScript architecture where present. One renderer, clock and scene update owner. Avoid unrelated migrations and dependencies. Keep sources, this kit and full-size reference art out of public assets, bundles and deploy output. No reference image as a substitute for scene geometry.
- Standard checks for every destination — approach by boat, trigger intentionally, operate with keyboard and pointer/touch, exit with Escape or visible return, restore safe berth and controls, repeat twice. Check clipping, held keys, portrait readability and console. Verify links against approved sources. If asset or data is unavailable, mark the gap explicitly.


## A00  |  Audit the running project

OPEN ONLY THESE IMAGES
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Inspect applicable project rules, lockfile, manifest, Git status if available, build config and local asset inventory. Identify actual start, typecheck, test and build commands. Never substitute a new starter project.

2. Locate the scene owner, water shader, asset loader, boat simulation, camera, input modes, destination registry, route handling and portfolio data. Keep a compact path index in the checkpoint. Identify which stages already have working features.

3. Run the app and production build where available. Capture launch, one turn, a dock interaction, gallery exit and overhead view. Time input readiness, log device, viewport, errors and test limitations. Inspect existing links and identify gaps without exposing private files.

ACCEPTANCE
Only checkpoint changes. Record evidence, specific regressions and first repair needed. If a pre-existing fault prevents launch, isolate it as A00.1 before world work. Preserve all existing source changes.

Apply AGENTS.md checks. If passed update checkpoint to A01. Otherwise keep A00 active and record exact remaining step. Stop here.

## A01  |  Fit the world to the master map

OPEN ONLY THESE IMAGES
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Read layout.json. Use its pins as approximate landmarks. Compare current positions under a north-up debug camera. Preserve IDs and adapt a single registry with anchor, water berth, entry heading, interaction radius, camera eye/target, return pose, chart pin and content key. Derive chart coordinates from the same transforms.

2. Trial scale is 420 m square only for a new layout. Measure boat length and existing crossings first. Overlay simplified land outlines in development. Fit Home south, gallery north of center, Shipyard west, clock northeast, dome east, market below it and beacon southeast. Reserve space for outer race and secrets. Move coupled colliders, effects and anchors together.

3. Keep main passages at least four boat widths, narrow ones at least three. Connect the race at Shipyard and leave an uninterrupted navigable return below the northern bends. Preserve two exits from the central basin. Sweep a hull-sized proxy over each proposed edge and log obstructions.

ACCEPTANCE
Compare overhead screenshot to R22. Trace Home to every dock and back. Confirm the crane is visible from spawn. Keep debug pins out of production. Split relocation by shoreline if required.

Apply AGENTS.md checks. If passed update checkpoint to A02. Otherwise keep A01 active and record exact remaining step. Stop here.

## A02  |  Build a reusable waterfront sample

OPEN ONLY THESE IMAGES
archipelago-kit/refs/18-modular-assets.png
archipelago-kit/refs/01-home-harbour.png

IMPLEMENT
1. Inventory local GLBs first. For gaps inspect Kenney Pirate, Nature and Fantasy Town kits, Quaternius or KayKit. Check exact license per download. Record source URL, author, license, modifications, credit and runtime path in asset metadata. No paid, unverified or hotlinked content. Use Blender or Blockbench for missing custom parts if available.

2. Use a door about 2.1 m high and the boat as scale checks. Align pivots at ground or dock join. Try a 0.5 m snap grid. Assemble one plaster wall, teal shutter, tiled gable, porch and pier corner from exported modular parts. Separate interactive meshes and simple collider proxies. No stacks of primitive boxes for finished buildings.

3. Share palette materials and geometry. Use instanced repeats for posts and roof rows. Prototype at Home only. Remove hidden faces and unused kit assets. Keep a simpler distant version.

ACCEPTANCE
Check eaves, tile ends, seams, shadow contact, approach scale and loading cost. Record selected reusable asset paths. If a kit is inaccessible, identify the exact missing piece and preserve current usable assets.

Apply AGENTS.md checks. If passed update checkpoint to A03. Otherwise keep A02 active and record exact remaining step. Stop here.

## A03  |  Lighting and atmospheric depth

OPEN ONLY THESE IMAGES
archipelago-kit/refs/16-day-sunset-night.png
archipelago-kit/refs/18-modular-assets.png

IMPLEMENT
1. Set sRGB inputs centrally. Sand #e8c48a, rock #9a5b45, leaves #4f8f3a and #8dbb4a, wood #8a5a36, roof #c4512d. Keep normals and data masks linear. Verify output transformation occurs once.

2. Start with a warm directional light 30–40 degrees above the horizon and cool hemisphere fill. Fit the shadow camera to the playable foreground, tune normal bias on the sample dock and avoid shadow shimmer. Add a subtle vertex-height tint and baked contact shade under eaves and plants.

3. Build two or three irregular ridge silhouettes at different distances. Reduce contrast and shift toward sky color with depth. Leave openings to the ocean. Check around the full orbit.

ACCEPTANCE
Compare sample in sun and shade. Roof, side and front planes must separate. Check grounded posts, visible shadow detail, no abrupt mountain wall or fog seam.

Apply AGENTS.md checks. If passed update checkpoint to A04. Otherwise keep A03 active and record exact remaining step. Stop here.

## A04  |  Shape shores and vegetation

OPEN ONLY THESE IMAGES
archipelago-kit/refs/18-modular-assets.png
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Build continuous sloped beach profiles from coastline data. Blend sand up into grass and stepped exposed rock. Follow foundations with retaining walls and stairs. Rebuild shoreline mask and collision outlines from the edited coastline.

2. Vary rock scale, rotation and faceted silhouette. Darken only at local waterline. Place curved segmented palms, mixed multi-crown trees, roots and flowers in seeded clusters. Reject steep slopes, dock paths, exhibit sightlines and water lanes.

3. Weight wind by height, fix roots, vary phase across instances and share direction with flags. Reuse three density tiers by distance. Check every island family one sector per substep.

ACCEPTANCE
Orbit shoreline at boat height and overhead. No floating roots, submerged foundations, flickering shore seams or invisible land collisions. Save repeatable seed.

Apply AGENTS.md checks. If passed update checkpoint to A05. Otherwise keep A04 active and record exact remaining step. Stop here.

## A05  |  Build the ocean surface

OPEN ONLY THESE IMAGES
archipelago-kit/refs/12-ocean-shaders.png

IMPLEMENT
1. Locate existing water uniforms and time source. Replace long streaks with two world-space scrolling noise layers. Try wavelengths 3 m and 0.8 m, nonparallel velocities (0.17,0.06) and (-0.05,0.11) m/s. Combine small normal variation with low-amplitude long waves. Reuse the same wave function and time for buoyancy.

2. Blend shore #a8e8cc through shallow #3fd0c9 and open #128ead to deep #0e4f7a using depth or a baked distance field. Start near seabed visibility at 0–2 m and fade by 6 m. Attenuate projected caustics with depth. Keep distorted reflection stronger at grazing angles and fade horizon into sky fog.

3. Use a narrow animated signed distance band at shore and rock boundaries, local radial masks for posts and hull-local contact for boats. Use #f4fbf8 foam with antialiased breakup. Separate surface ripples from wake. Avoid per-fragment loops over every prop.

ACCEPTANCE
Inspect idle boat, one pole, one rock and deep water. No bright halos over dry sand or moving texture stuck to camera. Check shader compile logs and GPU timing against A00.

Apply AGENTS.md checks. If passed update checkpoint to A06. Otherwise keep A05 active and record exact remaining step. Stop here.

## A06  |  Assemble the playable boat

OPEN ONLY THESE IMAGES
archipelago-kit/refs/13-player-boat.png

IMPLEMENT
1. Keep working controller root and collision origin. Put visual hull in its own child group. Match approximate 4.5 by 1.8 m proportions where scale permits. Use overhead image to align benches, starboard helm, rope, rail and windscreen. Use side image for tapered bow and stern height.

2. Give motor, propeller, wheel, flag and fenders separate pivots. Align outboard below water at rest. Turn motor and wheel from steering input, rotate propeller from throttle and reverse, animate fender swing with damped roll. Fit translucent windshield without sorting the whole hull.

3. Use ivory and orange by default. Extra paint colors may reuse existing materials if already supported. No new workshop, upgrades menu or unlock dependency.

ACCEPTANCE
Compare overhead, side and chase views to R13. Hull floats, grounded passenger space remains visible, steering pivots turn correctly and boat clears original berth. Keep current recovery controls.

Apply AGENTS.md checks. If passed update checkpoint to A07. Otherwise keep A06 active and record exact remaining step. Stop here.

## A07  |  Fast handling and stable camera

OPEN ONLY THESE IMAGES
archipelago-kit/refs/13-player-boat.png
archipelago-kit/refs/15-opening-sequence.png

IMPLEMENT
1. Map current input actions before edits. Preserve WASD/arrows, Shift boost, Space brake, E/Enter use, M map, R recover, Escape exit, orbit, zoom and existing touch controls. Clear latched input on blur, visibility loss and mode switch.

2. Use fixed time steps with bounded catch-up. Trial targets 14 m/s cruise, 22 boost, 4 reverse, acceleration 9 m/s² and braking 18 m/s². Ease steering from tight low-speed turns to wider boost arcs. Keep precision docking deliberate. Sweep hull along each step and slide along banks. Recovery uses last validated water pose.

3. Follow horizontal heading with damped look-ahead. Keep horizon level, sample obstacles between target and camera and retract smoothly near bridges. Never inherit hull roll. Restore user orbit gradually. Reduce motion when requested.

ACCEPTANCE
Time 64 m from rest at cruise, aim 5–6 seconds. Compare 30 and 60 fps runs within 5%. Test diagonal pier strike at boost, reverse, idle turn, recovery and touch. Adjust for actual map distances.

Apply AGENTS.md checks. If passed update checkpoint to A08. Otherwise keep A07 active and record exact remaining step. Stop here.

## A08  |  Hull motion, wake and spray

OPEN ONLY THESE IMAGES
archipelago-kit/refs/12-ocean-shaders.png

IMPLEMENT
1. Sample wave heights at bow, stern, port and starboard. Apply damped heave and pitch to visual root only. Add modest inward bank and acceleration bow lift. Clamp offsets to prevent clipping. Remove duplicate idle bobbing.

2. Record two stern corners at distance intervals into a fixed-size ring buffer. Build two widening ribbons along history, fade by age and speed and keep old turns fixed in world space. Break foam with noise. Pool spray particles near motor and bow. At idle transition to contact ripples only.

3. Clear history after recovery, fast travel and long tab pauses. Keep wake from painting land using the shared mask. Lower spray density before reducing steering fidelity.

ACCEPTANCE
Film a launch, S turn, stop, reverse and teleport. No stretched streaks, rigid rotating wake, spray at idle or growing resource count.

Apply AGENTS.md checks. If passed update checkpoint to B01. Otherwise keep A08 active and record exact remaining step. Stop here.

## B01  |  Interaction and accessible routes

OPEN ONLY THESE IMAGES
archipelago-kit/refs/01-home-harbour.png
archipelago-kit/refs/02-project-island.png

IMPLEMENT
1. Define mutually exclusive sailing, docking, exhibit, chart, transition and reading states using the existing state owner. Choose the closest eligible berth with hysteresis. Require explicit action. Slow along a verified water path or stop in place if approach is blocked.

2. Save boat pose, orbit and input focus. Move to authored camera without crossing walls. Give physical controls named hit meshes, press travel, hover feedback and focusable HTML equivalents. Ignore hidden controls and suppress double activation during transition.

3. Exit restores camera, safe water pose and focus. Keep Quick Portfolio and recovery available. Long content belongs in accessible reading views sharing the existing data. Preserve URL history. Show one contextual hint at a time, no persistent floating labels.

ACCEPTANCE
Enter and leave twice, interrupt a transition, use Back and Escape, test keyboard-only and touch. No acceleration from a held key after closing, duplicate listeners or focus trap.

Apply AGENTS.md checks. If passed update checkpoint to B02. Otherwise keep B01 active and record exact remaining step. Stop here.

## B02  |  Home Harbour

OPEN ONLY THESE IMAGES
archipelago-kit/refs/01-home-harbour.png
archipelago-kit/refs/15-opening-sequence.png

IMPLEMENT
1. Frame the name board to the left, ochre arch and hanging bell centrally, fishing shed right. Place a well behind the arch, teal shutters and plants by the veranda. Join stairs to the pier. Add rope, tire fenders and lamps without obstructing the walking or docking surface.

2. Resolve the opposing viewpoints. R01 looks toward shore. R15 faces out to sea. Set player facing open water beside the pier with an unobstructed first turn toward the crane. Keep dock on camera right at launch. Use actual player boat only once.

3. Name board opens approved introduction, bell swings with a short sound if enabled. Use shed for fishing props only. Fade first-use steering hint after movement.

ACCEPTANCE
Match both views. From cold start a new visitor can identify the first route, accelerate immediately after launch, return, read the introduction and leave.

Apply AGENTS.md checks. If passed update checkpoint to B03. Otherwise keep B02 active and record exact remaining step. Stop here.

## B03  |  Project Island gallery

OPEN ONLY THESE IMAGES
archipelago-kit/refs/02-project-island.png

IMPLEMENT
1. Use one warehouse, dock and muted ochre crane. Thin crane braces, keep hook away from approach and animate a small pendulum swing. Center a large exhibition frame under the eaves with clear title and two outer orange project buttons.

2. Use one approved dataset with stable ID, title, media with alt text, role, summary and links. Keep project index separate from per-project media index. Outer arrows change project, inner arrows change image. Derive indicator count dynamically. Disable irrelevant controls for one or zero images.

3. Preload adjacent media only. Discard stale loads by request ID. Display a readable fallback on error. Open Project goes to the same case study as Quick Portfolio. Preserve deep links and Back, including selected image. Use actual project media.

ACCEPTANCE
Switch rapidly during a delayed request. Test long title, missing image, single image, direct URL and return. No old media under a new title. Exactly one gallery.

Apply AGENTS.md checks. If passed update checkpoint to B04. Otherwise keep B03 active and record exact remaining step. Stop here.

## B04  |  Shipyard and contribution desk

OPEN ONLY THESE IMAGES
archipelago-kit/refs/03-shipyard.png

IMPLEMENT
1. Align inclined slipway and keel, six thick curved ribs and lower half-planking on timber cradles. Set the teal-shutter workshop alongside it and frame the race start from the pier.

2. Build a clipped blueprint on a slanted drafting table. Bind previous/next to verified PR records. Show repository, number, short description and actual status. Start by checking existing records for mass-ai-atlas #62 and truecharts-domain-calc #41. Never infer a merge from the image.

3. Animate one sheet swap, then stamp only verified merged records. Lever opens matching PR. Provide keyboard equivalent and disable unavailable links.

ACCEPTANCE
Read across the channel, then inspect both records. Match lever URL, title and stamp after fast changes. No decorative lumber blocks the berth.

Apply AGENTS.md checks. If passed update checkpoint to B05. Otherwise keep B04 active and record exact remaining step. Stop here.

## B05  |  Port Authority and career ledger

OPEN ONLY THESE IMAGES
archipelago-kit/refs/04-port-authority.png

IMPLEMENT
1. Widen tower foundation inland, recheck channel. Wrap the clock tower in an arcade, looped stone path, low bushes and laterite. Place small fountain off the dock axis. Animate clock hands from local time independently of simulated daylight.

2. Frame the desk inside the arcade. Lay out company, role, approved dates and stack on two pages. Bind page arrows to chronological entries and View Role to actual responsibilities. Hide single-record pagination. Animate a curling mesh with a crossfade fallback for reduced motion.

3. Use a bounded fountain effect and a tap-responsive desk bell. Keep optional time selector separate from ledger navigation.

ACCEPTANCE
Verify clock at 12 and 6, readable longest entry, correct page after exit and safe dock. Check no invented experience.

Apply AGENTS.md checks. If passed update checkpoint to B06. Otherwise keep B05 active and record exact remaining step. Stop here.

## B06  |  Observatory and skills

OPEN ONLY THESE IMAGES
archipelago-kit/refs/05-observatory.png

IMPLEMENT
1. Route steps up the hill. Separate circular base, rotating dome, sliding aperture and pivoted telescope. Set mechanical angle limits so barrel clears rim. Frame both instrument and telescope from inside.

2. Transform approved skill-to-project relationships into selectable brass stars. Pointer and keys change active skill, rotate dial by shortest arc, update display and aim telescope together. Link View Project to B03 case study by stable ID. Avoid proficiency scores.

3. Use a restrained star shader inside the dome only. Restore previous world lighting on exit. Show text alternative for motion-sensitive users.

ACCEPTANCE
Select two skills with distinct evidence, verify deep link and Back restore selection. Skip or disable examples lacking approved evidence. Test dome extremes.

Apply AGENTS.md checks. If passed update checkpoint to B07. Otherwise keep B06 active and record exact remaining step. Stop here.

## B07  |  Lighthouse and contact

OPEN ONLY THESE IMAGES
archipelago-kit/refs/06-lighthouse.png

IMPLEMENT
1. Place the striped tower on the southeast bluff, steps and safe sheltered berth on the opposite side. Use an emissive rotating lens, faded cone and range-limited spill. Avoid full-screen glare when the beam crosses camera.

2. Place three physical radio keys for approved email, GitHub and LinkedIn. Link them through the shared contact data. Use normal accessible links activated by the visitor. Open mail composer only. Keep résumé tray inactive without an approved public document.

3. Animate dial and lamp locally. No microphone access. If no approved audio exists, keep microphone decorative.

ACCEPTANCE
Check exact destinations, blocked pop-up fallback and résumé file availability without submitting anything. Verify clear return and dawn/dusk beam behavior after D02.

Apply AGENTS.md checks. If passed update checkpoint to B08. Otherwise keep B07 active and record exact remaining step. Stop here.

## B08  |  Physical navigation chart

OPEN ONLY THESE IMAGES
archipelago-kit/refs/14-physical-chart.png
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Generate miniature coastlines, landmark proxies, boat pose and pins from A01 in the existing renderer. R14 supplies brass frame and drawer. Keep north up, align miniature heading to boat heading, pause sailing, fit portrait and support zoom. Hide unknown secret pins.

2. Use a water waypoint graph. Reject edges crossing expanded colliders or too-low bridges. Project current boat to a reachable node, compute shortest navigable path to the chosen berth, then simplify only clear segments. With no path show a bearing or unavailable message. Never draw through land.

3. Selecting a pin raises it and opens a drawer with purpose and Plot Course. Animate gold dashes on chart only. In sailing, point compass or next buoy at upcoming node. Clear at arrival or cancel. Only offer travel to verified visited berths. Wait for load, validate pose, clear wake and restore input.

ACCEPTANCE
Check routes to six destinations from spawn and a side channel. Test blocked edge, cancel, unreachable berth, selection via accessible list and interrupted travel. Repeat with village after C01.

Apply AGENTS.md checks. If passed update checkpoint to C01. Otherwise keep B08 active and record exact remaining step. Stop here.

## C01  |  Fishing Village and working traffic

OPEN ONLY THESE IMAGES
archipelago-kit/refs/11-fishing-village.png
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Fit village between Observatory and Lighthouse. Make a working quay left and a visitor berth right under striped canopy. Keep central passage open. Instance tiled homes on a stepped bank and add nets, floats and fish racks.

2. Animate one fishing skiff on a checked loop with speed reduction near player and docking. Add a net-mending loop and market scale that tips and settles on use. Stagger activity by distance. Keep workboat away from chart travel poses.

3. Optional fishing substep after the market works. Borrow rod at stall, cast only in water, cue bite visually, reel by action, return catch to scale and store journal entries locally. No currency, workshop or required grind.

ACCEPTANCE
Chart shows village. Approach both ways, dock during skiff return, use scale and leave. No traffic deadlock. Journal survives reload if implemented.

Apply AGENTS.md checks. If passed update checkpoint to C02. Otherwise keep C01 active and record exact remaining step. Stop here.

## C02  |  Mangrove fork

OPEN ONLY THESE IMAGES
archipelago-kit/refs/09-mangrove-waterways.png
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Connect the waterfall area to the southeast lagoon. Split the channel around a rooted islet and rejoin it beyond the bridge. Keep left broad and right short. Check actual hull width plus turning margin under the arch. Keep bridge supports on dry banks.

2. Build modular stilt roots, edge lily pads and orange flowers at the shortcut entrance. Place one kingfisher on a root. Trigger a short flight toward the waterfall on approach and wait until player leaves before resetting.

3. Use camera occlusion detection under the bridge. Lower or retract the camera before impact and return gradually. Exclude overhanging leaves from boat collision.

ACCEPTANCE
Navigate both directions at low and high speed, including portrait. No camera inside bridge, hidden solid roots or trapped boat. Both routes rejoin.

Apply AGENTS.md checks. If passed update checkpoint to C03. Otherwise keep C02 active and record exact remaining step. Stop here.

## C03  |  Waterfall cave and compass

OPEN ONLY THESE IMAGES
archipelago-kit/refs/08-waterfall-cave.png

IMPLEMENT
1. Place the recess behind the right edge of the fall. Remove invisible wall collision over the opening. Allow at least three hull widths and test camera height. Leave turning space inside and a visible way back.

2. Scroll two vertical textures on the falls, foam at base and pool nearby mist. Hide spray beyond entrance. Fade ambient light, exposure and cave sound by distance. Keep crystal cue tiny outside, amber lamp and compass readable inside.

3. Approach landing, activate compass and animate lid. Set a versioned discovery flag only after deliberate interaction. Reveal chart pin and guide toward an undiscovered destination. Use existing boat compass mount. Fall back to session state if storage fails.

ACCEPTANCE
Enter, reverse, leave, recover and re-enter. Restore light and sound even on interrupted transition. Discovery occurs once and is optional.

Apply AGENTS.md checks. If passed update checkpoint to C04. Otherwise keep C03 active and record exact remaining step. Stop here.

## C04  |  Southwest shipwreck and stone arch

OPEN ONLY THESE IMAGES
archipelago-kit/refs/10-shipwreck.png
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Seat the weathered teal-striped trading hull on sand inside the southwest curve. Break planks at waterline, frame bell and keep crates off the berth. Leave clear race water. Use a close camera through the opening without driving into collision geometry.

2. Bell opens chest. Reveal a miniature intact ship and chart scroll. Persist a single collectible in Home cottage. Let the scroll hint at the northwest arch without adding an exact secret pin before discovery.

3. Build a navigable arch with two rock supports and a separate overhead clearance check. Trigger chart discovery only on actual passage. Avoid interference with race checkpoints.

ACCEPTANCE
Check repeated bell taps, departure mid-animation, reload, one model at Home and passage from either side. No duplicate collectibles or early pins.

Apply AGENTS.md checks. If passed update checkpoint to C05. Otherwise keep C04 active and record exact remaining step. Stop here.

## C05  |  Buoy circuit and time trial

OPEN ONLY THESE IMAGES
archipelago-kit/refs/07-racing-circuit.png
archipelago-kit/refs/22-master-world.png

IMPLEMENT
1. Use R22 for geography and R07 for track dressing. Define an ordered closed centerline through Shipyard gate heading north, northern S bends, eastern turn and a safe westbound return to the start via southern bend. Validate continuous water and turn radii. If a route shares water, separate gates by heading. Keep free-roam access.

2. Project buoy rows along lane normals. Keep nonblocking, animate spring response near hull. Place chevrons following actual turn direction. Countdown begins only after explicit opt-in. Detect directed segment crossings between simulation ticks. Require ordered checkpoints and finish crossing.

3. Use a compact timer only during race. Pause on tab hide, invalidate shortcuts via teleport or recovery, allow retry and immediate exit. Save best valid lap locally keyed by course version. Add ghost replay only after timing passes, using bounded sampled poses. No forced rewards.

ACCEPTANCE
Time a complete lap before tuning to 45–75 seconds. Test backwards start, skipped gate, double crossing, boost, cancel and interrupted run. No record from invalid laps.

Apply AGENTS.md checks. If passed update checkpoint to C06. Otherwise keep C05 active and record exact remaining step. Stop here.

## C06  |  Shallows and marine life

OPEN ONLY THESE IMAGES
archipelago-kit/refs/20-marine-life.png
archipelago-kit/refs/12-ocean-shaders.png

IMPLEMENT
1. Place reef east of Home off the channel. Group coral, seagrass and sponge clusters on seabed. Keep visible from sailing view through depth fade. Lower image is an asset reference, underwater controls are optional.

2. Animate a pooled school around a spline with seeded offsets and lateral separation from the bow. Let turtles surface outside the lane. Fade distant groups. Avoid object creation in frame updates. Scale population down on low quality.

3. Tie caustics to A05. Use local wake glow at night and limit transparent layers. Do not introduce a separate full-world underwater renderer.

ACCEPTANCE
Observe idle, approach and departure. Fish react once, return naturally and never float above water. Compare frame cost with schools enabled and disabled.

Apply AGENTS.md checks. If passed update checkpoint to D01. Otherwise keep C06 active and record exact remaining step. Stop here.

## D01  |  Opening and progressive loading

OPEN ONLY THESE IMAGES
archipelago-kit/refs/15-opening-sequence.png

IMPLEMENT
1. Capture a lightweight poster from the actual title camera with clean space left. Render name, progress and Quick Portfolio in HTML immediately. Load near shore, boat, water, controls and collisions first. Defer remote islands, media and sound. Use simplified distant silhouettes while streaming.

2. Track completed real work. Show percentage only with known totals, otherwise show phase. Enable Start Exploring once input and scene are ready. No artificial wait. Match poster to first live frame. Animate release and ease behind boat, allow skip and reduced motion. Use a safe substitute if a remote mesh is late.

3. Handle slow loads, rejected assets and WebGL failure with retry and independent HTML route. Preserve direct case-study URLs without forcing launch.

ACCEPTANCE
Try cold, warm, throttled and failed requests. No invisible controls, permanent 99%, duplicate animation loops or blank frames. Confirm fallback without WebGL.

Apply AGENTS.md checks. If passed update checkpoint to D02. Otherwise keep D01 active and record exact remaining step. Stop here.

## D02  |  Daylight cycle and sound

OPEN ONLY THESE IMAGES
archipelago-kit/refs/16-day-sunset-night.png
archipelago-kit/refs/06-lighthouse.png

IMPLEMENT
1. Make a single time controller for sky, directional light, hemisphere fill, fog, water highlights and emissions. Trial 20 minutes with 8 day, 4 sunset, 6 night, 2 sunrise. Blend continuously across midnight. Offer manual hold at Port Authority without changing real clock.

2. Keep red and green channel lamps distinct. Use emissive windows and local reflections before real point lights. Sweep beacon at night and enable modest wake glow. Keep controls legible throughout.

3. After user gesture enable optional spatial sound. Crossfade water, motor by throttle, market, cave and buoys. Pool sources. Persist mute and silence on tab hide. Track audio rights alongside models.

ACCEPTANCE
Inspect same launch camera in all three states and during wrap. Dock at night. Confirm no stacked sound after repeated visits and mute persists.

Apply AGENTS.md checks. If passed update checkpoint to D03. Otherwise keep D02 active and record exact remaining step. Stop here.

## D03  |  Weather presets and transitions

OPEN ONLY THESE IMAGES
archipelago-kit/refs/17-dynamic-weather.png

IMPLEMENT
1. Start clear on first visit. Build a weather state independent of daylight. Blend over 15–30 seconds. Trial weights clear 60, cloudy 15, rain 12, fog 8, storm 5 if automatic mode is used. Offer manual setting in Observatory.

2. Use local pooled rain, ripple normals, material wetness, distance fog and wind-driven wave amplitude shared with boat. Restore dry surfaces gradually. Keep fog lamps and next marker visible. Cap storm motion near docks. Shelter interiors.

3. Make lightning optional, distant and subdued. Disable flashes and extra camera motion under reduced effects or reduced motion. Avoid sudden audio spikes. Keep weather changes out of timed races.

ACCEPTANCE
Compare fixed camera in three states at day and night. Restore clear mid-transition. No stale fog, rain indoors, invisible markers or loss of control.

Apply AGENTS.md checks. If passed update checkpoint to E01. Otherwise keep D03 active and record exact remaining step. Stop here.

## E01  |  Accessibility and content review

OPEN ONLY THESE IMAGES
archipelago-kit/refs/02-project-island.png
archipelago-kit/refs/14-physical-chart.png

IMPLEMENT
1. Walk through HTML and 3D routes with keyboard only, existing touch and pointer. Verify semantic actions, focus return, dismiss paths, readable labels, portrait safe areas, reduced motion, independent mute and recovery. Do not introduce a permanent HUD.

2. Audit real project screenshots, PR links, employment facts, public résumé, email, attribution and external destinations. Exclude private source files and unapproved data. Search visible strings and metadata for superseded branding.

ACCEPTANCE
Reach work and contact without WebGL. Test direct case URL after refresh, browser Back and loss of graphics. Record any content waiting on owner verification.

Apply AGENTS.md checks. If passed update checkpoint to E02. Otherwise keep E01 active and record exact remaining step. Stop here.

## E02  |  Profile and optimize

OPEN ONLY THESE IMAGES
archipelago-kit/refs/12-ocean-shaders.png
archipelago-kit/refs/16-day-sunset-night.png

IMPLEMENT
1. Use production preview and repeat the same 30-second trip from Home through boost, docking and gallery. Log hardware, browser, resolution, DPR, real vs emulated device, cold transfer, first usable controls, median and p95 frame time, draw calls and resource counts. Compare night and storm.

2. Trial targets 60 fps desktop and 30 phone, critical compressed transfer under 8 MB and input ready within 5 seconds at 20 Mbps and 60 ms latency. Record measured results rather than assumptions. Separate actual phone tests from software rendering.

3. Fix one measured bottleneck per substep. Try deferred media, instancing, LOD, lower shadow resolution, capped pixel ratio or smaller particle pools. Use sustained slow frames and recovery delay to avoid oscillation. Preserve steering and marker visibility. Re-run same route and compare images.

ACCEPTANCE
Report before and after, outstanding target gaps and results after five exhibit cycles. Verify no unbounded growth, no broken recovery on tab resume or resize.

Apply AGENTS.md checks. If passed update checkpoint to E03. Otherwise keep E02 active and record exact remaining step. Stop here.

## E03  |  Release rehearsal

OPEN ONLY THESE IMAGES
archipelago-kit/refs/22-master-world.png
archipelago-kit/refs/15-opening-sequence.png

IMPLEMENT
1. Run installed build, lint, type and test scripts as available. Serve built output using the project's preview command. Confirm host base path, direct links, asset MIME and case-sensitive filenames, error fallback and reload. Inspect deployment directory for private files, original sheets, plans and accidental large downloads.

2. Travel all seven berths, both mangrove branches, cave, wreck and arch. Finish and abandon a race. Test first and repeat visits, discovery persistence, portrait, desktop and quick HTML navigation. Verify controls after context loss and restoration.

3. Review R22 overhead and R15 launch plus each implemented location in its own matched view. Fix specific regressions one at a time. Record remaining limitations in checkpoint. Do not publish.

ACCEPTANCE
Record build result, verified routes, performance, known limitations and release blockers. Set DONE only for the verified scope.

Apply AGENTS.md checks. If passed update checkpoint to DONE. Otherwise keep E03 active and record exact remaining step. Stop here.

