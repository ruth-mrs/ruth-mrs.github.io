// Genera los CV en PDF con Chrome. Uso: node arte/cv/generar.mjs
// Los de public/cv/ se publican: no llevan dirección, teléfono ni fecha de nacimiento.
// Esos datos van en arte/cv/privado.json y solo aparecen en el CV completo.
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import sharp from 'sharp';

const aqui = import.meta.dirname, raiz = path.join(aqui, '../..');
const leer = (f) => JSON.parse(fs.readFileSync(path.join(aqui, f), 'utf8'));
const foto = 'data:image/png;base64,' + fs.readFileSync(path.join(aqui, 'foto.png')).toString('base64');
const chrome = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const SEP = '<i> | </i>';

function html(cv, datos, lang) {
  const t = cv.titulos;
  return `<!doctype html><html lang="${lang}"><meta charset="utf-8"><title>CV Ruth María Rodríguez Simón</title><style>
@page { size: A4; margin: 0 } * { box-sizing: border-box; margin: 0 }
body { font: 10pt/1.42 Arial, sans-serif; color: #3f3f3f; padding: 36px 48px; width: 210mm; -webkit-print-color-adjust: exact }
header { display: flex; align-items: center; gap: 20px; background: #0f4d81; color: #fff; padding: 16px 20px } header img { width: 122px; height: 122px; border-radius: 50% }
h1 { font-size: 19pt; line-height: 1.3 } header a { color: #fff } i { font-style: normal; color: #8a8a8a } header i { color: #b9cfe2 }
h2 { font-size: 8.5pt; color: #0f4d81; border-bottom: 1.5px solid #0f4d81; margin: 17px 0 6px } .e { margin-bottom: 5px } b, .a { color: #1168b8 } small { font-size: 8pt }
table { width: 100%; border-collapse: collapse; text-align: center; margin-top: 7px } th { font-weight: 700; padding: 3px } td { padding: 3px; font-size: 8pt }
tr:last-child td { background: #0f4d81; color: #fff; font-size: 10pt; border-left: 1.5px solid #fff; width: 17% } tr:last-child td:first-child { text-align: left; font-weight: 700; border: 0; width: 15% }
strong { color: #3f3f3f } .s { margin-bottom: 3px }
</style><header><img src="${foto}" alt=""><div><h1>Ruth María Rodríguez Simón</h1><p>${datos.join(SEP)}</p></div></header>
<h2>${t.experiencia}</h2>${cv.experiencia.map((e) => `<div class="e"><p><b>${e.puesto}</b>${SEP}<span class="a">${e.empresa}</span>${SEP}<small>${e.fechas}${SEP}${cv.lugar}</small></p><p>${e.texto}</p></div>`).join('')}
<h2>${t.formacion}</h2>${cv.formacion.map((e) => `<div class="e"><p><b>${e.titulo}</b>${SEP}<span class="a">${e.centro}</span>${SEP}<small>${e.fechas}${SEP}${cv.lugar}</small></p>${e.texto ? `<p>${e.texto}</p>` : ''}</div>`).join('')}
<h2>${t.idiomas}</h2><p>${cv.idiomas.materna}</p><table><tr><td></td><th colspan="2">${cv.idiomas.grupos[0]}</th><th colspan="2">${cv.idiomas.grupos[1]}</th><th>${cv.idiomas.grupos[2]}</th></tr>
<tr><td></td>${cv.idiomas.partes.map((p) => `<td>${p}</td>`).join('')}<td></td></tr><tr><td>${cv.idiomas.ingles}</td>${'<td>B1</td>'.repeat(5)}</tr></table>
<h2>${t.competencias}</h2>${cv.competencias.map(([n, ...l]) => `<p class="s"><strong>${n}</strong>${SEP}${l.map((x) => `<span class="a">${x}</span>`).join(SEP)}</p>`).join('')}</html>`;
}
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'cv-'));
function pdf(nombre, contenido, salida) {
  const f = path.join(tmp, nombre + '.html');
  fs.writeFileSync(f, contenido);
  execFileSync(chrome, ['--headless', '--disable-gpu', `--user-data-dir=${path.join(tmp, 'perfil')}`, '--no-pdf-header-footer', `--print-to-pdf=${salida}`, 'file:///' + f.replaceAll('\\', '/')], { stdio: 'ignore', timeout: 40000 });
}
/** Imagen de la hoja, para enseñarla en la web sin cargar el PDF. */
async function imagen(nombre, salida) {
  const png = path.join(tmp, nombre + '.png');
  execFileSync(chrome, ['--headless', '--disable-gpu', `--user-data-dir=${path.join(tmp, 'perfil')}`, '--hide-scrollbars', '--force-device-scale-factor=2', '--window-size=794,1123', `--screenshot=${png}`, 'file:///' + path.join(tmp, nombre + '.html').replaceAll('\\', '/')], { stdio: 'ignore', timeout: 40000 });
  await sharp(png).resize({ width: 1200 }).webp({ quality: 82 }).toFile(salida);
}
const { email } = JSON.parse(fs.readFileSync(path.join(raiz, 'src/data/sitio.json'), 'utf8')).contacto;
const correo = `<a href="mailto:${email}">${email}</a>`;
for (const lang of ['es', 'en']) {
  const cv = leer(`${lang}.json`);
  pdf(lang, html(cv, [`Email: ${correo}`, cv.lugar], lang), path.join(raiz, `public/cv/cv-${lang}.pdf`));
  await imagen(lang, path.join(raiz, `public/cv/hoja-${lang}.webp`));
}
if (fs.existsSync(path.join(aqui, 'privado.json'))) pdf('completo', html(leer('es.json'), [...leer('privado.json').antes, `Email: ${correo}`, ...leer('privado.json').despues], 'es'), path.join(raiz, 'CV Ruth Rodriguez Simon ES.pdf'));
fs.rmSync(tmp, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
