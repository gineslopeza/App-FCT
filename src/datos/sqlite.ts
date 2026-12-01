import type { Database, SqlJsStatic, SqlValue } from 'sql.js';
import { PASOS, claveAlumno, normConvenio, type Alumno, type Datos, type Empresa, type Operacion, type Registro } from './modelo';

/**
 * Base de datos SQLite (alternativa al Excel).
 *
 * Se usa sql.js (SQLite compilado a WebAssembly): el fichero .sqlite se lee entero, se trabaja en memoria y se
 * guarda entero con el mismo mecanismo que el Excel (escribir a un temporal y renombrar, comprobando antes que
 * nadie lo haya cambiado). Así sirve igual en una carpeta de OneDrive compartida: nunca se abre «en vivo» desde
 * dos equipos, que es lo que corrompe un SQLite sincronizado.
 *
 * El esquema usa nombres en español y es legible con cualquier visor de SQLite (DB Browser, DBeaver).
 */

export const VERSION_ESQUEMA = 1;
const CAB_SQLITE = 'SQLite format 3\0';
export const esSqlite = (b: Uint8Array) => b.length >= 16 && new TextDecoder('latin1').decode(b.subarray(0, 16)) === CAB_SQLITE;

let sql: SqlJsStatic | null = null;
let cargando: Promise<SqlJsStatic> | null = null;
/** Carga el motor de SQLite (unos 650 kB) solo cuando hace falta. */
export function iniciarSqlite(): Promise<SqlJsStatic> {
  if (sql) return Promise.resolve(sql);
  cargando ??= (async () => {
    const { default: init } = await import('sql.js');
    const enNavegador = typeof window !== 'undefined' && typeof document !== 'undefined';
    const url = enNavegador ? (await import('sql.js/dist/sql-wasm.wasm?url')).default : null;
    sql = await init(url ? { locateFile: () => url } : undefined);
    return sql;
  })();
  return cargando;
}
const motor = () => { if (!sql) throw new Error('El motor de SQLite no está cargado.'); return sql; };

// ------------------------------------------------------------------ esquema

const CAMPOS_ALUMNO: [campo: string, columna: string, tipo: string][] = [
  ['nombre', 'nombre', 'TEXT NOT NULL'], ['apellido1', 'apellido1', 'TEXT'], ['apellido2', 'apellido2', 'TEXT'], ['grupo', 'grupo', 'TEXT'],
  ['nia', 'nia', 'TEXT'], ['nif', 'nif', 'TEXT'], ['nuss', 'nuss', 'TEXT'], ['sexo', 'sexo', 'TEXT'], ['fechaNacimiento', 'fecha_nacimiento', 'TEXT'],
  ['nacionalidad', 'nacionalidad', 'TEXT'], ['email', 'email', 'TEXT'], ['empresa', 'empresa', 'TEXT'], ['tutor', 'tutor', 'TEXT'],
  ['fechaInicio', 'fecha_inicio', 'TEXT'], ['fechaFin', 'fecha_fin', 'TEXT'], ['horas', 'horas', 'REAL'], ['observaciones', 'observaciones', 'TEXT'],
];
const CAMPOS_EMPRESA: [campo: string, columna: string, tipo: string][] = [
  ['cif', 'cif', 'TEXT'], ['sector', 'sector', 'TEXT'], ['localidad', 'localidad', 'TEXT'], ['direccion', 'direccion', 'TEXT'],
  ['contacto', 'contacto', 'TEXT'], ['cargo', 'cargo', 'TEXT'], ['telefono', 'telefono', 'TEXT'], ['email', 'email', 'TEXT'], ['ciclos', 'ciclos', 'TEXT'],
  ['cursosColaborados', 'cursos_colaborados', 'TEXT'], ['plazas', 'plazas', 'INTEGER'], ['estado', 'estado', 'TEXT'], ['observaciones', 'observaciones', 'TEXT'],
  ['ultimoContacto', 'ultimo_contacto', 'TEXT'], ['responsable', 'responsable', 'TEXT'], ['proximaAccion', 'proxima_accion', 'TEXT'], ['fechaProxima', 'fecha_proxima', 'TEXT'],
  ['convenio', 'convenio', 'TEXT'], ['fechaConvenio', 'fecha_convenio', 'TEXT'],
];
const colPaso = (clave: string) => `paso_${clave}`;
const COL_ALUMNO: Record<string, string> = { ...Object.fromEntries(CAMPOS_ALUMNO.map(([c, col]) => [c, col])), ...Object.fromEntries(PASOS.map((p) => ['p:' + p.clave, colPaso(p.clave)])) };
const COL_EMPRESA: Record<string, string> = { nombre: 'nombre', ...Object.fromEntries(CAMPOS_EMPRESA.map(([c, col]) => [c, col])) };

