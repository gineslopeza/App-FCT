import { describe, expect, it } from 'vitest';
import { csvCombinar, direcciones, opsEnviado, rellenar, tandasCco } from '../src/datos/correos';
import type { Empresa } from '../src/datos/modelo';

const empresa = (x: Partial<Empresa>): Empresa => ({
  id: (x.nombre ?? 'e').toLowerCase(), fila: 4, nombre: 'E', cif: '', sector: '', localidad: '', direccion: '', contacto: '', cargo: '', telefono: '', email: '',
  ciclos: '', cursosColaborados: '', plazas: null, estado: '', observaciones: '', ultimoContacto: null, responsable: '', proximaAccion: '', fechaProxima: null,
  convenio: '', fechaConvenio: null, cols: {}, ...x,
});

describe('correos a varias empresas', () => {
  it('saca las direcciones de una celda, sin repetir', () => {
    expect(direcciones('Ana <ana@x.es>; rrhh@X.es / ana@x.es')).toEqual(['ana@x.es', 'rrhh@x.es']);
    expect(direcciones('no tiene')).toEqual([]);
  });
  it('rellena las marcas', () => {
    const e = empresa({ nombre: 'Ñandú SL', contacto: 'María José Pérez', ciclos: 'SMR' });
    expect(rellenar('{saludo}: en {empresa} ({ciclos})', e)).toBe('Buenos días, María: en Ñandú SL (SMR)');
    expect(rellenar('{saludo}: en {empresa}', null)).toBe('Buenos días: en su empresa');
  });
  it('reparte el CCO en tandas que caben en un enlace', () => {
    const dirs = Array.from({ length: 100 }, (_, i) => `contacto${i}@empresa${i}.es`);
    const t = tandasCco(dirs, 'Asunto', 'Texto corto');
    expect(t.flatMap((x) => x.direcciones)).toEqual(dirs);
    for (const x of t) { expect(x.enlace.length).toBeLessThanOrEqual(1900); expect(x.conTexto).toBe(true); expect(x.enlace).toMatch(/^mailto:\?subject=/); }
    expect(t.length).toBeGreaterThan(1);
    // un texto que no cabe va sin cuerpo
    expect(tandasCco(dirs.slice(0, 3), 'A', 'x'.repeat(3000))[0].conTexto).toBe(false);
  });
  it('CSV para combinar correspondencia: una fila por dirección, con el texto de cada empresa', () => {
    const csv = csvCombinar([empresa({ nombre: 'A; B', contacto: 'Luis', email: 'a@a.es; b@a.es' }), empresa({ nombre: 'Sin correo' })], 'Hola {empresa}', '{saludo}:\nTexto', [{ curso: '2024-2025', grupo: 'SMR', empresa: 'a; b', alumnos: 2 }]);
    const lineas = csv.replace(/^﻿/, '').split('\r\n');
    expect(lineas).toHaveLength(3);
    expect(lineas[1]).toContain('"A; B";Luis;Buenos días, Luis;a@a.es');
    expect(lineas[1]).toContain(';2;"Hola A; B";"Buenos días, Luis:\nTexto"');
  });
  it('al apuntar el envío, deja el contacto y pasa «Contactar» a «Pendiente respuesta»', () => {
    const ops = opsEnviado([empresa({ nombre: 'A', estado: 'Contactar', observaciones: 'antes' }), empresa({ nombre: 'B', estado: 'Asignada' })], 'Plazas', 'GINÉS', '2026-11-30');
    expect(ops).toContainEqual(expect.objectContaining({ id: 'a', campo: 'observaciones', valor: 'antes\n30/11/26 GINÉS (correo a varias empresas): Plazas' }));
    expect(ops).toContainEqual(expect.objectContaining({ id: 'a', campo: 'estado', valor: 'Pendiente respuesta' }));
    expect(ops.filter((o) => o.tipo === 'empresa' && o.id === 'b' && o.campo === 'estado')).toEqual([]);
  });
});
