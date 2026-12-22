// Modelos y render de las pegatinas. No forma parte de la web: solo genera las imágenes (ver LEEME.md).
import * as T from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { cubo, marco, ventana } from './plastilina';

type P3 = [number, number, number];
const V = (p: P3) => new T.Vector3(...p);

// ---------- Texturas ----------
function textura(w: number, h: number, pinta: (c: CanvasRenderingContext2D) => void, color = false, rx = 1, ry = 1) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  pinta(c.getContext('2d')!);
  const t = new T.CanvasTexture(c);
  t.wrapS = t.wrapT = T.RepeatWrapping;
  t.repeat.set(rx, ry);
  t.anisotropy = 8;
  if (color) t.colorSpace = T.SRGBColorSpace;
  return t;
}
const grano = (tam: number, n: number, rx: number, ry = rx) => textura(512, 512, (c) => {
  c.fillStyle = '#888'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < n; i++) {
    const x = Math.random() * 512, y = Math.random() * 512, r = tam * (0.5 + Math.random());
    c.fillStyle = `rgb(${Math.random() > 0.5 ? '255 255 255' : '0 0 0'} / .16)`;
    for (const ox of [0, -512, 512]) { c.beginPath(); c.ellipse(x + ox, y, r, r * 0.7, Math.random() * 3, 0, 7); c.fill(); }
  }
}, false, rx, ry);
const veta = textura(512, 512, (c) => {
  c.fillStyle = '#a9683a'; c.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 260; i++) {
    c.strokeStyle = `rgb(${Math.random() > 0.55 ? '74 36 14' : '222 160 104'} / ${0.08 + Math.random() * 0.22})`;
    c.lineWidth = 0.6 + Math.random() * 2.4;
    const y = Math.random() * 512, a = Math.random() * 9;
    c.beginPath();
    for (let x = 0; x <= 512; x += 16) c.lineTo(x, y + Math.sin(x / 82 + y / 60) * a);
    c.stroke();
  }
}, true, 0.6, 0.6);
const hojas = textura(64, 512, (c) => {
  c.fillStyle = '#f6eed8'; c.fillRect(0, 0, 64, 512);
  for (let y = 0; y < 512; y += 3) { c.fillStyle = `rgb(120 96 56 / ${0.1 + Math.random() * 0.35})`; c.fillRect(0, y, 64, 1.2); }
}, true);

// ---------- Materiales ----------
const mat = (color: string, o: T.MeshPhysicalMaterialParameters = {}) => new T.MeshPhysicalMaterial({ color, roughness: 0.4, ...o });
const plastico = (c: string) => mat(c, { roughness: 0.42, clearcoat: 0.35, clearcoatRoughness: 0.35, bumpMap: grano(1.6, 9000, 2), bumpScale: 0.25 });
const brillante = (c: string) => mat(c, { roughness: 0.16, clearcoat: 1, clearcoatRoughness: 0.05 });
const goma = (c: string) => mat(c, { roughness: 0.78, bumpMap: grano(1.4, 9000, 2), bumpScale: 0.6 });
const metal = (c = '#d5d8e2', r = 0.22) => mat(c, { metalness: 1, roughness: r });
const cuero = (c: string, rep = 1.6) => mat(c, { roughness: 0.5, clearcoat: 0.25, clearcoatRoughness: 0.5, bumpMap: grano(6, 2600, rep), bumpScale: 2.2 });
const tela = (c: string) => mat(c, { roughness: 0.85, sheen: 0.6, sheenRoughness: 0.5, bumpMap: textura(128, 128, (k) => {
  k.fillStyle = '#777'; k.fillRect(0, 0, 128, 128);
  for (let i = 0; i < 128; i += 8) { k.fillStyle = 'rgb(255 255 255 / .35)'; k.fillRect(i, 0, 4, 128); k.fillStyle = 'rgb(0 0 0 / .35)'; k.fillRect(0, i, 128, 4); }
}, false, 9, 9), bumpScale: 0.8 });
const madera = () => mat('#ffffff', { map: veta, roughness: 0.45, clearcoat: 0.5, clearcoatRoughness: 0.25 });

// ---------- Piezas ----------
function m(g: T.BufferGeometry, material: T.Material | T.Material[], p: P3 = [0, 0, 0], r: P3 = [0, 0, 0]) {
  const o = new T.Mesh(g, material);
  o.position.set(...p); o.rotation.set(...r);
  o.castShadow = o.receiveShadow = true;
  return o;
}
const caja = (w: number, h: number, d: number, r: number) => new RoundedBoxGeometry(w, h, d, 6, r);
const cil = (r1: number, r2: number, h: number, n = 64) => new T.CylinderGeometry(r1, r2, h, n);
const torno = (pts: [number, number][], n = 72) => new T.LatheGeometry(pts.map(([x, y]) => new T.Vector2(x, y)), n);
/** Disco con el canto redondeado, eje Y. */
const disco = (r: number, h: number, b: number) => {
  const pts: [number, number][] = [[0, -h / 2]];
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([r - b + Math.sin(a) * b, -h / 2 + b - Math.cos(a) * b]); }
  for (let i = 0; i <= 8; i++) { const a = (i / 8) * Math.PI / 2; pts.push([r - b + Math.cos(a) * b, h / 2 - b + Math.sin(a) * b]); }
  pts.push([0, h / 2]);
  return torno(pts);
};
const tubo = (pts: P3[], r: number, cerrado = false) => new T.TubeGeometry(new T.CatmullRomCurve3(pts.map(V), cerrado), 90, r, 18, cerrado);
function barra(a: P3, b: P3, r: number, material: T.Material) {
  const d = V(b).sub(V(a)), o = m(new T.CapsuleGeometry(r, d.length(), 10, 24), material);
  o.position.copy(V(a)).add(V(b)).multiplyScalar(0.5);
  o.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), d.normalize());
  return o;
}
const extruir = (s: T.Shape, prof: number, bisel: number, seg = 12) =>
  new T.ExtrudeGeometry(s, { depth: prof, bevelSize: bisel, bevelThickness: bisel, bevelOffset: -bisel, bevelSegments: seg, curveSegments: 40 }).translate(0, 0, -prof / 2);
