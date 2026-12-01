# 032 - Track the snake by scrolling the calibrated image

Supersedes the rolled-back camera translation experiment in task 031.
In close-up, project the actual rendered head through the unchanged calibrated
camera and offset the viewport crop to centre it. Apply the identical pixel
offset to the reference background, clipping bounds and HUD clearance calculation.
Do not translate or rotate the camera or field. Normal view restores saved pan.
The old FollowingCamera helper remains on disk but is no longer used by the arena.

Eating-lift correction: track the rendered head's XY footprint in gameplay-local
coordinates with local Z set to zero before projecting through the camera.
The head can rise during eating without shifting the crop or background.
Use the same floor-level target when the rendered group is unavailable.
Regression checks hold XY fixed and vary head elevation through a lift/settle
cycle, asserting an unchanged viewport projection and background offsets.

Changed files: src/assets/trainingArena/createTrainingArena.ts,
src/components/Snake.tsx, scripts/check-level-transitions.cjs, this record.

Validation: node scripts/check-level-transitions.cjs;
node scripts/check-viewport-camera.cjs; npm run build.
The actual arena renderer regression checks head centring, unchanged camera and
field transforms, and equal pixel shifts for multiple field landmarks at different
depths and the reference backdrop. Covers entry, small movement, turns/elevation,
normal view restoration and existing rotated layout/level lifecycle checks.

Manual verification (pending): enter 400%, move straight and turn, eat an apple,
pause/resume and approach borders. Head should remain centred; field perspective
and its alignment with the background should remain stable while scrolling.
Repeat after viewport rotation, a level transition and returning to normal view.
During eating, the head may rise above centre while its footprint remains centred;
the field and backdrop must not jerk vertically with the animation.
