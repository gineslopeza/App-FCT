import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Datos, Operacion } from './modelo';
import { abrirDocumentoYa, type Documento } from './documento';
import { registrosDe } from './historial';
import { FicheroCambiado, mismaVersion, type Almacen, type EstadoFichero, type Version } from './almacen';

/**
 * Estado compartido de la app y sincronización con el fichero (Excel compartido o base de datos SQLite).
 *
 * - Cada cambio se ve al instante (se aplica a la copia en memoria) y se guarda en el Excel a los pocos
 *   milisegundos, junto con los que lleguen mientras tanto.
 * - Antes de guardar se comprueba si el fichero ha cambiado (otro profesor, OneDrive). Si ha cambiado,
 *   se relee y los cambios se vuelven a aplicar sobre la versión nueva, buscando cada alumno o empresa por su clave.
 * - Cada 10 s se mira si hay una versión nueva y, si no hay nada pendiente, se recarga sola.
 */

export type EstadoGuardado =
  | { fase: 'guardado'; cuando: number }
  | { fase: 'pendiente' }
  | { fase: 'guardando' }
  | { fase: 'error'; mensaje: string };

type Ctx = {
  almacen: Almacen;
  datos: Datos;
  guardado: EstadoGuardado;
  fichero: EstadoFichero;
  aviso: string | null;
  cerrarAviso: () => void;
  cambiar: (ops: Operacion | Operacion[]) => void;
  recargar: () => Promise<void>;
  reintentar: () => void;
};

const Contexto = createContext<Ctx | null>(null);
export const useApp = () => { const c = useContext(Contexto); if (!c) throw new Error('Sin datos'); return c; };

const ESPERA_GUARDADO = 600;
const CADA_CUANTO_MIRAR = 10_000;

