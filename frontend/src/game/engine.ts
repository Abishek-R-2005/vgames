import {
  Engine,
  Scene,
  FreeCamera,
  HemisphericLight,
  DirectionalLight,
  Vector3,
  Color3,
  Color4,
  ShadowGenerator,
  Mesh,
  PointLight,
  TransformNode,
} from "./babylon";
import { Atelier } from "./geometry";
import { pirate } from "./pirate";
import { World, Site } from "./world";
import { passingCoast, ship } from "./ship";
import { island, cave } from "./shores";
import { seascape } from "./sea";
import { settings, State, Pirate } from "../services";
import { audio } from "../audio";
export type Frame = {
  near?: Site;
  heading: number;
  x: number;
  z: number;
  y: number;
  fps: number;
  distance: number;
  cameraDistance: number;
  horizontalDistance: number;
  cameraLocal: Vector3;
  pitch: number;
  facing: number;
};
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
export class Voyage {
  engine: Engine;
  scene: Scene;
  camera: FreeCamera;
  g: Atelier;
  actor: ReturnType<typeof pirate>;
  world: World;
  shadow?: ShadowGenerator;
  aboard: boolean;
  keys = new Set<string>();
  paused = false;
  yaw = 0;
  pitch = 0.38;
  zoom = 6.1;
  vy = 0;
  grounded = true;
  heading = 0;
  time = 0;
  pace = 0;
  near?: Site;
  private boom = 6.1;
  private lift = 0;
  private targetYaw = 0;
  private targetPitch = this.pitch;
  private follow = Vector3.Zero();
  private cameraLocal = Vector3.Zero();
  private shoulder = 0;
  private avatarMeshes: ReturnType<TransformNode["getChildMeshes"]>;
  private vessel?: TransformNode;
  private sail?: (time: number) => void;
  private coast?: (distance: number) => void;
  private motion = matchMedia("(prefers-reduced-motion: reduce)");
  frame?: Frame;
  cinematic = false;
  private sky?: (time: number, eye: Vector3) => void;
  private timer = 0;
  private foot = 0;
  private signal = new AbortController();
  private selection = 0;
  constructor(
    public canvas: HTMLCanvasElement,
    round: number,
    id: Pirate,
    onFrame: (frame: Frame) => void,
    public onAction: (name: string) => void,
  ) {
    this.aboard = round > 0;
    this.engine = new Engine(canvas, true, {
      stencil: true,
      preserveDrawingBuffer: false,
      powerPreference: "high-performance",
    });
    this.scene = new Scene(this.engine);
    this.scene.skipPointerMovePicking = true;
    this.scene.clearColor =
      round === 3
        ? new Color4(0.1, 0.12, 0.15, 1)
        : new Color4(0.09, 0.15, 0.16, 1);
    this.scene.ambientColor =
      round === 3 ? new Color3(0.31, 0.26, 0.25) : new Color3(0.28, 0.27, 0.23);
    this.g = new Atelier(this.scene);
    this.camera = new FreeCamera(
      "third person",
      new Vector3(0, 3, -5),
      this.scene,
    );
    this.camera.minZ = 0.06;
    this.camera.maxZ = 250;
    this.camera.fov = 0.9;
    const ambient = new HemisphericLight(
      "skylight",
      new Vector3(0.25, 1, 0.1),
      this.scene,
    );
    ambient.intensity = round === 3 ? 0.88 : 0.98;
    ambient.groundColor = Color3.FromHexString(
      round === 3 ? "#393e50" : "#70685b",
    );
    ambient.diffuse = Color3.FromHexString(round === 3 ? "#a6b7ce" : "#fff0d6");
    const light = new DirectionalLight(
      "sun",
      new Vector3(0.55, -1, -0.48),
      this.scene,
    );
    light.position.set(-12, 21, 16);
    light.diffuse = Color3.FromHexString("#ffe2ac");
    light.intensity = round === 3 ? 0.91 : 1.28;
    light.shadowMinZ = 0.1;
    light.shadowMaxZ = 85;
    if (round === 3) {
      for (const [x, z] of [
        [-4.9, -8],
        [4.9, 0.5],
        [-4.9, 9.4],
        [0.5, 11.8],
      ]) {
        const torch = new PointLight(
          "torchlight",
          new Vector3(x, 2.6, z),
          this.scene,
        );
        torch.diffuse = Color3.FromHexString("#ffb562");
        torch.range = 9.5;
        torch.intensity = 1.45;
      }
    }
    this.world = new World(this.g, round);
    if (round) {
      if (round < 3) this.sky = seascape(this.scene, round);
      this.scene.fogMode = Scene.FOGMODE_EXP2;
      this.scene.fogDensity = round === 3 ? 0.033 : 0.011;
      this.scene.fogColor = Color3.FromHexString(
        round === 3 ? "#252a31" : "#b3b9a9",
      );
      if (round === 1) this.coast = passingCoast(this.g);
      const existing = new Set(this.scene.rootNodes);
      const start = this.scene.meshes.length;
      if (round === 1) this.sail = ship(this.world);
      else if (round === 2) island(this.world);
      else cave(this.world);
      const geo = this.scene.meshes
        .slice(start)
        .filter((m) => !this.world.dynamic.has(m as Mesh)) as Mesh[];
      this.g.batch(geo);
      if (round === 1) {
        const onDeck = this.scene.rootNodes.filter(n => !existing.has(n));
        this.vessel = this.g.group("sailing hull");
        for (const n of onDeck) {
          if (n instanceof TransformNode) n.unfreezeWorldMatrix();
          n.parent = this.vessel;
        }
      }
    } else {
      this.g.cyl(
        [0, -0.11, 0],
        0.22,
        2.28,
        2.32,
        "#62523a",
        "wood",
        undefined,
        48,
      );
      this.g.ring([0, 0.008, 0], 2.1, 0.021, "#b99a63");
    }
    this.actor = pirate(this.g, id);
    this.avatarMeshes = this.actor.root.getChildMeshes();
    if (this.vessel) this.actor.root.parent = this.vessel;
    const z = round === 2 || round === 3 ? -10 : 0;
    this.actor.root.position.set(0, this.world.surface(0, z, 0), z);
    this.follow.copyFrom(this.actor.root.position);
    this.follow.y += 1.36;
    if (round === 0) this.yaw = this.targetYaw = Math.PI;
    this.shadow = new ShadowGenerator(1024, light);
    this.shadow.usePercentageCloserFiltering = true;
    this.shadow.bias = 0.002;
    this.shadow.normalBias = 0.026;
    for (const m of this.scene.meshes) {
      if (m.name !== "horizon" && m.name !== "open sea")
        this.shadow.addShadowCaster(m as Mesh, false);
    }
    this.apply();
    this.input();
    let last = performance.now();
    this.engine.runRenderLoop(() => {
      const now = performance.now(),
        dt = Math.min(0.065, (now - last) / 1000);
      last = now;
      this.time += dt;
      const lookBlend = 1 - Math.exp(-23 * dt);
      this.yaw += (this.targetYaw - this.yaw) * lookBlend;
      this.pitch += (this.targetPitch - this.pitch) * lookBlend;
      if (!this.aboard) {
        this.actor.animate(dt, 0);
        this.actor.root.rotation.y =
          0.16 * Math.sin(this.time * 1.24) +
          this.selection * Math.exp(-this.time * 2);
        this.camera.position.set(
          Math.sin(this.yaw) * 3.8,
          1.35 + this.pitch * 0.8,
          -Math.cos(this.yaw) * 3.8,
        );
        this.camera.setTarget(new Vector3(0, 1.1, 0));
      } else {
        if (this.vessel) {
          const t = this.time, amplitude = this.motion.matches ? 0 : 1;
          this.vessel.position.y = amplitude * 0.09 * Math.sin(t * 0.81);
          this.vessel.rotation.set(amplitude * 0.009 * Math.cos(t * 0.81), 0,
            amplitude * 0.018 * Math.sin(t * 0.66));
          this.vessel.computeWorldMatrix(true);
          this.coast?.(t * 1.25);
          this.sail?.(t);
        }
        this.update(dt);
        this.world.tick(this.time, dt);
        this.sky?.(this.time, this.camera.position);
        this.timer += dt;
        if (this.timer > 0.085) {
          this.timer = 0;
          const p = this.actor.root.position;
          this.frame = {
            near: this.near,
            heading: this.yaw,
            x: p.x,
            z: p.z,
            y: p.y,
            fps: this.engine.getFps(),
            distance: this.zoom,
            cameraDistance: this.boom,
            horizontalDistance: this.boom * Math.cos(this.pitch + this.lift),
            cameraLocal: this.cameraLocal,
            pitch: this.pitch,
            facing: this.actor.root.rotation.y,
          };
          onFrame(this.frame);
        }
      }
      this.scene.render();
    });
    window.addEventListener("resize", () => this.engine.resize(), {
      signal: this.signal.signal,
    });
  }

