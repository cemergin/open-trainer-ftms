# Open Trainer — Ride without subscriptions

[![CI](https://github.com/cemergin/open-trainer-ftms/actions/workflows/ci.yml/badge.svg)](https://github.com/cemergin/open-trainer-ftms/actions/workflows/ci.yml)

Ride indoor workouts on your own smart trainer, race through 20 cities, and keep your history in your browser. Open Trainer is free and open source. No account, subscription or install required.

**[Ride at opentrainer.me](https://opentrainer.me/)** · **[Illustrated rider guide](https://opentrainer.me/guide.html)** · [PDF manual](https://opentrainer.me/guide/rider-guide.pdf) · [Share with a friend](https://opentrainer.me/guide.html#share) · [Trainer Lab](https://opentrainer.me/lab.html) · [FTMS library](./packages/ftms/README.md)

[![A simulated Tokyo ride with live power, cadence, heart rate and an interval profile](./apps/trainer-lab/public/guide/arcade.png)](https://opentrainer.me/?city=Tokyo)

**Try the 30 s guided demo** for a simulator tour of the power pocket, intensity and pause controls. Choose **Try a demo** to preview a full workout without hardware. For a real ride, use desktop Chrome or Edge and a Bluetooth FTMS trainer. Physical qualification is pending, including KICKR CORE. See the [compatibility record](./hardware/compatibility.json).

## Your first ride

1. Open the [ride app](https://opentrainer.me/) in desktop Chrome or Edge.
2. Choose **Try a demo**, or power on your trainer, close other apps using it, and choose **Connect trainer**. Pairing requires your button click and browser permission.
3. Pick a workout and duration. Leave **Reference power** on **Auto**, or choose a comfortable starting watt value.
4. Preview the profile, start pedaling, and press **Start ride**. Adjust **Workout intensity** with the large −/+ buttons as you go.
5. Use **Pause ride** for a break or **End ride** to finish and save. Timed workouts finish automatically.

For a physical trainer, use HTTPS or localhost and a device that advertises Bluetooth FTMS and the selected control mode. Start with a low target and confirm telemetry, pause, and stop behavior with your hardware. If pairing fails, check firmware, Bluetooth permissions, and whether Wahoo, Zwift, or another app still holds the connection. End your ride before using Trainer Lab.

## Choose a ride or plan the week

Under **Choose a ride**, filter the eight presets by goal and compare the effort profiles. Pick a ride and set the duration to preview the workout. **Search** also matches names and shapes like “ramp”. **Saved** lists favorites from Workout studio and keeps each workout’s own duration.

Open **Sessions** beside Search for eight fixed workouts. Choose a card to preview the full set and the effort cue. In ERG, the reference starts at 100 W or your saved FTP if lower. You can edit it or explicitly apply a higher FTP. The preview reflects trainer limits. On a 200 W reference, **2 on / 2 off** alternates 220 W with 100 W five times. **Social ride** is a solo spin at a conversational pace. [See all eight sessions, sample weeks and research notes](./TRAINING.md).

Open [Weekly plan](https://opentrainer.me/#plan) and choose a week. Start with **First rides**, **Club week**, **Race prep** or **Recovery week**. Compare daily minutes in each template. Edit the dated rows to see each ride’s interval profile, then choose **Save week**. **Repeat weekly** fills unplanned weeks from the following Monday. Weeks you saved individually stay in place.

For a longer block, choose **4-week program**, a goal, a starting Monday and two to four riding days. Review the four weeks before scheduling. Dated plans and open drafts stay in place. Rate completed trainer rides to get a suggested edit for next week. Only **Save week** applies that edit. [How progression works](TRAINING.md#build-four-weeks).

The **Workout log** below each week shows the trainer rides you actually recorded that week, including partial rides. Select a row or a completed day to open the same recording in **Past rides**. Rate your effort, mark a matching workout complete, or use **Schedule again** to add a built-in session to a draft without replacing a scheduled ride. **Ride again** keeps the original intervals.

**Progress & records** in Weekly plan or Past rides shows eight weeks of time or best five-minute power, personal bests from five seconds to twenty minutes, and Arcade badges. Select a week to open its log, or a personal best or badge to see the ride that earned it. These come from trainer recordings saved in this browser. Deleting a recording or reaching the 100-ride limit can change them.

Select a scheduled day or **Load ride** to go straight to setup. A completed day opens the recording. **Ride again** loads that workout without replacing its result. **Load today** is a shortcut on the ride screen. Check your targets and press **Start**. Finish the workout on a trainer and choose **Back to plan** to see your progress. A Friday workout ridden on Thursday still counts for Friday. If you rode separately, use **Mark complete** to count a matching ride from the same week. If several match, compare their Arcade points and ERG time in the pocket, then select one. The plan uses that ride’s score and counts its time only once. **Undo completion** reopens the planned workout and keeps the recording in Past rides.

**FTP test** is an optional self-paced 75-minute session for experienced riders. It requires resistance control and real power data for an estimate. Demo is practice only. [Read the protocol](https://opentrainer.me/guide.html#sessions) before choosing it. Review a valid estimate in the recap or Analysis. Your saved FTP changes only when you press **Save FTP**.

[Download an example training week](https://opentrainer.me/endurance-week.example.json). Import opens a draft for review. Export your week separately from ride backups. Nothing syncs to an account.

## Sunset Circuit

**Arcade** starts rides in immersive view. After connecting your trainer, choose **Pair & use heart monitor** to pair a Bluetooth heart-rate sensor and select its readings. For a demo, choose **Use demo heart rate**. A dash means no reading is available. The map tracks your position on the kilometre lap. The bottom profile tracks workout time, with the current interval highlighted and a white marker for progress.

Read **Step** for time left in this interval and **Ride** for time to the finish. Enable **Audio cues** or **Speak intervals** before starting or in Arcade’s **Menu**. Hover over or tap **Menu** for adjustments, fullscreen, ride details and ending the ride. Press **P** to pause or resume, **+** or **−** to adjust the current mode, **F** for fullscreen and **D** to switch between immersive view and ride details. You can also scroll down to see the charts. The map shows lap, position and game speed. Optional Audio cues mark a new lap and a timed finish.

**Arcade** opens a pixel bike race. **Dashboard** shows the workout without the game. Switch views during a ride without pausing or changing the trainer target. Try **City surges** with Spice on for short pushes and recovery bends. A 30-minute City surges ride has 6 Mild, 10 Spicy or 15 Hot pushes.

- **PB ghost** races your furthest completed run of the same timed workout, route and trainer mode. Follow the translucent blue rider and the blue ring on the map. Scenery can change. Skipping or extending a workout ends the comparison. FTP tests and open-ended rides are excluded. Demos race only demos. The ghost never changes the trainer load or your position among the five rivals.
- In **Dashboard**, switch between Balanced, Big digits and Chart focus during a ride. In **Rider settings**, choose whether to show the chart and workout profile. This browser remembers your choices.
- With power and no cadence reading, the rider animates at an illustrative pace. Recorded cadence stays blank. A measured zero stops the legs.
- Watch for local jokes, subscription spoofs and a breakaway paywall as you ride. Arcade mixes these surprises into the regular scenery automatically. Sprint to race a pigeon, pedal to set the busker’s tempo or hold your target to make the office worker cheer. These animations leave trainer resistance and scoring alone. [Preview the encounters](https://opentrainer.me/visual-review.html#satire).
- In Arcade, open **Edit rider** before starting. Choose your riding stance, art style, jersey, shorts, helmet, frame, skin tone and race number (01–99). **Save rider** keeps the kit in this browser, separate from ride backups. Pedal to follow the racing line. World tour changes scenery each virtual kilometre across 20 cities. The tour visits Miami, Tokyo, Istanbul, New York, Los Angeles, Amsterdam, Athens, Bangkok, Paris, London, Hong Kong, Shanghai, Moscow, Sydney, Rio de Janeiro, Singapore, San Francisco, Cairo, Ciudad de México and Nevşehir. Pick a single skyline to keep it through the ride. A lime ring marks your bike on the road. The map shows your lime dot and five rivals. The angled chase view keeps your race number visible as you pedal.
- Choose **Cinematic → [Nevşehir](https://opentrainer.me/?city=Nev%C5%9Fehir)** for a sunrise ride through Cappadocia. [Explore the roadside market](https://opentrainer.me/visual-review.html?city=Nev%C5%9Fehir#nevsehir) to see kilims, pottery, a steaming tea cart and a nazar tree. This imagined course combines generated scenery with a moving road, articulated legs and wheels. It uses your colors and bib with a fixed chase pose. The other 19 cities retain their pixel art and rider styles.
- Spectators cheer automatically on all 20 courses. Look for them along the route and near the lap line. Hard ERG intervals, grades of 3% or more and sprints draw bigger crowds. In the pixel cities, watch the signs when you sprint. Scenery never sends trainer commands.
- Race five virtual riders around 1 km laps. Earn one point per metre. In ERG, every 10 consecutive seconds in the power pocket earns 100 more. After 10 seconds, hold the target for a 20% virtual speed boost. After a target change greater than 10%, you have five seconds to settle without losing the streak while pedaling with power. Maintain cadence within 5 rpm of the start of your in-pocket streak for 25 additional points every ten seconds. In Resistance and Terrain, steady cadence earns the boost and 100 points every ten seconds. When cadence is unavailable the game uses positive power to detect pedaling.
- ERG game speed scales to the current target and tops out at 21.6 km/h before bonuses. Going over target adds no speed. Missing power falls back to capped trainer speed. Other modes use trainer speed or an estimate from power and pace the pack to your unboosted progress. Game bonuses never change trainer commands or recorded workout distance.
- Each city has its own pavement, roadside landmarks, bends and rises. These are visual changes. Only your ride controls and workout determine resistance. In **Terrain**, the selected training route sets the grade independently of the skyline.
- Each kilometre gives you a fresh goal. Collect 60 seconds in the pocket in ERG or 60 seconds of boosted riding in Resistance or Terrain. The seconds can come from separate efforts. The lead rider surges periodically.
- Active time drives the race. Pausing freezes it. Checkpoints preserve the samples used to rebuild the score. The finish screen shows the result.

See the [upgrade plan and hardware ride checklist](./UPGRADE.md).

## Build a ride that suits today

Choose **15, 20, 30, 40, 45, or 60 minutes**, or take an open-ended **Free ride**.

| Workout        | Ride feel                                             |
| -------------- | ----------------------------------------------------- |
| Steady ride    | A consistent middle effort with warm-up and cool-down |
| Five efforts   | Repeated efforts with recovery between them           |
| Recovery spin  | A gentler session                                     |
| Tempo cruise   | Sustained tempo with changes in effort                |
| Rolling hills  | Alternating climbs and recoveries                     |
| Mountain climb | One-minute steps leading to a sustained summit        |
| City surges    | Short accelerations and longer recoveries             |
| Free ride      | Ride until you choose to finish                       |

### Intensity first

Set reference watts once, then adjust the workout using **50–150% intensity**, in five-point steps. Intensity scales the whole ERG workout, including ramps; the current watt target stays visible. For example, a 100 W reference × a 125% effort × 110% intensity requests about **138 W**. Trainer ranges and increments still apply, with an app ceiling of **600 W**.

**Rider settings** saves optional FTP locally. Saving it leaves reference power unchanged. Before a timed ERG ride, compare the planned time in each power zone with the suggestion in Rider settings. Only **Apply … W reference** changes the current preset. Switch presets to return to Auto, or type a manual reference to keep across presets.

Suggestions use 65% of FTP for Steady ride and Recovery spin, 75% for Tempo cruise and both climbing presets, and 80% for Five efforts and City surges. The reference rounds down to a 5 W step before the preset applies its multipliers. For example, with 250 W FTP, Tempo cruise offers 185 W and peaks at 204 W before trainer limits. Review the peak and choose a reference that suits you. Targets on imported ramps use one-second estimates for the zone preview.

The optional heart rate reminder only displays a message in this tab when fresh readings reach your chosen value. It cannot evaluate your health or stop the bike.

**ERG transitions** start at up to 100 W and resume at up to 50 W, subject to trainer steps. If a reported range has no target between 0 and 50 W, ERG stays unavailable. Large increases build in stages. Cadence below 50 rpm holds increases. Three seconds of fresh low readings from the same source cause the target to ease. Each increase needs a new cadence reading and recent bike data, even if packets arrive in separate bursts. A trainer that has never supplied cadence can use fresh positive power. If a selected cadence signal drops out, ERG holds increases until it returns. These are software heuristics pending hardware testing. Confirm a warm-up skip or a rise from 120% to 125% with a second click within five seconds.

**Auto** looks for the last real ERG ride you completed on this preset without skips. It uses the reference watts recorded for that ride. It remembers reductions and caps the suggestion at the preset default. It ignores warm-up averages and simulator rides. It does not measure or estimate FTP. With no ride history, the default 30-minute steady ride starts at 60 W, settles at 100 W, and cools down at 50 W. Presets are general workout patterns, not personalized training prescriptions.

### Season to taste

Timed presets hold a fixed power target for each step. With a 100 W reference at 100% intensity, **Mountain climb** holds 80, 90 and 100 W for a minute each on the way up. ERG still eases into large increases. Studio workouts and imported profiles can use continuous ramps.

Select **Classic** for the standard profile or choose a pepper in **Spice**.

- **Mild** smooths the changes.
- **Spicy** mixes in one-minute sprints with at least a minute at lower power after each.
- **Hot** adds sharper changes and more sprints where time permits. The preset peak stays the same.

For example, a 30-minute City surges ride has two minute-long sprints on Spicy and four on Hot. The other pushes are 20–30 seconds. **Recovery spin** never adds sprints.

Five efforts, Rolling hills, Mountain climb and Tempo cruise keep the same total hard time as Classic across all three Spice levels. In **Five efforts**, a minute sprint finishes a selected effort. The setup preview counts its lead-in and sprint as one continuous effort. For example, the 60-minute workout has 25 minutes of hard blocks and 25 minutes of recovery between the warm-up and cooldown. The hard label describes the profile, while FTP zones reflect the actual targets.

**Shuffle** chooses another repeatable mix. Duration, warm-up, and cool-down stay intact, and recovery rides remain gentle. The profile stays fixed once the ride begins and is preserved in recovery checkpoints. Each preset remembers its mix while the page is open; use **Edit workout → Save favorite** to keep it. Spice applies to timed ERG presets; free rides, custom workouts, resistance, and terrain use their own controls.

### Choose how the trainer responds

Available modes depend on your trainer's capabilities.

| Mode           | Trainer behavior                                                    |
| -------------- | ------------------------------------------------------------------- |
| **ERG**        | Follows the workout's target power, including ramps                 |
| **Resistance** | Holds a resistance level; gearing and cadence determine your power  |
| **Terrain**    | Changes simulated grade with estimated distance along a local route |

Rolling hills and Mountain climb are power profiles. Choose **Terrain** under **Ride control** to send slope commands. Terrain routes loop, and you can race a ghost from a previous ride on the same route and with the same demo/physical source. A ghost ends when its recorded ride ends.

**Workout studio** lets you create blocks, repeated groups, ramps, and optional cadence cues. Reorder steps, save favorites, or import/export workout JSON. Workout targets must stay within **0–600 W**; optional cadence cues must be **1–250 rpm**. Custom workouts retain their targets and can be scaled with intensity.

## While you ride

- **In the pocket** uses the larger of 8 W or 5% either side of the target. At 105 W that’s 97–113 W. The white marker follows smoothed watts and stops at either end of the gauge. It stays visible while ERG adjusts and disappears if power data goes stale. Arcade scoring and ride analysis use the unsmoothed samples. Reduced-motion preferences disable animation.
- **Your live rhythm** shows two minutes of power, heart rate and the ERG target. The watts display and chart use the median of the last three consecutive samples within three seconds. A single dip or spike has less effect. Trainer readings arriving separately stay available for up to 2.5 seconds each, then leave gaps. The chart freezes during pauses and returns with recovered rides. Trainer Lab shows the original packets. Select a heart-rate source under **Sensors** to see BPM.
- **Up next:** the next interval's scaled power, duration, and cadence cue, with a final 10-second highlight and a finish-line card for the last block.
- **Adjust on the go:** change intensity, **Skip interval**, add **+1 min this interval**, or choose **+5 min ride** in the controls or immersive menu. Each tap adds five minutes before a named cooldown. During cooldown it adds time after the last step at or below finishing power. In Terrain and Resistance the ride mode still controls the load. Skipping shortens the projected finish time without adding activity time, distance or work. History labels a skipped finish **Finished with skips**. Free ride shows trainer distance in place of the interval clock. Intensity changes while paused apply on resume.
- **Optional coaching:** enable **Audio cues** and **Speak intervals** independently. In Dashboard during a ride, select **Speak intervals** to hear the next step about eight seconds early, then “3, 2, 1” before the switch. In Arcade, press **D** for ride details to enable it. The countdown also appears on the road. Speech and the target label use planned watts, including intensity changes. The trainer can still be building toward them. The immersive border is blue below target, green on target and red above, and stays neutral while settling.
- **Energy estimate** in Menu and the recap uses roughly one dietary kcal per kJ of measured cycling work. This is approximate and varies by rider. Missing power leaves a partial estimate. Demo values are simulated.
- **Automatic pause** requires repeated readings below 20 rpm for 20 seconds. The timer appears for the final 10 seconds. A reading of at least 20 rpm or 20 W cancels it. Missing cadence alone cannot cause a stop. A separate pause protects against complete trainer silence or browser sleep. Resume manually when ready. Low-cadence ERG protection still applies.
- **Keep the screen awake:** the app requests a screen wake lock during a session and displays its status. Keep the tab visible; browser support and permission still apply, and a closed computer cannot stay awake this way.

**Escape** pauses an active ride outside fullscreen and form fields. **End ride** sends Stop and saves the partial ride. Pauses do not count toward activity time. The app cannot command a disconnected trainer or guarantee physical resistance release without an acknowledged Stop.

## Sensors, saved rides, and recovery

Select **Signal** next to your trainer for the age of power and cadence readings, packet gaps and the latest command response. Download a text report without device names or the ride trace. After a Bluetooth drop, check the trainer’s resistance first. **Reconnect & recover** retries the same device while the tab is open. After a reload, use **Connect to recover**. Confirm the target and pedal before selecting **Resume ride**.

After a ride, your rider crosses the line in the last city. A brief burst of confetti celebrates the finish. Reduced motion keeps the scene still. Add an optional **1–10 effort rating** after the ride saves. Change it or clear it on the same screen.

![Guided demo finish with a Tokyo finish line, ride metrics and an optional effort rating](./apps/trainer-lab/public/guide/finish.png)

Expand **Past rides** to see your saved sessions. In **Analyze**, choose **Compare with prior Arcade best** to overlay your furthest earlier matching ride when one is available. Open a ride for its training details, analysis, FIT and CSV exports, or deletion. Multiple rides can stay open together. For new recordings, **Ride again** previews the saved steps, including extensions, at their original 100% intensity. Adjustments and skips from the previous ride do not repeat. Review the targets and start when ready. Older rides without a saved plan and the guided demo have no replay button.

Pair separate standard Bluetooth **Heart Rate**, **Cycling Speed and Cadence** (crank cadence), or **Cycling Power** sensors. Choose trainer, external, or no source independently for each metric. Stale external values remain missing instead of silently switching sources. Demo and physical sources cannot be mixed within a session.

The app stores ride history and recovery in this browser’s IndexedDB. It imports existing history on first use and verifies it before freeing local storage. Use one tab to ride. If another tab changes your history, reload before starting. **No cookies or cloud uploads are used.** Different browsers and site addresses have separate histories, including localhost and the hosted app.

- **Resume after an interruption:** checkpoints save every five seconds of recorded riding and on lifecycle/page-exit events. Return to the same browser and site, reconnect through the recovery card, then choose **Resume ride**. The workout, intensity, Spice mix, mode, source choices, samples, and interval edits return paused; time away is excluded. Pair external sensors again when needed.
- **Past rides:** keep the latest **100 rides**, including partial rides. Analyze, compare, export, or delete them. Recover or archive an active checkpoint before deleting its ride. Demo records are labelled separately.
- **Ride analysis:** review interval averages, peak power, cadence variation and ERG time on target. New ERG rides record planned watts, the target the trainer acknowledged and measured power separately. The recap, analysis and Arcade exclude held or building targets from scoring and allow five seconds to settle after planned changes over 10%. For example, holding 100 W while ERG waits to build to 180 W earns no pocket credit. The measurements still count toward work. Changing only a heart monitor keeps continuous power analysis available. Complete power recordings of at least ten minutes show weighted power from rolling 30-second averages. FTP enables intensity factor and estimated load. After 20 minutes with power and pulse, similar average power in both halves allows a descriptive comparison of power per beat. Use these estimates for context only. Enter your own FTP to see each zone’s watt range and time in zone. Missing samples and gaps are excluded. Distance is estimated from trainer speed; work is mechanical kJ, not dietary calories.
- **Activity exports:** download CSV or FIT. CSV includes planned and acknowledged ERG watts, control state and recorded intervals when available. FIT writes a lap per recorded interval, with a single lap for older data or gaps in the timeline. FIT uses the [official Garmin JavaScript SDK](https://github.com/garmin/fit-javascript-sdk), includes measurements and lap/session/activity summaries, and uses active ride time; pause wall time is not reconstructed. Direct uploads to activity services and FIT workout exchange are not included.
- **Backups:** **Export ride backup** saves versioned JSON with the recovery checkpoint. **Merge ride backup** validates the complete file before writing, preserves longer local records and an existing checkpoint, and reports failures without replacing saved data. Imports allow up to **128 MB and 100 rides**, subject to browser storage limits. Workout favorites are separate; export them from the studio.

**Moving to [opentrainer.me](https://opentrainer.me/)?** Open **Past rides → Manage local ride data → Merge ride backup** and select your exported JSON file. Pair the trainer again and import saved workouts separately in Workout studio. Clearing site data removes local records, so keep a backup.

## Arcade visual review

[Ride through Ciudad de México](https://opentrainer.me/visual-review.html?city=Ciudad%20de%20M%C3%A9xico&moment=Street%20satire) to preview the palace, the Ángel and the luchador. [Inspect the jacaranda, Metro sign and taco stand](https://opentrainer.me/visual-review.html#cdmx) at a larger scale.

[Browse 51 riders](https://opentrainer.me/visual-review.html#riders) to try ten riding stances in Anime, Arcade, Cartoon, Manga and Neon, plus [Alpine Glow](https://opentrainer.me/visual-review.html#alpine). Select **Compare #51** in the style menu to see its Climber stance, wider Tour shoulders and neon highlights alongside the original riders. Star a few, open **Favorites** and press **Play** to compare them at the same cadence. Drag **Pedal** to inspect a single frame. **Use** saves the selection in this browser. In the Arcade kit editor, confirm changes with **Save rider**.

[Open the visual evaluator](https://opentrainer.me/visual-review.html) to replay eleven moments across 20 cities, compare pedal positions and measure drawing time. Rate the six criteria and export a review before switching scenes. See [the comparison procedure](./DESIGN.md#visual-review-loop). **Run 4 scenes · 20 s** plays the pack start, corner exit, roadside shadows and cheering section, reports timing for each, then restores your selected moment. The evaluator uses your local rider and scripted motion. It never connects to a trainer.

## Trainer Lab

[Run capability checks](https://opentrainer.me/lab.html#checks) after ending your ride and disconnecting. Choose **Use simulator → Checks → Run checks** for a rehearsal. For hardware, secure the bike, leave it unoccupied and stationary and review the proposed low targets before confirming. The sequence checks supported targets, activity commands and fresh telemetry, then attempts Stop. Acknowledgments cannot verify physical resistance or release. **Copy report** omits device names and sensor values. See the [walkthrough](https://opentrainer.me/guide.html#checks).

[Open Trainer Lab](https://opentrainer.me/lab.html) for diagnostics and development. Use the section shortcuts and sticky Stop control during a test. Freeze the chart to inspect a trace while packet collection continues. The command panel separates queue time from transport latency.

- Inspect capabilities, supported ranges, decoded telemetry, recent charts, machine-status packets, and command timing.
- Exercise individual trainer controls and download snapshots or session logs.
- Record raw transport traces and replay complete recordings offline while disconnected.
- Choose **Use simulator → Run 80 W demo test**. Under **Live response**, try ±10 W or ±10 rpm, hold 105 W, sprint at 180 W, or recover at 60 W. **0 rpm** drops cadence while keeping power. **Coast** zeros both. **6 s dropout** briefly stops bike data and then restores it.
- Try **rpm → watts** or **Watts → rpm** to split the simulated bike notifications. Select **Together** to return to one packet. Check the raw trace while the display combines fresh readings.
- **Run 25 s workout** steps through 80, 90, 100, 180 and 60 W for five seconds each. **Follow targets** clears overrides. Pause, Stop and manual target changes clear them too. These buttons change only the Lab simulator’s readings. The chart, packet age and exported trace reflect them. They never send trainer commands or affect a ride in another tab.
- Follow the 12-step physical device qualification flow, keep draft notes, and export a sanitized report.

Simulator tests and trace replay do not qualify physical hardware. The first KICKR CORE session and release evidence are tracked in the [device integration guide](./DEVICE_INTEGRATION_GUIDE.md), [hardware validation policy](./HARDWARE_VALIDATION.md), and [production readiness checklist](./PRODUCTION_READINESS.md).

## Share and contribute

- **Riders** can use **Share** in the header to send the public app link or copy it when system sharing is unavailable. You can also share the [rider guide](https://opentrainer.me/guide.html) or a city link like [Tokyo](https://opentrainer.me/?city=Tokyo). A link carries no ride history.
- **Testers** can [report a bug or trainer compatibility](https://github.com/cemergin/open-trainer-ftms/issues/new/choose). Remove device identifiers and personal data first. Report security issues [privately](./SECURITY.md).
- **Contributors** can start with the [developer setup](./CONTRIBUTING.md), [architecture](./ARCHITECTURE.md) and [design system](./DESIGN.md). The project is [MIT licensed](./LICENSE).

## Run locally

Use Node.js **22.13+ (22.x), 24.x, or 26+** and npm **10.9+**. Node.js 24 is the recommended development toolchain (`nvm use`).

```sh
git clone https://github.com/cemergin/open-trainer-ftms.git
cd open-trainer-ftms
npm ci
npm run dev
```

Open the URL printed by Vite: by default, [the ride app](http://127.0.0.1:4173/) and [Trainer Lab](http://127.0.0.1:4173/lab.html). The development server requires port 4173 to be free. **Try a demo** works without a trainer.

```sh
npm run verify
```

Verification runs formatting, strict typed lint, library and app coverage checks, release-gate tests, type checking, production builds, and a clean packed-package consumer. Library coverage gates require 95% statements, lines, and functions, and 80% branches. See [CONTRIBUTING.md](./CONTRIBUTING.md) for the workflow and toolchain details.

## Package and app architecture

This workspace contains the independently publishable **`@open-trainer/ftms`** library and the **TypeScript/Vite riding app and Trainer Lab**.

The trainer core depends on the small `FtmsTransport` port. Web Bluetooth and mock adapters share the same public trainer API; recording, replay, and fault-injection adapters support diagnostics and tests. Read-only state and streams carry telemetry out, and serialized async commands carry controls in.

```ts
import type { Trainer } from "@open-trainer/ftms";
import { createWebBluetoothTrainer } from "@open-trainer/ftms/web-bluetooth";
import { createMockTrainer } from "@open-trainer/ftms/testing";
import { createWebBluetoothSensor, createMockSensor } from "@open-trainer/ftms/sensors";
```

The app consumes these public APIs through a [single services entry point](./apps/trainer-lab/src/services/index.ts) for trainer adapters, storage, downloads, and browser capabilities. Shared design tokens and components drive the UI. Views do not parse Bluetooth packets or access GATT characteristics directly.

See the [package README](./packages/ftms/README.md) for API examples, [ARCHITECTURE.md](./ARCHITECTURE.md) for boundaries, and [DESIGN.md](./DESIGN.md) for the UI system.

## Publish the app for free

After CI passes on `main`, GitHub Actions deploys the same production build tested in Chromium to [GitHub Pages](https://opentrainer.me/). See [GITHUB_PAGES.md](./GITHUB_PAGES.md) for deployment checks, local reproduction and rollback.

<details>
<summary>Maintainers · npm releases, versioning and hardware checks</summary>

## Manual npm release

The **Publish npm package** GitHub Action is manual and defaults to a dry run. It installs dependencies from the lockfile, runs the complete test/type/build suite, and verifies the package archive before any publish step can execute.

For a real release:

1. Merge the Changesets-generated version pull request described below. npm versions cannot be overwritten.
2. In the npm package settings, configure a GitHub Actions trusted publisher for user `cemergin`, repository `open-trainer-ftms`, workflow file `publish.yml`, environment `npm`, and allow the `npm publish` action.
3. Optionally protect the repository's `npm` environment with required reviewers.
4. Open **Actions → Publish npm package → Run workflow**, select `publish`, choose the `next` or `latest` tag, and enter `publish @open-trainer/ftms` exactly.

The workflow uses short-lived OIDC authentication and publishes provenance from a GitHub-hosted runner. If an initial token-authenticated publish is required before npm will let you configure the trusted publisher, add a narrowly scoped automation token as the `NPM_TOKEN` secret on the `npm` environment, publish once, then remove the secret after trusted publishing is configured.

See npm's [trusted publishing documentation](https://docs.npmjs.com/trusted-publishers/) for the one-time registry configuration.

## Versioning and changelogs

Published versions are managed with [Changesets](https://github.com/changesets/changesets):

1. For a user-visible library change, run `npm run changeset` in the feature branch.
2. Select `@open-trainer/ftms`, choose the semantic version impact, and write a short user-facing summary.
3. Commit the generated `.changeset/*.md` file with the pull request.
4. After changes land on `main`, the **Version packages** action creates or updates one version pull request containing the calculated package version, lockfile, and changelog changes.
5. Merge that version pull request when ready, then use the manual npm release workflow above.

Changesets combine multiple pending entries and apply the highest required bump. Documentation, tests, CI, and unpublished Trainer Lab changes do not need a changeset. The versioning bot never publishes to npm.

## Device qualification and release gates

Stable npm publishing stays blocked until a physical report matches the source, build configuration, and locked dependency fingerprint. The `next` channel supports hardware evaluation. This npm gate does not block local rides or GitHub Pages.

Qualification drafts track fresh session counters and supported resistance-command encodings. Metadata changes and changed device names reset physical evidence; reconnect only the same physical trainer during one report, since device names are not unique identifiers. Follow the [device integration guide](./DEVICE_INTEGRATION_GUIDE.md) and [hardware validation policy](./HARDWARE_VALIDATION.md) before submitting evidence.

</details>
