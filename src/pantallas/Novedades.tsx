import { useEffect, type ReactNode } from 'react';
import { CheckCircle2, Loader2, RefreshCw } from 'lucide-react';
import { enEscritorio } from '../datos/almacen';
import { apartados, compararVersiones } from '../datos/novedades';
import { buscarActualizacion, useActualizacion } from '../componentes/Actualizaciones';
import { NOVEDADES, VERSION, marcarNovedadesVistas, useVersionPublicada, recargarVersionNueva } from '../componentes/Versiones';
import { PageHeader } from '../componentes/ui';
import { ir } from '../App';

const fechaLarga = (iso: string) => new Date(iso + 'T12:00:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

/** **negrita** y `código` del CHANGELOG. */
function enLinea(s: string): ReactNode[] {
  return s.split(/(\*\*[^*]+\*\*|`[^`]+`)/g).map((t, i) =>
    t.startsWith('**') ? <strong key={i} className="font-semibold text-slate-900">{t.slice(2, -2)}</strong>
      : t.startsWith('`') ? <code key={i} className="rounded bg-slate-100 px-1 text-[0.9em]">{t.slice(1, -1)}</code> : t);
}

/** Lista de versiones a la izquierda y lo que trae cada una a la derecha, como las notas de un lanzador de juegos. */
export default function Novedades({ elegida }: { elegida: string | null }) {
  useEffect(() => { marcarNovedadesVistas(); }, []);
  const publicadas = NOVEDADES.filter((n) => !n.proxima);
  const n = NOVEDADES.find((x) => x.version === elegida) ?? publicadas.find((x) => x.version === VERSION) ?? NOVEDADES[0];

  return (
    <>
      <PageHeader title="Versiones y novedades">Qué trae cada versión de App FCT. Estás usando la {VERSION}.</PageHeader>
      <EstadoActualizacion />
      <div className="grid items-start gap-6 lg:grid-cols-[16rem_minmax(0,1fr)]">
        <nav aria-label="Versiones" className="card overflow-hidden lg:sticky lg:top-6">
          <ul className="divide-y divide-slate-200">
            {NOVEDADES.map((x) => {
              const activa = x === n;
              const enUso = x.version === VERSION;
              return (
                <li key={x.version}>
                  <a href={`#/novedades/${encodeURIComponent(x.version)}`} aria-current={activa ? 'page' : undefined}
                    className={`flex items-center justify-between gap-2 px-4 py-3 text-sm ${activa ? 'bg-blue-50 text-blue-900' : 'text-slate-700 hover:bg-slate-50'}`}>
                    <span className="min-w-0">
                      <span className="block font-semibold tabular-nums">{x.proxima ? 'Próxima versión' : `Versión ${x.version}`}</span>
                      <span className="block text-xs text-slate-600">{x.fecha ? fechaLarga(x.fecha) : 'En preparación'}</span>
                    </span>
                    {enUso && <span className="chip shrink-0">En uso</span>}
                    {!enUso && !x.proxima && compararVersiones(x.version, VERSION) > 0 && <span className="chip shrink-0 border-blue-200 text-blue-800">Nueva</span>}
                  </a>
                </li>
              );
            })}
          </ul>
        </nav>

        {n ? (
          <article className="card p-6" aria-labelledby="t-version">
            <h2 id="t-version" className="text-xl font-bold text-slate-900">{n.proxima ? 'Próxima versión' : `Versión ${n.version}`}</h2>
            <p className="mt-0.5 text-sm text-slate-600">
              {n.proxima
                ? 'Cambios ya hechos que saldrán en la próxima versión. En la web ya están; la app de escritorio los recibe con la próxima actualización.'
                : `Publicada el ${n.fecha ? fechaLarga(n.fecha) : '(sin fecha)'}.`}
            </p>
            <div className="mt-5 max-w-[75ch] space-y-6">
              {apartados(n.cuerpo).map((a, i) => (
                <section key={i}>
                  {a.titulo && <h3 className="mb-2 font-bold text-slate-800">{a.titulo}</h3>}
                  {a.parrafos.map((p, j) => <p key={j} className="mb-2 text-[15px] text-slate-700">{enLinea(p)}</p>)}
                  {a.puntos.length > 0 && (
                    <ul className="space-y-1.5 text-[15px] leading-relaxed text-slate-700">
                      {a.puntos.map((p, j) => (
                        <li key={j} className="flex gap-2" style={{ paddingLeft: p.nivel * 20 }}>
                          <span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden />
                          <span>{enLinea(p.texto)}</span>
                        </li>
                      ))}
                    </ul>
                  )}
                </section>
              ))}
            </div>
            {NOVEDADES.indexOf(n) < NOVEDADES.length - 1 && (
              <button className="btn mt-6" onClick={() => ir('novedades', NOVEDADES[NOVEDADES.indexOf(n) + 1].version)}>Ver la versión anterior</button>
            )}
          </article>
        ) : <p className="muted">No hay notas de versión.</p>}
      </div>
    </>
  );
}

/** Cómo se actualiza esta copia: la app de escritorio con su instalador firmado; la web, sola al publicarse. */
function EstadoActualizacion() {
  const act = useActualizacion();
  const nueva = useVersionPublicada();
  if (!enEscritorio()) return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm" role="status">
      {nueva ? <>
        <RefreshCw size={16} className="text-blue-700" aria-hidden />
        <span className="flex-1">Hay una versión nueva publicada.</span>
        <button className="btn btn-sm btn-primary" onClick={() => void recargarVersionNueva()}>Recargar ahora</button>
      </> : <>
        <CheckCircle2 size={16} className="text-emerald-700" aria-hidden />
        <span className="flex-1">Tienes la última versión. La web se actualiza sola: cuando se publica una versión nueva, la pantalla se recarga en cuanto dejas de escribir.</span>
      </>}
    </div>
  );
  const ocupada = act.fase === 'buscando' || act.fase === 'descargando';
  return (
    <div className="mb-6 flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 bg-white px-4 py-3 text-sm">
      <span className="flex-1" role="status">
        {act.fase === 'buscando' && 'Buscando una versión nueva…'}
        {act.fase === 'al_dia' && 'Tienes la última versión.'}
        {act.fase === 'descargando' && `Descargando la versión ${act.version}${act.pct !== null ? ` (${act.pct} %)` : ''}…`}
        {act.fase === 'lista' && `Versión ${act.version} instalada. Se usará al reiniciar la app.`}
        {act.fase === 'error' && <span className="text-red-700">{act.mensaje}</span>}
        {act.fase === 'nada' && 'La app de escritorio busca versiones nuevas sola cada vez que se abre y se actualiza sin perder nada.'}
      </span>
      <button className="btn btn-sm" disabled={ocupada} onClick={() => void buscarActualizacion(false)}>
        {ocupada ? <Loader2 size={14} className="animate-spin" aria-hidden /> : <RefreshCw size={14} aria-hidden />} Buscar ahora
      </button>
    </div>
  );
}
