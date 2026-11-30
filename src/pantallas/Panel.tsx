import { useMemo } from 'react';
import { AlertTriangle, Building2, CalendarClock, CalendarDays, CheckCircle2, ChevronDown, FileSignature, GraduationCap, Info, UserCheck, Users } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { fechaCorta, useDerivados } from '../datos/derivados';
import { FIRMAS, agruparAvisos, dias, hoyISO, progreso, sumarDias, textoGrupo, todosLosAvisos, type GrupoAvisos } from '../datos/avisos';
import { ESTADOS_EMPRESA, FASES, PASOS, nombreCompleto, type Alumno } from '../datos/modelo';
import { Barra, BarraApilada, ChipEstado, Empty, Field, PageHeader, Progreso } from '../componentes/ui';
import { Calendario } from '../componentes/Calendario';
import type { LucideIcon } from 'lucide-react';
import { ir } from '../App';

const COLOR_ESTADO: Record<string, string> = {
  'Contactar': 'bg-amber-400', 'Pendiente respuesta': 'bg-amber-200', 'Disponible': 'bg-blue-500', 'Asignada': 'bg-emerald-600', 'No disponible': 'bg-slate-400', '': 'bg-slate-300',
};

export default function Panel() {
  const { datos } = useApp();
  const [prefs] = usePreferencias();
  const { empresas, profesores } = useDerivados();
  const hoy = hoyISO();
  const avisos = useMemo(() => todosLosAvisos(datos, hoy), [datos, hoy]);
  const grupos = useMemo(() => agruparAvisos(avisos), [avisos]);
  const als = datos.alumnos;
  const total = als.length;
  const conEmpresa = als.filter((a) => a.empresa).length;
  const conTutor = als.filter((a) => a.tutor).length;
  const confirmadas = als.filter((a) => FIRMAS.every((f) => a.pasos[f])).length;
  const urgentes = avisos.filter((a) => a.nivel === 'urgente').length;
  const hablar = empresas.filter((e) => e.hablar);
  const yo = prefs.yo?.toUpperCase();
  const mios = yo ? als.filter((a) => a.tutor.toUpperCase() === yo) : [];
  const misEmpresas = yo ? hablar.filter((e) => e.responsable.toUpperCase() === yo) : [];
  const importantes = grupos.filter((g) => g.nivel !== 'info');
  const otros = grupos.filter((g) => g.nivel === 'info');

  return (
    <>
      <PageHeader title={prefs.yo ? `Hola, ${capital(prefs.yo)}` : 'Panel'}>
        {resumen(total, datos.cursos.length, urgentes, hablar.length)}
      </PageHeader>

      {!prefs.yo && profesores.length > 0 && <QuienEres profesores={profesores} />}

      <section className="card mb-6 overflow-hidden" aria-labelledby="t-curso">
        <div className="grid divide-y divide-slate-200 lg:grid-cols-[1fr_20rem] lg:divide-x lg:divide-y-0">
          <div className="p-5">
            <div className="mb-3 flex flex-wrap items-baseline justify-between gap-2">
              <h2 id="t-curso" className="h2 flex items-center gap-2"><CalendarDays size={18} className="text-blue-700" aria-hidden /> Las próximas diez semanas</h2>
              <span className="text-xs text-slate-600">Pulsa una marca para ver el grupo</span>
            </div>
            <div className="hidden md:block"><Calendario cursos={datos.cursos} alumnos={als} hoy={hoy} /></div>
            <div className="md:hidden"><ProximasFechas alumnos={als} hoy={hoy} /></div>
          </div>
          <div className="space-y-4 bg-slate-50 p-5">
            <h2 className="h2">Cómo va el curso</h2>
            <Medidor icono={Building2} texto="Con empresa" valor={conEmpresa} total={total} href="#/alumnado" />
            <Medidor icono={UserCheck} texto="Con tutor de FE" valor={conTutor} total={total} href="#/reparto" />
            <Medidor icono={FileSignature} texto="FE confirmada por las 4 partes" valor={confirmadas} total={total} href="#/alumnado" />
            <p className="border-t border-slate-200 pt-3 text-xs text-slate-600"><Users size={13} className="mr-1 inline" aria-hidden />{total} alumnos en {datos.cursos.length} grupos</p>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[1.5fr_1fr]">
        <div className="space-y-6">
        <section className="card p-5" aria-labelledby="t-avisos">
          <div className="mb-1 flex items-center justify-between gap-2">
            <h2 id="t-avisos" className="h2 flex items-center gap-2"><AlertTriangle size={18} className="text-amber-700" aria-hidden /> Qué hay que resolver</h2>
            <span className="text-xs text-slate-600">{avisos.length} avisos</span>
          </div>
          <p className="muted mb-3">La FE tiene que estar confirmada por tutor, dirección, alumno y empresa 10 días naturales antes de empezar. Si no, SAO la bloquea.</p>
          {importantes.length ? (
            <ul className="space-y-1.5">{importantes.slice(0, 12).map((g) => <FilaGrupo key={g.clave} g={g} hoy={hoy} />)}</ul>
          ) : <Empty><CheckCircle2 size={18} className="mx-auto mb-1 text-emerald-700" aria-hidden />Nada urgente ni pendiente de plazo.</Empty>}
          {otros.length > 0 && (
            <details className="mt-3 text-sm">
              <summary className="cursor-pointer font-semibold text-slate-600">Otros avisos ({otros.reduce((n, g) => n + g.avisos.length, 0)})</summary>
              <ul className="mt-2 space-y-1.5">{otros.map((g) => <FilaGrupo key={g.clave} g={g} hoy={hoy} />)}</ul>
            </details>
          )}
        </section>
        <Embudo alumnos={als} />
        </div>

        <div className="space-y-6">
          <section className="card p-5" aria-labelledby="t-hablar">
            <div className="mb-3 flex items-center justify-between gap-2">
              <h2 id="t-hablar" className="h2 flex items-center gap-2"><Building2 size={18} className="text-blue-700" aria-hidden /> Hay que hablar con…</h2>
              <a className="text-sm font-semibold text-blue-700 hover:underline" href="#/empresas/hablar">Ver todas</a>
            </div>
            {hablar.length ? (
              <ul className="divide-y divide-slate-100">
                {[...misEmpresas, ...hablar.filter((e) => !misEmpresas.includes(e))].slice(0, 5).map((e) => (
                  <li key={e.id}>
                    <a href={`#/empresas/${encodeURIComponent(e.id)}`} className="flex items-center justify-between gap-3 rounded-md px-1 py-2 hover:bg-slate-50">
                      <span className="min-w-0">
                        <span className="block truncate font-semibold text-slate-900">{e.nombre}</span>
                        <span className="block truncate text-xs text-slate-600">{e.hablar}{e.responsable && `. Responsable: ${e.responsable}`}</span>
                      </span>
                      <ChipEstado estado={e.estado} />
                    </a>
                  </li>
                ))}
              </ul>
            ) : <Empty>No hay empresas pendientes.</Empty>}
            <div className="mt-4 border-t border-slate-100 pt-4">
              <h3 className="mb-2 text-sm font-semibold text-slate-700">Cartera de empresas por estado</h3>
              <BarraApilada etiqueta="Empresas por estado" partes={[...ESTADOS_EMPRESA, ''].map((s) => ({
                texto: s || 'Sin estado', valor: empresas.filter((e) => e.estado === s).length, color: COLOR_ESTADO[s], onClick: () => ir('empresas'),
              })).filter((p) => p.valor || p.texto !== 'Sin estado')} />
            </div>
          </section>
        </div>
      </div>

      {prefs.yo && (
        <section className="card mt-6 p-5" aria-labelledby="t-mios">
          <h2 id="t-mios" className="h2 mb-3">Tu alumnado ({mios.length})</h2>
          {mios.length ? (
            <ul className="grid gap-x-6 gap-y-1 md:grid-cols-2">
              {mios.map((a) => { const p = progreso(a); return (
                <li key={a.id}><a href={`#/alumnado/${encodeURIComponent(a.id)}`} className="flex items-center gap-3 rounded-md px-1 py-1.5 hover:bg-slate-50">
                  <span className="w-44 truncate text-sm font-semibold">{nombreCompleto(a)}</span>
                  <span className="chip">{a.curso}</span>
                  <Progreso valor={p.hechos} total={p.total} etiqueta={`Tramitación de ${nombreCompleto(a)}`} className="flex-1" />
                  <span className="w-10 text-right text-xs text-slate-600 tabular-nums">{p.hechos}/{p.total}</span>
                </a></li>
              ); })}
            </ul>
          ) : <p className="muted">Aún no tienes alumnado asignado. Mira el <a className="font-semibold text-blue-700 underline" href="#/reparto">reparto de tutorías</a>.</p>}
        </section>
      )}

      <section className="mt-6" aria-labelledby="t-grupos">
        <h2 id="t-grupos" className="h2 mb-3 flex items-center gap-2"><GraduationCap size={18} className="text-blue-700" aria-hidden /> Grupos</h2>
        <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5">
          {datos.cursos.map((c) => {
            const del = als.filter((a) => a.curso === c.codigo);
            const n = del.length;
            const hechos = del.reduce((s, a) => s + progreso(a).hechos, 0);
            const inicio = del.map((a) => a.fechaInicio).filter(Boolean).sort()[0] as string | undefined;
            const falta = inicio ? dias(hoy, inicio) : null;
            const fila = (t: string, v: number) => (
              <div className="flex items-center gap-2"><dt className="w-24 shrink-0">{t}</dt><dd className="flex flex-1 items-center gap-2"><Barra valor={v} total={n} etiqueta={`${t} en ${c.codigo}`} tono={v === n && n ? 'ok' : undefined} /><span className="w-9 text-right font-semibold text-slate-800 tabular-nums">{v}/{n}</span></dd></div>
            );
            return (
              <a key={c.codigo} href={`#/alumnado/curso:${c.codigo}`} className="card block p-4 transition-[border-color,box-shadow] duration-150 hover:border-slate-300 hover:shadow-md">
                <div className="mb-1 flex items-baseline justify-between"><span className="text-lg font-bold">{c.codigo}</span><span className="text-sm text-slate-600">{n} alumnos</span></div>
                <div className="mb-3 space-y-0.5 text-xs text-slate-600">
                  <p>Tramitación al {n ? Math.round((hechos / (n * PASOS.length)) * 100) : 0} %</p>
                  <p className={falta !== null && falta >= 0 && falta <= 21 ? 'font-semibold text-amber-800' : ''}>{inicio ? `Empieza el ${fechaCorta(inicio)}${falta !== null && falta >= 0 && falta <= 60 ? `, en ${falta} días` : ''}` : 'Sin fecha de inicio'}</p>
                </div>
                <dl className="space-y-1.5 text-xs text-slate-600">
                  {fila('Con empresa', del.filter((a) => a.empresa).length)}
                  {fila('Con tutor', del.filter((a) => a.tutor).length)}
                  {fila('Confirmadas', del.filter((a) => FIRMAS.every((f) => a.pasos[f])).length)}
                </dl>
              </a>
            );
          })}
        </div>
      </section>
    </>
  );
}