const ESQUEMA = `
CREATE TABLE IF NOT EXISTS meta (clave TEXT PRIMARY KEY, valor TEXT);
CREATE TABLE IF NOT EXISTS cursos (codigo TEXT PRIMARY KEY, previstos INTEGER, orden INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS alumnos (
  id INTEGER PRIMARY KEY,
  curso TEXT NOT NULL REFERENCES cursos(codigo) ON UPDATE CASCADE,
  ${CAMPOS_ALUMNO.map(([, c, t]) => `${c} ${t}`).join(',\n  ')},
  ${PASOS.map((p) => `${colPaso(p.clave)} INTEGER NOT NULL DEFAULT 0`).join(',\n  ')}
);
CREATE INDEX IF NOT EXISTS alumnos_curso ON alumnos(curso);
CREATE TABLE IF NOT EXISTS empresas (
  id INTEGER PRIMARY KEY,
  nombre TEXT NOT NULL UNIQUE COLLATE NOCASE,
  ${CAMPOS_EMPRESA.map(([, c, t]) => `${c} ${t}`).join(',\n  ')}
);
CREATE TABLE IF NOT EXISTS reparto (
  curso TEXT NOT NULL, profesor TEXT NOT NULL, codigo TEXT, horas REAL NOT NULL DEFAULT 0, peso REAL NOT NULL DEFAULT 1, ajuste REAL NOT NULL DEFAULT 0, orden INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (curso, profesor)
);
CREATE TABLE IF NOT EXISTS historico (curso_escolar TEXT NOT NULL, grupo TEXT NOT NULL, empresa TEXT NOT NULL, alumnos INTEGER NOT NULL DEFAULT 0);
CREATE TABLE IF NOT EXISTS cambios (id INTEGER PRIMARY KEY, fecha TEXT NOT NULL, profesor TEXT, tipo TEXT NOT NULL, clave TEXT NOT NULL, nombre TEXT, cambio TEXT NOT NULL);
CREATE INDEX IF NOT EXISTS cambios_clave ON cambios(tipo, clave);
`;

// ------------------------------------------------------------------ utilidades

type Fila = Record<string, SqlValue>;
function filas(db: Database, consulta: string, params: SqlValue[] = []): Fila[] {
  const st = db.prepare(consulta);
  try { st.bind(params); const out: Fila[] = []; while (st.step()) out.push(st.getAsObject() as Fila); return out; }
  finally { st.free(); }
}
const t = (v: SqlValue | undefined) => (v === null || v === undefined ? '' : String(v));
const n = (v: SqlValue | undefined) => (typeof v === 'number' ? v : v === null || v === undefined || v === '' ? null : Number.isFinite(Number(v)) ? Number(v) : null);
const f = (v: SqlValue | undefined) => (typeof v === 'string' && /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null);
const aSql = (v: unknown): SqlValue => (v === undefined || v === '' ? null : typeof v === 'boolean' ? (v ? 1 : 0) : (v as SqlValue));
/** «2TSMR 26_27»: el mismo nombre que tendría la hoja del Excel, para que la app trate igual los dos formatos. */
const hojaDe = (curso: string, cursoEscolar: string) => `${curso} ${cursoEscolar.slice(2, 4)}_${cursoEscolar.slice(7, 9)}`;
const cursoDeHoja = (hoja: string) => hoja.split(' ')[0];

// ------------------------------------------------------------------ lectura

