import { useEffect, useState, type ReactNode } from 'react';
import { createPortal } from 'react-dom';

/**
 * Imprimir solo una parte (una carta, un listado): se pinta en una zona aparte y, al imprimir,
 * se oculta el resto de la app (ver «@media print» en index.css). Sirve también para «Guardar como PDF».
 */
export function useImprimir(): [ReactNode, (contenido: ReactNode) => void] {
  const [contenido, setContenido] = useState<ReactNode>(null);
  useEffect(() => {
    if (!contenido) return;
    const fin = () => setContenido(null);
    window.addEventListener('afterprint', fin);
    const t = setTimeout(() => window.print(), 50);
    return () => { clearTimeout(t); window.removeEventListener('afterprint', fin); };
  }, [contenido]);
  const zona = contenido ? createPortal(<div className="zona-impresion">{contenido}</div>, document.body) : null;
  return [zona, setContenido];
}
