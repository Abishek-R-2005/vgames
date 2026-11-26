import {
  Scene,
  Vector3,
  Color3,
  StandardMaterial,
  Texture,
  Mesh,
  MeshBuilder,
  TransformNode,
  VertexData,
  Quaternion,
} from "./babylon";
export type V = [number, number, number];
export function rng(seed: number) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 4294967296;
  };
}
export class Atelier {
  mats = new Map<string, StandardMaterial>();
  textures = new Map<string, Texture>();
  constructor(public scene: Scene) {}
  group(name: string, p: V = [0, 0, 0], parent?: TransformNode) {
    const n = new TransformNode(name, this.scene);
    n.position.set(...p);
    if (parent) n.parent = parent;
    return n;
  }
  mat(hex: string, finish = "flat") {
    const key = hex + finish;
    if (this.mats.has(key)) return this.mats.get(key)!;
    const m = new StandardMaterial(key, this.scene);
    this.mats.set(key, m);
    m.diffuseColor = Color3.FromHexString(hex);
    m.specularColor =
      finish === "brass"
        ? new Color3(0.55, 0.37, 0.16)
        : new Color3(0.065, 0.07, 0.07);
    m.specularPower = finish === "brass" ? 64 : 18;
    if (finish === "glow") {
      m.emissiveColor = Color3.FromHexString(hex).scale(0.78);
    }
    if (["wood", "cloth", "rock", "sand"].includes(finish)) {
      let tile = this.textures.get(finish);
      if (!tile) {
        tile = new Texture("/assets/" + finish + ".webp", this.scene);
        tile.wrapU = tile.wrapV = Texture.WRAP_ADDRESSMODE;
        tile.anisotropicFilteringLevel = 4;
        this.textures.set(finish, tile);
      }
      m.diffuseTexture = tile;
    }
    return m;
  }
  place(mesh: Mesh, p: V, mat: StandardMaterial, parent?: TransformNode) {
    mesh.position.set(...p);
    mesh.material = mat;
    if (parent) mesh.parent = parent;
    mesh.isPickable = false;
    mesh.receiveShadows = true;
    return mesh;
  }
  box(p: V, size: V, color: string, finish = "flat", parent?: TransformNode) {
    return this.place(
      MeshBuilder.CreateBox(
        "plank",
        { width: size[0], height: size[1], depth: size[2] },
        this.scene,
      ),
      p,
      this.mat(color, finish),
      parent,
    );
  }
  ball(
    p: V,
    size: V,
    color: string,
    finish = "flat",
    parent?: TransformNode,
    segments = 10,
  ) {
    const m = MeshBuilder.CreateSphere(
      "turned",
      { diameter: 1, segments },
      this.scene,
    );
    m.scaling.set(...size);
    return this.place(m, p, this.mat(color, finish), parent);
  }
  cyl(
    p: V,
    height: number,
    bottom: number,
    top: number,
    color: string,
    finish = "flat",
    parent?: TransformNode,
    n = 14,
  ) {
    return this.place(
      MeshBuilder.CreateCylinder(
        "turned",
        { height, diameterTop: top, diameterBottom: bottom, tessellation: n },
        this.scene,
      ),
      p,
      this.mat(color, finish),
      parent,
    );
  }
  ring(p: V, d: number, th: number, color: string, parent?: TransformNode) {
    return this.place(
      MeshBuilder.CreateTorus(
        "hoop",
        { diameter: d, thickness: th, tessellation: 20 },
        this.scene,
      ),
      p,
      this.mat(color, "brass"),
      parent,
    );
  }
  beam(
    a: V,
    b: V,
    r: number,
    color: string,
    finish = "flat",
    parent?: TransformNode,
    n = 8,
  ) {
    const av = Vector3.FromArray(a),
      bv = Vector3.FromArray(b),
      diff = bv.subtract(av),
      m = this.cyl(
        av.add(bv).scale(0.5).asArray() as V,
        diff.length(),
        r * 2,
        r * 2,
        color,
        finish,
        parent,
        n,
      );
    m.rotationQuaternion = Quaternion.FromUnitVectorsToRef(
      Vector3.Up(),
      diff.normalize(),
      new Quaternion(),
    );
    return m;
  }
  surface(
    name: string,
    points: V[],
    indices: number[],
    color: string,
    finish = "flat",
    parent?: TransformNode,
  ) {
    const m = new Mesh(name, this.scene),
      v = new VertexData(),
      pos = points.flat(),
      norm: number[] = [];
    VertexData.ComputeNormals(pos, indices, norm);
    v.positions = pos;
    v.indices = indices;
    v.normals = norm;
    v.uvs = points.flatMap(([x, y, z]) => [x * 0.5, (y + z) * 0.4]);
    v.applyToMesh(m);
    this.place(m, [0, 0, 0], this.mat(color, finish), parent);
    (m.material as StandardMaterial).backFaceCulling = false;
    (m.material as StandardMaterial).twoSidedLighting = true;
    return m;
  }
  grid(
    name: string,
    cols: number,
    rows: number,
    fn: (u: number, v: number) => V,
    color: string,
    finish = "flat",
    parent?: TransformNode,
  ) {
    const pts: V[] = [],
      idx: number[] = [];
    for (let j = 0; j <= rows; j++)
      for (let i = 0; i <= cols; i++) {
        pts.push(fn(i / cols, j / rows));
        if (i && j) {
          const a = j * (cols + 1) + i;
          idx.push(a - cols - 2, a - 1, a, a - cols - 2, a, a - cols - 1);
        }
      }
    return this.surface(name, pts, idx, color, finish, parent);
  }
  rock(p: V, size: V, color: string, seed: number, parent?: TransformNode) {
    const random = rng(seed),
      pts: V[] = [],
      ix: number[] = [];
    const n = 8;
    for (let j = 0; j < 4; j++)
      for (let i = 0; i < n; i++) {
        const a = (i * 2 * Math.PI) / n + j * 0.12,
          r = [0.72, 1, 0.76, 0.28][j] * (0.8 + random() * 0.35);
        pts.push([
          Math.cos(a) * r * size[0],
          (j / 3 + random() * 0.1) * size[1],
          Math.sin(a) * r * size[2],
        ]);
        if (j) {
          const k = j * n + i,
            l = j * n + ((i + 1) % n);
          ix.push(k, l, k - n, l, l - n, k - n);
        }
      }
    pts.push([0, size[1] * 1.07, 0]);
    for (let i = 0; i < n; i++)
      ix.push(n * 3 + i, n * 4, n * 3 + ((i + 1) % n));
    const m = this.surface("weathered stone", pts, ix, color, "rock", parent);
    m.position.set(...p);
    m.flipFaces(true);
    return m;
  }
  batch(meshes: Mesh[]) {
    const created: Mesh[] = [];
    const groups = new Map<unknown, Mesh[]>();
    for (const m of meshes) {
      if (!m.material || m.metadata?.keep) continue;
      m.computeWorldMatrix(true);
      let g = groups.get(m.material) || [];
      g.push(m);
      groups.set(m.material, g);
    }
    for (const group of groups.values()) {
      if (group.length < 2) continue;
      const merged = Mesh.MergeMeshes(
        group,
        true,
        true,
        undefined,
        false,
        false,
      );
      if (merged) {
        merged.isPickable = false;
        merged.receiveShadows = true;
        merged.freezeWorldMatrix();
        created.push(merged);
      }
    }
    return created;
  }
}
