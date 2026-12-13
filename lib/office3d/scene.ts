import * as THREE from "three";
import { AGENTS } from "@/lib/agency/agents";
import type { AgentId, AgentProfile } from "@/lib/agency/types";

/* ───────────────────────── layout ─────────────────────────
 * x → right, z → towards the camera, y → up. Everybody faces +z (the camera), like in the reference video.
 */
export const ROOM = { w: 28, d: 30 };
const FRONT = 6; // the floor stops here (towards the camera) so there is no empty space in front
const FLOOR_D = ROOM.d / 2 + FRONT;
const FLOOR_CZ = (FRONT - ROOM.d / 2) / 2;
export const AISLE_Z = -0.4;

export interface SeatDef { chair: [number, number]; desk: [number, number] }
const ROW_A = { chair: -3.4, desk: -2.3 };
const ROW_B = { chair: 1.1, desk: 2.2 };
export const SEATS: Record<AgentId, SeatDef> = {
  manager: { chair: [0, -6.5], desk: [0, -5.5] },
  researcher: { chair: [-9, ROW_A.chair], desk: [-9, ROW_A.desk] },
  strategist: { chair: [-3, ROW_A.chair], desk: [-3, ROW_A.desk] },
  copywriter: { chair: [3, ROW_A.chair], desk: [3, ROW_A.desk] },
  art_director: { chair: [9, ROW_A.chair], desk: [9, ROW_A.desk] },
  designer: { chair: [-9, ROW_B.chair], desk: [-9, ROW_B.desk] },
  video: { chair: [-3, ROW_B.chair], desk: [-3, ROW_B.desk] },
  reviewer: { chair: [3, ROW_B.chair], desk: [3, ROW_B.desk] },
};
export const DELIVERY_COUNTER: [number, number] = [9, 2.2];
export const DELIVERY_STAND: [number, number] = [9, 1.1];
export const COFFEE_STAND: [number, number] = [-10.6, AISLE_Z];
export const COFFEE_FACE: [number, number] = [-12.2, AISLE_Z];

/** Path from the chair to the aisle, walking around the desk. */
export function leavePath(id: AgentId): [number, number][] {
  const s = SEATS[id];
  if (id === "manager") return [[1.9, s.chair[1]], [1.9, -4.2], [1.1, AISLE_Z]];
  if (s.chair[1] === ROW_A.chair) {
    const side = s.chair[0] > 0 ? -1.9 : 1.9;
    return [[s.chair[0] + side, s.chair[1]], [s.chair[0] + side, AISLE_Z]];
  }
  return [[s.chair[0], AISLE_Z]];
}

/* ───────────────────────── small helpers ───────────────────────── */

const mats = new Map<string, THREE.MeshStandardMaterial>();
function mat(color: string | number, o: { rough?: number; metal?: number; emissive?: string | number; ei?: number } = {}): THREE.MeshStandardMaterial {
  const key = `${color}|${o.rough ?? ""}|${o.metal ?? ""}|${o.emissive ?? ""}|${o.ei ?? ""}`;
  let m = mats.get(key);
  if (!m) {
    m = new THREE.MeshStandardMaterial({ color, roughness: o.rough ?? 0.8, metalness: o.metal ?? 0 });
    if (o.emissive !== undefined) { m.emissive = new THREE.Color(o.emissive); m.emissiveIntensity = o.ei ?? 1; }
    mats.set(key, m);
  }
  return m;
}

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0, cast = true): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = cast;
  mesh.receiveShadow = true;
  return mesh;
}
function cyl(rt: number, rb: number, h: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, 20), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}
function ball(r: number, m: THREE.Material, x = 0, y = 0, z = 0, seg = 20): THREE.Mesh {
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(r, seg, Math.max(8, seg - 6)), m);
  mesh.position.set(x, y, z);
  mesh.castShadow = true;
  return mesh;
}

