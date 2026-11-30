import { useMemo } from 'react';
import { FIRMAS, dias, fechaLarga, sumarDias } from '../datos/avisos';
import type { Alumno, Curso } from '../datos/modelo';

/**
 * Planificador de las próximas semanas, una fila por grupo: cuándo acaba el plazo para confirmar la FE
 * (10 días naturales antes del inicio) y cuándo empieza. Es lo que más condiciona el trabajo del tutor,
 * así que va lo primero en el panel. Cada marca es un enlace al grupo con su descripción completa.
 */
const SEMANAS = 10;

type Marca = { fecha: string; tipo: 'limite' | 'inicio'; n: number; pendientes: number };

const lunes = (iso: string) => { const d = new Date(iso + 'T12:00'); const w = (d.getDay() + 6) % 7; return sumarDias(iso, -w); };

export function Calendario({ cursos, alumnos, hoy }: { cursos: Curso[]; alumnos: Alumno[]; hoy: string }) {
  const desde = lunes(hoy);
  const hasta = sumarDias(desde, SEMANAS * 7);
  const total = SEMANAS * 7;
  const pos = (iso: string) => `${(dias(desde, iso) / total) * 100}%`;

  const filas = useMemo(() => cursos.map((c) => {
    const del = alumnos.filter((a) => a.curso === c.codigo && a.fechaInicio);
    const m = new Map<string, Marca>();
    for (const a of del) {
      const confirmada = FIRMAS.every((f) => a.pasos[f]);
      const limite = sumarDias(a.fechaInicio!, -10);
      const add = (fecha: string, tipo: Marca['tipo']) => {
        if (fecha < desde || fecha >= hasta) return;
        const k = tipo + fecha;
        const x = m.get(k) ?? { fecha, tipo, n: 0, pendientes: 0 };
        x.n++; if (!confirmada) x.pendientes++;
        m.set(k, x);
      };
      add(a.fechaInicio!, 'inicio');
      if (!confirmada) add(limite, 'limite');
    }
    const primera = del.map((a) => a.fechaInicio!).sort()[0];
    return { curso: c.codigo, primera, marcas: [...m.values()].sort((a, b) => a.fecha.localeCompare(b.fecha)) };
  }), [cursos, alumnos, desde, hasta]);

  const semanas = Array.from({ length: SEMANAS }, (_, i) => sumarDias(desde, i * 7));

  return (
    <div className="calendario">
      <div className="grid grid-cols-[4.5rem_1fr] text-xs text-slate-600">
        <span />
        <div className="relative h-6">
          {semanas.map((s, i) => {
            const d = new Date(s + 'T12:00');
            const mesNuevo = i === 0 || d.getDate() <= 7;
            return (
              <span key={s} className="absolute top-0 -translate-x-0 pl-1 whitespace-nowrap" style={{ left: pos(s) }}>
                <span className={mesNuevo ? 'font-bold text-slate-800' : ''}>{d.getDate()} {mesNuevo ? d.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '') : ''}</span>
              </span>
            );
          })}
        </div>
      </div>
      <ol className="relative" aria-label="Plazos e inicios de las próximas semanas por grupo">
        {/* rejilla de semanas y la línea de hoy */}
        <div className="pointer-events-none absolute inset-y-0 right-0 left-[4.5rem]" aria-hidden>
          {semanas.map((s) => <span key={s} className="absolute inset-y-0 border-l border-slate-200" style={{ left: pos(s) }} />)}
          <span className="hoy absolute inset-y-0 w-0.5" style={{ left: pos(hoy) }} />
        </div>
        {filas.map((f) => (
          <li key={f.curso} className="relative grid min-h-11 grid-cols-[4.5rem_1fr] items-center border-b border-slate-100 last:border-0">
            <a href={`#/alumnado/curso:${f.curso}`} className="text-sm font-bold text-slate-800 hover:underline">{f.curso}</a>
            <div className="relative h-11">
              {f.marcas.map((m) => {
                const d = dias(hoy, m.fecha);
                const urgente = m.tipo === 'limite' && d <= 7;
                const texto = m.tipo === 'limite'
                  ? `${f.curso}: el ${fechaLarga(m.fecha)} acaba el plazo para confirmar la FE de ${m.pendientes} ${m.pendientes === 1 ? 'alumno' : 'alumnos'}`
                  : `${f.curso}: el ${fechaLarga(m.fecha)} empiezan ${m.n} ${m.n === 1 ? 'alumno' : 'alumnos'}${m.pendientes ? `, ${m.pendientes} sin confirmar` : ''}`;
                // cerca del borde derecho la etiqueta se abre hacia la izquierda
                const p = dias(desde, m.fecha) / total;
                const lado = p > 0.8 ? { right: `calc(${(1 - p) * 100}% - 0.4rem)` } : { left: `calc(${p * 100}% - 0.4rem)` };
                return (
                  <a key={m.tipo + m.fecha} href={`#/alumnado/curso:${f.curso}`} aria-label={texto} title={texto} style={lado}
                    className={`marca absolute top-1/2 flex -translate-y-1/2 items-center ${p > 0.8 ? 'flex-row-reverse pr-1 pl-2' : 'pr-2 pl-1'} gap-1 rounded-full border py-0.5 text-xs font-semibold whitespace-nowrap ${m.tipo === 'limite' ? (urgente ? 'marca-urgente' : 'marca-limite') : 'marca-inicio'}`}>
                    <span className="punto-marca size-2.5 rounded-full" aria-hidden />
                    {m.tipo === 'limite' ? `Confirmar ${m.pendientes}` : `Empiezan ${m.n}`}
                  </a>
                );
              })}
              {!f.marcas.length && <span className="absolute top-1/2 left-2 -translate-y-1/2 rounded bg-white px-1 text-xs text-slate-600">{f.primera ? (f.primera >= hasta ? `Empieza el ${fechaLarga(f.primera)}` : 'Ya ha empezado') : 'Sin fecha de inicio'}</span>}
            </div>
          </li>
        ))}
      </ol>
      <p className="mt-3 flex flex-wrap gap-x-5 gap-y-1 text-xs text-slate-600">
        <span className="flex items-center gap-1.5"><span className="marca-limite size-2.5 rounded-full border" aria-hidden /> Último día para confirmar la FE (10 días antes)</span>
        <span className="flex items-center gap-1.5"><span className="marca-inicio size-2.5 rounded-full border" aria-hidden /> Empieza la FE</span>
        <span className="flex items-center gap-1.5"><span className="hoy inline-block h-3 w-0.5" aria-hidden /> Hoy</span>
      </p>
    </div>
  );
}