const grupo = (...o: T.Object3D[]) => { const g = new T.Group(); g.add(...o); return g; };

// ---------- Objetos ----------
function mando() {
  const s = new T.Shape();
  s.moveTo(-0.6, 0.72); s.lineTo(0.6, 0.72);
  s.bezierCurveTo(1.05, 0.86, 1.36, 0.62, 1.5, 0.1);
  s.bezierCurveTo(1.68, -0.5, 1.72, -1.12, 1.36, -1.16);
  s.bezierCurveTo(1.05, -1.18, 0.95, -0.62, 0.62, -0.5);
  s.lineTo(-0.62, -0.5);
  s.bezierCurveTo(-0.95, -0.62, -1.05, -1.18, -1.36, -1.16);
  s.bezierCurveTo(-1.72, -1.12, -1.68, -0.5, -1.5, 0.1);
  s.bezierCurveTo(-1.36, 0.62, -1.05, 0.86, -0.6, 0.72);
  const negro = plastico('#1c1e2c'), g = grupo(m(extruir(s, 0.22, 0.24, 16), plastico('#5b68ec')));
  const z = 0.35;
  for (const x of [-1, 1]) {
    g.add(m(caja(0.62, 0.3, 0.34, 0.12), negro, [x * 0.92, 0.72, -0.1], [0, 0, x * -0.14]));
    g.add(m(disco(0.31, 0.1, 0.05), negro, [x * 0.46, -0.2, z - 0.02], [Math.PI / 2, 0, 0]));
    g.add(m(new T.TorusGeometry(0.27, 0.025, 16, 60), metal('#aeb4cf'), [x * 0.46, -0.2, z + 0.04]));
    g.add(m(cil(0.1, 0.13, 0.2), negro, [x * 0.46, -0.2, z + 0.12], [Math.PI / 2, 0, 0]));
    g.add(m(torno([[0, 0.02], [0.13, 0.03], [0.18, 0.07], [0.215, 0.06], [0.225, 0], [0.19, -0.06], [0, -0.06]]), goma('#26293a'), [x * 0.46, -0.2, z + 0.24], [Math.PI / 2, 0, 0]));
  }
  g.add(m(disco(0.33, 0.06, 0.03), plastico('#4a56d2'), [-0.98, 0.26, z - 0.02], [Math.PI / 2, 0, 0]));
  g.add(m(caja(0.46, 0.16, 0.14, 0.035), negro, [-0.98, 0.26, z + 0.05]), m(caja(0.16, 0.46, 0.14, 0.035), negro, [-0.98, 0.26, z + 0.05]));
  const bot: [number, number, string][] = [[0, 0.19, '#ffce2e'], [0, -0.19, '#ff5a4c'], [-0.19, 0, '#2fd3a2'], [0.19, 0, '#f4f5ff']];
  for (const [x, y, c] of bot) g.add(m(disco(0.1, 0.14, 0.05), brillante(c), [0.98 + x, 0.26 + y, z + 0.04], [Math.PI / 2, 0, 0]));
  g.add(m(caja(0.66, 0.34, 0.05, 0.02), negro, [0, 0.4, z]), m(disco(0.075, 0.05, 0.02), brillante('#eef0ff'), [0, 0.06, z], [Math.PI / 2, 0, 0]));
  g.rotation.set(-0.5, 0.28, 0.1);
  return g;
}

function cascos() {
  const piel = cuero('#e2503f', 5), oscuro = cuero('#23202b', 3), plata = metal();
  const arco = (r: number, ini = 0) => Array.from({ length: 25 }, (_, i): P3 => { const a = ini + (Math.PI - ini * 2) * (i / 24); return [Math.cos(a) * r, Math.sin(a) * r * 1.08, 0]; });
  const banda = m(tubo(arco(1.22, 0.12), 0.1), piel); banda.scale.z = 2.3;
  const cojin = m(tubo(arco(1.1, 0.5), 0.11), oscuro); cojin.scale.z = 1.9;
  const g = grupo(banda, cojin);
  for (const x of [-1, 1]) {
    const c = grupo(
      m(disco(0.66, 0.3, 0.12), piel),
      m(disco(0.47, 0.08, 0.03), plata, [0, 0.16, 0]),
      m(disco(0.4, 0.06, 0.02), piel, [0, 0.19, 0]),
      m(new T.TorusGeometry(0.47, 0.19, 28, 72), oscuro, [0, -0.24, 0], [Math.PI / 2, 0, 0]),
      m(disco(0.4, 0.05, 0.02), tela('#15151d'), [0, -0.2, 0]),
    );
    c.rotation.z = -x * Math.PI / 2;
    c.position.set(x * 1.2, -0.55, 0);
    g.add(c, barra([x * 1.21, 0.2, 0], [x * 1.3, -0.42, 0], 0.055, plata), m(caja(0.2, 0.3, 0.36, 0.06), oscuro, [x * 1.22, 0.16, 0]));
  }
  g.rotation.set(0.14, 0.62, -0.06);
  return g;
}