  /** The sea has its own small shader. Wait for the lit foreground and a camera frame too. */
  waitForFirstFrame(): Promise<void> {
    const signal = this.signal.signal;
    return new Promise<void>((resolve, reject) => {
      let finished = false;
      let visibleSeconds = 0;
      const finish = (error?: Error) => {
        if (finished) return;
        finished = true;
        window.clearInterval(timer);
        signal.removeEventListener("abort", cancel);
        if (error) reject(error);
        else resolve();
      };
      const cancel = () =>
        finish(new DOMException("Scene closed", "AbortError"));
      const timer = window.setInterval(() => {
        if (document.hidden) return;
        if (++visibleSeconds >= 45) {
          finish(
            new Error(
              "The browser could not finish drawing the scene. Reload to try again. Your crew’s progress is saved.",
            ),
          );
        }
      }, 1000);
      signal.addEventListener("abort", cancel, { once: true });
      if (signal.aborted) return cancel();
      this.scene.executeWhenReady(() => {
        if (finished) return;
        this.engine.resize();
        this.scene.onAfterRenderObservable.addOnce(() => finish());
      }, true);
    });
  }
  changePirate(id: Pirate) {
    this.actor.root.dispose();
    this.actor = pirate(this.g, id);
    this.avatarMeshes = this.actor.root.getChildMeshes();
    this.time = 0;
    this.selection = 0.62;
    for (const m of this.actor.root.getChildMeshes())
      this.shadow?.addShadowCaster(m as Mesh, false);
  }
  apply() {
    const n =
      settings.quality === "High"
        ? 1
        : settings.quality === "Medium"
          ? 1.15
          : 1.55;
    this.engine.setHardwareScalingLevel(n / clamp(settings.scale, 0.6, 1.25));
    this.scene.shadowsEnabled = settings.quality !== "Low";
    if (this.shadow)
      this.shadow.filteringQuality = settings.quality === "High" ? 0 : 2;
    this.engine.resize();
  }
  lock() {
    if (!this.aboard || this.paused) return;
    try {
      const promise = this.canvas.requestPointerLock?.();
      promise?.catch(() => {});
    } catch {}
  }
  setPaused(value: boolean) {
    this.paused = value;
    this.keys.clear();
    if (value && document.pointerLockElement) document.exitPointerLock();
  }
  input() {
    const opt = { signal: this.signal.signal };
    window.addEventListener("blur", () => this.keys.clear(), opt);
    window.addEventListener(
      "keydown",
      (e) => {
        if (
          !this.aboard ||
          this.paused ||
          this.cinematic ||
          e.target instanceof HTMLInputElement
        )
          return;
        const action = Object.keys(settings.bindings).find(
          (k) => settings.bindings[k] === e.code,
        );
        if (!action) return;
        e.preventDefault();
        this.keys.add(e.code);
        if (!e.repeat) {
          if (action === "jump" && this.grounded) {
            this.vy = 5.1;
            this.grounded = false;
          }
          if (
            ["interact", "inventory", "journal", "map", "pause"].includes(
              action,
            )
          )
            this.onAction(action);
        }
      },
      opt,
    );
    window.addEventListener("keyup", (e) => this.keys.delete(e.code), opt);
    const orbit = (dx: number, dy: number) => {
      if (this.paused || this.cinematic) return;
      this.targetYaw += (this.aboard ? 1 : -1) * dx * 0.003 * settings.sensitivity;
      this.targetPitch = clamp(this.targetPitch + dy * 0.0025 * settings.sensitivity *
        (settings.invert ? -1 : 1), -0.45, 1.1);
    };
    let drag: { id: number; x: number; y: number; travel: number } | undefined;
    const cancelDrag = () => { drag = undefined; };
    this.canvas.addEventListener("pointerdown", (e) => {
      if (!e.isPrimary || e.button !== 0 || this.paused || this.cinematic ||
          document.pointerLockElement === this.canvas) return;
      this.canvas.focus();
      this.canvas.setPointerCapture(e.pointerId);
      drag = { id: e.pointerId, x: e.clientX, y: e.clientY, travel: 0 };
    }, opt);
    this.canvas.addEventListener("pointermove", (e) => {
      if (!drag || drag.id !== e.pointerId) return;
      const dx = e.clientX - drag.x, dy = e.clientY - drag.y;
      drag.x = e.clientX;
      drag.y = e.clientY;
      drag.travel += Math.hypot(dx, dy);
      orbit(dx, dy);
    }, opt);
    this.canvas.addEventListener("pointerup", (e) => {
      if (drag?.id !== e.pointerId) return;
      const click = drag.travel < 4 && e.pointerType === "mouse";
      cancelDrag();
      if (click) this.lock();
    }, opt);
    this.canvas.addEventListener("lostpointercapture", cancelDrag, opt);
    this.canvas.addEventListener("pointercancel", cancelDrag, opt);
    window.addEventListener("blur", cancelDrag, opt);
    document.addEventListener("mousemove", (e) => {
      if (document.pointerLockElement === this.canvas) orbit(e.movementX, e.movementY);
    }, opt);
    this.canvas.addEventListener(
      "wheel",
      (e) => {
        e.preventDefault();
        if (!this.paused)
          this.zoom = clamp(
            this.zoom + Math.sign(e.deltaY) * 0.43 * settings.zoom,
            2.1,
            8,
          );
      },
      { ...opt, passive: false },
    );
  }
  legal(x: number, z: number, y: number) {
    if (!this.world.inside(x, z)) return false;
    const h = this.world.surface(x, z, y);
    if (h - y > 0.36) return false;
    return !this.world.blocks.some(
      (b) =>
        Math.abs(x - b.x) < b.w + 0.235 &&
        Math.abs(z - b.z) < b.d + 0.235 &&
        y + 1.74 > b.lo + 0.03 &&
        y < b.hi - 0.2,
    );
  }
  private update(dt: number) {
    const p = this.actor.root.position,
      k = (key: string) => Number(this.keys.has(settings.bindings[key]));
    let f = k("forward") - k("back"),
      s = k("right") - k("left");
    if (this.paused || this.cinematic) f = s = 0;
    const norm = Math.hypot(f, s),
      speed = k("run") ? 5.4 : 3.1;
    this.pace += (Number(norm > 0) * speed - this.pace) * Math.min(1, dt * 13);
    const oldX = p.x, oldZ = p.z;
    let turn = 0;
    if (norm) {
      const dx = (Math.sin(this.yaw) * f + Math.cos(this.yaw) * s) / norm,
        dz = (Math.cos(this.yaw) * f - Math.sin(this.yaw) * s) / norm;
      const x = p.x + dx * this.pace * dt,
        z = p.z + dz * this.pace * dt;
      if (this.legal(x, p.z, p.y)) p.x = x;
      if (this.legal(p.x, z, p.y)) p.z = z;
      this.heading = Math.atan2(dx, dz);
      let diff = this.heading - this.actor.root.rotation.y;
      turn = clamp(Math.atan2(Math.sin(diff), Math.cos(diff)), -1, 1);
      this.actor.root.rotation.y +=
        Math.atan2(Math.sin(diff), Math.cos(diff)) * Math.min(1, dt * 13);
      this.foot += this.pace * dt;
      if (this.foot > 1.06 && this.grounded) {
        this.foot = 0;
        audio.play("step");
      }
    }
    this.vy -= dt * 13.4;
    let floor = this.world.surface(p.x, p.z, p.y);
    for (const b of this.world.blocks) {
      if (
        Math.abs(p.x - b.x) < b.w + 0.14 &&
        Math.abs(p.z - b.z) < b.d + 0.14 &&
        p.y >= b.hi - 0.045
      )
        floor = Math.max(floor, b.hi);
    }
    const next = p.y + this.vy * dt;
    const roof = this.world.blocks.find(
      (b) =>
        Math.abs(p.x - b.x) < b.w + 0.18 &&
        Math.abs(p.z - b.z) < b.d + 0.18 &&
        p.y + 2.1 <= b.lo &&
        next + 2.1 > b.lo,
    );
    if (roof) {
      this.vy = 0;
      p.y = roof.lo - 2.11;
    } else p.y = Math.max(next, floor);
    this.grounded = p.y <= floor + 0.016;
    if (this.grounded) this.vy = 0;
    this.actor.animate(dt, Math.hypot(p.x - oldX, p.z - oldZ) / Math.max(dt, 0.001),
      !this.grounded, this.cinematic, turn);
    if (this.cinematic && this.world.round === 3) {
      const v = this.world.sites.find((s) => s.kind === "vault")!;
      const target = new Vector3(v.x, v.y + 1.1, v.z);
      const desired = target.add(
        new Vector3(3.35 + Math.sin(this.time) * 0.25, 1.22, -3.45),
      );
      this.camera.position = Vector3.Lerp(
        this.camera.position,
        desired,
        Math.min(1, dt * 2.5),
      );
      this.camera.setTarget(target);
      return;
    }
    const torso = p.add(new Vector3(0, 1.36, 0));
    Vector3.LerpToRef(this.follow, torso, 1 - Math.exp(-18 * dt), this.follow);
    const angle =
      this.yaw + (this.cinematic ? 0.48 * Math.sin(this.time * 0.7) : 0);
    const ray = (pitch: number, yaw = angle) => new Vector3(-Math.sin(yaw) * Math.cos(pitch),
      Math.sin(pitch), -Math.cos(yaw) * Math.cos(pitch));
    const aspect = this.engine.getAspectRatio(this.camera);
    // Enclose the near-plane corners so its edges also clear timber on wide displays.
    const radius = Math.max(0.15, this.camera.minZ * Math.tan(0.75) * Math.hypot(aspect, 1) + 0.035);
    const headroom = this.clearance(torso, Vector3.Up(), 2.8, p.y, radius);
    const indoor = clamp((2.65 - headroom) / 1.2, 0, 1);
    const desired = this.zoom - indoor * Math.max(0, this.zoom - 3.15) + (this.cinematic ? 1.25 : 0);
    const tight = clamp((3.15 - this.boom) / 1.75, 0, 1);
    this.shoulder += (Math.max(indoor * 0.38, tight * 0.60) - this.shoulder) * (1 - Math.exp(-9 * dt));
    const aim = this.follow.subtract(torso);
    aim.x += Math.cos(angle) * this.shoulder;
    aim.z -= Math.sin(angle) * this.shoulder;
    aim.y += 0.12 * tight;
    const shift = aim.length();
    const eye = torso.clone();
    if (shift > 0.0001) {
      aim.scaleInPlace(1 / shift);
      eye.addInPlace(aim.scale(this.clearance(torso, aim, shift, p.y, radius)));
    }
    const direct = this.clearance(eye, ray(this.pitch), desired, p.y, radius);
    // Ease just above an outdoor rail when it buys room. Under a ceiling keep
    // the player's chosen pitch and move towards the shoulder instead.
    const rise = clamp(1.12 - this.pitch, 0, 0.38) * (1 - indoor);
    const raised = direct < 3.8 && rise > 0.01
      ? this.clearance(eye, ray(this.pitch + rise), desired, p.y, radius) : direct;
    const lift = rise * clamp((raised - direct - 0.15) / 0.9, 0, 1);
    this.lift += (lift - this.lift) * (1 - Math.exp(-8 * dt));
    const back = ray(this.pitch + this.lift);
    const safe = this.clearance(eye, back, Math.max(desired, this.boom), p.y, radius);
    const lead = clamp(this.targetYaw - this.yaw, -0.20, 0.20);
    const upcoming = Math.abs(lead) > 0.01 ?
      this.clearance(eye, ray(this.pitch + this.lift, angle + lead), desired, p.y, radius) : safe;
    const target = Math.min(desired, safe, upcoming);
    this.boom = Math.min(safe, this.boom + (target - this.boom) * (1 - Math.exp(-(target < this.boom ? 15 : 5) * dt)));
    const fov = 0.99 + clamp(1.55 - aspect, 0, 0.6) * 0.32 + clamp(1 - this.boom / 3.2, 0, 1) * 0.30;
    this.camera.fov += (fov - this.camera.fov) * (1 - Math.exp(-9 * dt));
    const visibility = 0.18 + 0.82 * clamp((this.boom - 0.55) / 1.1, 0, 1);
    for (const mesh of this.avatarMeshes) mesh.visibility = visibility;
    const position = eye.add(back.scale(this.boom));
    this.cameraLocal.copyFrom(position);
    if (this.vessel) {
      const matrix = this.vessel.getWorldMatrix();
      Vector3.TransformCoordinatesToRef(position, matrix, position);
      Vector3.TransformCoordinatesToRef(eye, matrix, eye);
    }
    this.camera.position.copyFrom(position);
    this.camera.setTarget(eye);
    let best = 2.16;
    this.near = undefined;
    for (const site of this.world.sites) {
      if (site.node && !site.node.isEnabled()) continue;
      const delta = Math.abs(site.y - p.y);
      if (delta > 1.36) continue;
      const dist = Math.hypot(site.x - p.x, site.z - p.z) + delta * 0.2;
      if (dist < best) {
        best = dist;
        this.near = site;
      }
    }
  }
  private clearance(eye: Vector3, ray: Vector3, limit: number, floor: number, radius: number) {
    // Sweep the camera along a ray against solids expanded by its radius in ship space.
    for (const b of this.world.cameraBlocks) {
      let near = 0, far = limit;
      for (const axis of ["x", "y", "z"] as const) {
        const lo = axis === "y" ? b.lo : b[axis] - (axis === "x" ? b.w : b.d);
        const hi = axis === "y" ? b.hi : b[axis] + (axis === "x" ? b.w : b.d);
        if (Math.abs(ray[axis]) < 0.00001) {
          if (eye[axis] < lo - radius || eye[axis] > hi + radius) { far = -1; break; }
        } else {
          const a = (lo - radius - eye[axis]) / ray[axis], c = (hi + radius - eye[axis]) / ray[axis];
          near = Math.max(near, Math.min(a, c));
          far = Math.min(far, Math.max(a, c));
          if (far < near) break;
        }
      }
      if (far >= near) limit = Math.min(limit, Math.max(0.001, near - 0.025));
    }
    for (let step = 0.12; step < limit + 0.12; step += 0.12) {
      const l = Math.min(step, limit);
      const x = eye.x + ray.x * l, z = eye.z + ray.z * l;
      if ((this.world.round === 3 && !this.world.inside(x, z)) ||
          eye.y + ray.y * l < this.world.surface(x, z, floor) + radius) return Math.max(0.001, l - 0.12);
    }
    return limit;
  }
  sync(state: State) {
    for (const site of this.world.sites) {
      if (site.kind === "object")
        site.node?.setEnabled(!state.collected.includes(site.id));
      if (site.kind === "chest")
        site.opened = Number(state.fragments.includes(site.id));
      if (site.kind === "vault") site.opened = Number(!!state.completed);
    }
  }
  dispose() {
    this.signal.abort();
    if (document.pointerLockElement === this.canvas) document.exitPointerLock();
    this.scene.dispose();
    this.engine.dispose();
  }
}
