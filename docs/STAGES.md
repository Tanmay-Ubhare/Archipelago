# Tanmay’s Archipelago · Stage cards

Read AGENTS.md at the repository root. The active stage lives in docs/NEXT.md. Read only its card and the relevant sections of its listed specifications. All specification paths below are relative to docs/. The log is created at Stage 00.

## Session prompts

**First run** — Read AGENTS.md and docs/NEXT.md. Complete Stage 00 only. Leave application code untouched. Save the checkpoint.

**Resume** — Follow AGENTS.md. Continue only the active stage in docs/NEXT.md. Check existing edits first, verify the change and save the next checkpoint.

**Small budget** — Do only the first pending action in docs/NEXT.md. Split it if needed. Save progress before long commands. Keep the same stage if unfinished.

**After interruption** — Reconcile docs/NEXT.md with the end of docs/BUILD-LOG.md, relevant changes and untracked files. Preserve all work. Check the last completed action and save the first incomplete one before proceeding.

## Acceptance and test reference

First playable checkpoint is 15. Check visual quality at 19. Finish published stories at 24, routes at 30 and the local release candidate at 35. Optional stages 36–40 are independent. Run the relevant release checks again after each.

For the short route, head north for about eight seconds, approach the project pier, dock, read for five seconds, close, turn away, make an S turn and reset. Use a 30-second recording for comparison. Record actual elapsed times and route differences.

Aim for a cold playable transfer under 8 MB and control within five seconds at 20 Mbps with 60 ms latency. Target 60 FPS on desktop and at least 30 FPS on a representative midrange phone. Record real hardware separately from emulation. Check 1440 × 900, 1024 × 768, 390 × 844 and 844 × 390.

## Phase 0 — Set up a recoverable workspace

Before building, establish what already works.

### Stage 00 — Baseline and checkpoint

**Read** — No extra specification

**Scope** — docs/NEXT.md and docs/BUILD-LOG.md

Read applicable repo instructions, git status, the package manifest and hosting config. Identify the existing app entry, package manager and baseline build command. Run the existing build if available. Update the supplied docs/NEXT.md and create docs/BUILD-LOG.md if absent. Use the log format in AGENTS.md. Record existing failures separately. Leave app code untouched.

**Acceptance check** — The checkpoint names the correct working directory, baseline result and next stage. An empty folder is recorded as a fresh project.

### Stage 01 — Isolate the new experience

**Read** — No extra specification

**Scope** — app entry, route and package scripts

For an empty folder initialize Vite with strict TypeScript. In an existing app preserve its framework, lockfile and homepage. Add a separate /sea/ entry using its routing conventions. Start with a semantic heading for Tanmay Ubhare and a working link to the work section. Record exact dev, typecheck and build commands.

**Acceptance check** — Open the development URL and follow the link. Verify any previous homepage still works and the production build succeeds or matches documented baseline failures.

### Stage 02 — Create one content source

**Read** — CONTENT.md

**Scope** — content data and validation test

Define typed records for profile, projects, roles, skill groups, contributions and public links. Read the Candidate sources and content section. Use stable slugs. Start with the supplied name and profile URLs. Separate draft records from published content. Exclude missing links and unverified descriptions. Keep source documents outside the served tree.

**Acceptance check** — A small test rejects duplicate slugs and excludes draft data from output. Inspect public assets for private documents.

### Stage 03 — Make the reading view work first

**Read** — UI.md, CONTENT.md

**Scope** — HTML view and base styles

Build the responsive Quick Portfolio from published records. Include semantic navigation, readable headings and visible keyboard focus. Hide empty sections. Make the HTML available before initializing any renderer. Use normal vertical scroll. Preserve browser Back behaviour.

**Acceptance check** — At 390 px and 1440 px, reach GitHub and LinkedIn by keyboard. Check that no Three.js import is needed for this path.

## Phase 1 — Create the first playable scene

Finish a readable view before refining surface detail.

### Stage 04 — Lazy 3D entry

**Read** — UI.md