function tele() {
  const pantalla = textura(640, 460, (c) => {
    const d = c.createLinearGradient(0, 0, 0, 460); d.addColorStop(0, '#2b3bd0'); d.addColorStop(0.55, '#8b5cf0'); d.addColorStop(1, '#ff8f7a');
    c.fillStyle = d; c.fillRect(0, 0, 640, 460);
    c.fillStyle = '#ffe39a'; c.beginPath(); c.arc(320, 270, 92, 0, 7); c.fill();
    c.fillStyle = '#2a1f6b'; c.beginPath(); c.moveTo(0, 460); c.lineTo(0, 330); c.lineTo(130, 240); c.lineTo(260, 350); c.lineTo(400, 230); c.lineTo(530, 330); c.lineTo(640, 270); c.lineTo(640, 460); c.fill();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(270, 150); c.lineTo(270, 290); c.lineTo(392, 220); c.fill();
    c.fillStyle = 'rgb(0 0 0 / .16)'; for (let y = 0; y < 460; y += 6) c.fillRect(0, y, 640, 2.4);
  }, true);
  const cristal = mat('#000000', { emissive: '#ffffff', emissiveMap: pantalla, emissiveIntensity: 0.85, roughness: 0.06, clearcoat: 1, clearcoatRoughness: 0.03 });
  const vidrio = new T.PlaneGeometry(1.5, 1.08, 40, 30), pos = vidrio.attributes.position;
  for (let i = 0; i < pos.count; i++) { const x = pos.getX(i) / 0.75, y = pos.getY(i) / 0.54; pos.setZ(i, 0.12 * (1 - x * x) * (1 - y * y)); }
  vidrio.computeVertexNormals();
  const plata = metal(), negro = plastico('#1b1b24');
  const g = grupo(
    m(caja(2.6, 1.72, 1.0, 0.16), madera()),
    m(caja(2.42, 1.54, 0.12, 0.06), plastico('#f0c23c'), [0, 0, 0.48]),
    m(caja(1.72, 1.3, 0.12, 0.06), negro, [-0.28, 0, 0.53]),
    m(vidrio, cristal, [-0.28, 0, 0.6]),
  );
  for (const y of [0.45, 0.05]) g.add(m(disco(0.17, 0.05, 0.02), plata, [0.89, y, 0.56], [Math.PI / 2, 0, 0]), m(disco(0.13, 0.16, 0.03), negro, [0.89, y, 0.63], [Math.PI / 2, 0, 0]), m(caja(0.03, 0.12, 0.02, 0.008), plata, [0.89, y + 0.05, 0.715]));
  for (let i = 0; i < 5; i++) g.add(m(caja(0.36, 0.035, 0.05, 0.015), negro, [0.89, -0.27 - i * 0.085, 0.55]));
  for (const x of [-1, 1]) {
    g.add(barra([0, 0.92, -0.1], [x * 0.72, 1.86, -0.15], 0.028, plata), m(new T.SphereGeometry(0.07, 32, 24), plata, [x * 0.73, 1.89, -0.15]));
    for (const z of [-0.3, 0.3]) g.add(m(cil(0.09, 0.05, 0.5), madera(), [x * 0.95, -1.04, z], [0, 0, x * 0.2]));
  }
  g.add(m(torno([[0.26, 0], [0.24, 0.1], [0.12, 0.17], [0, 0.18]]), negro, [0, 0.84, -0.1]));
  g.rotation.set(0.12, -0.42, 0.02);
  return g;
}

function libro() {
  const tapa = tela('#128a78'), oro = metal('#f2bd4a', 0.28), papel = mat('#ffffff', { map: hojas, roughness: 0.9 });
  const papelV = mat('#ffffff', { map: hojas.clone(), roughness: 0.9 }); papelV.map!.rotation = Math.PI / 2;
  const luna = new T.Shape(); luna.absarc(0, 0, 0.42, 0.75, 5.55, false); luna.absarc(0.2, 0.0, 0.31, 5.2, 1.08, true);
  const estrella = (r: number) => { const s = new T.Shape(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, k = i % 2 ? r * 0.32 : r; s[i ? 'lineTo' : 'moveTo'](Math.sin(a) * k, Math.cos(a) * k); } return s; };
  const fino = (s: T.Shape) => new T.ExtrudeGeometry(s, { depth: 0.02, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 3, curveSegments: 40 });
  const g = grupo(
    m(caja(1.9, 2.6, 0.07, 0.03), tapa, [0, 0, 0.27]), m(caja(1.9, 2.6, 0.07, 0.03), tapa, [0, 0, -0.27]),
    m(new T.CylinderGeometry(0.305, 0.305, 2.6, 48, 1, false, Math.PI, Math.PI), tapa, [-0.92, 0, 0]),
    m(new T.BoxGeometry(1.8, 2.44, 0.46), [papelV, papelV, papel, papel, papel, papel], [0, 0, 0]),
    m(fino(luna), oro, [0, 0.3, 0.305]), m(fino(estrella(0.17)), oro, [0.36, 0.42, 0.305]), m(fino(estrella(0.09)), oro, [0.52, 0.12, 0.305]),
    m(caja(1.0, 0.06, 0.03, 0.012), oro, [0, -0.5, 0.31]), m(caja(0.62, 0.05, 0.03, 0.012), oro, [0, -0.66, 0.31]),
    m(caja(0.17, 0.62, 0.025, 0.01), mat('#e23c3c', { roughness: 0.45, sheen: 1 }), [0.45, -1.42, 0.1], [0.12, 0, 0.05]),
  );
  for (const [w, h, x, y] of [[1.6, 0.025, 0.03, 1.14], [1.6, 0.025, 0.03, -1.14], [0.025, 2.3, -0.77, 0], [0.025, 2.3, 0.83, 0]] as const) g.add(m(caja(w, h, 0.02, 0.008), oro, [x, y, 0.307]));
  g.rotation.set(-0.42, -0.5, -0.16);
  return g;
}

