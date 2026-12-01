import { useEffect, useMemo, useState } from 'react';
import { FileUp, Mail, MapPin, MessageSquarePlus, Phone, Plus, Search, Send } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { useNotificar } from '../componentes/Notas';
import { fechaCorta, fechaNum, opEmpresa, useDerivados, type EmpresaVista } from '../datos/derivados';
import { ESTADOS_CONVENIO, ESTADOS_EMPRESA, nombreLista } from '../datos/modelo';
import { alumnosPorEmpresa } from '../datos/correos';
import { CorreoMasivo } from '../componentes/CorreoMasivo';
import { ImportarEmpresas } from '../componentes/ImportarEmpresas';
import { hoyISO } from '../datos/avisos';
import { Barra, ChipEstado, Empty, Field, Modal, PageHeader, PanelLateral, Seccion } from '../componentes/ui';
import { ir } from '../App';
import { Historial } from '../componentes/Historial';
import { Borradores } from '../componentes/Borradores';
import { borradorEmpresa } from '../datos/plantillas';

type Filtro = 'todas' | 'hablar' | 'libres' | 'asignadas' | 'convenio' | 'sinconvenio' | 'antes' | 'nuevas';

export default function Empresas({ abrir }: { abrir: string | null }) {
  const { datos } = useApp();
  const { empresas, sinFicha } = useDerivados();
  const [filtro, setFiltro] = useState<Filtro>(abrir === 'hablar' ? 'hablar' : 'todas');
  const [q, setQ] = useState('');
  const [ciclo, setCiclo] = useState('');
  const [nueva, setNueva] = useState<string | null>(null);
  const [masivo, setMasivo] = useState(false);
  const [importar, setImportar] = useState(false);
  const hist = useMemo(() => alumnosPorEmpresa(datos.historico), [datos.historico]);
  const colaboro = (e: EmpresaVista) => !!e.cursosColaborados || hist.has(e.id);
  const ficha = abrir && abrir !== 'hablar' ? empresas.find((e) => e.id === abrir) ?? null : null;
  useEffect(() => { if (abrir === 'hablar') setFiltro('hablar'); }, [abrir]);

  const ciclos = useMemo(() => [...new Set(empresas.flatMap((e) => e.ciclos.split(/[,;/]/).map((c) => c.trim().toUpperCase()).filter(Boolean)))].sort(), [empresas]);
  const n = {
    todas: empresas.length,
    hablar: empresas.filter((e) => e.hablar).length,
    libres: empresas.filter((e) => (e.libres ?? 0) > 0 && e.estado !== 'No disponible').length,
    asignadas: empresas.filter((e) => e.asignados > 0).length,
    convenio: empresas.filter((e) => e.convenio === 'Sí').length,
    sinconvenio: empresas.filter((e) => e.convenio !== 'Sí').length,
    antes: empresas.filter(colaboro).length,
    nuevas: empresas.filter((e) => !colaboro(e)).length,
  };
  const enTramite = empresas.filter((e) => e.convenio === 'En trámite').length;
  const plazasLibres = empresas.reduce((t, e) => t + (e.estado !== 'No disponible' && e.libres && e.libres > 0 ? e.libres : 0), 0);
  const texto = q.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const lista = empresas
    .filter((e) => filtro === 'todas' || (filtro === 'hablar' && e.hablar) || (filtro === 'libres' && (e.libres ?? 0) > 0 && e.estado !== 'No disponible') || (filtro === 'asignadas' && e.asignados > 0)
      || (filtro === 'convenio' && e.convenio === 'Sí') || (filtro === 'sinconvenio' && e.convenio !== 'Sí') || (filtro === 'antes' && colaboro(e)) || (filtro === 'nuevas' && !colaboro(e)))
    .filter((e) => !ciclo || e.ciclos.toUpperCase().includes(ciclo))
    .filter((e) => !texto || [e.nombre, e.localidad, e.sector, e.contacto, e.responsable].join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').includes(texto))
    .sort((a, b) => (filtro === 'hablar' ? (a.fechaProxima ?? '9').localeCompare(b.fechaProxima ?? '9') : 0) || a.nombre.localeCompare(b.nombre, 'es'));

  return (
    <>
      <PageHeader title="Empresas" actions={<>
        <button className="btn" onClick={() => setImportar(true)}><FileUp size={16} aria-hidden /> Importar de otro Excel</button>
        <button className="btn btn-primary" onClick={() => setNueva('')}><Plus size={16} aria-hidden /> Nueva empresa</button>
      </>}>
        Cartera de empresas del centro: plazas de este curso, con cuáles hay que hablar y con quién han colaborado otros años.
      </PageHeader>
      <div className="mb-4 flex flex-wrap gap-2" role="group" aria-label="Filtro">
        {([['todas', 'Todas'], ['hablar', 'Hay que hablar con ellas'], ['libres', 'Con plazas libres'], ['asignadas', 'Con alumnado este curso'], ['convenio', 'Con convenio'], ['sinconvenio', 'Sin convenio'], ['antes', 'Han colaborado otros años'], ['nuevas', 'Sin colaboraciones anteriores']] as [Filtro, string][]).map(([id, t]) => (
          <button key={id} aria-pressed={filtro === id} onClick={() => setFiltro(id)}
            className={`chip px-3 py-1 text-sm ${filtro === id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'hover:border-slate-300'}`}>
            {t} <span className={`tabular-nums ${id === 'hablar' && n.hablar ? 'font-bold text-amber-800' : 'text-slate-600'}`}>{n[id]}</span>
          </button>
        ))}
      </div>
      <p className="mb-2 text-sm text-slate-700">
        <strong className="font-semibold">{n.convenio} de {n.todas}</strong> empresas tienen convenio{enTramite > 0 && <>, <strong className="font-semibold">{enTramite}</strong> en trámite</>}.
        {plazasLibres > 0 && <> {plazasLibres} {plazasLibres === 1 ? 'plaza libre' : 'plazas libres'} en total.</>}
      </p>
      <p className="muted mb-4 max-w-3xl"><strong className="font-semibold text-slate-700">Asignados</strong> es el alumnado de este curso que tiene la empresa en su ficha. <strong className="font-semibold text-slate-700">Plazas</strong> son las que la empresa ofrece este curso. Si hay más asignados que plazas, sale en rojo: pide más plazas o cambia a alguien de empresa.</p>

      {sinFicha.length > 0 && (
        <div className="mb-4 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          Hay alumnado con empresas que no están en la cartera: {sinFicha.map((s, i) => (
            <span key={s}>{i > 0 && ', '}<button className="font-semibold underline" onClick={() => setNueva(s)}>{s}</button></span>
          ))}. Pulsa en una para darla de alta.
        </div>
      )}

      <div className="card">
        <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-3">
          <label className="relative min-w-56 flex-1">
            <span className="sr-only">Buscar empresa</span>
            <Search size={16} className="pointer-events-none absolute top-2 left-2.5 text-slate-400" aria-hidden />
            <input className="input pl-8" type="search" placeholder="Nombre, localidad, sector o contacto" value={q} onChange={(e) => setQ(e.target.value)} />
          </label>
          <label className="flex items-center gap-2 text-sm"><span className="font-semibold text-slate-600">Ciclo</span>
            <select className="input w-auto" value={ciclo} onChange={(e) => setCiclo(e.target.value)}><option value="">Todos</option>{ciclos.map((c) => <option key={c}>{c}</option>)}</select>
          </label>
          <button className="btn" disabled={!lista.length} onClick={() => setMasivo(true)} title="Correo a todas las empresas de la lista, en copia oculta o con combinación de correspondencia">
            <Send size={16} aria-hidden /> Escribir a {lista.length === empresas.length ? 'todas' : `estas ${lista.length}`}
          </button>
        </div>
        {lista.length ? (
          <div className="overflow-x-auto">
            <table className="tbl">
              <thead><tr><th>Empresa</th><th>Estado</th><th className="text-right" title="Alumnado de este curso con esta empresa, frente a las plazas que ofrece este curso">Asignados / plazas</th><th className="hidden md:table-cell">Ciclos</th><th className="hidden md:table-cell">Convenio</th><th className="hidden lg:table-cell">Próxima acción</th><th className="hidden lg:table-cell">Responsable</th><th className="hidden xl:table-cell">Colaboró</th></tr></thead>
              <tbody>
                {lista.map((e) => (
                  <tr key={e.id} className="fila-click" onClick={() => ir('empresas', e.id)}>
                    <td>
                      <a href={`#/empresas/${encodeURIComponent(e.id)}`} className="font-semibold text-slate-900 hover:underline" onClick={(ev) => ev.stopPropagation()}>{e.nombre}</a>
                      <div className="text-xs text-slate-600">{[e.localidad, e.sector].filter(Boolean).join(', ')}</div>
                      {e.hablar && <div className="mt-0.5 text-xs font-semibold text-amber-800">{e.hablar}</div>}
                    </td>
                    <td><ChipEstado estado={e.estado} /></td>
                    <td className="text-right whitespace-nowrap">
                      <span className={e.libres !== null && e.libres < 0 ? 'font-bold text-red-700' : 'font-semibold'}>{e.asignados}</span>
                      <span className="text-slate-500"> / {e.plazas ?? '—'}</span>
                      {e.plazas ? <Barra valor={e.asignados} total={e.plazas} etiqueta={`Plazas ocupadas en ${e.nombre}`} tono={e.asignados > e.plazas ? 'peligro' : e.asignados === e.plazas ? 'ok' : undefined} className="mt-1 ml-auto max-w-24" alto="h-1" /> : null}
                    </td>
                    <td className="hidden md:table-cell">{e.ciclos || <span className="text-slate-400">—</span>}</td>
                    <td className="hidden md:table-cell">{e.convenio === 'Sí' ? <span className="font-semibold text-emerald-800">Sí</span> : e.convenio || <span className="text-slate-400">No consta</span>}</td>
                    <td className="hidden lg:table-cell">{e.proximaAccion ? <span>{e.proximaAccion}{e.fechaProxima && <span className={`ml-1 text-xs ${e.fechaProxima <= hoyISO() ? 'font-bold text-red-700' : 'text-slate-500'}`}>{fechaCorta(e.fechaProxima)}</span>}</span> : <span className="text-slate-400">—</span>}</td>
                    <td className="hidden lg:table-cell">{e.responsable || <span className="text-slate-400">—</span>}</td>
                    <td className="hidden xl:table-cell text-slate-600">{e.cursosColaborados || (hist.get(e.id) ? `${hist.get(e.id)!.cursos.length} ${hist.get(e.id)!.cursos.length === 1 ? 'curso' : 'cursos'}, ${hist.get(e.id)!.total} al.` : '—')}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : <div className="p-4"><Empty>No hay empresas con este filtro.</Empty></div>}
      </div>
      {ficha && <FichaEmpresa e={ficha} onClose={() => ir('empresas', filtro === 'hablar' ? 'hablar' : undefined)} historico={datos.historico.filter((h) => h.empresa.toLowerCase() === ficha.id)} />}
      {nueva !== null && <NuevaEmpresa nombre={nueva} onClose={() => setNueva(null)} />}
      {importar && <ImportarEmpresas onClose={() => setImportar(false)} />}
      {masivo && <CorreoMasivo empresas={lista} onClose={() => setMasivo(false)} />}
    </>
  );
}

function FichaEmpresa({ e, onClose, historico }: { e: EmpresaVista; onClose: () => void; historico: { curso: string; grupo: string; alumnos: number }[] }) {
  const { cambiar } = useApp();
  const { profesores } = useDerivados();
  const [prefs] = usePreferencias();
  const [nota, setNota] = useState('');
  const [medio, setMedio] = useState('teléfono');
  const set = (campo: string, v: string | number | null) => cambiar(opEmpresa(e, campo, v === '' ? null : v));

  const registrar = () => {
    const hoy = hoyISO();
    const linea = `${fechaNum(hoy)} ${prefs.yo ?? 'Profesor/a'} (${medio}): ${nota.trim()}`;
    cambiar([opEmpresa(e, 'ultimoContacto', hoy), opEmpresa(e, 'observaciones', e.observaciones ? `${e.observaciones}\n${linea}` : linea)]);
    setNota('');
  };
  const [escribir, setEscribir] = useState(false);
  const historial = e.observaciones.split(/\n|\s\|\s/).map((s) => s.trim()).filter(Boolean).reverse();

  return (
    <PanelLateral titulo={e.nombre} subtitulo={<span className="flex flex-wrap items-center gap-2"><ChipEstado estado={e.estado} />{[e.sector, e.localidad].filter(Boolean).join(', ')}</span>} onClose={onClose}
      acciones={<button className="btn btn-sm" onClick={() => setEscribir(true)}><Mail size={15} aria-hidden /> Escribir a la empresa</button>}>
      {escribir && <Borradores titulo={`Escribir a ${e.nombre}`} borradores={[borradorEmpresa(e, e.alumnos, prefs.yo)]} onClose={() => setEscribir(false)} />}
      {e.hablar && <p className="mb-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-semibold text-amber-900">Hay que hablar con ella: {e.hablar}</p>}

      <Seccion titulo="Seguimiento">
        <div className="grid grid-cols-2 gap-3">
          <Field label="Estado">
            <select className="input" value={e.estado} onChange={(ev) => set('estado', ev.target.value)}>
              <option value="">Sin estado</option>{ESTADOS_EMPRESA.map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Plazas este curso">
            <input className="input" type="number" min={0} max={50} defaultValue={e.plazas ?? ''} onBlur={(ev) => ev.target.value !== String(e.plazas ?? '') && set('plazas', ev.target.value === '' ? null : Number(ev.target.value))} />
          </Field>
          <Field label="Responsable">
            <select className="input" value={e.responsable} onChange={(ev) => set('responsable', ev.target.value)}>
              <option value="">Nadie</option>{[...new Set([...profesores, e.responsable].filter(Boolean))].map((p) => <option key={p}>{p}</option>)}
            </select>
          </Field>
          <Field label="Fecha de la próxima acción">
            <input className="input" type="date" defaultValue={e.fechaProxima ?? ''} onBlur={(ev) => ev.target.value !== (e.fechaProxima ?? '') && set('fechaProxima', ev.target.value || null)} />
          </Field>
          <Field label="Próxima acción" className="col-span-2">
            <input className="input" defaultValue={e.proximaAccion} placeholder="Llamar para confirmar plazas, enviar convenio…" onBlur={(ev) => ev.target.value !== e.proximaAccion && set('proximaAccion', ev.target.value)} />
          </Field>
          <Field label="Convenio con el centro">
            <select className="input" value={e.convenio} onChange={(ev) => set('convenio', ev.target.value)}>
              <option value="">No consta</option>{[...new Set([...ESTADOS_CONVENIO, e.convenio].filter(Boolean))].map((s) => <option key={s}>{s}</option>)}
            </select>
          </Field>
          <Field label="Fecha de firma del convenio">
            <input className="input" type="date" defaultValue={e.fechaConvenio ?? ''} onBlur={(ev) => ev.target.value !== (e.fechaConvenio ?? '') && set('fechaConvenio', ev.target.value || null)} />
          </Field>
        </div>
      </Seccion>

      <Seccion titulo="Registrar un contacto">
        <div className="flex flex-col gap-2 sm:flex-row">
          <label className="sm:w-36"><span className="sr-only">Medio</span>
            <select className="input" value={medio} onChange={(ev) => setMedio(ev.target.value)}>{['teléfono', 'correo', 'visita', 'Teams', 'alumno'].map((m) => <option key={m}>{m}</option>)}</select>
          </label>
          <label className="flex-1"><span className="sr-only">Qué se ha hablado</span>
            <input className="input" value={nota} onChange={(ev) => setNota(ev.target.value)} placeholder="Qué se ha hablado" onKeyDown={(ev) => { if (ev.key === 'Enter' && nota.trim()) registrar(); }} />
          </label>
          <button className="btn btn-primary" disabled={!nota.trim()} onClick={registrar}><MessageSquarePlus size={16} aria-hidden /> Anotar</button>
        </div>
        <p className="mt-1 text-xs text-slate-500">Se añade a OBSERVACIONES con la fecha y tu nombre, y se actualiza «último contacto»{e.ultimoContacto && ` (ahora: ${fechaCorta(e.ultimoContacto)})`}.</p>
        {historial.length > 0 && (
          <ol className="mt-3 space-y-1.5 text-sm">{historial.slice(0, 12).map((h, i) => <li key={i} className="text-slate-700">{h}</li>)}</ol>
        )}
      </Seccion>

      <Seccion titulo={`Alumnado este curso (${e.asignados}${e.plazas !== null ? ` de ${e.plazas} plazas` : ''})`}>
        {e.alumnos.length ? (
          <ul className="divide-y divide-slate-100 text-sm">
            {e.alumnos.map((a) => <li key={a.id}><a className="flex justify-between gap-2 py-1.5 hover:underline" href={`#/alumnado/${encodeURIComponent(a.id)}`}><span>{nombreLista(a)}</span><span className="text-slate-500">{a.curso}{a.tutor && `, ${a.tutor}`}</span></a></li>)}
          </ul>
        ) : <p className="muted">Nadie todavía.</p>}
      </Seccion>

      <Seccion titulo="Historial de cambios">
        <Historial tipo="empresa" clave={e.id} />
      </Seccion>

      <Seccion titulo="Otros cursos">
        {(e.cursosColaborados || !historico.length) && <p className="text-sm text-slate-700">{e.cursosColaborados ? <>Ha colaborado en: <strong>{e.cursosColaborados}</strong></> : 'No consta que haya colaborado antes.'}</p>}
        {historico.length > 0 && (
          <>
            <p className="mt-2 text-sm text-slate-700">En total, <strong>{historico.reduce((t, h) => t + h.alumnos, 0)}</strong> alumnos en {new Set(historico.map((h) => h.curso)).size} {new Set(historico.map((h) => h.curso)).size === 1 ? 'curso' : 'cursos'}:</p>
            <ul className="mt-1 text-sm text-slate-700">{[...historico].sort((a, b) => b.curso.localeCompare(a.curso) || a.grupo.localeCompare(b.grupo)).map((h, i) => <li key={i}>{h.curso}{h.grupo && `, ${h.grupo}`}: {h.alumnos} alumno{h.alumnos === 1 ? '' : 's'}</li>)}</ul>
          </>
        )}
        {e.ciclos && <p className="mt-1 text-sm text-slate-700">Acepta: {e.ciclos}</p>}
      </Seccion>

      <Seccion titulo="Contacto">
        <dl className="grid grid-cols-[auto_1fr] gap-x-4 gap-y-1.5 text-sm">
          {e.contacto && <><dt className="text-slate-500">Persona</dt><dd>{e.contacto}{e.cargo && ` (${e.cargo})`}</dd></>}
          {e.telefono && <><dt className="text-slate-500">Teléfono</dt><dd><a className="text-blue-700 hover:underline" href={`tel:${e.telefono.replace(/\s/g, '')}`}><Phone size={13} className="mr-1 inline" aria-hidden />{e.telefono}</a></dd></>}
          {e.email && <><dt className="text-slate-500">Correo</dt><dd><a className="text-blue-700 hover:underline" href={`mailto:${e.email}`}><Mail size={13} className="mr-1 inline" aria-hidden />{e.email}</a></dd></>}
          {e.direccion && <><dt className="text-slate-500">Dirección</dt><dd><MapPin size={13} className="mr-1 inline" aria-hidden />{e.direccion}</dd></>}
          {e.cif && <><dt className="text-slate-500">CIF</dt><dd>{e.cif}</dd></>}
        </dl>
        {!e.contacto && !e.telefono && !e.email && <p className="muted">Sin datos de contacto.</p>}
      </Seccion>
    </PanelLateral>
  );
}

function NuevaEmpresa({ nombre, onClose }: { nombre: string; onClose: () => void }) {
  const notificar = useNotificar();
  const { cambiar } = useApp();
  const [prefs] = usePreferencias();
  const [error, setError] = useState<string | null>(null);
  const { empresas } = useDerivados();
  return (
    <Modal title="Nueva empresa" onClose={onClose}>
      <form className="grid grid-cols-2 gap-3" onSubmit={(ev) => {
        ev.preventDefault();
        const f = new FormData(ev.currentTarget);
        const n = String(f.get('nombre') ?? '').trim();
        if (!n) return setError('Falta el nombre.');
        if (empresas.some((e) => e.id === n.toLowerCase())) return setError(`Ya existe «${n}».`);
        const datos: Record<string, string | number> = {};
        for (const k of ['localidad', 'sector', 'contacto', 'telefono', 'email', 'ciclos', 'estado', 'convenio']) { const v = String(f.get(k) ?? '').trim(); if (v) datos[k] = v; }
        const p = String(f.get('plazas') ?? ''); if (p) datos.plazas = Number(p);
        if (prefs.yo) datos.responsable = prefs.yo;
        cambiar({ tipo: 'empresa_nueva', nombre: n, datos });
        notificar(`Empresa añadida: ${n}`);
        onClose();
      }}>
        <Field label="Nombre" className="col-span-2"><input name="nombre" className="input" defaultValue={nombre} required /></Field>
        <Field label="Localidad"><input name="localidad" className="input" /></Field>
        <Field label="Sector / actividad"><input name="sector" className="input" /></Field>
        <Field label="Persona de contacto"><input name="contacto" className="input" /></Field>
        <Field label="Teléfono"><input name="telefono" className="input" /></Field>
        <Field label="Correo"><input name="email" type="email" className="input" /></Field>
        <Field label="Ciclos que acepta"><input name="ciclos" className="input" placeholder="SMR, DAM" /></Field>
        <Field label="Plazas este curso"><input name="plazas" type="number" min={0} className="input" /></Field>
        <Field label="Estado"><select name="estado" className="input" defaultValue="Contactar">{ESTADOS_EMPRESA.map((s) => <option key={s}>{s}</option>)}</select></Field>
        <Field label="Convenio con el centro"><select name="convenio" className="input" defaultValue=""><option value="">No consta</option>{ESTADOS_CONVENIO.map((s) => <option key={s}>{s}</option>)}</select></Field>
        {error && <p role="alert" className="col-span-2 text-sm text-red-700">{error}</p>}
        <div className="col-span-2 flex justify-end gap-2 pt-2"><button type="button" className="btn" onClick={onClose}>Cancelar</button><button className="btn btn-primary">Añadir empresa</button></div>
      </form>
    </Modal>
  );
}