export function abrirSqlite(bytes: Uint8Array): Database {
  const db = new (motor().Database)(bytes);
  const tablas = filas(db, "SELECT name FROM sqlite_master WHERE type='table'").map((r) => t(r.name));
  for (const x of ['cursos', 'alumnos', 'empresas', 'reparto']) if (!tablas.includes(x)) { db.close(); throw new Error(`La base de datos no es de App FCT: falta la tabla «${x}».`); }
  db.exec(ESQUEMA); // añade lo que falte si el fichero es de una versión anterior
  // columnas nuevas en tablas que ya existían (CREATE TABLE IF NOT EXISTS no las añade)
  for (const [tabla, campos] of [['alumnos', CAMPOS_ALUMNO], ['empresas', CAMPOS_EMPRESA]] as const) {
    const hay = new Set(filas(db, `PRAGMA table_info(${tabla})`).map((r) => t(r.name)));
    for (const [, col, tipo] of campos) if (!hay.has(col)) db.run(`ALTER TABLE ${tabla} ADD COLUMN ${col} ${tipo.replace(' NOT NULL', '')}`);
  }
  return db;
}

export function leerSqlite(db: Database): Datos {
  const meta = Object.fromEntries(filas(db, 'SELECT clave, valor FROM meta').map((r) => [t(r.clave), t(r.valor)]));
  const cursoEscolar = meta.curso_escolar || '2026-2027';
  const cursos = filas(db, 'SELECT codigo, previstos FROM cursos ORDER BY orden, codigo').map((r) => ({ codigo: t(r.codigo), hoja: hojaDe(t(r.codigo), cursoEscolar), previstos: n(r.previstos), fila: null }));
  const alumnos: Alumno[] = filas(db, 'SELECT * FROM alumnos ORDER BY curso, id').map((r) => {
    const curso = t(r.curso), hoja = hojaDe(curso, cursoEscolar);
    const pasos = Object.fromEntries(PASOS.map((p) => [p.clave, r[colPaso(p.clave)] === 1]));
    return {
      id: `${hoja}#${t(r.nia) || t(r.nombre) + ' ' + t(r.apellido1)}`, hoja, curso, fila: Number(r.id),
      nombre: t(r.nombre), apellido1: t(r.apellido1), apellido2: t(r.apellido2), grupo: t(r.grupo), nia: t(r.nia), nif: t(r.nif), nuss: t(r.nuss),
      sexo: t(r.sexo), fechaNacimiento: f(r.fecha_nacimiento), nacionalidad: t(r.nacionalidad), email: t(r.email), empresa: t(r.empresa), tutor: t(r.tutor),
      fechaInicio: f(r.fecha_inicio), fechaFin: f(r.fecha_fin), horas: n(r.horas), observaciones: t(r.observaciones), pasos, cols: COL_ALUMNO,
    };
  });
  const empresas: Empresa[] = filas(db, 'SELECT * FROM empresas ORDER BY id').map((r) => ({
    id: t(r.nombre).toLowerCase(), fila: Number(r.id), nombre: t(r.nombre), cif: t(r.cif), sector: t(r.sector), localidad: t(r.localidad), direccion: t(r.direccion),
    contacto: t(r.contacto), cargo: t(r.cargo), telefono: t(r.telefono), email: t(r.email), ciclos: t(r.ciclos), cursosColaborados: t(r.cursos_colaborados),
    plazas: n(r.plazas), estado: t(r.estado), observaciones: t(r.observaciones), ultimoContacto: f(r.ultimo_contacto), responsable: t(r.responsable),
    proximaAccion: t(r.proxima_accion), fechaProxima: f(r.fecha_proxima),
    convenio: normConvenio(r.convenio), fechaConvenio: f(r.fecha_convenio), cols: COL_EMPRESA,
  }));
  const colsReparto = { curso: 'curso', profesor: 'profesor', codigo: 'codigo', horas: 'horas', peso: 'peso', ajuste: 'ajuste' };
  const reparto = filas(db, 'SELECT rowid AS fila, * FROM reparto ORDER BY orden, rowid').map((r) => ({
    fila: Number(r.fila), curso: t(r.curso), profesor: t(r.profesor), codigo: t(r.codigo), horas: n(r.horas) ?? 0, peso: n(r.peso) ?? 1, ajuste: n(r.ajuste) ?? 0, cols: colsReparto,
  }));
  const historico = filas(db, 'SELECT curso_escolar, grupo, empresa, alumnos FROM historico').map((r) => ({ curso: t(r.curso_escolar), grupo: t(r.grupo), empresa: t(r.empresa), alumnos: n(r.alumnos) ?? 0 }));
  const cambios: Registro[] = filas(db, 'SELECT fecha, profesor, tipo, clave, nombre, cambio FROM cambios ORDER BY id').map((r) => ({
    fecha: t(r.fecha), quien: t(r.profesor), tipo: t(r.tipo) === 'empresa' ? 'empresa' : 'alumno', clave: t(r.clave), nombre: t(r.nombre), texto: t(r.cambio),
  }));
  const hojasAlumnado = Object.fromEntries(cursos.map((c) => [c.hoja, { curso: c.codigo, filaCab: 0, cols: COL_ALUMNO }]));
  return {
    formato: 'sqlite', cursos, alumnos, empresas, reparto, historico, cambios, hojaReparto: 'reparto', hojaEmpresas: 'empresas', colsEmpresas: COL_EMPRESA, filaCabEmpresas: 0,
    hojasAlumnado, cursoEscolar, avisosLectura: [],
  };
}

