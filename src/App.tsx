import { Suspense, lazy, useCallback, useEffect, useMemo, useState, type ReactNode } from 'react';
import { AlertTriangle, BookOpen, Building2, CheckCircle2, CircleAlert, Database, FileSpreadsheet, FolderOpen, GraduationCap, LayoutDashboard, Loader2, Printer, RefreshCw, Scale, Search, Settings, Sun, X } from 'lucide-react';
import { abrirDocumento, type Documento } from './datos/documento';
import { EXTENSIONES, almacenDemo, almacenEscritorio, almacenNavegador, enEscritorio, navegadorCompatible, pedirPermiso, recordarManejador, ultimoManejador, type Almacen, type Version } from './datos/almacen';
import { ProveedorDatos, leerPreferencias, useApp, usePreferencias } from './datos/estado';
import { useDerivados } from './datos/derivados';
import { todosLosAvisos } from './datos/avisos';
import { Actualizaciones, buscarActualizacion } from './componentes/Actualizaciones';
import { Buscador } from './componentes/Buscador';
import { AvisoVersion, VERSION } from './componentes/Versiones';
import { Guia } from './componentes/Guia';
import { ProveedorNotas } from './componentes/Notas';
import { Insignia, Loading } from './componentes/ui';

// Cada pantalla se carga al entrar en ella: la app arranca antes
const MiDia = lazy(() => import('./pantallas/MiDia'));
const Panel = lazy(() => import('./pantallas/Panel'));
const Empresas = lazy(() => import('./pantallas/Empresas'));
const Alumnado = lazy(() => import('./pantallas/Alumnado'));
const Reparto = lazy(() => import('./pantallas/Reparto'));
const Ajustes = lazy(() => import('./pantallas/Ajustes'));
const Listados = lazy(() => import('./pantallas/Listados'));
const GuiaSao = lazy(() => import('./pantallas/GuiaSao'));
const Novedades = lazy(() => import('./pantallas/Novedades'));

export { VERSION };
const RUTA_GUARDADA = 'app-fct:ruta';

type Abierto = { almacen: Almacen; documento: Documento; version: Version };

