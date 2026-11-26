import "./style.css";
import {
  api,
  APIError,
  State,
  Pirate,
  pirates,
  chapters,
  elements,
  settings,
  saveSettings,
  keyLabel,
  esc,
  clock,
} from "./services";
import { audio } from "./audio";
import { icon, rose } from "./ui/icons";
import { preferences } from "./ui/settings";
import { dashboard, table } from "./ui/admin";
import { prologue } from "./ui/prologue";
import { chart } from "./ui/chart";
import type { Voyage, Frame } from "./game/engine";
import type { Site } from "./game/world";
const app = document.querySelector<HTMLElement>("#app")!,
  overlay = document.querySelector<HTMLElement>("#modal")!,
  toast = document.querySelector<HTMLElement>("#toast")!;
const key = (s: string) =>
  "<kbd>" + esc(keyLabel(settings.bindings[s])) + "</kbd>";
const emblems = ["ship", "island", "chest"];
const crewVaultKey = (room: string, team: string) =>
  "lt.crew." + JSON.stringify([room.toUpperCase(), team.toLowerCase()]);
let s: State,
  game: Voyage | undefined,
  view = "home",
  modal = "",
  chosen: Pirate = "captain",
  demo: { room: string; password: string; team: string } | null = null,
  healthy = false,
  joining = false,
  busy = false,
  stale = false,
  epoch = 0,
  timer = 0,
  returnFocus: HTMLElement | null = null;
