# Art direction · Late afternoon on the Konkan coast

## The shot

Start with a small ivory launch in the lower centre. A timber jetty enters from the left. Warm laterite steps lead to a tiled boathouse. Two marker buoys frame the channel. A yellow crane identifies the destination ahead. Keep open water between the boat and the crane. Place the lighthouse on the chart and reveal it when the camera turns south-west. Its dock is behind the opening camera.

At 1440 × 900 aim for the hull centre at 50% width and 68% height, occupying roughly 14–21% of screen height. At 390 × 844 aim for 50% and 65%, with a slightly larger boat. First fit the hull and channel, then move decorative objects. If the crane falls outside the view, increase its height, adjust camera distance or show a restrained direction marker. Avoid extreme lens distortion.

## Colour and materials

| Surface | Base sRGB | Treatment |
|---|---|---|
| Deep channel / lagoon / shallows | #075985 / #0891B2 / #67E8D5 | Broad bands following depth, broken by light |
| Hull / trim | #FFF9ED / #F97316 | Soft specular edge, narrow orange rail |
| Deck / pier | #AD7045 / #815338 | Deck runs fore–aft, pier boards crosswise |
| Foam / sand | #F0FDFA / #F5D6A1 | Broken foam and a damp sand edge |
| Laterite / tile | #914F3D / #B95B40 | Rough bases, deeper creases beneath eaves |
| Palm / crane | #39765A / #E7AF36 | Dark crowns beneath leaves, bright crane boom |
| Type / paper | #102D38 / #FFF9ED | High contrast reading surfaces |

Declare colour textures in sRGB and treat depth, masks and normals as linear data. Convert the final output once. Start with roughness around 0.35 for painted hull, 0.65 for timber and 0.9 for stone. Avoid shiny plastic roofs. Use small bevels on silhouette edges. Share materials and instance repeated parts. Keep geometry clean at the actual viewing distance.

## Model priorities

- Shape the launch from several hull cross sections. Narrow the bow, keep the transom broad and recess the cockpit. Add rail, varnished deck, two fenders, pennant and a swivelling outboard. Preserve a clear silhouette without an avatar.
- Build a cottage from a raised stone base, recessed door, timber frame and projecting roof. Use ridges and a few tile rows at visible edges. Reserve detailed meshes for the arrival side.
- Group palms irregularly. Tilt trunks towards water, vary frond angles and leave openings between crowns. Place ropes and nets beside actual moorings. Every heavy object should cast or receive a grounding shadow.
- Use original coastal details. Avoid repeated square buildings, giant technology logos, decorative neon, anime portraits and oversized monograms.

## Project Island pavilion

Use one waterfront exhibition pavilion for every project. Keep the crane and cargo yard legible from offshore. Shelter a landscape display under layered terracotta eaves with timber braces, weathered marine metal, brass selectors and warm lanterns. Build the frame, controls and plaques in world space. The browsing camera should frame both the display and its setting. Use approved media at its natural aspect ratio. Where none exists, use an original illustrative motif or type treatment without simulating product screenshots. New projects change the display content only.

## Lighting and motion

Start with warm key light from upper left, cool hemisphere fill and soft contact shadows. Keep the darkest shade readable. Restrict real shadow maps to the boat and nearby shore. Fade distant geometry towards the sky colour while preserving navigational silhouettes. Use a stable seeded arrangement of props.

At dusk, blend sky, fog, key and water colours together. Turn on emissive windows and navigation lights. Use a translucent lighthouse beam with a slow sweep instead of a screen-wide flash. Respect reduced motion. Keep afternoon as the initial preset.

## Review

Freeze time at the same boat pose for comparisons. Capture opening, turning and docked views in portrait and landscape. At thumbnail size identify the boat, route and destination within a glance. At full size inspect water contact, cut-off text, prop intersections and repeated patterns. Fix the worst visible defect first. Record the relevant frame and camera settings in the build log.
