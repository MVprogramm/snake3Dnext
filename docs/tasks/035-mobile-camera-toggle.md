# 035 - Single-tap mobile camera toggle

Supersedes the draggable and double-tap camera control in task 020.
Use one fixed button with a visible action label: «Крупный план» enters
400% snake-following mode; «Всё поле» returns to the centred initial overview
with adaptive framing. Keep decorative display and HUD visibility tied to the existing modes.
Do not pause, restart, or remount gameplay when switching. Remove drag controls.

Use a 52px touch target (48px in compact layouts), safe-area spacing, keyboard focus indication,
and the existing 90-degree orientation. Reserve space for information bars
with compact layouts placing the control beside the current information bars.

Changed files:
- src/components/ArenaViewport.tsx
- src/assets/trainingArena/createTrainingArena.ts
- src/styles/trainingArena.css
- scripts/check-level-transitions.cjs
- docs/tasks/035-mobile-camera-toggle.md

Validation: npm run build; node scripts/check-level-transitions.cjs;
node scripts/check-viewport-camera.cjs.

Manual checks (pending on a phone):
1. Start a game and tap «Крупный план» once: follow the snake; label becomes «Всё поле».
2. Tap again: restore centred overview and decorative displays without pausing play.
3. Repeat in portrait and landscape; check labels, touch target, screen edges and HUD overlap.
4. Swipe to steer near the button; touching the button must not steer the snake.
5. Repeat after a level change; use Tab and Enter/Space on desktop.

Overview framing update: fit the full enclosure and the uppermost central
display together, with room around the enclosure. Align the reference image
with the viewport's top edge, without an empty strip above it. Apply on initial load, return from
close-up, resize and rotation. Keep close-up scale and tracking unchanged.
The transition check projects the uppermost display's actual mesh vertices
and enclosure corners into the viewport at desktop and mobile sizes.
Manual check: verify that the top display is fully visible together with all
field edges in both phone orientations and after returning from close-up.

Compact button update: at viewport width <=600px or height <=480px, use a
48x48px icon button without the visible text. Preserve the dynamic aria-label,
title and plus/minus icons. Place it near the screen edge with safe-area and
HUD clearance. Larger viewports keep the full text button.
Manual checks: portrait and landscape phones, both camera modes, rotation,
and resizing across the compact breakpoint; verify taps and HUD clearance.
