import { unzipSync, zipSync, strToU8, strFromU8 } from 'fflate';

/**
 * Lectura y escritura del Excel compartido SIN rehacerlo.
 *
 * El libro usa funciones de Excel 365 (casillas de verificación, comentarios encadenados, validaciones x14,
 * matrices dinámicas) que se pierden si se abre y se vuelve a guardar con una biblioteca normal.
 * Por eso aquí solo se cambian las celdas tocadas, directamente en el XML, y el resto del fichero
 * se copia tal cual.
 */

export type Valor = string | number | boolean | null;
export type Celda = { v: Valor; formula: boolean; s?: string };
export type Hoja = { nombre: string; ruta: string; celdas: Map<string, Celda>; maxFila: number };
export type Libro = { partes: Record<string, Uint8Array>; hojas: Hoja[]; compartidas: string[] };

export type Cambio = {
  hoja: string;
  celda: string;            // «AE12»
  valor: Valor;
  fecha?: boolean;          // el número es una fecha (serie de Excel)
  formula?: string;         // escribir una fórmula en lugar de un valor
  clonarDe?: number;        // antes de escribir, si la fila no existe, crearla copiando la fila indicada (estilos, casillas y fórmulas; sin valores)
  crearSiFalta?: boolean;   // si la hoja no existe, se añade al final del libro (la del historial)
  estiloDe?: string;        // si la celda no tiene estilo, usar el de esta otra (fechas en una columna nueva)
  columnaDeTabla?: boolean; // cabecera de una columna nueva justo a la derecha de una tabla: la tabla se ensancha y la cabecera copia el estilo de la de su izquierda
};

// ------------------------------------------------------------------ utilidades

