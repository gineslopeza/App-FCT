import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { strFromU8 } from 'fflate';
import { abrirLibro, aplicarCambios, hoja, valor } from '../src/datos/xlsx';
import { aCambios, leerDatos, normConvenio, type Operacion } from '../src/datos/modelo';
import { crearSqlite, iniciarSqlite } from '../src/datos/sqlite';
import { abrirDocumentoYa } from '../src/datos/documento';

const bytesDemo = () => new Uint8Array(readFileSync(new URL('../public/demo/FCT_demo.xlsx', import.meta.url)));
const demo = () => abrirLibro(bytesDemo());

describe('convenio de las empresas', () => {
  it('entiende lo que haya escrito', () => {
    expect(normConvenio('sí')).toBe('Sí');
    expect(normConvenio('X')).toBe('Sí');
    expect(normConvenio('Firmado 2024')).toBe('Sí');
    expect(normConvenio('en trámite')).toBe('En trámite');
    expect(normConvenio('pendiente de firma')).toBe('En trámite');
    expect(normConvenio('no')).toBe('No');
    expect(normConvenio('')).toBe('');
    expect(normConvenio(null)).toBe('');
  });

  it('añade las columnas CONVENIO y FECHA CONVENIO al final de la tabla la primera vez', () => {
    const libro = demo();
    const d = leerDatos(libro);
    expect(d.colsEmpresas.convenio).toBeUndefined();
    const e = d.empresas[0];
    const ops: Operacion[] = [
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'convenio', valor: 'Sí' },
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'fechaConvenio', valor: '2026-10-15' },
    ];
    const { cambios, conflictos } = aCambios(d, libro, ops);
    expect(conflictos).toEqual([]);
    const nuevo = abrirLibro(aplicarCambios(libro, cambios));
    const d2 = leerDatos(nuevo);
    expect(d2.colsEmpresas.convenio).toBe('AA');
    expect(d2.colsEmpresas.fechaConvenio).toBe('AB');
    expect(d2.empresas[0].convenio).toBe('Sí');
    expect(d2.empresas[0].fechaConvenio).toBe('2026-10-15');
    // la tabla se ensancha con las dos columnas nuevas
    const tabla = strFromU8(Object.entries(nuevo.partes).find(([k, v]) => k.startsWith('xl/tables/') && strFromU8(v).includes('Tabla5'))![1]);
    expect(tabla).toMatch(/<table\s[^>]*ref="A3:AB\d+"/);
    expect(tabla).toContain('name="CONVENIO"');
    expect(tabla).toContain('name="FECHA CONVENIO"');
    expect(/<tableColumns count="(\d+)"/.exec(tabla)![1]).toBe('28');
    // la cabecera copia el estilo de la de su izquierda
    const xml = strFromU8(nuevo.partes[hoja(nuevo, d.hojaEmpresas!)!.ruta]);
    const estilo = (ref: string) => new RegExp(`<c r="${ref}"[^>]*?s="(\\d+)"`).exec(xml)?.[1];
    expect(estilo('AA3')).toBe(estilo('Z3'));
    // la fecha toma el formato de fecha de ÚLTIMO CONTACTO
    expect(estilo('AB' + e.fila)).toBeDefined();
    expect(estilo('AB' + e.fila)).toBe(estilo(d.colsEmpresas.ultimoContacto + e.fila));
    // y la segunda vez ya usa la columna que hay
    const e2 = d2.empresas[1];
    const r2 = aCambios(d2, nuevo, [{ tipo: 'empresa', id: e2.id, fila: e2.fila, campo: 'convenio', valor: 'En trámite' }]);
    expect(r2.cambios).toHaveLength(1);
    expect(r2.cambios[0].celda).toBe('AA' + e2.fila);
  });

  it('da de alta empresas con convenio', () => {
    const libro = demo();
    const d = leerDatos(libro);
    const { cambios } = aCambios(d, libro, [{ tipo: 'empresa_nueva', nombre: 'Convenios SL', datos: { email: 'a@b.es', convenio: 'Sí' } }]);
    const d2 = leerDatos(abrirLibro(aplicarCambios(libro, cambios)));
    expect(d2.empresas.at(-1)).toMatchObject({ nombre: 'Convenios SL', email: 'a@b.es', convenio: 'Sí' });
  });
});

describe('histórico de empresas', () => {
  it('apunta alumnos de otros cursos en la hoja «HISTÓRICO EMPRESAS» y los lee', () => {
    const libro = demo();
    const d = leerDatos(libro);
    const antes = d.historico.length;
    const { cambios } = aCambios(d, libro, [
      { tipo: 'historico', curso: '2023-2024', grupo: 'SMR', empresa: 'Empresa Antigua SL', alumnos: 2 },
      { tipo: 'historico', curso: '2024-2025', grupo: 'DAM', empresa: 'Empresa Antigua SL', alumnos: 1 },
    ]);
    const nuevo = abrirLibro(aplicarCambios(libro, cambios));
    expect(valor(hoja(nuevo, 'HISTÓRICO EMPRESAS'), 'A1')).toBe('CURSO');
    const d2 = leerDatos(nuevo);
    expect(d2.historico).toHaveLength(antes + 2);
    expect(d2.historico.filter((h) => h.empresa === 'Empresa Antigua SL').map((h) => [h.curso, h.grupo, h.alumnos])).toEqual([['2023-2024', 'SMR', 2], ['2024-2025', 'DAM', 1]]);
  });
});

describe('SQLite: convenio e histórico', () => {
  beforeAll(async () => { await iniciarSqlite(); });
  it('guarda el convenio y el histórico', () => {
    const doc = abrirDocumentoYa(crearSqlite(leerDatos(demo())));
    const e = doc.datos.empresas[0];
    const res = doc.aplicar([
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'convenio', valor: 'Sí' },
      { tipo: 'empresa', id: e.id, fila: e.fila, campo: 'fechaConvenio', valor: '2026-10-15' },
      { tipo: 'historico', curso: '2023-2024', grupo: 'SMR', empresa: e.nombre, alumnos: 3 },
    ]);
    expect(res.conflictos).toEqual([]);
    const d2 = abrirDocumentoYa(res.bytes!).datos;
    expect(d2.empresas[0]).toMatchObject({ convenio: 'Sí', fechaConvenio: '2026-10-15' });
    expect(d2.historico.some((h) => h.empresa === e.nombre && h.alumnos === 3)).toBe(true);
  });
  it('añade las columnas nuevas a una base de datos de antes', async () => {
    const SQL = await iniciarSqlite();
    const db = new SQL.Database(crearSqlite(leerDatos(demo())));
    db.run('ALTER TABLE empresas DROP COLUMN convenio'); db.run('ALTER TABLE empresas DROP COLUMN fecha_convenio');
    const vieja = db.export(); db.close();
    const doc = abrirDocumentoYa(vieja);
    const e = doc.datos.empresas[0];
    expect(e.convenio).toBe('');
    const res = doc.aplicar([{ tipo: 'empresa', id: e.id, fila: e.fila, campo: 'convenio', valor: 'No' }]);
    expect(abrirDocumentoYa(res.bytes!).datos.empresas[0].convenio).toBe('No');
  });
});