function canvasTexture(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): THREE.CanvasTexture | null {
  if (typeof document === "undefined") return null;
  const c = document.createElement("canvas");
  c.width = w; c.height = h;
  const g = c.getContext("2d");
  if (!g) return null;
  draw(g);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

const glass = () =>
  new THREE.MeshPhysicalMaterial({ color: 0xcfeeff, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0, side: THREE.DoubleSide, depthWrite: false });

/* ───────────────────────── the room ───────────────────────── */

export interface OfficeParts {
  screens: Record<AgentId, THREE.MeshStandardMaterial>;
  papers: THREE.Object3D[];
  lamps: THREE.Light[];
}

export function buildOffice(scene: THREE.Scene): OfficeParts {
  scene.background = new THREE.Color(0xe6edf3);
  scene.fog = new THREE.Fog(0xe6edf3, 46, 82);

  /* light */
  scene.add(new THREE.HemisphereLight(0xffffff, 0xc9b79a, 1.05));
  const sun = new THREE.DirectionalLight(0xfff3df, 2.35);
  sun.position.set(8, 16, 12);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.left = -16; sun.shadow.camera.right = 16; sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
  sun.shadow.camera.near = 1; sun.shadow.camera.far = 50;
  sun.shadow.bias = -0.0004;
  scene.add(sun);

  /* floor: wood planks + two rugs */
  const wood = canvasTexture(512, 512, (g) => {
    const cols = ["#c9a26b", "#c19961", "#cfa972", "#bf9760"];
    for (let i = 0; i < 8; i += 1) {
      g.fillStyle = cols[i % 4]; g.fillRect(0, i * 64, 512, 64);
      g.fillStyle = "rgba(0,0,0,.13)"; g.fillRect(0, i * 64, 512, 2);
      for (let j = 0; j < 2; j += 1) g.fillRect(((i * 97 + j * 211) % 480) + 10, i * 64, 2, 64);
    }
  });
  if (wood) { wood.wrapS = wood.wrapT = THREE.RepeatWrapping; wood.repeat.set(5, 3); }
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(ROOM.w, FLOOR_D), wood ? new THREE.MeshStandardMaterial({ map: wood, roughness: 0.75 }) : mat("#c9a26b"));
  floor.rotation.x = -Math.PI / 2;
  floor.position.z = FLOOR_CZ;
  floor.receiveShadow = true;
  scene.add(floor);
  const rug = (w: number, d: number, x: number, z: number, c: string) => {
    const r = new THREE.Mesh(new THREE.PlaneGeometry(w, d), mat(c, { rough: 1 }));
    r.rotation.x = -Math.PI / 2; r.position.set(x, 0.012, z); r.receiveShadow = true; scene.add(r);
  };
  /* coloured carpet bays under the employee workstation rows, as in the reference simulation */
  rug(20.2, 5.15, 0, -2.85, "#8ebfc0");
  rug(20.2, 5.15, 0, 2.05, "#5d9cab");
  rug(7.5, 5.0, 8, 0.2, "#c4b17f");
  /* extended open-plan workstation wing */
  rug(20.2, 2.7, 0, -9.8, "#8ebfc0");
  rug(20.2, 2.7, 0, -12.7, "#5d9cab");

  /* walls + windows */
  const wall = mat("#e9eaee", { rough: 0.95 });
  scene.add(box(ROOM.w, 8, 0.3, wall, 0, 4, -ROOM.d / 2 - 0.15, false));
  scene.add(box(0.3, 8, FLOOR_D, mat("#d7d9df", { rough: 0.95 }), -ROOM.w / 2 - 0.15, 4, FLOOR_CZ, false));
  scene.add(box(0.3, 8, FLOOR_D, mat("#8a6a50", { rough: 0.9 }), ROOM.w / 2 + 0.15, 4, FLOOR_CZ, false));
  const sky = canvasTexture(64, 128, (g) => {
    const gr = g.createLinearGradient(0, 0, 0, 128);
    gr.addColorStop(0, "#6fa8e8"); gr.addColorStop(1, "#cfe5fb");
    g.fillStyle = gr; g.fillRect(0, 0, 64, 128);
  });
  const frame = mat("#1f2937", { rough: 0.5, metal: 0.4 });
  for (const wx of [-9, -3, 3, 9]) {
    const g = new THREE.Mesh(new THREE.PlaneGeometry(4, 3.6), new THREE.MeshBasicMaterial(sky ? { map: sky } : { color: 0x9cc4f0 }));
    g.position.set(wx, 3.7, -ROOM.d / 2 + 0.02); scene.add(g);
    scene.add(box(4.2, 0.12, 0.2, frame, wx, 5.55, -ROOM.d / 2 + 0.08, false), box(4.2, 0.12, 0.2, frame, wx, 1.85, -ROOM.d / 2 + 0.08, false));
    scene.add(box(0.12, 3.8, 0.2, frame, wx - 2.05, 3.7, -ROOM.d / 2 + 0.08, false), box(0.12, 3.8, 0.2, frame, wx + 2.05, 3.7, -ROOM.d / 2 + 0.08, false));
    scene.add(box(0.08, 3.6, 0.16, frame, wx, 3.7, -ROOM.d / 2 + 0.08, false), box(4, 0.08, 0.16, frame, wx, 3.7, -ROOM.d / 2 + 0.08, false));
  }
  scene.add(box(ROOM.w, 0.18, 0.3, mat("#cfd2d9"), 0, 0.09, -ROOM.d / 2 + 0.1, false));

  /* pendant lamps */
  const lamps: THREE.Light[] = [];
  for (const [lx, lz] of [[-8, -1], [-2.5, -1], [3, -1], [8.5, -1], [-6, 3.5], [0, 3.5], [6, 3.5]] as [number, number][]) {
    scene.add(cyl(0.015, 0.015, 3.2, mat("#222"), lx, 6.4, lz));
    const shade = new THREE.Mesh(new THREE.SphereGeometry(0.45, 20, 14, 0, Math.PI * 2, 0, Math.PI * 0.62), mat("#fff8e8", { rough: 0.4, emissive: "#fff2cc", ei: 0.75 }));
    shade.position.set(lx, 4.7, lz); scene.add(shade);
  }

  /* furniture */
  const concrete = mat("#344253", { rough: 0.68 });
  const concreteTop = mat("#d8c7ad", { rough: 0.58 });
  const dark = mat("#263344", { rough: 0.52 });
  const orange = mat("#f08a32", { rough: 0.46, metal: 0.08 });
  const deskMetal = mat("#596878", { metal: 0.58, rough: 0.38 });
  const screens = {} as Record<AgentId, THREE.MeshStandardMaterial>;

  const makeDesk = (id: AgentId | null, x: number, z: number) => {
    const g = new THREE.Group();
    /* Reference-video workstation: compact grey cubicle desk, pale top and raised privacy panels. */
    const panel = mat("#92989d", { rough: 0.88 });
    const panelEdge = mat("#68727d", { rough: 0.72 });
    const top = mat("#e9e4d9", { rough: 0.72 });
    g.add(box(2.75, 0.12, 1.18, top, 0, 0.94, 0));
    /* solid modest-height front modesty panel, visible from the aisle */
    g.add(box(2.66, 0.46, 0.12, panel, 0, 0.27, 0.52));
    g.add(box(0.12, 1.05, 1.12, panel, -1.32, 0.54, -0.02));
    g.add(box(0.12, 1.05, 1.12, panel, 1.32, 0.54, -0.02));
    g.add(box(2.72, 0.045, 0.045, panelEdge, 0, 1.02, 0.58));
    for (const lx of [-1.15, 1.15]) for (const lz of [-0.42, 0.42]) {
      g.add(box(0.065, 0.82, 0.065, deskMetal, lx, 0.42, lz));
    }
    /* compact desktop monitor */
    const monitor = new THREE.Group();
    monitor.add(box(0.76, 0.52, 0.065, dark, 0, 0.33, -0.32));
    const sm = new THREE.MeshStandardMaterial({ color: 0x101b2a, emissive: new THREE.Color(0x79c7e8), emissiveIntensity: 0.12, roughness: 0.3 });
    monitor.add(box(0.68, 0.42, 0.014, sm, 0, 0.34, -0.282));
    monitor.add(box(0.055, 0.2, 0.055, deskMetal, 0, 0.09, -0.32));
    monitor.add(box(0.36, 0.035, 0.2, deskMetal, 0, -0.015, -0.32));
    // Webcam, keyboard and mouse add the small practical details visible in the reference desks.
    monitor.add(ball(0.035, mat("#202a35"), 0, 0.57, -0.285, 10));
    monitor.position.set(0, 1.0, 0);
    g.add(monitor);
    g.add(box(0.68, 0.035, 0.22, mat("#c7cbd0", { rough: 0.55 }), 0, 1.015, 0.34));
    for (let ky = 0; ky < 3; ky += 1) for (let kx = 0; kx < 13; kx += 1) {
      g.add(box(0.035, 0.008, 0.035, mat("#737d87", { rough: 0.65 }), -0.29 + kx * 0.048, 1.037, 0.27 + ky * 0.055, false));
    }
    g.add(box(0.13, 0.025, 0.19, mat("#d4d7da"), 0.55, 1.015, 0.31));
    // A shallow drawer pedestal is tucked below one side of the desk.
    g.add(box(0.42, 0.62, 0.62, mat("#aeb5bb"), 0.92, 0.45, -0.28));
    for (const dy of [0.28, 0.48]) g.add(box(0.29, 0.025, 0.018, deskMetal, 0.92, dy, 0.04, false));
    if (id) screens[id] = sm;
    /* signature orange articulated lamp from the reference */
    const lampG = new THREE.Group();
    lampG.add(cyl(0.12, 0.14, 0.04, orange, 0, 0.02, 0));
    const a1 = cyl(0.018, 0.018, 0.56, orange, 0.1, 0.31, 0); a1.rotation.z = -0.35; lampG.add(a1);
    const a2 = cyl(0.018, 0.018, 0.52, orange, 0.23, 0.65, 0); a2.rotation.z = 0.5; lampG.add(a2);
    const head = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.2, 12, 1, true), orange);
    head.position.set(0.05, 0.91, 0); head.rotation.z = 2.1; head.castShadow = true; lampG.add(head);
    lampG.position.set(-0.94, 0.99, -0.12);
    g.add(lampG);
    /* small low-poly desk plant */
    g.add(cyl(0.095, 0.08, 0.18, mat("#eeeae2"), 1.02, 1.08, 0.1));
    const leaf = new THREE.Mesh(new THREE.IcosahedronGeometry(0.15, 0), mat("#3f9d55", { rough: 0.9 }));
    leaf.position.set(1.02, 1.28, 0.1); leaf.castShadow = true; g.add(leaf);
    // A visible desk identity plate and small paper stack make every cubicle feel occupied.
    const agent = id ? AGENTS.find((a) => a.id === id) : undefined;
    if (agent) {
      const nameTex = canvasTexture(256, 64, (ctx) => {
        ctx.fillStyle = "#263344"; ctx.fillRect(0, 0, 256, 64);
        ctx.fillStyle = "#ffffff"; ctx.font = "bold 25px sans-serif"; ctx.textAlign = "center";
        ctx.fillText(agent.nameAr, 128, 42);
      });
      if (nameTex) {
        const namePlate = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 0.26), new THREE.MeshBasicMaterial({ map: nameTex }));
        namePlate.position.set(0, 0.28, 0.59); g.add(namePlate);
      }
    }
    g.add(box(0.42, 0.025, 0.3, mat("#f8fafc"), -0.48, 1.015, 0.33, false));
    g.add(box(0.42, 0.025, 0.3, mat("#e5e7eb"), -0.45, 1.04, 0.31, false));
    g.position.set(x, 0, z);
    scene.add(g);
  };
  const makeChair = (x: number, z: number) => {
    const c = new THREE.Group();
    const upholstery = mat("#3e596f", { rough: 0.88 });
    const darkUpholstery = mat("#40566d", { rough: 0.88 });
    c.add(
      box(0.68, 0.14, 0.68, upholstery, 0, 0.57, 0),
      box(0.68, 0.78, 0.14, darkUpholstery, 0, 1.02, -0.29),
      box(0.54, 0.1, 0.12, upholstery, 0, 1.43, -0.29),
      cyl(0.065, 0.065, 0.34, deskMetal, 0, 0.32, 0),
    );
    // Padded arm rests and metal supports make each workstation chair read as a real office chair.
    for (const side of [-1, 1]) {
      c.add(box(0.09, 0.42, 0.09, deskMetal, side * 0.38, 0.76, -0.02));
      c.add(box(0.1, 0.07, 0.48, darkUpholstery, side * 0.38, 0.98, 0.02));
      const spoke = box(0.48, 0.045, 0.055, deskMetal, side * 0.23, 0.07, 0);
      spoke.rotation.y = side * 0.72;
      c.add(spoke);
      const wheel = cyl(0.055, 0.055, 0.12, mat("#263344", { rough: 0.55 }), side * 0.43, 0.055, 0.08);
      wheel.rotation.z = Math.PI / 2;
      c.add(wheel);
    }
    c.add(box(0.055, 0.045, 0.48, deskMetal, 0, 0.07, 0));
    c.position.set(x, 0, z);
    scene.add(c);
  };
  for (const a of AGENTS) {
    const s = SEATS[a.id];
    if (a.id !== "manager") makeDesk(a.id, s.desk[0], s.desk[1]);
    makeChair(s.chair[0], s.chair[1]);
  }
  /* Six additional fully furnished cubicles make the office a larger shared workspace. */
  for (const z of [-9.8, -12.7]) {
    for (const x of [-6, 0, 6]) {
      makeDesk(null, x, z);
      makeChair(x, z - 1.1);
    }
  }
  /* glass dividers between neighbours */
  for (const [dx, dz] of [[-6, -2.6], [0, -2.6], [6, -2.6], [-6, 1.8], [0, 1.8]] as [number, number][]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.04, 1.5, 2.6), glass()); p.position.set(dx, 0.75, dz); scene.add(p);
    scene.add(box(0.06, 0.05, 2.6, mat("#cfd6de", { metal: 0.5 }), dx, 1.5, dz, false));
  }

  /* manager's glass cabin in the middle */
  const m = SEATS.manager;
  const gdesk = new THREE.Group();
  const gt = new THREE.Mesh(new THREE.BoxGeometry(2.8, 0.06, 1.1), new THREE.MeshPhysicalMaterial({ color: 0xb8e0f5, transparent: true, opacity: 0.45, roughness: 0.05 })); gt.position.y = 0.78; gt.castShadow = true; gdesk.add(gt);
  for (const lx of [-1.3, 1.3]) gdesk.add(box(0.06, 0.76, 0.9, mat("#cfd6de", { metal: 0.6, rough: 0.3 }), lx, 0.38, 0));
  const mlap = new THREE.Group();
  mlap.add(box(0.72, 0.03, 0.5, mat("#c9ccd2", { metal: 0.6 }), 0, 0.03, 0));
  const msm = new THREE.MeshStandardMaterial({ color: 0x0b1220, emissive: new THREE.Color(0x7dd3fc), emissiveIntensity: 0.1 });
  const mlid = mat("#b9bcc3", { metal: 0.6, rough: 0.35 });
  const ms = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.32, 0.02), [mlid, mlid, mlid, mlid, mlid, msm]); ms.position.set(0, 0.2, -0.22); ms.rotation.x = -0.32; mlap.add(ms); mlap.position.set(0, 0.81, -0.05); gdesk.add(mlap);
  screens.manager = msm;
  gdesk.position.set(m.desk[0], 0, m.desk[1]);
  scene.add(gdesk);
  const frameM = mat("#d9e2ea", { metal: 0.7, rough: 0.25 });
  const pane = (w: number, d: number, x: number, z: number) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w, 2.6, d), glass()); p.position.set(x, 1.3, z); scene.add(p);
    scene.add(box(w + 0.03, 0.06, d + 0.03, frameM, x, 2.62, z, false), box(w + 0.03, 0.06, d + 0.03, frameM, x, 0.03, z, false));
  };
  pane(0.05, 3.1, -3, -6.1); pane(0.05, 3.1, 3, -6.1);
  pane(4.2, 0.05, -0.9, -4.55); pane(0.4, 0.05, 2.8, -4.55);
  const tag = canvasTexture(256, 64, (g) => {
    g.fillStyle = "#111827"; g.fillRect(0, 0, 256, 64); g.fillStyle = "#e5e7eb"; g.font = "bold 28px sans-serif"; g.textAlign = "center"; g.fillText("MANAGER", 128, 42);
  });
  if (tag) { const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: tag })); plate.position.set(-0.9, 2.1, -4.5); scene.add(plate); }

  /* delivery counter (front-right) */
  const dc = new THREE.Group();
  dc.add(box(2.9, 1.0, 1.0, mat("#4b5563", { rough: 0.7 }), 0, 0.5, 0), box(3.0, 0.06, 1.1, mat("#d6d9de"), 0, 1.03, 0));
  const papers: THREE.Object3D[] = [];
  for (let i = 0; i < 6; i += 1) {
    const p = box(0.55, 0.012, 0.4, mat("#ffffff", { rough: 0.9 }), -0.9 + (i % 3) * 0.6, 1.07 + Math.floor(i / 3) * 0.014, 0.05 * (i % 2), false);
    p.rotation.y = (i - 2.5) * 0.12; p.visible = false; dc.add(p); papers.push(p);
  }
  dc.position.set(DELIVERY_COUNTER[0], 0, DELIVERY_COUNTER[1]);
  scene.add(dc);
  const dtag = canvasTexture(256, 64, (g) => { g.fillStyle = "#111827"; g.fillRect(0, 0, 256, 64); g.fillStyle = "#e5e7eb"; g.font = "bold 26px sans-serif"; g.textAlign = "center"; g.fillText("DELIVERY", 128, 42); });
  if (dtag) { const pl = new THREE.Mesh(new THREE.PlaneGeometry(1.4, 0.35), new THREE.MeshBasicMaterial({ map: dtag })); pl.position.set(DELIVERY_COUNTER[0], 1.7, DELIVERY_COUNTER[1] + 0.52); scene.add(pl); }

  /* coffee corner (left wall) */
  const cc = new THREE.Group();
  cc.add(box(1.0, 1.0, 2.6, mat("#5b4636"), 0, 0.5, 0), box(1.1, 0.06, 2.7, mat("#d6d9de"), 0, 1.03, 0));
  cc.add(box(0.5, 0.55, 0.45, mat("#222831", { metal: 0.4 }), 0.05, 1.33, -0.6), cyl(0.07, 0.06, 0.13, mat("#f5f5f5"), 0.05, 1.12, 0.3), cyl(0.07, 0.06, 0.13, mat("#f5f5f5"), 0.05, 1.12, 0.6));
  cc.position.set(-ROOM.w / 2 + 0.8, 0, AISLE_Z);
  scene.add(cc);

  /* plants + a bookshelf for life */
  const bigPlant = (x: number, z: number) => {
    scene.add(cyl(0.3, 0.24, 0.5, mat("#e8e4dc"), x, 0.25, z));
    for (let i = 0; i < 5; i += 1) { const l = new THREE.Mesh(new THREE.IcosahedronGeometry(0.38 - i * 0.03, 0), mat("#3a8f50", { rough: 0.9 })); l.position.set(x + Math.sin(i * 1.7) * 0.15, 0.85 + i * 0.28, z + Math.cos(i * 1.7) * 0.15); l.castShadow = true; scene.add(l); }
  };
  bigPlant(-11.4, -7.8); bigPlant(11.4, -7.8); bigPlant(-11.4, 4.9); bigPlant(11.4, 4.9);
  const shelf = new THREE.Group();
  shelf.add(box(2.4, 3.2, 0.4, mat("#3a3a40"), 0, 1.6, 0));
  for (let r = 0; r < 4; r += 1) for (let i = 0; i < 7; i += 1) shelf.add(box(0.22, 0.5, 0.28, mat(["#e11d48", "#2563eb", "#f59e0b", "#10b981", "#8b5cf6"][(r + i) % 5]), -1 + i * 0.32, 0.5 + r * 0.72, 0.02, false));
  shelf.position.set(-12.2 + 1.3, 0, -8.6);
  scene.add(shelf);


  /* ───────── shared spaces: meeting room, reception and lounge ───────── */
  const sharedWood = mat("#79533b", { rough: 0.62 });
  const sharedTop = mat("#d8c4a5", { rough: 0.48 });
  const upholstery = mat("#334155", { rough: 0.88 });
  const accentSeat = mat("#0f766e", { rough: 0.82 });
  const metalLeg = mat("#64748b", { metal: 0.72, rough: 0.35 });

  const sign = (label: string, x: number, y: number, z: number, width = 2.5) => {
    const tex = canvasTexture(512, 128, (g) => {
      g.fillStyle = "#172033"; g.fillRect(0, 0, 512, 128);
      g.fillStyle = "#f8fafc"; g.font = "bold 48px sans-serif"; g.textAlign = "center";
      g.fillText(label, 256, 82);
    });
    if (tex) {
      const p = new THREE.Mesh(new THREE.PlaneGeometry(width, width * 0.25), new THREE.MeshBasicMaterial({ map: tex }));
      p.position.set(x, y, z); scene.add(p);
    }
  };

  /* meeting room in the front-left zone */
  const meeting = new THREE.Group();
  meeting.add(box(4.4, 0.14, 1.8, sharedTop, 0, 0.82, 0));
  for (const x of [-1.8, 1.8]) for (const z of [-0.62, 0.62]) {
    meeting.add(box(0.09, 0.78, 0.09, metalLeg, x, 0.39, z));
  }
  meeting.position.set(-7.1, 0, 3.8);
  scene.add(meeting);
  const meetingChair = (x: number, z: number, yaw = 0) => {
    const c = new THREE.Group();
    c.add(box(0.72, 0.12, 0.68, upholstery, 0, 0.58, 0),
      box(0.72, 0.86, 0.12, upholstery, 0, 1.02, -0.28),
      cyl(0.045, 0.045, 0.5, metalLeg, 0, 0.28, 0),
      box(0.56, 0.05, 0.5, metalLeg, 0, 0.04, 0));
    c.position.set(x, 0, z); c.rotation.y = yaw; scene.add(c);
  };
  meetingChair(-9.85, 3.8, Math.PI / 2);
  meetingChair(-4.35, 3.8, -Math.PI / 2);
  meetingChair(-7.1, 2.25);
  meetingChair(-7.1, 5.35, Math.PI);
  meeting.add(box(0.72, 0.035, 0.46, dark, -0.8, 0.92, -0.12),
    box(0.72, 0.035, 0.46, dark, 0.8, 0.92, 0.12));
  meeting.add(cyl(0.12, 0.12, 0.025, mat("#f8fafc"), 0, 0.91, 0.48));
  sign("MEETING ROOM", -7.1, 2.35, 2.78, 3.1);
  /* low glass edge visually separates the meeting space without blocking the camera */
  for (const x of [-10.2, -4.0]) {
    const pane = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.25, 2.4), glass());
    pane.position.set(x, 0.62, 4.1); scene.add(pane);
  }
  const backPane = new THREE.Mesh(new THREE.BoxGeometry(5.9, 1.25, 0.06), glass());
  backPane.position.set(-7.1, 0.62, 5.25); scene.add(backPane);

  /* reception desk at the front-center */
  const reception = new THREE.Group();
  reception.add(box(3.4, 1.08, 0.95, mat("#263548", { rough: 0.5 }), 0, 0.54, 0),
    box(3.5, 0.09, 1.02, sharedTop, 0, 1.12, 0),
    box(2.7, 0.045, 0.035, mat("#14b8a6", { emissive: "#14b8a6", ei: 0.35 }), 0, 0.58, 0.49));
  reception.position.set(-0.1, 0, 4.55); scene.add(reception);
  reception.add(box(0.62, 0.035, 0.42, dark, 0.65, 1.19, -0.08));
  reception.add(box(0.12, 0.42, 0.08, mat("#111827"), 0.65, 1.42, -0.08));
  sign("RECEPTION", -0.1, 2.05, 5.08, 2.7);
  const receptionPlant = cyl(0.18, 0.16, 0.3, mat("#e7e5e4"), -1.25, 1.25, 0);
  reception.add(receptionPlant);
  reception.add(ball(0.22, mat("#3f9d55"), -1.25, 1.55, 0));

  /* lounge / break area in the front-right zone */
  const lounge = new THREE.Group();
  lounge.add(box(3.5, 0.62, 0.92, upholstery, 0, 0.48, 0),
    box(3.5, 0.72, 0.2, upholstery, 0, 0.88, -0.36),
    box(0.22, 0.82, 0.98, accentSeat, -1.64, 0.58, 0),
    box(0.22, 0.82, 0.98, accentSeat, 1.64, 0.58, 0));
  lounge.position.set(7.4, 0, 4.45); scene.add(lounge);
  const loungeChair = (x: number, z: number, yaw: number) => {
    const c = new THREE.Group();
    c.add(box(0.95, 0.5, 0.88, accentSeat, 0, 0.42, 0),
      box(0.95, 0.72, 0.18, accentSeat, 0, 0.78, -0.34),
      box(0.16, 0.62, 0.88, accentSeat, -0.4, 0.58, 0),
      box(0.16, 0.62, 0.88, accentSeat, 0.4, 0.58, 0));
    c.position.set(x, 0, z); c.rotation.y = yaw; scene.add(c);
  };
  loungeChair(5.1, 2.5, 0);
  const coffeeTable = new THREE.Group();
  coffeeTable.add(box(1.5, 0.08, 0.8, sharedTop, 0, 0.48, 0),
    cyl(0.045, 0.045, 0.45, metalLeg, -0.55, 0.23, -0.25),
    cyl(0.045, 0.045, 0.45, metalLeg, 0.55, 0.23, 0.25));
  coffeeTable.position.set(7.3, 0, 2.8); scene.add(coffeeTable);
  coffeeTable.add(cyl(0.09, 0.09, 0.025, mat("#f8fafc"), -0.28, 0.54, 0));
  coffeeTable.add(cyl(0.09, 0.09, 0.025, mat("#0f766e"), 0.12, 0.54, 0));
  sign("BREAK AREA", 7.4, 2.0, 5.05, 2.6);
  /* soft divider between the lounge and the main work floor */
  const divider = new THREE.Mesh(new THREE.BoxGeometry(0.06, 1.1, 2.8), glass());
  divider.position.set(10.0, 0.55, 4.35); scene.add(divider);

  return { screens, papers, lamps };
}

