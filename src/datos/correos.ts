import type { Empresa, Historico, Operacion } from './modelo';

/**
 * Correos a muchas empresas a la vez. La app NO envía nada: prepara el correo para que lo envíe el profesor.
 * - En copia oculta (CCO), en tandas que caben en un enlace de correo (los programas cortan los enlaces largos).
 * - Las direcciones, para pegarlas en el CCO.
 * - Un CSV para la combinación de correspondencia de Word u Outlook: un correo personalizado por empresa.
 */

export type PlantillaMasiva = { id: string; titulo: string; asunto: string; cuerpo: string };

/** Marcas que se cambian por los datos de cada empresa (en la combinación de correspondencia). */
export const MARCAS: { marca: string; texto: string }[] = [
  { marca: '{empresa}', texto: 'nombre de la empresa' },
  { marca: '{contacto}', texto: 'persona de contacto' },
  { marca: '{saludo}', texto: '«Buenos días, Ana» o «Buenos días»' },
  { marca: '{ciclos}', texto: 'ciclos que acepta' },
];

export function plantillasMasivas(cursoEscolar: string, firma: string): PlantillaMasiva[] {
  return [
    {
      id: 'plazas', titulo: 'Pedir plazas de FE',
      asunto: `Formación en Empresa ${cursoEscolar}: ¿podrían acoger alumnado de Florida Cicles Formatius?`,
      cuerpo: `{saludo}:

Les escribo desde Florida Cicles Formatius. Estamos organizando la Formación en Empresa del curso ${cursoEscolar} y nos gustaría saber si podrían acoger a alumnado de nuestros ciclos de informática.

La Formación en Empresa no tiene coste para la empresa: el alumnado está cubierto por la Seguridad Social y el seguro de la Conselleria, y el centro se encarga de la tramitación en SAO. Si no tenemos convenio firmado, lo preparamos nosotros.

Si les interesa, respondan a este correo indicando cuántas plazas podrían ofrecer y la persona de contacto, y les llamaremos para concretarlo.

Muchas gracias por su colaboración.

Un saludo,
${firma}`,
    },
    {
      id: 'convenio', titulo: 'Firmar o renovar el convenio',
      asunto: 'Convenio de Formación en Empresa con Florida Cicles Formatius',
      cuerpo: `{saludo}:

Les escribo desde Florida Cicles Formatius. Para que nuestro alumnado pueda hacer la Formación en Empresa con ustedes es necesario tener firmado el convenio de colaboración con el centro.

Si les parece bien, les enviamos el convenio para su firma. Para prepararlo necesitamos el CIF, la dirección del centro de trabajo y los datos de la persona que lo firma.

Muchas gracias.

Un saludo,
${firma}`,
    },
    {
      id: 'gracias', titulo: 'Agradecer la colaboración',
      asunto: 'Gracias por colaborar con Florida Cicles Formatius',
      cuerpo: `{saludo}:

Queremos agradecerles que hayan acogido a nuestro alumnado en la Formación en Empresa. Su colaboración es muy importante para su formación.

Esperamos poder seguir contando con ustedes en los próximos cursos.

Un saludo,
${firma}`,
    },
    { id: 'libre', titulo: 'En blanco', asunto: '', cuerpo: `{saludo}:\n\n\n\nUn saludo,\n${firma}` },
  ];
}

