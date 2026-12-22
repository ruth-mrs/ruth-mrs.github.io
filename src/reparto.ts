export interface Sitio { x: number; y: number }

/** Esparce piezas de distinto tamaño sin que se pisen ni formen filas. Siempre da el mismo resultado. */
export function repartir(tamanos: number[], ancho: number, alto: number, etiqueta: number, semilla = 5): Sitio[] {
  const azar = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  azar();
  // Cada pieza ocupa un círculo, algo más bajo para que quepa la etiqueta
  const p = tamanos.map((d) => ({ r: d / 2 + etiqueta * 0.62, x: azar() * ancho, y: azar() * alto }));
  for (let vuelta = 0; vuelta < 900; vuelta++) {
    for (const a of p) for (const b of p) {
      if (a === b) continue;
      const dx = b.x - a.x || 0.01, dy = b.y - a.y || 0.01, d = Math.hypot(dx, dy), falta = a.r + b.r - d;
      if (falta <= 0) continue;
      const f = (falta * 0.25) / d;
      a.x -= dx * f; a.y -= dy * f; b.x += dx * f; b.y += dy * f;
    }
    for (const a of p) {
      a.x = Math.min(ancho - a.r, Math.max(a.r, a.x));
      a.y = Math.min(alto - a.r, Math.max(a.r, a.y));
    }
  }
  return p.map((a) => ({ x: (a.x / ancho) * 100, y: ((a.y - etiqueta * 0.4) / alto) * 100 }));
}
