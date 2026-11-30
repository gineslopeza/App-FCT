import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react';
import { CheckCircle2, Undo2, X } from 'lucide-react';

/**
 * Confirmaciones breves de lo que se acaba de hacer, con «Deshacer» cuando se puede.
 * Aparecen abajo, donde no tapan la tabla, se anuncian al lector de pantalla y se van solas a los 6 s
 * (o se quedan mientras el ratón o el foco están encima).
 */
type Nota = { id: number; texto: string; deshacer?: () => void };
type Ctx = (texto: string, deshacer?: () => void) => void;
const Contexto = createContext<Ctx>(() => {});
export const useNotificar = () => useContext(Contexto);

const DURACION = 6000;

export function ProveedorNotas({ children }: { children: ReactNode }) {
  const [notas, setNotas] = useState<Nota[]>([]);
  const sig = useRef(1);
  const notificar = useCallback<Ctx>((texto, deshacer) => {
    const id = sig.current++;
    setNotas((n) => [...n.slice(-2), { id, texto, deshacer }]);
  }, []);
  const quitar = (id: number) => setNotas((n) => n.filter((x) => x.id !== id));
  return (
    <Contexto.Provider value={notificar}>
      {children}
      <div className="pointer-events-none fixed inset-x-0 bottom-4 z-[60] flex flex-col items-center gap-2 px-4" role="status" aria-live="polite">
        {notas.map((n) => <NotaVista key={n.id} n={n} onQuitar={() => quitar(n.id)} />)}
      </div>
    </Contexto.Provider>
  );
}

function NotaVista({ n, onQuitar }: { n: Nota; onQuitar: () => void }) {
  const [pausa, setPausa] = useState(false);
  const quitar = useRef(onQuitar);
  quitar.current = onQuitar;
  useEffect(() => { if (pausa) return; const t = setTimeout(() => quitar.current(), DURACION); return () => clearTimeout(t); }, [pausa]);
  return (
    <div className="nota pointer-events-auto flex max-w-lg items-center gap-3 rounded-xl py-2.5 pr-2 pl-4 text-sm shadow-lg"
      onMouseEnter={() => setPausa(true)} onMouseLeave={() => setPausa(false)} onFocus={() => setPausa(true)} onBlur={() => setPausa(false)}>
      <CheckCircle2 size={17} className="nota-ok shrink-0" aria-hidden />
      <span className="flex-1">{n.texto}</span>
      {n.deshacer && (
        <button className="nota-accion flex items-center gap-1 rounded-md px-2 py-1 font-semibold" onClick={() => { n.deshacer!(); onQuitar(); }}>
          <Undo2 size={15} aria-hidden /> Deshacer
        </button>
      )}
      <button className="nota-cerrar rounded-md p-1" onClick={onQuitar} aria-label="Cerrar"><X size={15} /></button>
    </div>
  );
}