/** Las direcciones de una celda de correo («a@x.es; b@x.es», «a@x.es / b@x.es»…), válidas y sin repetir. */
export function direcciones(texto: string): string[] {
  return [...new Set((texto.match(/[^\s<>,;/()"']+@[^\s<>,;/()"']+\.[a-z]{2,}/gi) ?? []).map((x) => x.toLowerCase()))];
}

const saludo = (e: Pick<Empresa, 'contacto'>) => (e.contacto.trim() ? `Buenos días, ${e.contacto.trim().split(/\s+/)[0]}` : 'Buenos días');

/** Cambia las marcas por los datos de la empresa. Sin empresa (correo en CCO, el mismo para todas), quedan genéricas. */
export function rellenar(texto: string, e: Pick<Empresa, 'nombre' | 'contacto' | 'ciclos'> | null): string {
  return texto
    .replaceAll('{saludo}', e ? saludo(e) : 'Buenos días')
    .replaceAll('{empresa}', e?.nombre ?? 'su empresa')
    .replaceAll('{contacto}', e?.contacto.trim() || '')
    .replaceAll('{ciclos}', e?.ciclos || '');
}

/** Largo máximo de un enlace mailto: (Outlook y Windows cortan a partir de unos 2000 caracteres). */
export const LARGO_MAILTO = 1900;

export type Tanda = { direcciones: string[]; enlace: string; conTexto: boolean };

/**
 * Reparte las direcciones en tandas de CCO que caben en un enlace de correo. Si el texto no cabe con ninguna
 * dirección, las tandas van sin texto (se copia y se pega).
 */
export function tandasCco(dirs: string[], asunto: string, cuerpo: string, max = LARGO_MAILTO, porTanda = 40): Tanda[] {
  const base = (texto: boolean) => `mailto:?subject=${encodeURIComponent(asunto)}${texto ? `&body=${encodeURIComponent(cuerpo)}` : ''}&bcc=`;
  const conTexto = base(true).length + 60 < max;
  const ini = base(conTexto);
  const out: Tanda[] = [];
  let actual: string[] = [];
  const largo = (xs: string[]) => ini.length + encodeURIComponent(xs.join(';')).length;
  for (const d of dirs) {
    if (actual.length && (actual.length >= porTanda || largo([...actual, d]) > max)) { out.push({ direcciones: actual, enlace: ini + encodeURIComponent(actual.join(';')), conTexto }); actual = []; }
    actual.push(d);
  }
  if (actual.length) out.push({ direcciones: actual, enlace: ini + encodeURIComponent(actual.join(';')), conTexto });
  return out;
}

/** Alumnado que ha tenido cada empresa en cursos pasados (por nombre de empresa en minúsculas). */
export function alumnosPorEmpresa(historico: Historico[]): Map<string, { total: number; cursos: string[] }> {
  const m = new Map<string, { total: number; cursos: string[] }>();
  for (const h of historico) {
    const k = h.empresa.trim().toLowerCase();
    const x = m.get(k) ?? { total: 0, cursos: [] };
    x.total += h.alumnos;
    if (h.curso && !x.cursos.includes(h.curso)) x.cursos.push(h.curso);
    m.set(k, x);
  }
  for (const x of m.values()) x.cursos.sort();
  return m;
}

/** CSV (separado por «;», como lo abre Excel en español) para combinar correspondencia: una fila por dirección. */
export function csvCombinar(empresas: Empresa[], asunto: string, cuerpo: string, historico: Historico[]): string {
  const hist = alumnosPorEmpresa(historico);
  const cab = ['Empresa', 'Contacto', 'Saludo', 'Correo', 'Teléfono', 'Localidad', 'Ciclos', 'Convenio', 'Alumnos otros años', 'Asunto', 'Texto'];
  const celda = (s: string) => (/[;"\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s);
  const filas = empresas.flatMap((e) => direcciones(e.email).map((d) => [
    e.nombre, e.contacto, saludo(e), d, e.telefono, e.localidad, e.ciclos, e.convenio, String(hist.get(e.id)?.total ?? 0), rellenar(asunto, e), rellenar(cuerpo, e),
  ]));
  return '﻿' + [cab, ...filas].map((r) => r.map(celda).join(';')).join('\r\n');
}

/**
 * Lo que se apunta al marcar el correo como enviado: el contacto en OBSERVACIONES (como «Registrar un contacto»),
 * «último contacto» hoy y, si estaba en «Contactar», pasa a «Pendiente respuesta».
 */
export function opsEnviado(empresas: Empresa[], asunto: string, quien: string | null, hoy: string): Operacion[] {
  const fecha = `${hoy.slice(8, 10)}/${hoy.slice(5, 7)}/${hoy.slice(2, 4)}`;
  return empresas.flatMap((e) => {
    const linea = `${fecha} ${quien ?? 'Profesor/a'} (correo a varias empresas): ${asunto.trim() || 'sin asunto'}`;
    const ops: Operacion[] = [
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'ultimoContacto', valor: hoy },
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'observaciones', valor: e.observaciones ? `${e.observaciones}\n${linea}` : linea },
    ];
    if (!e.estado || e.estado === 'Contactar') ops.push({ tipo: 'empresa', id: e.id, fila: e.fila, campo: 'estado', valor: 'Pendiente respuesta' });
    return ops;
  });
}
