import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { abrirLibro } from '../src/datos/xlsx';
import { claveAlumno, leerDatos } from '../src/datos/modelo';
import { crearSqlite, esSqlite, iniciarSqlite } from '../src/datos/sqlite';
import { abrirDocumento, abrirDocumentoYa } from '../src/datos/documento';
import { calcularReparto } from '../src/datos/reparto';

const excel = () => new Uint8Array(readFileSync(new URL('../public/demo/FCT_demo.xlsx', import.meta.url)));
const sinFilas = <T extends object>(xs: T[]) => xs.map((x) => { const { fila: _f, cols: _c, ...resto } = x as T & { fila: unknown; cols: unknown }; return resto; });

describe('SQLite', () => {
  beforeAll(async () => { await iniciarSqlite(); });

  it('pasa el Excel a SQLite sin perder datos', async () => {
    const d = leerDatos(abrirLibro(excel()));
    const bytes = crearSqlite(d);
    expect(esSqlite(bytes)).toBe(true);
    const doc = await abrirDocumento(bytes);
    expect(doc.formato).toBe('sqlite');
    const s = doc.datos;
    expect(s.cursoEscolar).toBe(d.cursoEscolar);
    expect(s.cursos.map((c) => [c.codigo, c.hoja, c.previstos])).toEqual(d.cursos.map((c) => [c.codigo, c.hoja, c.previstos]));
    expect(sinFilas(s.alumnos)).toEqual(sinFilas(d.alumnos));
    expect(sinFilas(s.empresas)).toEqual(sinFilas(d.empresas));
    expect(sinFilas(s.reparto)).toEqual(sinFilas(d.reparto));
    expect(s.historico).toEqual(d.historico);
    // el reparto da lo mismo con los dos formatos
    const r1 = calcularReparto(d.cursos, d.reparto, d.alumnos), r2 = calcularReparto(s.cursos, s.reparto, s.alumnos);
    expect(r2.profesores.map((p) => [p.profesor, p.total])).toEqual(r1.profesores.map((p) => [p.profesor, p.total]));
  });

  it('guarda cambios, altas y reparto buscando por clave', () => {
    const doc = abrirDocumentoYa(crearSqlite(leerDatos(abrirLibro(excel()))));
    const a = doc.datos.alumnos.find((x) => x.curso === '2DAM')!;
    const e = doc.datos.empresas[0];
    const r = doc.datos.reparto[0];
    const res = doc.aplicar([
      { tipo: 'alumno', id: a.id, hoja: a.hoja, fila: a.fila, clave: claveAlumno(a), campo: 'tutor', valor: 'SONIA' },
      { tipo: 'alumno', id: a.id, hoja: a.hoja, fila: a.fila, clave: claveAlumno(a), campo: 'p:form_tutor', valor: true },
      { tipo: 'alumno', id: a.id, hoja: a.hoja, fila: a.fila, clave: claveAlumno(a), campo: 'fechaInicio', valor: '2027-03-01' },
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'estado', valor: 'Asignada' },
      { tipo: 'empresa_nueva', nombre: 'Empresa Ñandú SL', datos: { localidad: 'Alzira', plazas: 2 } },
      { tipo: 'alumno_nuevo', hoja: a.hoja, datos: { nombre: 'Álvaro', apellido1: 'Prueba' } },
      { tipo: 'alumno_nuevo', hoja: a.hoja, datos: { nombre: a.nombre, apellido1: a.apellido1, nia: a.nia } },
      { tipo: 'reparto', curso: r.curso, profesor: r.profesor, campo: 'ajuste', valor: 1 },
    ]);
    expect(res.conflictos).toHaveLength(1); // el alumno repetido
    expect(res.bytes).not.toBeNull();
    const d2 = abrirDocumentoYa(res.bytes!).datos;
    const a2 = d2.alumnos.find((x) => x.id === a.id)!;
    expect([a2.tutor, a2.pasos.form_tutor, a2.fechaInicio]).toEqual(['SONIA', true, '2027-03-01']);
    expect(d2.empresas.find((x) => x.id === e.id)!.estado).toBe('Asignada');
    expect(d2.empresas.find((x) => x.nombre === 'Empresa Ñandú SL')!.plazas).toBe(2);
    expect(d2.alumnos.filter((x) => x.curso === '2DAM')).toHaveLength(doc.datos.alumnos.filter((x) => x.curso === '2DAM').length + 1);
    expect(d2.reparto.find((x) => x.curso === r.curso && x.profesor === r.profesor)!.ajuste).toBe(1);
    // con mayúsculas acentuadas (SQLite solo pasa a minúsculas el ASCII)
    const nuevo = d2.alumnos.find((x) => x.nombre === 'Álvaro')!;
    const res2 = abrirDocumentoYa(res.bytes!).aplicar([{ tipo: 'alumno', id: nuevo.id, hoja: nuevo.hoja, fila: nuevo.fila, clave: claveAlumno(nuevo), campo: 'empresa', valor: 'Empresa Ñandú SL' }]);
    expect(res2.conflictos).toEqual([]);
    expect(abrirDocumentoYa(res2.bytes!).datos.alumnos.find((x) => x.nombre === 'Álvaro')!.empresa).toBe('Empresa Ñandú SL');
  });

  it('rechaza una base de datos que no es de la app', async () => {
    const SQL = await iniciarSqlite();
    const db = new SQL.Database(); db.exec('CREATE TABLE x (a)'); const b = db.export(); db.close();
    await expect(abrirDocumento(b)).rejects.toThrow(/no es de App FCT/);
  });
});