// ------------------------------------------------------------------ escritura

/** Busca por la misma clave que el Excel (NIA o «nombre apellido1»), con las minúsculas de JavaScript (SQLite solo baja ASCII). */
function buscarAlumno(db: Database, curso: string, clave: string): SqlValue | undefined {
  return filas(db, 'SELECT id, nia, nombre, apellido1 FROM alumnos WHERE curso = ?', [curso])
    .find((r) => claveAlumno({ nia: t(r.nia), nombre: t(r.nombre), apellido1: t(r.apellido1) }) === clave)?.id;
}

/** Aplica las operaciones buscando por clave (como en el Excel). Devuelve los conflictos y si ha cambiado algo. */
export function aplicarSqlite(db: Database, ops: Operacion[]): { conflictos: string[]; cambios: number } {
  const conflictos: string[] = [];
  let cambios = 0;
  const run = (q: string, p: SqlValue[]) => { db.run(q, p); cambios += db.getRowsModified(); };
  db.exec('BEGIN');
  try {
    for (const op of ops) {
      if (op.tipo === 'alumno') {
        const col = COL_ALUMNO[op.campo];
        if (!col) { conflictos.push(`No se puede guardar «${op.campo}».`); continue; }
        const curso = cursoDeHoja(op.hoja);
        const id = buscarAlumno(db, curso, op.clave);
        if (id === undefined) { conflictos.push(`No se encuentra a ${op.clave} en ${curso} (¿se ha borrado o cambiado el nombre?).`); continue; }
        run(`UPDATE alumnos SET ${col} = ? WHERE id = ?`, [aSql(op.valor), id]);
      } else if (op.tipo === 'empresa') {
        const col = COL_EMPRESA[op.campo];
        if (!col) { conflictos.push(`No se puede guardar «${op.campo}» de la empresa ${op.id}.`); continue; }
        const id = filas(db, 'SELECT id, nombre FROM empresas').find((r) => t(r.nombre).toLowerCase() === op.id)?.id;
        if (id === undefined) { conflictos.push(`No se encuentra la empresa ${op.id}.`); continue; }
        run(`UPDATE empresas SET ${col} = ? WHERE id = ?`, [aSql(op.valor), id]);
      } else if (op.tipo === 'empresa_nueva') {
        if (filas(db, 'SELECT nombre FROM empresas').some((r) => t(r.nombre).toLowerCase() === op.nombre.trim().toLowerCase())) { conflictos.push(`Ya existe la empresa «${op.nombre}».`); continue; }
        const campos = Object.entries(op.datos).filter(([c, v]) => COL_EMPRESA[c] && v !== undefined && v !== null && v !== '');
        run(`INSERT INTO empresas (nombre${campos.map(([c]) => ', ' + COL_EMPRESA[c]).join('')}) VALUES (?${', ?'.repeat(campos.length)})`, [op.nombre, ...campos.map(([, v]) => aSql(v))]);
      } else if (op.tipo === 'alumno_nuevo') {
        const curso = cursoDeHoja(op.hoja);
        const nombre = op.datos.nombre.trim();
        if (!nombre) continue;
        if (!filas(db, 'SELECT 1 FROM cursos WHERE codigo = ?', [curso]).length) { conflictos.push(`No existe el curso ${curso}.`); continue; }
        const clave = claveAlumno({ nombre, apellido1: op.datos.apellido1?.trim() ?? '', nia: op.datos.nia?.trim() ?? '' });
        if (buscarAlumno(db, curso, clave) !== undefined) { conflictos.push(`${nombre} ${op.datos.apellido1 ?? ''} ya está en ${curso}.`.replace(/\s+ya/, ' ya')); continue; }
        run('INSERT INTO alumnos (curso, nombre, apellido1, apellido2, nia) VALUES (?, ?, ?, ?, ?)', [curso, nombre, aSql(op.datos.apellido1?.trim()), aSql(op.datos.apellido2?.trim()), aSql(op.datos.nia?.trim())]);
      } else if (op.tipo === 'historico') {
        if (op.empresa.trim()) run('INSERT INTO historico VALUES (?, ?, ?, ?)', [op.curso, op.grupo, op.empresa.trim(), op.alumnos]);
      } else if (op.tipo === 'registro') {
        const r = op.r;
        run('INSERT INTO cambios (fecha, profesor, tipo, clave, nombre, cambio) VALUES (?, ?, ?, ?, ?, ?)', [r.fecha, aSql(r.quien), r.tipo, r.clave, aSql(r.nombre), r.texto]);
      } else if (op.tipo === 'reparto') {
        db.run(`UPDATE reparto SET ${op.campo} = ? WHERE curso = ? AND profesor = ?`, [aSql(op.valor) ?? 0, op.curso, op.profesor]);
        const k = db.getRowsModified();
        if (!k) conflictos.push(`No se encuentra a ${op.profesor} en el reparto de ${op.curso}.`); else cambios += k;
      }
    }
    db.exec('COMMIT');
  } catch (e) { db.exec('ROLLBACK'); throw e; }
  return { conflictos, cambios };
}

