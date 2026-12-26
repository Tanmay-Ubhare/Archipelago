# Tanmay’s Archipelago · A session-by-session Codex build

**36 core stages · 5 optional stages · one task per chat**

Build an original playable 3D coastal portfolio for Tanmay Ubhare. A visitor pilots a small motorboat from a Konkan fishing harbour to project exhibits, or reads the same work immediately in a vertically scrolling Quick Portfolio.

## Start here

1. Put this file in the portfolio repository root as **Tanmay-Archipelago-Staged-Build.md**. Keep it outside the public assets folder. This guide stands on its own. The earlier plan is optional background.
2. Paste the **first session** prompt below. After that, paste the **normal session** prompt in each new Codex chat. A session can finish early. No stage has a guaranteed token cost.
3. Codex keeps the next action in **docs/NEXT.md** inside the repository. Save or commit that file with your work when switching machines or branches. A fresh chat needs the same workspace and edits.
4. For the smallest input, paste only the relevant stage card with the execution rules and current checkpoint. Never paste the entire chat history. If you hit a limit mid-edit, use the recovery prompt.

### First session

```text
Work in the portfolio repository. Read its applicable instructions. From Tanmay-Archipelago-Staged-Build.md read only the execution rules, checkpoint format and Stage 00. Implement Stage 00 only. Create the two progress files before doing any app work. Do not scaffold or install anything until Stage 01. Stop after the checkpoint and give me a short result.
```

### Normal session

```text
Resume Tanmay’s Archipelago. Read docs/NEXT.md and check git status first. From Tanmay-Archipelago-Staged-Build.md extract only the execution rules and the single stage named in NEXT.md. Use a line-range reader, not a full-file dump. Follow the checkpoint if this is a partial stage. Work only on that stage. Test it, save the checkpoint and stop. If the previous run ended unexpectedly, reconcile existing changes before editing. Reply in 80 words or fewer.
```

### Recovery after a hard cutoff

```text
The previous session stopped unexpectedly. Inspect docs/NEXT.md, git status including untracked files, staged and unstaged diff summaries, and only the files relevant to the active stage. If NEXT.md is missing, inspect the end of docs/BUILD-LOG.md and the existing work before recreating it. Extract the execution rules and active stage only. Preserve unrelated changes. Never reset, clean, stash or recreate the project. Determine which acceptance checks already pass. Save the first incomplete action to NEXT.md immediately. Finish only that action if practical, run its narrowest check and save the next checkpoint. Do not assume incomplete work needs to be redone.
```

### Very low budget

```text
Read docs/NEXT.md. Do only its first pending action. If too broad, split it into A, B and C in that file and do A only. Save the checkpoint before a long command. Run one targeted verification. Leave the stage PARTIAL until all acceptance checks pass. Return the result and exact next action in four lines or fewer.
```

### Execution rules

- Read applicable project instructions. Treat the numbered cards as bounded implementation prompts. Use the repository’s existing stack and package manager. For a fresh app use strict TypeScript, Vite, Three.js, WebGL2, GLSL and semantic HTML/CSS. Add libraries only when the task needs them.
- Read the active card, its relevant source files and a specific reference table only if needed. Skip old chat history, whole-repo dumps, lockfile contents, generated assets and full build logs. Use focused searches and concise failure excerpts.
- Before editing, set NEXT.md to IN_PROGRESS with the current stage, intended files and first action. Write another checkpoint after each working substep and before expensive tests. A hard cutoff may give no warning.
- For a large card, split it into A for the smallest implementation, B for integration and C for verification. Complete one substep per short chat. Save the next substep with the same stage number. Avoid unrelated cleanup.
- Run the narrowest meaningful check for each change. Run a production build for dependency or bundler changes and at stages 03, 08, 15, 19, 24, 30 and 35. Record actual outcomes. Never report a screenshot, browser or device test that was not performed.
- If the check fails, keep the stage active and record the smallest reproducible failure. If a browser or physical device is unavailable, record the missing check as UNTESTED. Continue independent tasks with the gap in the log. Never silently pass a release blocker.
- On completion append a short line to BUILD-LOG.md and replace NEXT.md with the next task. Advance numerically except for repeatable Stage 23. Stop after Stage 35 unless an optional task is requested. After any optional change rerun relevant release checks.
- Preserve existing work and featured projects. No automatic deployment, pushing, destructive Git commands or public sharing. Keep personal source materials private. Never invent content or metrics.
- Reply with stage ID, result, check and next action. Keep the reply under 80 words. Give more detail only for a blocker that requires a decision.

