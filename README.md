# En Route Dixon Support Tool

An offline classroom reconstruction of the R-side radar scope and D-side Aircraft List for Melissa Dixon’s research on radar associate decision support.

The intro and workstation use an original Sector 66 schematic based on the FAA Academy Jackson Low training chart. The locally bundled Droid Sans Mono Slashed font credits Google and cosmix.org. Its license and attribution are in `public/fonts/`.

## Running the workstation

Use Node.js 22.13 or newer. From the project directory, install the pinned dependencies and start the development server.

```sh
npm ci
npm run dev
```

Open the local address printed by Vite. The introduction screen names the project and shows the Sector 66 schematic. **Start demo** opens the workstation and begins the exercise. **Pause** and **Resume** preserve scan progress. Drag the divider or focus it and press the arrow keys to resize the displays. **Full screen** toggles the presentation window.

For the production version, run the following commands.

```sh
npm run build
npm run preview
```

The build generates `dist/` as a standalone presentation bundle. After the first dependency installation, development and builds work offline. It contains the application, stylesheet and font. To present without npm or internet access on a machine with Python 3, serve that directory locally.

```sh
python3 -m http.server 8080 --bind 127.0.0.1 --directory dist
```

Then open [the local presentation](http://127.0.0.1:8080).

## Deploying to GitHub Pages

1. Add the public source to a GitHub repository. Review the staged file list and any existing Git history before pushing. Keep the local references, original training documents, photos, and generated files outside the public history. The ignore rules cover the local reference directory, build specs, and generated output. For a repository that already contains private files in its history, use a fresh public repository with a clean history.
2. In the repository’s **Settings → Pages**, select **GitHub Actions** as the build and deployment source.
3. Push to `main`. The workflow installs the locked dependencies, runs the simulation unit tests, builds the app, and uploads only `dist/` to Pages. The live URL appears in the deployment job. A project site is typically available at `https://<owner>.github.io/<repository>/`.

Vite generates relative asset URLs so the same bundle works at the Pages repository path and at the root of a local server. Fonts and app assets ship in the build. [GitHub Pages workflow documentation](https://docs.github.com/en/pages/getting-started-with-github-pages/using-custom-workflows-with-github-pages) · [Vite base path documentation](https://vite.dev/guide/build#public-base-path)

## Presenter controls and sequence

The simulation runs for three minutes of active time. Advisories and popups leave the clock and aircraft moving. Unresolved advisories stay clickable, including after the exercise ends. You can review one popup at a time. Later advisories appear at their scheduled time and proximity without replacing the open popup. Use **Pause** and **Resume** to control playback manually. Toggle **2× speed** to run a three-second scan in 1.5 seconds of wall time. **Next event** advances to the next new advisory, departure, or exercise end. It also works while paused. **Reset** restores Ready at 1×, with the original roster, routes, positions, and coordination states.

| Active time | Aircraft and event | Result of YES |
| --- | --- | --- |
| 00:30 | AAL123 approaches the scripted Sector 67 clip. A purple `[PVD 67]` appears beside AAL123. Click it to review the PVD request. | The call-sign annotation turns yellow and a white P follows the radar block. Transmission awaits coordination and approval. |
| 01:00 | N573MD appears at 100 near KJAN. | The departure uses its original route. |
| 01:15 | N573MD gains a clickable purple MOA advisory. | The list shows `KJAN./.[MHZ..SQS..IGB]..KCBM`. Only the bracketed portion is teal. The aircraft continues on the original track until the amendment is finalized. |
| 02:15 | DAL452 approaches the southwest H40 segment. | The advisory disappears. The third radar line becomes `3150-H40`, with an external R on its left. KIAH remains on the next line. H40 acceptance remains pending. |
| 03:00 | The clock stops. | All resulting indications remain available until Reset. |

After the MOA amendment, click the teal bracketed segment to open **Send/Acknowledge Route**. **OK** finalizes the route in white as `KJAN./.MHZ..SQS..IGB..KCBM`. The exercise treats this step as the R-side subsequently issuing the amended clearance and the pilot complying. N573MD begins the turn on the next radar scan. **Cancel** or **Escape** keeps the teal route available for later acknowledgment and the aircraft on its original track.

All visible radar tracks show the call sign, three-digit altitude, CID and destination, using the same aircraft data as the ACL. DAL452 displays KIAH before and after confirmation, with the handoff suffix and external R added on confirmation.

See the [presenter cheat sheet](PRESENTER.md) for a short walkthrough.

## Simulation assumptions and limitations

- The FAA Academy training chart uses relative geometry. The reconstruction reconciles two photographed viewports in a 900 × 940 local drawing. MHZ, SQS, IGB, MEI, the western J4-20 corridor and southwestern H40 edge anchor the drawing. H27 occupies the southern edge. Nearby Columbus 3 and Meridian 2 West have subdued outlines. Only Meridian 1 West has active status. Coordinates, distances, altitude ownership and aircraft performance are schematic.
- AAL123 is scripted westbound toward F30 at an illustrative 14,000 feet. Its projected path is flagged for a Sector 67 clip. The exercise starts at 36 synthetic NM and subtracts 1.6 per three-second scan. After ten scans, 20 remain. At 4 remaining it holds short of the illustrated boundary for the rest of the exercise. This path-progress relationship is independent of map scale and displayed ground speed. Verbal coordination and receiving-controller approval still apply.
- N573MD represents an already airborne KJAN departure. The supplied chart gives Meridian 1 West from 8,000 feet MSL up to but excluding FL180. The scenario assumes an active area and a routing issue at 10,000 feet on the supplied V245/IGB plan. The alternative via SQS is a scripted recommendation. The original track advances via MHZ toward the area’s southwestern edge and stops short. The finalized track leaves the current position, joins SQS from west of the MOA, and continues through IGB toward a schematic KCBM point. Late acknowledgments add a short westbound leg before the turn north. The revised route moves at roughly the same pace as DAL452. The exercise ends at 03:00 with N573MD still en route.
- DAL452 starts at a fixed southwestern position and moves southwesterly. The handoff requires the configured earliest time and proximity to the H40 boundary segment. Its proximity threshold of 28 drawing units is a visual staging parameter. Its stored CID remains 315, and its stored destination is KIAH from initialization. Initiation leaves the receiving controller's decision outstanding.
- Five background aircraft provide stable, synchronized context. Types, codes, altitudes, speeds, CIDs other than DAL452's, status cells, clock epoch and altimeter values are illustrative. EDST toolbar fields and the cropped surrounding panes are display chrome. Presenter controls, the divider, advisories, the bracketed route amendment, and dialog controls are interactive.
- The SOP and ZAE LOAs were absent from the supplied package. Vertical ownership, procedural applicability and example routes remain unverified. No operational route validation, clearances, transfers, external coordination, live data feeds, trained model or safety-performance measurements are included. Controller review is central to the exercise.
- The native FAA font and adaptation files were unavailable. Droid Sans Mono Slashed gives both DOM text and SVG text a diagonal zero and a distinct capital O while preserving ordinary ASCII identifiers. The purple, pending yellow and amendment teal are project-specified demonstration colors.

## Source and verification

The React/TypeScript view reads a single reducer snapshot. The deterministic clock, scenario gates and movement calculations are in `src/simulation/engine.ts`. Timing, proximity, flight paths and route data are in `src/simulation/config.ts`. The SVG map and moving blocks are separate components. No backend or runtime service is needed.

```sh
npm test
npm run build
npm run test:browser
```

The browser suite serves the production build on an ephemeral loopback port. It uses installed Google Chrome through Playwright Core. Set `CHROME_BIN` to a Chromium executable if needed. On macOS, the native fullscreen test briefly opens a visible test window. The remaining browser flows use headless Chrome and an injected clock. The suite defaults to the repository-style path `/EnRouteDixonSupportTool/` and blocks requests outside that path. Run `PREVIEW_BASE=/ npm run test:browser` to repeat the checks at the server root. Screenshots are written locally to `screenshots/`.

React, React DOM and Scheduler are distributed under the MIT license. Their license accompanies the presentation build in `licenses/React-MIT.txt`.
