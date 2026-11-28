import * as THREE from "three";
import { coverUrl } from "../lib/cover";

/*
  A quiet 3D scene: sheets of paper pinned to a warm wall, joined by thread.
  - Soft hemisphere light plus one warm key light casting soft shadows on the wall.
  - Sheets curl slightly and drift; threads follow the pins.
  - Pointer moves the camera a little; hovering a sheet lifts it and tightens its threads.
  - Pauses off-screen and in background tabs. With reduced motion, renders one still frame.
*/

const TINTS = ["#FFFDF9", "#F9DBBD", "#E9E1F8", "#DCE8D5", "#FFFDF9", "#FFE6E2"];

interface Sheet {
  mesh: THREE.Mesh;
  pin: THREE.Mesh;
  base: THREE.Vector3;
  phase: number;
  lift: number;
}

export interface PaperSceneOptions {
  reduceMotion: boolean;
  count?: number;
}

function paperTexture(tint: string, seed: number, onCover?: () => void): THREE.CanvasTexture {
  const w = 256;
  const h = 338;
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  const g = c.getContext("2d")!;
  g.fillStyle = tint;
  g.fillRect(0, 0, w, h);

  // fibre grain
  const rand = mulberry(seed);
  for (let i = 0; i < 900; i++) {
    g.fillStyle = `rgba(69,9,32,${rand() * 0.035})`;
    g.fillRect(rand() * w, rand() * h, 1, 1);
  }

  // heading and text lines, like a real page seen from a distance
  g.fillStyle = "rgba(69,9,32,0.55)";
  g.fillRect(26, 34, 110 + rand() * 60, 9);
  g.fillStyle = "rgba(122,74,88,0.28)";
  let y = 66;
  while (y < h - 40) {
    const para = 3 + Math.floor(rand() * 4);
    for (let i = 0; i < para && y < h - 40; i++) {
      const last = i === para - 1;
      g.fillRect(26, y, last ? 60 + rand() * 90 : w - 52 - rand() * 18, 4);
      y += 13;
    }
    y += 10;
  }
  // one highlighted phrase: the thing Findwise found
  if (seed % 2 === 0) {
    g.fillStyle = "rgba(255,165,171,0.55)";
    g.fillRect(24 + rand() * 40, 92 + Math.floor(rand() * 6) * 13 - 3, 80, 10);
  }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;

  // Odd sheets carry an illustrated cover, so the cluster reads as a real library.
  if (seed % 2 === 1 && onCover) {
    const img = new Image();
    img.onload = () => {
      const scale = Math.max(w / img.width, h / img.height);
      const iw = img.width * scale;
      const ih = img.height * scale;
      g.drawImage(img, (w - iw) / 2, (h - ih) / 2, iw, ih);
      tex.needsUpdate = true;
      onCover();
    };
    img.src = coverUrl(`hero-sheet-${seed}`, 256);
  }
  return tex;
}