**Scope** — app mode controller and renderer lifecycle

Add an Explore by boat action. Dynamically load Three.js only on entry. Mount one canvas and one render loop. Provide a loading state, visible return action and an error path to Quick Portfolio. Pause on hidden tabs and dispose resources on exit.

**Acceptance check** — Enter and exit three times. Verify one canvas when active and zero when closed. Simulate renderer failure and recover to the reading view.

### Stage 05 — Lock the camera composition

**Read** — DESIGN.md, WORLD.md

**Scope** — camera and starter scene

Use metres, Y up and north along negative Z. Put the boat marker at the origin. Frame it near the lower centre with a clear lane towards a yellow crane at Z −64. Block in a left jetty and distant coast. Use a perspective camera pitched about 45 degrees downward. Adapt the composition to portrait rather than cropping the route.

**Acceptance check** — Save or inspect 1440 × 900 and 390 × 844 views. The boat, jetty edge and first destination are visible without overlapping the interface.

### Stage 05.5 — First playable crossing

**Read** — PHYSICS.md

**Scope** — Early controls, camera, environmental motion, wake and collisions in the approved Stage 05 scene

Keep the opening shot, 3D models, palette, lighting, lazy entry and single loop. Add fixed-step propulsion, steering, braking, boost and R to reset at Home. Follow the launch with a damped camera, drag orbit and wheel zoom. Animate the launch, buoys, water, highlights and palms. Add a temporary wake and hull clearance against land, rocks, docks and the play boundary. Complete the water and check geometry behind the opening camera.

**Acceptance check** — Inspect a full orbit. Test keyboard, zoom, reset, collisions, visibility changes and frame-rate independence. Measure the first crossing, verify Quick Portfolio and build production. Stop before Stage 06.

### Stage 06 — Shape the motorboat

**Read** — DESIGN.md, PHYSICS.md

**Scope** — boat model and transform anchors

Replace the marker with an original tapered ivory hull, orange gunwale, recessed cockpit, deck, rail and outboard. Keep the root at the waterline, bow facing north and a separate visual child for future rocking. Define two local stern points for wake emitters.

**Acceptance check** — Inspect from above and both sides. The bow direction agrees with the camera and the stern points sit behind the hull. Record hull width and length.

### Stage 07 — Give water a sense of depth

**Read** — OCEAN.md, DESIGN.md

**Scope** — ocean geometry, mask and fragment shader

Create a near water mesh and cheaper far surface. Use a simple authored shoreline-distance mask to blend pale turquoise shallows, teal and deep blue. Add view-dependent Fresnel colour and restrained sun glints. Prevent a visible seam at the mesh boundary. Keep the surface flat for this stage.

**Acceptance check** — Inspect the near shore and horizon at two camera distances. No obvious tile lines, clipping or shader errors.

### Stage 08 — Synchronize waves and buoyancy

**Read** — OCEAN.md, PHYSICS.md

**Scope** — wave sampler, vertex shader and hull pose

Refine the Stage 05.5 water motion and rocking in the existing loop. Share the simulation clock and three wave parameters between GLSL and TypeScript. Sample bow, stern and sides for heave, pitch and roll in place of the provisional tilt. Keep the camera independent. Add a development-only freeze-time option.

**Acceptance check** — Check known sample heights at zero and fixed times. Freeze at three points in the cycle. Inspect water contact and a steady horizon.

## Phase 2 — Make movement feel right

End with a tested crossing from the home jetty to the first pier.

### Stage 09 — Keyboard propulsion

**Read** — PHYSICS.md

**Scope** — input state, simulation step and replay test

Tune the existing Stage 05.5 fixed-step propulsion and input adapter. Retain the 60 Hz accumulator, capped catch-up, W/S and arrows, coast, Shift boost, Space brake and input clearing. Verify the 8/13/3 m/s limits and expand replay coverage.

**Acceptance check** — Replay identical timed input at 30, 60 and 120 render FPS. Final positions should agree within 0.25 m. Refocusing must not leave throttle held.

