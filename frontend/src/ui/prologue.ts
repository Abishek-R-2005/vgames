import { audio } from "../audio";
import { saveSettings, settings } from "../services";

const captions = [
  "At low tide, the captain sealed the treasure in an island cave. He never sailed home.",
  "Before he died, he charted a single safe passage through the reefs.",
  "He tore his map into five fragments. Each lies in an elemental chest aboard this ship.",
  "The island’s tracking station has lost its data. Rebuild the missing bearing to find the cave.",
  "Four cipher seals guard the vault. Solve them, then turn the lock to the four digits you uncover.",
];

// Adjacent polygons share their torn edges and all sample the same full chart.
const seams = [
  ["0% 0%,28% 0%,25% 25%,32% 43%,22% 68%,25% 100%,0% 100%", -21, 7, -10],
  ["28% 0%,56% 0%,52% 22%,56% 46%,32% 43%,25% 25%", -5, -23, -5],
  ["32% 43%,56% 46%,60% 67%,53% 100%,25% 100%,22% 68%", -6, 23, 6],
  ["56% 0%,100% 0%,100% 48%,82% 44%,72% 54%,56% 46%,52% 22%", 16, -16, 7],
  ["56% 46%,72% 54%,82% 44%,100% 48%,100% 100%,53% 100%,60% 67%", 23, 19, 9],
] as const;

const cavern = `<svg class="cavern" viewBox="0 0 600 285" aria-hidden="true">
  <defs><radialGradient id="lamplight"><stop stop-color="#ffc46b" stop-opacity=".85"/><stop offset="1" stop-color="#b77f43" stop-opacity="0"/></radialGradient></defs>
  <path fill="#597278" d="M0 205 Q92 186 164 204 T306 199 T454 205 T600 198 V285 H0Z"/>
  <path fill="#1b3032" d="M0 0H600V285H0ZM90 218Q158 135 208 74Q265 41 349 58Q426 70 499 219Z" fill-rule="evenodd"/>
  <path fill="#344746" d="m0 0 136 0-41 48-33 99-62 65Zm600 0h-132l41 59 26 95 65 43Z"/>
  <ellipse cx="328" cy="166" rx="110" ry="98" fill="url(#lamplight)"/>
  <path fill="#172323" d="m254 126 15-8 7-14 10 10 21 6-13 8-1 14 15 9 14 14 15-4 3 6-20 8-16-11 8 40-15 4-1 30 9 6-20 1-4-38-8 32-16 3 4-8 7-40-12-4 15-46-1-13Z"/>
  <path fill="#efb866" d="M335 171h8v13h-8z"/><path fill="none" stroke="#3a3028" stroke-width="2" d="M334 171q4-14 10 0m-12 14h14"/>
  <g class="buried-chest"><path fill="#975e37" stroke="#3e332a" stroke-width="3" d="M345 204q2-19 14-19h39q12 1 13 19v21h-66Z"/>
  <path stroke="#e2b978" stroke-width="5" d="M358 187v37m39-37v37"/><path stroke="#483a29" stroke-width="3" d="M346 203h65"/></g>
  <path fill="#122326" d="m0 229 67-12 81 14 68-8 78 13 53-8 53-7 77 2 64-18 59 5v75H0Z"/>
</svg>`;

const station = `<svg class="story-plate station-plate" viewBox="0 0 600 285" aria-hidden="true">
  <rect x="40" y="30" width="520" height="225" rx="19" fill="#243638" stroke="#b79660" stroke-width="4"/>
  <g fill="none" stroke="#728d82"><circle cx="177" cy="142" r="85"/><circle cx="177" cy="142" r="64"/><circle cx="177" cy="142" r="33"/>
  <path d="M90 142h174m-87-87v174m-61-148 122 122m0-122L115 204" opacity=".55"/></g>
  <path class="bearing-needle" d="m172 151 5-86 5 86-5-6Z" fill="#e6b971"/><circle cx="177" cy="142" r="7" fill="#c5aa78"/>
  <text x="309" y="99" fill="#d7c69e" font-size="19" font-family="Georgia">Island tracking station</text>
  <path d="M310 118h207m-207 47h207" stroke="#7c8066"/><text x="310" y="148" fill="#f4c07a" font-family="monospace" font-size="16">BEARING  — — —</text>
  <text x="310" y="195" fill="#c5b9a4" font-size="14" font-family="monospace">RECORDS LOST</text></svg>`;

