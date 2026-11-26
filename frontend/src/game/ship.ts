import { World, barrel, crate, lantern } from "./world";
import { Atelier, V } from "./geometry";
import { pirate } from "./pirate";
import { Mesh, TransformNode, Texture } from "./babylon";

export function passingCoast(g: Atelier) {
  const rocks: { rock: Mesh; start: number }[] = [];
  for (const side of [-1, 1]) {
    for (let i = 0; i < 12; i++) {
      const start = -144 + i * 24 + side * 5;
      const rock = g.rock([side * (62 + 9 * Math.sin(i)), -3.1, start],
        [5 + i % 3, 3 + 8 * Math.sin(i * 1.8) ** 2, 7],
        i % 2 ? "#647974" : "#748480", 210 + i);
      rocks.push({ rock, start });
    }
  }
  return (distance: number) => {
    for (const { rock, start } of rocks) {
      const z = ((start - distance + 144) % 288 + 288) % 288 - 144;
      rock.position.z = z;
      rock.position.y = -3.1 - Math.max(0, Math.abs(z) - 118) * 0.6;
    }
  };
}
export function ship(w: World) {
  const g = w.g,
    wood = "#694630",
    rail = "#a37a49",
    brass = "#c49a5d",
    rope = "#7d7053";
  const width = (z: number) =>
    6.2 - Math.max(0, Math.abs(z) - 7) ** 1.45 * 0.29;
  const stairX = 3.55, stairStart = 3.8, landing = 8.2, deckY = 2.68;
  const upperWidth = (z: number) => Math.min(4.85, width(z) - 0.08);
  w.inside = (x, z) => Math.abs(z) < 13.35 && Math.abs(x) < width(z) - 0.46;
  w.surface = (x, z, y) => {
    if (Math.abs(x - stairX) <= 1 && z > stairStart && z < landing)
      return ((z - stairStart) / (landing - stairStart)) * deckY;
    if (Math.abs(x) <= upperWidth(z) && z >= landing && z <= 12.16 && y > 2.15) return deckY;
    return 0;
  };
  g.grid(
    "clinker hull",
    36,
    16,
    (u, v) => {
      const z = (u - 0.5) * 27.7,
        a = v * Math.PI;
      return [Math.cos(a) * width(z), 0.05 - Math.sin(a) * 3.85, z];
    },
    wood,
    "wood",
  );
  for (const end of [-1, 1]) {
    const z = end * 13.85;
    g.grid(end > 0 ? "bow timbers" : "stern transom", 12, 8, (u, v) => [
      (2 * u - 1) * width(z) * Math.cos(v * Math.PI / 2),
      0.05 - 3.85 * Math.sin(v * Math.PI / 2),
      z + end * Math.sin(u * Math.PI) * 0.55 * (1 - v),
    ], wood, "wood");
  }
  for (let i = 0; i < 56; i++) {
    const z = -13.65 + i * 0.495,
      extent = width(z),
      split = Math.sin(i * 2.17) * extent * 0.61;
    for (const [lo, hi] of [
      [-extent, split],
      [split, extent],
    ]) {
      g.box(
        [(lo + hi) / 2, -0.09, z],
        [hi - lo - 0.018, 0.18, 0.476],
        ["#966b48", "#875f42", "#a17650", "#916a48"][
          (i + (lo === split ? 1 : 0)) % 4
        ],
        "wood",
      );
      for (const x of [lo + 0.1, hi - 0.1])
        g.cyl(
          [x, 0.001, z + 0.1],
          0.008,
          0.042,
          0.042,
          "#594d40",
          "flat",
          undefined,
          6,
        );
    }
  }
  for (const s of [-1, 1]) {
    for (let i = 0; i < 27; i++) {
      const z = -13 + i,
        a = width(z),
        b = width(z + 1);
      g.beam([s * a, 1.13, z], [s * b, 1.13, z + 1], 0.073, rail, "wood");
      g.beam([s * a, 0.5, z], [s * b, 0.5, z + 1], 0.037, rope);
      g.beam([s * a, 0.02, z], [s * a, 1.18, z], 0.064, wood, "wood");
      g.beam([s * a, -0.23, z], [s * b, -0.23, z + 1], 0.095, brass, "brass");
      // The gunwale curves with the hull. Short sections give the camera clearance.
      w.block(s * (a + b) / 2, z + 0.5, Math.abs(b - a) + 0.12, 1, 0, 1.18);
      for (const depth of [0.74, 1.5]) {
        const taper = Math.sqrt(1 - (depth / 3.85) ** 2);
        g.beam([s * a * taper, -depth, z], [s * b * taper, -depth, z + 1],
          0.065, "#46382b", "wood");
      }
    }
  }
  const canvasPanels: TransformNode[] = [];
  for (const z of [-4.4, 5.1]) {
    const ht = z > 0 ? 11.4 : 13.4;
    g.cyl([0, ht / 2, z], ht, 0.54, 0.34, "#785131", "wood");
    w.block(0, z, 0.53, 0.53, 0, ht);
    g.cyl([0, 1, z], 0.32, 0.65, 0.65, rope, "cloth");
    for (const y of [ht * 0.56, ht * 0.82]) {
      const span = y > ht * 0.7 ? 3.9 : 5.05;
      const panel = g.group("sail on yard", [0, 0, z + 0.16]);
      canvasPanels.push(panel);
      g.beam([-span, y, z], [span, y, z + 0.16], 0.11, wood, "wood");
      g.grid(
        "billowing sail",
        12,
        7,
        (u, v): V => [
          (u - 0.5) * span * 2 * (1 - 0.12 * v),
          y -
            0.1 -
            v * (y > ht * 0.7 ? 2 : 3) +
            Math.sin(u * Math.PI) * 0.3 * v,
          Math.sin(u * Math.PI) * Math.sin(v * Math.PI * 0.84) * 1.16,
        ],
        z > 0 ? "#dcc6a2" : "#c4a67e",
        "cloth", panel,
      );
      for (let i = 1; i < 6; i++) {
        let u = i / 6;
        const a: V = [(u - 0.5) * span * 2, y - 0.12, 0],
          b: V = [
            (u - 0.5) * span * 1.76,
            y - (y > ht * 0.7 ? 2 : 3) + Math.sin(u * Math.PI) * 0.3,
            0.57 * Math.sin(u * Math.PI),
          ];
        g.beam(a, b, 0.013, "#b99e78", "cloth", panel);
      }
      w.keep(panel);
    }
    g.cyl([0, ht * 0.71, z], 0.4, 0.74, 1.26, wood, "wood");
    g.grid(
      "forked pennant",
      6,
      2,
      (u, v) => [
        u * 1.95,
        ht - v * (1 - u * 0.65) + 0.13 * Math.sin(5 * u),
        z + 0.16 * Math.sin(u * 8),
      ],
      "#7f3736",
      "cloth",
    );
    for (const s of [-1, 1]) {
      for (let i = 0; i < 4; i++) {
        const az = z - 1.55 + i * 0.83;
        g.beam([s * 5.85, 0.45, az], [s * 0.2, ht * 0.7, z], 0.035, rope);
        if (i < 3)
          for (let j = 1; j < 11; j++) {
            let v = j / 12;
            g.beam(
              [
                s * (5.85 - 5.65 * v),
                0.45 + (ht * 0.7 - 0.45) * v,
                az * (1 - v) + z * v,
              ],
              [
                s * (5.85 - 5.65 * v),
                0.45 + (ht * 0.7 - 0.45) * v,
                (az + 0.83) * (1 - v) + z * v,
              ],
              0.016,
              rope,
            );
          }
      }
    }
  }
  g.beam([0, 0.5, 12.6], [0, 3.5, 19], 0.18, wood, "wood");
  g.beam([0, 3.4, 19], [0, 11.4, 5.1], 0.034, rope);
  g.beam([0, 12.8, -4.4], [0, 10.9, 5.1], 0.033, rope);
  // Captain's cabin aft has an open central doorway and gilt-framed windows.
  w.obstacle(0, -12.3, 0, 5.6, 2.8, 0.24, wood);
  for (const s of [-1, 1]) {
    w.obstacle(s * 2.85, -10, 0, 0.2, 2.8, 4.8, wood);
    w.obstacle(s * 1.99, -7.7, 0, 1.74, 2.8, 0.2, wood);
    // Glazed sidelights and a timber door frame break up the aft bulkhead.
    g.box([s * 1.14, 1.24, -7.55], [0.12, 2.45, 0.15], rail, "wood");
    g.box([s * 2.04, 1.65, -7.55], [1.08, 0.87, 0.095], "#af8c58", "wood");
    for (const column of [-1, 0, 1]) {
      for (const row of [-1, 1]) {
        g.box([s * 2.04 + column * 0.3, 1.65 + row * 0.185, -7.49],
          [0.26, 0.327, 0.027], "#859d91", "brass");
      }
    }
    for (let i = 0; i < 4; i++)
      g.box([s * 2, 0.17 + i * 0.24, -7.57], [1.6, 0.034, 0.06], "#845e3d", "wood");
    for (let i = 0; i < 3; i++) {
      g.box(
        [s * 2.97, 1.66, -11 + i * 0.91],
        [0.035, 0.74, 0.64],
        "#bda472",
        "glow",
      );
      g.box([s * 3, 1.66, -11 + i * 0.91], [0.06, 0.05, 0.72], brass, "brass");
    }
  }
  g.box([0, 2.85, -10], [6.2, 0.18, 5.05], rail, "wood");
  w.block(0, -10, 6.2, 5.05, 2.76, 2.94);
  // The forecastle follows the bow. Its beams span the working cargo bay below.
  for (let row = 0; row < 12; row++) {
    const z = landing + (row + 0.5) * 0.33;
    const wide = upperWidth(z);
    g.box([0, deckY - 0.09, z], [wide * 2, 0.18, 0.322],
      ["#b48b59", "#a27a50", "#aa8053"][row % 3], "wood");
    w.block(0, z, wide * 2, 0.33, deckY - 0.18, deckY);
    if (row % 4 === 2) {
      g.box([0, deckY - 0.29, z], [wide * 2, 0.23, 0.24], wood, "wood");
      w.block(0, z, wide * 2, 0.24, deckY - 0.405, deckY - 0.175, true);
      for (const side of [-1, 1]) {
        const x = side * (wide - 0.22);
        w.obstacle(x, z, 0, 0.22, deckY - 0.24, 0.25, wood);
        g.beam([x, 1.65, z], [x - side * 0.7, 2.42, z], 0.1, rail, "wood");
      }
    }
  }
  function guard(x1: number, z1: number, x2: number, z2: number) {
    const n = Math.ceil(Math.hypot(x2 - x1, z2 - z1) / 0.85);
    for (let i = 0; i <= n; i++) {
      const x = x1 + (x2 - x1) * i / n, z = z1 + (z2 - z1) * i / n;
      g.box([x, deckY + 0.51, z], [0.09, 1.02, 0.09], wood, "wood");
      if (i === n) continue;
      const dx = (x2 - x1) / n, dz = (z2 - z1) / n;
      w.block(x + dx / 2, z + dz / 2, Math.abs(dx) + 0.08,
        Math.abs(dz) + 0.08, deckY, deckY + 1.24);
    }
    for (const h of [0.49, 1.04])
      g.beam([x1, deckY + h, z1], [x2, deckY + h, z2], h > 1 ? 0.075 : 0.045, rail, "wood");
  }
  guard(-4.8, landing, stairX - 1.05, landing);
  guard(-upperWidth(12.1), 12.1, upperWidth(12.1), 12.1);
  for (const side of [-1, 1]) {
    guard(side * 4.8, landing, side * upperWidth(10), 10);
    guard(side * upperWidth(10), 10, side * upperWidth(12.1), 12.1);
  }
  // The forward bulkhead closes the stores against the sea. The landing and
  // the open bay share the same framing, with a painted coaming along the deck.
  const bulkheadWidth = upperWidth(12) * 2;
  w.block(0, 12, bulkheadWidth, 0.16, 0, deckY - 0.18);
  for (let row = 0; row < 10; row++) {
    g.box([0, 0.125 + row * 0.25, 12], [bulkheadWidth, 0.241, 0.16],
      row % 3 === 0 ? "#56625a" : "#4d5952", "wood");
  }
  for (const x of [-2.75, -1.36, 0, 1.36, 2.75]) {
    g.box([x, 1.23, 11.87], [0.12, 2.46, 0.14], wood, "wood");
  }
  lantern(w, 0, 1.6, 11.72);
  for (const [left, right] of [[-4.85, stairX - 1.04], [stairX + 1.04, 4.85]]) {
    g.box([(left + right) / 2, deckY - 0.11, landing - 0.03],
      [right - left, 0.28, 0.14], "#395751", "wood");
    g.box([(left + right) / 2, deckY - 0.21, landing - 0.11],
      [right - left, 0.035, 0.035], brass, "brass");
  }
  for (let i = 0; i < 11; i++) {
    const z = stairStart + (i + 0.5) * 0.4, top = (i + 1) * deckY / 11;
    g.box([stairX, top / 2, z], [2, top, 0.4], wood, "wood");
    w.block(stairX, z, 2.03, 0.42, 0, top, true);
    g.box([stairX, top - 0.04, z], [2.03, 0.08, 0.42], rail, "wood");
    for (const side of [-1, 1]) {
      const x = stairX + side * 1.03;
      if (i % 2 === 0) g.box([x, top + 0.43, z], [0.09, 0.86, 0.09], wood, "wood");
      w.block(x, z, 0.09, 0.4, 0, top + 1.02);
    }
  }
  for (const x of [stairX - 1.03, stairX + 1.03]) {
    g.beam([x, 0.97, stairStart], [x, deckY + 0.97, landing], 0.07, rail, "wood");
    lantern(w, x, deckY + 1.01, landing);
  }
  // A ventilated hatch and the moulding over the cabin door mark the main deck.
  g.box([-1.95, 0.018, -2.0], [1.6, 0.036, 2.1], "#433729", "wood");
  for (let i = 0; i < 8; i++)
    g.box([-2.72 + i * 0.22, 0.05, -2], [0.075, 0.065, 2.1], rail, "wood");
  for (let i = 0; i < 10; i++)
    g.box([-1.95, 0.045, -3 + i * 0.22], [1.6, 0.06, 0.075], rail, "wood");
  g.box([0, 2.52, -7.52], [5.85, 0.24, 0.17], "#41534d", "wood");
  w.block(0, -7.52, 5.86, 0.2, 2.4, 2.68, true);
  g.box([0, 2.65, -7.50], [5.86, 0.045, 0.19], brass, "brass");
  const wheel = g.group("helm", [-3.7, 1.25, -5.17]);
  g.box([-3.7, 0.55, -5.17], [0.22, 1.1, 0.32], wood, "wood");
  w.block(-3.7, -5.17, 1.05, 0.5, 0, 1.8);
  g.ring([0, 0, 0], 1.14, 0.1, wood, wheel).rotation.x = Math.PI / 2;
  for (let i = 0; i < 8; i++) {
    let a = (i * Math.PI) / 4;
    g.beam(
      [0, 0, 0],
      [0.75 * Math.cos(a), 0.75 * Math.sin(a), 0],
      0.047,
      rail,
      "wood",
      wheel,
    );
  }
  g.ball([0, 0, 0.02], [0.25, 0.25, 0.17], brass, "brass", wheel);
  w.keep(wheel);
  const helmsman = pirate(g, "hunter");
  helmsman.root.name = "Helmsman";
  helmsman.root.position.set(-3.7, 0, -5.68);
  w.keep(helmsman.root);
  w.block(-3.7, -5.67, 0.4, 0.32, 0, 1.76);
  const navigator = pirate(g, "navigator");
  navigator.root.name = "Chart navigator";
  navigator.root.position.set(-2.85, deckY, 10.78);
  navigator.root.rotation.y = Math.PI;
  w.keep(navigator.root);
  w.block(-2.85, 10.78, 0.42, 0.33, deckY, deckY + 1.8);
  w.obstacle(-2.85, 10.12, deckY, 1.18, 0.96, 0.69, wood);
  const paper = g.box([-2.85, deckY + 0.975, 10.12], [0.94, 0.022, 0.54], "#e1c992", "cloth");
  const ink = g.mat("#fff5da", "flat").clone("soundings on parchment");
  ink.diffuseTexture = new Texture("/assets/soundings.svg", g.scene);
  paper.material = ink;
  for (const side of [-1, 1]) {
    g.cyl([-2.85 + side * 0.48, deckY + 1.014, 10.12], 0.57, 0.085, 0.085,
      "#d0b17b", "cloth").rotation.x = Math.PI / 2;
  }
  for (const [x, z] of [
    [-4.8, -3],
    [-4.5, 4.9],
    [4.6, -3.2],
    [-2.75, 9.8],
    [1.7, 11],
    [3.7, -6.2],
  ])
    barrel(w, x, 0, z);
  for (const [x, z, s] of [
    [-3.7, 6.45, 1],
    [4.3, -4.5, 1.2],
    [1.8, 10, 0.9],
    [-4.6, -0.55, 0.9],
  ])
    crate(w, x, 0, z, s);
  for (const [x, z] of [
    [-5.7, 2.7],
    [5.6, -3.8],
    [-2.9, -7.5],
    [2.9, -7.5],
  ]) {
    g.cyl([x, 0.57, z], 1.14, 0.16, 0.13, wood, "wood");
    lantern(w, x, 1.15, z);
  }
  g.box([0, 0.78, -11.58], [2.86, 0.13, 0.9], rail, "wood");
  for (const x of [-1.1, 1.1])
    g.box([x, 0.4, -11.55], [0.17, 0.8, 0.66], wood, "wood");
  w.block(0, -11.58, 2.86, 0.9, 0, 0.85);
  g.box([0.58, 0.87, -11.55], [0.68, 0.024, 0.53], "#dfc895", "cloth");
  lantern(w, -0.92, 0.86, -11.56);
  for (let i = 0; i < 7; i++)
    g.ring([4.85, 0.055 + i * 0.035, 0.1], 0.53 + i * 0.045, 0.047, rope);
  w.landmark(
    "helm",
    "Ship’s wheel",
    "inspect",
    -3.7,
    0,
    -5.17,
    "The helmsman trims the course against the swell while the navigator takes a bearing.",
  );
  w.landmark(
    "log",
    "Captain’s log",
    "inspect",
    0.6,
    0.87,
    -11.55,
    "Five elements hold five fragments. The captain hid one key for each among the crew’s ordinary tools.",
  );
  w.landmark(
    "line",
    "Coiled hawser",
    "inspect",
    4.85,
    0,
    0.1,
    "Hemp rope, carefully coiled against the weather.",
  );
  w.chest("earth", "Earth chest", -3.7, 0, 2.7, "#91ae69");
  w.chest("water", "Water chest", 4.42, 0, 1.6, "#58c3cc");
  w.chest("fire", "Fire chest", 2.05, 0, -6.15, "#e88442");
  w.chest("air", "Air chest", 1.3, 2.68, 9.4, "#c5d8b7");
  w.chest("sky", "Sky chest", -1.75, 0, 10.9, "#a99bdd");
  const items: [string, string, number, number, number][] = [
    ["stone", "Sounding lead", 1.7, 0, -2],
    ["cup", "Rain cup", -3.8, 0, 7.65],
    ["lens", "Burning glass", -2.55, 0, -5.65],
    ["pipe", "Bosun’s whistle", -4.86, 0, -5.2],
    ["disc", "Star dial", -0.8, 2.68, 9.1],
    ["bottle", "Corked message bottle", -1.3, 0, -3.5],
    ["watch", "Stopped pocket watch", 3.0, 0, 0.1],
    ["key", "Bent cabin key", -2.2, 0, 5.2],
    ["spyglass", "Cracked spyglass", 0.6, 0, 6.5],
    ["coin", "Pirate lucky coin", 0.4, 0, 0.8],
  ];
  for (const [id, name, x, y, z] of items) {
    const s = w.landmark(id, name, "object", x, y, z),
      n = g.group(name, [x, y + 0.08, z]);
    s.node = n;
    if (id === "stone") {
      g.cyl([0, 0.21, 0], 0.42, 0.34, 0.16, "#707e78", "brass", n, 7);
      g.ring([0, 0.46, 0], 0.14, 0.04, brass, n).rotation.x = Math.PI / 2;
    }
    if (id === "cup") {
      g.cyl([0, 0.17, 0], 0.34, 0.24, 0.41, "#b97646", "brass", n);
      g.cyl([0, 0.345, 0], 0.015, 0.34, 0.34, "#513c2d", "flat", n);
      g.ring([0.22, 0.18, 0], 0.22, 0.035, brass, n).rotation.x = Math.PI / 2;
    }
    if (id === "lens") {
      n.rotation.z = -0.32;
      g.cyl([0, 0.15, 0], 0.09, 0.48, 0.48, "#73dbe0", "glow", n, 20);
      g.ring([0, 0.2, 0], 0.52, 0.055, "#edc773", n);
      g.ball([0.13, 0.21, 0.18], [0.09, 0.025, 0.045], "#fff0b6", "glow", n, 8);
      g.beam([0.34, 0.12, 0], [0.91, 0.12, 0], 0.075, wood, "wood", n);
      g.ring([0.9, 0.13, 0], 0.095, 0.027, brass, n);
    }
    if (id === "pipe") {
      g.beam([-0.18, 0.04, 0], [0.21, 0.07, 0], 0.055, "#d7d8ca", "brass", n);
      g.ball([0.17, 0.09, 0], [0.2, 0.18, 0.17], brass, "brass", n);
    }
    if (id === "disc") {
      g.cyl([0, 0.04, 0], 0.07, 0.51, 0.51, brass, "brass", n);
      g.ring([0, 0.09, 0], 0.39, 0.022, "#393e35", n);
      g.beam(
        [-0.18, 0.1, -0.11],
        [0.17, 0.1, 0.12],
        0.022,
        "#353e45",
        "brass",
        n,
      );
    }
    if (id === "bottle") {
      g.ball([0, 0.2, 0], [0.22, 0.36, 0.22], "#688b7d", "brass", n, 8);
      g.cyl([0, 0.43, 0], 0.12, 0.11, 0.11, "#704a2d", "wood", n, 8);
      g.box([0, 0.18, 0.116], [0.16, 0.11, 0.025], "#e2c88e", "cloth", n);
    }
    if (id === "watch") {
      g.cyl([0, 0.1, 0], 0.085, 0.32, 0.32, "#bb9251", "brass", n, 16);
      g.ring([0, 0.15, 0], 0.3, 0.025, "#ead29a", n);
      g.beam([-0.07, 0.16, 0.02], [0.01, 0.16, 0.08], 0.012, wood, "wood", n);
      g.beam([0.01, 0.16, 0.08], [0.08, 0.16, 0.01], 0.012, wood, "wood", n);
      g.ring([0, 0.34, 0], 0.11, 0.018, brass, n);
    }
    if (id === "key") {
      g.ring([-0.12, 0.19, 0], 0.25, 0.035, "#958052", n);
      g.beam([0, 0.19, 0], [0.38, 0.19, 0], 0.04, "#958052", "brass", n);
      g.beam([0.29, 0.19, 0], [0.29, 0.08, 0], 0.035, "#958052", "brass", n);
      g.beam([0.38, 0.19, 0], [0.38, 0.11, 0], 0.035, "#958052", "brass", n);
    }
    if (id === "spyglass") {
      const barrel = g.cyl([0, 0.16, 0], 0.55, 0.13, 0.1, "#85633e", "wood", n, 12);
      barrel.rotation.z = Math.PI / 2;
      const rim = g.cyl([0.29, 0.16, 0], 0.09, 0.2, 0.2, "#ba9457", "brass", n, 12);
      rim.rotation.z = Math.PI / 2;
      g.beam([0.24, 0.12, 0.07], [0.34, 0.2, 0.07], 0.012, "#d7e0d4", "flat", n);
    }
    if (id === "coin") {
      const coin = g.cyl([0, 0.09, 0], 0.055, 0.3, 0.3, "#b9aa87", "brass", n, 14);
      coin.rotation.x = Math.PI / 2;
      g.ring([0, 0.09, 0.036], 0.2, 0.018, "#615343", n);
      g.ball([0, 0.1, 0.05], [0.05, 0.05, 0.02], "#615343", "flat", n, 6);
    }
    w.keep(n);
  }
  return (time: number) => {
    wheel.rotation.z = 0.28 * Math.sin(time * 0.66);
    helmsman.work(time, "helm");
    navigator.work(time + 2.1, "chart");
    canvasPanels.forEach((panel, i) => {
      panel.scaling.z = 0.98 + 0.19 * Math.sin(time * 1.25 + i * 0.7);
    });
  };
}