const ENT: Record<string, string> = { '&amp;': '&', '&lt;': '<', '&gt;': '>', '&quot;': '"', '&apos;': "'" };
export const desescapar = (s: string) =>
  s.replace(/&(amp|lt|gt|quot|apos);|&#(\d+);|&#x([0-9a-f]+);/gi, (m, _n, d, h) => (d ? String.fromCodePoint(+d) : h ? String.fromCodePoint(parseInt(h, 16)) : ENT[m]));
export const escapar = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

export const colNum = (col: string) => [...col].reduce((n, c) => n * 26 + c.charCodeAt(0) - 64, 0);
export const colLetra = (n: number) => { let s = ''; while (n > 0) { const r = (n - 1) % 26; s = String.fromCharCode(65 + r) + s; n = Math.floor((n - 1) / 26); } return s; };
export const partir = (ref: string) => { const m = /^([A-Z]+)(\d+)$/.exec(ref); if (!m) throw new Error(`Celda no válida: ${ref}`); return { col: m[1], fila: +m[2] }; };

/** Serie de Excel (días desde 30/12/1899) ↔ fecha ISO. */
export const serieAFecha = (n: number) => new Date(Date.UTC(1899, 11, 30) + Math.round(n) * 864e5).toISOString().slice(0, 10);
export const fechaASerie = (iso: string) => Math.round((Date.parse(iso + 'T00:00:00Z') - Date.UTC(1899, 11, 30)) / 864e5);

const attr = (tag: string, nombre: string) => new RegExp(`\\s${nombre}="([^"]*)"`).exec(tag)?.[1];
const textoDe = (xml: string) => [...xml.matchAll(/<t(?:\s[^>]*)?>([\s\S]*?)<\/t>/g)].map((m) => desescapar(m[1])).join('');

// ------------------------------------------------------------------ lectura

export function abrirLibro(bytes: Uint8Array): Libro {
  let partes: Record<string, Uint8Array>;
  try { partes = unzipSync(bytes); } catch { throw new Error('El fichero no es un Excel (.xlsx) válido o está dañado.'); }
  const txt = (p: string) => (partes[p] ? strFromU8(partes[p]) : '');
  if (!partes['xl/workbook.xml']) throw new Error('El fichero no es un libro de Excel (.xlsx).');

  const compartidas = [...txt('xl/sharedStrings.xml').matchAll(/<si>([\s\S]*?)<\/si>/g)].map((m) => textoDe(m[1].replace(/<rPh[\s\S]*?<\/rPh>/g, '')));
  const rels = txt('xl/_rels/workbook.xml.rels');
  const hojas: Hoja[] = [];
  for (const m of txt('xl/workbook.xml').matchAll(/<sheet\s[^>]*>/g)) {
    const nombre = desescapar(attr(m[0], 'name') ?? '');
    const rid = attr(m[0], 'r:id');
    const destino = new RegExp(`<Relationship[^>]*Id="${rid}"[^>]*>`).exec(rels)?.[0];
    const t = destino && attr(destino, 'Target');
    if (!t) continue;
    const ruta = t.startsWith('/') ? t.slice(1) : 'xl/' + t;
    hojas.push({ nombre, ruta, ...leerCeldas(txt(ruta), compartidas) });
  }
  return { partes, hojas, compartidas };
}

function leerCeldas(xml: string, compartidas: string[]) {
  const celdas = new Map<string, Celda>();
  let maxFila = 0;
  const datos = /<sheetData>([\s\S]*)<\/sheetData>/.exec(xml)?.[1] ?? '';
  for (const m of datos.matchAll(/<c\s([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const a = ' ' + m[1];
    const ref = attr(a, 'r');
    if (!ref) continue;
    const cuerpo = m[2] ?? '';
    const t = attr(a, 't');
    const s = attr(a, 's');
    const v = /<v>([\s\S]*?)<\/v>/.exec(cuerpo)?.[1];
    let valor: Valor = null;
    if (t === 's') valor = v !== undefined ? compartidas[+v] ?? null : null;
    else if (t === 'inlineStr') valor = textoDe(cuerpo);
    else if (t === 'b') valor = v === '1';
    else if (t === 'str' || t === 'e') valor = v !== undefined ? desescapar(v) : null;
    else if (v !== undefined && v !== '') valor = Number(v);
    const fila = partir(ref).fila;
    if (fila > maxFila && (valor !== null && valor !== '')) maxFila = fila;
    celdas.set(ref, { v: valor, formula: /<f[\s>/]/.test(cuerpo), s });
  }
  return { celdas, maxFila };
}

export const hoja = (libro: Libro, nombre: string) => libro.hojas.find((h) => h.nombre === nombre);
export const valor = (h: Hoja | undefined, ref: string): Valor => h?.celdas.get(ref)?.v ?? null;

// ------------------------------------------------------------------ escritura

function celdaXml(ref: string, c: Cambio, s?: string) {
  const sa = s !== undefined ? ` s="${s}"` : '';
  if (c.formula) return `<c r="${ref}"${sa}><f>${escapar(c.formula)}</f></c>`;
  const v = c.valor;
  if (v === null || v === '') return `<c r="${ref}"${sa}/>`;
  if (typeof v === 'boolean') return `<c r="${ref}"${sa} t="b"><v>${v ? 1 : 0}</v></c>`;
  if (typeof v === 'number') return `<c r="${ref}"${sa}><v>${v}</v></c>`;
  return `<c r="${ref}"${sa} t="inlineStr"><is><t xml:space="preserve">${escapar(v)}</t></is></c>`;
}

/** Cambia (o crea) una celda en el XML de la hoja conservando su estilo. No pisa fórmulas salvo que el cambio sea otra fórmula. */
export function ponerCelda(xml: string, c: Cambio): string {
  const { col, fila } = partir(c.celda);
  const ini = xml.indexOf('<sheetData');
  if (ini < 0) throw new Error('Hoja sin datos');
  // sheetData vacío como <sheetData/>
  if (/<sheetData\s*\/>/.test(xml)) xml = xml.replace(/<sheetData\s*\/>/, '<sheetData></sheetData>');
  const filaRe = new RegExp(`<row\\s[^>]*?r="${fila}"[^>]*?(?:/>|>[\\s\\S]*?</row>)`);
  const mf = filaRe.exec(xml);
  if (!mf) {
    // fila nueva, en su sitio
    const nueva = `<row r="${fila}">${celdaXml(c.celda, c)}</row>`;
    const cuerpo = /<sheetData>([\s\S]*?)<\/sheetData>/.exec(xml)!;
    const inicioCuerpo = cuerpo.index + '<sheetData>'.length;
    let pos = inicioCuerpo + cuerpo[1].length;
    for (const r of cuerpo[1].matchAll(/<row\s[^>]*?r="(\d+)"/g)) if (+r[1] > fila) { pos = inicioCuerpo + r.index!; break; }
    return xml.slice(0, pos) + nueva + xml.slice(pos);
  }
  let filaXml = mf[0];
  if (filaXml.endsWith('/>')) filaXml = filaXml.slice(0, -2) + '></row>';
  const celdaRe = new RegExp(`<c\\s[^>]*?r="${c.celda}"[^>]*?(?:/>|>[\\s\\S]*?</c>)`);
  const mc = celdaRe.exec(filaXml);
  let nuevaFila: string;
  if (mc) {
    if (/<f[\s>/]/.test(mc[0]) && !c.formula) throw new Error(`La celda ${c.hoja}!${c.celda} tiene una fórmula: no se sobrescribe.`);
    const s = attr(' ' + mc[0].slice(2), 's');
    nuevaFila = filaXml.replace(mc[0], celdaXml(c.celda, c, s));
  } else {
    // insertar en orden de columna; si la fila tiene estilo de celda por defecto, se respeta
    const n = colNum(col);
    const cuerpoIni = filaXml.indexOf('>') + 1;
    let pos = filaXml.length - '</row>'.length;
    for (const m of filaXml.slice(cuerpoIni).matchAll(/<c\s[^>]*?r="([A-Z]+)\d+"/g)) if (colNum(m[1]) > n) { pos = cuerpoIni + m.index!; break; }
    const s = attr(filaXml.slice(0, cuerpoIni), 's');
    nuevaFila = filaXml.slice(0, pos) + celdaXml(c.celda, c, s) + filaXml.slice(pos);
    nuevaFila = nuevaFila.replace(/\sspans="[^"]*"/, '');
  }
  return xml.slice(0, mf.index) + nuevaFila + xml.slice(mf.index + mf[0].length);
}

/**
 * Crea la fila `a` como copia vacía de la fila `de`: mismos estilos (casillas de Excel incluidas) y las fórmulas
 * desplazadas, sin valores. Si la fila `a` ya existe, no hace nada (ya está preparada).
 */
export function clonarFila(xml: string, de: number, a: number): string {
  if (new RegExp(`<row\\s[^>]*?r="${a}"`).test(xml)) return xml;
  const m = new RegExp(`<row\\s[^>]*?r="${de}"[^>]*?(?:/>|>[\\s\\S]*?</row>)`).exec(xml);
  if (!m) return xml;
  const fila = m[0]
    .replace(new RegExp(`(<row\\s[^>]*?)r="${de}"`), `$1r="${a}"`)
    .replace(/<c\s([^>]*?)(\/>|>([\s\S]*?)<\/c>)/g, (_x, at: string, _cierre: string, cuerpo?: string) => {
      const atr = at.replace(new RegExp(`r="([A-Z]+)${de}"`), `r="$1${a}"`).replace(/\st="[^"]*"/, '');
      const f = cuerpo && /<f(?:\s[^>]*)?>([\s\S]*?)<\/f>/.exec(cuerpo);
      return f && f[1] ? `<c ${atr}><f>${escapar(moverFormula(desescapar(f[1]), de, a))}</f></c>` : `<c ${atr}/>`;
    });
  // en su sitio, por número de fila
  const cuerpo = /<sheetData>([\s\S]*?)<\/sheetData>/.exec(xml)!;
  const ini = cuerpo.index + '<sheetData>'.length;
  let pos = ini + cuerpo[1].length;
  for (const r of cuerpo[1].matchAll(/<row\s[^>]*?r="(\d+)"/g)) if (+r[1] > a) { pos = ini + r.index!; break; }
  return xml.slice(0, pos) + fila + xml.slice(pos);
}

/** Aplica los cambios y devuelve el fichero nuevo. Las tablas de Excel crecen si se escribe justo debajo de ellas. */
export function aplicarCambios(libro: Libro, cambios: Cambio[]): Uint8Array {
  const partes = { ...libro.partes };
  const porHoja = new Map<string, Cambio[]>();
  for (const c of cambios) porHoja.set(c.hoja, [...(porHoja.get(c.hoja) ?? []), c]);
  for (const [nombre, cs] of porHoja) {
    const h = hoja(libro, nombre) ?? (cs.some((c) => c.crearSiFalta) ? { nombre, ruta: crearHoja(partes, nombre) } : null);
    if (!h) throw new Error(`No existe la hoja «${nombre}» en el Excel.`);
    let xml = strFromU8(partes[h.ruta]);
    for (const c of cs) {
      if (c.clonarDe) { xml = clonarFila(xml, c.clonarDe, partir(c.celda).fila); continue; }
      const { col, fila } = partir(c.celda);
      const modelo = c.columnaDeTabla ? colLetra(colNum(col) - 1) + fila : c.estiloDe;
      const s = modelo && (new RegExp(`<c\\s[^>]*?r="${modelo}"[^>]*?\\ss="(\\d+)"`).exec(xml)?.[1] ?? new RegExp(`<c\\s[^>]*?\\ss="(\\d+)"[^>]*?r="${modelo}"`).exec(xml)?.[1]);
      xml = ponerCelda(xml, { ...c, valor: c.fecha && typeof c.valor === 'string' ? fechaASerie(c.valor) : c.valor });
      // la cabecera de una columna nueva siempre copia el estilo; una celda de datos, solo si no tenía
      if (s) xml = xml.replace(new RegExp(`<c r="${c.celda}"(\\s+s="\\d+")?`), (m, ya) => (ya && !c.columnaDeTabla ? m : `<c r="${c.celda}" s="${s}"`));
      if (c.columnaDeTabla) ensancharTabla(partes, h.ruta, c.celda, String(c.valor ?? ''));
    }
    // dimensión: que abarque lo escrito
    const maxFila = Math.max(...cs.map((c) => partir(c.celda).fila));
    xml = xml.replace(/<dimension ref="([A-Z]+\d+):([A-Z]+)(\d+)"\/>/, (m, a, b, f) => (maxFila > +f ? `<dimension ref="${a}:${b}${maxFila}"/>` : m));
    partes[h.ruta] = strToU8(xml);
    crecerTablas(partes, h.ruta, new Set(cs.map((c) => partir(c.celda).fila)));
  }
  // Excel recalcula al abrir (las fórmulas del libro dependen de lo escrito)
  const wb = strFromU8(partes['xl/workbook.xml']);
  if (!/fullCalcOnLoad="1"/.test(wb)) partes['xl/workbook.xml'] = strToU8(wb.replace(/<calcPr([^>]*?)\/>/, '<calcPr$1 fullCalcOnLoad="1"/>'));
  return zipSync(partes, { level: 6 });
}

/** Añade una hoja vacía al final del libro, sin tocar las demás (índices de nombres definidos incluidos). Devuelve su ruta. */
function crearHoja(partes: Record<string, Uint8Array>, nombre: string): string {
  const n = Math.max(0, ...Object.keys(partes).map((p) => +(/^xl\/worksheets\/sheet(\d+)\.xml$/.exec(p)?.[1] ?? 0))) + 1;
  const ruta = `xl/worksheets/sheet${n}.xml`;
  partes[ruta] = strToU8('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
    + '<dimension ref="A1"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="15"/>'
    + '<cols><col min="1" max="1" width="18" customWidth="1"/><col min="2" max="3" width="14" customWidth="1"/><col min="4" max="4" width="28" customWidth="1"/><col min="5" max="5" width="30" customWidth="1"/><col min="6" max="6" width="60" customWidth="1"/></cols>'
    + '<sheetData/><pageMargins left="0.7" right="0.7" top="0.75" bottom="0.75" header="0.3" footer="0.3"/></worksheet>');
  const relsRuta = 'xl/_rels/workbook.xml.rels';
  const rels = strFromU8(partes[relsRuta]);
  const rid = 'rId' + (Math.max(0, ...[...rels.matchAll(/Id="rId(\d+)"/g)].map((m) => +m[1])) + 1);
  partes[relsRuta] = strToU8(rels.replace('</Relationships>', `<Relationship Id="${rid}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${n}.xml"/></Relationships>`));
  const wb = strFromU8(partes['xl/workbook.xml']);
  const id = Math.max(0, ...[...wb.matchAll(/<sheet\s[^>]*?sheetId="(\d+)"/g)].map((m) => +m[1])) + 1;
  partes['xl/workbook.xml'] = strToU8(wb.replace('</sheets>', `<sheet xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships" name="${escapar(nombre)}" sheetId="${id}" r:id="${rid}"/></sheets>`));
  const ct = strFromU8(partes['[Content_Types].xml']);
  partes['[Content_Types].xml'] = strToU8(ct.replace('</Types>', `<Override PartName="/${ruta}" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/></Types>`));
  return ruta;
}

/** Si se ha escrito en las filas siguientes a una tabla de Excel, la tabla se alarga (como hace Excel al escribir debajo). */
function crecerTablas(partes: Record<string, Uint8Array>, rutaHoja: string, filas: Set<number>) {
  const relsRuta = rutaHoja.replace(/worksheets\/(sheet\d+\.xml)$/, 'worksheets/_rels/$1.rels');
  if (!partes[relsRuta]) return;
  for (const m of strFromU8(partes[relsRuta]).matchAll(/Target="(?:\.\.|\/xl)\/tables\/([^"]+)"/g)) {
    const ruta = 'xl/tables/' + m[1];
    if (!partes[ruta]) continue;
    const t = strFromU8(partes[ruta]);
    const r = /<table\s[^>]*?ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/.exec(t);
    if (!r || /totalsRowCount="[1-9]/.test(t)) continue;
    // filas seguidas escritas justo debajo (varias altas a la vez)
    let fin = +r[4];
    while (filas.has(fin + 1)) fin++;
    if (fin === +r[4]) continue;
    const nuevo = `${r[1]}${r[2]}:${r[3]}${fin}`;
    partes[ruta] = strToU8(t.replaceAll(`ref="${r[1]}${r[2]}:${r[3]}${r[4]}"`, `ref="${nuevo}"`));
  }
}

/** Si la celda está justo a la derecha de la cabecera de una tabla, la tabla gana esa columna (con ese nombre). */
function ensancharTabla(partes: Record<string, Uint8Array>, rutaHoja: string, celda: string, nombre: string) {
  const relsRuta = rutaHoja.replace(/worksheets\/(sheet\d+\.xml)$/, 'worksheets/_rels/$1.rels');
  if (!partes[relsRuta]) return;
  const { col, fila } = partir(celda);
  for (const m of strFromU8(partes[relsRuta]).matchAll(/Target="(?:\.\.|\/xl)\/tables\/([^"]+)"/g)) {
    const ruta = 'xl/tables/' + m[1];
    if (!partes[ruta]) continue;
    let t = strFromU8(partes[ruta]);
    const r = /<table\s[^>]*?ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/.exec(t);
    if (!r || +r[2] !== fila || colNum(r[3]) + 1 !== colNum(col)) continue;
    const viejo = `${r[1]}${r[2]}:${r[3]}${r[4]}`, nuevo = `${r[1]}${r[2]}:${col}${r[4]}`;
    t = t.replaceAll(`ref="${viejo}"`, `ref="${nuevo}"`);
    const id = Math.max(0, ...[...t.matchAll(/<tableColumn\s[^>]*?id="(\d+)"/g)].map((x) => +x[1])) + 1;
    t = t.replace(/<\/tableColumns>/, `<tableColumn id="${id}" name="${escapar(nombre)}"/></tableColumns>`)
      .replace(/(<tableColumns\s[^>]*?count=")(\d+)"/, (_x, a: string, n: string) => `${a}${+n + 1}"`);
    partes[ruta] = strToU8(t);
    return;
  }
}

/** Fórmulas «calculadas» de una tabla (las que Excel copia solas en cada fila nueva), por nombre de columna. */
export function formulasDeTabla(libro: Libro, nombreHoja: string): { desde: number; formulas: Record<string, string>; columnas: string[]; ref: string } | null {
  const h = hoja(libro, nombreHoja);
  if (!h) return null;
  const relsRuta = h.ruta.replace(/worksheets\/(sheet\d+\.xml)$/, 'worksheets/_rels/$1.rels');
  const rels = libro.partes[relsRuta] ? strFromU8(libro.partes[relsRuta]) : '';
  const tabla = /Target="(?:\.\.|\/xl)\/tables\/([^"]+)"/.exec(rels)?.[1];
  if (!tabla || !libro.partes['xl/tables/' + tabla]) return null;
  const t = strFromU8(libro.partes['xl/tables/' + tabla]);
  const ref = /<table\s[^>]*?ref="([^"]+)"/.exec(t)![1];
  const desde = partir(ref.split(':')[0]).fila + 1;
  const columnas: string[] = [];
  const formulas: Record<string, string> = {};
  for (const m of t.matchAll(/<tableColumn\s[^>]*?name="([^"]*)"[^>]*?(?:\/>|>([\s\S]*?)<\/tableColumn>)/g)) {
    const nombre = desescapar(m[1]);
    columnas.push(nombre);
    const f = /<calculatedColumnFormula>([\s\S]*?)<\/calculatedColumnFormula>/.exec(m[2] ?? '')?.[1];
    if (f) formulas[nombre] = desescapar(f);
  }
  return { desde, formulas, columnas, ref };
}

/** Lleva una fórmula escrita para la fila `de` a la fila `a` (solo las referencias relativas de fila). */
export const moverFormula = (f: string, de: number, a: number) =>
  f.replace(/('[^']*'!|[A-Za-z_][\w.]*!)?(\$?)([A-Z]{1,3})(\d+)(?![\d(])/g, (m, hojaRef, d1, col, fila) => (+fila === de && !m.includes('$' + fila) ? `${hojaRef ?? ''}${d1}${col}${a}` : m));
