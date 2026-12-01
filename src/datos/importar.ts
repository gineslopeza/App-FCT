import { abrirLibro, colLetra, colNum, valor, type Libro, type Valor } from './xlsx';
import { aFecha, norm, normConvenio, type Datos, type Empresa, type Operacion } from './modelo';

/**
 * Importar empresas de otro Excel (por ejemplo, el de cursos pasados) o de un CSV.
 *
 * 1. Se busca la fila de cabeceras y se propone a qué dato corresponde cada columna (se puede cambiar).
 * 2. Las filas se agrupan por empresa (por nombre, sin mayúsculas ni acentos, o por CIF).
 * 3. Las empresas nuevas se dan de alta; en las que ya están solo se rellenan los datos que faltan (nunca se pisa nada).
 * 4. El alumnado de cada curso pasado va a «HISTÓRICO EMPRESAS», sin repetir lo que ya está apuntado.
 */

export type CampoImport =
  | '' | 'nombre' | 'cif' | 'sector' | 'localidad' | 'direccion' | 'contacto' | 'cargo' | 'telefono' | 'email' | 'ciclos'
  | 'convenio' | 'fechaConvenio' | 'observaciones' | 'curso' | 'alumnos' | 'alumno' | `alumnos:${string}`;

export const CAMPOS_IMPORT: { campo: CampoImport; texto: string }[] = [
  { campo: '', texto: 'No importar' },
  { campo: 'nombre', texto: 'Nombre de la empresa' },
  { campo: 'cif', texto: 'CIF' },
  { campo: 'sector', texto: 'Sector / actividad' },
  { campo: 'localidad', texto: 'Localidad' },
  { campo: 'direccion', texto: 'Dirección' },
  { campo: 'contacto', texto: 'Persona de contacto' },
  { campo: 'cargo', texto: 'Cargo' },
  { campo: 'telefono', texto: 'Teléfono' },
  { campo: 'email', texto: 'Correo' },
  { campo: 'ciclos', texto: 'Ciclo(s)' },
  { campo: 'convenio', texto: 'Convenio (sí / no / en trámite)' },
  { campo: 'fechaConvenio', texto: 'Fecha del convenio' },
  { campo: 'observaciones', texto: 'Observaciones' },
  { campo: 'curso', texto: 'Curso escolar de la fila' },
  { campo: 'alumnos', texto: 'Número de alumnos' },
  { campo: 'alumno', texto: 'Nombre de un alumno (cuenta 1)' },
];

/** Cabeceras conocidas → campo. Se comparan normalizadas (sin acentos, en mayúsculas). */
const SINONIMOS: [RegExp, CampoImport][] = [
  [/^(EMPRESA|NOMBRE EMPRESA|EMPRESA NOMBRE|RAZON SOCIAL|ENTIDAD|CENTRO DE TRABAJO|NOMBRE DE LA EMPRESA)$/, 'nombre'],
  [/^(CIF|NIF|CIF NIF|NIF CIF|CIF EMPRESA)$/, 'cif'],
  [/^(SECTOR|ACTIVIDAD|SECTOR ACTIVIDAD)$/, 'sector'],
  [/^(LOCALIDAD|POBLACION|MUNICIPIO|CIUDAD)$/, 'localidad'],
  [/^(DIRECCION|DOMICILIO)$/, 'direccion'],
  [/^(CONTACTO|PERSONA CONTACTO|PERSONA DE CONTACTO|TUTOR EMPRESA|TUTOR DE EMPRESA|INSTRUCTOR|RESPONSABLE EMPRESA)$/, 'contacto'],
  [/^CARGO$/, 'cargo'],
  [/^(TELEFONO|TELEFONOS|TLF|TFNO|TEL|MOVIL|TELEFONO CONTACTO)$/, 'telefono'],
  [/^(EMAIL|E MAIL|MAIL|CORREO|CORREO ELECTRONICO|EMAIL CONTACTO|EMAIL EMPRESA)$/, 'email'],
  [/^(CICLO|CICLOS|CICLOS QUE ACEPTA|FAMILIA|ESTUDIOS|GRUPO)$/, 'ciclos'],
  [/^(CONVENIO|CONVENIO FIRMADO|TIENE CONVENIO|CONVENIO EN VIGOR)$/, 'convenio'],
  [/^(FECHA CONVENIO|FECHA FIRMA CONVENIO|FECHA DEL CONVENIO)$/, 'fechaConvenio'],
  [/^(OBSERVACIONES|NOTAS|COMENTARIOS)$/, 'observaciones'],
  [/^(CURSO|CURSO ESCOLAR|ANO|ANIO|ANO ACADEMICO)$/, 'curso'],
  [/^(ALUMNOS|N ALUMNOS|NO ALUMNOS|NUM ALUMNOS|NUMERO ALUMNOS|NUMERO DE ALUMNOS|CANTIDAD ALUMNOS|TOTAL ALUMNOS)$/, 'alumnos'],
  [/^(ALUMNO|ALUMNA|ALUMNO A|NOMBRE ALUMNO|NOMBRE Y APELLIDOS|APELLIDOS Y NOMBRE)$/, 'alumno'],
];