/** Crea una base de datos SQLite nueva con los datos leídos (por ejemplo, del Excel). */
export function crearSqlite(d: Datos): Uint8Array {
  const db = new (motor().Database)();
  try {
    db.exec(ESQUEMA);
    db.exec('BEGIN');
    db.run('INSERT INTO meta VALUES (?, ?), (?, ?), (?, ?)', ['curso_escolar', d.cursoEscolar, 'version_esquema', String(VERSION_ESQUEMA), 'creada', new Date().toISOString()]);
    d.cursos.forEach((c, i) => db.run('INSERT OR IGNORE INTO cursos VALUES (?, ?, ?)', [c.codigo, c.previstos, i]));
    const colsA = CAMPOS_ALUMNO.map(([, c]) => c), colsP = PASOS.map((p) => colPaso(p.clave));
    const insA = db.prepare(`INSERT INTO alumnos (curso, ${[...colsA, ...colsP].join(', ')}) VALUES (?${', ?'.repeat(colsA.length + colsP.length)})`);
    for (const a of d.alumnos) insA.run([a.curso, ...CAMPOS_ALUMNO.map(([campo]) => aSql((a as unknown as Record<string, unknown>)[campo])), ...PASOS.map((p) => (a.pasos[p.clave] ? 1 : 0))]);
    insA.free();
    const insE = db.prepare(`INSERT OR IGNORE INTO empresas (nombre, ${CAMPOS_EMPRESA.map(([, c]) => c).join(', ')}) VALUES (?${', ?'.repeat(CAMPOS_EMPRESA.length)})`);
    for (const e of d.empresas) insE.run([e.nombre, ...CAMPOS_EMPRESA.map(([campo]) => aSql((e as unknown as Record<string, unknown>)[campo]))]);
    insE.free();
    d.reparto.forEach((r, i) => db.run('INSERT OR IGNORE INTO reparto VALUES (?, ?, ?, ?, ?, ?, ?)', [r.curso, r.profesor, r.codigo || null, r.horas, r.peso, r.ajuste, i]));
    for (const h of d.historico) db.run('INSERT INTO historico VALUES (?, ?, ?, ?)', [h.curso, h.grupo, h.empresa, h.alumnos]);
    for (const r of d.cambios) db.run('INSERT INTO cambios (fecha, profesor, tipo, clave, nombre, cambio) VALUES (?, ?, ?, ?, ?, ?)', [r.fecha, aSql(r.quien), r.tipo, r.clave, aSql(r.nombre), r.texto]);
    db.exec('COMMIT');
    return db.export();
  } finally { db.close(); }
}
