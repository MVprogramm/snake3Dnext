# 033 - Rectangular close-up limits at the blue enclosure

Use the leftmost, rightmost, topmost and bottommost reference-pixel anchors of
blue fencing in reference-arena.png. Convert them to calibrated crop pixels with
the background scale and objects offset. Clamp X and Y independently so the
viewport stays within that bounding rectangle. Ignore all diagonal sides and
cut corners at the user's explicit request.

This replaces polygon clipping, nearest-edge sliding and travel-axis tracking.
There is only one rectangular crop limit. If the viewport is larger than the
bounds on an axis, centre that axis while allowing the other axis to track.
Keep the existing fixed camera/field transforms, shared crop/background offset,
floor-level target (no eating-lift jerk) and normal-view restoration.

Changed files:
- src/assets/trainingArena/viewportBounds.ts
- src/assets/trainingArena/createTrainingArena.ts
- scripts/check-level-transitions.cjs
- scripts/check-viewport-camera.cjs
- this record.

Validation: node scripts/check-level-transitions.cjs;
node scripts/check-viewport-camera.cjs; npm run build.
Checks cover interior tracking, four limits, visible head margin at tested edge
positions, fixed transforms, matching field/background scroll, eating stability,
normal-view restoration and level lifecycle. A diagonal outline regression must
allow corner positions inside its bounding rectangle, reach the outer axis limit
and stop exactly once without transverse drift.

Manual checks (pending): in 400% approach all four edges and corners, then turn
back towards the centre. Only the four rectangular limits should stop tracking.
The viewport can show outside the diagonal/cut portions of the fence. Repeat
with eating near an edge, screen rotation/resizing and advancing a level.