### Stage 10 — Steering and camera follow

**Read** — PHYSICS.md

**Scope** — steering and camera controller

Refine Stage 05.5 steering, low-speed response, follow damping, obstruction handling, drag orbit and clamped zoom. Tune visual bank, swivel the engine and provide a camera recenter action independent of respawn. Keep wave tilt out of the camera.

**Acceptance check** — Perform a full turn, reverse, stop and recenter. Record the time for a straight 64 m crossing. Aim for 6–10 seconds from rest.

### Stage 11 — Touch steering

**Read** — PHYSICS.md, UI.md

**Scope** — touch controls and input adapter

Extend the existing input adapter and orbit handling with independent pointer IDs, left thumb joystick and dead zone, right thumb brake and boost, free-area orbit and pinch zoom. Retain cancellation, rotation and blur handling. Scope touch-action restrictions to the play surface.

**Acceptance check** — Test two simultaneous controls, releasing fingers in both orders and rotating the viewport. Verify Quick Portfolio still scrolls. Label emulated tests separately.

### Stage 12 — Draw a curved wake

**Read** — OCEAN.md, PHYSICS.md

**Scope** — wake geometry and reset hook

Refine the temporary Stage 05.5 wake into two curved, speed-scaled stern ribbons. Reuse the bounded history, fade and reset hooks. Stop emitting at rest and clear on teleport. Add a small fixed pool of bow spray only if the wake already works.

**Acceptance check** — Make an S turn, stop and reset. Foam follows the old path and fades. There is no line across the sea after reset. Buffer count remains bounded.

### Stage 13 — Register docks and safe water

**Read** — WORLD.md

**Scope** — world registry and geometry tests

Promote the Stage 05.5 harbour positions and collision footprints into the typed registry using WORLD.md. Each entry owns an ID, safe water position, facing, approach direction, land bounds, interaction radius and content key. Add a development overlay for bounds. Keep unbuilt destinations disabled.

**Acceptance check** — A test verifies every enabled spawn and hull clearance, unique IDs and an unobstructed home-to-project channel. The debug overlay is absent from production.

### Stage 14 — Collisions and recovery

**Read** — WORLD.md, PHYSICS.md

**Scope** — collision solver and respawn

Refine the existing Stage 05.5 hull contacts, sliding and boosted corner handling against registered bounds. Verify coverage against the final hull. Extend Home reset to nearest-safe-dock recovery with R and a visible action. Retain the shared velocity, input, wake and camera reset.

**Acceptance check** — Boost into a corner, slide along the dock and recover. Confirm a safe spawn without instant re-collision or stuck controls.

### Stage 15 — First complete docking loop

**Read** — PHYSICS.md, UI.md

**Scope** — interaction state and dock panel

Build docking on the playable crossing and existing controller. Enable Home and Projects. Show one nearest prompt inside 9 m and hide outside 12 m. Press E, Enter or tap to align to a safe berth. Freeze steering while reading. Show real available content or route to the existing published work view. Restore focus, heading and camera when closed.

**Acceptance check** — Sail from home, pass the pier without entering, turn back, dock, close and sail away. Test Escape and touch. Record this as the first complete docking checkpoint.

## Phase 3 — Polish Home Harbour

Use this harbour as the visual standard for all later islands.

### Stage 16 — Build the Konkan shoreline

**Read** — WORLD.md, OCEAN.md, DESIGN.md

**Scope** — home terrain, jetty and foam mask

Sculpt stepped laterite edges, a short sand pocket, wet rocks, stone steps and the timber jetty. Match visual edges to the collision shapes and shoreline mask. Vary plank lengths and add supports beneath them. Leave the northern channel open.

**Acceptance check** — Inspect from the normal view and water level. Check for floating posts, visibly submerged decking and invisible barriers.

### Stage 17 — Give the harbour an identity

**Read** — DESIGN.md, WORLD.md

**Scope** — home architecture and props

