# The Lost Treasure

A local third-person pirate expedition for two-person VeCoders teams sharing one laptop. The three chapters run in Babylon.js with a FastAPI referee. Each team has a private world. The server stores its progress, applies the room’s published rules and ranks the crews.

## Play on Windows

1. Double-click **START_GAME.bat**. On first setup it needs Python 3.12, Node.js 22.12 or newer, and internet access to download the free dependencies. Installed copies of all game assets, fonts, music and code run offline. The launcher starts both services and opens the main menu.
2. Choose **Enter expedition → Use demo room**. The practice credentials are room **TIDES**, password **lantern**, and suggested team **The Wayfarers**. You can choose another team name.
3. Pick a pirate and confirm. The lobby clock reads **00:00:00** until the organiser starts the room. Select **Open organiser portal** from the waiting lobby. In the new tab, choose **Sign in with test account**, check the room is **TIDES**, and select **Start competition**. The waiting crew can now play in its original tab.
4. Drag the scene to orbit the pirate through 360°. For continuous mouse look, click the scene once and move the mouse. **Escape** releases the cursor. Scroll to zoom or swipe to orbit on a touchscreen. Use **WASD** to move relative to the view, **Left Shift** to run, **Space** to jump, and **E** when an object’s name appears. **I**, **J** and **M** open the inventory, journal and chart. The gear opens settings, including mouse sensitivity, vertical inversion and key bindings.
5. On the main deck, the captain’s cabin is aft and the covered stores are forward. Take the stairs on the starboard side to reach the raised forecastle. Collect loose tools and offer them to the elemental chests. The fifth fragment assembles the island chart. On the island, solve the tracking station and walk to the marked cave. Inside, solve four programming stations and use the digits in station order at the vault.
6. Double-click **STOP_GAME.bat** when finished. It checks the recorded process IDs, executable paths and start times before stopping the game’s process trees. Starting the launcher again reuses healthy owned services.