function mulberry(a: number) {
  return () => {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function curledPlane(curl: number): THREE.PlaneGeometry {
  const geo = new THREE.PlaneGeometry(1, 1.32, 14, 18);
  const pos = geo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    // gentle sideways curl plus a lifted bottom corner
    pos.setZ(i, curl * x * x + Math.max(0, -y - 0.3) * Math.max(0, x) * 0.25);
  }
  geo.computeVertexNormals();
  return geo;
}

// Positions chosen by hand for an asymmetric, composed cluster (not a grid).
const LAYOUT: [number, number, number, number][] = [
  // x, y, z, rotationZ
  [-1.55, 0.55, 0.1, -0.12],
  [-0.25, 1.05, -0.25, 0.06],
  [1.15, 0.35, 0.2, 0.14],
  [-0.75, -0.85, 0.35, 0.09],
  [0.65, -1.05, -0.1, -0.1],
  [2.15, -0.75, -0.35, -0.05],
  [2.35, 1.35, -0.6, 0.1],
];

// Which sheets are threaded together: a small, believable knowledge graph.
const LINKS: [number, number][] = [
  [0, 1],
  [1, 2],
  [0, 3],
  [3, 4],
  [2, 4],
  [2, 6],
  [4, 5],
  [1, 4],
];

export class PaperScene {
  private renderer: THREE.WebGLRenderer;
  private scene = new THREE.Scene();
  private camera = new THREE.PerspectiveCamera(32, 1, 0.1, 100);
  private group = new THREE.Group();
  private sheets: Sheet[] = [];
  private threads: { line: THREE.Line; a: number; b: number; mat: THREE.LineBasicMaterial }[] = [];
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2(0, 0);
  private pointerTarget = new THREE.Vector2(0, 0);
  private hovered = -1;
  private clock = new THREE.Clock();
  private frame = 0;
  private running = false;
  private disposed = false;
  private visible = true;
  private observer: IntersectionObserver;
  private resizeObserver: ResizeObserver;
  private disposables: { dispose: () => void }[] = [];

  constructor(
    private container: HTMLElement,
    private opts: PaperSceneOptions,
  ) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.domElement.setAttribute("aria-hidden", "true");
    container.appendChild(this.renderer.domElement);

    this.camera.position.set(0, 0, 9.2);
    this.build();

    this.resizeObserver = new ResizeObserver(() => this.resize());
    this.resizeObserver.observe(container);
    this.resize();

    this.observer = new IntersectionObserver(([e]) => {
      this.visible = e.isIntersecting;
      this.sync();
    });
    this.observer.observe(container);
    document.addEventListener("visibilitychange", this.sync);
    container.addEventListener("pointermove", this.onPointer);
    container.addEventListener("pointerleave", this.onLeave);

    this.sync();
  }

  setReduceMotion(reduce: boolean) {
    this.opts.reduceMotion = reduce;
    this.sync();
  }

  private build() {
    const s = this.scene;

    const hemi = new THREE.HemisphereLight("#fffaf4", "#f6dccf", 2.1);
    s.add(hemi);
    const key = new THREE.DirectionalLight("#fff4ea", 0.9);
    key.position.set(-3.5, 4.5, 6);
    key.castShadow = true;
    key.shadow.mapSize.set(1024, 1024);
    key.shadow.radius = 9;
    key.shadow.blurSamples = 16;
    key.shadow.camera.left = -6;
    key.shadow.camera.right = 6;
    key.shadow.camera.top = 5;
    key.shadow.camera.bottom = -5;
    key.shadow.bias = -0.0008;
    s.add(key);

    // The wall the sheets are pinned to. Only its shadows are visible.
    const wallMat = new THREE.ShadowMaterial({ color: "#7a2340", opacity: 0.075 });
    const wall = new THREE.Mesh(new THREE.PlaneGeometry(30, 20), wallMat);
    wall.position.z = -1.1;
    wall.receiveShadow = true;
    s.add(wall);
    this.disposables.push(wallMat, wall.geometry);

    s.add(this.group);
    this.group.position.x = 0.2;

    const pinGeo = new THREE.SphereGeometry(0.055, 20, 14);
    const pinMat = new THREE.MeshStandardMaterial({ color: "#A53860", roughness: 0.35, metalness: 0.05 });
    this.disposables.push(pinGeo, pinMat);

    LAYOUT.slice(0, this.opts.count ?? LAYOUT.length).forEach(([x, y, z, rz], i) => {
      const geo = curledPlane(0.06 + (i % 3) * 0.03);
      const tex = paperTexture(TINTS[i % TINTS.length], i + 3, () => {
        if (!this.running && !this.disposed) this.renderOnce();
      });
      const mat = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.92, metalness: 0, side: THREE.DoubleSide });
      const mesh = new THREE.Mesh(geo, mat);
      const scale = 0.95 + ((i * 37) % 10) / 40;
      mesh.scale.setScalar(scale);
      mesh.position.set(x, y, z);
      mesh.rotation.set(0, (x > 0 ? -1 : 1) * 0.08, rz);
      mesh.castShadow = true;
      mesh.userData.index = i;
      this.group.add(mesh);

      const pin = new THREE.Mesh(pinGeo, pinMat);
      pin.castShadow = true;
      this.group.add(pin);

      this.sheets.push({ mesh, pin, base: new THREE.Vector3(x, y, z), phase: i * 1.7, lift: 0 });
      this.disposables.push(geo, tex, mat);
    });

    for (const [a, b] of LINKS) {
      if (a >= this.sheets.length || b >= this.sheets.length) continue;
      const mat = new THREE.LineBasicMaterial({ color: "#DA627D", transparent: true, opacity: 0.55 });
      const geo = new THREE.BufferGeometry().setFromPoints(new Array(24).fill(0).map(() => new THREE.Vector3()));
      const line = new THREE.Line(geo, mat);
      this.group.add(line);
      this.threads.push({ line, a, b, mat });
      this.disposables.push(geo, mat);
    }
    this.update(0);
  }

  private pinPosition(sh: Sheet, out: THREE.Vector3) {
    // the pin sits near the top edge of each sheet, following its rotation
    out.set(0, 0.56, 0.04).applyMatrix4(sh.mesh.matrix);
    return out;
  }

  private update(t: number) {
    const animate = !this.opts.reduceMotion;
    this.pointer.lerp(this.pointerTarget, animate ? 0.06 : 1);

    this.sheets.forEach((sh, i) => {
      const target = i === this.hovered ? 1 : 0;
      sh.lift += (target - sh.lift) * (animate ? 0.12 : 1);
      const bob = animate ? Math.sin(t * 0.45 + sh.phase) * 0.05 : 0;
      sh.mesh.position.set(sh.base.x, sh.base.y + bob, sh.base.z + sh.lift * 0.45);
      sh.mesh.updateMatrix();
      this.pinPosition(sh, sh.pin.position);
    });

    const a = new THREE.Vector3();
    const b = new THREE.Vector3();
    const mid = new THREE.Vector3();
    for (const th of this.threads) {
      this.pinPosition(this.sheets[th.a], a);
      this.pinPosition(this.sheets[th.b], b);
      mid.addVectors(a, b).multiplyScalar(0.5);
      mid.y -= 0.22 + a.distanceTo(b) * 0.06; // threads sag a little
      mid.z += 0.08;
      const curve = new THREE.QuadraticBezierCurve3(a, mid, b);
      const pos = th.line.geometry.attributes.position as THREE.BufferAttribute;
      curve.getPoints(pos.count - 1).forEach((p, k) => pos.setXYZ(k, p.x, p.y, p.z));
      pos.needsUpdate = true;
      const lit = this.hovered >= 0 && (th.a === this.hovered || th.b === this.hovered);
      th.mat.opacity += ((lit ? 0.95 : this.hovered >= 0 ? 0.25 : 0.55) - th.mat.opacity) * (animate ? 0.15 : 1);
      th.mat.color.set(lit ? "#A53860" : "#DA627D");
    }

    this.group.rotation.y = this.pointer.x * 0.12;
    this.group.rotation.x = -this.pointer.y * 0.08;
  }

  private loop = () => {
    if (!this.running) return;
    this.update(this.clock.getElapsedTime());
    this.renderer.render(this.scene, this.camera);
    this.frame = requestAnimationFrame(this.loop);
  };

  private renderOnce() {
    this.update(this.clock.getElapsedTime());
    this.renderer.render(this.scene, this.camera);
  }

  private sync = () => {
    const shouldRun = this.visible && !document.hidden && !this.opts.reduceMotion;
    if (shouldRun && !this.running) {
      this.running = true;
      this.frame = requestAnimationFrame(this.loop);
    } else if (!shouldRun && this.running) {
      this.running = false;
      cancelAnimationFrame(this.frame);
    }
    if (!shouldRun) this.renderOnce();
  };

  private onPointer = (e: PointerEvent) => {
    const r = this.container.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1;
    const y = -(((e.clientY - r.top) / r.height) * 2 - 1);
    this.pointerTarget.set(x, y);
    this.raycaster.setFromCamera(new THREE.Vector2(x, y), this.camera);
    const hit = this.raycaster.intersectObjects(this.sheets.map((s) => s.mesh))[0];
    const next = hit ? (hit.object.userData.index as number) : -1;
    if (next !== this.hovered) {
      this.hovered = next;
      this.container.style.cursor = next >= 0 ? "pointer" : "";
    }
    if (!this.running) this.renderOnce();
  };

  private onLeave = () => {
    this.pointerTarget.set(0, 0);
    this.hovered = -1;
    if (!this.running) this.renderOnce();
  };

  private resize() {
    const { clientWidth: w, clientHeight: h } = this.container;
    if (!w || !h) return;
    this.renderer.setSize(w, h, false);
    this.camera.aspect = w / h;
    // keep the cluster framed on narrow screens
    this.camera.position.z = w / h < 1 ? 9.2 / Math.max(w / h, 0.55) : 9.2;
    this.camera.updateProjectionMatrix();
    if (!this.running) this.renderOnce();
  }

  dispose() {
    this.disposed = true;
    this.running = false;
    cancelAnimationFrame(this.frame);
    this.observer.disconnect();
    this.resizeObserver.disconnect();
    document.removeEventListener("visibilitychange", this.sync);
    this.container.removeEventListener("pointermove", this.onPointer);
    this.container.removeEventListener("pointerleave", this.onLeave);
    this.disposables.forEach((d) => d.dispose());
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

export function webglAvailable(): boolean {
  try {
    const c = document.createElement("canvas");
    return !!(c.getContext("webgl2") || c.getContext("webgl"));
  } catch {
    return false;
  }
}
