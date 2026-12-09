import { useEffect, useState } from 'react';
import { CalendarClock, FileSpreadsheet, Sun } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { useDerivados } from '../datos/derivados';
import { Modal } from './ui';
import { QuienEres } from './Tramite';

/**
 * Guía de la primera vez: tres pantallas cortas (quién eres, la regla de los 10 días, dónde se guarda).
 * Sale una vez en cada equipo; se puede volver a ver desde Ajustes.
 */
const VISTA = 'app-fct:guia-vista';
export const verGuiaOtraVez = () => window.dispatchEvent(new Event('app-fct:guia'));

export function Guia() {
  const [abierta, setAbierta] = useState(() => { try { return !localStorage.getItem(VISTA); } catch { return false; } });
  const [paso, setPaso] = useState(0);
  const { almacen, datos } = useApp();
  const { profesores } = useDerivados();
  const [prefs] = usePreferencias();
  useEffect(() => { const f = () => { setPaso(0); setAbierta(true); }; window.addEventListener('app-fct:guia', f); return () => window.removeEventListener('app-fct:guia', f); }, []);
  if (!abierta) return null;
  const cerrar = () => { try { localStorage.setItem(VISTA, '1'); } catch { /* sin almacenamiento */ } setAbierta(false); if (prefs.yo) location.hash = '#/hoy'; };

  const pasos = [
    {
      icono: Sun, titulo: 'Empieza por «Mi día»',
      cuerpo: <>
        <p>En <strong>Mi día</strong> ves solo lo tuyo: tu alumnado, el paso que le toca a cada uno y las empresas que llevas. Lo urgente sale arriba.</p>
        <p>Para eso, dinos quién eres. Se recuerda en este equipo y firma tus cambios en el historial.</p>
        {profesores.length > 0 && <div className="pt-1"><QuienEres profesores={profesores} /></div>}
      </>,
    },
    {
      icono: CalendarClock, titulo: 'La regla de los 10 días',
      cuerpo: <>
        <p>La FE tiene que estar <strong>confirmada en SAO por las cuatro partes</strong> (tú, Dirección, el alumno y la empresa) al menos 10 días naturales antes de empezar. Si no, SAO la bloquea y no hay alta en la Seguridad Social.</p>
        <p>La app calcula ese día para cada alumno y te avisa con tiempo. En el <strong>Panel del centro</strong> está el calendario de todos los grupos; en la ficha de cada alumno, sus 16 pasos con una explicación de cada uno.</p>
        <p>Si no recuerdas cómo se hace algo en SAO, abre <strong>Cómo se hace en SAO</strong> en el menú: están todos los pasos en orden y quién hace cada uno.</p>
      </>,
    },
    {
      icono: FileSpreadsheet, titulo: 'Se guarda solo',
      cuerpo: <>
        <p>Cada cambio se guarda al momento en <strong>{almacen.nombre}</strong>{datos.formato === 'excel' ? ', el Excel compartido' : ''}. Si otro profesor guarda a la vez, la app une los cambios.</p>
        <p>Cada cambio queda en el <strong>historial</strong> de la ficha con la fecha y quién lo hizo, y casi todo se puede deshacer en el aviso que sale abajo.</p>
        <p>¿Dudas? Busca a cualquier alumno o empresa con <kbd className="rounded border border-slate-300 px-1 text-xs">Ctrl K</kbd>. Esta guía se vuelve a abrir desde Ajustes.</p>
      </>,
    },
  ];
  const p = pasos[paso];
  const I = p.icono;
  const ultimo = paso === pasos.length - 1;
  return (
    <Modal title="Cómo funciona App FCT" onClose={cerrar}>
      <div className="flex items-start gap-3">
        <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-blue-50 text-blue-700"><I size={20} aria-hidden /></span>
        <div className="min-w-0 flex-1">
          <p className="text-xs text-slate-600">Paso {paso + 1} de {pasos.length}</p>
          <h3 className="mb-2 text-lg font-bold text-slate-900">{p.titulo}</h3>
          <div className="space-y-2 text-[15px] leading-relaxed text-slate-700">{p.cuerpo}</div>
        </div>
      </div>
      <div className="mt-6 flex items-center justify-between gap-2">
        <button className="btn btn-ghost" onClick={cerrar}>Saltar la guía</button>
        <div className="flex gap-2">
          {paso > 0 && <button className="btn" onClick={() => setPaso(paso - 1)}>Anterior</button>}
          <button className="btn btn-primary" onClick={() => (ultimo ? cerrar() : setPaso(paso + 1))}>{ultimo ? 'Empezar' : 'Siguiente'}</button>
        </div>
      </div>
    </Modal>
  );
}