Build a tiled boathouse with deep eaves, roof ridges, shutters and a legible Tanmay Ubhare sign. Group coconut palms and a moored fishing boat on the left. Add ropes, nets and fenders at different scales. Batch repeated pieces. Reserve the middle for clear water.

**Acceptance check** — At thumbnail size the boat, boathouse and crane read as three separate shapes. Check that the name is visible without covering the route.

### Stage 18 — Finish lighting and the first frame

**Read** — DESIGN.md, UI.md

**Scope** — lighting, opening view and poster

Set warm late-afternoon light, cool sky fill, contact shadows and distance haze. Keep bright highlights off text. Match a lightweight opening poster to the live camera using a real scene capture when available. On first launch show a brief movement hint and remove it on input. Respect reduced motion.

**Acceptance check** — Compare poster and live view on desktop and portrait. Check for camera jump, duplicate headings, poor contrast and unreadable hints. Save the strongest reference view locally.

### Stage 19 — Review the playable slice

**Read** — DESIGN.md, PHYSICS.md, UI.md

**Scope** — one affected component and review notes

Run the short route in the Acceptance and test reference at the top of STAGES.md. Compare opening, S turn and arrival frames. Identify and fix the single biggest issue affecting navigation or visual clarity. Record remaining issues separately. Keep changes scoped to one cause.

**Acceptance check** — Confirm a new visitor can depart, identify the pier, read a panel and return to Quick Portfolio. Record screenshots or explicitly record missing visual verification.

## Phase 4 — Bring real portfolio work into the world

Ship useful evidence before optional scenery.

### Stage 20 — Verify the content inventory

**Read** — CONTENT.md

**Scope** — content records and private missing-items list

Use the supplied résumé and approved project materials if present. For each candidate in CONTENT.md classify it as publishable, draft or missing evidence. Confirm responsibility, current status, public links and screenshots. Include only verified skill groups and roles. Never change a featured repository. If materials are absent, keep draft details private and continue with known links.

**Acceptance check** — Published data contains no invented results, unapproved private contact details, lorem ipsum or fake links. Record unavailable evidence without copying sensitive text.

### Stage 21 — Finish one flagship case study

**Read** — CONTENT.md, UI.md

**Scope** — case study renderer and one project record

Choose the strongest verified project, preferably Jewellery AI if supported. Write the problem, personal contribution, one engineering trade-off, outcome and verified stack. Add a real screenshot with alt text if available. Use an accessible before/after control only with an approved matched pair. If no project is verified, build and test the template with a private fixture only.

**Acceptance check** — The same case study renders in a dock panel and Quick Portfolio. Keyboard users can operate any comparisons. No test fixture reaches production.

### Stage 22 — Build Project Island

**Read** — WORLD.md, CONTENT.md

**Scope** — project island model and dock mapping

Model a yellow crane, open pier and a recognisable physical exhibit for the flagship. Place the boat in safe water in front of it. Connect the model and dock prompt to the same record. Use the visual scale and shading of Home Harbour. Keep a comfortable turning basin.

**Acceptance check** — Hold forward from spawn. The crane stays visible and the first case opens at the correct dock. If content is pending, hide empty actions and record the release blocker.

### Stage 23 — Add the remaining exhibits

**Read** — WORLD.md, CONTENT.md

**Scope** — one exhibit and one record per run

Repeat this stage for one verified project per session. Use a school for Smart Classroom, a radio lab for a chatbot or a customs shed for OCR if the evidence supports it. Give each its own approach, camera focus and stable slug. Keep Just Chambers under Experience unless separately approved. Track processed slugs to prevent repeats.

**Acceptance check** — The newly added exhibit opens its own record in both modes. Previously completed exhibits still work. If no eligible records remain, advance to 24.

### Stage 24 — Make stories shareable

**Read** — UI.md, CONTENT.md

**Scope** — routing and panel focus tests

Give each published project a stable URL using the existing router or a hash route compatible with static hosting. Support direct opening without mounting WebGL. Manage Back, Escape, focus return and retained boat position. Add next and previous actions only when multiple projects exist.

