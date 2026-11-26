import { esc, State } from "../services";
import type { World } from "../game/world";
export function chart(w: World, s: State, x: number, z: number) {
  const island = s.round === 2,
    ship = s.round === 1;
  const scale = ship ? 5.9 : 4.3,
    px = (n: number) => 150 + n * scale,
    pz = (n: number) => 99 - n * scale;
  const path = ship
    ? "M150 13 Q190 40 187 111 Q186 153 157 181 Q147 190 135 174 Q105 134 115 69 Q117 34 150 13Z"
    : island
      ? "M94 41 Q118 10 157 15 T200 47 Q240 63 221 110 T186 152 Q145 192 114 168 T77 129 Q59 99 80 75Z"
      : "M115 35 134 25 156 33 183 29 191 56 182 77 191 108 180 166 159 174 119 163 107 142 117 103 108 76Z";
  const included = w.sites.filter(
    (a) =>
      a.kind !== "object" &&
      a.kind !== "inspect" &&
      (a.kind !== "door" || s.located),
  );
  return (
    '<svg class="chart" viewBox="0 0 300 200" role="img" aria-label="Chart showing your position and expedition landmarks"><defs><pattern id="grid" width="14" height="14" patternUnits="userSpaceOnUse"><path d="M14 0H0v14" fill="none" stroke="#9f9166" opacity=".28"/></pattern></defs><rect width="300" height="200" fill="#d5c29b"/><rect width="300" height="200" fill="url(#grid)"/><path d="' +
    path +
    '" fill="#bab086" stroke="#736c4b" stroke-width="2"/><text x="15" y="23" fill="#665b42" font-size="11">N ↑</text>' +
    included
      .map(
        (a, i) =>
          '<g><circle cx="' +
          px(a.x) +
          '" cy="' +
          pz(a.z) +
          '" r="6" fill="#655938"/><text x="' +
          px(a.x) +
          '" y="' +
          (pz(a.z) + 2.8) +
          '" fill="white" font-size="8" text-anchor="middle">' +
          (i + 1) +
          "</text></g>",
      )
      .join("") +
    '<circle cx="' +
    px(x) +
    '" cy="' +
    pz(z) +
    '" r="4" stroke="white" fill="#aa3d2c"/></svg><p class="chartkey">Red marks your position. North is at the top.</p><div class="chart-list">' +
    included
      .map((a, i) => "<span><b>" + (i + 1) + "</b> " + esc(a.name) + "</span>")
      .join("") +
    "</div>"
  );
}
