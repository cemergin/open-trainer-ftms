# Open Trainer upgrade plan

Build a free desktop cycling app around a real FTMS trainer. Every view shares one ride clock, one set of controls and one local ride history.

1. **Keep control of the bike.** Test trainer-originated stops, delayed indications, timeouts and reconnects with fake GATT. Invalidate obsolete work. Require an explicit resume after interruptions. Verify on a KICKR CORE before claiming hardware compatibility.
2. **Protect rides.** Keep an unfinished ride recoverable after failed writes, preserve newer checkpoints and validate generated power targets before saving. Check save, restore, export and stale-tab behavior.
3. **Make workouts worth repeating.** Add City surges with short efforts and longer recovery bends. Give Mild, Spicy and Hot distinct effort densities. Keep each shuffled profile reproducible, with a fixed duration and bounded targets.
4. **Make a playable circuit.** Translate ride distance into laps, rivals and cadence streaks. Reward consistent power. Use an angled chase view, editable rider kit, a circuit map and 20 distinct city routes. Keep scoring separate from Bluetooth commands. Replay recorded samples to recover progress.
5. **Unify the interface.** Use shared color and type tokens, compact workout choices, a visual preview and prominent trainer controls. Let the rider switch between Arcade and Dashboard mid-ride. Surface results and make Trainer Lab useful for diagnostics.
6. **Check and ship.** Review the diff against main, measure complexity and coverage, run verification and dependency audit, try the simulator in both views, inspect Lab and check the deployed GitHub Pages build.

## Audit and fixes

### Trainer control and recovery

A queued Start or target could delay a rider trying to stop. Pause and End now invalidate obsolete work and submit the control request promptly when the app owns the trainer. Commands already transmitted cannot be recalled. A lost connection or unconfirmed Stop needs explicit attention. Fake GATT and ride tests cover late responses, trainer-originated stops, cancellation and recovery. A simulator cannot confirm physical resistance release.

A browser interruption used to risk losing progress or overwriting a newer ride. The app checks the checkpoint before resuming, keeps recovered rides paused and offers an export on save failure. Simultaneous writes from separate tabs remain best effort. Keep one ride tab open and export local history before clearing browser data.

### Ride experience and game

The previous display let workout intensity compete with the current interval percentage. The ride screen now puts the target watts beside the intensity adjustment and separates virtual game speed from trainer speed. Escape pauses a ride. The finish card combines the race result and training metrics, with direct access to analysis.

In ERG, a gearing change can affect reported speed at the same power. The race now uses watts when available. A change above 10% gives five active seconds to settle while pedaling with power. Missing the target during that window earns no extra streak time. This is a scoring choice informed by [Wahoo’s trainer modes](https://support.wahoofitness.com/hc/en-us/articles/4409280891794-Trainer-control-modes-for-CORE-with-the-Wahoo-app) and [ERG guidance](https://support.wahoofitness.com/hc/en-us/articles/4402565516946-A-Guide-to-using-ERG-mode). Actual time in the power pocket stays measured.

### Workout design

Using average power as the next reference penalized riders for completing easy intervals. Auto now considers the recorded reference and any final intensity reduction on a completed trainer ride with the same preset. Demo rides cannot influence it. Power zones require the rider’s own FTP.

The more demanding timed presets use five minutes of stepped warm-up and five minutes of stepped cooldown at the durations offered in the app. Short sessions have fewer pushes. The [American Heart Association’s warm-up and cool-down guidance](https://www.heart.org/en/healthy-living/exercise-and-physical-activity/fitness-basics/warm-up-cool-down) informed these general presets. Riders can extend the ramps in Workout studio.

### Verification

Run `npm run verify` for the library, app, release checks and packed consumer. For a desktop smoke test, choose **Try a demo → City surges → 15 minutes → Hot**. Verify that the profile updates immediately. Start, pause with Escape, resume, switch views and finish. Check the saved record after reload and verify that entering and clearing FTP shows and hides zones.

## Hardware acceptance ride

Pair one KICKR CORE with desktop Chrome or Edge. Check cadence, speed and power against the trainer, start a low target ERG session, adjust once, pause, resume, then stop. Check that no earlier target is applied after stop. Try a disconnect and recovery, verifying that reconnect alone never restarts the workout. Confirm that the final ride is available after reloading. Record actual outcomes separately from simulator results.
