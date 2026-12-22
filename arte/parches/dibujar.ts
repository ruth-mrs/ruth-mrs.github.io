// Convierte el SVG de un logo en un parche bordado, un pin esmaltado, un parche de goma o una chapa de imperdible.
const L = 400;

function capa(pinta: (c: CanvasRenderingContext2D) => void) {
  const l = document.createElement('canvas');
  l.width = l.height = L;
  const c = l.getContext('2d', { willReadFrequently: true })!;
  pinta(c);
  return { lienzo: l, datos: c.getImageData(0, 0, L, L).data };
}
const opacidad = (d: Uint8ClampedArray) => Float32Array.from({ length: L * L }, (_, i) => d[i * 4 + 3] / 255);
/** Desenfoque de caja: convierte una máscara plana en volumen. */
function volumen(m: Float32Array, r: number) {
  let a = m;
  for (let pasada = 0; pasada < 2; pasada++) for (const [paso, otro] of [[1, L], [L, 1]]) {
    const b = new Float32Array(a.length);
    for (let j = 0; j < L; j++) {
      let s = 0;
      for (let i = -r; i < L; i++) {
        if (i + r < L) s += a[j * otro + (i + r) * paso];
        if (i - r - 1 >= 0) s -= a[j * otro + (i - r - 1) * paso];
        if (i >= 0) b[j * otro + i * paso] = s / (r * 2 + 1);
      }
    }
    a = b;
  }
  return a;
}
const azar = (n: number) => { const v = Math.sin(n * 91.7) * 43758.5; return v - Math.floor(v); };
const rgb = (h: string) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));


/** Base que envuelve el logo por fuera, para los que están hechos de piezas sueltas. */
function envolver(marca: Float32Array) {
  const p: [number, number][] = [];
  for (let x = 0; x < L; x++) {
    let a = -1, b = -1;
    for (let y = 0; y < L; y++) if (marca[y * L + x] > 0.5) { if (a < 0) a = y; b = y; }
    if (a >= 0) p.push([x, a], [x, b]);
  }
  const lado = (q: [number, number][]) => {
    const h: [number, number][] = [];
    for (const c of q) {
      while (h.length > 1 && (h[h.length - 1][0] - h[h.length - 2][0]) * (c[1] - h[h.length - 2][1]) <= (h[h.length - 1][1] - h[h.length - 2][1]) * (c[0] - h[h.length - 2][0])) h.pop();
      h.push(c);
    }
    return h;
  };
  p.sort((a, b) => a[0] - b[0] || a[1] - b[1]);
  const borde = [...lado(p), ...lado([...p].reverse())];
  return capa((c) => { c.beginPath(); borde.forEach(([x, y]) => c.lineTo(x, y)); c.fill(); }).lienzo;
}

/** Rellena los huecos de una silueta y suaviza su contorno, como si fuera troquelada. */
function redondear(forma: Float32Array) {
  const exterior = new Uint8Array(L * L), cola = [0];
  exterior[0] = 1;
  while (cola.length) {
    const i = cola.pop()!, x = i % L;
    for (const j of [x > 0 ? i - 1 : -1, x < L - 1 ? i + 1 : -1, i - L, i + L]) if (j >= 0 && j < L * L && !exterior[j] && forma[j] < 0.5) { exterior[j] = 1; cola.push(j); }
  }
  return volumen(forma.map((_, i) => 1 - exterior[i]), 5).map((v) => Math.min(1, Math.max(0, (v - 0.5) * 9 + 0.5)));
}
/** Quita el aire de arriba y de abajo, para que la etiqueta quede pegada a la pieza. */
function recortar(lienzo: HTMLCanvasElement, img: ImageData, forma: Float32Array) {
  let a = 0, b = L - 1;
  const vacia = (y: number) => forma.subarray(y * L, y * L + L).every((v) => v < 0.05);
  while (a < b && vacia(a)) a++;
  while (b > a && vacia(b)) b--;
  a = Math.max(0, a - 4); b = Math.min(L, b + 5);
  lienzo.width = L; lienzo.height = b - a;
  lienzo.getContext('2d')!.putImageData(img, 0, -a);
}

