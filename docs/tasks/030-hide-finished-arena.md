# 030 - Hide the arena before level reset becomes visible

The completion handler loads the next level and resets snake animation data
inside the game tick. The old scene previously remained visible for 500 ms,
and a level change even restored its visibility during the completion dialog.

`Game.tsx` now hides the canvas synchronously in its frame callback when the
level changes or the game ends, before later animation callbacks and rendering.
The scene unmounts without a timeout. Visibility remains off while the completion
menu is open and returns after dismissal. Ordinary pause retains the field.

Changed files: `src/components/Game.tsx`,
`scripts/check-level-transitions.cjs`, and this record.

Validation: `node scripts/check-level-transitions.cjs`; `npm run build`.
The regression covers immediate canvas hiding, the interrupt clearing while the
dialog remains open, next-level scene keys, continuation and ordinary pause.

Manual checks:
1. Eat the final apple: the arena must disappear without a broken-snake frame.
2. Leave the completion dialog open for several seconds: the field stays hidden.
3. Dismiss it and play the next level: the field and new snake return correctly.
4. Repeat across levels, including close-up mode. Pause/resume must keep the field.
5. End a game through lives/time exhaustion and verify hiding and replay.
