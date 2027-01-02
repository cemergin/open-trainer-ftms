# Open Trainer design system

The ride should feel calm, readable from the bike, and lightly alive. A warm paper setup sheet sits beside a charcoal timing board. Lime identifies the primary action, target power and current effort. Warm amber identifies simulated data and helpful notices. Errors use a separate warm red treatment.

Desktop is the current design priority. Mobile-specific polish and phone trainer testing are deferred at the user's request; the existing responsive fallback remains available.

## The shared visual language

Every page imports `ui/system.css`. This entry point loads the tokens and reusable controls, then sets the native interaction defaults. Use the `.paper` theme for light setup surfaces. Labels, field borders and keyboard focus adapt together.

- Use `.panel` for a group and native `dialog` with `.dialog-heading` for a modal. Both use the panel radius. Buttons, fields, nested images and selected workout labels use the control radius. The radius difference matches a four-pixel inset including the border.
- Reserve circular shapes for markers, swatches and the countdown. The full-bleed road has square edges. Graph bars have smaller top corners.
- Use `data-reading` for power, cadence, speed and heart rate. The immersive display repeats the power status in words. Its edge light fades while paused or settling.
- Use the shared spacing and typography scale. Page CSS arranges the controls. Fluid display type, print sizes, chart geometry, artwork and animation can scale with their medium. Keep theme colors in the token file.
- `test/design-system.test.ts` checks the CSS with PostCSS as part of the regular app suite. Check rendered dialogs as well as the base page at compact desktop sizes.

## Files and boundaries

- `apps/trainer-lab/src/ui/tokens.css` defines semantic colors, font families and sizes, spacing, radii, focus treatment, and motion. Adjust shared values here. Color names express roles rather than a particular palette.
- `apps/trainer-lab/src/ui/components.css` defines reusable native controls, metric groups, choice cards, notices, and status badges. Components use semantic HTML and existing browser focus, disabled, radio, and select behavior.
- `apps/trainer-lab/src/style.css` imports the shared entry point and handles page composition, workout profile, power feedback, history/recovery, responsive layouts, and riding mode. The rebuilt diagnostic Lab has its own stylesheet and shares the token/component system.
- Focused TypeScript modules under `apps/trainer-lab/src/ui/` render workout choices, power feedback, and ride-history rows. Hardware and persistence remain behind the services boundary.

- `apps/trainer-lab/src/ui/ride-screen.css` arranges the two views, the compact picker and the live instrument panel. The scene has its own pixel art palette.

## Component contracts

| Component       | HTML contract                                                                                                                    | States                                                                                                                          |
| --------------- | -------------------------------------------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------- |
| Action          | A native `button.button` with `.primary`, `.subtle`, or `.stop-button`                                                           | Native `disabled`, `:focus-visible`, hover, press                                                                               |
| Compact control | A native `button.square-button` or `button.icon-button` with an accessible label                                                 | Native disabled and focus states; fixed size prevents shrinking                                                                 |
| Text action     | A native `button.text-button`                                                                                                    | Underlined text remains identifiable without color                                                                              |
| Metric          | `.metric-label`, a numeric `strong`, and `.unit` or `small`; place in `.power-metric`, `.target-metric`, or `.secondary-metrics` | Tabular numerals prevent distracting movement; target uses accent color                                                         |
| Workout choice  | `label.workout-option` uses a native radio and shares `.ride-card` and `profileBar` with the finder                              | `:has(input:checked)`, focus-visible, and disabled derive from the real input                                                   |
| Form field      | A labeled native `select`, or `.watts-input` containing a number input and its unit                                              | Keep native constraints and validation; labels must reference input IDs                                                         |
| Notice          | `.notice`; add `.error-notice` for an error                                                                                      | Use `role="alert"` for actionable errors and native `hidden` when absent                                                        |
| Ride status     | `.state-pill` with text; add `.live` only during an active riding state                                                          | The live pulse stops when `.live` is removed; text remains the source of meaning                                                |
| Connection      | `.connection-dot`, optionally `.connected`, next to connection text                                                              | Dot is supplemental; always describe connection in text                                                                         |
| Simulator       | `.demo-badge` next to the connection controls                                                                                    | Explicit text identifies simulated data independently of color                                                                  |
| Power guidance  | `.ride-feedback` combines a text label, target range, gauge, trainer-speed readout, and a streak counter                         | `data-band` is `waiting`, `below`, `pocket`, or `above`. The needle stays visible as ERG settles and hides when watts go stale. |
| Recovery        | `.recovery-card` explains the saved workout/time and exposes reconnect/recovery or archive actions                               | Restored rides stay paused until explicit Resume; never imply automatic trainer control                                         |
| Ride history    | `.history-row` shows ride identity, metrics, and a CSV action                                                                    | Last 100 rides; label simulator and partial records; offer a separate JSON backup export                                        |