function dibujar() {
  const amarillo = mat('#ffc21f', { roughness: 0.25, clearcoat: 1, clearcoatRoughness: 0.12 }), plata = metal();
  const l = grupo(
    m(cil(0.25, 0.25, 2.1, 6), amarillo, [0, 0.1, 0]),
    m(cil(0.262, 0.262, 0.36), metal('#d8c48a', 0.28), [0, 1.3, 0]),
    m(cil(0.235, 0.235, 0.12), goma('#f28a92'), [0, 1.52, 0]), m(new T.SphereGeometry(0.235, 40, 24, 0, 7, 0, Math.PI / 2), goma('#f28a92'), [0, 1.58, 0]),
    m(cil(0.25, 0.075, 0.5, 6), mat('#e9bd8a', { roughness: 0.8, bumpMap: veta, bumpScale: 1 }), [0, -1.2, 0]),
    m(cil(0.075, 0.012, 0.17, 32), mat('#23232b', { roughness: 0.35, metalness: 0.4 }), [0, -1.53, 0]),
  );
  for (const y of [1.18, 1.24, 1.36, 1.42]) l.add(m(new T.TorusGeometry(0.262, 0.016, 12, 60), metal('#c9b06c', 0.3), [0, y, 0], [Math.PI / 2, 0, 0]));
  l.rotation.set(0, 0.3, -0.66); l.position.z = 0.32;
  const p = grupo(
    m(torno([[0, -1.75], [0.05, -1.7], [0.09, -1.2], [0.155, -0.3], [0.165, 0.1], [0.12, 0.5], [0.11, 0.6]]), brillante('#c92f3f')),
    m(torno([[0.115, 0.55], [0.13, 0.62], [0.12, 0.7], [0.16, 1.05], [0.15, 1.1]]), plata),
    m(torno([[0.15, 1.05], [0.21, 1.25], [0.2, 1.42], [0.12, 1.62]]), mat('#6b4326', { roughness: 0.7, bumpMap: grano(1.2, 9000, 8, 0.4), bumpScale: 3 })),
    m(torno([[0.207, 1.33], [0.2, 1.46], [0.12, 1.66], [0.02, 1.86], [0, 1.88]]), brillante('#3b49e0')),
  );
  p.rotation.z = 0.66;
  return grupo(p, l);
}

function patin() {
  const s = new T.Shape();
  s.moveTo(-0.92, -0.55); s.lineTo(1.12, -0.55);
  s.bezierCurveTo(1.36, -0.5, 1.36, -0.08, 1.05, 0.06);
  s.bezierCurveTo(0.7, 0.2, 0.42, 0.24, 0.26, 0.56);
  s.bezierCurveTo(0.17, 0.8, 0.2, 1.2, 0.24, 1.55);
  s.bezierCurveTo(-0.05, 1.66, -0.5, 1.66, -0.78, 1.55);
  s.bezierCurveTo(-0.7, 1.0, -0.72, 0.5, -0.88, 0.2);
  s.bezierCurveTo(-1.02, -0.1, -1.0, -0.4, -0.92, -0.55);
  const suela = new T.Shape(); suela.moveTo(-1.0, 0); suela.lineTo(1.2, 0); suela.quadraticCurveTo(1.32, 0.09, 1.2, 0.17); suela.lineTo(-1.0, 0.17); suela.closePath();
  const piel = cuero('#8a76f2', 1.5), blanco = cuero('#fbf6ea', 2), plata = metal();
  const puntera = new T.Shape(); puntera.moveTo(0.72, -0.56); puntera.lineTo(1.12, -0.56); puntera.bezierCurveTo(1.39, -0.5, 1.39, -0.06, 1.05, 0.09); puntera.bezierCurveTo(0.94, 0.14, 0.86, 0.15, 0.78, 0.17); puntera.bezierCurveTo(0.62, -0.05, 0.6, -0.35, 0.72, -0.56);
  const talon = new T.Shape(); talon.moveTo(-0.94, -0.56); talon.lineTo(-0.35, -0.56); talon.bezierCurveTo(-0.4, -0.1, -0.55, 0.2, -0.86, 0.3); talon.bezierCurveTo(-1.06, -0.05, -1.03, -0.4, -0.94, -0.56);
  const g = grupo(
    m(extruir(s, 0.32, 0.26, 16), piel),
    m(extruir(puntera, 0.4, 0.24, 14), blanco), m(extruir(talon, 0.4, 0.24, 14), blanco),
    m(extruir(suela, 0.8, 0.05, 5), mat('#f3dfb4', { roughness: 0.7 }), [0, -0.7, 0]),
    m(caja(2.0, 0.09, 0.5, 0.03), plata, [0.05, -0.76, 0]),
    m(caja(1.08, 0.26, 0.9, 0.12), tela('#fff3dc'), [-0.27, 1.52, 0], [0, 0, 0]),
  );
  const cordon = mat('#ffffff', { roughness: 0.9 });
  for (let i = 0; i < 6; i++) {
    const k = i / 5, x = 0.72 - k * 0.5 + (i === 1 ? -0.06 : 0) - (i > 1 ? 0.05 : 0), y = [0.17, 0.27, 0.46, 0.72, 0.98, 1.24][i];
    const n = i < 2 ? [0.35, 0.93] : i === 2 ? [0.75, 0.66] : [1, 0.05];
    const px = x + n[0] * 0.02, py = y + n[1] * 0.03, q = i > 2 ? 0.22 : px;
    g.add(m(tubo([[q - n[0] * 0.2, py - n[1] * 0.12, 0.41], [q - n[0] * 0.03, py, 0.26], [q + n[0] * 0.03, py + 0.04, 0], [q - n[0] * 0.03, py + 0.06, -0.26]], 0.038), cordon));
    g.add(m(new T.TorusGeometry(0.05, 0.02, 12, 28), plata, [q - n[0] * 0.2, py - n[1] * 0.12, 0.42]));
  }
  for (const x of [-0.68, 0.72]) {
    g.add(m(caja(0.26, 0.24, 0.3, 0.06), plata, [x, -0.9, 0]), m(cil(0.05, 0.05, 1.05), plata, [x, -1.02, 0], [Math.PI / 2, 0, 0]));
    for (const z of [-0.38, 0.38]) {
      const cara = z > 0 ? 0.17 : -0.17;
      g.add(m(disco(0.33, 0.32, 0.09), mat('#ff5b4a', { roughness: 0.3, clearcoat: 0.6 }), [x, -1.02, z], [Math.PI / 2, 0, 0]),
        m(disco(0.17, 0.05, 0.015), plata, [x, -1.02, z + cara], [Math.PI / 2, 0, 0]), m(disco(0.08, 0.1, 0.02), metal('#7b7f92'), [x, -1.02, z + cara], [Math.PI / 2, 0, 0]));
    }
  }
  g.add(m(cil(0.17, 0.12, 0.26), goma('#ff5b4a'), [1.2, -0.86, 0], [0, 0, 0.6]));
  g.rotation.set(0.16, -0.42, 0.06);
  return g;
}

