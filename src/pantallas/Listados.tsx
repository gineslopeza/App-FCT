import { useMemo, useState } from 'react';
import { Download, Printer } from 'lucide-react';
import { useApp } from '../datos/estado';
import { fechaNum, useDerivados } from '../datos/derivados';
import { FIRMAS, sumarDias } from '../datos/avisos';
import { PASOS, nombreLista, type Alumno } from '../datos/modelo';
import { guardarFichero } from '../datos/almacen';
import { alumnosPorEmpresa } from '../datos/correos';
import { Empty, Field, PageHeader } from '../componentes/ui';
import { useImprimir } from '../componentes/Imprimir';
import { useNotificar } from '../componentes/Notas';

/**
 * Listados para la reunión de equipo o para Dirección: se ven aquí, se imprimen (o se guardan en PDF)
 * y se descargan en CSV para abrirlos en Excel.
 */
type Tabla = { titulo: string; columnas: string[]; filas: string[][] };
type Listado = { id: string; titulo: string; descripcion: string; tablas: (alumnos: Alumno[]) => Tabla[] };

const FIRMA_NOMBRE: Record<string, string> = { form_tutor: 'tutor', form_direccion: 'Dirección', form_alumno: 'alumno', form_empresa: 'empresa' };
const f = (iso: string | null) => (iso ? fechaNum(iso) : '');
const porGrupo = <T,>(xs: T[], clave: (x: T) => string) => [...xs.reduce((m, x) => m.set(clave(x), [...(m.get(clave(x)) ?? []), x]), new Map<string, T[]>())].sort((a, b) => a[0].localeCompare(b[0], 'es'));