/** «2023-24», «23/24», «2023-2024», «22_23», «ALUMNOS 23-24»… → «2023-2024». */
export function cursoDe(texto: unknown): string | null {
  const s = String(texto ?? '');
  const m = /(?:^|\D)(20)?(\d{2})\s*[-/_]\s*(20)?(\d{2})(?!\d)/.exec(s);
  if (m && +m[4] === (+m[2] + 1) % 100) return `20${m[2]}-20${m[4]}`;
  const a = /(?:^|\D)(20\d{2})(?!\d)/.exec(s);
  return a ? `${a[1]}-${+a[1] + 1}` : null;
}

/** Campo propuesto para una cabecera. Una cabecera con un curso («2023-24», «ALUMNOS 22/23») es el número de alumnos de ese curso. */
export function campoDeCabecera(cab: string): CampoImport {
  const k = norm(cab);
  if (!k) return '';
  for (const [re, campo] of SINONIMOS) if (re.test(k)) return campo;
  const c = cursoDe(cab);
  if (c && (/^\W*(20)?\d{2}\W*(20)?\d{2}\W*$/.test(cab.trim()) || /ALUMN|PLAZA|FCT|FE\b/.test(k))) return `alumnos:${c}`;
  if (/EMPRESA/.test(k) && !/TUTOR|CONTACTO|EMAIL|CORREO|TELEF/.test(k)) return 'nombre';
  if (/CORREO|EMAIL|MAIL/.test(k)) return 'email';
  if (/TELEF|MOVIL/.test(k)) return 'telefono';
  return '';
}

export type Tabla = { hoja: string; filaCab: number; cabeceras: string[]; filas: Valor[][] };

/** Tablas de un Excel: en cada hoja, la fila (de las 15 primeras) en la que más cabeceras se reconocen. */
export function tablasDeLibro(libro: Libro): Tabla[] {
  const out: Tabla[] = [];
  for (const h of libro.hojas) {
    let maxCol = 0;
    for (const ref of h.celdas.keys()) maxCol = Math.max(maxCol, colNum(/^([A-Z]+)/.exec(ref)![1]));
    if (!maxCol || !h.maxFila) continue;
    let mejor = { fila: 0, puntos: 0 };
    for (let f = 1; f <= Math.min(15, h.maxFila); f++) {
      let puntos = 0;
      for (let c = 1; c <= maxCol; c++) { const v = valor(h, colLetra(c) + f); if (typeof v === 'string' && campoDeCabecera(v)) puntos += campoDeCabecera(v) === 'nombre' ? 3 : 1; }
      if (puntos > mejor.puntos) mejor = { fila: f, puntos };
    }
    const filaCab = mejor.fila || 1;
    const cabeceras = Array.from({ length: maxCol }, (_, i) => String(valor(h, colLetra(i + 1) + filaCab) ?? '').trim());
    const filas: Valor[][] = [];
    for (let f = filaCab + 1; f <= h.maxFila; f++) filas.push(Array.from({ length: maxCol }, (_, i) => valor(h, colLetra(i + 1) + f)));
    out.push({ hoja: h.nombre, filaCab, cabeceras, filas });
  }
  return out;
}