function FilaGrupo({ g, hoy }: { g: GrupoAvisos; hoy: string }) {
  const I = g.nivel === 'urgente' ? AlertTriangle : g.nivel === 'atencion' ? CalendarClock : Info;
  const c = g.nivel === 'urgente' ? 'border-red-200 bg-red-50' : g.nivel === 'atencion' ? 'border-amber-200 bg-amber-50' : 'border-slate-200 bg-slate-50';
  const ic = g.nivel === 'urgente' ? 'text-red-700' : g.nivel === 'atencion' ? 'text-amber-700' : 'text-slate-500';
  const nivel = g.nivel === 'urgente' ? 'Urgente' : g.nivel === 'atencion' ? 'Atención' : 'Información';
  const cabecera = (
    <>
      <I size={16} className={`mt-0.5 shrink-0 ${ic}`} aria-label={nivel} />
      <span className="flex-1 text-slate-800">{textoGrupo(g, hoy)}</span>
      {g.curso && <span className="chip shrink-0">{g.curso}</span>}
    </>
  );
  if (g.avisos.length === 1) {
    const a = g.avisos[0].alumno;
    return <li><a href={a ? `#/alumnado/${encodeURIComponent(a.id)}` : '#/panel'} className={`flex items-start gap-2.5 rounded-lg border px-3 py-2 text-sm hover:brightness-[0.98] ${c}`}>{cabecera}</a></li>;
  }
  return (
    <li>
      <details className={`group rounded-lg border text-sm ${c}`}>
        <summary className="flex cursor-pointer list-none items-start gap-2.5 px-3 py-2">{cabecera}<span className="mt-0.5 flex shrink-0 items-center gap-1 text-xs font-semibold text-blue-700"><span className="group-open:hidden">Ver nombres</span><span className="hidden group-open:inline">Ocultar</span><ChevronDown size={14} className="transition-transform duration-200 group-open:rotate-180" aria-hidden /></span></summary>
        <ul className="flex flex-wrap gap-1.5 px-3 pb-3 pl-9">
          {g.avisos.map((x) => x.alumno && (
            <li key={x.alumno.id}><a className="chip bg-white hover:border-slate-400 hover:underline" href={`#/alumnado/${encodeURIComponent(x.alumno.id)}`}>{nombreCompleto(x.alumno)}</a></li>
          ))}
        </ul>
      </details>
    </li>
  );
}