**Acceptance check** — Reload a deep link, copy it to a fresh tab, use Back twice and open an invalid slug. Confirm there are no navigation traps or blank pages.

## Phase 5 — Expand the archipelago

Add only one destination per work session.

### Stage 25 — Nautical chart and travel

**Read** — WORLD.md, UI.md

**Scope** — map projection and travel state

Derive a north-up chart from registry bounds. Plot enabled destinations, current position and heading. Offer keyboard-selectable names, a visible travel action, M and Escape. Pause boat input on the chart. Load the destination before moving. Reuse the safe reset path and keep the previous scene on failure.

**Acceptance check** — Test negative coordinates, both active docks, rapid open and close, cancellation and failed loading. The chart never sends the boat into land.

### Stage 26 — Lighthouse and contact

**Read** — WORLD.md, CONTENT.md

**Scope** — lighthouse model and contact view

Build a striped lighthouse, laterite cliff and stone landing. Enable the contact dock and chart marker. Use supplied GitHub and LinkedIn links. Add only approved public email and résumé assets. Include a direct contact action from Quick Portfolio. Use a simple dusk-ready emissive lens.

**Acceptance check** — Travel by boat and chart. Confirm links lead to correct profiles, absent fields are hidden and no personal source document is bundled.

### Stage 27 — Technology and skills

**Read** — WORLD.md, CONTENT.md

**Scope** — technology island and skills view

Build an observatory dome with a compact workshop. Group verified tools around what Tanmay actually built and link each group to a supporting project when possible. Use readable HTML in the panel. Enable the dock only when content exists.

**Acceptance check** — Check each skill group against published work. Verify the dome silhouette, safe entry and reading layout on a phone.

### Stage 28 — Experience and roles

**Read** — WORLD.md, CONTENT.md

**Scope** — experience island and role list

Build a port authority office with a clock tower. Render verified roles, dates, responsibilities and approved details. Keep unpublished client information out of the site. If no public role is available, keep this destination disabled and log the dependency.

**Acceptance check** — Cross-check the reading and sailing views. Verify the clock tower remains distinguishable from the lighthouse and dock approach is clear.

### Stage 29 — Open-source shipyard

**Read** — WORLD.md, CONTENT.md

**Scope** — shipyard and contribution records

Build an unfinished ribbed hull and a workbench per verified contribution. Check candidate pull requests against the public records when accessible. Show problem, actual change, test evidence if known and an exact link. If verification is unavailable, keep unsupported claims hidden.

**Acceptance check** — Open each contribution from the correct workbench and verify the link target. Check no workbench claims a merge without evidence.

### Stage 30 — Connect and test all routes

**Read** — WORLD.md, UI.md

**Scope** — route markers, asset lifecycle and travel tests

Use paired buoys and distinct silhouettes to guide turns. Add one-tap landmark selection to the chart travel flow. Load detailed models only near the boat and keep lightweight distant markers. Disable or hide empty destinations consistently. Do not add new islands.

**Acceptance check** — Check each enabled dock by steering and travel. Travel ten times and check listener, canvas and geometry counts for continuing growth. Retry one failed load.

## Phase 6 — Make the core release reliable

Finish these checks even if every optional feature is skipped.

### Stage 31 — Accessibility and motion

**Read** — UI.md

**Scope** — accessible UI and reduced-motion rules

Audit focus order, visible focus, dialog names, close actions, contrast and keyboard access. Use reduced motion to remove camera sweeps, bobbing and excessive effects. Ensure scroll works inside panels and all professional information is reachable without driving.

**Acceptance check** — Use only Tab, Enter, arrows and Escape from landing to a case study and contact. Repeat with reduced motion and unavailable WebGL.

### Stage 32 — Profile a production build

**Read** — No extra specification

**Scope** — performance notes and development-only profiler

Run a built preview. Use the Acceptance and test reference at the top of STAGES.md. Measure a cold load, time to control and a repeatable 30-second route. Record resolution, device, browser, bytes, frame times, draw calls and texture counts where available. Identify the most expensive measured issue. Avoid speculative rewrites.

