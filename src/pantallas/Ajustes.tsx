import { verGuiaOtraVez } from '../componentes/Guia';
import { useState } from 'react';
import { BookOpen, Database, FileSpreadsheet, FolderOpen, Loader2, RefreshCw, ShieldCheck } from 'lucide-react';
import { useApp, usePreferencias, type Preferencias } from '../datos/estado';
import { useDerivados } from '../datos/derivados';
import { enEscritorio, guardarComo, type Almacen } from '../datos/almacen';
import { crearSqlite, iniciarSqlite } from '../datos/sqlite';
import { buscarActualizacion, useActualizacion } from '../componentes/Actualizaciones';
import { ErrorBox, Field, PageHeader, Seccion } from '../componentes/ui';
import { VERSION } from '../App';

export default function Ajustes({ onCerrar, onAbrir }: { onCerrar: () => void; onAbrir: (a: Almacen) => void }) {
  const { almacen, datos, recargar } = useApp();
  const { profesores } = useDerivados();
  const [prefs, setPrefs] = usePreferencias();
  const [recargando, setRecargando] = useState(false);
  const act = useActualizacion();

  return (
    <>
      <PageHeader title="Ajustes">Preferencias de este equipo y la base de datos que usa la app.</PageHeader>
      <div className="grid gap-6 lg:grid-cols-2">
        <div className="card p-5">
          <Seccion titulo="Quién eres">
            <Field label="Profesor/a">
              <select className="input" value={prefs.yo ?? ''} onChange={(e) => setPrefs({ yo: e.target.value || null })}>
                <option value="">Sin elegir</option>{profesores.map((p) => <option key={p}>{p}</option>)}
              </select>
            </Field>
            <p className="mt-1 text-xs text-slate-600">Ordena «Mi día» con tu alumnado y tus empresas, y firma tus contactos y tus cambios en el historial. Se guarda solo en este equipo.</p>
          </Seccion>
          <Seccion titulo="Apariencia">
            <div className="flex gap-2" role="radiogroup" aria-label="Tema">
              {([['claro', 'Claro'], ['oscuro', 'Oscuro'], ['sistema', 'Como el sistema']] as [Preferencias['tema'], string][]).map(([v, t]) => (
                <button key={v} role="radio" aria-checked={prefs.tema === v} className={`btn ${prefs.tema === v ? 'btn-primary' : ''}`} onClick={() => setPrefs({ tema: v })}>{t}</button>
              ))}
            </div>
          </Seccion>
          <Seccion titulo="Ayuda">
            <button className="btn" onClick={verGuiaOtraVez}><BookOpen size={16} aria-hidden /> Ver la guía de la primera vez</button>
          </Seccion>
        </div>

        <div className="card p-5">
          <Seccion titulo="Base de datos">
            <p className="flex items-start gap-2 text-sm">
              {datos.formato === 'sqlite' ? <Database size={16} className="mt-0.5 shrink-0 text-blue-700" aria-hidden /> : <FileSpreadsheet size={16} className="mt-0.5 shrink-0 text-emerald-700" aria-hidden />}
              <span className="break-all"><strong>{almacen.nombre}</strong>{almacen.ruta && <span className="block text-xs text-slate-600">{almacen.ruta}</span>}</span>
            </p>
            <p className="mt-1 text-xs text-slate-600">{datos.formato === 'sqlite' ? 'Base de datos SQLite' : 'Excel'} del curso {datos.cursoEscolar}: {datos.alumnos.length} alumnos, {datos.empresas.length} empresas y {datos.cursos.length} cursos.</p>
            {datos.avisosLectura.length > 0 && <ul className="mt-2 list-disc space-y-0.5 pl-5 text-xs text-amber-800">{datos.avisosLectura.map((a) => <li key={a}>{a}</li>)}</ul>}
            <div className="mt-3 flex flex-wrap gap-2">
              <button className="btn" disabled={recargando} onClick={async () => { setRecargando(true); try { await recargar(); } finally { setRecargando(false); } }}>
                {recargando ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />} Volver a leer
              </button>
              <button className="btn" onClick={onCerrar}><FolderOpen size={15} aria-hidden /> Abrir otro fichero</button>
            </div>
          </Seccion>
          <Seccion titulo="Versión">
            <p className="text-sm">App FCT v{VERSION}</p>
            {enEscritorio() ? (
              <div className="mt-2 flex flex-wrap items-center gap-2 text-sm">
                <button className="btn" disabled={act.fase === 'buscando' || act.fase === 'descargando'} onClick={() => void buscarActualizacion(false)}>
                  {act.fase === 'buscando' ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <RefreshCw size={15} aria-hidden />} Buscar actualizaciones
                </button>
                <span role="status" className="text-slate-600">
                  {act.fase === 'buscando' && 'Buscando…'}
                  {act.fase === 'al_dia' && 'Tienes la última versión.'}
                  {act.fase === 'descargando' && `Descargando v${act.version}${act.pct !== null ? ` (${act.pct} %)` : ''}…`}
                  {act.fase === 'lista' && `v${act.version} instalada. Se usará al reiniciar.`}
                  {act.fase === 'error' && <span className="text-red-700">{act.mensaje}</span>}
                </span>
              </div>
            ) : <p className="mt-1 text-xs text-slate-600">En el navegador siempre se usa la última versión publicada. La app de escritorio se actualiza sola al abrirla.</p>}
          </Seccion>
        </div>

        <PasarASqlite onAbrir={onAbrir} />

        <div className="card p-5 lg:col-span-2">
          <h2 className="h2 mb-2 flex items-center gap-2"><ShieldCheck size={18} className="text-emerald-700" aria-hidden /> Protección de datos</h2>
          <ul className="list-disc space-y-1 pl-5 text-sm text-slate-700">
            <li>Los datos solo están en el fichero del centro (el Excel o la base de datos SQLite, en OneDrive / SharePoint). La app lo lee y lo escribe en tu equipo y no envía nada a ningún servidor.</li>
            <li>Lo único que se guarda en este equipo es la ruta del fichero y tus preferencias.</li>
            <li>Si otro profesor guarda a la vez, la app vuelve a leer el fichero y aplica tus cambios encima, sin perder los suyos.</li>
            <li>SAO no se toca desde la app: los pasos se marcan aquí a mano cuando estén hechos allí.</li>
          </ul>
          <p className="mt-3 text-xs text-slate-500">App FCT. © Ginés López Arribas. Todos los derechos reservados.</p>
        </div>
      </div>
    </>
  );
}

