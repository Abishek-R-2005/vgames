# The Lost Treasure · development log

The workspace was empty at the start. The local game uses three independent Babylon.js worlds, a FastAPI rules engine and a persistent SQLite demonstration database. Official rooms start in a waiting lobby. Demo access and draft scoring are development conveniences.

| Milestone | Status |
| --- | --- |
| Movement, ship and controls | Verified in Chromium. Selected all five character previews, walked, ran, jumped, rotated, zoomed, rebound keys and tested mast and camera collisions. |
| Elemental chests and inventory | Verified through keyboard travel. Collected all five objects, inspected the inventory, read the journal, opened every chest and assembled the chart. |
| Mystery Island | Verified the coordinates at the tracking station, updated the objective and walked through the cave entrance. |
| Treasure cave | Verified the four programming stations, vault password, treasure reveal, completion time and leaderboard score. |
| Competition and organiser tools | Verified official room creation, draft editing, preview, publication, shared start, close entry, announcement, pause/resume, projector and CSV export. |
| Browser, build and load verification | TypeScript and Vite passed. Five backend test cases passed. The complete browser journey ended at victory with zero page exceptions. Local PostgreSQL and the 100-crew SQLite exercise passed. |

## Verification on Windows

### Working crew and sailing update · 21 November 2026

- **Stairway view.** Moved the Water chest clear of the stair approach. The camera uses a wider view in a narrow window, checks the path between the camera and the pirate, and can raise its angle to see over rails. At an 892 × 835 viewport, a left drag halfway up the stairs turned the compass west. The captured frame shows the pirate from head to toe, the main deck, upper landing, navigator and port rail. The controller check also measured horizontal clearance at the solid mast.
- **People aboard.** All five selectable pirates share an articulated rig with shaped jaws, smaller heads, fitted coats, hands, separate thumbs and fingers, and moving elbows, wrists, knees and ankles. The planted and lifting feet follow different paths during a stride. Shoulder swing responds to walking speed and the torso turns with changes in direction. Edge sampled changes in knee, elbow and wrist angles during both walking and running. The two working crew members are a helmsman at the wheel and a navigator leaning over coastal soundings. Both work at fixed stations. Their motions and the rotating wheel were inspected in the running scene.
- **Vessel.** The hull, both decks, crew, stairs and puzzle objects share the same gentle heave, pitch and roll. Collision and movement use coordinates relative to the deck. A level camera horizon, a passing coastline, breathing square sails and foam along the hull convey travel. Reduced motion disables the hull rocking. Browser sampling recorded changes in the hull and sail transforms. The navigational sequence is still puzzle driven. The helmsman does not pilot a simulated route.
- **Introduction.** Five illustrated beats cover the late captain concealing his treasure, the intact chart, five torn fragments, the island station’s lost bearing and the four cipher digits that open the vault. The instruments conceal the puzzle answers. Chrome checked the captions, independently positioned fragments, skip, lobby replay and automatic return. A 390-pixel browser viewport exercised the reduced-motion version.
- **Build and controls.** TypeScript and Vite compiled successfully with a bundle-size advisory for the Babylon game chunk. All five backend rule tests and the organiser browser checks passed. Edge verified the captain and deck after graphics changes, resizing and reconnecting, and held the loader during a delayed foreground shader request. Chrome tested four camera headings, continuous mouse look, zoom, mast collision, running, jump, key rebinding and an emulated touch swipe. A short hardware-accelerated sample on this laptop at 1280 × 720 measured median ship rates of 144, 117 and 112 FPS on Low, Medium and High. Physical touchscreen hardware was not exercised.

- **Release playthrough.** On the final build, a disposable Chrome crew climbed and descended the guarded stairs, recovered the five map pieces, located the cave, solved the four cipher seals and opened the vault. The leaderboard showed 1,250 points. The three music samples differed and there were zero browser page exceptions. Edge also passed the delayed-shader, resize and reconnect checks using software rendering on the final build. The live frontend and proxied backend health endpoint both responded on the local game URL.

### Ship, camera and prologue update · 21 November 2026

