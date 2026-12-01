# 031 - Centred close-up camera experiment (rolled back)

Status: rolled back at the user's request after visual regressions.

Restored the original camera dead zone, gradual following and first-frame
handover. Restored the original floor-level animation target and removed the
rendered-head marker and tests for the reverted centring algorithm.
The earlier obstacle visibility and level-finish hiding changes are retained.

Cause identified in code:
- Forced centring replaced the dead zone with immediate camera translation on
  every head movement, so the field projection scrolled continuously.
- createTrainingArena also maps the field centre's projected displacement to
  --camera-pan-x/y. trainingArena.css applies those to the reference background.
  Thus camera tracking also translates the visible stadium background.
- The subsequent field-parallel constraint added movement along the viewing
  direction. This changes the perspective projection of field points, while
  background synchronization remains only a 2D translation. It cannot reproduce
  those perspective changes across the entire field/background composition.
- Regression checks covered head centring, camera parameters and level lifecycle,
  but did not validate the complete visual composition. The exact user-observed
  appearance was not reproduced in a browser.

Rollback files: src/assets/trainingArena/followingCamera.ts,
src/assets/trainingArena/createTrainingArena.ts, src/components/Snake.tsx,
scripts/check-following-camera.cjs, and this record.

Validation: node scripts/check-following-camera.cjs;
node scripts/check-level-transitions.cjs; npm run build.

Manual checks: enter 400%, move within the central safe zone, then towards each
edge. Check the original gradual tracking, grid/background alignment and normal
view restoration. Repeat after rotation and a level transition.
