import { useEffect, useState } from 'react';

/** Filtro compartido. También responde a los enlaces <a data-filtro="…"> de la portada. */
export function useFiltro(tipos: string[]) {
  const [filtro, setFiltro] = useState('todo');
  useEffect(() => {
    const alPulsar = (e: MouseEvent) => {
      const f = (e.target as Element).closest<HTMLElement>('a[data-filtro]')?.dataset.filtro;
      if (f && ['todo', ...tipos].includes(f)) setFiltro(f);
    };
    document.addEventListener('click', alPulsar);
    return () => document.removeEventListener('click', alPulsar);
  }, []);
  return [filtro, setFiltro] as const;
}

interface Props { tipos: string[]; filtro: string; onCambio: (f: string) => void; textos: Record<string, string> }

export function Filtros({ tipos, filtro, onCambio, textos }: Props) {
  return (
    <div className="filtros" role="group" aria-label={textos.etiqueta}>
      {['todo', ...tipos].map((f) => (
        <button key={f} type="button" aria-pressed={f === filtro} onClick={() => onCambio(f)}>{textos[f]}</button>
      ))}
    </div>
  );
}
