import proyectos from '../data/proyectos.json';
import dibujados from '../data/logos-lapiz.json';
import type { Lang, Textos } from '../lib';
import { Filtros, useFiltro } from './Filtros';

// Logos a lápiz: los crea arte/parches/generar.mjs
const logos: Record<string, { imagen: string; ancho: number; alto: number }> = dibujados;
const TIPOS = ['dev', 'ux'];
// Con pocos proyectos, los filtros estorban más que ayudan
const FILTRAR = proyectos.length > 4;

export default function Proyectos({ lang, tx, filtros }: { lang: Lang; tx: Textos['proyectos']; filtros: Textos['filtros'] }) {
  const [filtro, setFiltro] = useFiltro(TIPOS);
  const visibles = proyectos.filter((p) => !FILTRAR || filtro === 'todo' || p.tipo === filtro);
  return (
    <>
      {FILTRAR && <Filtros tipos={TIPOS} filtro={filtro} onCambio={setFiltro} textos={filtros} />}
      <div className="proyectos">
        {visibles.map((p) => (
          <article key={p.id}>
            <div className="portada">
              <img src={p.imagen} alt="" width={800} height={500} />
            </div>
            <div className="datos">
              <p className="tipo">{filtros[p.tipo as 'dev' | 'ux']} · {p.fecha}</p>
              <h3>{p.web ? <a href={p.web}>{p[lang].titulo}</a> : p[lang].titulo}</h3>
              <p>{p[lang].texto}</p>
              <ul className="hechocon" aria-label={tx.hecho}>
                {p.etiquetas.map((e) => (
                  <li key={e}>
                    {logos[e] && <img src={logos[e].imagen} alt="" width={logos[e].ancho} height={logos[e].alto} loading="lazy" />}
                    {e}
                  </li>
                ))}
              </ul>
              {(p.web || p.codigo) && (
                <p className="enlaces">
                  {p.web && <a href={p.web} aria-label={`${tx.ver}: ${p[lang].titulo}`}>{tx.ver} ↗</a>}
                  {p.codigo && <a href={p.codigo}>{tx.codigo}</a>}
                </p>
              )}
            </div>
          </article>
        ))}
      </div>
    </>
  );
}
