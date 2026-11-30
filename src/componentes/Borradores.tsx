import { useId, useState } from 'react';
import { Copy, Mail, Printer } from 'lucide-react';
import { enlaceCorreo, type Borrador } from '../datos/plantillas';
import { Field, Modal } from './ui';
import { useNotificar } from './Notas';
import { useImprimir } from './Imprimir';

/** Cartas y correos ya rellenados para revisar. Nada se envía solo: se abre el correo, se copia o se imprime. */
export function Borradores({ titulo, borradores, onClose }: { titulo: string; borradores: Borrador[]; onClose: () => void }) {
  const [sel, setSel] = useState(0);
  const [editado, setEditado] = useState<Record<string, Partial<Borrador>>>({});
  const b = { ...borradores[sel], ...editado[borradores[sel].id] };
  const poner = (campo: keyof Borrador, v: string) => setEditado((x) => ({ ...x, [b.id]: { ...x[b.id], [campo]: v } }));
  const notificar = useNotificar();
  const [zona, imprimir] = useImprimir();
  const id = useId();

  const copiar = async () => {
    try { await navigator.clipboard.writeText(`${b.asunto}\n\n${b.cuerpo}`); notificar('Texto copiado. Pégalo en tu correo o en un documento.'); }
    catch { notificar('No se ha podido copiar. Selecciona el texto y cópialo con Ctrl+C.'); }
  };

  return (
    <Modal title={titulo} onClose={onClose} wide>
      {zona}
      <p className="muted mb-3">Revisa el texto y cámbialo si hace falta. La app no envía nada: «Abrir en el correo» prepara un mensaje nuevo en tu programa de correo para que lo envíes tú.</p>
      {borradores.length > 1 && (
        <div className="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Qué quieres enviar">
          {borradores.map((x, i) => (
            <button key={x.id} role="radio" aria-checked={i === sel} onClick={() => setSel(i)}
              className={`chip px-3 py-1 text-sm ${i === sel ? 'border-blue-600 bg-blue-50 text-blue-800' : 'hover:border-slate-300'}`}>{x.titulo}</button>
          ))}
        </div>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Para"><input className="input" type="email" value={b.para} onChange={(e) => poner('para', e.target.value)} placeholder="correo@ejemplo.com" /></Field>
        <Field label="Asunto"><input className="input" value={b.asunto} onChange={(e) => poner('asunto', e.target.value)} /></Field>
      </div>
      <label className="label mt-3" htmlFor={`${id}-cuerpo`}>Texto</label>
      <textarea id={`${id}-cuerpo`} className="input min-h-72 font-[inherit] leading-relaxed" value={b.cuerpo} onChange={(e) => poner('cuerpo', e.target.value)} />
      {!b.para && <p className="mt-2 text-sm text-slate-600">No hay correo guardado. Escríbelo arriba o copia el texto.</p>}
      <div className="mt-4 flex flex-wrap justify-end gap-2">
        <button className="btn" onClick={() => imprimir(<article className="carta"><p className="carta-asunto">{b.asunto}</p>{b.cuerpo.split('\n\n').map((p, i) => <p key={i}>{p}</p>)}</article>)}><Printer size={16} aria-hidden /> Imprimir o guardar en PDF</button>
        <button className="btn" onClick={() => void copiar()}><Copy size={16} aria-hidden /> Copiar el texto</button>
        <a className="btn btn-primary" href={enlaceCorreo(b)} aria-disabled={!b.para || undefined}><Mail size={16} aria-hidden /> Abrir en el correo</a>
      </div>
    </Modal>
  );
}
