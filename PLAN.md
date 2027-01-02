# Open Trainer: desktop riding plan

## Current priorities · January 2027

This release focuses on the path from choosing a ride to saving it.

### Athlete review follow-up

- **Trainer control** — Replay both split packet orders. Verify an 85 rpm build to 180 W and easing to 50 W at 30 rpm, stale signal holds, same-source timing and explicit resume. Test files include `ride.test.ts` and `ride-signal.spec.mjs`.
- **First ride** — Use the 30-second demo, both clocks and coaching controls. Check P, D and Escape after toggling cues, filtered selections, visible recovery and a paused restore.
- **Training** — Check that Spice keeps the Classic hard duration in Five efforts, Hills, Mountain and Tempo. Compare peak, longest effort and zones before applying an optional FTP reference. Verify saved weeks preserve constraints.
- **Results** — Compare planned, acknowledged and measured watts. Held targets earn no credit. Check lap goals, reduced motion, effort rating, replay preview, FIT laps and CSV in the simulator.
- **Persistence** — Exercise migration, reload during an edit, a month of traces, conflicting tabs, blocked storage and quota rollback. See `ride-archive.spec.mjs`.
- **Still to qualify** — Test on physical hardware, including a KICKR CORE, and verify cadence response, control acknowledgements and recovery over a full ride. Chromium simulations only establish app behavior.

### 1. Ride improvements and regression checks

| Priority | Change                                                                                                   | Acceptance check                                                                                                                                    |
| -------- | -------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| P0       | Remove diamonds, their score and the 40 m movement cap in both renderers. Keep lap markings and streaks. | At 131 W and 86 rpm, pass 120, 200 and 240 m continuously. Pause and restore should preserve progress.                                              |
| P0       | Use planned ERG watts for interval speech, intensity changes and the target label.                       | With 86 W acknowledged and 131 W planned, announce 131 W. Never narrate each intermediate trainer step. Keep measured watts separate.               |
| P1       | Add five minutes on demand while riding or paused.                                                       | Two presses add ten minutes. Preserve the current effort, cooldown, elapsed time and checkpoint. Hide in Free ride.                                 |
| P1       | Add a peripheral power cue and visual countdown.                                                         | Blue below, green in range, red above. Neutral when settling, paused, without power or outside ERG. Show 3, 2, 1 with the optional countdown tones. |
| P1       | Label each workout's purpose. Show estimated kcal in Menu and the recap.                                 | Use measured work only. Flag partial coverage and demo data. No required profile.                                                                   |

### Workout feedback and Lab scenarios

- **Power and signal** — Keep the gauge marker visible at both extremes. Smooth isolated dips and accept separate cadence and power packets. Test steady 105 W, missing cadence, stale signals and a real stop separately.
- **Stepped presets** — Check one-minute 80, 90 and 100 W plateaus on a 100 W Mountain climb. Spicy and Hot can replace efforts with minute sprints and lower-power recoveries. Preserve the selected duration, preset ceiling, saved workouts and studio ramps.
- **Coaching** — With Speak intervals selected, preview the upcoming effort and planned target eight seconds early. Count down 3, 2, 1 on the workout clock and change the target only at the boundary.
- **Trainer Lab** — Change simulated power and cadence, coast, mute bike data for six seconds or play a 25-second workout. Verify chart, raw trace, replay, reset and Stop. Keep these controls out of physical connections and offline replay.

### 2. Validation

