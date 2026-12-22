// Dibuja con Chrome los parches, pines y chapas de src/data/parches.json, y a lápiz los logos
// que usan las fichas de src/data/proyectos.json, y los guarda como imágenes.
// Uso: node arte/parches/generar.mjs
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { stripTypeScriptTypes } from 'node:module';
import sharp from 'sharp';

const raiz = path.join(import.meta.dirname, '../..'), salida = path.join(raiz, 'public/assets/parches');
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const lista = JSON.parse(fs.readFileSync(path.join(raiz, 'src/data/parches.json'), 'utf8'));
// Logos que solo salen en las fichas de proyecto, sin parche ni pin
const SOLO_LAPIZ = [
  { nombre: 'Docusaurus', logo: '/assets/logos/docusaurus.svg' },
  { nombre: 'React Native', logo: '/assets/logos/react.svg' },
  { nombre: 'Expo', logo: '/assets/logos/expo.svg' },
  { nombre: 'SQLite', logo: '/assets/logos/sqlite.svg' },
  { nombre: 'Kotlin', logo: '/assets/logos/kotlin.svg' },
  { nombre: 'Compose Multiplatform', logo: '/assets/logos/jetpackcompose.svg' },
];
const usados = new Set(JSON.parse(fs.readFileSync(path.join(raiz, 'src/data/proyectos.json'), 'utf8')).flatMap((p) => p.etiquetas));
const codigo = stripTypeScriptTypes(fs.readFileSync(path.join(import.meta.dirname, 'dibujar.ts'), 'utf8'), { mode: 'transform' });
const nombreArchivo = (n) => n.toLowerCase().replace('#', '-sharp').replace(/[^a-z0-9]+/g, '-');
const TIPOS = { '.svg': 'image/svg+xml', '.webp': 'image/webp', '.png': 'image/png' };
const pagina = `<!doctype html><meta charset="utf-8"><script type="module">
import { hacer, trazar } from '/dibujar.js';
const piezas = ${JSON.stringify(lista)}, usados = ${JSON.stringify([...usados])};
for (const p of [...piezas, ...[...piezas, ...${JSON.stringify(SOLO_LAPIZ)}].filter((p) => usados.includes(p.nombre)).map((p) => ({ ...p, lapiz: true }))]) {
  const l = document.createElement('canvas');
  l.width = l.height = 400;
  for (const k of ['familia', 'logo', 'forma', 'fondo', 'borde', 'escala', 'unir']) if (p[k] !== undefined) l.dataset[k] = p[k];
  let cuerpo;
  try { await (p.lapiz ? trazar : hacer)(l); cuerpo = l.toDataURL('image/png'); } catch (e) { cuerpo = 'ERROR ' + e; }
  await fetch('/guardar?n=' + encodeURIComponent(p.nombre) + (p.lapiz ? '&lapiz=1' : ''), { method: 'POST', body: cuerpo });
}
await fetch('/fin', { method: 'POST' });
</script>`;

fs.mkdirSync(salida, { recursive: true });
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'parches-'));
const medidas = {}, trazos = {}, fallos = [];
await new Promise((listo, mal) => {
  let navegador;
  const reloj = setTimeout(() => acabar(new Error('Chrome no ha terminado en 90 segundos')), 90000);
  const servidor = http.createServer(async (pet, res) => {
    const url = new URL(pet.url, 'http://localhost');
    if (pet.method === 'POST') {
      let cuerpo = '';
      for await (const trozo of pet) cuerpo += trozo;
      if (url.pathname === '/fin') { res.end(); return acabar(); }
      const nombre = url.searchParams.get('n'), lapiz = url.searchParams.has('lapiz'), archivo = `${lapiz ? 'lapiz-' : ''}${nombreArchivo(nombre)}.webp`;
      try {
        if (cuerpo.startsWith('ERROR')) throw new Error(cuerpo);
        let imagen = sharp(Buffer.from(cuerpo.split(',')[1], 'base64'));
        if (lapiz) imagen = sharp(await imagen.trim().toBuffer()).resize({ height: 180 });
        const { width, height } = await imagen.webp({ quality: 86, alphaQuality: 90 }).toFile(path.join(salida, archivo));
        (lapiz ? trazos : medidas)[nombre] = { imagen: `/assets/parches/${archivo}`, ancho: width, alto: height };
      } catch (e) { fallos.push(`${nombre}: ${e.message}`); }
      return res.end();
    }
    if (url.pathname === '/') return res.setHeader('content-type', 'text/html').end(pagina);
    if (url.pathname === '/dibujar.js') return res.setHeader('content-type', 'text/javascript').end(codigo);
    const f = path.join(raiz, 'public', decodeURIComponent(url.pathname)), tipo = TIPOS[path.extname(f)];
    if (!tipo || !fs.existsSync(f)) { res.statusCode = 404; return res.end(); }
    res.setHeader('content-type', tipo).end(fs.readFileSync(f));
  });
  function acabar(error) {
    clearTimeout(reloj);
    navegador?.once('exit', () => (error ? mal(error) : listo()));
    navegador?.kill();
    servidor.close();
    servidor.closeAllConnections();
  }
  servidor.listen(0, '127.0.0.1', () => {
    navegador = spawn(chrome, ['--headless', '--disable-gpu', `--user-data-dir=${perfil}`, `http://127.0.0.1:${servidor.address().port}/`], { stdio: 'ignore' });
  });
});
try { fs.rmSync(perfil, { recursive: true, force: true, maxRetries: 10, retryDelay: 200 }); } catch { /* temporal: lo limpia el sistema */ }
if (fallos.length) { console.error(fallos.join('\n')); process.exit(1); }
fs.writeFileSync(path.join(raiz, 'src/data/parches-imagenes.json'), JSON.stringify(medidas, null, 1) + '\n');
fs.writeFileSync(path.join(raiz, 'src/data/logos-lapiz.json'), JSON.stringify(trazos, null, 1) + '\n');
console.log(`${Object.keys(medidas).length} piezas y ${Object.keys(trazos).length} logos a lápiz guardados`);