/** CSV de Excel (separado por «;» o «,», con comillas). */
export function tablaDeCsv(texto: string, nombre = 'CSV'): Tabla {
  const t = texto.replace(/^﻿/, '');
  const sep = (t.split('\n')[0].match(/;/g)?.length ?? 0) >= (t.split('\n')[0].match(/,/g)?.length ?? 0) ? ';' : ',';
  const filas: string[][] = [];
  let fila: string[] = [], celda = '', comillas = false;
  for (let i = 0; i < t.length; i++) {
    const ch = t[i];
    if (comillas) { if (ch === '"' && t[i + 1] === '"') { celda += '"'; i++; } else if (ch === '"') comillas = false; else celda += ch; }
    else if (ch === '"') comillas = true;
    else if (ch === sep) { fila.push(celda); celda = ''; }
    else if (ch === '\n' || ch === '\r') { if (ch === '\r' && t[i + 1] === '\n') i++; fila.push(celda); filas.push(fila); fila = []; celda = ''; }
    else celda += ch;
  }
  if (celda || fila.length) { fila.push(celda); filas.push(fila); }
  const [cab = [], ...resto] = filas;
  return { hoja: nombre, filaCab: 1, cabeceras: cab.map((x) => x.trim()), filas: resto.map((r) => r.map((x) => (x.trim() === '' ? null : x.trim()))) };
}

/** Lee un fichero elegido: .xlsx (o .xlsm) o .csv. Los .xls antiguos hay que guardarlos antes como .xlsx. */
export function tablasDeFichero(nombre: string, bytes: Uint8Array): Tabla[] {
  if (/\.csv$/i.test(nombre)) return [tablaDeCsv(new TextDecoder('utf-8').decode(bytes), nombre)];
  if (/\.xls$/i.test(nombre) || (bytes[0] === 0xd0 && bytes[1] === 0xcf)) throw new Error('Es un Excel antiguo (.xls). Ábrelo en Excel y guárdalo como «Libro de Excel (.xlsx)»; después impórtalo.');
  return tablasDeLibro(abrirLibro(bytes));
}

export type Plan = {
  nuevas: { nombre: string; datos: Record<string, Valor> }[];
  completar: { empresa: Empresa; datos: Record<string, Valor> }[];
  historico: { curso: string; grupo: string; empresa: string; alumnos: number }[];
  /** Filas sin nombre de empresa (se ignoran). */
  sinNombre: number;
  /** Líneas de histórico que ya estaban apuntadas (no se repiten). */
  repetidas: number;
};

const CAMPOS_EMPRESA_IMPORT = ['cif', 'sector', 'localidad', 'direccion', 'contacto', 'cargo', 'telefono', 'email', 'ciclos', 'convenio', 'fechaConvenio', 'observaciones'] as const;
const claveNombre = (s: string) => norm(s).replace(/\b(S ?L ?U?|S ?A|S ?C ?O ?O ?P|SLL|SLP|COOP)\b/g, '').replace(/\s+/g, ' ').trim();

/**
 * Qué se va a hacer con la tabla y la asignación de columnas. `cursoFijo` es el curso de todas las filas
 * cuando no hay columna de curso (por ejemplo, el de la hoja); `grupoFijo`, el ciclo si no hay columna de ciclo.
 */
