import { Check } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { opAlumno } from '../datos/derivados';
import { progreso } from '../datos/avisos';
import { nombreCompleto, type Alumno, type Paso } from '../datos/modelo';
import { useNotificar } from './Notas';
import { Field } from './ui';

/** Marca como hecho el siguiente paso de un alumno, con «Deshacer». */
export function useMarcarSiguiente() {
  const { cambiar } = useApp();
  const notificar = useNotificar();
  return (a: Alumno) => {
    const p = progreso(a).siguiente;
    if (!p || !a.cols['p:' + p.clave]) return;
    cambiar(opAlumno(a, 'p:' + p.clave, true));
    notificar(`Hecho: ${p.label}, de ${nombreCompleto(a)}`, () => cambiar(opAlumno(a, 'p:' + p.clave, false)));
  };
}

/** El siguiente paso, listo para marcarlo con un clic. */
export function BotonSiguiente({ a, paso, onMarcar, ancho = 'max-w-52' }: { a: Alumno; paso: Paso; onMarcar: (a: Alumno) => void; ancho?: string }) {
  return (
    <button className={`group flex ${ancho} items-center gap-1.5 rounded-md border border-dashed border-slate-300 px-2 py-1 text-left text-xs text-slate-700 hover:border-blue-600 hover:bg-blue-50 hover:text-blue-800`}
      onClick={() => onMarcar(a)} disabled={!a.cols['p:' + paso.clave]} aria-label={`Marcar como hecho: ${paso.label}, de ${nombreCompleto(a)}`} title={paso.ayuda}>
      <span className="flex size-4 shrink-0 items-center justify-center rounded border border-slate-400 group-hover:border-blue-600"><Check size={11} className="opacity-0 group-hover:opacity-100" aria-hidden /></span>
      <span className="truncate">{paso.label}</span>
    </button>
  );
}

/** Elegir quién eres en este equipo: ordena «Mi día» y firma los contactos y el historial. */
export function QuienEres({ profesores, compacto }: { profesores: string[]; compacto?: boolean }) {
  const [prefs, setPrefs] = usePreferencias();
  return (
    <Field label={compacto ? 'Soy' : 'Tu nombre en el reparto de tutorías'} className={compacto ? 'w-48' : 'w-full max-w-xs'}>
      <select className="input" value={prefs.yo ?? ''} onChange={(e) => setPrefs({ yo: e.target.value || null })}>
        <option value="">Elige tu nombre</option>{profesores.map((p) => <option key={p}>{p}</option>)}
      </select>
    </Field>
  );
}