## Setup and saved data

Eight native workout choices expose Steady ride, Five efforts, Recovery spin, Tempo cruise, Rolling hills, Mountain climb, City surges, and Free ride. Their descriptions explain the effort pattern; hills and mountain are ERG power profiles, not route simulations. The steady-target field is optional: an empty field selects a conservative Auto suggestion, with a visible explanation that it is a starting point rather than a fitness test. The rider can override it or use target adjustment controls.

History and recovery describe browser-local storage plainly. The last 100 rides and unfinished checkpoint need no account, cloud, or cookies. Per-ride CSV and the JSON backup make the data accessible. Storage failures must replace the saved claim with actionable export guidance.

## Layout and motion

Dashboard previews the effort profile. Arcade shows the course. Weekly plan gives the seven days their own page. A single Load ride action returns to setup and keeps the selected day visible. Workout profiles use the same visual language across the planner, ride picker and setup. Live gauges and standings appear once the session starts.

The editor puts a paper template list beside dated schedule rows. Template bar height shows minutes on a common one-hour scale. The colored profiles in the schedule show the planned intervals. The saved calendar lines up all seven dates, workout shapes and actions. Select an unfinished day to load the workout or a completed day to open its recording. Ride again and Undo completion have separate targets. Rest dates have no action. The completion line shows the fraction of scheduled rides finished, independently of the workout log’s recorded time.

`ui/disclosure.css` gives native details and summary elements a shared chevron, open state and short entrance animation. Tool headings keep icons on the left and context on the right, with a second line on narrow screens. Past rides nests these disclosures and keeps key stats visible while collapsed. Reduced motion removes the transitions and profile animations.

Setup uses a compact masthead so the connection controls and workout dashboard appear sooner. Desktop places workout selection beside the dashboard. Active riding hides setup and uses two columns for power and guidance at widths of over 920 px, keeping interval progress and ride controls visible. The responsive fallback stacks panels on narrow screens; it is not a claim of phone Bluetooth support or completed mobile validation.

Hover and press feedback uses short tokenized transitions. The live badge breathes softly; only the current interval shimmers, and only while the ride status is live. Arcade uses a 1920 × 864 pixel canvas with a shared sample-based scoring model. Distance scrolls the road and cadence moves the legs. The Dashboard view skips canvas rendering. Both views share the same workout and control state. The gauge pairs blue/below, lime/on-target, and amber/above with explicit text; the on-target range is within 5 W or 5% of target, whichever is greater. None of the motion carries essential information. `prefers-reduced-motion: reduce` disables interpolation and continuous animation while keeping the current race position visible.

Keep HTML state classes tied to actual application state. Keep numeric wattage readable, avoid flashing warnings, and never use motion to imply that a physical trainer is connected. The simulator badge remains explicit throughout a demo.

## Trainer Lab

The Lab shares the desktop visual language while exposing a denser diagnostic view: power/cadence/speed and additional reported fields, freshness, a recent telemetry chart, capabilities/ranges, separate connection/control/activity states, manual ERG/resistance/simulation controls, and packet/session history. Missing fields display a dash. Stale values are labeled as the last received packet, not presented as live. The 80 W test sequence is visibly simulator-only; snapshot and log exports support troubleshooting.

## Rider kit

Courses use one foreground scale in `ui/scene-scale.ts`. At the player’s contact patch, 58.5 logical units represent one metre. Use the same depth factor for a rider, their shadow, and adjacent scenery. Give each roadside sprite a height in metres and source bounds so a lamp, tree, and bike retain their proportions through a pass. The skyline is a separate illustrated backdrop.

The chase view uses a road bike model in millimetres, with a 995 mm wheelbase, 338 mm wheel radius and 172.5 mm cranks. `ui/rider-geometry.ts` solves each leg from the hip and ankle so the foot follows the spindle through the full circle. These proportions serve illustration only. The helmet and shoulder seams have a stronger outline at race scale. Each row of the race number follows the jersey taper and shoulder sway.