function pesa() {
  const acero = metal('#dfe2ea', 0.16), negro = goma('#24252f');
  const agarre = mat('#b9bdc9', { metalness: 1, roughness: 0.38, bumpScale: 5, bumpMap: textura(64, 64, (c) => { c.fillStyle = '#fff'; c.fillRect(0, 0, 64, 64); c.strokeStyle = '#000'; c.lineWidth = 9; for (const d of [-64, 0, 64]) { c.beginPath(); c.moveTo(d, 0); c.lineTo(d + 64, 64); c.moveTo(d + 64, 0); c.lineTo(d, 64); c.stroke(); } }, false, 18, 12) });
  const g = grupo(m(cil(0.12, 0.12, 3.3), acero), m(torno([[0.13, -0.55], [0.165, -0.3], [0.175, 0], [0.165, 0.3], [0.13, 0.55]]), agarre));
  for (const y of [-1, 1]) {
    g.add(m(disco(0.22, 0.12, 0.04), acero, [0, y * 0.62, 0]));
    const pl: [number, number, number, T.Material][] = [[0.86, 0.26, 0.82, negro], [0.7, 0.22, 1.07, mat('#4651cd', { roughness: 0.5, clearcoat: 0.4 })], [0.52, 0.18, 1.28, mat('#ff5b4a', { roughness: 0.5, clearcoat: 0.4 })]];
    for (const [r, h, p, k] of pl) g.add(m(disco(r, h, 0.06), k, [0, y * p, 0]), m(new T.TorusGeometry(r * 0.8, 0.018, 12, 72), k, [0, y * (p + h / 2), 0], [Math.PI / 2, 0, 0]));
    g.add(m(disco(0.23, 0.16, 0.05), acero, [0, y * 1.45, 0]), m(disco(0.15, 0.08, 0.03), acero, [0, y * 1.63, 0]));
  }
  const e = grupo(g);
  g.rotation.z = Math.PI / 2 + 0.38;
  e.rotation.set(0.3, 0.62, 0);
  return e;
}