- **Desktop** — The test suite covers workout discovery, weekly planning and JSON validation, pause, extension, recovery, exports and control failures. Four pages share the same UI foundation. The public address is [opentrainer.me](https://opentrainer.me/) with HTTPS enforced.
- **Rendering** — Short desktop Chromium traces compared fresh simulator sessions with restored checkpoints containing 3,600 synthetic samples. Median frame spacing was about 33 ms in both cities. The 95th percentile was about 33 ms in Tokyo and 50 ms in Nevşehir for both history sizes. Each run included a checkpoint write. These short traces do not establish sustained performance on a physical trainer.
- **Long session pending** — Check frame pacing during saves, city changes and signal loss on a longer ride. Review gate feedback, sound levels and cue timing at riding distance.
- **Physical ride pending** — Compare spoken, planned, acknowledged and measured power through an interval, pause, resume and intensity edits. Verify cadence holds, disconnects, stop and heart monitor pairing on the KICKR CORE.
- **Rider feedback pending** — Compare five-point intensity adjustments with smaller steps. Test the optional lap and finish sounds in a real session.

### 3. Discovery and planning

1. **Choose a ride** shows goal filters, saved workouts, duration and effort previews inline. **Search** also matches names and shapes. Next, test a one-click start for an already connected trainer, today’s workout and recent rides. Keep optional first-ride guidance separate.
2. **Training week** is a Monday–Sunday template with editable rides, rest days, goal-based suggestions and a separate JSON export. Import creates a draft. Preview loads a preset without starting the trainer. Add completion and perceived effort review before suggesting four-week or seasonal progressions.
3. **Personalization.** Evaluate baseline calibration from warm-ups and sustainable effort. Show proposed changes for rider approval, keep manual overrides and avoid automatic escalation on missing data. Keep profiles optional.
4. **New worlds and sound.** Prototype a festival route with distinct stages and original music, then a French cycling tour with climbs, villages and a Paris finish. Separate music, ambience, coaching and effect levels. Keep scenery independent of resistance.
5. **Devices.** Explore opt-in Oura sync and redundant workout detection, then physical intensity controls and compatible fans.

## Outcome and scope

A free desktop app for the rider's Wahoo KICKR CORE and other ERG-capable Bluetooth FTMS trainers: connect, choose a workout, ride with clear power guidance, pause/end, and keep the activity data. The goal covers the core indoor workout flow; it does not claim full Zwift feature parity. Physical pairing and resistance response remain to be checked with the rider.

Desktop is the current priority. Mobile-specific polish and phone trainer testing are deferred at the user's request; the responsive fallback remains. GitHub Pages publication is in scope. Accounts, cloud storage, multiplayer, a 3D world, and a new frontend framework are outside this iteration.

## Implemented experience

- Eight workouts include seven timed profiles and an open-ended Free ride. City surges alternates short efforts with easier bends. Rolling hills and Mountain climb use ERG power. Terrain mode follows a separate grade profile.
- Auto uses the last fully ridden physical ERG session for that preset. It remembers a reduced intensity and caps the suggestion at the preset default. Riders can set their own reference watts.
- Large power, cadence, speed, and time readouts; a below/on/above-target gauge with text; interval profile, countdown, and next-step guidance. Live movement and on-target animation respect reduced motion.
- Explicit control acquisition, acknowledged targets, Pause/Resume and End ride. Late commands cannot restart an ended ride. Disconnect/control loss interrupts the session; stale data, sleep, and sustained low cadence trigger a pause.
- Up to 100 rides, per-ride FIT and CSV, and a JSON backup export. Unfinished-ride checkpoints save every five seconds of recorded riding and on lifecycle/page-exit events. Recovery requires reconnecting and explicitly resuming; recorded time, workout, adjustment, samples, and measurements return paused.
- Browser local storage behind the service boundary. No cookies or cloud are used, and simulator data stays visibly distinguished from physical rides.
- Rebuilt Trainer Lab with shared UI tokens/components, richer telemetry and freshness indicators, power/cadence chart, capability/range inspection, manual controls, packet/command history, diagnostic exports, and an 80 W simulator-only test sequence.

## Implementation and validation status

1. Retained and hardened the independent FTMS library, including control ownership, transport cleanup, and queued-command behavior.
2. Completed parallel work on lifecycle/recovery, app storage/UI, and diagnostic controls. Large production changes receive independent review.
3. The combined app and library suites run under the strict hardening gates: formatting, typed lint, coverage, release checks, types, build, and packed-package verification.
4. Desktop browser verification covered workout selection, start/adjust/pause/resume/end, feedback, history, and reload recovery. A fresh-page recovery stayed paused, then resumed with the recorded data preserved. All ride controls fit at 1366 × 768. Trainer Lab's 80 W simulator sequence, 95 W adjustment, and Stop completed with a clean console.
5. Test in a separate preview when a rider is using a local build. A physical KICKR CORE session remains the final compatibility check.

## Architecture and design contracts

Trainer adapters and browser capabilities enter through `src/services/index.ts`; persistence is re-exported by that boundary. Workout plans and the ride lifecycle remain separate from UI rendering. Semantic tokens and reusable native components live in `src/ui/`; see [ARCHITECTURE.md](./ARCHITECTURE.md) and [DESIGN.md](./DESIGN.md).

## Verification and Codeflow

- Test observable behavior and failure cases, especially pending-command End races, honest stop acknowledgements, explicit recovery, malformed storage, and stale feedback.
- Measure source change size and inspect introduced complexity/duplication with a fresh read-only assessor. Keep raw telemetry in a private local note.
- CRAP1 requires per-function complexity and basis-path coverage. Verbosity requires configured AST/clone outputs; erosion requires CC and callable SLOC. Mark absent inputs unavailable; do not invent scores or install analyzers solely to generate them.
- Run at most one narrowly scoped cleanup pass for actionable regressions, then rerun relevant verification. Earlier assessments do not substitute for the final pass over the expanded scope.

## Hardened foundation

The merged FTMS hardening work provides control ownership, qualification checks, encoding selection and build identification. See [hardware validation](./HARDWARE_VALIDATION.md) before reporting device compatibility.