/** Carga el logo y calcula las máscaras de la pieza. `G` es el grosor del canto y `campo`, el margen entre el logo y el canto. */
async function preparar(lienzo: HTMLCanvasElement, G: number, campo = 6, liso = false) {
  const { logo = '', forma = 'silueta', escala = '0.67' } = lienzo.dataset;
  const svg = new Image();
  svg.src = logo;
  await svg.decode();

  const m = L / 2, enCirculo = forma === 'circulo';
  const lado = enCirculo ? L * Number(escala) : L - (G + campo + 10) * 2;
  const dibujo = capa((c) => c.drawImage(svg, m - lado / 2, m - lado / 2, lado, lado));
  const base = 'unir' in lienzo.dataset ? envolver(opacidad(dibujo.datos)) : dibujo.lienzo;
  // La tela sigue la forma del logo, ampliada, o es un círculo
  const tela = (margen: number) => opacidad(capa((c) => {
    if (enCirculo) { c.beginPath(); c.arc(m, m, m - 8 - G - campo + margen, 0, 7); c.fill(); return; }
    for (let r = margen; r > 0; r -= 6) for (let i = 0; i < 64; i++) c.drawImage(base, Math.cos(i / 64 * 6.2832) * r, Math.sin(i / 64 * 6.2832) * r);
  }).datos);
  const contorno = (margen: number) => (liso ? redondear(tela(margen)) : tela(margen));
  return { m, fuera: contorno(G + campo), dentro: contorno(campo), marca: opacidad(dibujo.datos), px: dibujo.datos };
}

/** Cada familia de tecnologías tiene su tipo de pieza. */
const PIEZAS: Record<string, (l: HTMLCanvasElement) => Promise<void>> = { lenguaje: bordar, framework: esmaltar, industrial: moldear, herramienta: prensar };
export const hacer = (lienzo: HTMLCanvasElement) => PIEZAS[lienzo.dataset.familia!](lienzo);

async function bordar(lienzo: HTMLCanvasElement) {
  const { fondo = '#ffffff', borde = '#4651cd' } = lienzo.dataset;
  const { m, fuera, dentro, marca, px } = await preparar(lienzo, 24);
  const anillo = fuera.map((v, i) => v * (1 - dentro[i]));
  const vMarca = volumen(marca, 3), vAnillo = volumen(anillo, 6);
  const cFondo = rgb(fondo), cBorde = rgb(borde);

  // Cada color del logo es una zona, con su propia dirección de puntada
  const zona = new Int32Array(L * L);
  for (let i = 0; i < zona.length; i++) {
    const o = i * 4;
    zona[i] = anillo[i] > 0.5 ? -1 : marca[i] > 0.5 ? 1 + (px[o] >> 5) * 64 + (px[o + 1] >> 5) * 8 + (px[o + 2] >> 5) : 0;
  }
  lienzo.width = lienzo.height = L;
  const c = lienzo.getContext('2d')!, img = c.createImageData(L, L);
  for (let y = 3; y < L - 3; y++) for (let x = 3; x < L - 3; x++) {
    const i = y * L + x, o = i * 4;
    if (fuera[i] < 0.02) continue;
    const z = zona[i], dx = x - m, dy = y - m;
    let u: number, corte = 0, luz: number, angulo = 0;
    if (z === -1) {
      u = ((Math.atan2(dy, dx) + Math.PI) / 6.2832) * 230;
      luz = (vAnillo[i + 1] - vAnillo[i - 1]) * 1.6 + (vAnillo[i + L] - vAnillo[i - L]) * 2.5;
    } else {
      angulo = z === 0 ? 0.3 : -0.9 + azar(z) * 1.8;
      const s = Math.sin(angulo), k = Math.cos(angulo);
      u = (y * k - x * s) / 3.4;
      const v = (x * k + y * s) / 34 + azar(Math.floor(u)) * 5;
      if (v - Math.floor(v) < 0.06) corte = 0.16;
      luz = z ? (vMarca[i + 1] - vMarca[i - 1]) * 0.8 + (vMarca[i + L] - vMarca[i - L]) * 1.2 : 0;
      // Surco donde se juntan dos colores, y sombra de lo que sobresale
      if (zona[i - 2] !== z || zona[i - 2 * L] !== z) corte += 0.13;
      if (zona[i + 2] !== z || zona[i + 2 * L] !== z) luz -= 0.05;
      if (z === 0) corte += vMarca[i - 3 * L - 2] * 0.3;
      corte += vAnillo[i] * 0.3;
    }
    const hilo = Math.floor(u), q = u - hilo, redondo = Math.sqrt(Math.max(0, 1 - (q * 2 - 1) ** 2));
    const b = 0.64 + redondo * 0.38 + (azar(hilo + z * 13) - 0.5) * 0.13 + luz - corte + Math.sin(angulo * 2) * 0.05 + (q > 0.3 && q < 0.5 ? 0.06 : 0);
    const brillo = Math.max(0, b - 1) * 140;
    for (let k = 0; k < 3; k++) {
      const col = z === -1 ? cBorde[k] : z === 0 ? cFondo[k] : px[o + k];
      // Un mínimo de luz para que el hilo también se note en negro
      img.data[o + k] = (col + 10) * Math.min(b, 1) + redondo * 7 + brillo;
    }
    img.data[o + 3] = 255 * fuera[i];
  }
  c.putImageData(img, 0, 0);
}

