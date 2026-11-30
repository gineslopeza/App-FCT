import { readFileSync } from 'node:fs';
import { beforeAll, describe, expect, it } from 'vitest';
import { strFromU8, unzipSync } from 'fflate';
import { abrirLibro } from '../src/datos/xlsx';
import { leerDatos } from '../src/datos/modelo';
import { crearSqlite, iniciarSqlite } from '../src/datos/sqlite';
import { abrirDocumento, abrirDocumentoYa } from '../src/datos/documento';
import { describir, historialDe, registrosDe } from '../src/datos/historial';
import { opAlumno } from '../src/datos/derivados';

const excel = () => new Uint8Array(readFileSync(new URL('../public/demo/FCT_demo.xlsx', import.meta.url)));

describe('Historial de cambios', () => {
  beforeAll(async () => { await iniciarSqlite(); });

  it('describe los cambios con palabras', () => {
    expect(describir('p:form_tutor', true)).toBe('Hecho: Formación firmada por el tutor');
    expect(describir('fechaInicio', '2027-03-01')).toBe('Fecha de inicio: 01/03/2027');
    expect(describir('tutor', '')).toBe('Tutor de FE: borrado');
  });

  it('crea la hoja HISTORIAL en el Excel la primera vez y añade debajo después', async () => {
    const doc = await abrirDocumento(excel());
    expect(doc.datos.cambios).toEqual([]);
    const a = doc.datos.alumnos[0];
    const op = opAlumno(a, 'p:nuss_ok', true);
    const r1 = doc.aplicar([op, ...registrosDe([op], doc.datos, 'GINÉS', '2026-11-30 11:00')]);
    const partes = unzipSync(r1.bytes!);
    expect(strFromU8(partes['xl/workbook.xml'])).toContain('name="HISTORIAL"');
    expect(strFromU8(partes['[Content_Types].xml'])).toMatch(/PartName="\/xl\/worksheets\/sheet9\.xml"/);
    // se puede volver a leer y las demás hojas siguen igual
    const d1 = abrirDocumentoYa(r1.bytes!).datos;
    expect(d1.alumnos.length).toBe(doc.datos.alumnos.length);
    expect(historialDe(d1, 'alumno', a.id)).toEqual([{ fecha: '2026-11-30 11:00', quien: 'GINÉS', tipo: 'alumno', clave: a.id, nombre: expect.any(String), texto: 'Hecho: NUSS del alumno' }]);
    const op2 = opAlumno(a, 'tutor', 'RAÚL');
    const r2 = r1.documento.aplicar([op2, ...registrosDe([op2], d1, 'GINÉS', '2026-11-30 12:00')]);
    const d2 = abrirDocumentoYa(r2.bytes!).datos;
    expect(historialDe(d2, 'alumno', a.id).map((r) => r.texto)).toEqual(['Tutor de FE: RAÚL', 'Hecho: NUSS del alumno']);
    expect(leerDatos(abrirLibro(r2.bytes!)).cambios).toHaveLength(2);
  });

  it('guarda el historial también en SQLite y lo pasa al crear la base de datos', async () => {
    const doc = await abrirDocumento(crearSqlite(leerDatos(abrirLibro(excel()))));
    const a = doc.datos.alumnos[3];
    const op = opAlumno(a, 'empresa', 'Academia Pixel');
    const r = doc.aplicar([op, ...registrosDe([op], doc.datos, null, '2026-11-30 11:00')]);
    const d = abrirDocumentoYa(r.bytes!).datos;
    expect(historialDe(d, 'alumno', a.id)[0]).toMatchObject({ texto: 'Empresa: Academia Pixel', quien: '' });
    const otra = abrirDocumentoYa(crearSqlite(d)).datos;
    expect(otra.cambios).toEqual(d.cambios);
  });
});
