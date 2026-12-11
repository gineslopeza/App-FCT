import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { apartados, compararVersiones, leerChangelog } from '../src/datos/novedades';

describe('novedades', () => {
  it('separa el CHANGELOG por versiones y se salta «Sin publicar» si está vacío', () => {
    const n = leerChangelog('# Novedades\n\n## [Sin publicar]\n\n## [0.2.0] - 2026-11-30\n\n### Interfaz\n\n- Uno\n- Dos\n  - Sub\n\n## [0.1.0] - 2026-11-27\n\n- Primera\n');
    expect(n.map((x) => x.version)).toEqual(['0.2.0', '0.1.0']);
    expect(n[0].fecha).toBe('2026-11-30');
    const a = apartados(n[0].cuerpo);
    expect(a[0].titulo).toBe('Interfaz');
    expect(a[0].puntos).toEqual([{ texto: 'Uno', nivel: 0 }, { texto: 'Dos', nivel: 0 }, { texto: 'Sub', nivel: 1 }]);
    expect(apartados(n[1].cuerpo)[0]).toMatchObject({ titulo: null, puntos: [{ texto: 'Primera', nivel: 0 }] });
  });
  it('marca la próxima versión cuando «Sin publicar» tiene cambios', () => {
    const n = leerChangelog('## [Sin publicar]\n\n- Algo\n\n## [0.2.0] - 2026-11-30\n\n- Otra\n');
    expect(n[0]).toMatchObject({ version: 'Sin publicar', proxima: true, fecha: null });
    expect(n[1].proxima).toBe(false);
  });
  it('compara versiones por números', () => {
    expect(compararVersiones('0.10.0', '0.9.3')).toBe(1);
    expect(compararVersiones('v0.2.1', '0.2.1')).toBe(0);
    expect(compararVersiones('0.2.0', '0.2.1')).toBe(-1);
  });
  it('lee el CHANGELOG real del repositorio', () => {
    const n = leerChangelog(readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8'));
    const pkg = JSON.parse(readFileSync(new URL('../package.json', import.meta.url), 'utf8')) as { version: string };
    expect(n.some((x) => x.version === pkg.version)).toBe(true);
    expect(n.every((x) => x.proxima || /^\d+\.\d+\.\d+$/.test(x.version))).toBe(true);
  });
});
