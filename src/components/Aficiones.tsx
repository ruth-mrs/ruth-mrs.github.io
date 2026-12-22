import { useEffect, useRef, useState, type CSSProperties, type KeyboardEvent, type PointerEvent } from 'react';
import datos from '../data/aficiones.json';
import type { Lang, Textos } from '../lib';

type Aficion = Omit<(typeof datos)[number], 'favoritos' | 'pliegue'> & { favoritos: string[]; pliegue?: number };
type Posiciones = Record<string, { x: number; y: number }>;

const aficiones = datos as Aficion[];
const CLAVE = 'portfolio:pegatinas';
const FLECHAS: Record<string, [number, number]> = { ArrowLeft: [-3, 0], ArrowRight: [3, 0], ArrowUp: [0, -3], ArrowDown: [0, 3] };
const inicio = (): Posiciones => Object.fromEntries(aficiones.map(({ id, x, y }) => [id, { x, y }]));
const limitar = (n: number) => Math.min(90, Math.max(10, n));

export default function Aficiones({ lang, tx }: { lang: Lang; tx: Textos['aficiones'] }) {
  const [pos, setPos] = useState(inicio);
  const [orden, setOrden] = useState(aficiones.map((a) => a.id));
  const [activa, setActiva] = useState(aficiones[0].id);
  const [pegando, setPegando] = useState<string | null>(null);
  const [arrastrando, setArrastrando] = useState<string | null>(null);
  const tablero = useRef<HTMLDivElement>(null);
  const ficha = useRef<HTMLDivElement>(null);
  const gesto = useRef({ px: 0, py: 0, x: 0, y: 0, movido: false });

  useEffect(() => {
    try {
      const guardado = JSON.parse(localStorage.getItem(CLAVE) ?? '{}');
      // Si hay pegatinas nuevas desde la última visita, se vuelve al reparto inicial para que no se tapen
      if (aficiones.some(({ id }) => !guardado?.[id])) return;
      setPos((p) => Object.fromEntries(Object.entries(p).map(([id, v]) => {
        const g = guardado?.[id];
        return [id, Number.isFinite(g?.x) && Number.isFinite(g?.y) ? { x: limitar(g.x), y: limitar(g.y) } : v];
      })));
    } catch { /* sin almacenamiento: se usan las posiciones del JSON */ }
  }, []);

  const guardar = (p: Posiciones) => { try { localStorage.setItem(CLAVE, JSON.stringify(p)); } catch { /* opcional */ } };
  const colocar = (id: string, x: number, y: number) => {
    const nuevas = { ...pos, [id]: { x: limitar(x), y: limitar(y) } };
    setPos(nuevas);
    return nuevas;
  };

  const alBajar = (e: PointerEvent<HTMLButtonElement>, id: string) => {
    if (e.button !== 0) return;
    e.currentTarget.setPointerCapture(e.pointerId);
    gesto.current = { px: e.clientX, py: e.clientY, ...pos[id], movido: false };
    setArrastrando(id);
    setPegando(null);
    setOrden((o) => [...o.filter((i) => i !== id), id]);
  };
  const alMover = (e: PointerEvent, id: string) => {
    if (arrastrando !== id || !tablero.current) return;
    const g = gesto.current;
    const dx = e.clientX - g.px, dy = e.clientY - g.py;
    if (!g.movido && Math.hypot(dx, dy) < 6) return;
    g.movido = true;
    const caja = tablero.current.getBoundingClientRect();
    colocar(id, g.x + (dx / caja.width) * 100, g.y + (dy / caja.height) * 100);
  };
  const alSoltar = () => {
    if (arrastrando && gesto.current.movido) guardar(pos);
    if (arrastrando) setPegando(arrastrando);
    setArrastrando(null);
  };
  // En táctil, el navegador cancela el gesto cuando el dedo baja por la página: la pegatina vuelve a su sitio
  const alCancelar = () => {
    if (arrastrando) colocar(arrastrando, gesto.current.x, gesto.current.y);
    gesto.current.movido = false;
    setArrastrando(null);
  };
  const abrir = (id: string) => {
    setActiva(id);
    if (matchMedia('(max-width: 860px)').matches) ficha.current?.scrollIntoView({ block: 'nearest' });
  };
  const alTeclear = (e: KeyboardEvent, id: string) => {
    const f = FLECHAS[e.key];
    if (!f) return;
    e.preventDefault();
    guardar(colocar(id, pos[id].x + f[0], pos[id].y + f[1]));
  };

  const a = aficiones.find((x) => x.id === activa)!;
  return (
    <div className="corcho">
      <div className="tablero" ref={tablero}>
        {aficiones.map((s) => (
          <button
            key={s.id}
            type="button"
            className="pegatina"
            aria-label={s[lang].titulo}
            aria-pressed={s.id === activa}
            data-estado={arrastrando === s.id ? 'cogida' : pegando === s.id ? 'pegando' : undefined}
            onAnimationEnd={(e) => { if (e.animationName === 'pegar-vinilo') setPegando(null); }}
            style={{ left: `${pos[s.id].x}%`, top: `${pos[s.id].y}%`, zIndex: orden.indexOf(s.id) + 1, '--giro': `${s.giro}deg`, '--tope': `${s.pliegue ?? 170}%`, '--img': `url(${s.sticker})`, '--luz': `${(pos[s.id].x * 1.3 + pos[s.id].y * 0.9) % 100}%` } as CSSProperties}
            onPointerDown={(e) => alBajar(e, s.id)}
            onPointerMove={(e) => alMover(e, s.id)}
            onPointerUp={alSoltar}
            onPointerCancel={alCancelar}
            onClick={() => { if (!gesto.current.movido) abrir(s.id); gesto.current.movido = false; }}
            onKeyDown={(e) => alTeclear(e, s.id)}
          >
            <span className="vinilo">
              <span className="frente"><img src={s.sticker} alt="" width={720} height={720} draggable={false} /></span>
              <span className="dorso"><span /></span>
            </span>
          </button>
        ))}
      </div>
      <div className="ficha" ref={ficha} aria-live="polite">
        <img className="chincheta" src="/assets/stickers/chincheta.webp" alt="" width={240} height={240} />
        <div key={a.id} className="contenido">
          <h3>{a[lang].titulo}</h3>
          <p>{a[lang].texto}</p>
          {a.favoritos.length > 0 && <p><strong>{tx.favoritos}:</strong> {a.favoritos.join(', ')}</p>}
        </div>
      </div>
      <p className="ayuda">
        <span>{tx.ayuda}</span>
        <button type="button" onClick={() => { setPos(inicio()); guardar(inicio()); }}>{tx.reset}</button>
      </p>
    </div>
  );
}
