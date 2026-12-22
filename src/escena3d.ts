import {
  BufferGeometry, CanvasTexture, Color, DirectionalLight, DoubleSide, Euler, Float32BufferAttribute, Group, HemisphereLight, Mesh,
  MeshStandardMaterial, NeutralToneMapping, PCFSoftShadowMap, PerspectiveCamera, PlaneGeometry, PMREMGenerator, Raycaster,
  RepeatWrapping, Scene, ShadowMaterial, Vector2, Vector3, WebGLRenderer,
} from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

// ---------- Papel ----------
/** Fibras y grano del papel. */
function fibras() {
  const c = document.createElement('canvas');
  c.width = c.height = 512;
  const g = c.getContext('2d')!;
  let semilla = 11;
  const r = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  g.fillStyle = '#808080'; g.fillRect(0, 0, 512, 512);
  for (let i = 0; i < 9000; i++) { g.fillStyle = `rgb(${r() > 0.5 ? '0 0 0' : '255 255 255'} / .13)`; g.fillRect(r() * 512, r() * 512, 1 + r() * 2, 1 + r() * 2); }
  for (let i = 0; i < 500; i++) {
    const x = r() * 512, y = r() * 512, a = r() * 6.3, l = 6 + r() * 16;
    g.strokeStyle = `rgb(${r() > 0.5 ? '0 0 0' : '255 255 255'} / .16)`;
    g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + Math.cos(a) * l * 0.5 + 3, y + Math.sin(a) * l * 0.5, x + Math.cos(a) * l, y + Math.sin(a) * l); g.stroke();
  }
  const t = new CanvasTexture(c);
  t.wrapS = t.wrapT = RepeatWrapping;
  t.anisotropy = 8;
  return t;
}
let papel: MeshStandardMaterial | undefined;
/** Color por cara, reverso blanco y dobleces algo gastados. */
function material() {
  if (papel) return papel;
  papel = new MeshStandardMaterial({ vertexColors: true, side: DoubleSide, roughness: 0.88, bumpMap: fibras(), bumpScale: 1.3 });
  papel.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader
      .replace('#include <common>', '#include <common>\nattribute float filo;\nvarying float vFilo;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\nvFilo = filo;');
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vFilo;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        if (!gl_FrontFacing) diffuseColor.rgb = vec3(.9, .87, .8);
        diffuseColor.rgb *= mix(.9, 1., smoothstep(0., .2, vFilo));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(1.), .42 * (1. - smoothstep(.004, .02, vFilo)));`);
  };
  return papel;
}

type P = [number, number, number];
/** Una cara: su color y sus esquinas, en sentido antihorario vistas de frente. */
type Cara = [string, ...P[]];
const v = (p: P) => new Vector3(...p);

/** Construye una figura a partir de sus caras. Con `hacia`, todas miran hacia fuera de ese punto. */
function plegar(caras: Cara[], hacia?: P) {
  const pos: number[] = [], nor: number[] = [], uv: number[] = [], col: number[] = [], filo: number[] = [];
  for (const [color, ...esquinas] of caras) {
    const e = esquinas.map(v), tinte = new Color(color), centro = new Vector3(), n = new Vector3();
    e.forEach((a, i) => { centro.add(a); n.add(a.clone().cross(e[(i + 1) % e.length])); });
    centro.divideScalar(e.length); n.normalize();
    if (hacia && n.dot(centro.clone().sub(v(hacia))) < 0) { e.reverse(); n.negate(); }
    const eje = e[1].clone().sub(e[0]).normalize(), otro = n.clone().cross(eje);
    const punto = (q: Vector3, d: number) => {
      // La hoja se comba un poco hacia los bordes, así cada cara tiene su degradado
      const m = n.clone().addScaledVector(q.clone().sub(centro).normalize(), q === centro ? 0 : 0.13).normalize();
      pos.push(q.x, q.y, q.z); nor.push(m.x, m.y, m.z); uv.push(q.dot(eje) / 1.7, q.dot(otro) / 1.7); col.push(tinte.r, tinte.g, tinte.b); filo.push(d);
    };
    e.forEach((a, i) => {
      const b = e[(i + 1) % e.length], lado = b.clone().sub(a);
      punto(centro, centro.clone().sub(a).cross(lado).length() / lado.length()); punto(a, 0); punto(b, 0);
    });
  }
  const g = new BufferGeometry();
  for (const [nombre, datos, t] of [['position', pos, 3], ['normal', nor, 3], ['uv', uv, 2], ['color', col, 3], ['filo', filo, 1]] as const) g.setAttribute(nombre, new Float32BufferAttribute(datos, t));
  const m = new Mesh(g, material());
  m.castShadow = m.receiveShadow = true;
  return m;
}
/** Tira de papel doblada a lo largo, con lomo en el centro. */
function tira(puntos: P[], ancho: number, alto: number, color: string): Cara[] {
  const q = puntos.map(v), fin = q.length - 1;
  const dir = q.slice(1).map((b, i) => b.clone().sub(q[i]).setZ(0).normalize());
  const izq: P[] = [], der: P[] = [], lomo: P[] = [];
  q.forEach((p, i) => {
    const a = dir[Math.max(0, i - 1)], b = dir[Math.min(fin - 1, i)];
    const n = new Vector3(-a.y - b.y, a.x + b.x, 0).normalize();
    const w = ancho / 2 / Math.max(0.45, n.x * -b.y + n.y * b.x), s = i === 0 ? ancho * 0.4 : i === fin ? -ancho * 0.4 : 0;
    izq.push([p.x + n.x * w, p.y + n.y * w, p.z]); der.push([p.x - n.x * w, p.y - n.y * w, p.z]);
    lomo.push([p.x + b.x * s, p.y + b.y * s, p.z + alto]);
  });
  const caras: Cara[] = [[color, izq[0], der[0], lomo[0]], [color, der[fin], izq[fin], lomo[fin]]];
  for (let i = 0; i < fin; i++) caras.push([color, der[i], der[i + 1], lomo[i + 1], lomo[i]], [color, lomo[i], lomo[i + 1], izq[i + 1], izq[i]]);
  return caras;
}
/** Pirámide baja de `n` lados, mirando de frente. */
function punta(x: number, y: number, z: number, r: number, alto: number, color: string, n = 4, giro = 0): Cara[] {
  const p = (k: number): P => [x + Math.cos((k / n) * Math.PI * 2 + giro) * r, y + Math.sin((k / n) * Math.PI * 2 + giro) * r, z];
  return Array.from({ length: n }, (_, k) => [color, p(k), p(k + 1), [x, y, z + alto]]);
}
/** Tramo de tubo de seis caras entre dos alturas. */
function tubo(r1: number, y1: number, r2: number, y2: number, color: string): Cara[] {
  const p = (k: number, r: number, y: number): P => [Math.sin((k / 6) * Math.PI * 2) * r, y, Math.cos((k / 6) * Math.PI * 2) * r];
  return Array.from({ length: 6 }, (_, k) => {
    const c: Cara = [color];
    if (r1) c.push(p(k, r1, y1));
    c.push(p(k, r2, y2));
    if (r2) c.push(p(k + 1, r2, y2));
    c.push(p(k + 1, r1, y1));
    return c;
  });
}

// ---------- Figuras ----------
/** Hoja azul con la solapa de arriba y dos esquinas dobladas. */
function ventana() {
  const X = 1.3, Y = 1.02, S = 0.44, azul = '#2f3cb0', claro = '#8d97fa', crema = '#fbf4e4';
  const fondo = (x: number) => 0.12 - 0.3 * (Math.abs(x) / X);
  const solapa = (x: number, y: number) => fondo(x) + 0.03 + (0.2 * (Y - y)) / (Y - S);
  const caras: Cara[] = [
    [azul, [0, Y, fondo(0)], [-X, Y, fondo(X)], [-X, -0.56, fondo(X)], [-0.84, -Y, fondo(0.84)], [0, -Y, fondo(0)]],
    [azul, [0, -Y, fondo(0)], [0.84, -Y, fondo(0.84)], [X, -0.56, fondo(X)], [X, Y, fondo(X)], [0, Y, fondo(0)]],
    [claro, [-X, -0.56, fondo(X)], [-0.84, -Y, fondo(0.84)], [-0.82, -0.54, fondo(0.84) + 0.2]],
    [claro, [0.84, -Y, fondo(0.84)], [X, -0.56, fondo(X)], [0.82, -0.54, fondo(0.84) + 0.2]],
    [claro, [0, Y, solapa(0, Y)], [-X, Y, solapa(X, Y)], [-X, S, solapa(X, S)], [0, S, solapa(0, S)]],
    [claro, [0, S, solapa(0, S)], [X, S, solapa(X, S)], [X, Y, solapa(X, Y)], [0, Y, solapa(0, Y)]],
  ];
  ['#f0604e', '#f8c93c', '#45c79b'].forEach((c, i) => { const x = -1.03 + i * 0.32; caras.push(...punta(x, 0.74, solapa(x, 0.66) + 0.02, 0.145, 0.12, c)); });
  const z = 0.06;
  caras.push(
    ...tira([[-0.4, 0.24, z + 0.06], [-0.84, -0.17, z - 0.04], [-0.4, -0.6, z + 0.06]], 0.23, 0.15, crema),
    ...tira([[0.4, 0.24, z + 0.06], [0.84, -0.17, z - 0.04], [0.4, -0.6, z + 0.06]], 0.23, 0.15, crema),
    ...tira([[-0.15, -0.72, 0.17], [0.15, 0.34, 0.17]], 0.23, 0.15, '#f8c93c'),
  );
  return new Group().add(plegar(caras));
}

/** Marco con los cuatro bordes doblados hacia dentro y un avión de papel como cursor. */
function marco() {
  const X = 1.22, Y = 0.95, b = 0.27, l = 0.15, verde = '#1f9a81', menta = '#d3f3e6', rojo = '#f0604e';
  const caras: Cara[] = [
    [menta, [-X, Y, 0], [-X, -Y, 0], [X, -Y, 0]], [menta, [X, -Y, 0], [X, Y, 0], [-X, Y, 0]],
    [verde, [-X, Y, 0.02], [-X + b, Y - b, l], [X - b, Y - b, l], [X, Y, 0.02]],
    [verde, [X, -Y, 0.02], [X - b, -Y + b, l], [-X + b, -Y + b, l], [-X, -Y, 0.02]],
    [verde, [-X, -Y, 0.02], [-X + b, -Y + b, l], [-X + b, Y - b, l], [-X, Y, 0.02]],
    [verde, [X, Y, 0.02], [X - b, Y - b, l], [X - b, -Y + b, l], [X, -Y, 0.02]],
    ...punta(-0.42, 0.1, 0.05, 0.42, 0.24, '#45c79b', 8, Math.PI / 8),
    ...tira([[0.1, 0.38, 0.05], [0.74, 0.38, 0.05]], 0.17, 0.1, verde), ...tira([[0.1, 0.09, 0.05], [0.5, 0.09, 0.05]], 0.17, 0.1, verde),
  ];
  for (const x of [-X, X]) for (const y of [-Y, Y]) caras.push(...punta(x, y, 0.09, 0.25, 0.17, '#fbf4e4', 4, Math.PI / 4));
  const T: P = [0, 0.92, 0], N: P = [0, -0.36, 0.36], cola = (s: number): P => [s * 0.2, -0.5, 0.04], ala = (s: number): P => [s * 0.72, -0.72, 0.16];
  const avion = plegar([[rojo, T, cola(-1), N], [rojo, T, ala(-1), cola(-1)], [rojo, T, N, cola(1)], [rojo, T, cola(1), ala(1)]]);
  avion.rotation.set(-0.1, 0.12, 0.66);
  avion.position.set(0.66, -0.66, 0.5);
  return new Group().add(plegar(caras), avion);
}

/** Lápiz de seis caras y un trazo doblado en zigzag. */
function lapiz() {
  const madera = '#f3d6ab', amarillo = '#f8c93c', eje: P = [0, 0, 0];
  const cuerpo: Cara[] = [
    ...tubo(0.4, 0.92, 0.4, -0.66, amarillo), ...tubo(0.45, 1.2, 0.45, 0.9, '#aab3f8'), ...tubo(0.45, 0.9, 0.39, 0.86, '#aab3f8'),
    ...tubo(0.39, 1.2, 0.36, 1.2, '#aab3f8'), ...tubo(0.3, 1.5, 0.39, 1.2, '#f58a97'), ...tubo(0, 1.6, 0.3, 1.5, '#f58a97'),
    ...tubo(0.4, -0.66, 0.13, -1.26, madera), ...tubo(0.15, -1.22, 0, -1.56, '#2b2d62'),
  ];
  // Solapas amarillas que bajan sobre la punta
  for (let k = 0; k < 6; k++) {
    const p = (a: number, r: number, y: number): P => [Math.sin((a / 6) * Math.PI * 2) * r, y, Math.cos((a / 6) * Math.PI * 2) * r];
    cuerpo.push([amarillo, p(k, 0.405, -0.65), p(k + 0.5, 0.29, -0.98), p(k + 1, 0.405, -0.65)]);
  }
  const l = plegar(cuerpo.filter((c) => c.length > 3), eje);
  l.rotation.set(0, 0.28, -0.72, 'ZYX');
  l.position.set(0.12, 0.24, 0);
  return new Group().add(l, plegar(tira([[-0.98, -1.02, 0], [-0.6, -0.86, 0], [-0.28, -1.22, 0], [0.1, -0.86, 0], [0.44, -1.22, 0], [0.8, -0.86, 0], [1.14, -1.18, 0]], 0.24, 0.16, '#f0604e')));
}

// ---------- Escena ----------
interface Objeto {
  id: string; caja: Group; cuerpo: Group; reposo: Euler; fase: number;
  escala: number; giro: Vector2; meta: Vector2; apretado: number;
}

/** Sustituye los stickers de la portada por objetos 3D. Si algo falla, los stickers siguen ahí. */
export function montarEscena(collage: HTMLElement) {
  const quieto = matchMedia('(prefers-reduced-motion: reduce)');
  const renderer = new WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.toneMapping = NeutralToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = PCFSoftShadowMap;
  const lienzo = renderer.domElement;

  const escena = new Scene();
  const pmrem = new PMREMGenerator(renderer);
  escena.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  escena.environmentIntensity = 0.42;
  pmrem.dispose();
  const luz = new DirectionalLight('#ffffff', 2.6);
  luz.position.set(-3.6, 5.2, 8);
  luz.castShadow = true;
  luz.shadow.mapSize.set(2048, 2048);
  luz.shadow.radius = 7;
  luz.shadow.normalBias = 0.012;
  Object.assign(luz.shadow.camera, { left: -4.5, right: 4.5, top: 4.5, bottom: -4.5, near: 1, far: 20 });
  const mesa = new Mesh(new PlaneGeometry(16, 16), new ShadowMaterial({ color: '#2a1204', opacity: 0.42 }));
  mesa.position.z = -1.35;
  mesa.receiveShadow = true;
  escena.add(mesa);
  const contra = new DirectionalLight('#cfd6ff', 1.2);
  contra.position.set(5, -3, 2);
  escena.add(luz, contra, new HemisphereLight('#ffffff', '#d9b48c', 0.7));
  const camara = new PerspectiveCamera(28, 1, 1, 40);
  camara.position.z = 14;

  const crear = (id: string, cuerpo: Group, x: number, y: number, tam: number, reposo: [number, number, number], fase: number): Objeto => {
    const g = new Group();
    g.position.set(x, y, 0);
    cuerpo.scale.setScalar(tam);
    cuerpo.rotation.set(...reposo);
    g.add(cuerpo);
    escena.add(g);
    return { id, caja: g, cuerpo, reposo: new Euler(...reposo), fase, escala: quieto.matches ? 1 : 0.6, giro: new Vector2(), meta: new Vector2(), apretado: 0 };
  };
  const objetos = [
    crear('dev', ventana(), -1.42, 1.38, 1, [0.12, 0.5, 0.12], 0),
    crear('ux', marco(), 1.5, 1.32, 0.98, [0.1, -0.48, -0.1], 1.7),
    crear('2d', lapiz(), 0, -1.32, 1.2, [0.1, 0.35, 0.02], 3.1),
  ];

  // Qué objeto está destacado: por el verbo del titular o por el puntero
  let destacado: string | null = null;
  const destacar = (id: string | null) => {
    if (id === destacado) return;
    destacado = id;
    lienzo.style.cursor = id ? 'grab' : '';
    pedir();
  };
  for (const verbo of document.querySelectorAll<HTMLElement>('.hero h1 [data-k]')) {
    const id = verbo.dataset.k!;
    for (const ev of ['pointerenter', 'focus']) verbo.addEventListener(ev, () => destacar(id));
    for (const ev of ['pointerleave', 'blur']) verbo.addEventListener(ev, () => destacar(null));
  }

  // Puntero: arrastrar gira, pulsar abre la sección
  const rayo = new Raycaster();
  const bajo = (e: PointerEvent) => {
    const r = lienzo.getBoundingClientRect();
    rayo.setFromCamera(new Vector2(((e.clientX - r.left) / r.width) * 2 - 1, 1 - ((e.clientY - r.top) / r.height) * 2), camara);
    let nodo = rayo.intersectObjects(objetos.map((o) => o.caja))[0]?.object.parent ?? null;
    while (nodo && nodo.parent !== escena) nodo = nodo.parent;
    return objetos.find((o) => o.caja === nodo);
  };
  let agarre: { o: Objeto; x: number; y: number; recorrido: number } | null = null;
  lienzo.addEventListener('pointerdown', (e) => {
    const o = e.button === 0 ? bajo(e) : undefined;
    if (!o) return;
    lienzo.setPointerCapture(e.pointerId);
    agarre = { o, x: e.clientX, y: e.clientY, recorrido: 0 };
    lienzo.style.cursor = 'grabbing';
  });
  lienzo.addEventListener('pointermove', (e) => {
    if (!agarre) {
      if (e.pointerType === 'mouse') destacar(bajo(e)?.id ?? null);
      return;
    }
    const dx = e.clientX - agarre.x, dy = e.clientY - agarre.y;
    agarre.x = e.clientX; agarre.y = e.clientY;
    agarre.recorrido += Math.hypot(dx, dy);
    // Se inclina hacia donde tiras, con tope, y al soltarla vuelve a su sitio
    const tope = (v: number) => Math.max(-0.4, Math.min(0.4, v));
    agarre.o.meta.set(tope(agarre.o.meta.x + dy * 0.005), tope(agarre.o.meta.y + dx * 0.005));
    pedir();
  });
  const soltar = (e: PointerEvent) => {
    if (!agarre) return;
    const { o, recorrido } = agarre;
    agarre = null;
    o.meta.set(0, 0);
    lienzo.style.cursor = destacado ? 'grab' : '';
    if (e.type === 'pointerup' && recorrido < 6) collage.querySelector<HTMLElement>(`a[data-k="${o.id}"]`)?.click();
    pedir();
  };
  lienzo.addEventListener('pointerup', soltar);
  lienzo.addEventListener('pointercancel', soltar);
  lienzo.addEventListener('pointerleave', () => { if (!agarre) destacar(null); });

  // Bucle: se detiene cuando la portada no está a la vista
  let visible = true, cuadro = 0, antes = 0, reloj = 0, lentos = 0;
  const pedir = () => { if (!cuadro && visible) cuadro = requestAnimationFrame(pintar); };
  function pintar(ahora: number) {
    cuadro = 0;
    const dt = Math.min((ahora - antes) / 1000, 0.05);
    antes = ahora;
    reloj += dt;
    // Si el equipo no llega a 35 imágenes por segundo de forma sostenida, se baja la resolución
    lentos = dt > 0.028 ? lentos + 1 : Math.max(0, lentos - 1);
    if (lentos > 45 && renderer.getPixelRatio() > 1) { renderer.setPixelRatio(1); lentos = 0; }
    const mueve = !quieto.matches;
    objetos.forEach((o, i) => {
      const fin = o.id === destacado ? 1.07 : 1;
      if (!mueve) o.escala = fin;
      else if (reloj > i * 0.09) o.escala += (fin - o.escala) * (1 - Math.exp(-9 * dt));
      // Al cogerlo cede un poco
      if (mueve) o.apretado += ((agarre?.o === o ? 0.03 : 0) - o.apretado) * (1 - Math.exp(-12 * dt));
      o.caja.scale.set(o.escala * (1 + o.apretado), o.escala * (1 - o.apretado), o.escala);
      const k = mueve ? 1 - Math.exp(-7 * dt) : 1;
      o.giro.x += (o.meta.x - o.giro.x) * k;
      o.giro.y += (o.meta.y - o.giro.y) * k;
      const vaiven = mueve ? 1 : 0;
      o.cuerpo.rotation.set(
        o.reposo.x + o.giro.x + Math.sin(reloj * 0.6 + o.fase) * 0.03 * vaiven,
        o.reposo.y + o.giro.y + Math.sin(reloj * 0.45 + o.fase * 2) * 0.06 * vaiven,
        o.reposo.z + Math.sin(reloj * 0.5 + o.fase) * 0.015 * vaiven,
      );
    });
    renderer.render(escena, camara);
    if (mueve) pedir();
  }

  new ResizeObserver(() => {
    const { clientWidth: w, clientHeight: h } = lienzo;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    renderer.render(escena, camara);
  }).observe(lienzo);
  new IntersectionObserver(([en]) => {
    visible = en.isIntersecting;
    if (visible) pedir();
    else { cancelAnimationFrame(cuadro); cuadro = 0; }
  }).observe(collage);
  lienzo.addEventListener('webglcontextlost', () => { visible = false; collage.classList.remove('en-3d'); lienzo.remove(); });

  collage.append(lienzo);
  collage.classList.add('en-3d');
  pedir();
}