function camara() {
  const plata = metal('#d9dce4', 0.3), piel = cuero('#25232d', 4), negro = plastico('#17171f'), F: P3 = [Math.PI / 2, 0, 0];
  const visor = new T.Shape();
  visor.moveTo(-0.62, 0); visor.lineTo(0.62, 0); visor.lineTo(0.4, 0.42); visor.lineTo(-0.4, 0.42); visor.closePath();
  const g = grupo(
    m(caja(3, 1.8, 0.74, 0.16), plata),
    m(caja(3.05, 1.1, 0.8, 0.12), piel, [0, -0.12, 0]),
    m(extruir(visor, 0.56, 0.06, 8), plata, [0, 0.86, 0]),
    m(caja(0.62, 0.24, 0.06, 0.03), negro, [0, 1.06, 0.35]),
    m(caja(0.5, 0.15, 0.04, 0.02), brillante('#7f8cff'), [0, 1.06, 0.385]),
  );
  // Objetivo
  g.add(
    m(disco(0.88, 0.16, 0.05), plata, [0, -0.1, 0.44], F),
    m(disco(0.78, 0.34, 0.05), negro, [0, -0.1, 0.62], F),
    m(disco(0.8, 0.12, 0.04), plata, [0, -0.1, 0.84], F),
    m(disco(0.7, 0.34, 0.05), negro, [0, -0.1, 1], F),
    m(new T.TorusGeometry(0.62, 0.07, 24, 90), plata, [0, -0.1, 1.18]),
    m(torno([[0.6, 0.02], [0.42, -0.08], [0, -0.1]]), negro, [0, -0.1, 1.2], F),
  );
  for (let i = 0; i < 44; i++) { const a = (i / 44) * Math.PI * 2; g.add(m(caja(0.045, 0.05, 0.22, 0.012), negro, [Math.cos(a) * 0.785, -0.1 + Math.sin(a) * 0.785, 0.62], [0, 0, a])); }
  const reflejo = textura(400, 400, (k) => {
    const d = k.createRadialGradient(150, 130, 10, 200, 200, 210); d.addColorStop(0, '#b7a4ff'); d.addColorStop(0.3, '#4651cd'); d.addColorStop(0.65, '#1a1c55'); d.addColorStop(1, '#07070f');
    k.fillStyle = d; k.fillRect(0, 0, 400, 400);
    k.fillStyle = 'rgb(255 160 130 / .45)'; k.beginPath(); k.ellipse(262, 272, 46, 30, -0.7, 0, 7); k.fill();
    k.fillStyle = 'rgb(255 255 255 / .85)'; k.beginPath(); k.ellipse(135, 118, 34, 20, -0.7, 0, 7); k.fill();
  }, true);
  const lente = new T.CircleGeometry(0.5, 64), p = lente.attributes.position;
  for (let i = 0; i < p.count; i++) p.setZ(i, 0.1 * (1 - (p.getX(i) ** 2 + p.getY(i) ** 2) / 0.25));
  lente.computeVertexNormals();
  g.add(m(lente, mat('#000000', { emissive: '#ffffff', emissiveMap: reflejo, emissiveIntensity: 0.9, roughness: 0.05, clearcoat: 1, clearcoatRoughness: 0.03 }), [0, -0.1, 1.15]));
  // Mandos de arriba, disparador y detalles del frente
  g.add(
    m(disco(0.27, 0.2, 0.04), plata, [-1.02, 0.99, 0]), m(disco(0.2, 0.12, 0.03), negro, [-1.02, 1.12, 0]),
    m(disco(0.24, 0.24, 0.04), negro, [0.92, 1, -0.06]), m(disco(0.17, 0.06, 0.02), plata, [0.92, 1.13, -0.06]),
    m(disco(0.13, 0.12, 0.03), plata, [1.3, 0.94, 0.12]), m(disco(0.095, 0.14, 0.04), brillante('#ff5a4c'), [1.3, 1.02, 0.12]),
    m(disco(0.1, 0.06, 0.02), brillante('#ff5a4c'), [-1.2, 0.66, 0.37], F),
    m(caja(0.42, 0.2, 0.05, 0.03), negro, [1.12, 0.63, 0.37]), m(caja(0.32, 0.12, 0.04, 0.02), brillante('#ffce2e'), [1.12, 0.63, 0.395]),
  );
  for (const x of [-1, 1]) g.add(m(new T.TorusGeometry(0.11, 0.03, 14, 40), plata, [x * 1.55, 0.6, 0.05], [0, 0.5, 0]));
  g.rotation.set(0.2, -0.42, 0.03);
  return g;
}

function chincheta() {
  const rojo = brillante('#e0322f');
  const g = grupo(m(torno([[0, 0.62], [0.36, 0.6], [0.4, 0.53], [0.36, 0.46], [0.22, 0.38], [0.18, 0.1], [0.22, -0.14], [0.42, -0.24], [0.5, -0.32], [0.46, -0.4], [0, -0.42]]), rojo), m(cil(0.035, 0.008, 0.75, 24), metal(), [0, -0.78, 0]));
  g.rotation.set(0.75, 0, -0.42);
  return g;
}
function clip() {
  const g = m(tubo([[0.28, -0.9, 0.04], [0.28, 0.75, 0.04], [0.2, 1.0, 0.03], [0, 1.1, 0], [-0.2, 1.0, 0], [-0.28, 0.75, 0], [-0.28, -1.0, 0], [-0.18, -1.24, 0], [0.03, -1.34, 0], [0.26, -1.24, 0], [0.4, -1.0, 0], [0.4, 0.95, 0], [0.28, 1.25, 0], [0.02, 1.38, 0], [-0.26, 1.25, 0], [-0.4, 0.95, 0], [-0.4, -0.7, 0]], 0.042), metal('#dfe3ee', 0.14));
  return grupo(g);
}
function pinza() {
  const s = new T.Shape();
  s.moveTo(-0.2, -1.25); s.lineTo(0.2, -1.25); s.lineTo(0.23, 0.5); s.quadraticCurveTo(0.23, 1.3, 0.12, 1.32); s.lineTo(-0.12, 1.32); s.quadraticCurveTo(-0.23, 1.3, -0.23, 0.5); s.closePath();
  const plata = metal('#d5d8e2', 0.25), g = grupo(m(extruir(s, 0.16, 0.05, 6), madera(), [0, 0, 0.12]), m(extruir(s, 0.16, 0.05, 6), madera(), [0, 0, -0.16]));
  for (let i = 0; i < 4; i++) g.add(m(caja(0.56, 0.05, 0.12, 0.022), plata, [0, 0.12 + i * 0.062, 0.25]));
  for (const x of [-1, 1]) g.add(m(new T.TorusGeometry(0.12, 0.035, 12, 40), plata, [x * 0.29, 0.2, 0.08], [0, Math.PI / 2, 0]));
  g.rotation.set(0.12, -0.16, 0);
  return g;
}
const SIN_BORDE = ['chincheta', 'clip', 'pinza'];
const AJUSTADAS = ['pinza'];