/* ───────────────────────── people ───────────────────────── */

export interface Person {
  group: THREE.Group; hip: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; elbowL: THREE.Group; elbowR: THREE.Group;
  thighL: THREE.Group; thighR: THREE.Group; shinL: THREE.Group; shinR: THREE.Group;
  papers: THREE.Group;
}
const STAND_HIP = 0.96;
const SIT_HIP = 0.69;
const PERSON_SCALE = 1.02;

export function buildPerson(look: AgentProfile["look"]): Person {
  const skin = mat(look.skin, { rough: 0.75 });
  const shirt = mat(look.shirt, { rough: 0.8 });
  const accent = mat(look.accent, { rough: 0.6 });
  const pants = mat("#1f2937", { rough: 0.85 });
  const shoe = mat("#0f172a", { rough: 0.6 });
  const hairM = mat(look.hair, { rough: 0.9 });

  const group = new THREE.Group();
  group.scale.setScalar(PERSON_SCALE);
  const hip = new THREE.Group(); hip.position.y = STAND_HIP; group.add(hip);

  /* rounded stylized body, less blocky and closer to a modern life-sim character */
  const torso = new THREE.Mesh(new THREE.CapsuleGeometry(0.255, 0.39, 7, 14), shirt);
  torso.position.set(0, 0.34, 0); torso.castShadow = true; hip.add(torso);
  // Shoulder shape, jacket/shirt placket and collar break up the single-piece silhouette.
  hip.add(ball(0.16, shirt, -0.22, 0.53, 0, 14), ball(0.16, shirt, 0.22, 0.53, 0, 14));
  hip.add(box(0.48, 0.15, 0.27, pants, 0, 0.02, 0));
  hip.add(box(0.055, 0.3, 0.018, accent, 0, 0.43, 0.225, false));
  hip.add(cyl(0.075, 0.075, 0.14, skin, 0, 0.68, 0));
  hip.add(box(0.13, 0.09, 0.035, mat("#e8e5dc"), -0.075, 0.57, 0.19, false),
    box(0.13, 0.09, 0.035, mat("#e8e5dc"), 0.075, 0.57, 0.19, false));

  const head = new THREE.Group(); head.position.set(0, 0.86, 0); hip.add(head);
  const faceShape = new THREE.Mesh(new THREE.SphereGeometry(0.225, 32, 24), skin);
  faceShape.scale.set(0.91, 1.08, 0.9); faceShape.castShadow = true; head.add(faceShape);
  // Ears, nose, whites of the eyes and brows give the low-poly faces readable human features.
  head.add(ball(0.05, skin, -0.215, -0.005, 0, 14), ball(0.05, skin, 0.215, -0.005, 0, 14));
  head.add(ball(0.043, skin, 0, -0.025, 0.205, 14));
  const eyeWhite = mat("#f4eee4", { rough: 0.65 });
  const eyeDark = mat("#20252b", { rough: 0.4 });
  for (const ex of [-0.082, 0.082]) {
    head.add(ball(0.039, eyeWhite, ex, 0.04, 0.188, 14));
    head.add(ball(0.021, eyeDark, ex, 0.037, 0.22, 12));
    head.add(ball(0.008, mat("#ffffff"), ex - 0.006, 0.047, 0.237, 8));
    head.add(box(0.075, 0.018, 0.025, hairM, ex, 0.105, 0.19, false));
  }
  head.add(box(0.085, 0.022, 0.02, mat("#8e5147"), 0, -0.12, 0.195, false));

  const cap = () => { const c = new THREE.Mesh(new THREE.SphereGeometry(0.215, 28, 16, 0, Math.PI * 2, 0, Math.PI * 0.55), hairM); c.position.set(0, 0.015, -0.01); c.castShadow = true; return c; };
  switch (look.hairStyle) {
    case "short": head.add(cap()); break;
    case "long": head.add(cap(), box(0.42, 0.5, 0.12, hairM, 0, -0.14, -0.13), box(0.06, 0.34, 0.2, hairM, -0.2, -0.08, -0.02), box(0.06, 0.34, 0.2, hairM, 0.2, -0.08, -0.02)); break;
    case "bun": head.add(cap(), ball(0.095, hairM, 0, 0.24, -0.06, 14)); break;
    case "cap": { const c = new THREE.Mesh(new THREE.SphereGeometry(0.225, 24, 14, 0, Math.PI * 2, 0, Math.PI * 0.5), accent); c.position.y = 0.03; c.castShadow = true; head.add(c, box(0.32, 0.025, 0.2, accent, 0, 0.07, 0.24)); break; }
    case "curly": for (let i = 0; i < 9; i += 1) head.add(ball(0.095, hairM, Math.cos(i * 0.7) * 0.15, 0.1 + (i % 3) * 0.06, Math.sin(i * 0.7) * 0.14 - 0.02, 10)); break;
    default: break;
  }
  if (look.glasses) {
    const gm = mat("#111", { rough: 0.3 });
    for (const sx of [-0.075, 0.075]) { const t = new THREE.Mesh(new THREE.TorusGeometry(0.058, 0.009, 8, 20), gm); t.position.set(sx, 0.035, 0.195); head.add(t); }
    head.add(box(0.05, 0.01, 0.01, gm, 0, 0.04, 0.2, false));
  }
  if (look.beard) head.add(box(0.27, 0.11, 0.1, hairM, 0, -0.11, 0.14, false), box(0.3, 0.1, 0.12, hairM, 0, -0.05, 0.08, false));

  const mkArm = (sx: number) => {
    const sh = new THREE.Group(); sh.position.set(sx * 0.33, 0.58, 0);
    sh.add(cyl(0.105, 0.09, 0.34, shirt, 0, -0.17, 0),
      ball(0.095, shirt, 0, -0.31, 0, 12));
    const el = new THREE.Group(); el.position.y = -0.34; sh.add(el);
    el.add(cyl(0.085, 0.075, 0.3, shirt, 0, -0.15, 0),
      ball(0.075, skin, 0, -0.33, 0, 14),
      ball(0.052, skin, 0, -0.37, 0.025, 12));
    hip.add(sh);
    return { sh, el };
  };
  const aL = mkArm(-1), aR = mkArm(1);

  const mkLeg = (sx: number) => {
    const th = new THREE.Group(); th.position.set(sx * 0.13, -0.02, 0);
    th.add(cyl(0.112, 0.095, 0.48, pants, 0, -0.24, 0));
    const sn = new THREE.Group(); sn.position.y = -0.48; th.add(sn);
    sn.add(cyl(0.09, 0.08, 0.44, pants, 0, -0.22, 0),
      ball(0.115, shoe, 0, -0.48, 0.09, 16),
      box(0.17, 0.065, 0.23, shoe, 0, -0.51, 0.11));
    hip.add(th);
    return { th, sn };
  };
  const lL = mkLeg(-1), lR = mkLeg(1);

  const papers = new THREE.Group();
  for (let i = 0; i < 3; i += 1) { const p = box(0.4, 0.015, 0.3, mat("#ffffff"), 0, i * 0.018, 0, false); p.rotation.y = (i - 1) * 0.1; papers.add(p); }
  papers.position.set(0, 0.28, 0.4); papers.visible = false; hip.add(papers);

  return { group, hip, head, armL: aL.sh, armR: aR.sh, elbowL: aL.el, elbowR: aR.el, thighL: lL.th, thighR: lR.th, shinL: lL.sn, shinR: lR.sn, papers };
}

