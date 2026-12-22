// Modelado en plastilina: con estas piezas se generan las pegatinas.
import { BoxGeometry, BufferGeometry, CanvasTexture, CapsuleGeometry, ExtrudeGeometry, Group, Mesh, MeshPhysicalMaterial, RepeatWrapping, Shape, SphereGeometry, Vector3 } from 'three';

// ---------- Plastilina ----------
/** Relieve de la superficie: huellas dactilares, golpes de dedo y poros. */
let relieve: CanvasTexture | undefined;
function huellas() {
  if (relieve) return relieve;
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  let semilla = 7;
  const r = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 46; i++) {
    const x = r() * 512, y = r() * 512, t = 24 + r() * 60, d = g.createRadialGradient(x, y, 0, x, y, t);
    const v = r() > 0.45 ? '0 0 0' : '255 255 255';
    d.addColorStop(0, `rgb(${v} / .2)`); d.addColorStop(1, `rgb(${v} / 0)`);
    g.fillStyle = d; g.fillRect(x - t, y - t, t * 2, t * 2);
  }
  for (let i = 0; i < 7; i++) {
    g.save();
    g.translate(60 + r() * 392, 60 + r() * 392); g.rotate(r() * 6.3);
    g.beginPath(); g.ellipse(0, 0, 40, 54, 0, 0, 7); g.clip();
    g.lineWidth = 2.6; g.strokeStyle = 'rgb(0 0 0 / .3)';
    for (let k = 3; k < 74; k += 6) {
      g.beginPath();
      for (let a = 0; a <= 6.4; a += 0.2) g.lineTo(Math.cos(a) * k * 0.78 + Math.sin(a * 3 + k / 14) * 2.4, Math.sin(a) * k + 10 + Math.cos(a * 2) * 2.4);
      g.stroke();
    }
    g.restore();
  }
  for (let i = 0; i < 2600; i++) { g.fillStyle = `rgb(${r() > 0.5 ? '0 0 0' : '255 255 255'} / .1)`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
  relieve = new CanvasTexture(c);
  relieve.wrapS = relieve.wrapT = RepeatWrapping;
  relieve.anisotropy = 8;
  return relieve;
}
const materiales = new Map<string, MeshPhysicalMaterial>();
function material(color: string) {
  if (!materiales.has(color)) materiales.set(color, new MeshPhysicalMaterial({ color, roughness: 0.72, sheen: 0.35, sheenRoughness: 0.6, bumpMap: huellas(), bumpScale: 3.2 }));
  return materiales.get(color)!;
}

/** Normales suaves también en las costuras, donde hay vértices repetidos. */
function suavizar(g: BufferGeometry) {
  g.computeVertexNormals();
  const p = g.attributes.position, n = g.attributes.normal, suma = new Map<string, Vector3>();
  const clave = (i: number) => [p.getX(i), p.getY(i), p.getZ(i)].map((v) => Math.round(v * 2000)).join();
  for (let i = 0; i < p.count; i++) {
    const k = clave(i), v = suma.get(k) ?? new Vector3();
    suma.set(k, v.add(new Vector3(n.getX(i), n.getY(i), n.getZ(i))));
  }
  for (const v of suma.values()) v.normalize();
  for (let i = 0; i < p.count; i++) { const v = suma.get(clave(i))!; n.setXYZ(i, v.x, v.y, v.z); }
}
let pellizco = 0;
/** Deforma la pieza como si se hubiera modelado a mano. */
function amasar(g: BufferGeometry, fuerza: number) {
  suavizar(g);
  const p = g.attributes.position, n = g.attributes.normal, k = ++pellizco * 1.7;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const d = fuerza * (Math.sin(x * 3.1 + k) * Math.cos(y * 2.7 - k * 2) + Math.sin(z * 4.3 + y * 1.9 + k * 3) * 0.7 + Math.sin(x * 7.3 - y * 6.1 + k) * Math.cos(z * 6.7 + k) * 0.45);
    p.setXYZ(i, x + n.getX(i) * d, y + n.getY(i) * d, z + n.getZ(i) * d);
  }
  suavizar(g);
  return g;
}
export function pieza(geo: BufferGeometry, color: string, x = 0, y = 0, z = 0) {
  const m = new Mesh(geo, material(color));
  m.position.set(x, y, z);
  m.castShadow = m.receiveShadow = true;
  return m;
}
export function bloque(w: number, h: number, d: number, r: number, fuerza = 0.022, n = 26) {
  const g = new BoxGeometry(w, h, d, n, n, Math.max(8, Math.round(n / 2))), p = g.attributes.position;
  const v = new Vector3(), dentro = new Vector3(), lim = new Vector3(w / 2 - r, h / 2 - r, d / 2 - r), neg = lim.clone().negate();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    dentro.copy(v).clamp(neg, lim);
    v.sub(dentro).normalize().multiplyScalar(r).add(dentro);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  return amasar(g, fuerza);
}
const bola = (r: number, fuerza = 0.02) => amasar(new SphereGeometry(r, 40, 28), fuerza);
/** Churrito de plastilina entre dos puntos. */
function barra(a: [number, number, number], b: [number, number, number], r: number, color: string) {
  const p = new Vector3(...a), q = new Vector3(...b);
  const dir = q.clone().sub(p);
  const m = pieza(amasar(new CapsuleGeometry(r, dir.length(), 10, 22, 12), r * 0.11), color);
  m.position.copy(p).add(q).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new Vector3(0, 1, 0), dir.normalize());
  return m;
}