export default function App() {
  const [abierto, setAbierto] = useState<Abierto | null>(null);
  const [cargando, setCargando] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [prefs] = usePreferencias();

  useEffect(() => {
    const oscuro = prefs.tema === 'oscuro' || (prefs.tema === 'sistema' && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.classList.toggle('dark', oscuro);
  }, [prefs.tema]);

  const abrir = useCallback(async (crear: () => Promise<Almacen | null>, etiqueta: string) => {
    setCargando(etiqueta); setError(null);
    try {
      const almacen = await crear();
      if (!almacen) return;
      const { bytes, version } = await almacen.leer();
      setAbierto({ almacen, documento: await abrirDocumento(bytes), version });
      if (almacen.ruta) localStorage.setItem(RUTA_GUARDADA, almacen.ruta);
    } catch (e) { setError((e as Error).message); }
    finally { setCargando(null); }
  }, []);

  // En el escritorio se abre solo el último Excel usado; y se busca una versión nueva de la app.
  useEffect(() => {
    if (!enEscritorio()) return;
    const ruta = localStorage.getItem(RUTA_GUARDADA);
    if (ruta) void abrir(() => almacenEscritorio(ruta), `Abriendo ${ruta.split(/[\\/]/).pop()}…`);
    void buscarActualizacion(true);
  }, [abrir]);

  if (abierto) {
    return (
      <ProveedorDatos almacen={abierto.almacen} inicial={{ documento: abierto.documento, version: abierto.version }} key={abierto.almacen.nombre + abierto.version.mtime}>
        <ProveedorNotas>
          <Marco onCerrar={() => { setAbierto(null); localStorage.removeItem(RUTA_GUARDADA); }} onAbrir={(a) => void abrir(async () => a, `Abriendo ${a.nombre}…`)} />
        </ProveedorNotas>
      </ProveedorDatos>
    );
  }
  return <Bienvenida abrir={abrir} cargando={cargando} error={error} />;
}

// ------------------------------------------------------------------ elegir la base de datos

type Abrir = (c: () => Promise<Almacen | null>, e: string) => Promise<void>;

function Bienvenida({ abrir, cargando, error }: { abrir: Abrir; cargando: string | null; error: string | null }) {
  const [ultimo, setUltimo] = useState<string | null>(null);
  useEffect(() => { if (!enEscritorio() && navegadorCompatible()) void ultimoManejador().then((h) => setUltimo(h?.name ?? null)); }, []);

  const elegir = async () => {
    if (enEscritorio()) {
      const { open } = await import('@tauri-apps/plugin-dialog');
      const ruta = await open({ title: 'Elige el Excel de FCT o la base de datos (en tu carpeta de OneDrive si se comparte)', filters: [{ name: 'Excel o SQLite', extensions: EXTENSIONES }], multiple: false, directory: false });
      if (typeof ruta === 'string') await abrir(() => almacenEscritorio(ruta), 'Abriendo…');
      return;
    }
    const [h] = await (window as any).showOpenFilePicker({ types: [{ description: 'Excel o SQLite', accept: { 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet': ['.xlsx'], 'application/vnd.sqlite3': ['.sqlite', '.sqlite3', '.db'] } }], excludeAcceptAllOption: true });
    if (!(await pedirPermiso(h))) throw new Error('Sin permiso para guardar en el fichero.');
    await recordarManejador(h);
    await abrir(() => almacenNavegador(h), 'Abriendo…');
  };
  const reabrir = async () => {
    const h = await ultimoManejador();
    if (h && (await pedirPermiso(h))) await abrir(() => almacenNavegador(h), `Abriendo ${h.name}…`);
  };
  const puedeElegir = enEscritorio() || navegadorCompatible();

  return (
    <>
    <div className="fixed inset-x-0 top-0 z-30"><AvisoVersion ocupado={!!cargando} /></div>
    <main className="bienvenida flex min-h-screen items-center justify-center p-4">
      <div className="card w-full max-w-2xl overflow-hidden shadow-xl">
        <div className="pizarra flex items-center gap-3 px-8 py-6">
          <span className="flex size-12 items-center justify-center rounded-xl bg-blue-600 text-white"><GraduationCap size={26} aria-hidden /></span>
          <div>
            <h1 className="text-2xl font-bold tracking-tight text-white">App FCT</h1>
            <p className="seccion text-sm">Seguimiento de la formación en empresa en Florida Alzira</p>
          </div>
        </div>
        <div className="p-8">
          <p className="mb-5 text-[15px] text-slate-700">
            Abre la base de datos del departamento. Si está en <strong>OneDrive o SharePoint sincronizado</strong>, ábrela desde esa carpeta:
            tus cambios llegan a los demás profesores y los suyos a ti. La app no guarda datos en ningún otro sitio.
          </p>
          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="flex items-center gap-2 text-sm font-bold text-slate-800"><FileSpreadsheet size={17} className="text-emerald-700" aria-hidden /> Excel compartido (.xlsx)</p>
              <p className="mt-1 text-xs text-slate-600">El de siempre. Se puede seguir abriendo y editando en Excel; la app conserva fórmulas, casillas y comentarios.</p>
            </div>
            <div className="rounded-lg border border-slate-200 p-3">
              <p className="flex items-center gap-2 text-sm font-bold text-slate-800"><Database size={17} className="text-blue-700" aria-hidden /> Base de datos SQLite (.sqlite)</p>
              <p className="mt-1 text-xs text-slate-600">Más rápida y robusta. Se crea desde el Excel en Ajustes y también se puede compartir en OneDrive.</p>
            </div>
          </div>
          <div className="flex flex-col gap-2">
            {ultimo && <button className="btn btn-primary justify-start py-2.5" onClick={() => void reabrir()} disabled={!!cargando}><FileSpreadsheet size={18} aria-hidden /> Volver a abrir {ultimo}</button>}
            {puedeElegir
              ? <button className={`btn ${ultimo ? '' : 'btn-primary'} justify-start py-2.5`} onClick={() => void elegir().catch(() => {})} disabled={!!cargando}><FolderOpen size={18} aria-hidden /> Abrir el Excel o la base de datos…</button>
              : <p className="rounded-md border border-amber-200 bg-amber-50 p-3 text-sm text-amber-800">Este navegador no puede guardar en ficheros. Usa la app de escritorio, Microsoft Edge o Google Chrome.</p>}
            <div className="mt-1 flex flex-wrap items-center gap-2 text-sm">
              <span className="text-slate-600">Probar con datos inventados:</span>
              <button className="btn btn-ghost btn-sm" onClick={() => void abrir(() => almacenDemo('excel'), 'Preparando la demostración…')} disabled={!!cargando}><FileSpreadsheet size={15} aria-hidden /> En Excel</button>
              <button className="btn btn-ghost btn-sm" onClick={() => void abrir(() => almacenDemo('sqlite'), 'Preparando la demostración…')} disabled={!!cargando}><Database size={15} aria-hidden /> En SQLite</button>
            </div>
          </div>
          <div className="mt-4 min-h-6" aria-live="polite">
            {cargando && <p className="flex items-center gap-2 text-sm text-slate-600"><Loader2 size={16} className="animate-spin" aria-hidden /> {cargando}</p>}
            {error && <p role="alert" className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">{error}</p>}
          </div>
          <p className="mt-6 border-t border-slate-200 pt-4 text-xs text-slate-500">Versión {VERSION}. © 2026 Ginés López Arribas</p>
        </div>
      </div>
    </main>
    </>
  );
}

// ------------------------------------------------------------------ marco: barra lateral, avisos y pantallas

// El menú va de lo de cada día a lo de coordinación; la ayuda y los ajustes, aparte.
const PANTALLAS = [
  { id: 'hoy', label: 'Mi día', icono: Sun, grupo: 0 },
  { id: 'alumnado', label: 'Alumnado', icono: GraduationCap, grupo: 0 },
  { id: 'empresas', label: 'Empresas', icono: Building2, grupo: 0 },
  { id: 'panel', label: 'Panel del centro', icono: LayoutDashboard, grupo: 1 },
  { id: 'reparto', label: 'Reparto de tutorías', icono: Scale, grupo: 1 },
  { id: 'listados', label: 'Listados', icono: Printer, grupo: 1 },
  { id: 'sao', label: 'Cómo se hace en SAO', icono: BookOpen, grupo: 2 },
  { id: 'ajustes', label: 'Ajustes', icono: Settings, grupo: 2 },
] as const;
const GRUPOS_MENU = ['Tu trabajo', 'Coordinación', 'Ayuda'];
export type IdPantalla = (typeof PANTALLAS)[number]['id'] | 'novedades';

export function ir(p: IdPantalla, param?: string) { location.hash = `#/${p}${param ? '/' + encodeURIComponent(param) : ''}`; }
function useRuta(): [IdPantalla, string | null] {
  const leer = (): [IdPantalla, string | null] => {
    const [, p, x] = location.hash.split('/');
    // sin pantalla en la dirección: «Mi día» si el profesor ya ha dicho quién es; si no, el panel del centro
    return [(PANTALLAS.some((s) => s.id === p) || p === 'novedades' ? p : leerPreferencias().yo ? 'hoy' : 'panel') as IdPantalla, x ? decodeURIComponent(x) : null];
  };
  const [r, setR] = useState(leer);
  useEffect(() => { const f = () => setR(leer()); window.addEventListener('hashchange', f); return () => window.removeEventListener('hashchange', f); }, []);
  return r;
}

function Marco({ onCerrar, onAbrir }: { onCerrar: () => void; onAbrir: (a: Almacen) => void }) {
  const [pantalla, param] = useRuta();
  const { almacen, datos } = useApp();
  const { empresas } = useDerivados();
  const [buscar, setBuscar] = useState(false);
  const urgentes = useMemo(() => todosLosAvisos(datos).filter((a) => a.nivel === 'urgente').length, [datos]);
  const insignias: Partial<Record<IdPantalla, ReactNode>> = {
    panel: <Insignia n={urgentes} tono="peligro" etiqueta="avisos urgentes" />,
    empresas: <Insignia n={empresas.filter((e) => e.hablar).length} tono="aviso" etiqueta="empresas con las que hablar" />,
    alumnado: <Insignia n={datos.alumnos.filter((a) => !a.empresa).length} etiqueta="sin empresa" />,
  };
  // Ctrl+K o «/» abren la búsqueda desde cualquier pantalla
  useEffect(() => {
    const f = (e: KeyboardEvent) => {
      const escribiendo = /^(INPUT|TEXTAREA|SELECT)$/.test((e.target as HTMLElement)?.tagName ?? '');
      if ((e.key.toLowerCase() === 'k' && (e.ctrlKey || e.metaKey)) || (e.key === '/' && !escribiendo)) { e.preventDefault(); setBuscar(true); }
    };
    window.addEventListener('keydown', f);
    return () => window.removeEventListener('keydown', f);
  }, []);
  let contenido: ReactNode;
  switch (pantalla) {
    case 'empresas': contenido = <Empresas abrir={param} />; break;
    case 'alumnado': contenido = <Alumnado abrir={param} />; break;
    case 'reparto': contenido = <Reparto />; break;
    case 'ajustes': contenido = <Ajustes onCerrar={onCerrar} onAbrir={onAbrir} />; break;
    case 'hoy': contenido = <MiDia />; break;
    case 'listados': contenido = <Listados />; break;
    case 'sao': contenido = <GuiaSao />; break;
    case 'novedades': contenido = <Novedades elegida={param} />; break;
    default: contenido = <Panel />;
  }
  const IconoFichero = datos.formato === 'sqlite' ? Database : FileSpreadsheet;
  return (
    <div className="flex min-h-screen flex-col md:flex-row">
      <nav aria-label="Secciones" className="pizarra flex shrink-0 flex-col md:sticky md:top-0 md:h-screen md:w-60">
        <div className="flex items-center gap-2.5 px-4 py-4">
          <span className="flex size-8 items-center justify-center rounded-lg bg-blue-600 text-white"><GraduationCap size={18} aria-hidden /></span>
          <div className="leading-tight"><div className="font-bold text-white">App FCT</div><div className="seccion text-xs">Curso {datos.cursoEscolar}</div></div>
        </div>
        <div className="px-2 pb-2">
          <button className="buscar flex w-full items-center gap-2 rounded-md px-3 py-2 text-sm" onClick={() => setBuscar(true)} aria-keyshortcuts="Control+K">
            <Search size={16} aria-hidden /> <span className="flex-1 text-left">Buscar</span><kbd className="hidden rounded border border-white/15 px-1.5 text-[11px] md:inline">Ctrl K</kbd>
          </button>
        </div>
        <div className="flex gap-1 overflow-x-auto px-2 pb-2 md:flex-col md:gap-4 md:overflow-visible">
          {GRUPOS_MENU.map((g, i) => (
            <div key={g} className="contents md:block">
              <h2 className="seccion hidden px-3 pb-1 text-xs font-semibold md:block">{g}</h2>
              <ul className="contents md:flex md:flex-col md:gap-1">
                {PANTALLAS.filter((x) => x.grupo === i).map(({ id, label, icono: I }) => (
                  <li key={id}>
                    <a href={`#/${id}`} aria-current={pantalla === id ? 'page' : undefined}
                      className={`nav-item flex items-center gap-2.5 whitespace-nowrap rounded-md px-3 py-2 text-sm font-semibold ${pantalla === id ? 'activo' : ''}`}>
                      <I size={17} aria-hidden /> {label}{insignias[id]}
                    </a>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <div className="mt-auto hidden space-y-2 px-4 py-4 text-xs md:block">
          <div className="seccion truncate" title={almacen.ruta ?? almacen.nombre}><IconoFichero size={13} className="mr-1 inline" aria-hidden />{almacen.nombre}</div>
          <EstadoGuardado />
          <Actualizaciones />
          <a href="#/novedades" className="seccion block underline-offset-2 hover:text-white hover:underline" aria-current={pantalla === 'novedades' ? 'page' : undefined}>Versión {VERSION}: ver novedades</a>
        </div>
      </nav>
      {buscar && <Buscador onClose={() => setBuscar(false)} />}
      <Guia />
      <div className="min-w-0 flex-1">
        <Avisos />
        <main className="mx-auto w-full max-w-[1500px] px-4 py-6 md:px-8"><Suspense fallback={<Loading />}>{contenido}</Suspense></main>
      </div>
    </div>
  );
}

function EstadoGuardado() {
  const { guardado, reintentar } = useApp();
  const [, tic] = useState(0);
  useEffect(() => { const t = setInterval(() => tic((n) => n + 1), 15_000); return () => clearInterval(t); }, []);
  if (guardado.fase === 'guardando' || guardado.fase === 'pendiente')
    return <div className="flex items-center gap-1.5 text-amber-200" role="status"><Loader2 size={13} className="animate-spin" aria-hidden /> Guardando…</div>;
  if (guardado.fase === 'error')
    return <div className="text-red-300" role="alert"><CircleAlert size={13} className="mr-1 inline" aria-hidden />Sin guardar. <button className="underline" onClick={reintentar}>Reintentar</button></div>;
  const s = Math.round((Date.now() - guardado.cuando) / 1000);
  return <div className="flex items-center gap-1.5 text-emerald-300" role="status"><CheckCircle2 size={13} aria-hidden /> Guardado {s < 60 ? 'hace un momento' : `hace ${Math.round(s / 60)} min`}</div>;
}

/** Franja superior: errores al guardar, quién tiene el Excel abierto, copias en conflicto y avisos de sincronización. */
function Avisos() {
  const { guardado, fichero, aviso, cerrarAviso, reintentar, recargar, almacen } = useApp();
  useEffect(() => { if (aviso) { const t = setTimeout(cerrarAviso, 8000); return () => clearTimeout(t); } }, [aviso, cerrarAviso]);
  return (
    <div className="sticky top-0 z-30 space-y-px" aria-live="polite">
      <AvisoVersion ocupado={guardado.fase !== 'guardado'} demo={almacen.tipo === 'demo'} onVerNovedades={() => ir('novedades')} />
      {guardado.fase === 'error' && (
        <Franja tono="peligro">
          <span><strong>No se ha guardado.</strong> {guardado.mensaje} Tus cambios siguen aquí y se guardarán al reintentar.</span>
          <button className="btn btn-sm" onClick={reintentar}><RefreshCw size={14} aria-hidden /> Reintentar</button>
        </Franja>
      )}
      {fichero.abiertoPor && (
        <Franja tono="aviso"><span><strong>{fichero.abiertoPor}</strong> tiene el Excel abierto. Puedes seguir trabajando: si guardáis a la vez, la app une los cambios al volver a leerlo.</span></Franja>
      )}
      {fichero.copiasConflicto.length > 0 && (
        <Franja tono="aviso"><span><AlertTriangle size={15} className="mr-1 inline" aria-hidden />OneDrive ha creado una copia en conflicto: <strong>{fichero.copiasConflicto.join(', ')}</strong>. Revisa qué cambios tiene y bórrala cuando estén en el Excel principal.</span></Franja>
      )}
      {almacen.tipo === 'demo' && <Franja tono="info"><span>Estás viendo <strong>datos inventados</strong>. Los cambios no se guardan en ningún fichero.</span></Franja>}
      {aviso && (
        <Franja tono="info">
          <span>{aviso}</span>
          <span className="flex gap-1"><button className="btn btn-sm" onClick={() => void recargar()}>Recargar</button><button className="btn btn-ghost btn-sm" onClick={cerrarAviso} aria-label="Cerrar aviso"><X size={14} /></button></span>
        </Franja>
      )}
    </div>
  );
}

function Franja({ tono, children }: { tono: 'peligro' | 'aviso' | 'info'; children: ReactNode }) {
  const c = tono === 'peligro' ? 'border-red-200 bg-red-50 text-red-800' : tono === 'aviso' ? 'border-amber-200 bg-amber-50 text-amber-900' : 'border-blue-200 bg-blue-50 text-blue-900';
  return <div className={`flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm md:px-8 ${c}`}>{children}</div>;
}
