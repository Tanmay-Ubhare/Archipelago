# Bruno Simon Folio 2025 — Reference study for Archipelago

Study date: 27 December 2026

## Evidence and limits

The public website returned HTTP 200 in the cloud browser. Its opening screen remained blank. The console reported that WebGPU was unavailable, followed by a null WebGL2 context error when obtaining supported extensions. A single reload reproduced the failure. Therefore, no vehicle movement, camera transition, minigame, menu interaction or full playthrough could be tested in that browser. This is a rendering limitation observed in this session. It does not establish that the website itself is down.

This study uses three kinds of evidence: the public page's documented controls and menus, Tanmay's three screenshots of the project display, and the public JavaScript implementation. The source describes intended behavior but does not establish how every interaction currently feels on the live site. No messages, scores or other public submissions were sent. No soundtracks were fetched.

Reference: [Live portfolio](https://bruno-simon.com/) · [Public source and README](https://github.com/brunosimon/folio-2025). Source-file links below refer to the main branch inspected for this study.

## 1. Design principle

The vehicle is a familiar means of moving through a three-dimensional space. The world provides a readable sequence of landmarks with different purposes. Driving, finding a point of interest, entering an interaction, reading or playing, and returning to exploration form a repeated loop.

The reference combines vehicle simulation with authored game environments, small interactive props, content presentations, accessible shortcuts and rewards. The portfolio works as a world to inhabit. Its projects share a single physical exhibit, as shown by the supplied screenshots. For Archipelago, the strongest opportunity is a unified nautical interaction language. A sign, gallery screen, mooring buoy and harbour chart should look like objects that belong to the coastal world.

## 2. Area inventory

The area orchestrator maps named children of a 3D asset to 13 specialized area classes. There is also an Easter interaction module, although it is not in the main mapping. The following table is a source-based inventory, not a completed gameplay checklist. Click each source to inspect its implementation.

| Location and source | Implementation observed | Archipelago adaptation |
|---|---|---|
| [Landing](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/LandingArea.js) | Title letters, kiosk opening a map, control guidance and bonfire interactions. Leaving the landing area contributes to progression. | Home Harbour. A physical north-facing route marker, short boat tutorial and harbour chart. |
| [Projects](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/ProjectsArea.js) | One reusable project display, changing names, URLs, images, attributes, distinctions, controls, camera and related animations. | A single waterfront exhibition pavilion serving every verified project. |
| [Lab](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/LabArea.js) | A distinct cinematic presentation for experiments with a scroller, navigation, links and themed props. | Optional experiments section in the observatory only if Tanmay has enough verified work. |
| [Career](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/CareerArea.js) | Spatial lines and years, with proximity-based presentation and progression. | A compact port office with a physical career timeline and accessible reading panel. |
| [Social](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/SocialArea.js) | Multiple individual interaction points for external links or modals, playful fan interactions and statue/award scenery. | Lighthouse with GitHub, LinkedIn, approved résumé and contact actions. |
| [Behind the Scene](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/BehindTheSceneArea.js) | A themed area opens a technical explanation through the menu. | Optional engine-room sign describing how the portfolio was built, after launch readiness. |
| [Cookie](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/CookieArea.js) | Interactive cookie acceptance, oven, blower, props, particles and a count receiving server updates. | An optional fishing-net or cargo sorting interaction using a local counter. |
| [Altar](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/AltarArea.js) | Beam effects, glyphs, a trigger zone and server-related counter. | Optional mysterious inlet or weather monument with harmless local effects. |
| [Bowling](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/BowlingArea.js) | Simulated ball and pins, restart, bumpers, score presentation and jukebox interaction. | Optional floating buoy challenge or cargo buoy slalom. |
| [Circuit](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/CircuitArea.js) | Start lights, timer, checkpoints, obstacles, local restart handling, leaderboard and finish interface. | Optional time trial around ordered buoy gates. Save local best times first. |
| [Achievements](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/AchievementsArea.js) | Dedicated progress menu, waterfall, pillar and discovery triggers. | Exploration log, discovered destinations and optional boat finishes. |
| [Time machine](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/TimeMachineArea.js) | A television-themed interaction opens the creator's 2019 portfolio. | Optional archive kiosk only if Tanmay wishes to present earlier work. |
| [Toilet](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/ToiletArea.js) | Small humorous cabin, night candles and interaction-related achievement. | An original lighthearted coastal prop, such as a bell or floating barrel. |

The [area manager](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/Areas.js) and [base area class](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/Area.js) coordinate bounds, visibility and lifecycle. Archipelago should preserve its existing world registry, using common dock and interaction interfaces instead of a separate bespoke controller for each island.

## 3. Project display — detailed interaction study

The supplied screenshots show a central framed image, title and link above it, neighbouring project titles and arrows to the sides, image controls beneath it and information plaques nearby. One screenshot demonstrates a different image for the same project. Another demonstrates a different project within the same fixed display.

The reference implementation maintains separate project and image indices. Physical arrows beside project names jump between projects. The general previous/next controls and the arrows near the image traverse screenshots, continuing into the adjacent project at the end. Image dots select an image directly. Project lists wrap at the ends. Changing project updates title, link, attributes, distinctions and pagination from shared data. Enter opens the selected URL in the original implementation.

The screen uses a shader with an outgoing and incoming texture, directional movement and reveal. Images have a loading mix and the next likely image is requested early. Text is drawn into textures, while dedicated hit volumes feed a cursor interaction system. Labels and metadata panels have their own animation. Cinema-mode entry blends screen/text shading to keep content legible, changes the camera target, suppresses free exploration interactions, disables the vehicle and exposes appropriate navigation controls. Exit reverses the mode change and restores vehicle use. The state transition is cancellable rather than stacking multiple timers.

Primary files: [ProjectsArea.js](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/Areas/ProjectsArea.js), [project records](https://github.com/brunosimon/folio-2025/blob/main/sources/data/projects.js).

### Proposed original maritime showcase

Use a roofed marine exhibition pavilion with a wide framed display, a timber console with metal-edged switches, a single project title and small metadata brass plates. In close view, make the display the visual centre with the harbour and water around it. The boat remains moored. Keep UI text contrast independent from lighting. Warm neutrals, deep teal and orange accents carry over from the existing world.

Controls should distinguish Change project from Change image. Provide explicit Case study, GitHub, Demo and Exit actions only when available. The general left/right mapping can remain the currently approved project switch. Dedicated rack or gallery buttons change images. Optionally add next/previous image keyboard shortcuts with visible guidance. Keep page navigation semantically accessible and avoid accidental external link opening. No awards or education content is necessary.

Implementation: one selected project ID plus current image index, transition status, previous camera state and a monotonically increasing media request token. Change project atomically, reset image or restore its saved valid index and invalidate old media requests. Cache current and adjacent textures within a fixed budget. Let exit cancel transitions, release media callbacks, disable inactive raycast targets, restore focus and return the boat to exploration. Do not mount a second renderer or create a new island per project.

## 4. Global interactions

The [input system](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Inputs/Inputs.js) uses named actions, input categories and device mode changes. Keyboard, gamepad, pointer and touch adapters feed shared actions. The [interactive point system](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/InteractivePoints.js) controls prompts and temporary suppression during cinematics. The [view system](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/View.js) supports multiple modes, focus tracking, zoom, camera easing and cinematic views.

For Archipelago use explicit exploration, docking, showcase, reading, chart, travelling, settings and racing states. Each state consumes only its actions. Mouse/touch raycasting should be backed by semantic keyboard controls. Provide one active prompt and clear input on every transition. Preserve the current boat heading and pose across a reading session.

## 5. Map and fast travel

The [Map.js](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Map.js) module defines 12 named map destinations; the toilet area is omitted from the map list. Location selection calls named player respawn, and the camera follows the arrival. The map also projects the player's position. [Respawns.js](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Respawns.js) provides named, default and closest spawns.

For Stage 25 make a north-up nautical chart, live boat marker and heading, labelled reachable harbours, a destination list and explicit Travel button. The same destination registry must power collision clearance, labels, loading and respawn. Keep the secret inlet hidden until discovery. Handle unavailable destinations without breaking free exploration.

## 6. Technical architecture and art production

The reference's documented stack includes Three.js with TSL, Rapier, Howler, GSAP, Vite and Blender assets. The README describes ordered updates, including pre-physics input, physics, vehicle visuals, camera, zones, weather and effects, then rendering and monitoring. The [initialization code](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Game.js) loads a preliminary asset group, sets up the world and loads further resources alongside physics initialization. The [world manager](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/World/World.js) creates scene systems. The [rendering module](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Rendering.js) implements WebGPU rendering with fallback and quality-dependent postprocessing.

The asset workflow uses named Blender model components as references, a palette texture, separate visual and physical models, compressed GLB and GPU-friendly KTX textures. Frustum-based visibility and instance groups reduce redundant scene work. These are useful practices for the later Archipelago optimization stages. Keep the current TypeScript/WebGL work and migrate individual systems only when a measured issue warrants it.

### Visible life and replayability

Reference code and README include day/year cycles, wind, foliage, weather, rain/snow, lightning, tornado, tracks, physical props and audio systems. The [achievement data](https://github.com/brunosimon/folio-2025/blob/main/sources/data/achievements.js) ties progress to exploring areas, browsing content, vehicle tricks, weather, races and environmental interactions. [Achievements.js](https://github.com/brunosimon/folio-2025/blob/main/sources/Game/Achievements.js) persists progress and rewards locally. Server-related features include whispers and racing leaderboards; the creator notes that server implementation is excluded from the released repository.

For Archipelago choose a few coastal equivalents that fit the boat: bobbing buoys, wake-reactive floating barrels, an occasional marine encounter, buoy racing, a hidden inlet, night harbour lights and quiet spatial ambience. Avoid adding every feature simply to increase the count. Public messaging and global leaderboards require moderation, data policies and ongoing server maintenance, so retain the local-only plan. Use original or permitted assets and audio.

## 7. Why the existing Archipelago feels sparse

This is a design diagnosis based on the current conversation screenshots and the reference architecture. No current Archipelago build was tested.

The earlier stages emphasized rendering, simulation and collision reliability. The next quality gains should come from interactions whose response is visible, information that lives within the environment and named destinations that invite discovery. A detailed scene can still feel empty if a visitor has no immediate action or reward. Add purposeful interaction before increasing the area of the ocean. Keep the first crossing short.

## 8. Updated roadmap recommendation

| Stage | Focus |
|---|---|
| 24 | Shareable project details and unified showcase history. Confirm direct access without WebGL. |
| 25 | Interactive nautical chart with fast travel and a selected destination indicator. |
| 26 | Lighthouse with physical social/contact interaction points. |
| 27 | One observatory display for skill groups, supported by project evidence. |
| 28 | One physical timeline or display for verified roles. |
| 29 | One shipyard presentation for open-source contributions. |
| 30 | Make the world legible. Connect routes, map, interactions, respawn and clear guidance. Add a few meaningful coastal props that react to the boat. |
| 31–35 | Accessibility, profiling, fault recovery and release candidate. |
| 36–40 | Optional sound, dusk, marine encounter, secret inlet and buoy circuit. |
| Additional review | If interaction polish falls short, add a focused pass after Stage 30 and repeat the launch checks. Do not force a visual redesign of completed working systems. |

## 9. Reference-based acceptance checklist

Live reference testing remains blocked by the renderer in this browser. These are proposed Archipelago tests, not claims that they have passed.

- First entry shows an immediately recognizable player boat, clear route and controls. Quick Portfolio works before Three.js loads.
- Drive to Project Island. Prompt appears only within range and responds to a deliberate action. Enter showcase mode and verify that held throttle stops.
- Browse two multi-image projects, switch quickly, navigate backward, select a gallery image and open the case study. Old images must never display under a new project title. Test missing media and a broken link.
- Close using Escape and touch controls. Camera recovers, input is restored, boat stays safely moored and no wake streak appears.
- Open the chart, select every enabled location, load the correct destination and sail away. Close and reopen map while moving; no unintended boat movement.
- Inspect Contact, Skills, Experience and Open Source interactions using the same world-space interaction language. Test with a keyboard and mobile touch.
- Test pause/visibility changes, mute, quality changes, respawn, repeated scene entry, context loss and renderer initialization failure. The HTML portfolio remains accessible.
- Test optional activities independently. Career content stays reachable without progress or collectibles.
- Measure load and frame times on actual target hardware. Check the same 30-second route before and after visual polish.
- Confirm screenshots and code paths document actual results. Leave unavailable tests marked UNTESTED.

## 10. Copy-paste prompt for the next Codex session

> Read AGENTS.md and docs/NEXT.md. Use Archipelago-Reference-Study.md as design research. Inspect the current implementation and compare its unified showcase, mode transitions, project/image navigation, world-space controls and readable metadata with sections 3–5 of the study. Preserve our existing original coastal visuals and the current stage boundaries. Record actual gaps in BUILD-LOG.md. Fix only any regression that blocks the current stage, then complete the active stage and advance the checkpoint. Carry remaining relevant recommendations into the existing roadmap without creating separate project buildings or forcing a full rewrite. Do not claim live comparison tests that were not performed.