// ---------- Modelos ----------
export function ventana() {
  const g = new Group();
  g.add(
    pieza(bloque(2.5, 1.95, 0.44, 0.2), '#2f3a9e'),
    pieza(bloque(2.64, 0.54, 0.7, 0.25), '#8b95f5', 0, 0.76, 0),
    pieza(bola(0.11), '#ef5f4e', -0.98, 0.76, 0.36),
    pieza(bola(0.115), '#f6c63a', -0.68, 0.75, 0.36),
    pieza(bola(0.105), '#4cc79d', -0.39, 0.77, 0.36),
    barra([-0.42, 0.22, 0.26], [-0.85, -0.18, 0.26], 0.115, '#f7f1e6'),
    barra([-0.85, -0.18, 0.26], [-0.4, -0.58, 0.26], 0.115, '#f7f1e6'),
    barra([0.42, 0.24, 0.26], [0.86, -0.18, 0.26], 0.115, '#f7f1e6'),
    barra([0.86, -0.18, 0.26], [0.43, -0.6, 0.26], 0.115, '#f7f1e6'),
    barra([0.16, 0.3, 0.26], [-0.15, -0.68, 0.26], 0.115, '#f6c63a'),
  );
  return g;
}

export function marco() {
  const g = new Group();
  const x = 1.08, y = 0.82, v = '#23917c';
  g.add(
    pieza(bloque(2.16, 1.64, 0.24, 0.1), '#c9efe0'),
    barra([-x, y, 0.08], [x, y, 0.08], 0.075, v), barra([-x, -y, 0.08], [x, -y, 0.08], 0.075, v),
    barra([-x, -y, 0.08], [-x, y, 0.08], 0.075, v), barra([x, -y, 0.08], [x, y, 0.08], 0.075, v),
    barra([0.2, 0.42, 0.14], [0.72, 0.4, 0.14], 0.085, v), barra([0.2, 0.13, 0.14], [0.5, 0.14, 0.14], 0.085, v),
  );
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) g.add(pieza(bloque(0.32, 0.32, 0.34, 0.09, 0.02, 10), '#f7f1e6', sx * x, sy * y, 0.08));
  const circulo = pieza(bola(0.43, 0.03), '#4cc79d', -0.42, 0.12, 0.12);
  circulo.scale.z = 0.5;
  const f = new Shape();
  f.moveTo(0.08, -0.1); f.quadraticCurveTo(0, -0.02, 0.12, -0.05); f.lineTo(1.2, -0.46); f.quadraticCurveTo(1.34, -0.53, 1.2, -0.6);
  f.lineTo(0.76, -0.76); f.lineTo(0.56, -1.2); f.quadraticCurveTo(0.47, -1.36, 0.42, -1.18); f.closePath();
  const geo = new ExtrudeGeometry(f, { depth: 0.12, bevelSize: 0.1, bevelThickness: 0.13, bevelSegments: 12, curveSegments: 14 });
  g.add(circulo, pieza(geo, '#ef5f4e', 0.08, -0.04, 0.42));
  return g;
}

export function cubo() {
  const g = new Group();
  const s = 0.8, t = 0.4, largo = s * 2 + t, rosa = '#ee7fb0';
  for (const a of [-s, s]) for (const b of [-s, s]) {
    g.add(pieza(bloque(largo, t, t, 0.17, 0.022, 16), rosa, 0, a, b), pieza(bloque(t, largo, t, 0.17, 0.022, 16), rosa, a, 0, b), pieza(bloque(t, t, largo, 0.17, 0.022, 16), rosa, a, b, 0));
  }
  g.add(pieza(bola(0.6, 0.035), '#f6c63a'));
  return g;
}