`ui/glimmer.ts` draws moving light over the cached skyline. `ui/road-verge.ts` draws surf, paving and planting outside the projected curbs. A separate preview clock lets the landscape move with the rider stationary. Pausing stops the animation, and switching to Dashboard cancels the frame loop.

The kit editor uses native radio groups and a number field. Draft changes stay in the dialog until Save rider. The editor and chase scene share the exact pixel renderer in `ui/cyclist.ts`. Keep player and rival numbers unique. The service in `services/kit-storage.ts` validates each palette and bib independently of ride history and checkpoints. The editor stays off the active ride screen so riders can always reach Pause and End.

## Component design brief

```text
<rider>
Design for someone looking at a laptop from the saddle, with both hands on the bars.
Their first question is whether to hold their effort or adjust it. They own their
trainer and keep their data locally. A ride requires no account or subscription.
</rider>
<references>
<example>A race jersey pairs a two-digit bib with a narrow band of contrasting fabric.</example>
<example>A velodrome timing board pairs a large fixed-width reading with its target directly beneath it.</example>
<example>A bicycle computer separates actual power, cadence and elapsed time with fine rules.</example>
<example>A 1980s arcade cabinet frames a vivid streetscape with a quiet physical control panel.</example>
<example>A road racer seen from behind rides low with a lean torso, elbows close to the ribs, narrow hips and the rear tyre directly beneath the saddle. Glints move across an open wheel. Helmet vents converge at the nape.</example>
</references>
<constraints>
Pair a warm paper setup sheet (#eeeae0) with a charcoal timing board (#222124).
Use lime for targets (#d6fa54), sky blue for cadence (#a4d5ed) and lilac for
trainer speed (#cabbf4). Use locally bundled Archivo Variable for a tight wordmark,
wide headings and tabular readings. Keep apparel details small so they do not
compete with controls. Reserve pixel detail for the 1920 × 864 race scene. Limit instrument motion
to transitions that explain a change, with a reduced-motion fallback. Give live
buttons at least 44 pixels. Avoid glowing panels and decorative stat cards because
they compete with the road. Always label simulated data and separate game speed
from trainer speed. A missing sensor must never look like a measured zero.
</constraints>
<task>
Check the racer at riding size. Keep the bib legible and the silhouette clear against both sand and night streets. Show the pedal arc at four crank angles.
Ship one desktop layout. At 1280 × 720 show actual watts, ERG target, intensity
adjustment, interval countdown, Pause and End without scrolling. Show the next
effort once. Check waiting, paused, lost control, recovery and finish. Keep racing
hands-free. Preserve all controls and timing when switching to Dashboard.
</task>
```

The viewing distance sets the type hierarchy. The comparison with a physical timing board keeps the target close to the reading. Stated edge cases keep a polished demo from obscuring an interrupted ride. The next test is a real rider reading the target and the next interval from the saddle without reaching for the screen.

## Component ownership

| Layer             | Owner                                                                 | Contract                                                                                                                                                                       |
| ----------------- | --------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| Foundations       | `ui/tokens.css`                                                       | Semantic color, typography, spacing, control size, focus and motion values.                                                                                                    |
| Shared components | `ui/components.css`, `ui/dom.ts`                                      | Native controls, numeric instruments, `data-reading` colors and text updates that preserve stable DOM nodes. Lab and Ride use the same metric roles, independent of DOM order. |
| Ride instruments  | `ui/instruments.ts`, `ui/feedback.ts`, `ui/up-next.ts`                | Render a state snapshot. Mode determines the value, units and accessible adjustment label. The power window and analysis use the same tolerance.                               |
| Ride controller   | `main.ts`, `ride.ts`                                                  | Own user actions, lifecycle, command ordering and persistence. Hardware, browser capabilities and storage enter through `services/index.ts`.                                   |
| Race              | `arcade.ts`, `ui/arcade.ts`, `ui/circuit-map.ts`, `ui/circuit-art.ts` | Score recorded samples and render the current frame. Kit and city selections never issue trainer commands.                                                                     |
| Results           | `ui/recap.ts`, `ui/ride-analysis.ts`                                  | Render the same measured ride data in the compact recap and detailed analysis.                                                                                                 |

Add a city in `ui/circuit-map.ts`. The selector and lap sequence share that list. Add a skyline and a cameo to the typed renderers and update the route test. Choose surface, palette, hill amplitude and bend in `ui/road.ts`. Use the same projection for paint, props and riders so tyres stay on the pavement. The visual profile is independent of the FTMS simulation grade. Draw on a 480 × 216 logical grid with half-unit road and quarter-unit rider detail. The scenery cache holds only one skyline. In immersive view keep telemetry at upper left, the lap map at upper right, the interval at lower left and the ride controls at lower right.