### Checkpoint format

Keep NEXT.md small, ideally under 180 words. Overwrite the current snapshot. Keep history in BUILD-LOG.md. The example illustrates a partial stage, not actual progress.

```markdown
# Next session
Stage: 12
Status: PARTIAL
Step: B
Goal: Make the wake follow the old path through turns.
Done: Stern anchors emit bounded world-space samples.
Next action: Connect the sample pairs into a fading ribbon.
Relevant files: [actual paths only]
Run: [exact command and working directory]
Last check: [actual test result or UNTESTED]
Remaining: S-turn, fade at rest, respawn without a streak.
Keep: Boat root at waterline. Camera does not inherit hull roll.
Blocker: None
```

Keep each build log entry to a single line. For example, use the following pattern.

```text
[stage / substep] | result | files | verified by | open gap | next
```

### Read just one stage

The stage headings use two digits. Codex can use this PowerShell snippet from the repository root. Change the ID to the current stage. It prints only the execution rules and that card.

```powershell
$stage = '12'
$show = $false
foreach ($line in Get-Content -LiteralPath './Tanmay-Archipelago-Staged-Build.md' -Encoding UTF8) {
    if ($line -match '^#{2,3} ') {
        $show = ($line -eq '### Execution rules') -or ($line -match "^### Stage $stage ")
    }
    if ($show) { Write-Output $line }
}
```

The equivalent command for Bash is below.

```bash
awk -v id=12 '/^## / || /^### / {p=($0=="### Execution rules" || index($0,"### Stage " id " ")==1)} p' Tanmay-Archipelago-Staged-Build.md
```

## Milestones and stopping points

| Stages | What you can actually use at the end |
|---|---|
| 00–03 | A separate portfolio route with a readable HTML fallback |
| 04–08 | A composed motorboat scene floating on animated water |
| 09–15 | **First playable build** with steering, touch, wake, collisions and docking |
| 16–19 | A polished harbour you can judge before expanding the world |
| 20–24 | A project gallery with verified stories and shareable links |
| 25–30 | Navigable islands, chart travel and contact links |
| 31–35 | Tested local release candidate with documented limitations |
| 36–40 | Optional sound, dusk, fish, a secret and racing in any order |

**Best stopping point for limited tokens** — Finish 15 before commissioning more scenery. Finish 24 before adding games. If one stage repeatedly fails, spend the next session reproducing the failure and writing a test. Keep the rest of the build intact.

## Reference tables for relevant stages only

### Art direction

Use an original, polished miniature of the Konkan coast. Think terracotta roofs, red laterite stone, coconut palms, sun-bleached timber and warm afternoon shadows. The ivory boat with orange trim is the brightest foreground object. The yellow project crane is the main destination. Place the jetty left and keep the water lane open. Use gentle bevels, contact shadows and restrained details. Avoid stock dashboard cards, neon glass, giant floating logos and anime avatars.

Use deep blue #075985, lagoon #0891B2, shallows #67E8D5, foam #F0FDFA, sand #F5D6A1 and orange #F97316. Set reading panels in dark ink #102D38 on warm paper #FFF9ED. Use readable sans-serif type. No separate education or achievement section.

### World registry

Coordinates are starting points in metres for safe water, not island centres. North is negative Z. Convert typographic minus signs to numeric negatives in code. Move a dock if its hull clearance fails. Keep disabled destinations out of the chart.

| ID | X | Z | Purpose |
|---|---:|---:|---|
| home | 0 | 0 | About and onboarding |
| projects | 0 | −64 | Featured work |
| technology | 72 | −45 | Skills |
| experience | 85 | 35 | Roles |
| open-source | −73 | −40 | Contributions |
| lighthouse | −52 | 46 | Contact and approved résumé |
| secret | −110 | 65 | Optional discovery |