**Acceptance check** — A concise baseline records actual measurements, unavailable checks and the first optimization target. Distinguish software rendering from real GPU results.

### Stage 33 — Fix the largest measured cost

**Read** — No extra specification

**Scope** — one measured performance bottleneck

Address one measured bottleneck using lazy loading, instancing, compressed assets, pixel-ratio limits or cheaper shadows as appropriate. Keep the same camera, route and device for comparison. If measurements are unavailable, verify bundle composition and defer speculative changes.

**Acceptance check** — Compare before and after metrics and matching visuals. Retain a change only if it improves the target without an unacceptable regression.

### Stage 34 — Mobile quality and fault recovery

**Read** — UI.md

**Scope** — graphics settings and error handling

Add Low, Medium and High presets with a manual override. Scale pixel ratio, shadow resolution and spray counts. Keep input responsiveness and labels intact. On context loss, provide a path to the reading view and a clean retry. Avoid quality oscillation.

**Acceptance check** — Check portrait, tablet and landscape layouts, interrupted loads, background tabs and a low-quality run. Confirm no duplicate renderer after retry.

### Stage 35 — Release candidate

**Read** — UI.md, CONTENT.md

**Scope** — release checklist and README

Read the Acceptance and test reference above. Build and preview locally. Verify the short route, public URLs, metadata, favicon, approved résumé, asset licences and hosting paths. Check deep-link reloads and ensure no private files, debug helpers or draft data ship. Document local commands, Cloudflare hosting assumptions and rollback. Do not publish.

**Acceptance check** — Record pass, fail or untested for each release check. List exact blockers and the local preview command. Mark the core plan complete only when its required checks pass.

## Phase 7 — Optional additions after the core build

Choose any one. Keep the default experience fully usable without it.

### Stage 36 — Sound and horn

**Read** — UI.md, PHYSICS.md

**Scope** — audio controller and sound controls

After a user gesture add engine pitch and water hiss tied to speed. Add H for horn, a visible mute control and preferences with safe storage fallback. Use owned or licensed audio or simple synthesis. Suspend hidden-tab sound and prevent duplicate loops.

**Acceptance check** — Test silent initial load, mute, reload, repeated docking and tab switching.

### Stage 37 — Dusk and lamps

**Read** — DESIGN.md

**Scope** — lighting presets and lamp toggles

Add a user-selected dusk preset with warm windows, marker lights and a rotating lighthouse beam. L controls the boat lamps. Keep late afternoon as default and limit expensive dynamic lights.

**Acceptance check** — Every route stays readable at dusk. Reduced motion stops distracting rotation. Compare frame time before and after.

### Stage 38 — Marine encounter

**Read** — OCEAN.md

**Scope** — fish behaviour and instancing

Add one small school of fish that parts near the bow. Use a bounded instance count and a cheap distance test. Keep the main route and labels readable. Disable the effect on Low and in reduced motion.

**Acceptance check** — Approach twice and return after travel. Population stays bounded and no animation leaks into the reading view.

### Stage 39 — Hidden inlet

**Read** — WORLD.md

**Scope** — secret inlet and discovery state

Add the optional rock arch and a single keepsake. Store a versioned discovery flag locally with an in-memory fallback. Keep professional information independent of discovery. Avoid chart spoilers until the inlet is found.

**Acceptance check** — Check a first visit, repeat visit, disabled storage, corrupt storage and respawn.

### Stage 40 — Boat time trial

**Read** — WORLD.md, PHYSICS.md

**Scope** — race state and gate tests

Add an optional buoy circuit with a start action, directional gates, local best time and exit. Use simulation time and pause on hidden tabs. Invalidate the run after teleport or respawn. Avoid online accounts or leaderboards.

**Acceptance check** — Test reverse gate entry, skipped gates, restart, hidden tab, exit and chart travel. Confirm portfolio access remains available.

