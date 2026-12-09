import { useMemo, useState } from 'react';
import { Check, ChevronDown, Columns3, Info, List, Mail, Search, UserPlus, UserRound } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { useNotificar } from '../componentes/Notas';
import { fechaCorta, opAlumno, useDerivados } from '../datos/derivados';
import { FASES, PASOS, claveAlumno, nombreCompleto, nombreLista, partirNombres, type Alumno, type Paso } from '../datos/modelo';
import { avisosAlumno, dias, edadEn, fechaLarga, FIRMAS, hoyISO, progreso, sumarDias } from '../datos/avisos';
import { Empty, Field, Modal, PageHeader, PanelLateral, Progreso, Seccion } from '../componentes/ui';
import { ir } from '../App';
import { BotonSiguiente, useMarcarSiguiente } from '../componentes/Tramite';
import { Historial } from '../componentes/Historial';
import { Borradores } from '../componentes/Borradores';
import { borradoresAlumno } from '../datos/plantillas';

type Filtro = 'todos' | 'sinEmpresa' | 'sinTutor' | 'avisos' | 'pendientes';
type Vista = 'lista' | 'tablero';
const VISTA = 'app-fct:vista-alumnado';
const leerVista = (): Vista => { try { return localStorage.getItem(VISTA) === 'tablero' ? 'tablero' : 'lista'; } catch { return 'lista'; } };
/** Fase en la que está el alumno: la del primer paso pendiente. */
const faseActual = (a: Alumno): Paso['fase'] | 'hecho' => PASOS.find((p) => !a.pasos[p.clave])?.fase ?? 'hecho';