/** Fechas límite de confirmación y fechas de inicio de las próximas 10 semanas, agrupadas por día y curso. */
function ProximasFechas({ alumnos, hoy }: { alumnos: Alumno[]; hoy: string }) {
  const hasta = sumarDias(hoy, 70);
  const eventos = useMemo(() => {
    const m = new Map<string, { fecha: string; tipo: 'limite' | 'inicio'; curso: string; n: number }>();
    const add = (fecha: string, tipo: 'limite' | 'inicio', curso: string) => {
      if (fecha < hoy || fecha > hasta) return;
      const k = `${fecha}|${tipo}|${curso}`;
      const e = m.get(k) ?? { fecha, tipo, curso, n: 0 }; e.n++; m.set(k, e);
    };
    for (const a of alumnos) if (a.fechaInicio) {
      add(a.fechaInicio, 'inicio', a.curso);
      if (!FIRMAS.every((f) => a.pasos[f])) add(sumarDias(a.fechaInicio, -10), 'limite', a.curso);
    }
    return [...m.values()].sort((a, b) => a.fecha.localeCompare(b.fecha) || (a.tipo === 'limite' ? -1 : 1)).slice(0, 7);
  }, [alumnos, hoy, hasta]);
  return (
    <>
      {eventos.length ? (
        <ol className="space-y-2">
          {eventos.map((e) => {
            const d = dias(hoy, e.fecha);
            const fecha = new Date(e.fecha + 'T12:00');
            return (
              <li key={`${e.fecha}${e.tipo}${e.curso}`}>
                <a href={`#/alumnado/curso:${e.curso}`} className="flex items-center gap-3 rounded-md px-1 py-0.5 hover:bg-slate-50">
                  <span className={`flex w-12 shrink-0 flex-col items-center rounded-lg border py-1 leading-tight ${e.tipo === 'limite' ? 'border-amber-300 bg-amber-50 text-amber-900' : 'border-slate-200 bg-white text-slate-800'}`}>
                    <span className="text-xs font-semibold">{fecha.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}</span>
                    <span className="text-lg font-bold tabular-nums">{fecha.getDate()}</span>
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold text-slate-900">{e.tipo === 'limite' ? 'Límite para confirmar la FE' : 'Empieza la FE'}</span>
                    <span className="block text-xs text-slate-600">{e.curso}, {e.n} {e.n === 1 ? 'alumno' : 'alumnos'}{e.tipo === 'limite' ? ' sin confirmar' : ''}</span>
                  </span>
                  <span className={`shrink-0 text-xs font-semibold tabular-nums ${e.tipo === 'limite' && d <= 7 ? 'text-red-700' : 'text-slate-600'}`}>{d === 0 ? 'Hoy' : d === 1 ? 'Mañana' : `En ${d} días`}</span>
                </a>
              </li>
            );
          })}
        </ol>
      ) : <Empty>No hay fechas en las próximas diez semanas. Añade las fechas de inicio en la ficha de cada alumno.</Empty>}
    </>
  );
}

