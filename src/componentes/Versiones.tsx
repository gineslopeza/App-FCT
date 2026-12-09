import { useEffect, useRef, useState } from 'react';
import { RefreshCw, Sparkles, X } from 'lucide-react';
import changelog from '../../CHANGELOG.md?raw';
import { enEscritorio } from '../datos/almacen';
import { compararVersiones, leerChangelog } from '../datos/novedades';

export const VERSION = __APP_VERSION__;
/** Todas las versiones, de la más nueva a la más antigua (más «Sin publicar» si tiene cambios). */
export const NOVEDADES = leerChangelog(changelog);

const VISTA = 'app-fct:version-vista';
const leer = (k: string) => { try { return localStorage.getItem(k); } catch { return null; } };
const guardar = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* sin almacenamiento */ } };

/** Última versión cuyas novedades ha visto este equipo. La primera vez se toma la actual (no hay nada que contar). */
export function versionVista(): string {
  const v = leer(VISTA);
  if (!v) { guardar(VISTA, VERSION); return VERSION; }
  return v;
}
export function marcarNovedadesVistas() { guardar(VISTA, VERSION); window.dispatchEvent(new Event('app-fct:vista')); }

/**
 * Versión publicada en la web (GitHub Pages). Cada publicación deja un version.json con su identificador;
 * si no coincide con el de esta pestaña, hay una versión nueva. Se mira al volver a la pestaña y cada 5 minutos.
 * En la app de escritorio no se usa: allí se actualiza con el instalador firmado.
 */
export function useVersionPublicada(): { version: string; build: string } | null {
  const [nueva, setNueva] = useState<{ version: string; build: string } | null>(null);
  useEffect(() => {
    if (enEscritorio() || import.meta.env.DEV) return;
    let vivo = true;
    const mirar = async () => {
      try {
        const r = await fetch(`./version.json?t=${Date.now()}`, { cache: 'no-store' });
        if (!r.ok) return;
        const j = (await r.json()) as { version?: string; build?: string };
        if (vivo && j.build && j.version && j.build !== __APP_BUILD__) setNueva({ version: j.version, build: j.build });
      } catch { /* sin conexión: se vuelve a mirar más tarde */ }
    };
    void mirar();
    const t = setInterval(() => void mirar(), 5 * 60_000);
    const vis = () => { if (document.visibilityState === 'visible') void mirar(); };
    document.addEventListener('visibilitychange', vis);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', vis); };
  }, []);
  return nueva;
}

/** Recarga pidiendo la página nueva al servidor (GitHub Pages guarda la anterior en caché unos minutos). */
export async function recargarVersionNueva() {
  try { await fetch(location.href.split('#')[0], { cache: 'reload' }); } catch { /* se recarga igual */ }
  location.reload();
}

const escribiendo = () => {
  const a = document.activeElement as HTMLElement | null;
  if (!a) return false;
  return a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable || (a.tagName === 'INPUT' && !['checkbox', 'radio', 'button'].includes((a as HTMLInputElement).type));
};

const FRANJA = 'flex flex-wrap items-center justify-between gap-2 border-b px-4 py-2 text-sm md:px-8';

/**
 * Avisos de versión, arriba de todo:
 * - en la web, si se ha publicado una versión nueva, la pestaña se recarga sola a los 10 segundos, salvo si se está
 *   escribiendo, hay una ventana abierta o queda algo por guardar (entonces, con el botón);
 * - después de actualizar, una vez: «Actualizada a la versión X» con enlace a las novedades.
 */
export function AvisoVersion({ ocupado = false, demo = false, onVerNovedades }: { ocupado?: boolean; demo?: boolean; onVerNovedades?: () => void }) {
  const nueva = useVersionPublicada();
  const [cuenta, setCuenta] = useState<number | null>(null);
  const ocupadoRef = useRef(ocupado);
  ocupadoRef.current = ocupado;
  const [vista, setVista] = useState(versionVista);
  useEffect(() => { const f = () => setVista(versionVista()); window.addEventListener('app-fct:vista', f); return () => window.removeEventListener('app-fct:vista', f); }, []);

  useEffect(() => {
    if (!nueva || demo) return;
    let n = 10;
    setCuenta(n);
    const t = setInterval(() => {
      if (ocupadoRef.current || escribiendo() || document.querySelector('[role="dialog"]')) { n = 10; setCuenta(null); return; }
      n -= 1; setCuenta(n);
      if (n <= 0) { clearInterval(t); void recargarVersionNueva(); }
    }, 1000);
    return () => clearInterval(t);
  }, [nueva, demo]);

  if (nueva) return (
    <div className={`${FRANJA} border-blue-200 bg-blue-50 text-blue-900`} role="status">
      <span className="flex items-center gap-2"><RefreshCw size={15} aria-hidden />
        <span>Hay una versión nueva de App FCT{compararVersiones(nueva.version, VERSION) > 0 ? ` (${nueva.version})` : ''}.{' '}
          {demo ? 'Recarga para usarla; los cambios de la demostración se pierden.' : cuenta !== null && cuenta > 0 ? `La pantalla se recarga sola en ${cuenta} s.` : 'Se recargará cuando termines lo que estás haciendo.'}</span>
      </span>
      <button className="btn btn-sm btn-primary" onClick={() => void recargarVersionNueva()}>Recargar ahora</button>
    </div>
  );
  if (onVerNovedades && compararVersiones(VERSION, vista) > 0) return (
    <div className={`${FRANJA} border-emerald-200 bg-emerald-50 text-emerald-900`} role="status">
      <span className="flex items-center gap-2"><Sparkles size={15} aria-hidden /><span>App FCT se ha actualizado a la versión <strong>{VERSION}</strong>.</span></span>
      <span className="flex gap-1">
        <button className="btn btn-sm" onClick={() => { marcarNovedadesVistas(); onVerNovedades(); }}>Ver qué ha cambiado</button>
        <button className="btn btn-ghost btn-sm" onClick={marcarNovedadesVistas} aria-label="Cerrar aviso"><X size={14} /></button>
      </span>
    </div>
  );
  return null;
}