const vault = `<svg class="story-plate vault-plate" viewBox="0 0 600 285" aria-hidden="true">
  <path d="M88 127 Q88 63 145 60 H455 Q512 63 512 127 V230H88Z" stroke="#ab8b54" stroke-width="5" fill="#533e32"/>
  <path d="M90 124h420M90 218h420" stroke="#aa8250" stroke-width="10"/>
  <path d="M155 62v165m290-165v165" fill="none" stroke="#a98751" stroke-width="15"/>
  <rect x="188" y="100" width="224" height="87" rx="10" fill="#263331" stroke="#c5a16a" stroke-width="4"/>
  ${[0,1,2,3].map(i => `<g transform="translate(${202+i*50} 113)"><rect width="44" height="60" rx="6" fill="#bc9b60"/>
    <path d="M5 8h34M5 52h34" stroke="#e5c994"/><text x="22" y="40" text-anchor="middle" font-size="30" fill="#342e26">?</text></g>`).join("")}
</svg>`;

export function prologue(host: HTMLElement, replay: boolean, done: () => void) {
  const pieces = seams.map(([clip, x, y, angle]) =>
    `<i class="chart-piece" style="clip-path:polygon(${clip});--x:${x}%;--y:${y}%;--angle:${angle}deg"></i>`).join("");
  host.innerHTML = `<main class="cinema" data-beat="0">
    <div class="story-art" aria-hidden="true">${cavern}<div class="torn-chart">${pieces}</div>${station}${vault}</div>
    <div class="cinema-veil"><div class="eyebrow">PROLOGUE</div><h2>The captain’s secret</h2>
    <p id="story" aria-live="polite"></p><div class="row"><button class="secondary" id="skip">${replay ? "Return to lobby" : "Skip introduction"}</button>
    <button class="minor" id="voice">Narration</button></div><audio id="narrator" preload="auto"></audio></div></main>`;
  const stage = host.querySelector<HTMLElement>(".cinema")!;
  const caption = stage.querySelector<HTMLElement>("#story")!;
  const skip = stage.querySelector<HTMLButtonElement>("#skip")!;
  const voice = stage.querySelector<HTMLAudioElement>("#narrator")!;
  const toggle = stage.querySelector<HTMLButtonElement>("#voice")!;
  let beat = 0, finished = false, visibleMs = 0, last = performance.now();
  let lastPosition = 0, stalledMs = 0, fallback = false;
  audio.scene(0);
  function mix() {
    voice.muted = settings.mute || !settings.narration;
    voice.volume = Math.min(1, Math.max(0, settings.master));
    toggle.textContent = settings.narration ? "Narration on" : "Narration off";
    toggle.setAttribute("aria-pressed", String(settings.narration));
    audio.narrating(!voice.muted && !fallback && !voice.paused && !document.hidden);
  }
  function playLine() {
    if (document.hidden || finished) return;
    const index = beat;
    void voice.play().catch(() => {
      if (!finished && index === beat && !document.hidden) { fallback = true; mix(); }
    });
  }
  function showLine() {
    stage.dataset.beat = String(beat);
    caption.textContent = captions[beat];
    visibleMs = stalledMs = lastPosition = 0;
    fallback = false;
    voice.src = "/assets/prologue/" + (beat + 1) + ".mp3";
    if (beat > 0) audio.play(beat === 2 || beat === 4 ? "chest" : "select");
    mix();
    playLine();
  }
  toggle.onclick = () => {
    settings.narration = !settings.narration;
    saveSettings();
    if (settings.narration && voice.paused && !voice.ended) { fallback = false; playLine(); }
    mix();
  };
  voice.onplaying = mix;
  voice.onended = mix;
  const visibility = () => {
    last = performance.now();
    if (document.hidden) voice.pause();
    else if (!voice.ended && !fallback) playLine();
    mix();
  };
  document.addEventListener("visibilitychange", visibility);
  skip.focus({ preventScroll: true });
  const finish = (advance = true) => {
    if (finished) return;
    finished = true;
    window.clearInterval(timer);
    document.removeEventListener("visibilitychange", visibility);
    voice.onplaying = voice.onended = null;
    voice.pause();
    voice.removeAttribute("src");
    voice.load();
    audio.narrating(false);
    if (advance) done();
  };
  const timer = window.setInterval(() => {
    if (!stage.isConnected) { finish(false); return; }
    const now = performance.now(), dt = now - last;
    last = now;
    if (document.hidden) return;
    visibleMs += dt;
    stalledMs = voice.currentTime > lastPosition ? 0 : stalledMs + dt;
    lastPosition = voice.currentTime;
    if (stalledMs > 3500 && !voice.ended && !fallback) {
      fallback = true;
      voice.pause();
      mix();
    }
    if (visibleMs < 4700 || (!fallback && (!voice.ended || stalledMs < 350))) return;
    if (++beat === captions.length) finish(); else showLine();
  }, 100);
  skip.onclick = () => finish();
  showLine();
}