const ACERO = [208, 212, 220];

/** Pin: metal plateado en el canto y perfilando el logo por fuera, así sus colores no cambian. */
async function esmaltar(lienzo: HTMLCanvasElement) {
  const { fondo } = lienzo.dataset;
  const { fuera, dentro, marca, px } = await preparar(lienzo, 13, 9, true);
  // Sin color de fondo, el logo va sobre el acero
  const cFondo = rgb(fondo ?? '#d0d4dc'), halo = volumen(marca, 3);
  const M = volumen(marca.map((v, i) => Math.max(1 - dentro[i], (fondo ? Math.min(1, halo[i] * 5) : 1) * (1 - v))), 1).map((v, i) => v * (1 - marca[i] * dentro[i]));
  const canto = volumen(dentro, 4), alto = volumen(M, 3), sombra = volumen(M, 7);
  const img = new ImageData(L, L);
  for (let y = 4; y < L - 4; y++) for (let x = 4; x < L - 4; x++) {
    const i = y * L + x, o = i * 4;
    if (fuera[i] < 0.02) continue;
    const gx = (alto[i + 2] - alto[i - 2]) + (fuera[i + 3] - fuera[i - 3]) * 0.5 - (canto[i + 2] - canto[i - 2]) * 0.6, gy = (alto[i + 2 * L] - alto[i - 2 * L]) + (fuera[i + 3 * L] - fuera[i - 3 * L]) * 0.5 - (canto[i + 2 * L] - canto[i - 2 * L]) * 0.6;
    const d = x * 0.8 + y, s = acero(d, gx, gy);
    const reflejo = Math.exp(-(((d - 235) / 52) ** 2)) * 26 + Math.exp(-(((d - 345) / 13) ** 2)) * 14;
    for (let k = 0; k < 3; k++) {
      const esmalte = (px[o + k] * marca[i] + cFondo[k] * (1 - marca[i])) * (1 - sombra[i] * 0.2 * (1 - marca[i])) + reflejo;
      img.data[o + k] = esmalte * (1 - M[i]) + (ACERO[k] * Math.min(s, 1.08) + Math.max(0, s - 1.02) * 190) * M[i];
    }
    img.data[o + 3] = 255 * fuera[i];
  }
  recortar(lienzo, img, fuera);
}
/** Brillo del metal: una franja clara y otra oscura, con vetas finas de cepillado. */
const acero = (d: number, gx: number, gy: number) => 0.8 + (gx * 0.7 + gy) * 1.15 + Math.sin(d / 38 + gx * 5) * 0.13 + (azar(Math.floor(d / 2)) - 0.5) * 0.05;

/** Parche de goma: blando y mate, con el canto y el logo en relieve. */
async function moldear(lienzo: HTMLCanvasElement) {
  const { fondo = '#ffffff', borde = '#333333' } = lienzo.dataset;
  const { fuera, dentro, marca, px } = await preparar(lienzo, 11, 15, true);
  const cFondo = rgb(fondo), cBorde = rgb(borde);
  const relieve = fuera.map((v, i) => v * (0.45 + 0.55 * Math.max(1 - dentro[i], marca[i])));
  const alto = volumen(relieve, 3), sombra = volumen(relieve, 7);
  const img = new ImageData(L, L);
  for (let y = 4; y < L - 4; y++) for (let x = 4; x < L - 4; x++) {
    const i = y * L + x, o = i * 4;
    if (fuera[i] < 0.02) continue;
    const pend = (alto[i + 2] - alto[i - 2]) * 0.7 + (alto[i + 2 * L] - alto[i - 2 * L]);
    const hondo = Math.max(0, sombra[i] - relieve[i]) * 0.55, grano = (azar(i) - 0.5) * 0.035;
    const s = 0.98 + pend * 0.75 - hondo + grano, brillo = Math.max(0, pend - 0.1) * 150 + 7;
    for (let k = 0; k < 3; k++) {
      const base = px[o + k] * marca[i] + (cFondo[k] * dentro[i] + cBorde[k] * (1 - dentro[i])) * (1 - marca[i]);
      img.data[o + k] = base * s + brillo;
    }
    img.data[o + 3] = 255 * fuera[i];
  }
  recortar(lienzo, img, fuera);
}

