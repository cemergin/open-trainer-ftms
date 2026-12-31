# Open Trainer upgrade plan

Build a free desktop cycling app around a real FTMS trainer. Every view shares one ride clock, one set of controls and one local ride history.

1. **Keep control of the bike.** Test trainer-originated stops, delayed indications, timeouts and reconnects with fake GATT. Invalidate obsolete work. Require an explicit resume after interruptions. Verify on a KICKR CORE before claiming hardware compatibility.
2. **Protect rides.** Keep an unfinished ride recoverable after failed writes, preserve newer checkpoints and validate generated power targets before saving. Check save, restore, export and stale-tab behavior.
3. **Make workouts worth repeating.** Add City sprints with short efforts and longer recovery bends. Give Mild, Spicy and Hot distinct effort densities. Keep each shuffled profile reproducible, with a fixed duration and bounded targets.
4. **Make a playable circuit.** Translate ride distance into laps, rivals and hands-free pickups. Reward consistent power. Support chase and overhead cameras, a circuit map, and four city skylines. Keep scoring separate from Bluetooth commands. Replay recorded samples to recover progress.
5. **Unify the interface.** Use shared color and type tokens, compact workout choices, a visual preview and prominent trainer controls. Let the rider switch between Arcade and Dashboard mid-ride. Surface results and make Trainer Lab useful for diagnostics.
6. **Check and ship.** Review the diff against main, measure complexity and coverage, run verification and dependency audit, try the simulator in both views, inspect Lab and check the deployed GitHub Pages build.

## Hardware acceptance ride

Pair one KICKR CORE with desktop Chrome or Edge. Check cadence, speed and power against the trainer, start a low target ERG session, adjust once, pause, resume, then stop. Check that no earlier target is applied after stop. Try a disconnect and recovery, verifying that reconnect alone never restarts the workout. Confirm that the final ride is available after reloading. Record actual outcomes separately from simulator results.
