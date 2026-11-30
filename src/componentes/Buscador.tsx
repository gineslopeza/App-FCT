import { useEffect, useId, useMemo, useState } from 'react';
import { Building2, CornerDownLeft, GraduationCap, Search } from 'lucide-react';
import { useApp } from '../datos/estado';
import { nombreCompleto } from '../datos/modelo';
import { progreso } from '../datos/avisos';
import { Modal } from './ui';

const sinTildes = (s: string) => s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
type Resultado = { id: string; tipo: 'alumno' | 'empresa'; titulo: string; detalle: string; ir: string };

/** Búsqueda global (Ctrl+K): alumnado por nombre, NIA, empresa o tutor, y empresas por nombre o localidad. */
export function Buscador({ onClose }: { onClose: () => void }) {
  const { datos } = useApp();
  const [q, setQ] = useState('');
  const [activo, setActivo] = useState(0);
  const id = useId();

  const indice = useMemo<(Resultado & { texto: string })[]>(() => [
    ...datos.alumnos.map((a) => {
      const p = progreso(a);
      return { id: 'a' + a.id, tipo: 'alumno' as const, titulo: nombreCompleto(a), detalle: [a.curso, a.empresa || 'Sin empresa', a.tutor && `Tutor: ${a.tutor}`, `${p.hechos} de ${p.total} pasos`].filter(Boolean).join(', '),
        ir: `#/alumnado/${encodeURIComponent(a.id)}`, texto: sinTildes([nombreCompleto(a), a.apellido1, a.nia, a.empresa, a.tutor, a.curso].join(' ')) };
    }),
    ...datos.empresas.map((e) => ({ id: 'e' + e.id, tipo: 'empresa' as const, titulo: e.nombre, detalle: [e.estado || 'Sin estado', e.localidad, e.sector].filter(Boolean).join(', '),
      ir: `#/empresas/${encodeURIComponent(e.id)}`, texto: sinTildes([e.nombre, e.localidad, e.sector, e.contacto, e.cif].join(' ')) })),
  ], [datos]);

  const resultados = useMemo(() => {
    const palabras = sinTildes(q.trim()).split(/\s+/).filter(Boolean);
    if (!palabras.length) return [];
    return indice.filter((r) => palabras.every((p) => r.texto.includes(p)))
      .sort((a, b) => Number(!sinTildes(a.titulo).startsWith(palabras[0])) - Number(!sinTildes(b.titulo).startsWith(palabras[0])))
      .slice(0, 12);
  }, [indice, q]);
  useEffect(() => setActivo(0), [q]);

  const abrir = (r: Resultado) => { onClose(); location.hash = r.ir; };
  const teclas = (e: React.KeyboardEvent) => {
    if (e.key === 'ArrowDown') { e.preventDefault(); setActivo((i) => Math.min(i + 1, resultados.length - 1)); }
    else if (e.key === 'ArrowUp') { e.preventDefault(); setActivo((i) => Math.max(i - 1, 0)); }
    else if (e.key === 'Enter' && resultados[activo]) { e.preventDefault(); abrir(resultados[activo]); }
  };

  return (
    <Modal title="Buscar alumno o empresa" onClose={onClose}>
      <div className="relative">
        <Search size={17} className="pointer-events-none absolute top-2.5 left-3 text-slate-400" aria-hidden />
        <input className="input py-2 pl-9 text-base" type="search" role="combobox" aria-expanded={resultados.length > 0} aria-controls={`${id}-lista`}
          aria-activedescendant={resultados[activo] ? `${id}-${activo}` : undefined} aria-autocomplete="list" aria-label="Buscar"
          placeholder="Nombre, NIA, empresa, tutor o localidad" value={q} onChange={(e) => setQ(e.target.value)} onKeyDown={teclas} />
      </div>
      <div className="mt-3 min-h-24" aria-live="polite">
        {q.trim() && !resultados.length && <p className="px-1 py-4 text-center text-sm text-slate-600">No hay nadie con «{q.trim()}». Prueba con el primer apellido, el NIA o el nombre de la empresa.</p>}
        {!q.trim() && <p className="px-1 py-4 text-center text-sm text-slate-500">Escribe para buscar entre {datos.alumnos.length} alumnos y {datos.empresas.length} empresas.</p>}
        {resultados.length > 0 && (
          <ul id={`${id}-lista`} role="listbox" aria-label="Resultados" className="max-h-[50vh] space-y-0.5 overflow-y-auto">
            {resultados.map((r, i) => {
              const I = r.tipo === 'alumno' ? GraduationCap : Building2;
              return (
                <li key={r.id} id={`${id}-${i}`} role="option" aria-selected={i === activo} onMouseEnter={() => setActivo(i)} onMouseDown={(e) => e.preventDefault()} onClick={() => abrir(r)}
                  className={`flex cursor-pointer items-center gap-3 rounded-md px-2 py-2 ${i === activo ? 'bg-blue-50 text-blue-900' : ''}`}>
                  <span className={`flex size-8 shrink-0 items-center justify-center rounded-md ${r.tipo === 'alumno' ? 'bg-blue-100 text-blue-700' : 'bg-slate-100 text-slate-700'}`}><I size={16} aria-hidden /></span>
                  <span className="min-w-0 flex-1"><span className="block truncate text-sm font-semibold">{r.titulo}</span><span className="block truncate text-xs text-slate-600">{r.detalle}</span></span>
                  {i === activo && <CornerDownLeft size={14} className="shrink-0 text-slate-500" aria-hidden />}
                </li>
              );
            })}
          </ul>
        )}
      </div>
      <p className="mt-2 border-t border-slate-100 pt-2 text-xs text-slate-500">Flechas para moverte, Intro para abrir, Esc para cerrar.</p>
    </Modal>
  );
}
