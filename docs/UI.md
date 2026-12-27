# Interaction and reading experience

## Entry and layout

Render Tanmay Ubhare, a verified role line, **Explore by boat** and **Quick Portfolio** before loading Three.js. Use the real scene poster when available. Keep the heading readable when the model sign is also visible. Quick Portfolio must open immediately even if the renderer fails. On an existing website keep its original homepage and integrate the experience at /sea/ unless the project already has another dedicated route.

Use a single readable sans serif, system fallbacks, 16–18 px body type, 1.5–1.65 line height and a text measure near 65 characters. Use ink #102D38 on paper #FFF9ED. Reserve orange for trim and selection, with text or shape conveying state too. Prefer a compact paper chart and plain reading panels. Keep visible focus indicators. Target 44 px touch areas and 4.5:1 body text contrast.

## During exploration

Top left holds Map. Top right holds Quick Portfolio and Sound once sound exists. Keep safe-area insets clear. Show the short hint “WASD or arrows to steer” on desktop or “Drag the joystick to sail” on touch until first movement. One contextual prompt appears near the lower centre above touch controls, for example “E · View Projects”. Avoid covering the bow. Hide actions that have no implementation.

| Action | Keyboard or mouse | Touch |
|---|---|---|
| Move, steer and reverse | WASD or arrows | Left joystick |
| Boost / brake | Shift / Space | Right thumb buttons |
| Orbit / zoom | Drag / wheel over canvas | Free-area drag / pinch |
| Dock or select | E or Enter | Named contextual button |
| Chart / return | M / R | Map / Return to dock |
| Lights / horn when present | L / H | Boat menu |
| Close active surface | Escape | Visible Close button |

Use pointer capture by ID. Dead zone around 12% of joystick radius. Ignore touches owned by another control. Release on cancellation, orientation change and blur. Prevent browser gestures only inside active play surfaces. Never hijack wheel, Space or letter shortcuts in reading views or form controls.

## Chart, reading and history

- Chart shows a north arrow, current heading, labelled enabled destinations and a keyboard-accessible equivalent list. Selecting a marker previews a destination. Travel is explicit. Announce loading, failure and arrival politely. Keep Cancel available.
- Dock panels use a named modal dialog. Focus the heading or close button on open, contain focus, disable background input and restore focus on close. Pause steering. On wide displays allow a side panel about 440–560 px wide with the exhibit visible. On narrow screens use a full-height scrollable sheet with a sticky close control.
- Quick Portfolio is a real vertically scrolling HTML view. Include About, Projects, Skills, Experience, Open Source and Contact only when populated. Jump links and browser Back must work. Restore scroll when leaving a story.
- Use stable URLs such as /sea/#/projects/jewellery-ai if hash navigation fits the host. Reuse the existing router where appropriate. Direct links open HTML without GPU initialization. Save previous mode and focus on entry. Back and Escape close one layer only. A fresh deep link closes to the project index. Unknown slugs offer a route home.
- Each story includes an honest status, the problem, a real contribution, a trade-off, evidence and available links. Provide labelled keyboard controls for paired image comparisons. Never require a gesture to read text.

## Shared project showcase

Accept the Projects prompt to align at the single berth, lock the helm and face the pavilion. Restore exploration on Exit or Escape. Reduced motion skips camera travel. Align accessible HTML controls to physical selectors. Left and Right change the project and update title, role, stack, status, summary and available links together. Enter opens an available story from the display. Closing a story returns to that project. Keep Quick Portfolio reachable.

Use separate previous and next screenshot buttons and an announced count. Reset the gallery on project change, load images on demand and hide missing actions. Let small screens scroll the reading plaque without losing access to selectors or Exit. Future records use this same interaction.

## Failure, motion and audio

Provide a concise error with Retry and Quick Portfolio if WebGL, an asset or context restoration fails. Never trap a visitor behind a loader. Reduced motion removes sweeping transitions and rocking. Mute stays available once audio is enabled. Activate audio after explicit user interaction, persist the preference safely and suspend hidden tabs. Prevent overlapping loops after scene changes.

Check 1440 × 900, 1024 × 768, 390 × 844 and 844 × 390. Test keyboard-only reading, 200% zoom, touch cancellation, reduced motion, slow loading and a blocked 3D entry. Record which checks were emulated.
