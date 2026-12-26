# Motorboat, camera and interaction

## Conventions and starting values

Use metres and seconds. Keep simulation state independent of Three.js objects. Store X, Z, yaw, signed speed, yaw rate, last safe dock and previous pose. Heading zero faces north. Positive yaw turns right. Forward is (sin yaw, -cos yaw), right is (cos yaw, sin yaw). Convert to the model’s yaw convention once at the scene boundary.

| Parameter | Starting value |
|---|---:|
| Hull length × beam | 4.8 × 1.9 m |
| Cruise / boost / reverse | 8 / 13 / 3 m/s |
| Forward acceleration / boost acceleration | 4 / 6 m/s² |
| Coast deceleration / brake | 1.6 / 9 m/s² |
| Reverse acceleration | 2.5 m/s² |
| Max yaw rate at cruise / boost | 70 / 48 degrees/s |
| Dock entry / exit radius | 9 / 12 m |
| Visual bank limit | 6 degrees |

Treat these as tuning defaults. Adjust after measuring the first trip. Preserve the dock coordinates unless clearance is the issue.

## Simulation order

1. Read normalized continuous input and queue one-shot actions once. Run a 1/60 s accumulator. Clamp frame delta to 0.1 s, allow six steps, and clear accumulated time on resume. Interpolate visual poses between completed steps using shortest-angle yaw.
2. Space overrides throttle. With opposing input, brake to zero before reversing. Coasting moves speed toward zero without crossing it. Reduce boost smoothly on release. Let a small steering input turn slowly near rest. Reduce turning authority at high speed. Keep left and right intuitive when backing up and test the chosen convention.
3. Smooth the target yaw rate with an exponential response, then update yaw and propose forward displacement. Avoid multiplying per-frame constants at different frame rates.
4. Use two hull circles around 1.15 m fore and aft with radius about 1.05 m, plus a centre circle, or a capsule that covers the bow. Verify actual mesh coverage. Sweep against land and piers or subdivide movement. Remove only inward velocity, preserve tangential motion and depenetrate slightly. Resolve corners with bounded iterations. Keep vertical wave motion visual.
5. Commit valid movement, evaluate closest enabled dock, then drive camera, water sampling, engine, wake and audio from the resolved pose. See OCEAN.md for sample points. Never advance the boat from separate render callbacks.

## Modes and recovery

Use exploring, aligning, reading, chart, travelling and optional racing states. Clear inputs and captured pointers on mode change, blur and visibility loss. Enter the closest enabled trigger within 9 m and hold that selection until 12 m away unless disabled. Use a stable ID to break ties. Passing a pier only shows a prompt.

On explicit interaction steer gently to the safe berth along collision-free water. If a straight line crosses a pier, route via the registered approach point or ask the visitor to approach from the water side. Save the settled heading. Stop movement while the panel is open. On close restore the settled pose and controls with zero velocity. R or Return to dock selects the nearest loaded safe berth, falling back to Home. Clear interpolation history, camera lag and wake before rendering a reset.

## Camera

Start with 42° vertical field of view and a downward pitch around 45°. Begin about 14 m up and 14 m behind, look slightly ahead, then fit the intended opening shot. Offset the lens or look target if the crane is cropped. Use horizontal heading and a calm sea-level target rather than copying hull tilt. Smooth follow using 1 − exp(−k × dt), starting at k = 5. Allow manual orbit and zoom, clamp pitch to 25–65°, and recenter on request. Shorten the camera arm when obstructed. Use a small boost pullback. Reduced motion disables automatic sweeps, bank and boost zoom.

## Tests

Replay the same tick inputs at 30, 60 and 120 render FPS, including throttle, a turn and brake. Compare after the same tick count with position difference under 0.25 m and yaw difference under 1°. Test a long frame, a boosted diagonal corner, zero-speed braking, opposite inputs, rapid panel closures, reset during a wake and switching tabs while accelerating. Record the measured home-to-pier time.