export default function Alumnado({ abrir }: { abrir: string | null }) {
  const { datos, cambiar } = useApp();
  const [prefs] = usePreferencias();
  const cursoInicial = abrir?.startsWith('curso:') ? abrir.slice(6) : '';
  const [curso, setCurso] = useState<string>(cursoInicial || (prefs.yo ? 'mios' : ''));
  const [filtro, setFiltro] = useState<Filtro>('todos');
  const [q, setQ] = useState('');
  const [marcados, setMarcados] = useState<Set<string>>(new Set());
  const [pasoMasivo, setPasoMasivo] = useState(PASOS[0].clave);
  const [cursoVisto, setCursoVisto] = useState(cursoInicial);
  const [anadir, setAnadir] = useState(false);
  const [vista, setVistaEstado] = useState<Vista>(leerVista);
  const setVista = (v: Vista) => { setVistaEstado(v); try { localStorage.setItem(VISTA, v); } catch { /* sin almacenamiento */ } };
  if (cursoInicial && cursoInicial !== cursoVisto) { setCursoVisto(cursoInicial); setCurso(cursoInicial); }

  const ficha = abrir && !abrir.startsWith('curso:') ? datos.alumnos.find((a) => a.id === abrir) ?? null : null;
  const hoy = hoyISO();
  const esMio = (a: Alumno) => !!prefs.yo && a.tutor.toUpperCase() === prefs.yo.toUpperCase();

  // Los avisos de cada alumno se calculan una vez por cambio de datos (no en cada fila y cada filtro)
  const avisosDe = useMemo(() => new Map(datos.alumnos.map((a) => [a.id, avisosAlumno(a, hoy).filter((x) => x.nivel !== 'info')])), [datos, hoy]);
  const delCurso = useMemo(() => datos.alumnos.filter((a) => (curso === 'mios' ? esMio(a) : !curso || a.curso === curso)),
  // eslint-disable-next-line react-hooks/exhaustive-deps
  [datos, curso, prefs.yo]);
  const cuenta = {
    todos: delCurso.length,
    sinEmpresa: delCurso.filter((a) => !a.empresa).length,
    sinTutor: delCurso.filter((a) => !a.tutor).length,
    avisos: delCurso.filter((a) => avisosDe.get(a.id)!.length).length,
    pendientes: delCurso.filter((a) => !FIRMAS.every((f) => a.pasos[f])).length,
  };
  const texto = q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lista = useMemo(() => delCurso
    .filter((a) => filtro === 'todos' || (filtro === 'sinEmpresa' && !a.empresa) || (filtro === 'sinTutor' && !a.tutor)
      || (filtro === 'avisos' && avisosDe.get(a.id)!.length > 0) || (filtro === 'pendientes' && !FIRMAS.every((f) => a.pasos[f])))
    .filter((a) => !texto || [nombreCompleto(a), a.empresa, a.tutor, a.nia].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(texto))
    .sort((a, b) => a.curso.localeCompare(b.curso) || nombreLista(a).localeCompare(nombreLista(b), 'es')),
  [delCurso, avisosDe, filtro, texto]);
  const notificar = useNotificar();
  const marcarSiguiente = useMarcarSiguiente();

  const todosMarcados = lista.length > 0 && lista.every((a) => marcados.has(a.id));
  const alternar = (id: string) => setMarcados((s) => { const n = new Set(s); if (n.has(id)) n.delete(id); else n.add(id); return n; });
  const seleccion = datos.alumnos.filter((a) => marcados.has(a.id));
  const marcarMasivo = (v: boolean) => {
    const campo = 'p:' + pasoMasivo;
    const afectados = seleccion.filter((a) => a.cols[campo] && !!a.pasos[pasoMasivo] !== v);
    cambiar(afectados.map((a) => opAlumno(a, campo, v)));
    setMarcados(new Set());
    const paso = PASOS.find((x) => x.clave === pasoMasivo)!;
    notificar(afectados.length ? `«${paso.label}» ${v ? 'marcado' : 'desmarcado'} en ${afectados.length} ${afectados.length === 1 ? 'alumno' : 'alumnos'}` : `Nada que cambiar: ya estaba ${v ? 'marcado' : 'sin marcar'}`,
      afectados.length ? () => cambiar(afectados.map((a) => opAlumno(a, campo, !v))) : undefined);
  };

  const pestanas = [...(prefs.yo ? [{ id: 'mios', texto: 'Mi alumnado' }] : []), { id: '', texto: 'Todos' }, ...datos.cursos.map((c) => ({ id: c.codigo, texto: c.codigo }))];

  return (
    <>
      <PageHeader title="Alumnado" actions={<button className="btn btn-primary" onClick={() => setAnadir(true)}><UserPlus size={16} aria-hidden /> Añadir alumnado</button>}>Tramitación de la formación en empresa de cada alumno: empresa, tutor, fechas y los pasos en SAO.</PageHeader>

      <div className="tabs mb-4" role="tablist" aria-label="Curso">
        {pestanas.map((p) => (
          <button key={p.id || 'todos'} role="tab" aria-selected={curso === p.id} className={`tab ${curso === p.id ? 'tab-activa' : ''}`}
            onClick={() => { setCurso(p.id); setMarcados(new Set()); if (abrir?.startsWith('curso:')) ir('alumnado'); }}>{p.texto}</button>
        ))}
      </div>

      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtro">
        {([['todos', 'Todos'], ['avisos', 'Con avisos'], ['pendientes', 'Sin confirmar por las 4 partes'], ['sinEmpresa', 'Sin empresa'], ['sinTutor', 'Sin tutor']] as [Filtro, string][]).map(([id, t]) => (
          <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}
            className={`chip px-3 py-1 text-sm ${filtro === id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'hover:border-slate-300'}`}>
            {t} <span className="text-slate-600 tabular-nums">{cuenta[id]}</span>
          </button>
        ))}
      </div>

      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">Buscar alumno</span>
            <Search size={16} className="pointer-events-none absolute top-2 left-2.5 text-slate-400" aria-hidden />
            <input className="input pl-8" type="search" placeholder="Nombre, empresa, tutor o NIA" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <div className="flex rounded-md border border-slate-300 p-0.5" role="radiogroup" aria-label="Vista">
            {([['lista', 'Lista', List], ['tablero', 'Por fases', Columns3]] as const).map(([v, t, I]) => (
              <button key={v} role="radio" aria-checked={vista === v} onClick={() => setVista(v)}
                className={`flex items-center gap-1.5 rounded px-2.5 py-1 text-sm font-semibold ${vista === v ? 'bg-blue-600 text-white' : 'text-slate-600 hover:bg-slate-100'}`}>
                <I size={15} aria-hidden /> {t}
              </button>
            ))}
          </div>
          {seleccion.length > 0 && (
            <div className="flex flex-wrap items-center gap-2 rounded-md bg-blue-50 px-2 py-1 text-sm text-blue-900" role="group" aria-label="Acción para los seleccionados">
              <span className="font-semibold">{seleccion.length} seleccionados:</span>
              <label className="sr-only" htmlFor="paso-masivo">Paso</label>
              <select id="paso-masivo" className="input w-auto py-1" value={pasoMasivo} onChange={(e) => setPasoMasivo(e.target.value)}>
                {PASOS.map((p) => <option key={p.clave} value={p.clave}>{p.label}</option>)}
              </select>
              <button className="btn btn-sm btn-primary" onClick={() => marcarMasivo(true)}><Check size={14} aria-hidden /> Marcar</button>
              <button className="btn btn-sm" onClick={() => marcarMasivo(false)}>Desmarcar</button>
              <button className="btn btn-sm btn-ghost" onClick={() => setMarcados(new Set())}>Cancelar</button>
            </div>
          )}
        </div>
        {lista.length && vista === 'tablero' ? <Tablero lista={lista} avisosDe={avisosDe} onMarcar={marcarSiguiente} /> : lista.length ? (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr>
                <th className="w-8"><input type="checkbox" aria-label="Seleccionar todos" checked={todosMarcados} onChange={() => setMarcados(todosMarcados ? new Set() : new Set(lista.map((a) => a.id)))} /></th>
                <th>Alumno</th><th className="hidden sm:table-cell">Empresa</th><th className="hidden md:table-cell">Tutor</th>
                <th className="hidden lg:table-cell">Inicio</th><th className="min-w-44">Tramitación</th><th className="hidden xl:table-cell">Siguiente paso</th>
              </tr></thead>
              <tbody>
                {lista.map((a) => {
                  const av = avisosDe.get(a.id)!;
                  const sig = progreso(a).siguiente;
                  const urg = av.some((x) => x.nivel === 'urgente');
                  return (
                    <tr key={a.id} className="fila-click" onClick={() => ir('alumnado', a.id)}>
                      <td onClick={(e) => e.stopPropagation()}><input type="checkbox" aria-label={`Seleccionar a ${nombreCompleto(a)}`} checked={marcados.has(a.id)} onChange={() => alternar(a.id)} /></td>
                      <td>
                        <a href={`#/alumnado/${encodeURIComponent(a.id)}`} className="font-semibold text-slate-900 hover:underline" onClick={(e) => e.stopPropagation()}>{nombreLista(a)}</a>
                        <span className="chip ml-2">{a.curso}</span>
                        {av.length > 0 && <div className={`mt-0.5 text-xs font-semibold ${urg ? 'text-red-700' : 'text-amber-800'}`}>{sinNombre(av[0].texto, a)}</div>}
                      </td>
                      <td className="hidden sm:table-cell">{a.empresa || <span className={pronto(a) ? 'font-semibold text-amber-800' : 'text-slate-500'}>Sin empresa</span>}</td>
                      <td className="hidden whitespace-nowrap md:table-cell">{a.tutor || <span className={pronto(a) ? 'font-semibold text-amber-800' : 'text-slate-500'}>Sin tutor</span>}</td>
                      <td className="hidden lg:table-cell whitespace-nowrap">{fechaCorta(a.fechaInicio) || '—'}</td>
                      <td><Puntos a={a} /></td>
                      <td className="hidden xl:table-cell" onClick={(e) => e.stopPropagation()}>
                        {sig ? <BotonSiguiente a={a} paso={sig} onMarcar={marcarSiguiente} /> : <span className="flex items-center gap-1 text-xs font-semibold text-emerald-700"><Check size={14} aria-hidden /> Todo hecho</span>}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        ) : <div className="p-4"><Empty>{curso === 'mios' && !delCurso.length ? 'No tienes alumnado asignado como tutor.' : 'No hay alumnado con este filtro.'}</Empty></div>}
      </div>

      {ficha && <FichaAlumno a={ficha} onClose={() => ir('alumnado')} />}
      {anadir && <AnadirAlumnado curso={curso && curso !== 'mios' ? curso : ''} onClose={() => setAnadir(false)} />}
    </>
  );
}

/** Texto del aviso sin el nombre del alumno (ya se ve en la fila), empezando en mayúscula. */
const sinNombre = (t: string, a: Alumno) => { const x = t.replace(nombreCompleto(a) + ': ', '').replace(nombreCompleto(a) + ' ', ''); return x.charAt(0).toUpperCase() + x.slice(1); };

/** Marca el siguiente paso pendiente con un clic. */
/** Solo se resalta lo que falta si la FE empieza en menos de 45 días: lo demás no corre prisa. */
const pronto = (a: Alumno) => !!a.fechaInicio && dias(hoyISO(), a.fechaInicio) <= 45;

/** Tablero: una columna por fase, con el alumnado en la fase de su primer paso pendiente. */
function Tablero({ lista, avisosDe, onMarcar }: { lista: Alumno[]; avisosDe: Map<string, { nivel: string; texto: string }[]>; onMarcar: (a: Alumno) => void }) {
  const columnas = [...FASES, { id: 'hecho' as const, titulo: 'Terminado' }];
  return (
    <div className="grid gap-3 p-3 md:grid-cols-3 xl:grid-cols-5">
      {columnas.map((c) => {
        const als = lista.filter((a) => faseActual(a) === c.id);
        return (
          <section key={c.id} className="flex min-w-0 flex-col rounded-lg bg-slate-50 p-2" aria-label={`${c.titulo}: ${als.length} alumnos`}>
            <h3 className="mb-2 flex items-center justify-between px-1 text-sm font-bold text-slate-700">{c.titulo}<span className="chip tabular-nums">{als.length}</span></h3>
            <ul className="space-y-2">
              {als.map((a) => {
                const sig = progreso(a).siguiente;
                const av = avisosDe.get(a.id) ?? [];
                const urg = av.some((x) => x.nivel === 'urgente');
                return (
                  <li key={a.id} className={`rounded-lg border bg-white p-2.5 text-sm shadow-[0_1px_2px_rgb(15_23_42/0.05)] ${urg ? 'border-red-200' : av.length ? 'border-amber-200' : 'border-slate-200'}`}>
                    <a href={`#/alumnado/${encodeURIComponent(a.id)}`} className="block font-semibold text-slate-900 hover:underline">{nombreLista(a)}</a>
                    <div className="mt-0.5 flex flex-wrap items-center gap-1 text-xs text-slate-600"><span className="chip">{a.curso}</span><span className="truncate">{a.empresa || 'Sin empresa'}</span></div>
                    {av.length > 0 && <p className={`mt-1 text-xs font-semibold ${urg ? 'text-red-700' : 'text-amber-800'}`}>{sinNombre(av[0].texto, a)}</p>}
                    <div className="mt-2 flex items-center gap-2"><Progreso valor={progreso(a).hechos} total={PASOS.length} etiqueta={`Tramitación de ${nombreCompleto(a)}`} /><span className="text-xs text-slate-600 tabular-nums">{progreso(a).hechos}/{PASOS.length}</span></div>
                    {sig && <div className="mt-2"><BotonSiguiente a={a} paso={sig} onMarcar={onMarcar} ancho="w-full" /></div>}
                  </li>
                );
              })}
              {!als.length && <li className="px-1 py-3 text-center text-xs text-slate-500">Nadie en esta fase</li>}
            </ul>
          </section>
        );
      })}
    </div>
  );
}

/**
 * Tramitación como una lista de fases en orden: hecha, en curso o pendiente. La fase en curso se abre sola
 * y el paso siguiente se señala; las demás se pueden abrir para corregir algo.
 */
function Pasos({ a, onCambiar }: { a: Alumno; onCambiar: (clave: string, v: boolean) => void }) {
  const actual = faseActual(a);
  const sig = progreso(a).siguiente;
  const [ayuda, setAyuda] = useState<string | null>(null);
  return (
    <ol className="pasos">
      {FASES.map((f, i) => {
        const pasos = PASOS.filter((x) => x.fase === f.id);
        const hechos = pasos.filter((x) => a.pasos[x.clave]).length;
        const estado = hechos === pasos.length ? 'hecha' : f.id === actual ? 'actual' : 'pendiente';
        return (
          <li key={f.id} className={`paso-fase relative pb-3 pl-9 last:pb-0 ${estado}`}>
            <span className="paso-circulo absolute top-0 left-0 flex size-6 items-center justify-center rounded-full text-xs font-bold" aria-hidden>
              {estado === 'hecha' ? <Check size={14} strokeWidth={3} /> : i + 1}
            </span>
            <details open={estado === 'actual'} className="group">
              <summary className="flex cursor-pointer list-none items-center justify-between gap-2 rounded-md py-0.5 pr-1 hover:bg-slate-50">
                <span className="font-semibold text-slate-900">{f.titulo}</span>
                <span className="flex items-center gap-2 text-xs text-slate-600">
                  <span className="tabular-nums">{hechos}/{pasos.length}</span>
                  <span className="sr-only">{estado === 'hecha' ? 'hecha' : estado === 'actual' ? 'en curso' : 'pendiente'}</span>
                  <ChevronDown size={15} className="transition-transform group-open:rotate-180" aria-hidden />
                </span>
              </summary>
              <div className="mt-1 grid gap-0.5">
                {pasos.map((x) => {
                  const hay = !!a.cols['p:' + x.clave];
                  const esSig = sig?.clave === x.clave;
                  const verAyuda = esSig || ayuda === x.clave;
                  return (
                    <div key={x.clave} className={`rounded-md ${esSig ? 'paso-siguiente' : ''}`}>
                      <div className="flex items-center gap-1">
                        <label className={`flex flex-1 items-center gap-2.5 rounded-md px-2 py-1.5 text-sm ${hay ? 'cursor-pointer hover:bg-slate-50' : 'opacity-60'}`} title={hay ? undefined : 'El fichero no tiene la columna de este paso.'}>
                          <input type="checkbox" className="size-4 accent-blue-600" checked={!!a.pasos[x.clave]} disabled={!hay} onChange={(e) => onCambiar(x.clave, e.target.checked)} aria-describedby={verAyuda ? `ayuda-${x.clave}` : undefined} />
                          <span className={`flex-1 ${a.pasos[x.clave] ? 'text-slate-600 line-through decoration-slate-400' : 'text-slate-900'}`}>{x.label}</span>
                          {esSig && <span className="chip border-blue-200 bg-blue-50 text-blue-800">Siguiente</span>}
                        </label>
                        {!esSig && (
                          <button type="button" className="btn btn-ghost size-7 shrink-0 p-0" aria-expanded={ayuda === x.clave} aria-label={`Qué es «${x.label}»`} title="Qué es este paso"
                            onClick={() => setAyuda(ayuda === x.clave ? null : x.clave)}><Info size={15} aria-hidden /></button>
                        )}
                      </div>
                      {verAyuda && <p id={`ayuda-${x.clave}`} className="pr-2 pb-1.5 pl-9 text-xs text-slate-600">{x.ayuda} <a className="font-semibold text-blue-700 underline" href="#/sao">Cómo se hace en SAO</a></p>}
                    </div>
                  );
                })}
              </div>
            </details>
          </li>
        );
      })}
    </ol>
  );
}

/** Los 16 pasos como puntos, agrupados por fase. */
function Puntos({ a }: { a: Alumno }) {
  const p = progreso(a);
  return (
    <div className="flex items-center gap-2" aria-label={`${p.hechos} de ${p.total} pasos hechos${p.siguiente ? `; siguiente: ${p.siguiente.label}` : ''}`} role="img">
      <div className="flex gap-1.5">
        {FASES.map((f) => (
          <span key={f.id} className="flex gap-0.5">
            {PASOS.filter((x) => x.fase === f.id).map((x) => (
              <span key={x.clave} title={`${x.label}: ${a.pasos[x.clave] ? 'hecho' : 'pendiente'}`}
                className={`inline-block size-2.5 rounded-full border ${a.pasos[x.clave] ? 'border-emerald-600 bg-emerald-600' : 'border-slate-300 bg-white'}`} />
            ))}
          </span>
        ))}
      </div>
      <span className="text-xs text-slate-600 tabular-nums">{p.hechos}/{p.total}</span>
    </div>
  );
}

function FichaAlumno({ a, onClose }: { a: Alumno; onClose: () => void }) {
  const { datos, cambiar } = useApp();
  const { empresas } = useDerivados();
  const [prefs] = usePreferencias();
  const hoy = hoyISO();
  const set = (campo: string, v: string | number | boolean | null) => { if (a.cols[campo]) cambiar(opAlumno(a, campo, v)); };
  const p = progreso(a);
  const avisos = avisosAlumno(a, hoy);
  const tutores = [...new Set([...datos.reparto.filter((r) => r.curso === a.curso).map((r) => r.profesor), a.tutor].filter(Boolean))];
  const otrosTutores = [...new Set(datos.reparto.map((r) => r.profesor))].filter((t) => !tutores.includes(t)).sort((x, y) => x.localeCompare(y, 'es'));
  const emp = empresas.find((e) => e.id === a.empresa.trim().toLowerCase());
  const limite = a.fechaInicio ? sumarDias(a.fechaInicio, -10) : null;
  const edad = a.fechaNacimiento ? edadEn(a.fechaNacimiento, a.fechaInicio ?? hoy) : null;
  const [escribir, setEscribir] = useState(false);

  return (
    <PanelLateral titulo={nombreCompleto(a)} subtitulo={<span className="flex flex-wrap items-center gap-2"><span className="chip">{a.curso}</span>{a.nia && <span>NIA {a.nia}</span>}{edad !== null && <span>{edad} años{a.fechaInicio ? ' al empezar' : ''}</span>}</span>} onClose={onClose}
      acciones={<button className="btn btn-sm" onClick={() => setEscribir(true)}><Mail size={15} aria-hidden /> Escribir al alumno</button>}>
      {escribir && <Borradores titulo={`Escribir a ${nombreCompleto(a)}`} borradores={borradoresAlumno(a, prefs.yo)} onClose={() => setEscribir(false)} />}
      {avisos.length > 0 && (
        <ul className="mb-4 space-y-1.5">
          {avisos.map((x, i) => (
            <li key={i} className={`rounded-md border px-3 py-2 text-sm ${x.nivel === 'urgente' ? 'border-red-200 bg-red-50 text-red-900' : x.nivel === 'atencion' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-slate-200 bg-slate-50 text-slate-700'}`}>
              {x.texto.replace(nombreCompleto(a) + ': ', '')}
            </li>
          ))}
        </ul>
      )}

      <Seccion titulo={`Tramitación: ${p.hechos} de ${p.total} pasos`}>
        <Pasos a={a} onCambiar={(clave, v) => set('p:' + clave, v)} />
      </Seccion>

      <Seccion titulo="Formación en empresa">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Empresa" className="col-span-2">
            <input className="input" list="lista-empresas" defaultValue={a.empresa} key={a.empresa}
              onBlur={(e) => e.target.value.trim() !== a.empresa && set('empresa', e.target.value.trim() || null)} />
            <datalist id="lista-empresas">{empresas.filter((e) => e.estado !== 'No disponible').map((e) => <option key={e.id} value={e.nombre}>{e.libres !== null ? `${e.libres} plazas libres` : ''}</option>)}</datalist>
          </Field>
          {a.empresa && (
            <p className="col-span-2 -mt-1 text-xs text-slate-600">
              {emp ? <>Ficha: <a className="font-semibold text-blue-700 underline" href={`#/empresas/${encodeURIComponent(emp.id)}`}>{emp.nombre}</a>, {emp.asignados} alumnos de {emp.plazas ?? '—'} plazas</>
                : <span className="text-amber-800">Esta empresa no está en la cartera de empresas.</span>}
            </p>
          )}
          <Field label="Tutor de FE">
            <select className="input" value={a.tutor} onChange={(e) => set('tutor', e.target.value || null)}>
              <option value="">Sin tutor</option>
              <optgroup label={`Profesorado de ${a.curso}`}>{tutores.map((t) => <option key={t}>{t}</option>)}</optgroup>
              {otrosTutores.length > 0 && <optgroup label="Otros">{otrosTutores.map((t) => <option key={t}>{t}</option>)}</optgroup>}
            </select>
          </Field>
          <Field label="Horas">
            <input className="input" type="number" min={0} max={1000} defaultValue={a.horas ?? ''} key={`h${a.horas}`}
              onBlur={(e) => e.target.value !== String(a.horas ?? '') && set('horas', e.target.value === '' ? null : Number(e.target.value))} />
          </Field>
          <Field label="Fecha de inicio">
            <input className="input" type="date" defaultValue={a.fechaInicio ?? ''} key={`i${a.fechaInicio}`} onBlur={(e) => e.target.value !== (a.fechaInicio ?? '') && set('fechaInicio', e.target.value || null)} />
          </Field>
          <Field label="Fecha de fin">
            <input className="input" type="date" defaultValue={a.fechaFin ?? ''} key={`f${a.fechaFin}`} onBlur={(e) => e.target.value !== (a.fechaFin ?? '') && set('fechaFin', e.target.value || null)} />
          </Field>
          {limite && <p className="col-span-2 -mt-1 text-xs text-slate-600">Debe estar confirmada por las cuatro partes antes del <strong>{fechaLarga(limite)}</strong>.</p>}
        </div>
      </Seccion>

      <Seccion titulo="Observaciones">
        <label className="sr-only" htmlFor="obs-alumno">Observaciones</label>
        <textarea id="obs-alumno" className="input min-h-24" defaultValue={a.observaciones} key={a.observaciones}
          onBlur={(e) => e.target.value !== a.observaciones && set('observaciones', e.target.value || null)} />
      </Seccion>

      <Seccion titulo="Datos personales">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1 text-sm">
          <dt className="text-slate-600">NUSS</dt>
          <dd>
            <label className="sr-only" htmlFor="nuss">NUSS</label>
            <input id="nuss" className="input py-1" defaultValue={a.nuss} key={a.nuss} placeholder="Sin NUSS" onBlur={(e) => e.target.value.trim() !== a.nuss && set('nuss', e.target.value.trim() || null)} />
          </dd>
          {a.nif && <><dt className="text-slate-600">NIF/NIE</dt><dd>{a.nif}</dd></>}
          {a.fechaNacimiento && <><dt className="text-slate-600">Nacimiento</dt><dd>{fechaLarga(a.fechaNacimiento)}</dd></>}
          {a.email && <><dt className="text-slate-600">Correo</dt><dd><a className="text-blue-700 underline" href={`mailto:${a.email}`}>{a.email}</a></dd></>}
          {a.grupo && <><dt className="text-slate-600">Grupo</dt><dd>{a.grupo}</dd></>}
          <dt className="text-slate-600">{datos.formato === 'excel' ? 'Hoja' : 'Registro'}</dt><dd className="flex items-center gap-1"><UserRound size={13} aria-hidden /> {datos.formato === 'excel' ? `${a.hoja}, fila ${a.fila}` : `n.º ${a.fila} de la base de datos`}</dd>
        </dl>
      </Seccion>

      <Seccion titulo="Historial de cambios">
        <Historial tipo="alumno" clave={a.id} />
      </Seccion>
    </PanelLateral>
  );
}

type Fila = { nombre: string; apellido1: string; apellido2: string; nia: string };

/** Alta de alumnado pegando una lista (de ITACA, de Excel o escrita a mano). Se revisa antes de guardar. */
function AnadirAlumnado({ curso: inicial, onClose }: { curso: string; onClose: () => void }) {
  const notificar = useNotificar();
  const { datos, cambiar } = useApp();
  const hojas = Object.entries(datos.hojasAlumnado).sort((a, b) => a[1].curso.localeCompare(b[1].curso));
  const [hoja, setHoja] = useState(() => hojas.find(([, h]) => h.curso === inicial)?.[0] ?? hojas[0]?.[0] ?? '');
  const [texto, setTexto] = useState('');
  const [filas, setFilas] = useState<Fila[] | null>(null);
  const existentes = new Set(datos.alumnos.filter((a) => a.hoja === hoja).map(claveAlumno));
  const repetido = (f: Fila) => existentes.has(claveAlumno({ nombre: f.nombre.trim(), apellido1: f.apellido1.trim(), nia: f.nia.trim() }));
  const validas = (filas ?? []).filter((f) => f.nombre.trim() && !repetido(f));
  const editar = (i: number, campo: keyof Fila, v: string) => setFilas((fs) => fs!.map((f, j) => (j === i ? { ...f, [campo]: v } : f)));
  const guardar = () => {
    cambiar(validas.map((f) => ({ tipo: 'alumno_nuevo' as const, hoja, datos: f })));
    notificar(`${validas.length} ${validas.length === 1 ? 'alumno añadido' : 'alumnos añadidos'} a ${datos.hojasAlumnado[hoja].curso}`);
    onClose();
    ir('alumnado', 'curso:' + datos.hojasAlumnado[hoja].curso);
  };
  const actuales = datos.alumnos.filter((a) => a.hoja === hoja).length;

  return (
    <Modal title="Añadir alumnado" onClose={onClose} wide>
      <div className="space-y-4">
        <Field label="Curso">
          <select className="input" value={hoja} onChange={(e) => setHoja(e.target.value)}>
            {hojas.map(([h, x]) => <option key={h} value={h}>{x.curso} ({h})</option>)}
          </select>
        </Field>
        <p className="-mt-2 text-xs text-slate-600">Ahora hay {actuales} alumnos en este curso. Los nuevos se añaden al final, con los pasos de la tramitación sin marcar.</p>
        {filas === null ? (
          <>
            <Field label="Lista de alumnos (uno por línea)">
              <textarea className="input min-h-48 font-mono text-xs" value={texto} onChange={(e) => setTexto(e.target.value)}
                placeholder={'García López, Ana\nPablo Martí Soler\nMaría José\tFerrer\tRoig\t10234567'} />
            </Field>
            <p className="text-xs text-slate-600">Sirve la lista de ITACA («Apellidos, Nombre»), columnas copiadas de Excel (Nombre, Apellido 1, Apellido 2 y, si quieres, el NIA) o «Nombre Apellido1 Apellido2». En el paso siguiente puedes corregir cada nombre.</p>
            <div className="flex justify-end gap-2">
              <button className="btn" onClick={onClose}>Cancelar</button>
              <button className="btn btn-primary" disabled={!texto.trim()} onClick={() => setFilas(partirNombres(texto))}>Revisar</button>
            </div>
          </>
        ) : (
          <>
            <div className="max-h-[55vh] overflow-auto rounded-md border border-slate-200">
              <table className="tbl">
                <thead className="sticky top-0"><tr><th>Nombre</th><th>Apellido 1</th><th>Apellido 2</th><th>NIA</th><th className="w-24" /></tr></thead>
                <tbody>
                  {filas.map((f, i) => (
                    <tr key={i} className={repetido(f) ? 'opacity-60' : ''}>
                      {(['nombre', 'apellido1', 'apellido2', 'nia'] as const).map((c) => (
                        <td key={c}><input className="input py-1" aria-label={`${c === 'nombre' ? 'Nombre' : c === 'nia' ? 'NIA' : c === 'apellido1' ? 'Apellido 1' : 'Apellido 2'}, fila ${i + 1}`} value={f[c]} onChange={(e) => editar(i, c, e.target.value)} /></td>
                      ))}
                      <td className="text-xs">
                        {repetido(f) ? <span className="text-amber-800">Ya está</span>
                          : <button className="btn btn-ghost btn-sm" onClick={() => setFilas(filas.filter((_, j) => j !== i))}>Quitar</button>}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <button className="btn" onClick={() => setFilas(null)}>Volver a la lista</button>
              <div className="flex gap-2">
                <button className="btn" onClick={onClose}>Cancelar</button>
                <button className="btn btn-primary" disabled={!validas.length} onClick={guardar}>Añadir {validas.length} a {datos.hojasAlumnado[hoja]?.curso}</button>
              </div>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}