/* ───────────────────────── choreography ───────────────────────── */

export interface Step { pts: [number, number][]; hold: number; face?: [number, number]; returning?: boolean; carry?: boolean }
export interface TripOpts { hold: number; note: string; face?: [number, number]; carry?: boolean }

export class Actor {
  x: number; z: number; yaw = 0; sit = 1; wantSit = true; walkAmt = 0; phase = 0; typePhase = Math.random() * 6;
  plan: Step[] = []; cur: Step | null = null; pi = 0; hold = -1; busy = false; note: string | null = null; carry = 0;
  constructor(public id: AgentId, public person: Person) {
    const c = SEATS[id].chair; this.x = c[0]; this.z = c[1];
    person.group.position.set(this.x, 0, this.z);
  }
}

const SPEED = 2.4;
const lerp = (a: number, b: number, t: number) => a + (b - a) * Math.min(1, Math.max(0, t));
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

export class Choreo {
  actors = new Map<AgentId, Actor>();
  onNote: (id: AgentId, note: string | null) => void = () => undefined;

  constructor(scene: THREE.Scene) {
    for (const a of AGENTS) {
      const p = buildPerson(a.look);
      p.group.userData.agentId = a.id;
      scene.add(p.group);
      this.actors.set(a.id, new Actor(a.id, p));
    }
  }

