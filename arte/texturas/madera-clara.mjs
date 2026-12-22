// Genera la mesa de madera clara. Uso: node arte/texturas/madera-clara.mjs
import sharp from 'sharp';
const W = 2000, H = 1440, TABLA = 360;
const azar = (x, y, s) => { let h = Math.imul(x, 374761393) ^ Math.imul(y, 668265263) ^ Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1103515245); return ((h ^ (h >>> 16)) >>> 0) / 4294967295; };
const suave = (t) => t * t * t * (t * (t * 6 - 15) + 10);
// Ruido que se repite cada nx × ny celdas, para que la textura case en los bordes
const ruido = (u, v, nx, ny, s) => {
  const x = u * nx, y = v * ny, i = Math.floor(x), j = Math.floor(y), a = suave(x - i), b = suave(y - j), m = (n, k) => ((n % k) + k) % k;
  const p = (di, dj) => azar(m(i + di, nx), m(j + dj, ny), s);
  return (p(0, 0) * (1 - a) + p(1, 0) * a) * (1 - b) + (p(0, 1) * (1 - a) + p(1, 1) * a) * b;
};
const b = Buffer.alloc(W * H * 3);
for (let y = 0; y < H; y++) {
  const t = Math.floor(y / TABLA), v = (y % TABLA) / TABLA, dy = Math.min(y % TABLA, TABLA - (y % TABLA));
  const tono = (azar(t, 7, 3) - 0.5) * 9;
  for (let x = 0; x < W; x++) {
    const u = x / W, s = t * 40;
    const curva = ruido(u, v, 3, 2, s + 1) * 1.5 + ruido(u, v, 7, 4, s + 2) * 0.35 + ruido(u, v, 24, 16, s + 3) * 0.03;
    const f = (v * 5 + curva * 4.2) % 1;
    const anillo = f < 0.78 ? (f / 0.78) ** 2.4 : 1 - suave((f - 0.78) / 0.22);
    const fibra = ruido(u, y / H, 26, 720, 11) * 0.6 + ruido(u, y / H, 70, 1440, 12) * 0.4;
    const poro = ruido(u, y / H, 60, 720, 13) > 0.86 ? 1 : 0;
    const mancha = ruido(u, y / H, 5, 6, 14) - 0.5;
    const luz = tono - anillo * 15 + (fibra - 0.5) * 17 - poro * 6 + mancha * 9 - (dy < 1 ? 46 : dy < 3 ? 14 : 0) + (azar(x, y, 15) - 0.5) * 4;
    const k = (y * W + x) * 3;
    b[k] = Math.max(0, Math.min(255, 226 + luz)); b[k + 1] = Math.max(0, Math.min(255, 202 + luz * 1.1)); b[k + 2] = Math.max(0, Math.min(255, 168 + luz * 1.22));
  }
}
const r = await sharp(b, { raw: { width: W, height: H, channels: 3 } }).blur(0.6).webp({ quality: 80 }).toFile('public/assets/texturas/madera-clara.webp');
console.log(r.size);
