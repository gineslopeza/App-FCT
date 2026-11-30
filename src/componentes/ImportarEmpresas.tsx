import { useId, useMemo, useRef, useState } from 'react';
import { FileUp, Upload } from 'lucide-react';
import { useApp } from '../datos/estado';
import { CAMPOS_IMPORT, campoDeCabecera, cursoDe, opsDePlan, planificar, tablasDeFichero, type CampoImport, type Tabla } from '../datos/importar';
import { Field, Modal } from './ui';
import { useNotificar } from './Notas';

/**
 * Importar empresas de otro Excel (de cursos pasados, por ejemplo) o de un CSV. Se elige el fichero y la hoja,
 * se revisa a qué dato corresponde cada columna y se ve qué se va a hacer antes de guardar nada.
 */
export function ImportarEmpresas({ onClose }: { onClose: () => void }) {
  const { datos, cambiar } = useApp();
  const notificar = useNotificar();
  const id = useId();
  const entrada = useRef<HTMLInputElement>(null);
  const [fichero, setFichero] = useState<{ nombre: string; tablas: Tabla[] } | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [hoja, setHoja] = useState(0);
  const [campos, setCampos] = useState<CampoImport[]>([]);
  const [curso, setCurso] = useState('');
  const [grupo, setGrupo] = useState('');

  const tabla = fichero?.tablas[hoja] ?? null;
  const elegirHoja = (t: Tabla[], i: number) => {
    setHoja(i);
    setCampos(t[i].cabeceras.map(campoDeCabecera));
    setCurso(cursoDe(t[i].hoja) ?? '');
    setGrupo(/^(\S+)\s+\d{2}_\d{2}$/.exec(t[i].hoja)?.[1] ?? '');
  };
  const leer = async (f: File) => {
    setError(null);
    try {
      const tablas = tablasDeFichero(f.name, new Uint8Array(await f.arrayBuffer())).filter((t) => t.filas.length);
      if (!tablas.length) throw new Error('El fichero no tiene datos.');
      setFichero({ nombre: f.name, tablas });
      // la hoja con más columnas reconocidas, empezando por la que tenga el nombre de la empresa
      const puntos = tablas.map((t) => t.cabeceras.map(campoDeCabecera).filter(Boolean).length + (t.cabeceras.map(campoDeCabecera).includes('nombre') ? 100 : 0));
      elegirHoja(tablas, puntos.indexOf(Math.max(...puntos)));
    } catch (e) { setFichero(null); setError((e as Error).message); }
  };

  const conCurso = campos.some((c) => c === 'alumnos' || c === 'alumno');
  const cursoValido = cursoDe(curso);
  const plan = useMemo(() => (tabla ? planificar(tabla, campos, datos, conCurso && !campos.includes('curso') ? cursoValido : null, campos.includes('ciclos') ? '' : grupo.trim()) : null),
    [tabla, campos, datos, conCurso, cursoValido, grupo]);
  const muestra = (i: number) => (tabla ? tabla.filas.map((f) => f[i]).filter((v) => v !== null && v !== '').slice(0, 2).map(String).join(' · ') : '');
  const importar = () => {
    if (!plan || !fichero) return;
    cambiar(opsDePlan(plan, fichero.nombre));
    notificar(`Importado: ${plan.nuevas.length} empresas nuevas, ${plan.completar.length} completadas y ${plan.historico.length} líneas de histórico.`);
    onClose();
  };
  const nada = plan && !plan.nuevas.length && !plan.completar.length && !plan.historico.length;

  return (
    <Modal title="Importar empresas de otro Excel" onClose={onClose} wide>
      <p className="muted mb-4">Sirve para traer las empresas de cursos pasados. Las nuevas se dan de alta; de las que ya están solo se rellenan los datos que falten, sin cambiar nada de lo que hay. El alumnado de cada curso se apunta en la hoja «HISTÓRICO EMPRESAS». Nada se guarda hasta que pulses «Importar».</p>

      <button className="btn" onClick={() => entrada.current?.click()}><FileUp size={16} aria-hidden /> {fichero ? 'Elegir otro fichero' : 'Elegir el fichero (.xlsx o .csv)'}</button>
      <input ref={entrada} id={`${id}-f`} type="file" accept=".xlsx,.xlsm,.csv,.xls" className="hidden" tabIndex={-1} aria-hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) void leer(f); e.target.value = ''; }} />
      {fichero && <span className="ml-2 text-sm text-slate-700">{fichero.nombre}</span>}
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}

      {fichero && tabla && (
        <>
          <div className="mt-4 grid gap-3 sm:grid-cols-3">
            {fichero.tablas.length > 1 && (
              <Field label="Hoja">
                <select className="input" value={hoja} onChange={(e) => elegirHoja(fichero.tablas, +e.target.value)}>
                  {fichero.tablas.map((t, i) => <option key={i} value={i}>{t.hoja} ({t.filas.length} filas)</option>)}
                </select>
              </Field>
            )}
            {conCurso && !campos.includes('curso') && (
              <Field label="Curso de estas filas">
                <input className="input" value={curso} onChange={(e) => setCurso(e.target.value)} placeholder="2023-2024" aria-invalid={!cursoValido || undefined} />
              </Field>
            )}
            {conCurso && !campos.includes('ciclos') && (
              <Field label="Ciclo de estas filas (opcional)">
                <input className="input" value={grupo} onChange={(e) => setGrupo(e.target.value)} placeholder="2DAM" />
              </Field>
            )}
          </div>
          {conCurso && !campos.includes('curso') && !cursoValido && <p className="mt-1 text-sm text-amber-800">Escribe el curso (por ejemplo, 2023-2024) para apuntar el alumnado en el histórico.</p>}

          <h3 className="h2 mt-5 mb-2">Columnas</h3>
          <p className="muted mb-2">Cabeceras en la fila {tabla.filaCab}. Revisa a qué dato corresponde cada columna. Una columna con un curso en la cabecera («2023-24») es el número de alumnos de ese curso.</p>
          <div className="max-h-80 overflow-y-auto rounded-lg border border-slate-200">
            <table className="tbl">
              <thead><tr><th>Columna</th><th>Ejemplo</th><th>Dato</th></tr></thead>
              <tbody>
                {tabla.cabeceras.map((cab, i) => (cab || muestra(i)) && (
                  <tr key={i}>
                    <td className="font-semibold">{cab || <span className="text-slate-400">Sin cabecera</span>}</td>
                    <td className="max-w-64 truncate text-slate-600">{muestra(i) || '—'}</td>
                    <td>
                      <label><span className="sr-only">Dato de la columna {cab || i + 1}</span>
                        <select className="input" value={campos[i] ?? ''} onChange={(e) => setCampos((c) => c.map((x, j) => (j === i ? (e.target.value as CampoImport) : x)))}>
                          {CAMPOS_IMPORT.map((c) => <option key={c.campo} value={c.campo}>{c.texto}</option>)}
                          {campos[i]?.startsWith('alumnos:') && <option value={campos[i]}>Alumnos del curso {campos[i].slice(8)}</option>}
                        </select>
                      </label>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <section className="mt-5 rounded-lg border border-slate-200 p-3 text-sm" aria-live="polite">
            {!campos.includes('nombre') ? <p className="text-amber-800">Elige qué columna tiene el nombre de la empresa.</p> : plan && (
              <>
                <ul className="space-y-1">
                  <li><strong>{plan.nuevas.length}</strong> empresas nuevas{plan.nuevas.length > 0 && <span className="text-slate-600">: {plan.nuevas.slice(0, 8).map((n) => n.nombre).join(', ')}{plan.nuevas.length > 8 && ` y ${plan.nuevas.length - 8} más`}</span>}</li>
                  <li><strong>{plan.completar.length}</strong> que ya estaban y tienen datos por rellenar</li>
                  <li><strong>{plan.historico.length}</strong> líneas de histórico (curso, ciclo y alumnos){plan.repetidas > 0 && <span className="text-slate-600">; {plan.repetidas} ya estaban apuntadas y no se repiten</span>}</li>
                  {plan.sinNombre > 0 && <li className="text-slate-600">{plan.sinNombre} filas sin nombre de empresa: se ignoran</li>}
                </ul>
                {nada && <p className="mt-2 text-slate-600">No hay nada nuevo que importar.</p>}
              </>
            )}
          </section>
        </>
      )}

      <div className="mt-5 flex justify-end gap-2">
        <button className="btn" onClick={onClose}>Cancelar</button>
        <button className="btn btn-primary" disabled={!plan || !!nada || !campos.includes('nombre')} onClick={importar}><Upload size={16} aria-hidden /> Importar</button>
      </div>
    </Modal>
  );
}