- **Ship.** The open main deck now leads into a timber cargo bay beneath a full-width forward forecastle. Planked decking follows the bow, with oak knees, a painted bulkhead, hull wales and a grated hatch. A lantern marks either side of the starboard stairs. The browser crew climbed to the Star dial, walked against the upper guardrail, descended the same stairs, opened the chest in the stores and returned upstairs for the Air chest.
- **Camera.** Dragging or swiping orbits the stationary pirate. A mouse click engages continuous look, Escape releases the cursor and the wheel changes distance. The camera pulls in at obstacles and eases back out afterward. Chrome mouse drags completed four successive quarter turns. Continuous look, zoom, an emulated touch swipe, mast collision, camera clearance, walking, running, jumping and keyboard rebinding passed.
- **Prologue.** Three illustrated scenes show the captain concealing the chest, the intact island chart and five matching torn fragments. The first departure can be skipped. A lobby replay can be dismissed or allowed to finish. Browser checks observed five independently positioned pieces, the lobby return, captions on a 390-pixel viewport, and disabled motion under the reduced-motion preference.
- **Rendering.** The loader reports its current stage and waits for scene readiness and a rendered frame. Edge checks sampled the captain and deck on Low, Medium and High, after resizing from 1920 × 925 to 1280 × 720, and on reconnect. Holding the foreground shader request kept the loader visible. The live Vite frontend with hardware acceleration and the production build with software rendering both passed with zero browser errors.
- **Regression checks.** The frontend production build and all five backend rule tests passed. A disposable browser crew recovered all five fragments, completed the island station and four cave puzzles, opened the vault and appeared on the leaderboard with 1,250 points. Each round produced a different music sample. The browser reported zero page exceptions. The organiser checks also passed.
- **Scope.** The browser runs used local Windows Chrome and Edge. Touch input was emulated. Full gameplay still uses a keyboard. The short Low-quality frame-rate samples at 1100 × 730 were approximately 144 FPS on the ship, 140 on the island and 128 in the cave. These measurements describe this machine and run. The persistent local game and API answered at `http://localhost:5173/` and `/api/health`.

- **Edge ship rendering.** A cold-resume test delayed the local foreground shader and reproduced the reported ocean-only view at the ship spawn. The loader had dismissed before the pirate and deck could render. Character selection and all three worlds now wait for Babylon scene readiness and a completed camera frame. A failed render offers a reload while retaining the crew session. The updated Edge test checks rendered deck and captain pixels at 1920 × 925 across Low, Medium, High and reconnect, and holds the shader request during a cold resume. The normal localhost frontend and the built frontend both kept the loading screen visible until the shader arrived. The three-round browser playthrough and organiser suite passed again after the fix.

- **Browser gameplay.** Headless Google Chrome drove the ship, raised deck, cabin and storage routes using keyboard input and visible interaction prompts. It completed a separate real HTTP run on the built frontend and resumed a crew after a reload. Browser tests inspect the resulting score, journal, inventory, digits and completion. QA screenshots and machine-readable results are under `.runtime/qa`.
- **Controls and graphics.** At 1280×720, the median reported engine rate on the ship was 144 FPS for each preset on the laptop’s AMD Radeon integrated graphics through ANGLE/D3D11. Equal input intervals displaced the pirate 1.7 game units walking and 2.7 running. The mast stopped the pirate, shortened the obstructed camera boom and allowed the camera to extend again after crossing clear.
- **Round measurements.** Short stationary browser frame samples on Low at 1100×730 measured about 144 FPS in each scene. The browser measured nonzero Web Audio output and different scheduled note sets on the ship, island and cave. These samples cover one laptop and do not establish sustained frame rates for other hardware.
- **Event and persistence.** Backend integration tests cover unauthorised access, invalid room credentials, duplicate crew names, team isolation, replayed actions, simultaneous chest unlocks, time limits, hint deductions, published-content freezing and incorrect answers. Browser tests also exercised a 390px-wide entry screen. Gameplay is designed for keyboard and mouse.
- **Concurrency.** A disposable SQLite/Uvicorn server handled 100 simultaneous local crew workflows, 601 successful HTTP requests and zero errors over 10.09 seconds. Median latency was 581 ms and p95 was 3.66 seconds. This included simultaneous password hashing, character selection, item collection, discovery, chest validation, state reads and a leaderboard check.
- **PostgreSQL.** A local PostgreSQL 18 test cluster passed migration replay, private-schema privilege checks, organiser approval and a complete three-round scored voyage. A hosted Supabase instance and an event LAN have not been exercised.
- **Build.** Vite emits the Babylon.js game code as a lazy-loaded chunk. The build reports a size advisory for the approximately 1.26 MB minified game-engine chunk, about 310 KB gzipped.