export function ProveedorDatos({ almacen, inicial, children }: { almacen: Almacen; inicial: { documento: Documento; version: Version }; children: ReactNode }) {
  const base = useRef(inicial);                     // lo último leído o guardado en el fichero
  const pendientes = useRef<Operacion[]>([]);
  const ocupado = useRef(false);
  const temporizador = useRef<ReturnType<typeof setTimeout>>(undefined);
  const [datos, setDatos] = useState<Datos>(() => inicial.documento.datos);
  const [guardado, setGuardado] = useState<EstadoGuardado>({ fase: 'guardado', cuando: Date.now() });
  const [fichero, setFichero] = useState<EstadoFichero>({ abiertoPor: null, copiasConflicto: [] });
  const [aviso, setAviso] = useState<string | null>(null);

  /** Vista = fichero + cambios pendientes (para que la pantalla responda al momento). */
  const recalcularVista = useCallback(() => {
    const { documento } = base.current;
    setDatos(pendientes.current.length ? documento.aplicar(pendientes.current).documento.datos : documento.datos);
  }, []);

  const guardar = useCallback(async () => {
    if (ocupado.current || !pendientes.current.length) return;
    ocupado.current = true;
    const ops = pendientes.current;
    pendientes.current = [];
    setGuardado({ fase: 'guardando' });
    try {
      for (let intento = 0; ; intento++) {
        let { documento, version } = base.current;
        const actual = await almacen.version();
        let releido = false;
        if (!mismaVersion(actual, version)) {
          const r = await almacen.leer();
          documento = abrirDocumentoYa(r.bytes); version = r.version; base.current = { documento, version }; releido = true;
        }
        const res = documento.aplicar(ops);
        if (res.conflictos.length) setAviso(`No se ha podido guardar todo: ${res.conflictos.join(' ')}`);
        else if (releido) setAviso('Otro profesor había guardado cambios: se han unido con los tuyos.');
        if (!res.bytes) break;
        try {
          const v = await almacen.escribir(res.bytes, version);
          base.current = { documento: res.documento, version: v };
          break;
        } catch (e) {
          if (e instanceof FicheroCambiado && intento < 3) continue; // alguien ha guardado justo ahora: otra vuelta
          throw e;
        }
      }
      setGuardado(pendientes.current.length ? { fase: 'pendiente' } : { fase: 'guardado', cuando: Date.now() });
    } catch (e) {
      pendientes.current = [...ops, ...pendientes.current]; // no se pierde nada: se reintenta
      setGuardado({ fase: 'error', mensaje: (e as Error).message });
    } finally {
      ocupado.current = false;
      recalcularVista();
      if (pendientes.current.length) programar();
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [almacen, recalcularVista]);

  const programar = useCallback(() => {
    clearTimeout(temporizador.current);
    temporizador.current = setTimeout(() => { void guardar(); }, ESPERA_GUARDADO);
  }, [guardar]);

  const cambiar = useCallback((o: Operacion | Operacion[]) => {
    const ops = Array.isArray(o) ? o : [o];
    // cada cambio deja su línea en el historial del fichero (quién, cuándo y qué)
    pendientes.current.push(...ops, ...registrosDe(ops, base.current.documento.datos, leerPreferencias().yo));
    setGuardado({ fase: 'pendiente' });
    try { recalcularVista(); } catch (e) { setAviso((e as Error).message); }
    programar();
  }, [programar, recalcularVista]);

  const recargar = useCallback(async () => {
    const r = await almacen.leer();
    base.current = { documento: abrirDocumentoYa(r.bytes), version: r.version };
    recalcularVista();
  }, [almacen, recalcularVista]);

  // Vigilar cambios de otros profesores y el estado del fichero (abierto por alguien, copias en conflicto)
  useEffect(() => {
    let vivo = true;
    const mirar = async () => {
      try {
        setFichero(await almacen.estado());
        if (ocupado.current || pendientes.current.length) return;
        const v = await almacen.version();
        if (!mismaVersion(v, base.current.version)) {
          await recargar();
          if (vivo) setAviso('Otro profesor ha guardado cambios: datos actualizados.');
        }
      } catch { /* sin conexión con el fichero: se reintenta en la siguiente vuelta */ }
    };
    void mirar();
    const t = setInterval(mirar, CADA_CUANTO_MIRAR);
    const alVolver = () => { if (document.visibilityState === 'visible') void mirar(); };
    document.addEventListener('visibilitychange', alVolver);
    return () => { vivo = false; clearInterval(t); document.removeEventListener('visibilitychange', alVolver); };
  }, [almacen, recargar]);

  // Avisar antes de cerrar con cambios sin guardar
  useEffect(() => {
    const f = (e: BeforeUnloadEvent) => { if (pendientes.current.length || ocupado.current) { e.preventDefault(); } };
    window.addEventListener('beforeunload', f);
    return () => window.removeEventListener('beforeunload', f);
  }, []);

  const valor = useMemo<Ctx>(() => ({
    almacen, datos, guardado, fichero, aviso, cerrarAviso: () => setAviso(null), cambiar, recargar,
    reintentar: () => { void guardar(); },
  }), [almacen, datos, guardado, fichero, aviso, cambiar, recargar, guardar]);
  return <Contexto.Provider value={valor}>{children}</Contexto.Provider>;
}

// ------------------------------------------------------------------ preferencias del profesor (en este equipo)

const PREF = 'app-fct:preferencias';
export type Preferencias = { yo: string | null; tema: 'claro' | 'oscuro' | 'sistema' };
export function leerPreferencias(): Preferencias {
  try { return { yo: null, tema: 'sistema', ...JSON.parse(localStorage.getItem(PREF) ?? '{}') }; } catch { return { yo: null, tema: 'sistema' }; }
}
export function guardarPreferencias(p: Partial<Preferencias>) {
  const n = { ...leerPreferencias(), ...p };
  try { localStorage.setItem(PREF, JSON.stringify(n)); } catch { /* sin almacenamiento */ }
  window.dispatchEvent(new Event('app-fct:preferencias'));
  return n;
}
export function usePreferencias(): [Preferencias, (p: Partial<Preferencias>) => void] {
  const [p, setP] = useState(leerPreferencias);
  useEffect(() => { const f = () => setP(leerPreferencias()); window.addEventListener('app-fct:preferencias', f); return () => window.removeEventListener('app-fct:preferencias', f); }, []);
  return [p, (x) => setP(guardarPreferencias(x))];
}
