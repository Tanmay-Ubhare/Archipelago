# Stage 19 playable review

## Route and visual checks

Chrome entered at Home and accelerated north between the channel marks. A 1.2-second boost reached 13 m/s. The Projects prompt appeared around simulation second 8.5 at Z −55.23 m. The boat settled at Z −64 m, and the reader opened by second 11.3. After five seconds of reading, the boat reversed off the quay, turned southeast, made an S turn east of the buoys and steered back toward Home. At 30.1 seconds, R had returned it to (0, 0) at rest with an empty wake. The route and these checkpoints matched before and after.

Matched desktop views cover the opening, sailing, boost, approach, reading, turn, S turn, hull, coastline and village. Tablet 1024 × 768 and emulated mobile 390 × 844 and 844 × 390 had visible controls. The touch check covered joystick input, cancellation, dock and close, then rotation and respawn. Quick Portfolio opened through both development and production routes.

The launch, timber harbour and yellow crane read distinctly at thumbnail size. The entry channel stayed clear. Late-afternoon lighting distinguished the tiled roof, painted boat and vegetation. The close view showed hull contact and the two sides of the wake curving through the turn. Bow spray and prop wash were visible under throttle, and reset cleared the trail. No repeatable hull gap or opaque foam trail appeared on this route. The 30-second canvas recordings supplement stills of the HTML panels and controls.

## Ranked findings

1. **Fixed — brake could reopen docking.** After the reader closed, focus returned to the dock button when that button had opened it. Pressing W moved the boat but left focus on the button, so Space activated it again while inside the dock radius. Now a helm key transfers focus to the canvas. Chrome reproduced the unwanted docking before the fix and verified a full stop in exploration mode afterward. The dock button keeps normal keyboard activation while focused before departure.
2. **Refine the Projects reading camera.** The crane beam fills the upper scene when the desktop reader opens. The portfolio is legible and the boat stays visible, but a small dock-specific camera adjustment could retain more context behind the panel.
3. **Profile peak rendering cost.** Measure the shadow pass, foliage and wake together on a real desktop and a midrange phone. Keep the launch, signs and channel cues when reducing distant geometry or textures.
4. **Break up the repeating midground coastline.** Add variation to the faceted shrub clusters and narrow bands of shore foam in the views from the Home cliff and between the first buoys. Preserve open water and the approved harbour silhouette.
5. **Review the nameboard on portrait.** Home's physical sign is readable at the desktop opening and in the close view. In the default portrait crop the jetty and its marker provide the identifiable foreground landmark. Check portrait sign visibility during any later camera refit.
6. **Fill the Projects panel when content is approved.** It currently links to public GitHub repositories and Quick Portfolio. No project records or professional bio are approved.

## Measured baseline

| Check | Result |
| --- | --- |
| 1440 × 900 opening, 48 frames after 18 warm-up frames, headless Chrome with a WebGL finish per frame | Before median 3.6 to 8.5 ms and p95 13.0 to 14.4 ms across two runs. After median 8.4 ms and p95 13.6 ms. The render calls and triangle counts were unchanged. |
| Opening complexity and allocations | 120 draw calls, 297,359 triangles, 117 geometries and 6 renderer-reported textures. |
| After route and repeat docking | 139 geometries and 7 textures once warmed. Both stayed flat after four more Home dock and close cycles. Post-collection JS heap was 26.90 to 26.97 MB. This is a brief browser snapshot, including instrumentation. |
| Cold production preview, 20 Mbps and 60 ms emulated | 295,925 bytes measured by Chrome through first frame, including the desktop poster. 2.04 s from Explore and 2.24 s from navigation under these local test conditions. |
| Build | 44 tests passed. Type checking and the production build passed. Vite flagged the 624.73 kB minified lazy renderer, 174.78 kB gzip. |

Renderer texture counts are allocations, not VRAM measurements. Physical mobile, real notch clearance and sustained hardware FPS remain untested. The memory sample does not cover extended play or GPU memory after repeated scene disposal.

