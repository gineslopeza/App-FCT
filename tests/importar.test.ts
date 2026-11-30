import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { abrirLibro, aplicarCambios } from '../src/datos/xlsx';
import { aCambios, leerDatos } from '../src/datos/modelo';
import { campoDeCabecera, cursoDe, opsDePlan, planificar, tablaDeCsv, tablasDeLibro, type Tabla } from '../src/datos/importar';

const demo = () => abrirLibro(new Uint8Array(readFileSync(new URL('../public/demo/FCT_demo.xlsx', import.meta.url))));

describe('importar empresas', () => {
  it('entiende los cursos escritos de varias formas', () => {
    expect(cursoDe('2023-24')).toBe('2023-2024');
    expect(cursoDe('ALUMNOS 22/23')).toBe('2022-2023');
    expect(cursoDe('2DAM 24_25')).toBe('2024-2025');
    expect(cursoDe('2021-2022')).toBe('2021-2022');
    expect(cursoDe('Curso 2020')).toBe('2020-2021');
    expect(cursoDe('Empresa')).toBeNull();
  });
  it('propone el campo de cada cabecera', () => {
    expect(['Empresa', 'Razón social', 'Teléfono', 'E-mail', 'Persona de contacto', 'Población', 'Nº alumnos', 'Convenio firmado', '2023-24', 'Alumnos 22/23', 'Tutor empresa', 'Email tutor empresa', 'Columna rara'].map(campoDeCabecera))
      .toEqual(['nombre', 'nombre', 'telefono', 'email', 'contacto', 'localidad', 'alumnos', 'convenio', 'alumnos:2023-2024', 'alumnos:2022-2023', 'contacto', 'email', '']);
  });
  it('lee CSV con comillas y «;»', () => {
    const t = tablaDeCsv('﻿Empresa;Email;Notas\r\n"A; B SL";a@b.es;"línea 1\nlínea 2"\r\nC;;\r\n');
    expect(t.cabeceras).toEqual(['Empresa', 'Email', 'Notas']);
    expect(t.filas[0]).toEqual(['A; B SL', 'a@b.es', 'línea 1\nlínea 2']);
    expect(t.filas[1]).toEqual(['C', null, null]);
  });
  it('agrupa por empresa, completa solo lo que falta y apunta el histórico sin repetir', () => {
    const d = leerDatos(demo());
    const existente = d.empresas[0];
    const t: Tabla = {
      hoja: 'Hoja1', filaCab: 1, cabeceras: ['Empresa', 'Email', 'Ciclo', 'Curso', 'Nº alumnos', 'Convenio'],
      filas: [
        ['Nueva Uno SL', 'uno@x.es', 'SMR', '2023-24', 2, 'sí'],
        ['NUEVA UNO, S.L.', null, 'DAM', '2023-24', 1, null],
        ['Nueva Uno SL', null, 'SMR', '2024-25', 3, null],
        [existente.nombre.toUpperCase(), 'nuevo@correo.es', 'SMR', '2022-23', 1, 'no'],
        [null, 'suelto@x.es', null, null, null, null],
      ],
    };
    const campos = t.cabeceras.map(campoDeCabecera);
    expect(campos).toEqual(['nombre', 'email', 'ciclos', 'curso', 'alumnos', 'convenio']);
    const plan = planificar(t, campos, d, null);
    expect(plan.nuevas).toHaveLength(1);
    expect(plan.nuevas[0]).toMatchObject({ nombre: 'Nueva Uno SL', datos: { email: 'uno@x.es', ciclos: 'SMR, DAM', convenio: 'Sí' } });
    expect(plan.sinNombre).toBe(1);
    // de la que ya existe solo se rellena lo vacío
    const comp = plan.completar.find((c) => c.empresa.id === existente.id);
    if (existente.email) expect(comp?.datos.email).toBeUndefined(); else expect(comp?.datos.email).toBe('nuevo@correo.es');
    expect(plan.historico.map((h) => [h.curso, h.grupo, h.empresa, h.alumnos])).toEqual([
      ['2022-2023', 'SMR', existente.nombre, 1], ['2023-2024', 'DAM', 'Nueva Uno SL', 1], ['2023-2024', 'SMR', 'Nueva Uno SL', 2], ['2024-2025', 'SMR', 'Nueva Uno SL', 3],
    ]);

    // se guarda en el Excel y, importado otra vez, no se repite nada
    const libro = demo();
    const { cambios, conflictos } = aCambios(d, libro, opsDePlan(plan, 'antiguo.xlsx'));
    expect(conflictos).toEqual([]);
    const nuevo = abrirLibro(aplicarCambios(libro, cambios));
    const d2 = leerDatos(nuevo);
    expect(d2.empresas.find((e) => e.nombre === 'Nueva Uno SL')).toMatchObject({ email: 'uno@x.es', convenio: 'Sí' });
    // la fila nueva lleva las fórmulas de la de encima (HAY QUE HABLAR…)
    const fNueva = d2.empresas.find((e) => e.nombre === 'Nueva Uno SL')!.fila;
    expect(nuevo.hojas.find((h) => h.nombre === d2.hojaEmpresas)!.celdas.get('Z' + fNueva)?.formula).toBe(true);
    // la tabla de EMPRESAS abarca todas las altas
    const tabla = Object.entries(nuevo.partes).find(([k, v]) => k.startsWith('xl/tables/') && new TextDecoder().decode(v).includes('Tabla5'))!;
    expect(new TextDecoder().decode(tabla[1])).toMatch(new RegExp(`ref="A3:[A-Z]+${Math.max(...d2.empresas.map((e) => e.fila))}"`));
    const otra = planificar(t, campos, d2, null);
    expect(otra.nuevas).toEqual([]);
    expect(otra.historico).toEqual([]);
    expect(otra.repetidas).toBe(4);
  });
  it('columnas por curso y una persona por fila', () => {
    const d = leerDatos(demo());
    const t: Tabla = { hoja: 'x', filaCab: 1, cabeceras: ['Empresa', '2022-23', '2023-24'], filas: [['Por Años SA', 1, 'x'], ['Por Años SA', null, 2]] };
    expect(planificar(t, t.cabeceras.map(campoDeCabecera), d, null).historico.map((h) => [h.curso, h.alumnos])).toEqual([['2022-2023', 1], ['2023-2024', 3]]);
    const t2: Tabla = { hoja: '2DAM 23_24', filaCab: 1, cabeceras: ['Alumno', 'Empresa'], filas: [['Ana', 'Una'], ['Luis', 'Una'], ['Eva', 'Otra']] };
    expect(planificar(t2, t2.cabeceras.map(campoDeCabecera), d, cursoDe(t2.hoja), '2DAM').historico.map((h) => [h.curso, h.grupo, h.empresa, h.alumnos]))
      .toEqual([['2023-2024', '2DAM', 'Otra', 1], ['2023-2024', '2DAM', 'Una', 2]]);
  });
  it('encuentra la fila de cabeceras de un Excel', () => {
    const t = tablasDeLibro(demo()).find((x) => x.hoja === 'EMPRESAS')!;
    expect(t.filaCab).toBe(3);
    expect(t.cabeceras.map(campoDeCabecera).slice(0, 3)).toEqual(['nombre', 'cif', 'sector']);
  });
});