## Implementation notes

The final live check ran on the actual Windows frontend at `http://localhost:5173/` with its persistent FastAPI server at `http://127.0.0.1:8173/`. The **Sea Trials** practice crew completed the game, opened the vault and appeared on the TIDES leaderboard with **1,250 points**. A returning player can resume their crew on the original browser. New crews can choose an unused name. The full run recorded no browser page exceptions. Its output is in `.runtime/qa/live-browser-results.json`.

All five character models, their equipment and the environments use authored procedural geometry. The title painting is a separate menu asset. The local practice room is already underway, and fresh official rooms require organiser publication and a start command. The backend polls room state and leaderboard data over HTTP. Gameplay movement stays local.

The local system is ready for practice. Event rehearsal on the intended network and official scoring approval remain with the organisers. No paid resources or public deployment were used.

### Fire station and reference captain update · 21 November 2026

- **Captain model.** Added contrasting cream coat facings and cuffs, brass coat buttons, long split coat tails, a wider belt buckle, and a lightweight back baldric with sheathed sword details to the captain’s existing articulated procedural model. Other selectable pirates keep their own silhouettes. The TypeScript production build succeeds.
- **Fire station.** Moved the Fire chest from the cabin roof footprint to the open main deck at the cabin entrance, where the normal game route can see and reach its interaction. The existing Burning glass pickup, Fire puzzle answer, fragment reward, and score logic remain unchanged. A production browser run collected the Burning glass and opened the Fire chest successfully.
- **Verification.** The frontend production build passed. All five backend rule tests passed. A full browser voyage reached the Fire chest and unlocked it with no page exceptions, then stalled on the aft-deck return route. The existing Edge render harness could not launch its temporary headless Edge profile in this Windows session; the interactive CUA window listing also timed out. The live Vite frontend and local API health endpoint respond at the local URL.
- **Limitations.** The complete three-round browser journey and a visual Edge inspection of the new captain outfit were not completed in this pass. The production build still reports the existing large Babylon engine chunk advisory. No player data or puzzle rules were reset.

### Collectible decoys and pickup feedback · 21 November 2026

- Added five locally modelled, collectible decoys to the ship: a corked message bottle, stopped pocket watch, bent cabin key, cracked spyglass and pirate lucky coin. The five original puzzle tools still map one-to-one to the five chests; decoys can be collected and inspected in the inventory but do not solve any chest.
- Clarified the nearby action cue so loose gear reads “Collect” and scenery reads “Inspect”. The inspection panel for scenery now explains that it cannot be collected and directs players to loose gear.
- Added a browser journey step to collect the bottle and backend voyage assertions for all five decoys. Frontend production build and all five backend tests pass; the backend voyage test confirms decoys remain in inventory while the original five tools complete the puzzle.
- The browser harness opened the Fire chest but still stops at the existing aft movement waypoint before completing the voyage. Its temporary preview server also reports a Windows cleanup timeout. The old 5173/8173 services could not be replaced because their ports are owned by an external process. Vite and Uvicorn started on 5174/8174 in the workspace terminal, but this terminal’s network sandbox could not confirm that the browser can reach those ports. Existing database files were retained.

### Competition rules and local recovery · 22 November 2026

- The ten ship items share the same collection prompt and inventory treatment. The extra items have physical descriptions that leave the chest matches for the crew to deduce. Moving the Fire chest to starboard cleared the cabin doorway.
- Each crew has three attempts per chest. A third incorrect offer starts an independent 120-second cooldown in server competition time. The chest and journal show the remaining time. Pause, refresh and reconnect preserve it.
- Final standings use server-recorded vault completion order and show precise elapsed time. Optional organiser point totals remain available in exports. Crews still exploring have no rank.
- A complete Edge voyage collected all ten objects with the keyboard, restored a chest cooldown after reloading, opened all five chests and finished the island and vault. SQLite rule tests and a disposable PostgreSQL migration and voyage passed.

### Organiser start and saved crews · 22 November 2026