/** Crear una base de datos SQLite con los datos del Excel abierto (o cambiar entre los dos). */
function PasarASqlite({ onAbrir }: { onAbrir: (a: Almacen) => void }) {
  const { datos, almacen } = useApp();
  const [fase, setFase] = useState<'nada' | 'creando' | 'hecho'>('nada');
  const [error, setError] = useState<unknown>(null);
  const crear = async () => {
    setFase('creando'); setError(null);
    try {
      await iniciarSqlite();
      const nombre = almacen.nombre.replace(/\s*\(.*\)$/, '').replace(/\.[^.]+$/, '') + '.sqlite';
      const nuevo = await guardarComo(crearSqlite(datos), nombre);
      setFase('hecho');
      if (nuevo) onAbrir(nuevo);
    } catch (e) {
      setFase('nada');
      if ((e as Error).name !== 'AbortError') setError(e);
    }
  };
  return (
    <div className="card p-5 lg:col-span-2">
      <h2 className="h2 mb-2 flex items-center gap-2"><Database size={18} className="text-blue-700" aria-hidden /> Excel o SQLite</h2>
      <div className="grid gap-4 text-sm md:grid-cols-2">
        <div className={`rounded-lg border p-3 ${datos.formato === 'excel' ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
          <p className="mb-1 flex items-center gap-2 font-bold"><FileSpreadsheet size={16} className="text-emerald-700" aria-hidden /> Excel compartido {datos.formato === 'excel' && <span className="chip">En uso</span>}</p>
          <ul className="list-disc space-y-0.5 pl-5 text-slate-700">
            <li>Se puede abrir y editar también en Excel.</li>
            <li>Conserva fórmulas, casillas, comentarios y validaciones.</li>
            <li>Guardar tarda más cuanto más grande es el libro.</li>
          </ul>
        </div>
        <div className={`rounded-lg border p-3 ${datos.formato === 'sqlite' ? 'border-blue-600 bg-blue-50' : 'border-slate-200'}`}>
          <p className="mb-1 flex items-center gap-2 font-bold"><Database size={16} className="text-blue-700" aria-hidden /> Base de datos SQLite {datos.formato === 'sqlite' && <span className="chip">En uso</span>}</p>
          <ul className="list-disc space-y-0.5 pl-5 text-slate-700">
            <li>Fichero pequeño: guarda y sincroniza más rápido.</li>
            <li>Tipos de dato fijos: no se cuelan textos donde va una fecha.</li>
            <li>Se comparte igual en OneDrive; se abre con la app o con un visor de SQLite, no con Excel.</li>
          </ul>
        </div>
      </div>
      {datos.formato === 'excel' ? (
        <div className="mt-4 flex flex-wrap items-center gap-3">
          <button className="btn btn-primary" onClick={() => void crear()} disabled={fase === 'creando'}>
            {fase === 'creando' ? <Loader2 size={15} className="animate-spin" aria-hidden /> : <Database size={15} aria-hidden />} Crear base de datos SQLite con estos datos
          </button>
          <p className="max-w-xl text-xs text-slate-600">Se crea un fichero nuevo y se abre. El Excel no se toca: avisa a los demás profesores para que abran la base de datos y no sigan en el Excel, o tendréis dos copias distintas.</p>
        </div>
      ) : <p className="mt-4 text-xs text-slate-600">Para volver al Excel, ábrelo con «Abrir otro fichero». Los cambios hechos en la base de datos no pasan solos al Excel.</p>}
      <div className="mt-2" aria-live="polite">{fase === 'hecho' && !error && <p className="text-sm text-emerald-700">Base de datos creada.</p>}<ErrorBox error={error} /></div>
    </div>
  );
}
