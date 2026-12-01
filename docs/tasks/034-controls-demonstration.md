# 034 - Animated controls demonstration

A 25-second presentation-only replay, offered before the first classic start and
available from the landing controls-demo button. Keep close/Escape, skip/start,
play/pause, repeat, reduced-motion support and the centred native modal dialog.
Remember dismissal/start in localStorage, tolerating unavailable storage. Direct
?play/training URLs remain unchanged.

Use sport-snake.glb and green-apple.glb, the gameplay resting apple pose/scale,
the shared SportSnakeModel jaw/tongue renderer, SmoothSnakeTrail and
getEatingLiftHeights. The game adapter retains its original mouth-state source.
Models/WebGL load only after opening; playback waits for ready. The demo owns
its animation data and never reads/writes live gameplay state.

Do not show a floating +1 at apple pickup; the eating/growth animation alone
communicates collection without an unexplained numeric label.

Show speeds 1/2/3/4 at 0/3/6/9s and speed 5 at 12s. Each of the five speeds
gets at least three actual moving seconds. The same route demonstrates turns
and apple pickup at 10.375s. Space pauses the replay from 15 to 18s, then it
resumes at speed 5. Brake to 4/3/2/1 at 18.5/19.25/20/20.75s and reach zero at
22s. Hold the final stop until the 25s endpoint. Keep the game's 1-5 cells/second
rates rather than speeding up the whole animation. Freeze poses, jaw and tongue
time during Space pause and the final stop; never reverse on a braking key.
Make the three-second pause obvious with a static large pause icon/card and a
subtle field dimmer while leaving the keyboard cues readable. The extra pause
time comes from shortening intermediate braking stages, retaining all five
three-second moving-speed samples and the final three-second stop.
Draw both status icons as SVG geometry in matching circles: two bars for pause,
a square for stop. Use the same card styling and keep the status labels below.
The first route corner is moved slightly to keep the turn cue separate from
an acceleration cue. A closed circuit keeps the longer travel inside the field.

Generate key flashes for both route turns and speed changes. Speed increases
flash the current travel arrow; decreases/stop flash its opposite. Keep the
responsive arrow/Space cluster inside the lower-right projected blue field
frame. A compact 0-5 indicator with five bars sits inside the upper-left frame;
no explanatory paragraphs are shown. Keep the viewport/camera fixed and all
movement inside the visible field. Duration, stages and cues share one timeline.

Input-aware hints: use navigator.maxTouchPoints or any-pointer: coarse to prefer
gestures, including hybrid devices that also have keyboard/fine-pointer input.
An observed touch pointer also enables gesture priority when capability reporting
is incomplete. Subscribe to capability changes and clean up listeners on unmount.
Do not infer the input mode from viewport width or user-agent strings. Hide hints
until capability detection completes, avoiding keyboard flashes on touch screens.

Touch mode replaces the keyboard cluster with an SVG finger moving along the
direction of the same timed turn/speed cue. Its progress is driven by replay time,
so viewer pause/resume and repeat stay synchronized. Keyboard-only devices retain
arrows and Space. The live game already maps directional swipes to arrow events;
tap-to-pause is not implemented, so the touch demo shows the pause status without
inventing a tap cue or changing live gesture/gameplay rules.

Changed implementation files:
- src/components/ControlsDemo.tsx
- src/components/ControlsDemoScene.tsx
- src/components/LandingPage.tsx
- src/assets/controlsDemo/timeline.ts
- src/assets/controlsDemo/replay.ts
- src/assets/sportSnake/SportSnakeModel.tsx
- src/assets/sportSnake/SportSnakePart.tsx
- src/styles/controlsDemo.css
- src/hooks/useTouchControls.ts
- scripts/check-controls-demo.cjs
- scripts/check-input-hints.cjs
- this record.

Validation: node scripts/check-controls-demo.cjs; npm run build.
Also run node scripts/check-input-hints.cjs for touch/keyboard/hybrid detection,
coarse fallback, observed-touch priority, capability changes and listener cleanup.
The regression checks real rendered-head velocities at all five speeds, three-second minimum moving
stage durations, 3s completely static zero-speed stop distinct from Space pause,
key/scene/UI timing, field containment, eating lift/growth, grounded tail and
deterministic replay. Earlier wave/eating helper checks and HTTP landing smoke
checks also passed. Browser tools previously failed initialization (missing
runtime path); interactive visual verification remains pending.

Manual checks:
1. Open the demo: loading finishes before playback; models, turns/eating and the
   Space pause are visible. Inspect desktop and narrow screens.
2. Watch the five sustained speed stages. The indicator runs through 1-5 and back
   down to zero, arrows match turns/acceleration/braking, and the head never
   reverses or leaves the field. The final stop stays still for three seconds.
3. Pause/resume the viewer, repeat, close with Escape/backdrop/close button and
   verify focus restoration. Reduced motion waits for explicit playback.
4. Skip to gameplay, return home and check subsequent starts/direct training
   links. The demo must not alter live game state or controls.
5. Compare a touch phone/tablet, keyboard-only desktop and touchscreen laptop.
   Touch and hybrid devices show swipes; keyboard-only devices show keys even in
   a narrow browser window. Using a mouse/keyboard on a hybrid keeps gesture hints.
   Check swipe directions at turns and speed changes, including replay/pause.
