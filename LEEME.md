# Portfolio

- `npm install` la primera vez y `npm run dev` para verlo en http://localhost:4321
- `npm run build` genera la web lista para publicar en `dist/`

## Dónde se cambia cada cosa

| Qué | Dónde |
| --- | --- |
| Nombre, email y redes | `src/data/sitio.json` |
| Proyectos de desarrollo y UX/UI | `src/data/proyectos.json`. `fecha` es el periodo y `etiquetas`, las tecnologías: si se llaman igual que en `parches.json`, salen con su logo dibujado a lápiz (tras cambiarlas, `node arte/parches/generar.mjs`) |
| Ilustraciones | `src/data/galeria.json` + `public/assets/galeria/`. La galería está oculta: para enseñarla, pon `"mostrarGaleria": true` en `src/data/sitio.json` |
| Aficiones | `src/data/aficiones.json` |
| Parches de lenguajes | `src/data/parches.json` |
| Resto de textos, ES y EN | `src/data/textos.json` |
| Stickers | `public/assets/stickers/` |
| CV | `public/cv/cv-es.pdf` y `cv-en.pdf` (descarga) y `hoja-es.webp` y `hoja-en.webp` (la hoja que se ve). Si cambias un PDF a mano, cambia también su imagen |

En las aficiones, `x` e `y` son la posición en el tablero (de 10 a 90), `giro` son grados, `pliegue` indica dónde se dobla la esquina (entre 150 y 185; opcional) y `favoritos` es una lista opcional: `["Uno", "Otro"]`.
Las redes que dejes vacías no se muestran.

Cada tecnología es una pieza de `parches.json`. `familia` decide la pieza: `lenguaje` es un parche bordado, `framework` un pin, `industrial` un parche de goma y `herramienta` una chapa. `logo` es la ruta de un SVG o WebP de `public/assets/logos/` (los SVG, de [Devicon](https://devicon.dev), licencia MIT, y deben llevar `width` y `height`). `forma` es `silueta` o `circulo`; `fondo` y `borde` son colores `#rrggbb` (un pin sin `fondo` queda de acero); `tamano` es su tamaño, y `escala` (opcional) agranda los logos apaisados. `unir` pone una base común a los logos hechos de piezas sueltas. La posición se reparte sola. Tras cambiar `parches.json`, `node arte/parches/generar.mjs` vuelve a dibujar las piezas en `public/assets/parches/` (necesita Chrome). El de Docusaurus es del repositorio oficial y solo sale a lápiz; los que son así se apuntan en `SOLO_LAPIZ`, dentro de `generar.mjs`. Los logos son marcas de sus dueños.

## CV

Los textos están en `arte/cv/es.json` y `arte/cv/en.json`. Tras cambiarlos, `node arte/cv/generar.mjs` rehace los PDF y sus imágenes. Los de `public/cv/` se publican y no llevan dirección, teléfono ni fecha de nacimiento; esos datos están en `arte/cv/privado.json`, que no debe publicarse.

## Figuras de papel de la portada

Están modelados con código (Three.js) en `src/escena3d.ts`: `ventana`, `marco` y `lapiz`, en papel plegado. Cada figura es una lista de caras con su color y sus esquinas. Si el navegador no admite WebGL, se ven las pegatinas en su lugar.

## Pegatinas y texturas

Las pegatinas son renders 3D con borde troquelado y están en `public/assets/stickers/`. Para usar las tuyas, guarda un PNG o WebP cuadrado con fondo transparente y borde blanco, y pon su ruta en `aficiones.json`. Los modelos están en `arte/pegatinas.ts`; `node arte/pegatinas.mjs camara` vuelve a dibujar el que le digas y muestra su `pliegue`.

El corcho, la madera y el papel están en `public/assets/texturas/`. El código que generó todo está en `arte/`; no se publica con la web.