const tag = (n: string) => document.getElementById(n)!;
let raceSeconds = 0;
function acceptState(state: State) {
  s = state;
  raceSeconds = state.elapsed;
}
function updateClocks() {
  if (!s || !["lobby", "play"].includes(view)) return;
  const elapsed = raceSeconds;
  const timer = document.getElementById("raceclock");
  if (timer) timer.textContent = "Race " + clock(elapsed);
  overlay.querySelectorAll<HTMLElement>("[data-attempts]").forEach((label) => {
    const attempt = s.chest_attempts[label.dataset.attempts!];
    const left = Math.max(0, Math.ceil((attempt.unlock_at ?? 0) - elapsed));
    const remaining = attempt.unlock_at !== null && !left ? 3 : attempt.remaining;
    label.textContent = left ? "Chest locked · " + Math.floor(left / 60) + ":" + String(left % 60).padStart(2, "0") + " remaining"
      : remaining + (remaining === 1 ? " attempt" : " attempts") + " left";
    if (modal === "chest") {
      overlay.querySelectorAll<HTMLButtonElement>("[data-offer]").forEach((b) => {
        b.disabled = left > 0 || s.status !== "running";
      });
    }
  });
}
async function readRaceClock() {
  const sampleFor = s;
  if (sampleFor && !document.hidden && ["lobby", "play"].includes(view)) {
    try {
      const sample = await api<{ elapsed: number }>("clock");
      if (s === sampleFor) {
        raceSeconds = sample.elapsed;
        updateClocks();
      }
    } catch { /* Keep the last confirmed time until the next server tick. */ }
  }
  window.setTimeout(readRaceClock, 650);
}
void readRaceClock();
const click = (id: string, fn: () => unknown) => {
  const el = document.getElementById(id);
  if (el) el.onclick = () => Promise.resolve().then(fn).catch(report);
};
function notify(text: string) {
  toast.textContent = text;
  toast.classList.add("show");
  clearTimeout(timer);
  timer = window.setTimeout(() => toast.classList.remove("show"), 3900);
}
function report(e: unknown) {
  notify(e instanceof Error ? e.message : "The harbour could not be reached.");
}
function safe(fn: () => Promise<unknown>) {
  void fn().catch(report);
}
function soundBtn() {
  return (
    '<button id="sound" class="tool sound" aria-label="Toggle sound">' +
    icon(settings.mute ? "mute" : "volume") +
    "<span>Sound " +
    (settings.mute ? "off" : "on") +
    "</span></button>"
  );
}
function wireTools() {
  click("sound", () => {
    settings.mute = !settings.mute;
    audio.start();
    saveSettings();
    audio.apply();
    tag("sound").outerHTML = soundBtn();
    wireTools();
  });
  click("settings", openSettings);
}
function destroy() {
  ++epoch;
  game?.dispose();
  game = undefined;
}
function close() {
  overlay.innerHTML = "";
  modal = "";
  if (game && view === "play") game.setPaused(false);
  returnFocus?.focus({ preventScroll: true });
  returnFocus = null;
}
function dialog(id: string, title: string, body: string, wide = false) {
  if (!modal) returnFocus = document.activeElement as HTMLElement;
  modal = id;
  if (game && view === "play") game.setPaused(true);
  overlay.innerHTML =
    '<section class="veil"><article class="dialog ' +
    (wide ? "wide" : "") +
    '" role="dialog" aria-modal="true" aria-labelledby="modal-title"><header><div class="dialog-heading"><i></i><h2 id="modal-title">' +
    esc(title) +
    '</h2></div><button class="iconbtn" id="close" aria-label="Close">' +
    icon("close") +
    '</button></header><div id="dialogbody">' +
    body +
    "</div></article></section>";
  click("close", close);
  overlay
    .querySelector<HTMLElement>("input,select,button")
    ?.focus({ preventScroll: true });
}
window.addEventListener("keydown", (e) => {
  if (!modal) return;
  if (e.defaultPrevented) return;
  if (
    e.code === "Escape" &&
    modal !== "assembly" &&
    !(e.target instanceof HTMLElement && e.target.closest("[data-bind]"))
  ) {
    e.preventDefault();
    e.stopImmediatePropagation();
    close();
    return;
  }
  if (e.key === "Tab") {
    const all = Array.from(
      overlay.querySelectorAll<HTMLElement>(
        'button:not(:disabled),input,select,textarea,summary,[tabindex="0"]',
      ),
    ).filter((n) => !!n.getClientRects().length);
    if (!all.length) return;
    const first = all[0],
      last = all.at(-1)!;
    if (e.shiftKey && document.activeElement === first) {
      e.preventDefault();
      last.focus();
    } else if (!e.shiftKey && document.activeElement === last) {
      e.preventDefault();
      first.focus();
    }
  }
});
function openSettings() {
  dialog(
    "settings",
    "Settings",
    '<div id="preferences"></div>' +
      (view === "play"
        ? '<button id="portmenu" class="minor demo">Return to lobby</button>'
        : ""),
  );
  click("portmenu", lobby);
  preferences(tag("preferences"), () => {
    game?.apply();
    const b = document.getElementById("sound");
    if (b) {
      b.outerHTML = soundBtn();
      wireTools();
    }
  });
}
function guide(index = 0) {
  dialog(
    "guide",
    "Expedition guide",
    '<div class="tabs">' +
      chapters
        .map(
          (_, i) =>
            '<button class="' +
            (index === i ? "sel" : "") +
            '" data-guide="' +
            i +
            '">Round ' +
            (i + 1) +
            "</button>",
        )
        .join("") +
      "</div><h3>" +
      chapters[index] +
      "</h3><p>" +
      [
        "Explore both decks while the crew sails. Read each elemental chest’s riddle, collect tools and offer the matching item. Five fragments reveal the island.",
        "Find the tracking station among the ruins. Solve its sequence, binary and cipher clues, then use the chart to reach the cave.",
        "Solve the four programming seals. Record their digits in station order and enter the combination at the final vault.",
      ][index] +
      '</p><div class="controlhelp">' +
      [
        ["forward", "Move forward"],
        ["run", "Run"],
        ["jump", "Jump"],
        ["interact", "Interact"],
        ["inventory", "Inventory"],
        ["journal", "Journal"],
        ["map", "Chart"],
        ["pause", "Settings"],
      ]
        .map(([k, l]) => "<span>" + key(k) + " " + l + "</span>")
        .join("") +
      "</div><p>Move with " +
      ["forward", "left", "back", "right"].map(key).join(" ") +
      ". Drag to orbit, or click once for continuous mouse look. Escape releases the mouse. Scroll to zoom.</p>",
  );
  overlay
    .querySelectorAll<HTMLElement>("[data-guide]")
    .forEach((b) => (b.onclick = () => guide(Number(b.dataset.guide))));
}
function home() {
  close();
  destroy();
  view = "home";
  audio.scene(0);
  app.innerHTML =
    '<main class="home"><div class="illustration"></div><header class="masthead"><div class="brand">' +
    '<img class="event-logo" src="/assets/vecoders-logo.jpg" width="47" height="47" alt="">' +
    '<div><strong>VeCoders</strong><small>TECHNICAL EVENT</small></div></div><nav aria-label="Main navigation"><button class="active" id="lobbyNav">Game lobby</button><button id="boardNav">Leaderboard</button><button id="adminNav">Organiser</button></nav><div class="tools">' +
    soundBtn() +
    '<button class="iconbtn" id="settings" aria-label="Settings">' +
    icon("settings") +
    '</button></div></header><div class="hero"><div class="hero-content"><div class="eyebrow"><span></span> A PIRATE ADVENTURE</div><h1>The Lost<br><em>Treasure</em></h1><div class="flourish"><i></i><b>✦</b><i></i></div><p>Five map fragments. A forgotten island.<br>One legendary treasure waiting to be found.</p><div class="hero-actions"><button class="primary" id="enter">' +
    icon("helm", 22) +
    (localStorage.getItem("lt.team")
      ? "Resume expedition"
      : "Enter expedition") +
    '</button><button class="secondary" id="guide">' +
    icon("book", 19) +
    ' How to play</button></div><div class="crewmeta">' +
    icon("users", 16) +
    ' Two players per crew <span></span> Three rounds</div></div></div><section class="voyage-strip"><div class="strip-title"><span class="gold">✦</span> THE EXPEDITION ROUTE <i></i></div><div class="chapters">' +
    chapters
      .map(
        (c, i) =>
          '<button class="chapter" data-chapter="' +
          i +
          '"><span class="chapter-icon">' +
          icon(emblems[i], 31) +
          "</span><span><small>ROUND 0" +
          (i + 1) +
          "</small><strong>" +
          c +
          "</strong></span></button>",
      )
      .join("") +
    '</div></section><footer><span id="connection" class="connection">' +
    (healthy ? "Harbour online" : "Connecting to harbour") +
    "</span><span>VeCoders <i>✧</i> Expedition edition</span></footer></main>";
  click("lobbyNav", home);
  click("enter", entry);
  click("guide", () => guide());
  click("boardNav", () => leaderboard());
  click("adminNav", () => location.assign("/organiser"));
  wireTools();
  app
    .querySelectorAll<HTMLElement>("[data-chapter]")
    .forEach((b) => (b.onclick = () => guide(Number(b.dataset.chapter))));
}
async function health() {
  try {
    const d = await api("health");
    demo = d.demo;
    healthy = true;
  } catch {
    healthy = false;
  }
  const el = document.getElementById("connection");
  if (el) el.textContent = healthy ? "Harbour online" : "Harbour offline";
}
async function entry() {
  audio.start();
  if (localStorage.getItem("lt.team")) {
    try {
      acceptState(await api<State>("state"));
      close();
      if (s.pirate) lobby();
      else await selection();
      return;
    } catch (e) {
      if (!(e instanceof APIError) || e.status !== 401) throw e;
      localStorage.removeItem("lt.team");
    }
  }
  if (!healthy) await health();
  dialog(
    "join",
    "Join an expedition",
    '<p>Bring your crewmate aboard with your organiser’s room details.</p><form id="join">' +
      '<label>Room ID<input name="room" required maxlength="24" autocomplete="off" placeholder="Enter room ID"></label>' +
      '<label>Room password<input name="password" type="password" required maxlength="128" autocomplete="off" placeholder="Enter room password"></label>' +
      '<label>Team name<input name="team" required maxlength="48" placeholder="Your crew name"></label>' +
      '<label>College name (optional)<input name="college" maxlength="100" autocomplete="organization" placeholder="Your college name"></label>' +
      '<p class="error" id="joinerror" role="alert"></p><button class="primary" type="submit">' +
      icon("anchor") +
      " Board the ship</button></form>" +
      (demo
        ? '<button class="minor demo" id="demo">Use demo room</button>'
        : ""),
  );
  const form = tag("join") as HTMLFormElement;
  click("demo", () => {
    if (!demo) return;
    for (const k of ["room", "password", "team"] as const)
      (form.elements.namedItem(k) as HTMLInputElement).value = demo[k];
    (form.elements.namedItem("team") as HTMLInputElement).focus();
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (joining) return;
    joining = true;
    try {
      const input = Object.fromEntries(new FormData(form));
      const saved = localStorage.getItem(
        crewVaultKey(String(input.room).trim(), String(input.team).trim()),
      );
      if (saved) localStorage.setItem("lt.team", saved);
      try {
        if (!saved) throw new APIError("New crew", 401);
        const college = String(input.college || "").trim();
        if (college) await api("crew/college", "PUT", { college });
        acceptState(await api("state"));
      } catch (error) {
        if (!(error instanceof APIError) || error.status !== 401) throw error;
        localStorage.removeItem("lt.team");
        const d = await api("join", "POST", input);
        localStorage.setItem("lt.team", d.token);
        acceptState(await api("state"));
      }
      localStorage.setItem(
        crewVaultKey(s.room, s.team),
        localStorage.getItem("lt.team")!,
      );
      close();
      if (s.pirate) lobby();
      else await selection();
    } catch (e: any) {
      if (document.getElementById("joinerror"))
        tag("joinerror").textContent = e.message;
      else report(e);
    } finally {
      joining = false;
    }
  };
}
const mast = (subtitle: string) =>
  '<div class="smallmast"><div class="brand">' +
  rose(40) +
  "<div><strong>The Lost Treasure</strong><small>" +
  subtitle +
  '</small></div></div><button class="iconbtn" id="settings" aria-label="Settings">' +
  icon("settings") +
  "</button></div>";
async function selection() {
  close();
  destroy();
  view = "select";
  const ticket = epoch;
  app.innerHTML =
    '<main class="interior">' +
    mast("CREW SELECTION") +
    '<section class="selectscreen"><div class="preview"><canvas id="preview" aria-label="Rotatable full-body pirate preview"></canvas><small>' +
    icon("mouse", 16) +
    ' Drag to rotate</small></div><div class="selectinfo" id="selector" inert><div class="eyebrow">YOUR EXPEDITION</div><h2>Choose your pirate</h2><div class="pirates">' +
    Object.entries(pirates)
      .map(
        ([id, p]) =>
          '<button data-pirate="' +
          id +
          '"><i style="background:' +
          p[2] +
          '"></i>' +
          p[0] +
          "</button>",
      )
      .join("") +
    '</div><p id="bio">Loading the 3D preview…</p><button id="choose" class="primary" disabled>Confirm pirate</button></div></section></main>';
  wireTools();
  try {
    const { Voyage } = await import("./game/engine");
    if (ticket !== epoch) return;
    game = new Voyage(
      tag("preview") as HTMLCanvasElement,
      0,
      chosen,
      () => {},
      () => {},
    );
    await game.waitForFirstFrame();
    if (ticket !== epoch) return;
  } catch (error) {
    if (ticket !== epoch) return;
    destroy();
    dialog(
      "render-error",
      "Pirate preview unavailable",
      "<p>" +
        esc((error as Error).message) +
        "</p><div class='row'><button class='primary' id='retryrender'>Reload game</button><button class='minor' id='retryhome'>Main menu</button></div>",
    );
    click("retryhome", home);
    click("retryrender", () => location.reload());
    return;
  }
  const pick = (id: Pirate) => {
    chosen = id;
    tag("bio").textContent = pirates[id][1];
    app
      .querySelectorAll<HTMLElement>("[data-pirate]")
      .forEach((b) => b.classList.toggle("sel", b.dataset.pirate === id));
  };
  pick(chosen);
  tag("selector").removeAttribute("inert");
  (tag("choose") as HTMLButtonElement).disabled = false;
  app.querySelectorAll<HTMLElement>("[data-pirate]").forEach(
    (b) =>
      (b.onclick = () => {
        const id = b.dataset.pirate as Pirate;
        pick(id);
        game?.changePirate(id);
        audio.play("select");
      }),
  );
  click("choose", async () => {
    acceptState(await api("character", "POST", { pirate: chosen }));
    lobby();
  });
}
function lobby() {
  close();
  destroy();
  view = "lobby";
  app.innerHTML =
    '<main class="interior">' +
    mast("WAITING LOBBY") +
    '<div class="lobbycard">' +
    rose(76) +
    '<div class="eyebrow">ROOM ' +
    esc(s.room) +
    "</div><h2>" +
    esc(s.team) +
    "</h2><p>" +
    esc(pirates[s.pirate!][0]) +
    '</p><div id="lobbystate"></div><div class="row"><button id="sail" class="primary">' +
    icon("anchor") +
    ' Set sail</button><button id="replay" class="minor">Replay introduction</button><button id="backhome" class="minor">Main menu</button><button id="switchcrew" class="minor">Switch crew</button></div>' +
    '<p class="lobby-organiser" id="hostlink">Hosting this room? <a href="/organiser?room=' +
    encodeURIComponent(s.room) + '" target="_blank" rel="noopener">Open organiser portal</a></p></div></main>';
  click("replay", () => { view = "intro"; prologue(app, true, lobby); });
  click("backhome", home);
  click("switchcrew", async () => {
    localStorage.setItem(
      crewVaultKey(s.room, s.team),
      localStorage.getItem("lt.team")!,
    );
    localStorage.removeItem("lt.team");
    home();
    await entry();
  });
  wireTools();
  click("sail", () => begin());
  refreshLobby();
}
function refreshLobby() {
  if (view !== "lobby") return;
  tag("lobbystate").innerHTML =
    '<div class="statsline"><span>' +
    esc(s.status) +
    "</span><span>" +
    s.crews +
    " crew" +
    (s.crews === 1 ? "" : "s") +
    ' aboard</span><span id="raceclock"></span></div><p>' +
    esc(s.announcement) +
    "</p><p>" +
    (s.status === "waiting"
      ? "Waiting for the organiser to start."
      : s.status === "paused"
        ? "The organiser has paused the expedition."
        : "The voyage is open.") +
    "</p>";
  (tag("sail") as HTMLButtonElement).disabled = s.status !== "running";
  tag("hostlink").hidden = s.status === "running";
  updateClocks();
}
function begin() {
  if (
    s.round === 1 &&
    !localStorage.getItem("lt.intro." + s.room + "." + s.team)
  ) {
    view = "intro";
    prologue(app, false, () => {
      localStorage.setItem("lt.intro." + s.room + "." + s.team, "seen");
      safe(() => play());
    });
    return;
  }
  return play();
}
function objective() {
  if (s.completed) return "The lost treasure is yours.";
  if (s.round === 1) return "Recover the five map fragments";
  if (s.round === 2)
    return s.located
      ? "Reach the marked cave entrance"
      : "Find the island tracking station";
  return Object.keys(s.digits).length === 4
    ? "Unlock the final treasure vault"
    : "Break the four cipher seals";
}
function hud() {
  if (!document.getElementById("objective")) return;
  tag("objective").textContent = objective();
  tag("progress").textContent =
    s.round === 1
      ? s.fragments.length + " / 5 fragments"
      : s.round === 2
        ? s.located
          ? "Signal acquired"
          : "Signal lost"
        : Object.keys(s.digits).length + " / 4 seals";
  updateClocks();
}
async function play() {
  close();
  destroy();
  const ticket = epoch;
  view = "loading";
  app.innerHTML =
    '<main class="worldscreen"><canvas id="world" tabindex="0" aria-label="Third-person pirate adventure"></canvas><div id="load" class="load" role="status">' +
    rose(74) +
    "<h2>Charting " +
    chapters[s.round - 1] +
    '…</h2><p id="loadstep">Opening the expedition…</p></div><div class="hudtop"><section class="quest"><small>ROUND 0' +
    s.round +
    " · " +
    chapters[s.round - 1] +
    '</small><strong id="objective"></strong><span id="progress"></span></section><div class="compasshud" id="direction">N</div><div class="gametools"><span id="raceclock"></span><button class="iconbtn" id="settings" aria-label="Settings">' +
    icon("settings") +
    '</button></div></div><div class="interact" id="interact"></div><div class="hudbottom"><div class="hudbuttons">' +
    [
      ["inventory", "pack", "Inventory"],
      ["journal", "book", "Journal"],
      ["map", "map", "Chart"],
    ]
      .map(
        ([id, ic, l]) =>
          '<button data-hud="' +
          id +
          '">' +
          icon(ic, 16) +
          " " +
          l +
          " " +
          key(id) +
          "</button>",
      )
      .join("") +
    '</div><small id="position"></small></div></main>';
  const cv = tag("world") as HTMLCanvasElement;
  try {
    const { Voyage } = await import("./game/engine");
    if (ticket !== epoch) return;
    game = new Voyage(cv, s.round, s.pirate!, onFrame, actionKey);
    game.setPaused(true);
    game.sync(s);
    tag("loadstep").textContent = "Preparing the scenery and your pirate…";
    await game.waitForFirstFrame();
    if (ticket !== epoch) return;
    game.setPaused(false);
  } catch (e) {
    if (ticket !== epoch) return;
    destroy();
    tag("load").innerHTML =
      "<h2>3D rendering unavailable</h2><p>" +
      esc((e as Error).message) +
      '</p><div class="row"><button id="retryrender" class="primary">Reload game</button><button id="menu" class="minor">Main menu</button></div>';
    click("retryrender", () => location.reload());
    click("menu", home);
    return;
  }
  view = "play";
  audio.scene(s.round);
  tag("load").remove();
  hud();
  wireTools();
  cv.focus();
  app
    .querySelectorAll<HTMLElement>("[data-hud]")
    .forEach((b) => (b.onclick = () => actionKey(b.dataset.hud!)));
  click("interact", () => actionKey("interact"));
  if (s.completed) victory();
  else if (s.status !== "running") hold();
}
function onFrame(f: Frame) {
  if (view !== "play") return;
  const canvas = tag("world");
  canvas.dataset.fps = String(Math.round(f.fps));
  canvas.dataset.height = f.y.toFixed(2);
  canvas.dataset.zoom = f.distance.toFixed(2);
  canvas.dataset.cameraDistance = f.cameraDistance.toFixed(2);
  canvas.dataset.horizontalDistance = f.horizontalDistance.toFixed(2);
  canvas.dataset.cameraLocal = f.cameraLocal.asArray().map(n => n.toFixed(3)).join(",");
  canvas.dataset.pitch = f.pitch.toFixed(3);
  canvas.dataset.facing = f.facing.toFixed(3);
  const h = ((((f.heading * 180) / Math.PI) % 360) + 360) % 360;
  tag("direction").textContent =
    ["N", "NE", "E", "SE", "S", "SW", "W", "NW"][Math.round(h / 45) % 8] +
    "  ·  " +
    Math.round(h) +
    "°";
  tag("position").textContent =
    "E " + f.x.toFixed(1) + "   N " + f.z.toFixed(1);
  const v = tag("interact"),
    verb = f.near?.kind === "object" ? "Collect · "
      : f.near?.kind === "inspect" ? "Inspect · " : "",
    html = f.near && !modal
      ? key("interact") + " " + verb + esc(f.near.name)
      : "";
  if (v.innerHTML !== html) v.innerHTML = html;
  v.classList.toggle("visible", !!html);
}
function actionKey(action: string) {
  if (view !== "play" || modal || busy || !game) return;
  if (s.status !== "running") {
    hold();
    return;
  }
  if (action === "pause") {
    openSettings();
    return;
  }
  if (action === "interact") {
    if (game.near) safe(() => interact(game!.near!));
    return;
  }
  if (action === "map") {
    const p = game.actor.root.position;
    dialog("map", "Expedition chart", chart(game.world, s, p.x, p.z));
  }
  if (action === "inventory") {
    dialog(
      "inventory",
      "Crew inventory",
      s.inventory.length
        ? '<p>Select an object to inspect it.</p><div class="itemgrid">' +
            s.inventory
              .map(
                (id) =>
                  '<button data-item="' +
                  id +
                  '">' +
                  icon("pack") +
                  esc(s.items[id].name) +
                  "</button>",
              )
              .join("") +
            '</div><p id="inspection"></p>'
        : "<p>Your satchel is empty. Look for loose objects on the ship and interact to collect them.</p>",
    );
    overlay
      .querySelectorAll<HTMLElement>("[data-item]")
      .forEach(
        (b) =>
          (b.onclick = () =>
            (tag("inspection").textContent =
              s.items[b.dataset.item!].description)),
      );
  }
  if (action === "journal") {
    dialog(
      "journal",
      "Captain’s journal",
      '<div class="parchment"><small>MAP FRAGMENTS · ' +
        s.fragments.length +
        " / 5</small>" +
        Object.entries(s.riddles)
          .map(
            ([id, r]) =>
              "<h3>" +
              elements[id] +
              " · " +
              (s.fragments.includes(id) ? "Solved" : "Unsolved") +
              "</h3><p>" +
              esc(r) + "</p>" +
              (s.fragments.includes(id) ? "" : '<small data-attempts="' + esc(id) + '"></small>'),
          )
          .join("") +
        (!Object.keys(s.riddles).length
          ? "<p>Inspect an elemental chest to record your first riddle.</p>"
          : "") +
        (s.round === 3
          ? "<h3>Vault digits</h3><p>" +
            ["1", "2", "3", "4"].map((k) => s.digits[k] || "◇").join("　") +
            "</p>"
          : "") +
        "</div>",
    );
  }
}
async function move(kind: string, target = "", answer = "") {
  if (busy) throw Error("One moment, crew.");
  busy = true;
  try {
    const r = await api<{ message: string; state: State }>("action", "POST", {
      kind,
      target,
      answer,
    });
    acceptState(r.state);
    game?.sync(s);
    hud();
    return r.message;
  } finally {
    busy = false;
  }
}
async function interact(site: Site) {
  if (site.kind === "inspect") {
    dialog(
      "inspect",
      site.name,
      "<p>" + esc(site.note) + "</p><p class=\"scenery-note\">Ship scenery · cannot be collected. Loose gear is marked “Collect” when you are close enough.</p>",
    );
    return;
  }
  if (site.kind === "object") {
    const msg = await move("collect", site.id);
    audio.play("collect");
    notify(site.name + " · " + msg);
    return;
  }
  if (site.kind === "door") {
    if (!s.located) {
      notify("Find the tracking station to locate a safe entrance.");
      return;
    }
    await move("enter");
    await play();
    return;
  }
  if (site.kind === "chest") {
    if (s.fragments.includes(site.id)) {
      notify("This map fragment is already in your journal.");
      return;
    }
    await move("discover", site.id);
    dialog(
      "chest",
      site.name,
      '<div class="parchment"><small>ELEMENTAL RIDDLE</small><p>' +
        esc(s.riddles[site.id]) +
        '</p></div><h3>Offer an object</h3><p data-attempts="' + esc(site.id) +
        '"></p><p>Three incorrect offers lock this chest for two minutes. You can keep exploring.</p>' +
        (s.inventory.length
          ? '<div class="itemgrid">' +
            s.inventory
              .map(
                (id) =>
                  '<button data-offer="' +
                  id +
                  '">' +
                  icon("pack", 16) +
                  esc(s.items[id].name) +
                  "</button>",
              )
              .join("") +
            "</div>"
          : "<p>Your satchel is empty. Explore the ship and return with an object.</p>") +
        hintButton(),
    );
    overlay.querySelectorAll<HTMLElement>("[data-offer]").forEach(
      (b) =>
        (b.onclick = () =>
          safe(async () => {
            const msg = await move("unlock", site.id, b.dataset.offer);
            if (!s.fragments.includes(site.id)) {
              notify(msg);
              return;
            }
            audio.play("chest");
            close();
            if (s.round === 2) {
              game?.setPaused(true);
              dialog(
                "assembly",
                "The chart is whole",
                '<div class="pieces">' +
                  [0, 1, 2, 3, 4]
                    .map(
                      (i) =>
                        '<b style="--i:' +
                        i +
                        ";background-position:" +
                        i * 25 +
                        '% center"></b>',
                    )
                    .join("") +
                  '</div><p>The five fragments reveal a route to Mystery Island.</p><button id="cross" class="primary">Sail to Mystery Island</button>',
              );
              tag("close").hidden = true;
              click("cross", play);
            } else notify(msg);
          })),
    );
    wireHint(site.id);
    updateClocks();
    return;
  }
  const isStation = site.kind === "station",
    isVault = site.kind === "vault";
  if (isStation && s.digits[site.id]) {
    notify("Seal " + site.id + " revealed digit " + s.digits[site.id] + ".");
    return;
  }
  if (site.kind === "terminal" && s.located) {
    notify("Cave located. Open your chart to find the entrance.");
    return;
  }
  dialog(
    "puzzle",
    site.name,
    (isVault
      ? "<p>Enter the four digits in seal order.</p>"
      : '<pre class="puzzletext">' +
        esc(isStation ? s.challenges[site.id] : s.tracking) +
        "</pre>") +
      '<form id="answerform">' +
      (site.kind === "terminal"
        ? '<div class="row"><label>X coordinate<input name="x" type="number" required></label><label>Y coordinate<input name="y" type="number" required></label></div>'
        : "<label>" +
          (isVault ? "Vault password" : "Your answer") +
          '<input name="answer" required maxlength="' +
          (isVault ? 4 : 128) +
          '" autocomplete="off"></label>') +
      '<button class="primary">' +
      (isVault ? "Unlock vault" : "Submit answer") +
      "</button></form>" +
      (!isVault ? hintButton() : ""),
  );
  if (!isVault) wireHint(isStation ? site.id : "tracking");
  const form = tag("answerform") as HTMLFormElement;
  form.onsubmit = (e) => {
    e.preventDefault();
    safe(async () => {
      const d = new FormData(form),
        ans = d.has("answer")
          ? String(d.get("answer"))
          : d.get("x") + "," + d.get("y");
      const msg = await move(
        isVault ? "vault" : isStation ? "solve" : "tracking",
        site.id,
        ans,
      );
      if (msg.startsWith("Incorrect")) {
        notify(msg);
        return;
      }
      close();
      audio.play(isVault ? "victory" : "collect");
      if (isVault) {
        game!.cinematic = true;
        game!.setPaused(true);
        setTimeout(() => {
          if (view === "play") victory();
        }, 1800);
      } else
        notify(msg + (isStation ? " Digit " + s.digits[site.id] + "." : ""));
    });
  };
}
function hintButton() {
  return '<button class="minor demo" id="hint">Request hint</button><p id="hinttext"></p>';
}
function wireHint(id: string) {
  const button = tag("hint");
  button.textContent = s.hints_used?.includes(id)
    ? "Read saved hint"
    : s.hint_cost
      ? "Request hint (−" + s.hint_cost + " pts)"
      : "Request hint";
  click("hint", async () => {
    tag("hinttext").textContent = await move("hint", id);
    button.textContent = "Read saved hint";
  });
}
function victory() {
  if (game) game.cinematic = true;
  dialog(
    "victory",
    "The treasure is yours",
    rose(64) +
      "<p>" +
      esc(s.team) +
      ' opened the captain’s vault.</p><div class="statsline"><span>Completion time ' +
      clock(s.completed!.seconds, true) +
      '</span></div><div class="row"><button id="winboard" class="primary">Leaderboard</button><button id="winhome" class="minor">Main menu</button></div>',
  );
  click("winboard", () => leaderboard(s.room));
  click("winhome", home);
}
function hold() {
  dialog(
    "hold",
    "Expedition paused",
    "<p>Your competition clock and chest cooldowns are paused.</p><p>" + esc(s.announcement) +
      '</p><button id="holdhome" class="minor">Main menu</button>',
  );
  click("holdhome", home);
}
async function leaderboard(room = s?.room || demo?.room || "") {
  dialog(
    "board",
    "Live leaderboard",
    '<form id="boardForm" class="row"><label>Room ID<input required id="boardRoom" maxlength="24" value="' +
      esc(room) +
      '"></label><button class="minor">View standings</button><button type="button" class="minor" id="project">Projector view</button></form><div id="rankings"></div>',
    true,
  );
  const el = tag("rankings");
  let selected = room;
  const update = async () => {
    if (!selected || !el.isConnected) return;
    const data = await api("board/" + encodeURIComponent(selected));
    if (el.isConnected)
      el.innerHTML =
        '<p class="status">' +
        esc(data.room) +
        " · " +
        esc(data.status) +
        "</p>" +
        table(data.teams);
  };
  (tag("boardForm") as HTMLFormElement).onsubmit = (e) => {
    e.preventDefault();
    selected = (tag("boardRoom") as HTMLInputElement).value;
    safe(update);
  };
  click("project", () => {
    const u = new URL(location.href);
    u.searchParams.set("board", (tag("boardRoom") as HTMLInputElement).value);
    window.open(u, "_blank", "noopener");
  });
  const tick = async () => {
    if (!el.isConnected) return;
    try {
      await update();
    } catch (e) {
      el.textContent = (e as Error).message;
    }
    if (el.isConnected) setTimeout(tick, 4000);
  };
  await tick();
}
async function organiser() {
  view = "organiser";
  document.title = "Organiser portal · The Lost Treasure";
  app.innerHTML = '<main class="interior portal"><header class="smallmast"><div class="brand">' +
    rose(40) + '<div><strong>The Lost Treasure</strong><small>ORGANISER PORTAL</small></div></div>' +
    '<a class="portal-back" href="/">Game lobby</a></header><section class="dialog portal-card">' +
    '<h1>Organiser portal</h1><div id="control" role="region" aria-label="Organiser controls">Connecting…</div></section></main>';
  try {
    const info = await api("health");
    const loopback = ["localhost", "127.0.0.1", "[::1]"].includes(location.hostname);
    const localPortal = loopback && info.mode === "local";
    const room = new URLSearchParams(location.search).get("room") || info.demo?.room || "";
    await dashboard(tag("control"), notify, localPortal && info.practice_login === true, localPortal, room);
  } catch (e) {
    tag("control").innerHTML = '<p role="alert">' + esc((e as Error).message) +
      '</p><button class="minor" id="retryportal">Reconnect</button>';
    click("retryportal", organiser);
  }
}
async function poll() {
  try {
    if (
      ["lobby", "play"].includes(view) &&
      !busy &&
      !["assembly", "victory"].includes(modal)
    ) {
      const old = s,
        viewAt = view,
        ticket = epoch;
      const fresh = await api<State>("state");
      if (ticket === epoch && view === viewAt && !busy && s === old) {
        acceptState(fresh);
        if (view === "lobby") {
          refreshLobby();
          if (old.status === "waiting" && s.status === "running") begin();
        } else if (view === "play") {
          if (s.round !== game?.world.round) await play();
          else {
            hud();
            game?.sync(s);
            if (s.completed && !old.completed) victory();
            if (
              s.status !== "running" &&
              !s.completed &&
              modal !== "hold"
            )
              hold();
            if (s.status === "running" && modal === "hold")
              close();
            if (s.announcement !== old.announcement) notify(s.announcement);
          }
        }
      }
      stale = false;
    }
  } catch (e) {
    if (!stale) {
      stale = true;
      notify("Connection interrupted. Your saved progress is safe.");
    }
  } finally {
    setTimeout(poll, 3500);
  }
}
if (["/organiser", "/organiser/"].includes(location.pathname)) {
  void organiser();
} else {
  home();
  void health();
  setTimeout(poll, 3500);
  const boardParam = new URLSearchParams(location.search).get("board");
  if (boardParam) {
    document.body.classList.add("projector");
    safe(() => leaderboard(boardParam));
  }
}