export function planificar(t: Tabla, campos: CampoImport[], datos: Pick<Datos, 'empresas' | 'historico'>, cursoFijo: string | null, grupoFijo = ''): Plan {
  const idx = (c: CampoImport) => campos.indexOf(c);
  const iNombre = idx('nombre');
  const plan: Plan = { nuevas: [], completar: [], historico: [], sinNombre: 0, repetidas: 0 };
  if (iNombre < 0) return plan;
  const existentes = new Map<string, Empresa>();
  for (const e of datos.empresas) { existentes.set(claveNombre(e.nombre), e); if (e.cif) existentes.set('CIF ' + norm(e.cif), e); }
  const grupos = new Map<string, { nombre: string; datos: Record<string, Valor>; obs: string[] }>();
  const hist = new Map<string, { curso: string; grupo: string; empresa: string; alumnos: number }>();

  for (const fila of t.filas) {
    const nombre = String(fila[iNombre] ?? '').replace(/\s+/g, ' ').trim();
    if (!nombre) { if (fila.some((v) => v !== null && v !== '')) plan.sinNombre++; continue; }
    const get = (c: CampoImport) => (idx(c) >= 0 ? fila[idx(c)] : null);
    const cif = String(get('cif') ?? '').trim();
    const existente = (cif && existentes.get('CIF ' + norm(cif))) || existentes.get(claveNombre(nombre));
    const k = existente ? 'E ' + existente.id : 'N ' + claveNombre(nombre);
    const g = grupos.get(k) ?? { nombre: existente?.nombre ?? nombre, datos: {}, obs: [] };
    for (const c of CAMPOS_EMPRESA_IMPORT) {
      const v = get(c);
      if (v === null || v === '') continue;
      const val: Valor = c === 'fechaConvenio' ? aFecha(v) : c === 'convenio' ? normConvenio(v) : c === 'telefono' ? String(v) : typeof v === 'string' ? v.trim() : v;
      if (val === null || val === '') continue;
      if (c === 'observaciones') { if (!g.obs.includes(String(val))) g.obs.push(String(val)); continue; }
      if (c === 'ciclos' && g.datos.ciclos && !String(g.datos.ciclos).split(/,\s*/).includes(String(val))) { g.datos.ciclos = `${g.datos.ciclos}, ${val}`; continue; }
      if (c === 'convenio' && g.datos.convenio === 'Sí') continue; // si alguna fila dice que sí, es que sí
      if (g.datos[c] === undefined || c === 'convenio') g.datos[c] = val;
    }
    grupos.set(k, g);

    // Histórico: alumnos de la fila (columna de número, una persona por fila o columnas por curso)
    const grupo = String(get('ciclos') ?? '').trim() || grupoFijo;
    const apuntar = (curso: string | null, n: number) => {
      if (!curso || !(n > 0)) return;
      const hk = `${curso}|${norm(grupo)}|${claveNombre(g.nombre)}`;
      const x = hist.get(hk);
      if (x) x.alumnos += n; else hist.set(hk, { curso, grupo, empresa: g.nombre, alumnos: n });
    };
    const curso = cursoDe(get('curso')) ?? cursoFijo;
    if (idx('alumnos') >= 0) apuntar(curso, Number(get('alumnos')) || 0);
    else if (idx('alumno') >= 0) apuntar(curso, get('alumno') ? 1 : 0);
    campos.forEach((c, i) => { if (c.startsWith('alumnos:')) apuntar(c.slice(8), Number(fila[i]) || (typeof fila[i] === 'string' && /^(x|s[ií])$/i.test(String(fila[i]).trim()) ? 1 : 0)); });
  }

  for (const [k, g] of grupos) {
    if (g.obs.length) g.datos.observaciones = g.obs.join('\n');
    if (k.startsWith('N ')) { plan.nuevas.push({ nombre: g.nombre, datos: g.datos }); continue; }
    const e = datos.empresas.find((x) => 'E ' + x.id === k)!;
    // solo lo que falta: no se pisa nada de lo que ya hay
    const faltan: Record<string, Valor> = {};
    for (const [c, v] of Object.entries(g.datos)) {
      const actual = (e as unknown as Record<string, unknown>)[c];
      if (actual === null || actual === undefined || actual === '') faltan[c] = v;
    }
    if (Object.keys(faltan).length) plan.completar.push({ empresa: e, datos: faltan });
  }
  const ya = new Set(datos.historico.map((h) => `${h.curso}|${norm(h.grupo)}|${claveNombre(h.empresa)}`));
  for (const [hk, h] of hist) { if (ya.has(hk)) plan.repetidas++; else plan.historico.push(h); }
  plan.historico.sort((a, b) => a.curso.localeCompare(b.curso) || a.empresa.localeCompare(b.empresa, 'es') || a.grupo.localeCompare(b.grupo));
  return plan;
}

/** Las operaciones que guarda el plan. */
export function opsDePlan(plan: Plan, fichero: string): Operacion[] {
  const ops: Operacion[] = [];
  for (const n of plan.nuevas) ops.push({ tipo: 'empresa_nueva', nombre: n.nombre, datos: n.datos, nota: `Importada de «${fichero}»` });
  for (const c of plan.completar) for (const [campo, v] of Object.entries(c.datos)) ops.push({ tipo: 'empresa', id: c.empresa.id, fila: c.empresa.fila, campo, valor: v });
  for (const h of plan.historico) ops.push({ tipo: 'historico', ...h });
  return ops;
}