### Candidate sources and content

Use [Tanmay’s GitHub](https://github.com/Tanmay-Ubhare) and [LinkedIn](https://www.linkedin.com/in/tanmay-ubhare/) as supplied profile links. Candidate exhibits include Jewellery AI, Smart Classroom, AI Chatbot and Invoice OCR. Check Just Chambers as a possible experience entry. Check TrueCharts Domain Calculator PR 41 and Mass AI Atlas PR 62 against public records before using them. These are leads, not publication approval. Omit unsupported claims. Keep private documents and credentials out of source control and public builds.

### Short route and test matrix

- **30-second route** — Start at Home. Accelerate north for about 8 seconds, approach the pier, dock and read for 5 seconds. Close, turn away, make an S turn, then respawn. Record actual elapsed time and changes to the route.
- **Layout** — 1440 × 900 desktop, 1024 × 768 tablet, 390 × 844 phone and 844 × 390 landscape. Include keyboard-only, touch, reduced motion, no WebGL and interrupted asset loading.
- **Targets** — Initial playable transfer under 8 MB, control within 5 seconds at 20 Mbps and 60 ms latency, desktop 60 FPS and representative midrange phone 30 FPS or better. Treat these as targets. Record real device measurements separately from emulation.
- **Release** — Verify public content, accessible navigation, deep links, no duplicate loops, no secret files, safe spawns, working contact links and a production preview. Separate unresolved issues from confirmed passes.

## Phase 0 — Set up a recoverable workspace

Before building, establish what already works.

### Stage 00 — Baseline and checkpoint

**Scope** — docs/NEXT.md and docs/BUILD-LOG.md

Read applicable repo instructions, git status, the package manifest and hosting config. Identify the existing app entry, package manager and baseline build command. Run the existing build if available. Create docs/NEXT.md and docs/BUILD-LOG.md using the templates. Record existing failures separately. Leave app code untouched.

**Acceptance check** — The checkpoint names the correct working directory, baseline result and next stage. An empty folder is recorded as a fresh project.

### Stage 01 — Isolate the new experience

**Scope** — app entry, route and package scripts

For an empty folder initialize Vite with strict TypeScript. In an existing app preserve its framework, lockfile and homepage. Add a separate /sea/ entry using its routing conventions. Start with a semantic heading for Tanmay Ubhare and a working link to the work section. Record exact dev, typecheck and build commands.

**Acceptance check** — Open the development URL and follow the link. Verify any previous homepage still works and the production build succeeds or matches documented baseline failures.

### Stage 02 — Create one content source

**Scope** — content data and validation test

Define typed records for profile, projects, roles, skill groups, contributions and public links. Read the Candidate sources and content section. Use stable slugs. Start with the supplied name and profile URLs. Separate draft records from published content. Exclude missing links and unverified descriptions. Keep source documents outside the served tree.

**Acceptance check** — A small test rejects duplicate slugs and excludes draft data from output. Inspect public assets for private documents.

### Stage 03 — Make the reading view work first

**Scope** — HTML view and base styles

Build the responsive Quick Portfolio from published records. Include semantic navigation, readable headings and visible keyboard focus. Hide empty sections. Make the HTML available before initializing any renderer. Use normal vertical scroll. Preserve browser Back behaviour.

**Acceptance check** — At 390 px and 1440 px, reach GitHub and LinkedIn by keyboard. Check that no Three.js import is needed for this path.

## Phase 1 — Create the first playable scene

Finish a readable view before refining surface detail.

### Stage 04 — Lazy 3D entry

**Scope** — app mode controller and renderer lifecycle

Add an Explore by boat action. Dynamically load Three.js only on entry. Mount one canvas and one render loop. Provide a loading state, visible return action and an error path to Quick Portfolio. Pause on hidden tabs and dispose resources on exit.

**Acceptance check** — Enter and exit three times. Verify one canvas when active and zero when closed. Simulate renderer failure and recover to the reading view.

### Stage 05 — Lock the camera composition

**Scope** — camera and starter scene

Use metres, Y up and north along negative Z. Put the boat marker at the origin. Frame it near the lower centre with a clear lane towards a yellow crane at Z −64. Block in a left jetty and distant coast. Use a perspective camera pitched about 45 degrees downward. Adapt the composition to portrait rather than cropping the route.

**Acceptance check** — Save or inspect 1440 × 900 and 390 × 844 views. The boat, jetty edge and first destination are visible without overlapping the interface.

### Stage 06 — Shape the motorboat

**Scope** — boat model and transform anchors

Replace the marker with an original tapered ivory hull, orange gunwale, recessed cockpit, deck, rail and outboard. Keep the root at the waterline, bow facing north and a separate visual child for future rocking. Define two local stern points for wake emitters.

**Acceptance check** — Inspect from above and both sides. The bow direction agrees with the camera and the stern points sit behind the hull. Record hull width and length.

### Stage 07 — Give water a sense of depth

**Scope** — ocean geometry, mask and fragment shader

Create a near water mesh and cheaper far surface. Use a simple authored shoreline-distance mask to blend pale turquoise shallows, teal and deep blue. Add view-dependent Fresnel colour and restrained sun glints. Prevent a visible seam at the mesh boundary. Keep the surface flat for this stage.

**Acceptance check** — Inspect the near shore and horizon at two camera distances. No obvious tile lines, clipping or shader errors.

### Stage 08 — Synchronize waves and buoyancy

**Scope** — wave sampler, vertex shader and hull pose

Implement a shared wave parameter list and simulation time. Start with three vertical sine waves using directions, amplitudes, wavelengths and speeds. Compute the same height in GLSL and TypeScript. Sample the bow, stern and sides for heave, pitch and roll. Limit tilt and keep the camera independent. Add a development-only freeze-time option.

**Acceptance check** — Check known sample heights at zero and fixed times. Freeze at three points in the cycle. Inspect water contact and a steady horizon.

## Phase 2 — Make movement feel right

End with a tested crossing from the home jetty to the first pier.

### Stage 09 — Keyboard propulsion

**Scope** — input state, simulation step and replay test

Create a pure fixed-step movement function at 1/60 s. Cap catch-up after a stall. Map W/S and arrows to throttle and reverse. Add drag, Shift boost and Space braking. Begin at 8 m/s cruise, 13 m/s boost and 3 m/s reverse. Clear held keys on blur or menu entry.

**Acceptance check** — Replay identical timed input at 30, 60 and 120 render FPS. Final positions should agree within 0.25 m. Refocusing must not leave throttle held.

### Stage 10 — Steering and camera follow

**Scope** — steering and camera controller

Add A/D and arrow steering with a small low-speed turning response. Smooth heading changes, bank only the visual hull and swivel the engine. Follow the horizontal position with a damped camera. Add drag orbit, clamped zoom and a recenter action. Avoid changing camera pitch from wave motion.

**Acceptance check** — Perform a full turn, reverse, stop and recenter. Record the time for a straight 64 m crossing. Aim for 6–10 seconds from rest.

### Stage 11 — Touch steering

**Scope** — touch controls and input adapter

Use pointer events and independent pointer IDs. Add a left thumb joystick with a dead zone, right thumb brake and boost, free-area orbit and pinch zoom. Release captured inputs on cancel, rotation and loss of focus. Scope touch-action restrictions to the play surface.

**Acceptance check** — Test two simultaneous controls, releasing fingers in both orders and rotating the viewport. Verify Quick Portfolio still scrolls. Label emulated tests separately.

### Stage 12 — Draw a curved wake

**Scope** — wake geometry and reset hook

Store recent world-space positions of the two stern anchors in a bounded buffer. Build fading ribbons with width tied to speed. Stop emitting at rest and clear old points on respawn or teleport. Add a small fixed pool of bow spray only if the wake already works.

**Acceptance check** — Make an S turn, stop and reset. Foam follows the old path and fades. There is no line across the sea after reset. Buffer count remains bounded.

### Stage 13 — Register docks and safe water

**Scope** — world registry and geometry tests

Read the World registry table and create the typed dock registry using its coordinates. Each entry owns an ID, safe water position, facing, approach direction, land bounds, interaction radius and content key. Add a simple development overlay for bounds. Keep unbuilt destinations disabled.

**Acceptance check** — A test verifies every enabled spawn and hull clearance, unique IDs and an unobstructed home-to-project channel. The debug overlay is absent from production.

### Stage 14 — Collisions and recovery

**Scope** — collision solver and respawn

Model shore and pier footprints with circles or convex boundaries. Resolve the hull against them while retaining tangential motion. Use substeps or swept tests at boost speed. Implement R and a visible return-to-dock action. Reset velocity, held input, wake and camera together.

**Acceptance check** — Boost into a corner, slide along the dock and recover. Confirm a safe spawn without instant re-collision or stuck controls.

### Stage 15 — First complete docking loop

**Scope** — interaction state and dock panel

Enable the home and project docks. Show one nearest prompt inside 9 m and hide outside 12 m. Press E, Enter or tap to align to a safe berth. Freeze steering while reading. Show real available content or route to the existing published work view. Restore focus, heading and camera when closed.

**Acceptance check** — Sail from home, pass the pier without entering, turn back, dock, close and sail away. Test Escape and touch. Record this as the first playable checkpoint.

## Phase 3 — Polish Home Harbour

Use this harbour as the visual standard for all later islands.

### Stage 16 — Build the Konkan shoreline

**Scope** — home terrain, jetty and foam mask

Sculpt stepped laterite edges, a short sand pocket, wet rocks, stone steps and the timber jetty. Match visual edges to the collision shapes and shoreline mask. Vary plank lengths and add supports beneath them. Leave the northern channel open.

**Acceptance check** — Inspect from the normal view and water level. Check for floating posts, visibly submerged decking and invisible barriers.

### Stage 17 — Give the harbour an identity

**Scope** — home architecture and props

Build a tiled boathouse with deep eaves, roof ridges, shutters and a legible Tanmay Ubhare sign. Group coconut palms and a moored fishing boat on the left. Add ropes, nets and fenders at different scales. Batch repeated pieces. Reserve the middle for clear water.

**Acceptance check** — At thumbnail size the boat, boathouse and crane read as three separate shapes. Check that the name is visible without covering the route.

### Stage 18 — Finish lighting and the first frame

**Scope** — lighting, opening view and poster

Set warm late-afternoon light, cool sky fill, contact shadows and distance haze. Keep bright highlights off text. Match a lightweight opening poster to the live camera using a real scene capture when available. On first launch show a brief movement hint and remove it on input. Respect reduced motion.

**Acceptance check** — Compare poster and live view on desktop and portrait. Check for camera jump, duplicate headings, poor contrast and unreadable hints. Save the strongest reference view locally.

### Stage 19 — Review the playable slice

**Scope** — one affected component and review notes

Run the short route in the test matrix. Compare opening, S turn and arrival frames. Identify and fix the single biggest issue affecting navigation or visual clarity. Record remaining issues separately. Keep changes scoped to one cause.

**Acceptance check** — Confirm a new visitor can depart, identify the pier, read a panel and return to Quick Portfolio. Record screenshots or explicitly record missing visual verification.

## Phase 4 — Bring real portfolio work into the world

Ship useful evidence before optional scenery.

### Stage 20 — Verify the content inventory

**Scope** — content records and private missing-items list

Use the supplied résumé and approved project materials if present. For each candidate in this guide classify it as publishable, draft or missing evidence. Confirm responsibility, current status, public links and screenshots. Include only verified skill groups and roles. Never change a featured repository. If materials are absent, keep draft details private and continue with known links.

**Acceptance check** — Published data contains no invented results, unapproved private contact details, lorem ipsum or fake links. Record unavailable evidence without copying sensitive text.

### Stage 21 — Finish one flagship case study

**Scope** — case study renderer and one project record

Choose the strongest verified project, preferably Jewellery AI if supported. Write the problem, personal contribution, one engineering trade-off, outcome and verified stack. Add a real screenshot with alt text if available. Use an accessible before/after control only with an approved matched pair. If no project is verified, build and test the template with a private fixture only.

**Acceptance check** — The same case study renders in a dock panel and Quick Portfolio. Keyboard users can operate any comparisons. No test fixture reaches production.

### Stage 22 — Build Project Island

**Scope** — project island model and dock mapping

Model a yellow crane, open pier and a recognisable physical exhibit for the flagship. Place the boat in safe water in front of it. Connect the model and dock prompt to the same record. Use the visual scale and shading of Home Harbour. Keep a comfortable turning basin.

**Acceptance check** — Hold forward from spawn. The crane stays visible and the first case opens at the correct dock. If content is pending, hide empty actions and record the release blocker.

### Stage 23 — Add the remaining exhibits

**Scope** — one exhibit and one record per run

Repeat this stage for one verified project per session. Use a school for Smart Classroom, a radio lab for a chatbot or a customs shed for OCR if the evidence supports it. Give each its own approach, camera focus and stable slug. Keep Just Chambers under Experience unless separately approved. Track processed slugs to prevent repeats.

**Acceptance check** — The newly added exhibit opens its own record in both modes. Previously completed exhibits still work. If no eligible records remain, advance to 24.

### Stage 24 — Make stories shareable

**Scope** — routing and panel focus tests

Give each published project a stable URL using the existing router or a hash route compatible with static hosting. Support direct opening without mounting WebGL. Manage Back, Escape, focus return and retained boat position. Add next and previous actions only when multiple projects exist.

**Acceptance check** — Reload a deep link, copy it to a fresh tab, use Back twice and open an invalid slug. Confirm there are no navigation traps or blank pages.

## Phase 5 — Expand the archipelago

Add only one destination per work session.

### Stage 25 — Nautical chart and travel

**Scope** — map projection and travel state

Derive a north-up chart from registry bounds. Plot enabled destinations, current position and heading. Offer keyboard-selectable names, a visible travel action, M and Escape. Pause boat input on the chart. Load the destination before moving. Reuse the safe reset path and keep the previous scene on failure.

**Acceptance check** — Test negative coordinates, both active docks, rapid open and close, cancellation and failed loading. The chart never sends the boat into land.

### Stage 26 — Lighthouse and contact

**Scope** — lighthouse model and contact view

Build a striped lighthouse, laterite cliff and stone landing. Enable the contact dock and chart marker. Use supplied GitHub and LinkedIn links. Add only approved public email and résumé assets. Include a direct contact action from Quick Portfolio. Use a simple dusk-ready emissive lens.

**Acceptance check** — Travel by boat and chart. Confirm links lead to correct profiles, absent fields are hidden and no personal source document is bundled.

### Stage 27 — Technology and skills

**Scope** — technology island and skills view

Build an observatory dome with a compact workshop. Group verified tools around what Tanmay actually built and link each group to a supporting project when possible. Use readable HTML in the panel. Enable the dock only when content exists.

**Acceptance check** — Check each skill group against published work. Verify the dome silhouette, safe entry and reading layout on a phone.

### Stage 28 — Experience and roles

**Scope** — experience island and role list

Build a port authority office with a clock tower. Render verified roles, dates, responsibilities and approved details. Keep unpublished client information out of the site. If no public role is available, keep this destination disabled and log the dependency.

**Acceptance check** — Cross-check the reading and sailing views. Verify the clock tower remains distinguishable from the lighthouse and dock approach is clear.

### Stage 29 — Open-source shipyard

**Scope** — shipyard and contribution records

Build an unfinished ribbed hull and a workbench per verified contribution. Check candidate pull requests against the public records when accessible. Show problem, actual change, test evidence if known and an exact link. If verification is unavailable, keep unsupported claims hidden.

**Acceptance check** — Open each contribution from the correct workbench and verify the link target. Check no workbench claims a merge without evidence.

### Stage 30 — Connect and test all routes

**Scope** — route markers, asset lifecycle and travel tests

Use paired buoys and distinct silhouettes to guide turns. Add one-tap landmark selection to the chart travel flow. Load detailed models only near the boat and keep lightweight distant markers. Disable or hide empty destinations consistently. Do not add new islands.

**Acceptance check** — Check each enabled dock by steering and travel. Travel ten times and check listener, canvas and geometry counts for continuing growth. Retry one failed load.

## Phase 6 — Make the core release reliable

Finish these checks even if every optional feature is skipped.

### Stage 31 — Accessibility and motion

**Scope** — accessible UI and reduced-motion rules

Audit focus order, visible focus, dialog names, close actions, contrast and keyboard access. Use reduced motion to remove camera sweeps, bobbing and excessive effects. Ensure scroll works inside panels and all professional information is reachable without driving.

**Acceptance check** — Use only Tab, Enter, arrows and Escape from landing to a case study and contact. Repeat with reduced motion and unavailable WebGL.

### Stage 32 — Profile a production build

**Scope** — performance notes and development-only profiler

Run a built preview. Measure a cold load, time to control and a repeatable 30-second route. Record resolution, device, browser, bytes, frame times, draw calls and texture counts where available. Identify the most expensive measured issue. Avoid speculative rewrites.

**Acceptance check** — A concise baseline records actual measurements, unavailable checks and the first optimization target. Distinguish software rendering from real GPU results.

### Stage 33 — Fix the largest measured cost

**Scope** — one measured performance bottleneck

Address one measured bottleneck using lazy loading, instancing, compressed assets, pixel-ratio limits or cheaper shadows as appropriate. Keep the same camera, route and device for comparison. If measurements are unavailable, verify bundle composition and defer speculative changes.

**Acceptance check** — Compare before and after metrics and matching visuals. Retain a change only if it improves the target without an unacceptable regression.

### Stage 34 — Mobile quality and fault recovery

**Scope** — graphics settings and error handling

Add Low, Medium and High presets with a manual override. Scale pixel ratio, shadow resolution and spray counts. Keep input responsiveness and labels intact. On context loss, provide a path to the reading view and a clean retry. Avoid quality oscillation.

**Acceptance check** — Check portrait, tablet and landscape layouts, interrupted loads, background tabs and a low-quality run. Confirm no duplicate renderer after retry.

### Stage 35 — Release candidate

**Scope** — release checklist and README

Build and preview locally. Verify the short route, public URLs, metadata, favicon, approved résumé, asset licences and hosting paths. Check deep-link reloads and ensure no private files, debug helpers or draft data ship. Document local commands, Cloudflare hosting assumptions and rollback. Do not publish.

**Acceptance check** — Record pass, fail or untested for each release check. List exact blockers and the local preview command. Mark the core plan complete only when its required checks pass.

## Phase 7 — Optional additions after the core build

Choose any one. Keep the default experience fully usable without it.

### Stage 36 — Sound and horn

**Scope** — audio controller and sound controls

After a user gesture add engine pitch and water hiss tied to speed. Add H for horn, a visible mute control and preferences with safe storage fallback. Use owned or licensed audio or simple synthesis. Suspend hidden-tab sound and prevent duplicate loops.

**Acceptance check** — Test silent initial load, mute, reload, repeated docking and tab switching.

### Stage 37 — Dusk and lamps

**Scope** — lighting presets and lamp toggles

Add a user-selected dusk preset with warm windows, marker lights and a rotating lighthouse beam. L controls the boat lamps. Keep late afternoon as default and limit expensive dynamic lights.

**Acceptance check** — Every route stays readable at dusk. Reduced motion stops distracting rotation. Compare frame time before and after.

### Stage 38 — Marine encounter

**Scope** — fish behaviour and instancing

Add one small school of fish that parts near the bow. Use a bounded instance count and a cheap distance test. Keep the main route and labels readable. Disable the effect on Low and in reduced motion.

**Acceptance check** — Approach twice and return after travel. Population stays bounded and no animation leaks into the reading view.

### Stage 39 — Hidden inlet

**Scope** — secret inlet and discovery state

Add the optional rock arch and a single keepsake. Store a versioned discovery flag locally with an in-memory fallback. Keep professional information independent of discovery. Avoid chart spoilers until the inlet is found.

**Acceptance check** — Check a first visit, repeat visit, disabled storage, corrupt storage and respawn.

### Stage 40 — Boat time trial

**Scope** — race state and gate tests

Add an optional buoy circuit with a start action, directional gates, local best time and exit. Use simulation time and pause on hidden tabs. Invalidate the run after teleport or respawn. Avoid online accounts or leaderboards.

**Acceptance check** — Test reverse gate entry, skipped gates, restart, hidden tab, exit and chart travel. Confirm portfolio access remains available.

