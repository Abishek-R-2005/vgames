import { Atelier, V } from "./geometry";
import { Pirate, pirates } from "../services";
import { Mesh } from "./babylon";
export function pirate(g: Atelier, id: Pirate) {
  const root = g.group("pirate"),
    body = g.group("torso", [0, 0, 0], root),
    coat = pirates[id][2],
    gold = "#e1ad54",
    boot = "#342823",
    skin = {
      captain: "#bc8062",
      queen: "#925d43",
      hunter: "#a96f49",
      navigator: "#d29970",
      shadow: "#986747",
    }[id];
  const b = (p: V, s: V, c: string) => g.ball(p, s, c, "flat", body);
  const captain = id === "captain";
  const legs = [-1, 1].map((side) => {
    const hip = g.group("hip", [side * 0.128, 0.91, 0], root);
    const knee = g.group("knee", [0, -0.415, 0], hip);
    const ankle = g.group("ankle", [0, -0.414, 0], knee);
    g.cyl([0, -0.20, 0], 0.43, 0.176, 0.247, "#414643", "cloth", hip);
    g.ball([0, -0.005, 0], [0.182, 0.18, 0.19], "#414643", "cloth", knee);
    g.cyl([0, -0.215, 0], 0.40, 0.14, 0.197, boot, "flat", knee);
    g.cyl([0, -0.065, 0], 0.086, 0.214, 0.223, "#694a39", "flat", knee);
    g.ball([0, 0, 0.058], [0.177, 0.155, 0.309], boot, "flat", ankle);
    g.box([0, -0.063, 0.055], [0.161, 0.033, 0.293], "#302720", "flat", ankle);
    return { hip, knee, ankle };
  });
  // Fitted waist, broader shoulders, then an inset neckline.
  const tailoring = [[0.78,0.31,0.184],[0.98,0.265,0.162],
    [1.1,0.228,0.153],[1.33,0.275,0.194],[1.48,0.285,0.167],[1.56,0.13,0.12]];
  g.grid("tailored sea coat", 20, tailoring.length - 1, (u, v) => {
    const [y, width, depth] = tailoring[Math.round(v * (tailoring.length - 1))];
    return [Math.sin(2 * Math.PI * u) * width, y, Math.cos(2 * Math.PI * u) * depth];
  }, coat, "cloth", body);
  g.box([0, 1.3, 0.194], [captain ? 0.31 : 0.14, 0.45, 0.035], "#dac7a1", "cloth", body);
  const sash = g.cyl(
    [0, 1.04, 0],
    0.125,
    0.59,
    0.57,
    id === "shadow" ? "#865a87" : "#843e35",
    "cloth",
    body,
  );
  sash.scaling.z = 0.70;
  g.box([0, 1.045, 0.196], [captain ? 0.16 : 0.112, captain ? 0.12 : 0.081, 0.031], gold, "brass", body);
  if (captain) {
    // Contrasting coat facings and brass buttons add the reference's long-coat silhouette.
    for (const side of [-1, 1]) {
      const facing = g.box([side * 0.132, 1.365, 0.178], [0.085, 0.35, 0.034], "#d5c4a4", "cloth", body);
      facing.rotation.z = side * -0.17;
      g.box([side * 0.281, 1.39, 0.005], [0.045, 0.22, 0.24], "#d5c4a4", "cloth", body);
      for (let j = 0; j < 3; j++)
        g.ball([side * 0.19, 1.39 - j * 0.12, 0.184], [0.034, 0.034, 0.026], gold, "brass", body, 8);
    }
    for (const side of [-1, 1]) {
      const tail = g.box([side * 0.145, 0.81, -0.09], [0.235, 0.51, 0.07], coat, "cloth", body);
      tail.rotation.z = side * -0.07;
      g.box([side * 0.145, 0.81, -0.052], [0.022, 0.47, 0.014], "#d5c4a4", "cloth", body);
    }
    const baldricBack = g.box([0.16, 1.23, -0.19], [0.085, 0.76, 0.035], "#4b3829", "wood", body);
    baldricBack.rotation.z = -0.36;
    g.beam([-0.24, 0.91, -0.23], [0.31, 1.58, -0.23], 0.048, "#392c25", "wood", body);
    g.beam([-0.27, 0.88, -0.23], [-0.19, 0.98, -0.23], 0.06, gold, "brass", body);
    g.beam([0.28, 1.53, -0.23], [0.4, 1.65, -0.23], 0.028, "#45372c", "wood", body);
    g.beam([0.33, 1.48, -0.2], [0.37, 1.57, -0.2], 0.022, gold, "brass", body);
  }
  const baldric = g.grid("stitched shoulder belt", 2, 10, (u, v) => [
    -0.22 + v * 0.41 + u * 0.066, 1.48 - v * 0.49,
    -0.149 - Math.sin(v * Math.PI) * 0.045,
  ], "#674a32", "wood", body);
  baldric.receiveShadows = true;
  for (const s of [-1, 1]) {
    const lap = g.box(
      [s * 0.105, 1.4, 0.17],
      [0.075, 0.31, 0.05],
      gold,
      "cloth",
      body,
    );
    lap.rotation.z = -s * 0.26;
    for (let i = 0; i < 3; i++)
      b([s * 0.16, 1.12 + i * 0.09, 0.18], [0.036, 0.036, 0.026], gold);
  }
  const arms = [-1, 1].map((s) => {
    const arm = g.group("shoulder", [s * 0.275, 1.49, 0], body);
    const elbow = g.group("elbow", [0, -0.285, 0], arm);
    const wrist = g.group("wrist", [0, -0.244, 0], elbow);
    g.ball([0, -0.103, 0], [0.187, 0.366, 0.202], coat, "cloth", arm);
    g.cyl([0, -0.108, 0], 0.24, 0.104, 0.147, skin, "flat", elbow);
    g.cyl([0, -0.03, 0], 0.105, 0.157, 0.172, "#ddc9a7", "cloth", elbow);
    g.ball([0, -0.041, 0], [0.082, 0.134, 0.119], skin, "flat", wrist);
    for (let f = 0; f < 4; f++) {
      const finger = g.ball([-s * 0.009, -0.106, -0.038 + f * 0.026],
        [0.038, 0.075 + 0.017 * Math.sin(f), 0.032], skin, "flat", wrist, 6);
      finger.rotation.z = -s * 0.24;
    }
    g.ball([-s * 0.039, -0.053, 0.051], [0.049, 0.078, 0.045], skin, "flat", wrist);
    if (id === "navigator" || id === "queen")
      g.ball([0, 0.015, 0], [0.26, 0.11, 0.31], gold, "brass", arm);
    return { arm, elbow, wrist };
  });
  const beforeHead = new Set(body.getChildMeshes(true));
  g.cyl([0, 1.61, 0], 0.2, 0.185, 0.2, skin, "flat", body);
  const faceProfile = [
    [1.614, 0.066, 0.089, 0.055], [1.661, 0.127, 0.141, 0.027],
    [1.738, 0.172, 0.159, 0.012], [1.837, 0.198, 0.178, 0.008],
    [1.925, 0.197, 0.181, 0.003], [2.003, 0.174, 0.164, -0.008],
    [2.07, 0.071, 0.091, -0.018],
  ];
  g.grid("cheekbones and jaw", 24, faceProfile.length - 1, (u, v) => {
    const [y, wide, deep, center] = faceProfile[Math.round(v * (faceProfile.length - 1))];
    const angle = u * 2 * Math.PI;
    return [Math.sin(angle) * wide, y, Math.cos(angle) * deep + center];
  }, skin, "flat", body);
  b([0, 1.99, -0.044], [0.45, 0.34, 0.41], "#3c2b27");
  b([0, 1.89, -0.123], [0.39, 0.40, 0.255], "#46352c");
  if (id !== "shadow") {
    b([0, 1.73, -0.197], [0.17, 0.23, 0.155], "#49372d");
    g.cyl([0, 1.744, -0.197], 0.049, 0.144, 0.149, "#aa834c", "cloth", body);
  }
  for (const s of [-1, 1]) {
    b([s * 0.208, 1.85, 0], [0.08, 0.115, 0.075], skin);
    const brow = g.box(
      [s * 0.090, 1.925, 0.165],
      [0.083, 0.017, 0.020],
      "#392a27",
      "flat",
      body,
    );
    brow.rotation.z = s * 0.09;
  }
  b([0, 1.861, 0.178], [0.051, 0.121, 0.061], skin);
  b([0, 1.82, 0.203], [0.069, 0.052, 0.062], skin);
  g.box([0, 1.756, 0.166], [0.11, 0.021, 0.017], "#794a37", "flat", body);
  if (id === "captain" || id === "hunter") {
    b([0, 1.713, 0.09], [0.31, 0.17, 0.25], "#48382c");
  }
  if (id === "queen" || id === "shadow") {
    for (const s of [-1, 1]) {
      b([s * 0.173, 1.69, -0.06], [0.13, 0.39, 0.16], "#332b29");
      g.ring([s * 0.222, 1.79, 0], 0.078, 0.018, gold, body).rotation.x =
        Math.PI / 2;
    }
  }
  if (id === "shadow") {
    b([0, 1.99, -0.048], [0.542, 0.425, 0.48], coat);
    g.cyl([0, 1.68, 0], 0.125, 0.32, 0.36, "#4c3a58", "cloth", body);
  } else if (id === "queen") {
    g.cyl([0, 2.106, 0], 0.12, 0.415, 0.442, gold, "brass", body);
    for (let i = 0; i < 7; i++) {
      const a = i * 0.898;
      g.cyl(
        [Math.cos(a) * 0.2, 2.2, Math.sin(a) * 0.2],
        0.125,
        0.092,
        0,
        gold,
        "brass",
        body,
        4,
      );
    }
  } else {
    const hat =
      id === "hunter" ? "#875c35" : id === "navigator" ? "#263c50" : "#3c3330";
    g.ball([0, 2.105, 0], [0.49, 0.28, 0.42], hat, "cloth", body);
    const brim = (u: number, v: number): V => {
      const a = u * 2 * Math.PI,
        r = 0.19 + v * (0.185 + 0.041 * Math.cos(3 * a));
      return [
        Math.sin(a) * r,
        2.048 +
          v * v * (id === "hunter" ? 0.018 : 0.09 + 0.085 * Math.cos(3 * a)),
        Math.cos(a) * r * 0.91,
      ];
    };
    g.grid("rolled hat", 36, 3, brim, hat, "cloth", body);
    const cord = Array.from({ length: 25 }, (_, i) => brim(i / 24, 1));
    for (let i = 0; i < 24; i++)
      g.beam(cord[i], cord[i + 1], 0.009, gold, "flat", body, 5);
    if (id === "captain") {
      const plume = b([-0.255, 2.24, -0.025], [0.09, 0.31, 0.067], "#d6c8a8");
      plume.rotation.z = 0.43;
    }
  }
  if (id === "hunter") {
    const strap = g.box(
      [0, 1.29, 0.217],
      [0.086, 0.6, 0.037],
      "#624632",
      "wood",
      body,
    );
    strap.rotation.z = -0.52;
    g.box([0.25, 0.96, 0.1], [0.21, 0.22, 0.17], "#76583a", "wood", body);
  }
  // Layered tailoring, buckles, eyes and loose hair keep the five silhouettes readable.
  for (const side of [-1, 1]) {
    const collar = g.box(
      [side * 0.1, 1.56, 0.145],
      [0.14, 0.13, 0.074],
      "#d4c2a3",
      "cloth",
      body,
    );
    collar.rotation.z = side * 0.54;
    b([side * 0.086, 1.888, 0.166], [0.072, 0.037, 0.023], "#ddcfb9");
    b([side * 0.085, 1.888, 0.177], [0.029, 0.032, 0.013], "#372d27");
    b([side * 0.085 - 0.006, 1.895, 0.185], [0.008, 0.008, 0.004], "#ede7ce");
    const tail = g.grid(
      "split coat tail",
      4,
      5,
      (u, v) => [
        side * (0.035 + 0.22 * u + 0.06 * v),
        0.95 - 0.34 * v + 0.07 * u,
        -0.115 - 0.12 * Math.sin(u * Math.PI) - 0.08 * v,
      ],
      coat,
      "cloth",
      body,
    );
    tail.rotation.x = 0.035;
    for (let j = 0; j < 3; j++) {
      const a = side * (0.85 + j * 0.48);
      b(
        [Math.sin(a) * 0.182, 1.865 - j * 0.015, -0.1 - Math.cos(a) * 0.07],
        [0.1, 0.22, 0.12],
        id === "navigator" ? "#57463a" : "#392b28",
      );
    }
  }
  b([0, 1.767, 0.177], [0.097, 0.018, 0.022], "#804a39");
  g.beam(
    [-0.22, 1.015, 0.205],
    [0.19, 1.066, 0.213],
    0.029,
    "#594331",
    "wood",
    body,
  );
  for (let i = 0; i < 3; i++)
    g.ball(
      [-0.23 - i * 0.018, 0.95 - i * 0.054, 0.14],
      [0.109, 0.135, 0.091],
      id === "shadow" ? "#775979" : "#9a4c43",
      "cloth",
      body,
    );
  const head = g.group("head", [0, 1.61, 0], body);
  for (const mesh of body.getChildMeshes(true)) {
    if (beforeHead.has(mesh)) continue;
    mesh.computeWorldMatrix(true);
    if (mesh.getBoundingInfo().boundingBox.centerWorld.y > 1.64) mesh.setParent(head);
  }
  for (const part of [...legs.flatMap(l => [l.ankle, l.knee, l.hip]),
      ...arms.flatMap(a => [a.wrist, a.elbow, a.arm]), head, body]) {
    const meshes = part.getChildMeshes(true);
    const save = part.parent;
    part.parent = null;
    const old = part.position.clone(),
      rz = part.rotation.z;
    part.position.setAll(0);
    part.rotation.z = 0;
    const added = g.batch(meshes as Mesh[]);
    for (const m of added) {
      m.unfreezeWorldMatrix();
      m.parent = part;
      m.metadata = { actor: true };
    }
    part.position.copyFrom(old);
    part.rotation.z = rz;
    part.parent = save;
  }
  head.scaling.set(0.76, 0.83, 0.79);
  let phase = 0, breath = 0, stride = 0;
  return {
    root,
    animate(dt: number, speed: number, jump = false, cheer = false, turn = 0) {
      breath += dt;
      stride += (Math.min(1, speed / 3.1) - stride) * (1 - Math.exp(-12 * dt));
      const run = Math.max(0, Math.min(1, (speed - 3) / 2.4));
      phase += dt * (4 + Math.min(5.4, speed) * 1.55);
      const swing = Math.sin(phase) * stride;
      for (let i = 0; i < 2; i++) {
        const side = i * 2 - 1, step = swing * side;
        const { hip, knee, ankle } = legs[i];
        // A supporting foot travels aft until toe-off. The other boot lifts,
        // swings through, and settles heel first. Solve the two leg joints.
        const cycle = (phase / (2 * Math.PI) + i * 0.5) % 1;
        const swingTime = Math.max(0, (cycle - 0.5) * 2);
        const reach = stride * (0.29 + run * 0.095);
        const forward = cycle < 0.5 ? reach * (1 - 4 * cycle)
          : -reach * Math.cos(swingTime * Math.PI);
        const rise = Math.sin(swingTime * Math.PI) ** 1.6 * stride * (0.15 + run * 0.12);
        hip.position.y = 0.907 - stride * (0.077 + run * 0.04 + 0.025 * Math.cos(cycle * Math.PI * 4));
        const down = hip.position.y - 0.08 - rise;
        const bend = 2 * Math.acos(Math.min(1, Math.hypot(down, forward) / 0.829));
        hip.rotation.x = jump ? -0.38 + side * 0.22 : -Math.atan2(forward, down) - bend / 2;
        knee.rotation.x = jump ? 0.72 : bend;
        ankle.rotation.x = -hip.rotation.x - knee.rotation.x + stride * Math.sin(swingTime * 2 * Math.PI) * 0.24;
        const { arm, elbow, wrist } = arms[i];
        arm.rotation.x = forward * (1.56 + run * 0.3) + 0.075 + 0.036 * Math.sin(breath * 1.9 + i);
        arm.rotation.z = side * (cheer ? 2.45 : jump ? 0.57 : 0.12 + 0.032 * Math.cos(phase) * stride);
        elbow.rotation.x = -0.22 - run * 0.7 - Math.max(0, -step) * 0.27;
        wrist.rotation.z = side * (0.08 + step * 0.10);
      }
      body.position.y = Math.sin(breath * 1.8) * 0.007 - stride * (0.015 + 0.02 * Math.cos(phase * 2));
      body.rotation.y = swing * 0.12 + turn * 0.09;
      body.rotation.z = swing * 0.018 - turn * 0.035;
      body.rotation.x = run * 0.055;
      head.rotation.y = -body.rotation.y * 0.65 + 0.045 * Math.sin(breath * 0.82) * (1 - stride);
    },
    work(time: number, role: "helm" | "chart") {
      const steer = Math.sin(time * 0.66) * 0.28;
      body.rotation.y = steer * 0.15;
      body.position.y = Math.sin(time * 1.3) * 0.008;
      head.rotation.x = role === "chart" ? 0.34 + 0.10 * Math.sin(time * 0.8) : 0.02;
      head.rotation.y = Math.sin(time * 0.62) * 0.14;
      for (let i = 0; i < 2; i++) {
        const side = i * 2 - 1;
        const { arm, elbow, wrist } = arms[i];
        arm.rotation.z = side * (role === "helm" ? 0.56 : 0.18);
        arm.rotation.x = role === "helm" ? -0.76 - side * steer : -0.39 - (i ? 0.32 * Math.sin(time * 0.9) : 0);
        elbow.rotation.x = role === "helm" ? -0.86 : -0.73;
        wrist.rotation.y = side * 0.38;
      }
    },
  };
}