  isBusy(id: AgentId) { return this.actors.get(id)?.busy ?? true; }

  startTrip(id: AgentId, stop: [number, number], o: TripOpts): boolean {
    const a = this.actors.get(id);
    if (!a || a.busy) return false;
    const leave = leavePath(id);
    const chair = SEATS[id].chair;
    const go: [number, number][] = [...leave, [stop[0], AISLE_Z], stop];
    const back: [number, number][] = [[stop[0], AISLE_Z], ...[...leave].reverse(), chair];
    a.busy = true; a.note = o.note; this.onNote(id, o.note);
    a.plan = [{ pts: go, hold: o.hold, face: o.face, carry: o.carry }, { pts: back, hold: 0, returning: true }];
    a.cur = null; a.wantSit = false;
    return true;
  }

  update(dt: number, t: number, working: Set<AgentId>, screens: Record<AgentId, THREE.MeshStandardMaterial>) {
    for (const a of this.actors.values()) this.step(a, dt, t, working.has(a.id), screens[a.id]);
  }

  private step(a: Actor, dt: number, t: number, isWorking: boolean, screen?: THREE.MeshStandardMaterial) {
    /* sit / stand blend */
    a.sit = lerp(a.sit, a.wantSit ? 1 : 0, dt * 3.2);
    if (Math.abs(a.sit - (a.wantSit ? 1 : 0)) < 0.01) a.sit = a.wantSit ? 1 : 0;

    let moving = false;
    if (!a.cur && a.plan.length && a.sit < 0.2) { a.cur = a.plan.shift()!; a.pi = 0; a.hold = -1; }
    if (a.cur && a.sit < 0.2) {
      if (a.pi < a.cur.pts.length) {
        const [tx, tz] = a.cur.pts[a.pi];
        const dx = tx - a.x, dz = tz - a.z, d = Math.hypot(dx, dz);
        if (d < 0.06) { a.pi += 1; }
        else {
          const sp = Math.min(d, SPEED * dt);
          a.x += (dx / d) * sp; a.z += (dz / d) * sp;
          a.yaw += wrap(Math.atan2(dx, dz) - a.yaw) * Math.min(1, dt * 9);
          moving = true;
        }
      } else {
        if (a.hold < 0) a.hold = a.cur.hold;
        const target = a.cur.face ? Math.atan2(a.cur.face[0] - a.x, a.cur.face[1] - a.z) : a.cur.returning ? 0 : a.yaw;
        a.yaw += wrap(target - a.yaw) * Math.min(1, dt * 7);
        a.carry = lerp(a.carry, a.cur.carry ? 1 : 0, 1);
        a.hold -= dt;
        if (a.hold <= 0) {
          const done = a.cur;
          a.cur = null;
          if (done.returning) { a.busy = false; a.wantSit = true; a.note = null; a.x = SEATS[a.id].chair[0]; a.z = SEATS[a.id].chair[1]; this.onNote(a.id, null); }
        }
      }
    } else if (!a.cur && !a.busy) {
      a.yaw += wrap(0 - a.yaw) * Math.min(1, dt * 6);
    }
    a.carry = lerp(a.carry, a.cur?.carry && !a.cur.returning ? 1 : 0, dt * 8);

    a.walkAmt = lerp(a.walkAmt, moving ? 1 : 0, dt * 8);
    if (moving) a.phase += dt * 8.5;
    a.typePhase += dt;

    /* pose */
    const p = a.person, s = a.sit, w = a.walkAmt * (1 - s);
    const swing = Math.sin(a.phase) * 0.75 * w;
    p.group.position.set(a.x, 0, a.z);
    p.group.rotation.y = a.yaw;
    p.hip.position.y = lerp(STAND_HIP, SIT_HIP, s) + Math.abs(Math.sin(a.phase)) * 0.035 * w;
    p.thighL.rotation.x = swing * (1 - s) + -Math.PI / 2 * s;
    p.thighR.rotation.x = -swing * (1 - s) + -Math.PI / 2 * s;
    p.shinL.rotation.x = Math.max(0, -swing) * 0.9 * (1 - s) + (Math.PI / 2) * s;
    p.shinR.rotation.x = Math.max(0, swing) * 0.9 * (1 - s) + (Math.PI / 2) * s;

    const typing = s > 0.5 && isWorking;
    const tw = Math.sin(t * 13 + a.typePhase) * 0.07, tw2 = Math.sin(t * 11 + 1.7 + a.typePhase) * 0.07;
    const c = a.carry;
    const upL = lerp(lerp(-swing * 0.85, -0.62 + (typing ? tw : 0), s), -1.15, c);
    const upR = lerp(lerp(swing * 0.85, -0.62 + (typing ? tw2 : 0), s), -1.15, c);
    const elb = lerp(lerp(-0.25, -0.95, s), -0.45, c);
    p.armL.rotation.x = lerp(p.armL.rotation.x, upL, 0.4); p.armR.rotation.x = lerp(p.armR.rotation.x, upR, 0.4);
    p.elbowL.rotation.x = lerp(p.elbowL.rotation.x, elb + (typing ? tw2 : 0), 0.4); p.elbowR.rotation.x = lerp(p.elbowR.rotation.x, elb + (typing ? tw : 0), 0.4);
    p.papers.visible = c > 0.5;

    p.head.rotation.x = lerp(p.head.rotation.x, typing ? 0.2 : 0, 0.1);
    p.head.rotation.y = s > 0.5 && !isWorking ? Math.sin(t * 0.6 + a.typePhase) * 0.35 : lerp(p.head.rotation.y, 0, 0.1);

    if (screen) screen.emissiveIntensity = lerp(screen.emissiveIntensity, isWorking ? 1.1 : 0.12, 0.08);
  }
}

/** Free everything that was created for the scene. */
export function disposeScene(scene: THREE.Scene) {
  scene.traverse((o) => {
    const m = o as THREE.Mesh;
    if (m.geometry) m.geometry.dispose();
    const mm = m.material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(mm)) mm.forEach((x) => x.dispose()); else mm?.dispose();
  });
  mats.clear();
}
