import { useId, useMemo, useState } from 'react';
import { CheckCheck, Copy, Download, Mail } from 'lucide-react';
import { useApp, usePreferencias } from '../datos/estado';
import { csvCombinar, direcciones, MARCAS, opsEnviado, plantillasMasivas, rellenar, tandasCco } from '../datos/correos';
import { firma } from '../datos/plantillas';
import { guardarFichero } from '../datos/almacen';
import { hoyISO } from '../datos/avisos';
import type { Empresa } from '../datos/modelo';
import { Field, Modal } from './ui';
import { useNotificar } from './Notas';

/**
 * Escribir a varias empresas a la vez. La app no envía nada: abre el correo con las direcciones en copia oculta,
 * copia las direcciones o descarga un CSV para la combinación de correspondencia de Word u Outlook.
 */
export function CorreoMasivo({ empresas, onClose }: { empresas: Empresa[]; onClose: () => void }) {
  const { datos, cambiar } = useApp();
  const [prefs] = usePreferencias();
  const notificar = useNotificar();
  const plantillas = useMemo(() => plantillasMasivas(datos.cursoEscolar, firma(prefs.yo)), [datos.cursoEscolar, prefs.yo]);
  const [plantilla, setPlantilla] = useState(plantillas[0].id);
  const [asunto, setAsunto] = useState(plantillas[0].asunto);
  const [cuerpo, setCuerpo] = useState(plantillas[0].cuerpo);
  const conCorreo = empresas.filter((e) => direcciones(e.email).length);
  const sinCorreo = empresas.filter((e) => !direcciones(e.email).length);
  const [quitadas, setQuitadas] = useState<Set<string>>(new Set());
  const elegidas = conCorreo.filter((e) => !quitadas.has(e.id));
  const dirs = [...new Set(elegidas.flatMap((e) => direcciones(e.email)))];
  const texto = rellenar(cuerpo, null);
  const tandas = tandasCco(dirs, rellenar(asunto, null), texto);
  const [hecho, setHecho] = useState(false);
  const id = useId();

  const elegir = (p: string) => {
    const x = plantillas.find((y) => y.id === p)!;
    setPlantilla(p); setAsunto(x.asunto); setCuerpo(x.cuerpo);
  };
  const copiar = async (t: string, ok: string) => {
    try { await navigator.clipboard.writeText(t); notificar(ok); }
    catch { notificar('No se ha podido copiar. Selecciona el texto y cópialo con Ctrl+C.'); }
  };
  const descargar = async () => {
    try {
      const ok = await guardarFichero(new TextEncoder().encode(csvCombinar(elegidas, asunto, cuerpo, datos.historico)), 'Empresas para combinar correspondencia.csv', { descripcion: 'Lista de empresas', extension: 'csv', mime: 'text/csv' });
      if (ok) notificar('Lista guardada. Úsala en Word u Outlook: Correspondencia, Seleccionar destinatarios, Usar una lista existente.');
    } catch (e) { notificar(`No se ha podido guardar: ${(e as Error).message}`); }
  };
  const marcar = () => {
    cambiar(opsEnviado(elegidas, rellenar(asunto, null), prefs.yo, hoyISO()));
    setHecho(true);
    notificar(`Apuntado el correo en ${elegidas.length} ${elegidas.length === 1 ? 'empresa' : 'empresas'}.`);
  };

  return (
    <Modal title={`Escribir a ${empresas.length} ${empresas.length === 1 ? 'empresa' : 'empresas'}`} onClose={onClose} wide>
      <p className="muted mb-4">La app no envía nada. Prepara el correo con las direcciones en copia oculta (CCO), para que ninguna empresa vea a las demás, y lo envías tú desde tu programa de correo.</p>

      <details className="mb-4 rounded-lg border border-slate-200">
        <summary className="cursor-pointer px-3 py-2 text-sm">
          <strong className="font-semibold">{elegidas.length} {elegidas.length === 1 ? 'empresa' : 'empresas'}</strong> con correo ({dirs.length} {dirs.length === 1 ? 'dirección' : 'direcciones'})
          {sinCorreo.length > 0 && <span className="text-amber-800">. {sinCorreo.length} sin correo: no se incluyen</span>}
          <span className="text-slate-500">. Ver y quitar</span>
        </summary>
        <ul className="max-h-56 overflow-y-auto border-t border-slate-200 px-3 py-2 text-sm">
          {conCorreo.map((e) => (
            <li key={e.id}><label className="flex items-center gap-2 py-0.5">
              <input type="checkbox" checked={!quitadas.has(e.id)} onChange={(ev) => setQuitadas((q) => { const n = new Set(q); if (ev.target.checked) n.delete(e.id); else n.add(e.id); return n; })} />
              <span>{e.nombre}</span><span className="text-slate-500">{direcciones(e.email).join(', ')}</span>
            </label></li>
          ))}
          {sinCorreo.map((e) => <li key={e.id} className="py-0.5 text-slate-500">{e.nombre}: sin correo</li>)}
        </ul>
      </details>

      <div className="mb-3 flex flex-wrap gap-2" role="radiogroup" aria-label="Plantilla">
        {plantillas.map((p) => (
          <button key={p.id} role="radio" aria-checked={p.id === plantilla} onClick={() => elegir(p.id)}
            className={`chip px-3 py-1 text-sm ${p.id === plantilla ? 'border-blue-600 bg-blue-50 text-blue-800' : 'hover:border-slate-300'}`}>{p.titulo}</button>
        ))}
      </div>
      <Field label="Asunto"><input className="input" value={asunto} onChange={(e) => setAsunto(e.target.value)} /></Field>
      <label className="label mt-3" htmlFor={`${id}-cuerpo`}>Texto</label>
      <textarea id={`${id}-cuerpo`} className="input min-h-64 font-[inherit] leading-relaxed" value={cuerpo} onChange={(e) => setCuerpo(e.target.value)} aria-describedby={`${id}-marcas`} />
      <p id={`${id}-marcas`} className="mt-1 text-xs text-slate-600">
        Marcas: {MARCAS.map((m, i) => <span key={m.marca}>{i > 0 && ', '}<code>{m.marca}</code> ({m.texto})</span>)}. En copia oculta el correo es el mismo para todas y quedan genéricas («Buenos días», «su empresa»); con la combinación de correspondencia, cada empresa recibe las suyas.
      </p>

      <div className="mt-5 grid gap-3 md:grid-cols-3">
        <section className="rounded-lg border border-slate-200 p-3">
          <h3 className="mb-1 text-sm font-semibold">Un correo en copia oculta</h3>
          <p className="mb-2 text-xs text-slate-600">{tandas.length > 1 ? `Van en ${tandas.length} tandas: los programas de correo no admiten más direcciones en un enlace.` : 'Se abre tu programa de correo con todo puesto.'}</p>
          <div className="flex flex-col gap-1.5">
            {tandas.map((t, i) => (
              <a key={i} className="btn btn-primary btn-sm justify-start" href={t.enlace}><Mail size={15} aria-hidden /> {tandas.length > 1 ? `Tanda ${i + 1} (${t.direcciones.length})` : 'Abrir en el correo'}</a>
            ))}
          </div>
          {tandas[0] && !tandas[0].conTexto && <p className="mt-2 text-xs text-amber-800">El texto es demasiado largo para el enlace: se abre sin él. Cópialo y pégalo.</p>}
          <button className="btn btn-sm mt-2" onClick={() => void copiar(`${rellenar(asunto, null)}\n\n${texto}`, 'Texto copiado.')}><Copy size={15} aria-hidden /> Copiar el texto</button>
        </section>
        <section className="rounded-lg border border-slate-200 p-3">
          <h3 className="mb-1 text-sm font-semibold">Pegar las direcciones</h3>
          <p className="mb-2 text-xs text-slate-600">Para pegarlas en el campo CCO de Outlook o de la web del correo, separadas por «;».</p>
          <button className="btn btn-sm" disabled={!dirs.length} onClick={() => void copiar(dirs.join('; '), `${dirs.length} direcciones copiadas. Pégalas en CCO.`)}><Copy size={15} aria-hidden /> Copiar direcciones</button>
        </section>
        <section className="rounded-lg border border-slate-200 p-3">
          <h3 className="mb-1 text-sm font-semibold">Un correo personal a cada una</h3>
          <p className="mb-2 text-xs text-slate-600">Lista para la combinación de correspondencia de Word u Outlook, con el asunto y el texto de cada empresa ya rellenados.</p>
          <button className="btn btn-sm" disabled={!elegidas.length} onClick={() => void descargar()}><Download size={15} aria-hidden /> Descargar la lista (CSV)</button>
        </section>
      </div>

      <div className="mt-5 flex flex-wrap items-center justify-end gap-3 border-t border-slate-200 pt-4">
        <p className="mr-auto max-w-md text-xs text-slate-600">Cuando lo hayas enviado, apúntalo: en cada empresa queda el contacto con la fecha y el asunto, y las que estaban en «Contactar» pasan a «Pendiente respuesta».</p>
        <button className="btn" onClick={onClose}>Cerrar</button>
        <button className="btn btn-primary" disabled={!elegidas.length || hecho} onClick={marcar}><CheckCheck size={16} aria-hidden /> {hecho ? 'Apuntado' : 'Apuntar como enviado'}</button>
      </div>
    </Modal>
  );
}