## Forced perspective in Arcade

The 2.5D chase camera keeps a level horizon. The lens in `ui/road.ts` halves projected scale at 9.5 m ahead at rest and 8.1 m at 40 km/h. The rider stays at the same size with 25 units of pavement behind the rear wheel. Reduced motion locks the lens at its resting length. The road, props and cyclists still use one metre scale. Use `ui/track-geometry.ts` for receding walls and `ui/track-architecture.ts` for the rail and arch geometry. The winged sun is decorative. The checkered road surface marks the lap line.

The camera follows part of the automatic racing line. The waterfront shifts faster than the skyline, while the rider keeps full contrast and distant objects pick up haze. Movement depends on distance so a paused ride or restored session retains its composition. Reduced motion disables the added camera shifts and gull takeoff. Select **Under the arch** and **Corner exit** in the review to inspect the near plane and the bend. Check the pack at rest, the near edge of passing signs and the ring around the player.

Wheel rotation follows distance divided by the tyre circumference. Cadence drives the chain, legs and subtle compression of the jersey. Speed and road curvature set the lean around the line between the tyre contacts. Check that both tyres stay planted in a corner. The asphalt grain, wheel tracks and chipped paint follow distance, while the reflected light follows the sky. Compare Miami in sunlight with Tokyo at night.

The foreground uses contrast and light to separate planes while keeping hard pixel edges. `ui/course-light.ts` projects cached silhouettes from the sprite artwork. The arch, roadside objects and bikes share the course’s light direction. The rider samples the shade at seven heights. Curved sections use the selected kit and skin colours as their midtone, with a warm or cool rim facing the light and a blue bounce along the opposite edge. Compare **Arch shadow** with **Under the arch** in Miami and inspect **Roadside shadows** for the palm crossing the kerb. The shadows follow a still silhouette so tiny animated details do not flicker across the road.

## Visual review loop

Use **Run 4 scenes · 20 s** for a repeatable comparison. The review returns to the selected moment and keeps all four frame timings for export. Inspect the pack at the start, wheel contact at corner exit, the direction of roadside shadows and the spectators’ footing in the cheering section. In Nevşehir, check the photographic jersey against the animated legs at every pedal angle.

Open [Arcade review](https://opentrainer.me/visual-review.html) or use `/visual-review.html` on the development server. It uses the production drawing code with a fixed kit and no trainer. Use **Enlarge pedal poses** to inspect the collar, hand contact and knee flexion through all eight crank positions. Select a city and a moment, then run five seconds at 90 rpm and a scripted 7 m/s. Compare at the same viewport and refresh rate. Rate the six criteria and record one concrete issue before exporting. Change the weakest area first. Repeat the same scene and inspect the city sheet for regressions.

The synthetic speed test measures RMS deviation from 7 m/s at 60 Hz with uniform quarter-second updates, excluding startup. It checks interpolation, independent of the browser frame timer. The timing panel measures browser callbacks and CPU time spent submitting draws. GPU completion and real trainer variability are outside that measurement. Edge density describes texture and can increase with visual noise. Use visual judgment for the design scores.

| Criterion  | First pass / 5 | Revised / 5 | What to inspect                                                                      |
| ---------- | -------------- | ----------- | ------------------------------------------------------------------------------------ |
| Definition | 4              | 4           | Read a two-digit bib at race size. Distant riders deliberately simplify.             |
| Detail     | 3              | 4           | The surface should be recognizable even if the skyline is covered.                   |
| Beauty     | 3              | 4           | Broken reflections should lead to the horizon without bands across the frame.        |
| Style      | 4              | 4           | Check the narrow silhouette, pixel edges and restrained kit accents together.        |
| Taste      | 3              | 4           | Check sight lines to the lap gate and separation from rivals in a pass.              |
| Animation  | 2              | 4           | Check wheel travel separately from cadence and steady motion between sensor samples. |

These ratings are a design review of this iteration. The timing and geometry checks are independently reproducible. The first Miami pack run measured 5.23 m/s RMS deviation. Interpolating one measured update behind the ride clock reduced the regular-input result to under 0.01 m/s. The visual delay is typically a quarter of a second. Points, commands and recorded distances still follow the original ride samples. Check Tokyo at the lap line and Cairo just before a pickup after changing the camera or the rider.
