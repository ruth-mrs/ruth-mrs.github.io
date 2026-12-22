// Dibuja con Chrome las pegatinas de arte/pegatinas.ts que se le pidan y las guarda en public/assets/stickers/.
// Uso: node arte/pegatinas.mjs camara
import fs from 'node:fs';
import http from 'node:http';
import os from 'node:os';
import path from 'node:path';
import { spawn } from 'node:child_process';
import { rolldown } from 'rolldown';

const nombres = process.argv.slice(2);
if (!nombres.length) throw new Error('Di qué pegatinas quieres: node arte/pegatinas.mjs camara');
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const paquete = await rolldown({ input: path.join(import.meta.dirname, 'pegatinas.ts') });
const { output } = await paquete.generate({ format: 'esm', codeSplitting: false });
const pagina = `<!doctype html><meta charset="utf-8"><script type="module">
try {
  const { renderizar } = await import('/p.js');
  for (const p of await renderizar(${JSON.stringify(nombres)})) await fetch('/g/' + p.nombre + '/' + p.pliegue, { method: 'POST', body: p.blob });
  await fetch('/fin', { method: 'POST' });
} catch (e) { await fetch('/fin', { method: 'POST', body: String(e.stack ?? e) }); }
</script>`;
const perfil = fs.mkdtempSync(path.join(os.tmpdir(), 'pegatinas-'));
let navegador, reloj;
const error = await new Promise((listo) => {
  reloj = setTimeout(() => listo('Chrome no ha terminado en 55 segundos'), 55000);
  http.createServer(async (pet, res) => {
    if (pet.method !== 'POST') { res.setHeader('content-type', pet.url === '/p.js' ? 'text/javascript' : 'text/html'); return res.end(pet.url === '/p.js' ? output[0].code : pagina); }
    const trozos = [];
    for await (const t of pet) trozos.push(t);
    res.end();
    const [, que, nombre, pliegue] = pet.url.split('/');
    if (que === 'fin') return listo(Buffer.concat(trozos).toString());
    fs.writeFileSync(path.join(import.meta.dirname, '../public/assets/stickers', `${path.basename(nombre)}.webp`), Buffer.concat(trozos));
    console.log(`${nombre}: pliegue ${pliegue}`);
  }).listen(0, '127.0.0.1', function () {
    navegador = spawn(chrome, ['--headless=new', '--enable-unsafe-swiftshader', '--no-first-run', `--user-data-dir=${perfil}`, `http://127.0.0.1:${this.address().port}/`], { stdio: 'ignore' });
  });
});
clearTimeout(reloj);
navegador?.kill();
await new Promise((r) => setTimeout(r, 500));
try { fs.rmSync(perfil, { recursive: true, force: true }); } catch { /* Chrome aún lo tiene abierto */ }
if (error) console.error(error);
process.exit(error ? 1 : 0);