The default play address is [the local game](http://localhost:5173/). The API has a [health endpoint](http://127.0.0.1:8173/api/health) and [development API documentation](http://127.0.0.1:8173/docs). Both listeners bind to this computer’s loopback interface.

### Returning crews

**Resume expedition** restores the active crew on the same browser and origin. Use **Switch crew** in the lobby to enter a different room or play again with a new name. Entering the original room and crew name on that profile restores its saved session. Browser-local session tokens last seven days. The server persists inventory, discoveries, digits, round, score and completion. Returning loads the chapter entrance. Keep using the same hostname and port.

## Run an official room

Choose **Organiser** on the title screen or **Open organiser portal** in a waiting lobby. The lobby link selects that crew’s room. You can also bookmark the [local TIDES portal](http://localhost:5173/organiser?room=TIDES) on the same port as your game. For local testing choose **Sign in with test account**, enter username `harbourmaster` and password `BrassCompass!`, or select **New organiser? Create an account**. Local accounts use a 3–32 character organiser name and a password of at least 12 characters. They can manage all rooms on this computer. Sign-up is limited to the local game. A configured organiser can sign in manually. Organiser and player sessions are independent.

- Teams join with the room ID, room password and team name. They can enter **College name (optional)** below the team name. The organiser roster and CSV export show the saved college. Organisers can correct it under **Update a crew’s college or affiliation**.
- Open **Content** to edit riddles, object associations, hints, coordinates, programming questions, accepted answers and reward digits. Chest answers use object IDs. Each chest needs a different one of `stone`, `cup`, `lens`, `pipe`, and `disc`. The coordinates use an `X,Y` pair. Programming answers are matched as trimmed, case-insensitive text.
- Review **Competition** and publish the rules. Optional point totals are available for event records in the CSV. A time bonus target affects those totals only.
- **Event → Start competition** starts one server clock for the room, including crews that join late. It runs through all three rounds and through chest cooldowns. **Pause** freezes competition time and cooldowns. **Resume** restarts both. Opening the final vault fixes that crew’s time. The lobby and game show confirmed server time as hours, minutes and seconds. An interrupted connection holds the last confirmed reading until the server responds.
- The public leaderboard and **Projector view** show each finished crew’s rank and total time. First to open the vault takes first place. Unfinished teams have no rank. The organiser can monitor crew progress and export results. New finish times are stored to the microsecond. If two backend finish stamps are identical, crew name sets a stable display order.
- Round 1 has ten loose objects across the ship. The Burning glass sits on the open port side of the main deck just forward of the captain’s cabin. Approach a **Collect** prompt and press **E** or click it. Use **I** to inspect the inventory. Each chest accepts one of the five original tools and consumes it on success. Incorrect offers stay in the inventory. The third incorrect offer locks that crew’s chest for two minutes of competition time. Check the countdown on the chest or in the journal, or continue to another chest. Each chest has three fresh attempts when its countdown ends. Refreshing or reconnecting restores the saved attempts.

## Music and graphics

The ship has a shanty with a bass pulse and creaking rigging. The island uses syncopated plucked notes, hand-drum tones and bird calls. The cave has spaced bell tones, a low drone and dripping water. Opening the vault plays a victory fanfare. All music and ambience are generated locally using Web Audio. Browser audio begins after user input.

The first departure opens the late captain’s illustrated prologue. An English narrator tells the story over the maritime theme. Captions follow each scene, from the hidden treasure to the four vault digits. **Narration** toggles the voice independently of music. **Skip introduction** stops the voice and opens the ship. **Replay introduction** plays the story from the beginning and returns to the lobby. Reduced motion presents the five scenes as still compositions.

On the main deck a helmsman steers the wheel. Above the forward stores a navigator traces bearings on a chart. The ship rolls gently with the swell. In the cabin or under the raised deck, the camera shortens its reach and shifts toward the pirate’s shoulder. Returning to open space gradually restores the distance set with the mouse wheel.

Use **Settings → General** for master, round music and effects levels, mute, look sensitivity, vertical inversion, zoom speed, resolution scale, fullscreen and Low/Medium/High rendering. **Controls** lets you rebind every keyboard action, swap conflicting keys and restore defaults. Preferences persist in local storage.

## Data configuration

Copy `.env.example` to `.env` for launcher overrides. Local mode stores SQLite with WAL at `.runtime/demo.sqlite3`. The startup script imports the environment file into its child processes. Manual commands use the shell environment directly.

For the Supabase PostgreSQL mode, use a dedicated database role with permission to create and own the private `lost_treasure` schema, a TLS PostgreSQL connection string in `DATABASE_URL`, `TREASURE_MODE=postgres`, and a unique `TREASURE_ADMIN_PASSWORD` of at least 14 characters. Credentials stay on the FastAPI host. Use a direct connection or session pooler. Keep this schema outside any exposed Data API schemas. Initialisation applies the idempotent SQL migration and seeds the character and puzzle catalog. Production mode creates no practice room and supplies no default password. The bootstrap password is used when creating the organiser. Keep backups of the database and session data. [Supabase connection documentation](https://supabase.com/docs/guides/database/connecting-to-postgres)

The local launcher is for a single Windows laptop. An event network needs a separate host decision, HTTPS configuration and a rehearsal with the target laptops and Wi-Fi. No public hosting is configured.

## Development and verification

From the project root, the API runs with `.venv\Scripts\python.exe -m uvicorn backend.app.main:app --host 127.0.0.1 --port 8173`. In `frontend`, use `npm ci`, `npm run dev` and `npm run build`. For a different API address when running Vite manually, set `TREASURE_API`. Startup logs and process metadata are in `.runtime`.

Install optional QA dependencies using `.venv\Scripts\python.exe -m pip install -r backend/requirements-test.txt`. The Chromium tests use the installed Google Chrome executable on Windows. Run the frontend build before browser tests. All QA helpers use disposable databases and separate loopback ports.

```powershell
.\.venv\Scripts\python.exe -m unittest discover -s backend/tests -v
.\.venv\Scripts\python.exe scripts/load_test.py
.\.venv\Scripts\python.exe scripts/browser_test.py
.\.venv\Scripts\python.exe scripts/organiser_browser_test.py
.\.venv\Scripts\python.exe scripts/controller_test.py
.\.venv\Scripts\python.exe scripts/render_test.py
```

The rendering regression test uses Microsoft Edge. It checks the visible captain and deck and delays a local shader download to exercise a cold resume. Add `--dev` to check the running localhost frontend with a disposable test database.

The optional PostgreSQL integration test accepts an installed PostgreSQL binary directory in `TREASURE_PG_BIN`. It creates a disposable password-protected loopback cluster, exercises all three rounds and closes it. Run `scripts/postgres_test.py` with the same Python environment.

The deliberate live commissioning run used `scripts/browser_test.py --live-demo`. This opt-in mode uses the actual local TIDES room and records the Sea Trials crew on its practice leaderboard. The standard tests above continue to use disposable services.

See [development and verification results](DEVELOPMENT_PROGRESS.md) and [asset credits](docs/ASSETS.md).

