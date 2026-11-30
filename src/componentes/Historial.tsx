import { useState } from 'react';
import { useApp } from '../datos/estado';
import { cuando, historialDe } from '../datos/historial';
import type { Registro } from '../datos/modelo';

/** Quién cambió qué y cuándo, para un alumno o una empresa. Lo escribe la app al guardar cada cambio. */
export function Historial({ tipo, clave }: { tipo: Registro['tipo']; clave: string }) {
  const { datos } = useApp();
  const [todo, setTodo] = useState(false);
  const lineas = historialDe(datos, tipo, clave);
  if (!lineas.length) return <p className="muted">Todavía no hay cambios hechos desde la app. Cada cambio queda apuntado aquí con la fecha y quién lo hizo.</p>;
  return (
    <>
      <ol className="space-y-1.5 text-sm">
        {(todo ? lineas : lineas.slice(0, 8)).map((r, i) => (
          <li key={i} className="grid grid-cols-[7.5rem_1fr] gap-2">
            <time className="text-xs leading-5 text-slate-600 tabular-nums" dateTime={r.fecha.replace(' ', 'T')}>{cuando(r.fecha)}</time>
            <span className="text-slate-800">{r.texto}<span className="text-slate-600">{r.quien ? `, ${r.quien}` : ', sin nombre'}</span></span>
          </li>
        ))}
      </ol>
      {lineas.length > 8 && <button className="btn btn-ghost btn-sm mt-2" onClick={() => setTodo(!todo)}>{todo ? 'Ver menos' : `Ver los ${lineas.length} cambios`}</button>}
    </>
  );
}
