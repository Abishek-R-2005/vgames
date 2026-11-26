import { Atelier, V, rng } from "./geometry";
import { Mesh, TransformNode, Vector3 } from "./babylon";
export type Kind =
  | "chest"
  | "object"
  | "terminal"
  | "door"
  | "station"
  | "vault"
  | "inspect";
export type Site = {
  id: string;
  name: string;
  kind: Kind;
  x: number;
  y: number;
  z: number;
  node?: TransformNode;
  lid?: TransformNode;
  note?: string;
  opened?: number;
};
export type Block = {
  x: number;
  z: number;
  w: number;
  d: number;
  lo: number;
  hi: number;
};
export class World {
  sites: Site[] = [];
  blocks: Block[] = [];
  cameraBlocks: Block[] = [];
  dynamic = new Set<Mesh>();
  motes: { node: TransformNode; seed: number; y: number }[] = [];
  surface: (x: number, z: number, y: number) => number = () => 0;
  inside: (x: number, z: number) => boolean = () => true;
  constructor(
    public g: Atelier,
    public round: number,
  ) {}
  block(x: number, z: number, w: number, d: number, lo: number, hi: number, cameraOnly = false) {
    const box = { x, z, w: w / 2, d: d / 2, lo, hi };
    this.cameraBlocks.push(box);
    if (!cameraOnly) this.blocks.push(box);
  }
  obstacle(
    x: number,
    z: number,
    y: number,
    w: number,
    h: number,
    d: number,
    color: string,
    finish = "wood",
  ) {
    this.g.box([x, y + h / 2, z], [w, h, d], color, finish);
    this.block(x, z, w, d, y, y + h);
  }
  landmark(
    id: string,
    name: string,
    kind: Kind,
    x: number,
    y: number,
    z: number,
    note?: string,
  ) {
    const s: Site = { id, name, kind, x, y, z, note };
    this.sites.push(s);
    return s;
  }
  keep(node: TransformNode) {
    node.getChildMeshes().forEach((m) => this.dynamic.add(m as Mesh));
  }
  chest(
    id: string,
    name: string,
    x: number,
    y: number,
    z: number,
    color: string,
    vault = false,
  ) {
    const g = this.g,
      scale = vault ? 1.7 : 1,
      n = g.group(name, [x, y, z]);
    n.scaling.setAll(scale);
    g.box([0, 0.36, 0], [1.42, 0.64, 0.88], "#573925", "wood", n);
    for (const side of [-1, 1]) {
      g.box([side * 0.55, 0.38, 0], [0.095, 0.68, 0.92], color, "brass", n);
      g.box([0, 0.1, side * 0.45], [1.47, 0.09, 0.06], "#c69b55", "brass", n);
    }
    const lid = g.group("hinged lid", [0, 0.69, -0.43], n);
    const fn = (u: number, v: number): V => [
      (u - 0.5) * 1.48,
      Math.sin(v * Math.PI) * 0.35,
      0.43 - 0.45 * Math.cos(v * Math.PI),
    ];
    g.grid("curved lid", 4, 12, fn, "#744c31", "wood", lid);
    for (const side of [-1, 1]) {
      g.grid(
        "lid straps",
        1,
        12,
        (u, v) => [
          side * 0.55 + (u - 0.5) * 0.1,
          Math.sin(v * Math.PI) * 0.36,
          0.43 - 0.46 * Math.cos(v * Math.PI),
        ],
        color,
        "brass",
        lid,
      );
      g.ball(
        [side * 0.718, 0.095, 0.43],
        [0.06, 0.39, 0.89],
        "#6e4e33",
        "wood",
        lid,
      );
    }
    const seal = g.cyl(
      [0, 0.54, 0.47],
      0.09,
      0.29,
      0.29,
      color,
      "glow",
      n,
      { earth: 4, water: 20, fire: 3, air: 6, sky: 5 }[id] || 8,
    );
    seal.rotation.x = Math.PI / 2;
    if (vault) {
      for (let i = 0; i < 30; i++) {
        const random = rng(i * 31 + 5);
        g.cyl(
          [
            (random() - 0.5) * 1.2,
            0.69 + random() * 0.06,
            (random() - 0.5) * 0.7,
          ],
          0.04,
          0.15,
          0.15,
          "#efbc4e",
          "brass",
          n,
          10,
        );
      }
    }
    const sigils: Record<string, [number, number][][]> = {
      earth: [
        [
          [-0.13, -0.08],
          [0, 0.11],
          [0.13, -0.08],
          [-0.13, -0.08],
        ],
        [
          [-0.07, 0],
          [0.07, 0],
        ],
      ],
      water: [
        [
          [-0.14, 0.045],
          [-0.06, 0.105],
          [0.025, 0.035],
          [0.14, 0.09],
        ],
        [
          [-0.14, -0.055],
          [-0.06, 0],
          [0.025, -0.065],
          [0.14, -0.01],
        ],
      ],
      fire: [
        [
          [-0.1, -0.09],
          [-0.09, 0.02],
          [0.03, 0.16],
          [0, 0.02],
          [0.08, 0.06],
          [0.105, -0.075],
          [0, -0.15],
          [-0.1, -0.09],
        ],
      ],
      air: [
        [
          [-0.15, -0.03],
          [0, -0.02],
          [0.12, 0.06],
          [0.07, 0.12],
          [0, 0.1],
        ],
        [
          [-0.1, -0.11],
          [0.07, -0.09],
        ],
      ],
      sky: [
        [
          [0, 0.15],
          [0.035, 0.035],
          [0.15, 0],
          [0.035, -0.035],
          [0, -0.15],
          [-0.035, -0.035],
          [-0.15, 0],
          [-0.035, 0.035],
          [0, 0.15],
        ],
      ],
    };
    for (const side of [-1, 1]) {
      g.box(
        [0, 0.47, side * 0.465],
        [0.45, 0.39, 0.045],
        "#493d35",
        "brass",
        n,
      );
      for (const trace of sigils[id] || sigils.sky)
        for (let i = 1; i < trace.length; i++)
          g.beam(
            [trace[i - 1][0], 0.47 + trace[i - 1][1], side * 0.498],
            [trace[i][0], 0.47 + trace[i][1], side * 0.498],
            0.019,
            color,
            "glow",
            n,
            6,
          );
    }
    const s = this.landmark(id, name, vault ? "vault" : "chest", x, y, z);
    s.node = n;
    s.lid = lid;
    s.opened = 0;
    this.block(x, z, 1.49 * scale, 0.96 * scale, y, y + 1.1 * scale);
    this.keep(n);
    for (let i = 0; i < 3; i++) {
      const m = g.ball(
        [x, y + 1.3 + i * 0.2, z],
        [0.045, 0.045, 0.045],
        color,
        "glow",
      );
      this.dynamic.add(m);
      this.motes.push({ node: m, seed: i * 2.1 + x, y: y + 1.1 * scale });
    }
  }
  tick(time: number, dt: number) {
    for (const s of this.sites) {
      if (s.lid) {
        const target = s.opened ? -1.86 : 0;
        s.lid.rotation.x += (target - s.lid.rotation.x) * Math.min(1, dt * 3.1);
      }
    }
    this.motes.forEach(({ node, seed, y }) => {
      if (!node.metadata)
        node.metadata = { x: node.position.x, z: node.position.z };
      node.position.set(
        node.metadata.x + Math.cos(time * 0.8 + seed) * 0.48,
        y + ((((time * 0.39 + seed) % 1) + 1) % 1),
        node.metadata.z + Math.sin(time * 0.8 + seed) * 0.48,
      );
    });
  }
}
export function barrel(w: World, x: number, y: number, z: number, scale = 1) {
  const g = w.g,
    n = g.group("oak barrel", [x, y, z]);
  n.scaling.setAll(scale);
  const fn = (u: number, v: number): V => {
    const a = u * Math.PI * 2,
      r = 0.42 + Math.sin(v * Math.PI) * 0.09;
    return [Math.cos(a) * r, v * 1.16, Math.sin(a) * r];
  };
  g.grid("barrel staves", 14, 5, fn, "#98704a", "wood", n);
  g.cyl([0, 1.15, 0], 0.035, 0.85, 0.85, "#ac8053", "wood", n);
  for (const yy of [0.14, 0.59, 1.01])
    g.ring(
      [0, yy, 0],
      0.85 + Math.sin((yy / 1.16) * Math.PI) * 0.18,
      0.065,
      "#4b4940",
      n,
    );
  w.block(x, z, 0.92 * scale, 0.92 * scale, y, y + 1.16 * scale);
}
export function lantern(w: World, x: number, y: number, z: number) {
  const g = w.g;
  g.cyl([x, y + 0.19, z], 0.34, 0.24, 0.26, "#ffba62", "glow", undefined, 6);
  g.cyl([x, y + 0.4, z], 0.13, 0.37, 0.15, "#453e33", "brass", undefined, 6);
  g.cyl([x, y, z], 0.08, 0.35, 0.32, "#353a34", "brass", undefined, 6);
  for (const dx of [-0.105, 0.105])
    for (const dz of [-0.09, 0.09])
      g.beam([x + dx, y, z + dz], [x + dx, y + 0.37, z + dz], 0.017, "#574b38");
}
export function crate(w: World, x: number, y: number, z: number, size = 1) {
  const g = w.g;
  w.obstacle(x, z, y, size, size * 0.82, size * 0.89, "#896344");
  for (const a of [-1, 1]) {
    g.box(
      [x, y + size * 0.41, z + a * size * 0.455],
      [size * 0.93, 0.1, 0.05],
      "#bb9061",
      "wood",
    ).rotation.z = 0.55;
    g.box(
      [x + a * size * 0.43, y + size * 0.41, z],
      [0.09, size * 0.88, size * 0.94],
      "#b08758",
      "wood",
    );
  }
}