/** Cuántos alumnos tienen completa cada fase de la tramitación. */
function Embudo({ alumnos }: { alumnos: Alumno[] }) {
  const n = alumnos.length;
  const fases = FASES.map((f) => {
    const pasos = PASOS.filter((p) => p.fase === f.id);
    const hechos = alumnos.filter((a) => pasos.every((p) => a.pasos[p.clave])).length;
    // paso de esta fase que más alumnos tienen pendiente
    const atasco = pasos.map((p) => ({ p, faltan: alumnos.filter((a) => !a.pasos[p.clave]).length })).sort((a, b) => b.faltan - a.faltan)[0];
    return { ...f, hechos, atasco };
  });
  return (
    <section className="card p-5" aria-labelledby="t-embudo">
      <h2 id="t-embudo" className="h2 mb-1">Tramitación por fases</h2>
      <p className="muted mb-4">Alumnos con todos los pasos de cada fase hechos. Debajo, el paso que más falta.</p>
      <ol className="grid gap-4 sm:grid-cols-2">
        {fases.map((f, i) => (
          <li key={f.id} className="min-w-0">
            <div className="mb-1 flex items-baseline justify-between gap-2 text-sm">
              <span className="font-semibold text-slate-800"><span className="mr-1.5 text-slate-400 tabular-nums">{i + 1}</span>{f.titulo}</span>
              <span className="font-bold tabular-nums">{f.hechos}<span className="font-normal text-slate-500">/{n}</span></span>
            </div>
            <Barra valor={f.hechos} total={n} etiqueta={f.titulo} tono={f.hechos === n && n ? 'ok' : undefined} alto="h-2.5" />
            {f.atasco && f.atasco.faltan > 0
              ? <p className="mt-1.5 truncate text-xs text-slate-600" title={f.atasco.p.label}>Falta «{f.atasco.p.corto}» a {f.atasco.faltan}</p>
              : <p className="mt-1.5 text-xs text-emerald-700">Fase completa</p>}
          </li>
        ))}
      </ol>
    </section>
  );
}