/** Chapa de imperdible: impresión plana bajo plástico brillante, abombada y con el canto doblado. */
async function prensar(lienzo: HTMLCanvasElement) {
  const { fondo = '#ffffff' } = lienzo.dataset;
  const { m, marca, px } = await preparar(lienzo, 8);
  const cFondo = rgb(fondo), R = m - 10;
  lienzo.width = lienzo.height = L;
  const c = lienzo.getContext('2d')!, img = c.createImageData(L, L);
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const i = y * L + x, o = i * 4, dx = (x - m) / R, dy = (y - m) / R, r = Math.hypot(dx, dy);
    if (r > 1.01) continue;
    // Casi plana en el centro y con caída rápida en el borde
    const cae = r ** 5, nx = r ? (dx / r) * cae * 0.95 : 0, ny = r ? (dy / r) * cae * 0.95 : 0, nz = Math.sqrt(Math.max(0, 1 - nx * nx - ny * ny));
    const luz = 0.42 + 0.62 * Math.max(0, nx * -0.42 + ny * -0.6 + nz * 0.92);
    const arco = Math.exp(-(((r - 0.83) / 0.05) ** 2)) * Math.max(0, (-dx * 0.55 - dy * 0.83) / (r || 1)) ** 6 * 190;
    const rebote = Math.exp(-(((r - 0.9) / 0.035) ** 2)) * Math.max(0, (dx * 0.55 + dy * 0.83) / (r || 1)) ** 5 * 70;
    const velo = Math.max(0, 1 - Math.hypot(dx + 0.25, (dy + 0.62) * 1.5) / 0.85) * 46;
    for (let k = 0; k < 3; k++) img.data[o + k] = (px[o + k] * marca[i] + cFondo[k] * (1 - marca[i])) * luz + arco + rebote + velo;
    img.data[o + 3] = 255 * Math.min(1, Math.max(0, (1 - r) * R));
  }
  c.putImageData(img, 0, 0);
}

/** Ruido suave, entre 0 y 1, con manchas de tamaño `t`. */
function ondas(x: number, y: number, t: number, semilla: number) {
  const X = x / t, Y = y / t, i = Math.floor(X), j = Math.floor(Y), s = (v: number) => v * v * (3 - 2 * v);
  const v = (a: number, b: number) => { const n = Math.sin(a * 127.1 + b * 311.7 + semilla * 74.7) * 43758.5453; return n - Math.floor(n); };
  const u = s(X - i), w = s(Y - j);
  return (v(i, j) * (1 - u) + v(i + 1, j) * u) * (1 - w) + (v(i, j + 1) * (1 - u) + v(i + 1, j + 1) * u) * w;
}

/** Logo dibujado a lápiz de color: contorno repasado y relleno a rayas. Los colores son los del logo. */
export async function trazar(lienzo: HTMLCanvasElement) {
  const svg = new Image();
  svg.src = lienzo.dataset.logo!;
  await svg.decode();
  const escala = (L - 60) / Math.max(svg.width, svg.height), w = svg.width * escala, h = svg.height * escala;
  const { datos: px } = capa((c) => c.drawImage(svg, (L - w) / 2, (L - h) / 2, w, h));
  const a = opacidad(px), dentro = volumen(a, 5);
  const luz = a.map((v, i) => v * (px[i * 4] * 0.3 + px[i * 4 + 1] * 0.59 + px[i * 4 + 2] * 0.11) / 255), luzMedia = volumen(luz, 4);
  // Fuerza del trazo: en los bordes del logo y donde cambia de color
  const linea = a.map((v, i) => v * Math.min(1, Math.max((1 - dentro[i]) * 3, Math.abs(luz[i] - luzMedia[i]) * 7)));
  const c = lienzo.getContext('2d')!, img = c.createImageData(L, L);
  const mover = (x: number, y: number, t: number, fuerza: number, s: number) => {
    const X = Math.round(x + (ondas(x, y, t, s) - 0.5) * fuerza), Y = Math.round(y + (ondas(x, y, t, s + 9) - 0.5) * fuerza);
    return X < 0 || Y < 0 || X >= L || Y >= L ? 0 : Y * L + X;
  };
  for (let y = 0; y < L; y++) for (let x = 0; x < L; x++) {
    const o = (y * L + x) * 4;
    const i1 = mover(x, y, 70, 26, 1), i2 = mover(x, y, 60, 22, 4), i3 = mover(x, y, 90, 34, 7);
    const grano = 0.72 + 0.28 * ondas(x, y, 3, 2);
    const raya = 0.5 + 0.5 * Math.cos((x * 0.72 + y * 0.7 + ondas(x, y, 60, 3) * 16) / 2.3);
    const relleno = a[i3] * (0.6 + 0.4 * Math.min(1, raya * 1.4)) * grano;
    const t1 = linea[i1] * (0.8 + 0.2 * grano), t2 = linea[i2] * 0.6 * grano;
    const fuerza = Math.max(relleno, t1, t2), i = (fuerza === t1 ? i1 : fuerza === t2 ? i2 : i3) * 4;
    img.data[o] = px[i]; img.data[o + 1] = px[i + 1]; img.data[o + 2] = px[i + 2];
    img.data[o + 3] = 255 * Math.min(1, fuerza);
  }
  c.putImageData(img, 0, 0);
}
