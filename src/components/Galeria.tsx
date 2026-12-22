import { useEffect, useRef, useState } from 'react';
import obras from '../data/galeria.json';
import type { Lang, Textos } from '../lib';

export default function Galeria({ lang, tx }: { lang: Lang; tx: Textos['galeria'] }) {
  const [abierta, setAbierta] = useState<number | null>(null);
  const dialogo = useRef<HTMLDialogElement>(null);
  const obra = abierta === null ? null : obras[abierta];
  const mover = (d: number) => setAbierta((i) => (i === null ? i : (i + d + obras.length) % obras.length));

  useEffect(() => {
    if (obra && !dialogo.current?.open) dialogo.current?.showModal();
  }, [obra]);

  return (
    <>
      <div className="muro">
        {obras.map((o, i) => (
          <button key={o.id} type="button" onClick={() => setAbierta(i)}>
            <i><img src={o.imagen} alt="" width={o.ancho} height={o.alto} /></i>
            <span>{o[lang]}</span>
          </button>
        ))}
      </div>
      <dialog
        ref={dialogo}
        className="visor"
        aria-label={obra?.[lang]}
        onClose={() => setAbierta(null)}
        onClick={(e) => e.target === e.currentTarget && dialogo.current?.close()}
        onKeyDown={(e) => {
          if (e.key === 'ArrowRight') mover(1);
          if (e.key === 'ArrowLeft') mover(-1);
        }}
      >
        {obra && (
          <figure>
            <i><img src={obra.imagen} alt={obra[lang]} width={obra.ancho} height={obra.alto} /></i>
            <figcaption>
              <strong>{obra[lang]}</strong>
              <span>
                <button type="button" onClick={() => mover(-1)}>{tx.anterior}</button>
                <button type="button" onClick={() => mover(1)}>{tx.siguiente}</button>
                <button type="button" onClick={() => dialogo.current?.close()}>{tx.cerrar}</button>
              </span>
            </figcaption>
          </figure>
        )}
      </dialog>
    </>
  );
}