const girado = (g: T.Group, r: P3) => { g.rotation.set(...r); g.traverse((o) => { o.castShadow = o.receiveShadow = true; }); return grupo(g); };
export const modelos: Record<string, () => T.Object3D> = {
  mando, cascos, tele, libro, lapiz: dibujar, patin, pesa, camara, chincheta, clip, pinza,
  codigo: () => girado(ventana(), [0.12, 0.4, 0]), cursor: () => girado(marco(), [0.1, -0.38, 0]), cubo: () => girado(cubo(), [0.55, -0.62, 0.08]),
};

// ---------- Render y troquelado ----------

export async function renderizar(nombres = Object.keys(modelos)) {
  const R = new T.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
  R.setSize(1400, 1400, false);
  R.toneMapping = T.NeutralToneMapping;
  R.shadowMap.enabled = true;
  R.shadowMap.type = T.PCFSoftShadowMap;
  const env = new T.PMREMGenerator(R).fromScene(new RoomEnvironment(), 0.03).texture;
  const salida: { nombre: string; blob: Blob; lienzo: HTMLCanvasElement; pliegue: number }[] = [];
  for (const nombre of nombres) {
    const suelta = SIN_BORDE.includes(nombre), LADO = suelta ? 240 : 720, BORDE = suelta ? 0 : 26;
    const E = new T.Scene();
    E.environment = env; E.environmentIntensity = 0.62;
    const sol = new T.DirectionalLight('#fff4e2', 2.6);
    sol.position.set(-3.5, 5.5, 6); sol.castShadow = true;
    sol.shadow.mapSize.set(4096, 4096); sol.shadow.radius = 5; sol.shadow.normalBias = 0.025;
    Object.assign(sol.shadow.camera, { left: -3, right: 3, top: 3, bottom: -3, near: 1, far: 16 });
    const canto = new T.DirectionalLight('#a9b6ff', 1.4); canto.position.set(5, 1, -2);
    E.add(sol, canto, new T.HemisphereLight('#ffffff', '#c9bfb4', 0.5), modelos[nombre]());
    const cam = new T.PerspectiveCamera(24, 1, 1, 40); cam.position.z = 11.5;
    R.render(E, cam);
    // Recorte a la silueta
    const w = 1400, a = document.createElement('canvas'); a.width = a.height = w;
    const ac = a.getContext('2d', { willReadFrequently: true })!; ac.drawImage(R.domElement, 0, 0);
    const d = ac.getImageData(0, 0, w, w).data;
    let x0 = w, x1 = 0, y0 = w, y1 = 0;
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) if (d[(y * w + x) * 4 + 3] > 8) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const util = LADO - (BORDE + 6) * 2, k = util / Math.max(x1 - x0, y1 - y0), dw = (x1 - x0) * k, dh = (y1 - y0) * k;
    const arte = document.createElement('canvas'); arte.width = arte.height = LADO;
    const tc = arte.getContext('2d')!; tc.imageSmoothingQuality = 'high';
    tc.drawImage(a, x0, y0, x1 - x0, y1 - y0, (LADO - dw) / 2, (LADO - dh) / 2, dw, dh);
    // Borde blanco: silueta dilatada
    const sil = document.createElement('canvas'); sil.width = sil.height = LADO;
    const sc = sil.getContext('2d')!; sc.drawImage(arte, 0, 0); sc.globalCompositeOperation = 'source-in'; sc.fillStyle = '#fbfbfd'; sc.fillRect(0, 0, LADO, LADO);
    const fin = document.createElement('canvas'); fin.width = fin.height = LADO;
    const fc = fin.getContext('2d', { willReadFrequently: true })!;
    if (!suelta) for (const r of [BORDE, BORDE * 0.6, BORDE * 0.3]) for (let i = 0; i < 96; i++) fc.drawImage(sil, Math.cos(i / 96 * 2 * Math.PI) * r, Math.sin(i / 96 * 2 * Math.PI) * r);
    fc.drawImage(arte, 0, 0);
    // Hasta dónde llega la silueta hacia abajo a la derecha: ahí se despega la esquina
    const f = fc.getImageData(0, 0, LADO, LADO).data;
    let max = 0;
    for (let y = 0; y < LADO; y++) for (let x = 0; x < LADO; x++) if (f[(y * LADO + x) * 4 + 3] > 128) max = Math.max(max, x + y);
    if (AJUSTADAS.includes(nombre)) {
      const corte = fc.getImageData((LADO - dw) / 2 - 1, (LADO - dh) / 2 - 1, dw + 2, dh + 2);
      fin.width = corte.width; fin.height = corte.height; fc.putImageData(corte, 0, 0);
    }
    const blob = await new Promise<Blob>((ok) => fin.toBlob((b) => ok(b!), 'image/webp', 0.92));
    salida.push({ nombre, blob, lienzo: fin, pliegue: Math.round((max / LADO) * 100) });
  }
  R.dispose();
  return salida;
}

