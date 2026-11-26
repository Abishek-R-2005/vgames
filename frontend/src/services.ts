export type Pirate = "captain" | "queen" | "hunter" | "navigator" | "shadow";
export const pirates: Record<Pirate, [string, string, string]> = {
  captain: [
    "Legendary Captain",
    "A veteran of the salt routes, Captain Marlow wears the crimson coat of her first command.",
    "#8d3330",
  ],
  queen: [
    "Pirate Queen",
    "Adira of the Brass Isles wears a gilded crown above her sea-green coat.",
    "#266c64",
  ],
  hunter: [
    "Treasure Hunter",
    "Ash Vale follows old charts with a patched satchel and a sun-bleached explorer’s hat.",
    "#a86d33",
  ],
  navigator: [
    "Royal Navigator",
    "Ivo North reads the night sky in a royal-blue uniform and polished brass epaulettes.",
    "#354f8a",
  ],
  shadow: [
    "Shadow Sailor",
    "A quiet night watchman, Sable crosses the deck in a charcoal hood and violet sash.",
    "#514362",
  ],
};
export const chapters = [
  "The Elemental Ship",
  "Mystery Island",
  "The Treasure Cave",
];
export const elements: Record<string, string> = {
  earth: "Earth",
  water: "Water",
  fire: "Fire",
  air: "Air",
  sky: "Sky",
};
export interface State {
  team: string;
  room: string;
  pirate: Pirate | null;
  status: string;
  announcement: string;
  started: number | null;
  crews: number;
  round: number;
  located: boolean;
  inventory: string[];
  collected: string[];
  items: Record<string, { name: string; description: string }>;
  riddles: Record<string, string>;
  fragments: string[];
  tracking: string | null;
  challenges: Record<string, string>;
  digits: Record<string, string>;
  points: number;
  completed: { seconds: number; finished: number } | null;
  elapsed: number;
  chest_attempts: Record<string, { remaining: number; unlock_at: number | null }>;
  hint_cost: number;
  hints_used: string[];
}
export class APIError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T = any>(
  path: string,
  method = "GET",
  body?: unknown,
  admin = false,
): Promise<T> {
  const token = localStorage.getItem(admin ? "lt.admin" : "lt.team") || "";
  const res = await fetch("/api/" + path, {
    method,
    headers: {
      "Content-Type": "application/json",
      Authorization: "Bearer " + token,
    },
    body: body === undefined ? undefined : JSON.stringify(body),
    signal: AbortSignal.timeout(12000),
  });
  if (!res.ok) {
    const d = await res.json().catch(() => ({}));
    throw new APIError(
      typeof d.detail === "string"
        ? d.detail
        : Array.isArray(d.detail)
          ? d.detail
              .map((v: any) => v.loc.slice(1).join(".") + " " + v.msg)
              .join(" · ")
          : "The harbour is unreachable.",
      res.status,
    );
  }
  return res.headers.get("content-type")?.includes("json")
    ? res.json()
    : (res.text() as any);
}
export const esc = (s: unknown) =>
  String(s ?? "").replace(
    /[&<>"']/g,
    (v) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        v
      ]!,
  );
export function clock(seconds: number, precise = false) {
  const micros = Math.round(Math.max(0, seconds) * 1_000_000);
  const whole = Math.floor(micros / 1_000_000);
  const hours = Math.floor(whole / 3600);
  const mins = Math.floor(whole / 60) % 60;
  return String(hours).padStart(2, "0") + ":" + String(mins).padStart(2, "0")
    + ":" + String(whole % 60).padStart(2, "0")
    + (precise ? "." + String(micros % 1_000_000).padStart(6, "0") : "");
}
export const defaults: Record<string, string> = {
  forward: "KeyW",
  back: "KeyS",
  left: "KeyA",
  right: "KeyD",
  run: "ShiftLeft",
  jump: "Space",
  interact: "KeyE",
  inventory: "KeyI",
  journal: "KeyJ",
  map: "KeyM",
  pause: "Escape",
};
export const keyLabel = (s: string) =>
  s
    .replace(/^Key|^Digit/, "")
    .replace("ShiftLeft", "L Shift")
    .replace("ShiftRight", "R Shift")
    .replace("Arrow", "Arrow ");
export const baseSettings = {
  bindings: { ...defaults },
  sensitivity: 1,
  invert: false,
  zoom: 1,
  master: 0.65,
  music: 0.65,
  narration: true,
  effects: 0.8,
  mute: false,
  quality: "Medium",
  scale: 1,
};
export const settings = structuredClone(baseSettings);
try {
  const saved = JSON.parse(localStorage.getItem("lt.settings") || "{}");
  Object.assign(settings, saved, {
    bindings: { ...defaults, ...saved.bindings },
  });
} catch {}
export const saveSettings = () =>
  localStorage.setItem("lt.settings", JSON.stringify(settings));
