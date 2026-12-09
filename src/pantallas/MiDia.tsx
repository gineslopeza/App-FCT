import { useMemo } from 'react';
import { AlertTriangle, Building2, CalendarClock, CheckCircle2, GraduationCap, Info, UserRound } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { fechaCorta, useDerivados, type EmpresaVista } from '../datos/derivados';
import { FIRMAS, avisosAlumno, dias, hoyISO, progreso, sumarDias, type Aviso } from '../datos/avisos';
import { nombreCompleto, type Alumno } from '../datos/modelo';
import { ChipEstado, Empty, PageHeader, Progreso } from '../componentes/ui';
import { BotonSiguiente, QuienEres, useMarcarSiguiente } from '../componentes/Tramite';

/**
 * «Mi día»: lo que le toca hoy a un tutor (su alumnado y sus empresas) y nada más.
 * Es la pantalla de entrada cuando el profesor ha dicho quién es en este equipo.
 */
type Tarea = { clave: string; nivel: Aviso['nivel']; titulo: string; texto: string; fecha?: string; alumno?: Alumno; empresa?: EmpresaVista };
const ORDEN = { urgente: 0, atencion: 1, info: 2 };

export default function MiDia() {
  const { datos } = useApp();
  const [prefs] = usePreferencias();
  const { profesores, empresas } = useDerivados();
  const marcar = useMarcarSiguiente();
  const hoy = hoyISO();
  const yo = prefs.yo?.toUpperCase() ?? null;

  const mios = useMemo(() => (yo ? datos.alumnos.filter((a) => a.tutor.toUpperCase() === yo) : [])
    .sort((a, b) => (a.fechaInicio ?? '9').localeCompare(b.fechaInicio ?? '9') || nombreCompleto(a).localeCompare(nombreCompleto(b), 'es')), [datos, yo]);
  const misEmpresas = useMemo(() => (yo ? empresas.filter((e) => e.responsable.toUpperCase() === yo) : []), [empresas, yo]);
  const tareas = useMemo<Tarea[]>(() => [
    ...mios.flatMap((a) => avisosAlumno(a, hoy).filter((x) => x.nivel !== 'info' || x.tipo === 'menor').map((x) => ({
      clave: a.id + x.tipo, nivel: x.nivel, titulo: nombreCompleto(a), texto: sinNombre(x.texto, nombreCompleto(a)), fecha: x.fecha, alumno: a,
    }))),
    ...misEmpresas.filter((e) => e.hablar).map((e) => ({ clave: 'e' + e.id, nivel: 'atencion' as const, titulo: e.nombre, texto: e.hablar!, fecha: e.fechaProxima ?? undefined, empresa: e })),
  ].sort((a, b) => ORDEN[a.nivel] - ORDEN[b.nivel] || (a.fecha ?? '9').localeCompare(b.fecha ?? '9')), [mios, misEmpresas, hoy]);

  if (!yo) {
    return (
      <>
        <PageHeader title="Mi día">Lo que te toca hoy: tu alumnado, sus plazos y las empresas que llevas.</PageHeader>
        <section className="card max-w-2xl p-6" aria-labelledby="t-quien">
          <h2 id="t-quien" className="h2 mb-1 flex items-center gap-2"><UserRound size={18} className="text-blue-700" aria-hidden /> Dinos quién eres</h2>
          <p className="muted mb-4">Elige tu nombre y aquí verás solo lo tuyo. También firma tus cambios en el historial. Se recuerda en este equipo; en otro ordenador tendrás que elegirlo otra vez.</p>
          {profesores.length
            ? <QuienEres profesores={profesores} />
            : <p className="text-sm text-slate-700">El fichero no tiene profesores en el reparto de tutorías. Mientras tanto, usa el <a className="font-semibold text-blue-700 underline" href="#/panel">panel del centro</a>.</p>}
        </section>
        <p className="mt-4 max-w-2xl text-sm text-slate-600">¿Primera vez con la FE? En <a className="font-semibold text-blue-700 underline" href="#/sao">Cómo se hace en SAO</a> están todos los pasos en orden.</p>
      </>
    );
  }

  const urgentes = tareas.filter((t) => t.nivel === 'urgente').length;
  return (
    <>
      <PageHeader title={`Hola, ${capital(yo)}`} actions={<QuienEres profesores={profesores} compacto />}>
        {`Llevas ${mios.length} ${mios.length === 1 ? 'alumno' : 'alumnos'} y ${misEmpresas.length} ${misEmpresas.length === 1 ? 'empresa' : 'empresas'}. `}
        {tareas.length ? `Tienes ${tareas.length} ${tareas.length === 1 ? 'cosa pendiente' : 'cosas pendientes'}${urgentes ? `, ${urgentes} ${urgentes === 1 ? 'urgente' : 'urgentes'}` : ''}.` : 'Hoy no tienes nada pendiente.'}
      </PageHeader>

      <section className="card mb-6 p-5" aria-labelledby="t-pendiente">
        <h2 id="t-pendiente" className="h2 mb-3">Lo que te toca</h2>
        {tareas.length ? (
          <ul className="divide-y divide-slate-100">
            {tareas.map((t) => <FilaTarea key={t.clave} t={t} onMarcar={marcar} />)}
          </ul>
        ) : <Empty><CheckCircle2 size={18} className="mx-auto mb-1 text-emerald-700" aria-hidden />Nada pendiente: tu alumnado va en plazo y tus empresas están al día.</Empty>}
      </section>

      <section className="card mb-6 overflow-hidden" aria-labelledby="t-alumnado">
        <h2 id="t-alumnado" className="h2 flex items-center gap-2 px-5 pt-5 pb-3"><GraduationCap size={18} className="text-blue-700" aria-hidden /> Tu alumnado</h2>
        {mios.length ? (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Alumno</th><th className="hidden md:table-cell">Empresa</th><th>Fechas</th><th>Siguiente paso</th><th className="hidden lg:table-cell">Tramitación</th></tr></thead>
              <tbody>
                {mios.map((a) => {
                  const p = progreso(a);
                  const confirmada = FIRMAS.every((f) => a.pasos[f]);
                  const limite = a.fechaInicio ? sumarDias(a.fechaInicio, -10) : null;
                  const cerca = limite && !confirmada && dias(hoy, limite) <= 21;
                  return (
                    <tr key={a.id}>
                      <td><a className="font-semibold text-slate-900 hover:underline" href={`#/alumnado/${encodeURIComponent(a.id)}`}>{nombreCompleto(a)}</a> <span className="chip ml-1">{a.curso}</span></td>
                      <td className="hidden md:table-cell">{a.empresa || <span className="text-slate-500">Sin empresa</span>}</td>
                      <td className="text-xs">
                        {a.fechaInicio ? <>Empieza el {fechaCorta(a.fechaInicio)}{limite && !confirmada && <span className={`block ${cerca ? 'font-semibold text-red-700' : 'text-slate-600'}`}>Confirmar antes del {fechaCorta(limite)}</span>}</> : <span className="text-slate-500">Sin fecha de inicio</span>}
                      </td>
                      <td>{p.siguiente ? <BotonSiguiente a={a} paso={p.siguiente} onMarcar={marcar} /> : <span className="text-xs font-semibold text-emerald-700">Terminada</span>}</td>
                      <td className="hidden lg:table-cell"><div className="flex items-center gap-2"><Progreso valor={p.hechos} total={p.total} etiqueta={`Tramitación de ${nombreCompleto(a)}`} className="w-28" /><span className="text-xs text-slate-600 tabular-nums">{p.hechos}/{p.total}</span></div></td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="px-5 pb-5"><Empty>Aún no tienes alumnado asignado como tutor de FE. Lo asigna el <a className="font-semibold text-blue-700 underline" href="#/reparto">reparto de tutorías</a>.</Empty></div>}
      </section>

      <section className="card p-5" aria-labelledby="t-empresas">
        <h2 id="t-empresas" className="h2 mb-3 flex items-center gap-2"><Building2 size={18} className="text-blue-700" aria-hidden /> Tus empresas</h2>
        {misEmpresas.length ? (
          <ul className="grid gap-x-6 md:grid-cols-2">
            {misEmpresas.map((e) => (
              <li key={e.id} className="border-b border-slate-100">
                <a href={`#/empresas/${encodeURIComponent(e.id)}`} className="flex items-center justify-between gap-3 rounded-md px-1 py-2 hover:bg-slate-50">
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-slate-900">{e.nombre}</span>
                    <span className="block truncate text-xs text-slate-600">{e.proximaAccion ? `${e.proximaAccion}${e.fechaProxima ? `, el ${fechaCorta(e.fechaProxima)}` : ''}` : `${e.asignados} ${e.asignados === 1 ? 'alumno' : 'alumnos'} este curso`}</span>
                  </span>
                  <ChipEstado estado={e.estado} />
                </a>
              </li>
            ))}
          </ul>
        ) : <Empty>No eres responsable de ninguna empresa. Se asigna en la ficha de cada empresa, en «Responsable».</Empty>}
      </section>
    </>
  );
}

function FilaTarea({ t, onMarcar }: { t: Tarea; onMarcar: (a: Alumno) => void }) {
  const I = t.nivel === 'urgente' ? AlertTriangle : t.nivel === 'atencion' ? CalendarClock : Info;
  const color = t.nivel === 'urgente' ? 'text-red-700' : t.nivel === 'atencion' ? 'text-amber-700' : 'text-slate-500';
  const nivel = t.nivel === 'urgente' ? 'Urgente' : t.nivel === 'atencion' ? 'Atención' : 'Información';
  const href = t.alumno ? `#/alumnado/${encodeURIComponent(t.alumno.id)}` : `#/empresas/${encodeURIComponent(t.empresa!.id)}`;
  const sig = t.alumno ? progreso(t.alumno).siguiente : null;
  return (
    <li className="flex flex-wrap items-center gap-x-3 gap-y-1.5 py-2.5">
      <I size={17} className={`shrink-0 ${color}`} aria-label={nivel} />
      <span className="min-w-0 flex-1 basis-64">
        <a href={href} className="font-semibold text-slate-900 hover:underline">{t.titulo}</a>
        {t.alumno && <span className="chip ml-2">{t.alumno.curso}</span>}
        <span className="block text-sm text-slate-700">{t.texto}</span>
      </span>
      {t.alumno && sig ? <BotonSiguiente a={t.alumno} paso={sig} onMarcar={onMarcar} ancho="max-w-60" />
        : <a href={href} className="btn btn-sm">{t.empresa ? 'Abrir la ficha y registrar el contacto' : 'Abrir la ficha'}</a>}
    </li>
  );
}

/** «Ana Gil: falta el NUSS…» → «Falta el NUSS…» (el nombre ya va encima). */
function sinNombre(texto: string, nombre: string) {
  const t = texto.startsWith(nombre) ? texto.slice(nombre.length).replace(/^[:\s]+/, '') : texto;
  return t.charAt(0).toUpperCase() + t.slice(1);
}
const capital = (s: string) => s.charAt(0).toUpperCase() + s.slice(1).toLowerCase();