// ---------- Texturas de fondo ----------
const azar = (x: number, y: number, k = 0) => { const n = Math.sin(x * 127.1 + y * 311.7 + k * 74.7) * 43758.5453; return n - Math.floor(n); };
const suave = (t: number) => t * t * (3 - 2 * t);
/** Ruido de valor; px y py son el periodo, para que la imagen se repita sin costuras. */
function ruido(x: number, y: number, px = 1e6, py = 1e6, k = 0) {
  const xi = Math.floor(x), yi = Math.floor(y), u = suave(x - xi), v = suave(y - yi);
  const a = (i: number, j: number) => azar(((i % px) + px) % px, ((j % py) + py) % py, k);
  return (a(xi, yi) * (1 - u) + a(xi + 1, yi) * u) * (1 - v) + (a(xi, yi + 1) * (1 - u) + a(xi + 1, yi + 1) * u) * v;
}
function pixeles(w: number, h: number, f: (x: number, y: number) => [number, number, number]) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!, d = g.createImageData(w, h);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const p = f(x, y), i = (y * w + x) * 4; d.data[i] = p[0]; d.data[i + 1] = p[1]; d.data[i + 2] = p[2]; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
  return c;
}
/** Celdas irregulares: distancia al borde y número de celda. */
function celda(x: number, y: number, n: number, k: number) {
  const xi = Math.floor(x), yi = Math.floor(y); let a = 9, b = 9, id = 0;
  for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) {
    const cx = (xi + i + n) % n, cy = (yi + j + n) % n;
    const dx = xi + i + azar(cx, cy, k) - x, dy = yi + j + azar(cx, cy, k + 1) - y, d = dx * dx + dy * dy;
    if (d < a) { b = a; a = d; id = azar(cx, cy, k + 2); } else if (d < b) b = d;
  }
  return [Math.sqrt(b) - Math.sqrt(a), id];
}
function corcho() {
  const L = 800;
  const alto = (x: number, y: number) => {
    const wx = x + ruido(x / 10, y / 10, L / 10, L / 10, 1) * 9, wy = y + ruido(x / 10, y / 10, L / 10, L / 10, 2) * 9;
    const [g, id] = celda(wx / 20, wy / 20, L / 20, 3), [p, id2] = celda(wx / 8, wy / 8, L / 8, 8);
    return { h: Math.min(g * 3, 1) * 0.55 + Math.min(p * 3, 1) * 0.45, id, id2 };
  };
  return pixeles(L, L, (x, y) => {
    const a = alto(x, y), luz = (a.h - alto(x + 1.5, y + 1.5).h) * -34;
    let t = 0.48 + (a.id - 0.5) * 0.3 + (a.id2 - 0.5) * 0.3 + (a.h - 0.6) * 0.22;
    if (a.id2 > 0.93) t -= 0.3;
    const g = (azar(x, y, 5) - 0.5) * 12;
    return [128 + t * 134 + luz + g, 80 + t * 118 + luz + g, 40 + t * 88 + luz + g];
  });
}
function tablones() {
  const W = 2000, H = 1200, N = 6, A = H / N;
  return pixeles(W, H, (x, y) => {
    const n = Math.floor(y / A), v = y - n * A, dx = x + azar(n, 9) * 5000;
    const onda = ruido(dx / 420, v / 70 + n * 40) * 5 + ruido(dx / 130, v / 26 + n * 90) * 1.1;
    const anillo = Math.pow(0.5 + 0.5 * Math.sin((v / 26 + onda) * 6.28), 2.2);
    const poro = Math.pow(ruido(dx / 46, y * 0.95, 1e6, 1e6, 3), 5), fibra = ruido(dx / 90, y / 2.2, 1e6, 1e6, 4);
    let t = 0.66 + (azar(n, 2) - 0.5) * 0.2 - anillo * 0.2 - poro * 0.42 + (fibra - 0.5) * 0.24;
    const borde = Math.min(v, A - 1 - v);
    if (borde < 2.5) t -= 0.62 - borde * 0.14; else if (v < 6) t += 0.1;
    const g = (azar(x, y, 6) - 0.5) * 7;
    return [92 + t * 156 + g, 54 + t * 132 + g, 26 + t * 98 + g];
  });
}
const papel = () => pixeles(512, 512, (x, y) => {
  const f = (a: number, b: number) => ruido(a / 4, b / 4, 128, 128, 1) + ruido(a / 2, b / 2, 256, 256, 2) * 0.6 + ruido(a / 32, b / 32, 16, 16, 3) * 0.7;
  const v = 247 + (f(x, y) - f(x + 1, y + 1)) * 13 + (ruido(x / 64, y / 64, 8, 8, 4) - 0.5) * 6 + (azar(x, y) - 0.5) * 3;
  return [v, v, v];
});
/** Sarga vaquera: hilos en diagonal, con irregularidades verticales. */
const vaquero = () => pixeles(512, 512, (x, y) => {
  const diag = (x + y * 2) % 8 / 8, hilo = 0.5 + 0.5 * Math.sin(diag * 6.283), trama = 0.5 + 0.5 * Math.sin(x * 6.283 / 4);
  const grueso = ruido(x / 2, y / 64, 256, 8, 1) - 0.5, nube = ruido(x / 64, y / 64, 8, 8, 2) - 0.5, g = azar(x, y, 3) - 0.5;
  const t = 0.34 + hilo * 0.26 + trama * 0.07 + grueso * 0.24 + nube * 0.12 + g * 0.16;
  return [28 + t * 118, 40 + t * 128, 92 + t * 138];
});
export async function texturas() {
  const r = [];
  for (const [nombre, lienzo] of [['corcho', corcho()], ['madera', tablones()], ['papel', papel()], ['vaquero', vaquero()]] as const)
    r.push({ nombre, lienzo, blob: await new Promise<Blob>((ok) => lienzo.toBlob((b) => ok(b!), 'image/webp', nombre === 'papel' ? 0.85 : 0.8)) });
  return r;
}
