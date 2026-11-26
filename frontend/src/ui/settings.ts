import { settings, defaults, keyLabel, saveSettings } from "../services";
import { audio } from "../audio";
import { icon } from "./icons";
export function preferences(host: HTMLElement, apply: () => void) {
  let tab = "General",
    capture = "",
    conflict = "",
    candidate = "";
  const labels: Record<string, string> = {
    forward: "Move forward",
    back: "Move backward",
    left: "Strafe left",
    right: "Strafe right",
    run: "Run",
    jump: "Jump",
    interact: "Interact",
    inventory: "Inventory",
    journal: "Journal",
    map: "Map",
    pause: "Pause / settings",
  };
  const save = () => {
    saveSettings();
    audio.apply();
    apply();
  };
  const range = (
    key: "master" | "music" | "effects" | "zoom" | "sensitivity" | "scale",
    title: string,
    min: number,
    max: number,
  ) =>
    '<label class="slider">' +
    title +
    '<input data-key="' +
    key +
    '" type="range" min="' +
    min +
    '" max="' +
    max +
    '" step=".05" value="' +
    settings[key] +
    '"><output>' +
    Math.round(settings[key] * 100) +
    "%</output></label>";
  const render = () => {
    host.innerHTML =
      '<div class="tabs">' +
      ["General", "Controls"]
        .map(
          (t) =>
            '<button class="' +
            (tab === t ? "sel" : "") +
            '" data-tab="' +
            t +
            '">' +
            t +
            "</button>",
        )
        .join("") +
      "</div>" +
      (tab === "Controls"
        ? '<p>Choose an action, then press its new key.</p><div class="bind-grid">' +
          Object.keys(defaults)
            .map(
              (k) =>
                '<button data-bind="' +
                k +
                '"><span>' +
                labels[k] +
                "</span><kbd>" +
                (capture === k
                  ? "Press a key"
                  : keyLabel(settings.bindings[k])) +
                "</kbd></button>",
            )
            .join("") +
          "</div>" +
          (conflict
            ? '<p class="notice">This key is assigned to ' +
              labels[conflict] +
              '.</p><button id="swap" class="minor">Swap these keys</button> '
            : "") +
          '<button id="restore" class="minor">Restore defaults</button>'
        : "<h3>Audio</h3>" +
          range("master", "Master volume", 0, 1) +
          range("music", "Round music", 0, 1) +
          range("effects", "Sound effects", 0, 1) +
          '<label class="option">Mute audio <input id="muteOpt" type="checkbox" ' +
          (settings.mute ? "checked" : "") +
          "></label><h3>Camera &amp; graphics</h3><p>Drag to orbit. Click once for continuous mouse look. Press Escape to release, or scroll to zoom. Swipe the scene to orbit on a touchscreen.</p>" +
          range("sensitivity", "Mouse sensitivity", 0.25, 2.5) +
          range("zoom", "Zoom sensitivity", 0.25, 2.5) +
          '<label class="option">Invert vertical camera <input id="invert" type="checkbox" ' +
          (settings.invert ? "checked" : "") +
          '></label><label class="option">Graphics quality <select id="quality">' +
          ["Low", "Medium", "High"]
            .map(
              (q) =>
                "<option " +
                (q === settings.quality ? "selected" : "") +
                ">" +
                q +
                "</option>",
            )
            .join("") +
          "</select></label>" +
          range("scale", "Resolution scale", 0.6, 1.25) +
          '<button id="full" class="minor">' +
          icon("screen") +
          " Toggle fullscreen</button>");
    host.querySelectorAll<HTMLElement>("[data-tab]").forEach(
      (b) =>
        (b.onclick = () => {
          tab = b.dataset.tab!;
          capture = "";
          conflict = "";
          render();
        }),
    );
    host.querySelectorAll<HTMLElement>("[data-bind]").forEach(
      (b) =>
        (b.onclick = () => {
          capture = b.dataset.bind!;
          conflict = "";
          render();
          host
            .querySelector<HTMLElement>('[data-bind="' + capture + '"]')
            ?.focus();
        }),
    );
    host.onkeydown = (e) => {
      if (!capture) return;
      e.preventDefault();
      e.stopPropagation();
      if (e.repeat) return;
      candidate = e.code;
      conflict =
        Object.keys(settings.bindings).find(
          (k) => k !== capture && settings.bindings[k] === candidate,
        ) || "";
      if (!conflict) {
        settings.bindings[capture] = candidate;
        capture = "";
        save();
      }
      render();
    };
    const btn = (id: string, fn: () => void) => {
      const b = host.querySelector<HTMLElement>("#" + id);
      if (b) b.onclick = fn;
    };
    btn("swap", () => {
      settings.bindings[conflict] = settings.bindings[capture];
      settings.bindings[capture] = candidate;
      capture = conflict = "";
      save();
      render();
    });
    btn("restore", () => {
      settings.bindings = { ...defaults };
      capture = conflict = "";
      save();
      render();
    });
    host.querySelectorAll<HTMLInputElement>("[data-key]").forEach(
      (i) =>
        (i.oninput = () => {
          const k = i.dataset.key as "master";
          settings[k] = Number(i.value);
          i.nextElementSibling!.textContent =
            Math.round(Number(i.value) * 100) + "%";
          save();
        }),
    );
    btn("muteOpt", () => {
      settings.mute = !settings.mute;
      save();
    });
    btn("invert", () => {
      settings.invert = !settings.invert;
      save();
    });
    const q = host.querySelector<HTMLSelectElement>("#quality");
    if (q)
      q.onchange = () => {
        settings.quality = q.value;
        save();
      };
    btn("full", () => {
      void (
        document.fullscreenElement
          ? document.exitFullscreen()
          : document.documentElement.requestFullscreen()
      ).catch(() => {});
    });
  };
  render();
}