export default function Listados() {
  const { datos } = useApp();
  const { empresas } = useDerivados();
  const [id, setId] = useState('confirmar');
  const [curso, setCurso] = useState('');
  const [zona, imprimir] = useImprimir();
  const notificar = useNotificar();

  const listados: Listado[] = useMemo(() => [
    {
      id: 'confirmar', titulo: 'FE sin confirmar', descripcion: 'Alumnado con fecha de inicio al que le falta alguna de las cuatro confirmaciones en SAO, por grupo y por fecha límite.',
      tablas: (als) => porGrupo(als.filter((a) => a.fechaInicio && !FIRMAS.every((k) => a.pasos[k])), (a) => a.curso).map(([g, xs]) => ({
        titulo: g, columnas: ['Alumno', 'Empresa', 'Tutor', 'Inicio', 'Confirmar antes del', 'Falta la confirmación de'],
        filas: xs.sort((a, b) => a.fechaInicio!.localeCompare(b.fechaInicio!)).map((a) => [nombreLista(a), a.empresa, a.tutor, f(a.fechaInicio), f(sumarDias(a.fechaInicio!, -10)), FIRMAS.filter((k) => !a.pasos[k]).map((k) => FIRMA_NOMBRE[k]).join(', ')]),
      })),
    },
    {
      id: 'sin', titulo: 'Sin empresa o sin tutor', descripcion: 'Alumnado al que le falta la empresa o el tutor de FE, por grupo.',
      tablas: (als) => porGrupo(als.filter((a) => !a.empresa || !a.tutor), (a) => a.curso).map(([g, xs]) => ({
        titulo: g, columnas: ['Alumno', 'Falta', 'Empresa', 'Tutor', 'Inicio'],
        filas: xs.map((a) => [nombreLista(a), [!a.empresa && 'empresa', !a.tutor && 'tutor'].filter(Boolean).join(' y '), a.empresa, a.tutor, f(a.fechaInicio)]),
      })),
    },
    {
      id: 'tutores', titulo: 'Tutores y su alumnado', descripcion: 'Cada tutor de FE con su alumnado, la empresa y cuántos pasos de la tramitación lleva.',
      tablas: (als) => porGrupo(als.filter((a) => a.tutor), (a) => a.tutor).map(([t, xs]) => ({
        titulo: `${t} (${xs.length})`, columnas: ['Alumno', 'Grupo', 'Empresa', 'Inicio', 'Pasos hechos'],
        filas: xs.map((a) => [nombreLista(a), a.curso, a.empresa, f(a.fechaInicio), `${PASOS.filter((p) => a.pasos[p.clave]).length} de ${PASOS.length}`]),
      })),
    },
    {
      id: 'empresas', titulo: 'Empresas con las que hablar', descripcion: 'Empresas pendientes de contactar, de respuesta, con una acción vencida o con más alumnado que plazas.',
      tablas: () => [{
        titulo: 'Empresas', columnas: ['Empresa', 'Motivo', 'Responsable', 'Contacto', 'Teléfono', 'Correo'],
        filas: empresas.filter((e) => e.hablar).map((e) => [e.nombre, e.hablar!, e.responsable, e.contacto, e.telefono, e.email]),
      }],
    },
    {
      id: 'cartera', titulo: 'Cartera de empresas', descripcion: 'Todas las empresas con su contacto, el convenio y el alumnado que han tenido este curso y los anteriores.',
      tablas: () => {
        const hist = alumnosPorEmpresa(datos.historico);
        return [{
          titulo: 'Empresas', columnas: ['Empresa', 'Localidad', 'Contacto', 'Teléfono', 'Correo', 'Ciclos', 'Convenio', 'Fecha convenio', 'Este curso', 'Otros cursos', 'Alumnos otros cursos'],
          filas: [...empresas].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')).map((e) => [
            e.nombre, e.localidad, e.contacto, e.telefono, e.email, e.ciclos, e.convenio || 'No consta', f(e.fechaConvenio), String(e.asignados),
            hist.get(e.id)?.cursos.join(', ') || e.cursosColaborados, String(hist.get(e.id)?.total ?? ''),
          ]),
        }];
      },
    },
  ], [empresas, datos.historico]);

  const l = listados.find((x) => x.id === id)!;
  const tablas = l.tablas(curso ? datos.alumnos.filter((a) => a.curso === curso) : datos.alumnos);
  const total = tablas.reduce((n, t) => n + t.filas.length, 0);
  const deEmpresas = l.id === 'empresas' || l.id === 'cartera';
  const titulo = `${l.titulo}${curso && !deEmpresas ? `, ${curso}` : ''}`;
  const hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });

  const descargar = async () => {
    const celda = (s: string) => (/[;"\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
    const lineas = tablas.flatMap((t) => [deEmpresas ? t.columnas : [l.id === 'tutores' ? 'Tutor' : 'Grupo', ...t.columnas], ...t.filas.map((r) => (deEmpresas ? r : [t.titulo.replace(/ \(\d+\)$/, ''), ...r]))]);
    // sin repetir la cabecera de cada grupo: una sola tabla con la columna «Grupo»
    const cab = lineas[0];
    const cuerpo = lineas.filter((r) => r.join() !== cab.join());
    const csv = '﻿' + [cab, ...cuerpo].map((r) => r.map(celda).join(';')).join('\r\n');
    try {
      const ok = await guardarFichero(new TextEncoder().encode(csv), `${titulo.replace(/[^\p{L}\p{N} ]+/gu, '').trim()}.csv`, { descripcion: 'Listado para Excel', extension: 'csv', mime: 'text/csv' });
      if (ok) notificar('Listado guardado. Ábrelo con Excel.');
    } catch (e) { notificar(`No se ha podido guardar: ${(e as Error).message}`); }
  };

  const vista = (impresion: boolean) => tablas.map((t) => (
    <section key={t.titulo} className={impresion ? '' : 'mb-5'}>
      {(tablas.length > 1 || impresion) && <h2 className={impresion ? '' : 'h2 mb-2'}>{t.titulo}{!impresion && <span className="ml-2 text-sm font-normal text-slate-600">{t.filas.length}</span>}</h2>}
      <div className={impresion ? '' : 'overflow-x-auto rounded-lg border border-slate-200'}>
        <table className={impresion ? '' : 'tbl'}>
          <thead><tr>{t.columnas.map((c) => <th key={c}>{c}</th>)}</tr></thead>
          <tbody>{t.filas.map((r, i) => <tr key={i}>{r.map((c, j) => <td key={j}>{c}</td>)}</tr>)}</tbody>
        </table>
      </div>
    </section>
  ));

  return (
    <>
      {zona}
      <PageHeader title="Listados" actions={<>
        <button className="btn" disabled={!total} onClick={() => imprimir(<><h1>{titulo}</h1><p>Florida Cicles Formatius, {hoy}. {total} {total === 1 ? 'fila' : 'filas'}.</p>{vista(true)}</>)}><Printer size={16} aria-hidden /> Imprimir o guardar en PDF</button>
        <button className="btn btn-primary" disabled={!total} onClick={() => void descargar()}><Download size={16} aria-hidden /> Descargar para Excel</button>
      </>}>
        Para la reunión de equipo o para Dirección. Elige el listado, imprímelo o descárgalo para abrirlo en Excel.
      </PageHeader>

      <div className="mb-4 flex flex-wrap items-end gap-3">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Listado">
          {listados.map((x) => (
            <button key={x.id} role="radio" aria-checked={x.id === id} onClick={() => setId(x.id)}
              className={`chip px-3 py-1 text-sm ${x.id === id ? 'border-blue-600 bg-blue-50 text-blue-800' : 'hover:border-slate-300'}`}>{x.titulo}</button>
          ))}
        </div>
        {!deEmpresas && (
          <Field label="Grupo" className="w-40">
            <select className="input" value={curso} onChange={(e) => setCurso(e.target.value)}>
              <option value="">Todos</option>{datos.cursos.map((c) => <option key={c.codigo}>{c.codigo}</option>)}
            </select>
          </Field>
        )}
      </div>

      <section className="card p-5" aria-labelledby="t-listado">
        <h2 id="t-listado" className="h2">{titulo}</h2>
        <p className="muted mb-4">{l.descripcion} {total} {total === 1 ? 'fila' : 'filas'}.</p>
        {total ? vista(false) : <Empty>No hay nadie en este listado. Buena señal.</Empty>}
      </section>
    </>
  );
}
