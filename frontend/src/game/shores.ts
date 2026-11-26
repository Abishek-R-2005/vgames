import { World, lantern } from "./world";
import { rng, V } from "./geometry";
export function island(w: World) {
  const g = w.g,
    random = rng(4271);
  const ground = (x: number, z: number) =>
    0.14 +
    0.2 * Math.sin(x * 0.18) * Math.cos(z * 0.14) +
    Math.max(0, z + 5) * 0.035 -
    Math.max(0, Math.hypot(x, z * 0.85) - 17) * 0.2;
  w.surface = (x, z) => ground(x, z);
  w.inside = (x, z) => Math.hypot(x, z * 0.85) < 18.65;
  const terrain = g.grid(
    "sandy cay",
    64,
    64,
    (u, v) => {
      let x = (u - 0.5) * 50,
        z = (v - 0.5) * 54;
      return [x, ground(x, z), z];
    },
    "#e0cda8",
    "sand",
  );
  terrain.flipFaces(true);
  const vegetation: number[] = [];
  for (let j = 0; j <= 64; j++)
    for (let i = 0; i <= 64; i++) {
      const x = (i / 64 - 0.5) * 50,
        z = (j / 64 - 0.5) * 54;
      const cover =
        Math.max(
          0,
          Math.min(
            1,
            (Math.abs(x) - 2) * 0.28,
            (18 - Math.hypot(x, z * 0.85)) * 0.38,
          ),
        ) *
        (0.78 + 0.22 * Math.sin(x * 1.3 + Math.cos(z)));
      vegetation.push(1 - cover * 0.55, 1 - cover * 0.24, 1 - cover * 0.59, 1);
    }
  terrain.setVerticesData("color", vegetation, false, 4);
  for (let i = 0; i < 74; i++) {
    const a = random() * Math.PI * 2,
      r = 8 + random() * 11,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r,
      y = ground(x, z);
    if (Math.abs(x) < 5.5) continue;
    if (i % 3 === 0) {
      const h = 3.8 + random() * 2.6,
        lean = (random() - 0.5) * 1.9;
      let prev: V = [x, y, z];
      for (let j = 1; j <= 6; j++) {
        const next: V = [
          x + lean * (j / 6) ** 1.6,
          y + (h * j) / 6,
          z + 0.45 * Math.sin((j / 6) * 1.6),
        ];
        g.beam(prev, next, 0.22 - j * 0.014, "#856847", "wood");
        prev = next;
      }
      w.block(x, z, 0.55, 0.55, y, y + h);
      for (let j = 0; j < 3; j++)
        g.ball(
          [
            prev[0] + 0.19 * Math.cos(j * 2),
            prev[1] - 0.15,
            prev[2] + 0.19 * Math.sin(j * 2),
          ],
          [0.25, 0.34, 0.25],
          "#7d6c40",
          "rock",
        );
      for (let j = 0; j < 10; j++) {
        const a = j * 0.628 + random() * 0.21,
          len = 2.5 + random() * 1.8;
        g.grid(
          "palm frond",
          24,
          2,
          (u, v) => {
            const breadth =
              Math.sin(u * Math.PI) ** 0.56 *
              (0.38 + 0.12 * Math.cos(u * 16 * Math.PI)) *
              (v - 0.5) *
              2;
            return [
              prev[0] + Math.cos(a) * len * u - Math.sin(a) * breadth,
              prev[1] +
                Math.sin(u * Math.PI) * 1.03 -
                u * u * 1.15 -
                Math.abs(v - 0.5) * 0.34,
              prev[2] + Math.sin(a) * len * u + Math.cos(a) * breadth,
            ];
          },
          ["#438956", "#356e4b", "#659651"][j % 3],
          "cloth",
        );
      }
    } else {
      const size = 0.38 + random() * 1.13;
      g.rock(
        [x, y - 0.13, z],
        [size, size * 1.26, size * 0.85],
        ["#74796a", "#6d7463", "#8c8970"][i % 3],
        i,
      );
      w.block(x, z, size * 1.5, size * 1.4, y, y + size);
    }
  }
  for (let i = 0; i < 175; i++) {
    const x = (random() - 0.5) * 35,
      z = (random() - 0.5) * 37;
    if (Math.abs(x) < 4.2 || Math.hypot(x, z * 0.85) > 17) continue;
    const y = ground(x, z);
    for (let j = 0; j < 4; j++) {
      const a = j * 1.57 + random(),
        h = 0.36 + random() * 0.5;
      g.surface(
        "broad leaf",
        [
          [x, y, z],
          [x + Math.cos(a) * 0.32 - 0.14, y + h * 0.57, z + Math.sin(a) * 0.32],
          [x + Math.cos(a) * 0.7, y + h, z + Math.sin(a) * 0.7],
          [x + Math.cos(a) * 0.32 + 0.14, y + h * 0.52, z + Math.sin(a) * 0.32],
        ],
        [0, 1, 2, 0, 2, 3],
        j % 2 ? "#548651" : "#375d46",
      );
    }
  }
  for (let i = 0; i < 10; i++) {
    let z = -9 + i * 2.42,
      x = Math.sin(i * 0.56) * 1.55;
    g.rock([x, ground(x, z) - 0.05, z], [0.69, 0.13, 0.54], "#aaa383", i + 104);
  }
  const tx = -2.9,
    tz = 2.5,
    ty = ground(tx, tz);
  g.box([tx, ty + 0.9, tz], [1.97, 0.18, 1.21], "#74523b", "wood");
  for (const dx of [-0.8, 0.8])
    g.box([tx + dx, ty + 0.45, tz], [0.22, 0.9, 0.8], "#604b37", "wood");
  const panel = g.box(
    [tx, ty + 1.18, tz],
    [1.46, 0.45, 0.58],
    "#415452",
    "brass",
  );
  panel.rotation.x = -0.15;
  g.box([tx, ty + 1.22, tz - 0.294], [0.85, 0.24, 0.025], "#7fc7aa", "glow");
  for (const dx of [-0.58, 0.58])
    g.ball(
      [tx + dx, ty + 1.2, tz - 0.3],
      [0.12, 0.12, 0.08],
      "#c89754",
      "brass",
    );
  g.beam(
    [tx + 0.75, ty + 1.2, tz + 0.3],
    [tx + 0.88, ty + 2.28, tz + 0.3],
    0.04,
    "#a59e76",
    "brass",
  );
  w.block(tx, tz, 1.95, 1.22, ty, ty + 1.53);
  w.landmark("tracking", "Tracking station", "terminal", tx, ty, tz);
  for (const x of [-4.8, 4.8]) {
    for (const z of [5.5, 9.5]) {
      const y = ground(x, z);
      g.box([x, y + 0.15, z], [1.1, 0.3, 1.1], "#888b75", "rock");
      g.cyl(
        [x, y + 1.58, z],
        2.95,
        0.78,
        0.67,
        "#8a8c77",
        "rock",
        undefined,
        8,
      );
      g.box([x, y + 3.12, z], [1.02, 0.22, 1.02], "#747d67", "rock");
      w.block(x, z, 0.82, 0.82, y, y + 3.2);
    }
  }
  const cz = 13,
    y = ground(0, cz);
  for (const s of [-1, 1]) {
    for (let j = 0; j < 6; j++)
      g.rock(
        [s * (2.9 + j * 0.91), y - 0.28, cz + j * 0.3],
        [2.3, 3.7 + random() * 3, 2.5],
        "#64695c",
        70 + j + s,
      );
    w.block(s * 4.5, cz, 5.45, 4.4, y, y + 4);
  }
  for (const x of [-5.4, 5.4]) {
    g.box([x, y + 1.12, 7.6], [1.2, 1.85, 2.5], "#88927d", "rock").rotation.y =
      x * 0.07;
    w.block(x, 7.6, 1.4, 2.6, y, y + 2.3);
    g.box([x, y + 2.16, 7.65], [1.4, 0.23, 2.7], "#9f9f84", "rock");
  }
  g.rock([0, y + 2.6, cz + 0.4], [3.6, 1.8, 2.2], "#76796a", 51);
  g.ball([0, y + 1.47, cz + 1.22], [4.2, 3.55, 0.45], "#1e2927");
  w.landmark("cave", "Cave entrance", "door", 0, y, cz - 1);
  for (let j = 0; j < 3; j++)
    g.rock(
      [j * 11 - 11, -2, 43 + j * 2],
      [8, 9 + j * 2.8, 7],
      "#657464",
      92 + j,
    );
}
export function cave(w: World) {
  const g = w.g,
    r = rng(7751);
  w.inside = (x, z) => Math.abs(x) < 7.0 && Math.abs(z) < 14;
  g.box([0, -0.17, 0], [21, 0.34, 37], "#5c5855", "rock");
  for (const side of [-1, 1]) {
    for (let j = 0; j < 19; j++) {
      const z = -16 + j * 1.82,
        x = side * (8.5 + r() * 0.85);
      g.rock(
        [x, -0.28, z],
        [1.6 + r(), 4.4 + r() * 2.9, 1.4 + r()],
        "#485059",
        j + side + 12,
      );
      for (let k = 0; k < 2; k++) {
        const p = x - side * (1 + r());
        const h = 0.5 + r() * 1.9;
        g.cyl(
          [p, h / 2, z + r()],
          h,
          0.33 + r() * 0.49,
          0.035,
          "#6d6869",
          "rock",
          undefined,
          6,
        );
      }
    }
    for (let i = 0; i < 11; i++) {
      const x = side * (2.8 + r() * 4.3),
        z = -14 + i * 2.7,
        h = 0.65 + r() * 1.3;
      g.cyl(
        [x, 6.8 - h / 2, z],
        h,
        0.035,
        0.33 + r() * 0.49,
        "#434951",
        "rock",
        undefined,
        6,
      );
    }
  }
  for (const side of [-1, 1]) {
    w.block(0, side * 15.1, 19, 3.5, -1, 9);
    w.block(side * 8.5, 0, 3.2, 34, -1, 9);
  }
  w.block(0, 0, 20, 40, 6.25, 9);
  for (const z of [-15, 15])
    for (let j = -4; j <= 4; j++)
      g.rock([j * 2, -0.2, z], [1.7, 4 + r() * 3, 2], "#464b50", j + 16 + z);
  g.grid(
    "vault ceiling",
    12,
    15,
    (u, v) => [
      (u - 0.5) * 19,
      6.9 + Math.sin(u * 10 + v * 7) * 0.6,
      (v - 0.5) * 34,
    ],
    "#3e4249",
    "rock",
  );
  const pos = [
    [-4, -6.9],
    [4.3, -2.7],
    [-4.1, 3.5],
    [4.25, 7.3],
  ];
  pos.forEach(([x, z], i) => {
    const c = ["#7bbfc7", "#d09a6f", "#a0bc85", "#b09bcf"][i];
    g.cyl([x, 0.17, z], 0.34, 1.65, 1.54, "#52575b", "rock", undefined, 8);
    g.cyl([x, 0.77, z], 1.05, 1, 0.77, "#66656c", "rock", undefined, 7);
    g.cyl([x, 1.35, z], 0.21, 1.25, 1.33, "#a08661", "brass", undefined, 8);
    const crystal = g.cyl([x, 1.75, z], 0.65, 0.46, 0, c, "glow", undefined, 5);
    crystal.rotation.z = 0.13;
    for (let j = 0; j <= i; j++)
      g.box(
        [x + (j - i * 0.5) * 0.12, 1.01, z - 0.458],
        [0.036, 0.24, 0.04],
        c,
        "glow",
      );
    w.block(x, z, 1.25, 1.25, 0, 2);
    w.landmark(
      String(i + 1),
      "Cipher seal " + ["I", "II", "III", "IV"][i],
      "station",
      x,
      0,
      z,
    );
  });
  for (const x of [-5.9, 5.9])
    for (const z of [-9, 0, 9]) {
      g.cyl([x, 0.85, z], 1.7, 0.27, 0.18, "#544540", "wood");
      lantern(w, x, 1.7, z);
      g.ball([x, 2.15, z], [0.26, 0.5, 0.27], "#ffbd61", "glow");
      w.block(x, z, 0.36, 0.36, 0, 2.3);
    }
  for (let i = 0; i < 28; i++) {
    const x = (i % 2 ? 1 : -1) * (5.7 + r() * 1.3),
      z = (r() - 0.5) * 26,
      h = 0.25 + r() * 0.9;
    const c = g.cyl(
      [x, h * 0.5, z],
      h,
      0.26,
      0,
      i % 2 ? "#86aaaf" : "#a695ad",
      "glow",
      undefined,
      5,
    );
    c.rotation.z = (r() - 0.5) * 0.55;
  }
  w.chest("vault", "Final treasure vault", 0, 0, 11.8, "#eec16d", true);
}
