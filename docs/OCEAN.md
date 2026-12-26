# Ocean rendering and hull contact

## First surface · Stage 07

Start with a local water grid centred near the boat and a cheaper far ring. Snap near-grid movement to cell boundaries and sample in world coordinates so patterns stay fixed as the camera moves. Try 128 subdivisions over 64 m. Match edge vertices or taper displacement to the same far surface to avoid cracks. Reuse buffers. Keep a single simulation clock.

Bake a shoreline distance field from the same footprint data as WORLD.md. Define positive distance over water and negative on land. A simple generated texture is sufficient. Preserve linear sampling for the mask and verify world-to-texture orientation at Home. Use depth if available, or distance as an artistic proxy. Blend pale turquoise into teal from about 0.5–5 m offshore and into blue by 18 m. Avoid a uniform glowing border. Vary foam width around 0.2–0.8 m using low-frequency noise. Keep deep water clear.

## Shared wave model · Stage 08

Use vertical displacement initially. For a world position p = (x,z), normalize each direction d. For wavelength L, set k = 2π/L and angular speed w = 2π/period. Each phase is k dot(d,p) − w t + offset. Surface height is the sum of amplitude times sine of each phase. Keep time in seconds and angles in radians.

| Direction (X,Z) | Amplitude m | L m | Period s | Offset |
|---|---:|---:|---:|---:|
| 1, -0.35 | 0.13 | 11 | 4.4 | 0 |
| -0.4, -1 | 0.07 | 6.5 | 3.1 | 1.2 |
| 0.6, 1 | 0.035 | 3.2 | 1.9 | 2.4 |

Use one TypeScript parameter table for CPU sampling and GPU uniforms. Derivatives are the sum of A × k × d × cos(phase). The normal is normalize(-dh/dx, 1, -dh/dz). Apply small ripples only to shading. Clamp the normal/view dot product before using a fifth-power Fresnel approximation. Keep sun glitter sparse and tone-map highlights. Avoid expensive real-time reflections until profiling warrants them.

Sample at ±1.7 m along the forward axis and ±0.72 m along the right axis. Use their mean for heave. Bow rise is atan2(front − rear, 3.4), starboard rise is atan2(right − left, 1.44). Convert signs to local axes by testing one raised point at a time. Dampen with a short time constant around 0.09 s. Limit tilt, combine with steering bank and keep the camera independent. Only the visual boat child rocks. Avoid applying heave twice.

## Wake · Stage 12

Transform both stern anchors into world space after resolving collisions. Begin sampling above 0.7 m/s, every 0.2–0.35 m travelled. Keep about 160 samples per side and expire samples after roughly 2.5 seconds. Each stores position, outward direction, birth time and speed. Widen outward with age. Let the ribbon follow current wave height with a small depth bias. Fade both edges and tail. Use a reusable geometry buffer and a small spray pool. Reduce opacity in reverse. Stop new foam at rest and clear history on travel or reset.

## Tests and lower quality

- Freeze at t = 0. With the table above, height at the origin should be about 0.0889 m. Compare CPU and GPU at three additional nonzero positions and times, allowing for mesh interpolation.
- Watch the hull through an entire cycle. Check shore alignment, moving-grid seams, z-fighting and a turning wake. Teleport during boost and check the first frame.
- On Low reduce mesh density, sparkle layers, spray and optional reflections. Preserve the primary displacement on both CPU and GPU. Skip costly per-frame readbacks. Pause the clock when hidden.