/** Una frase con lo esencial, en vez de seis cifras sueltas. */
function resumen(total: number, grupos: number, urgentes: number, hablar: number) {
  const partes = [urgentes && `${urgentes} ${urgentes === 1 ? 'aviso urgente' : 'avisos urgentes'}`, hablar && `${hablar} ${hablar === 1 ? 'empresa' : 'empresas'} con las que hablar`].filter(Boolean);
  return `${total} alumnos en ${grupos} grupos. ${partes.length ? `Hoy hay ${partes.join(' y ')}.` : 'Hoy no hay nada urgente.'}`;
}

function Medidor({ icono: I, texto, valor, total, href }: { icono: LucideIcon; texto: string; valor: number; total: number; href: string }) {
  const p = total ? Math.round((valor / total) * 100) : 0;
  return (
    <a href={href} className="group block rounded-md">
      <div className="mb-1 flex items-center justify-between gap-2 text-sm">
        <span className="flex items-center gap-1.5 text-slate-700 group-hover:underline"><I size={15} className="text-slate-500" aria-hidden /> {texto}</span>
        <span className="font-bold tabular-nums">{valor}<span className="font-normal text-slate-500">/{total}</span></span>
      </div>
      <Barra valor={valor} total={total} etiqueta={texto} tono={p === 100 ? 'ok' : undefined} alto="h-2" />
    </a>
  );
}

/** Primera vez en este equipo: elegir quién eres para ver primero lo tuyo. */
function QuienEres({ profesores }: { profesores: string[] }) {
  const [, setPrefs] = usePreferencias();
  return (
    <div className="mb-6 flex flex-wrap items-end gap-3 rounded-xl border border-blue-200 bg-blue-50 p-4">
      <div className="min-w-60 flex-1">
        <p className="font-semibold text-blue-900">¿Quién eres?</p>
        <p className="text-sm text-blue-900">Así verás primero tu alumnado y tus empresas, y tus contactos irán firmados. Se guarda solo en este equipo.</p>
      </div>
      <Field label="Profesor/a" className="w-56">
        <select className="input" defaultValue="" onChange={(e) => e.target.value && setPrefs({ yo: e.target.value })}>
          <option value="">Elige tu nombre</option>{profesores.map((p) => <option key={p}>{p}</option>)}
        </select>
      </Field>
    </div>
  );
}

const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