- Removed the automatic start of the seeded TIDES room. Its first startup after this update carried six existing crews into the waiting room. Existing finishes remain visible as prior finishes. Item collections, character choices and puzzle progress are retained. Outstanding cooldowns keep their remaining duration.
- The lobby and HUD show server-confirmed elapsed time in HH:MM:SS. A lightweight clock request supplies the displayed value. All nine backend tests passed, including migration of a 29-hour practice clock, pausing active locks and subsecond finishing order. A browser organiser journey verified zero before Start, ticking after Start, a stable paused reading after reload and ticking again after Resume.

### Third-person camera and narrated introduction · 22 November 2026

- The camera eases mouse and touch orbit independently of the pirate’s heading. Movement follows the rendered view. A sweep against padded ship solids protects the camera near plane, including at cabin lintels, stairs and overhead beams. Low ceilings bring the camera over the shoulder. Tight views widen gradually and soften the nearby character. Open space restores the chosen wheel zoom.
- Five local English MP3s narrate the illustrated introduction over a quieter maritime theme. Captions follow each line. The narration toggle, Skip, Replay, tab visibility and master mute are supported. Recorded speech totals about 39 seconds and 318 KB.
- The production build passed. In installed Edge the controller journey checked full horizontal orbit, pitch limits, wheel zoom, camera-relative walking, running, mast contact and three graphics settings. Across 87 indoor samples the camera stayed clear of the cabin walls and ceiling. Its distance measured 6.10 on deck, 2.29 inside and 6.10 after exiting.
- Edge played all five recordings on replay, toggled the narrator and stopped playback on Skip. A separate Edge crew collected the ten ship items, opened the five chests and completed the island and final vault with zero page exceptions. The disposable PostgreSQL test also passed.
- Edge loaded the live game on both localhost ports, 5173 and 5174. The frontend and backend were left running with TIDES waiting. Desktop automation lacked approval to open a foreground Edge window. Verification used the installed Edge browser in an isolated automated session.

### Organiser access from the waiting lobby · 22 November 2026

- A waiting or paused crew can open its room’s organiser portal in a second tab. The title screen also links to the portal. Local testing has a visible **Sign in with test account** button and manual credentials. The shortcut appears on loopback when the backend verifies the built-in account. Both sign-in options use the ordinary organiser authentication endpoint.
- The Event tab shows **Start competition** when a waiting room’s published rules are ready. New rooms show **Review room rules** and return to Event after publication. Signing out revokes the organiser session and preserves the crew session.
- The production frontend build and all 11 backend tests passed. In an isolated database, installed Microsoft Edge opened the portal from a waiting crew, rejected an incorrect password, signed in with the test account, retained the selected room through reload, and released the crew into Round 1 on Start. Manual sign-in, publishing a new room, Pause, Resume, clock persistence, sign-out, CSV export, the projector and the mobile sign-in layout also passed.
- Installed Edge verified the live game and portal on ports 5173 and 5174. The TIDES Start control was enabled, all seven crews were present, and the room was left waiting. Both local service pairs are running. The desktop permission check declined access to the foreground Edge window, so the live browser check used an isolated Edge session.

### Local organiser sign-up and visible Burning glass · 22 November 2026

- Added local-only organiser account creation with unique, normalized usernames, a 12-character password minimum, password confirmation and automatic sign-in. The backend restricts sign-up to local mode and loopback requests, applies a registration throttle and stores password hashes. Production still uses its configured organiser credentials.
- Renamed and explained the optional college field as a crew affiliation for the private roster and CSV export.
- Moved the Burning glass out of the crowded captain’s cabin to the open main deck ahead of the cabin. Enlarged its luminous glass and brass frame and raised the handle to make it recognizable from normal third-person views.
- The production frontend build and backend Python syntax compilation passed. Restarted both local service pairs to load the signup endpoint. The saved TIDES room remains running with all nine crews.

### College name at crew registration · 22 November 2026

- Added **College name (optional)** below **Team name** on the join form. It accepts up to 100 characters and saves to the same team record used by the organiser roster and CSV export. A returning crew can supply a college when rejoining from its saved browser session. Leaving the field empty preserves an existing affiliation.
- The production build and all 12 backend tests passed. In a disposable room, Edge registered one crew with a college and another without one. The organiser journey checked the saved value in the roster and in the downloaded CSV, including a college name containing a comma. Edge also checked the field at mobile width and on the live game at localhost port 5174.

### VeCoders event logo · 22 November 2026

The home header now displays the supplied winged VeCoders logo beside the event name. Edge loaded it at desktop and mobile widths, and the frontend production build passed.
