/** Novedades de cada versión, sacadas del CHANGELOG.md (se mete en la app al compilar). */
export type Novedad = { version: string; fecha: string | null; cuerpo: string; proxima: boolean };

export function leerChangelog(texto: string): Novedad[] {
  const out: Novedad[] = [];
  for (const p of texto.replace(/\r\n/g, '\n').split(/^## \[/m).slice(1)) {
    const m = p.match(/^([^\]]+)\](?:\s*-\s*(\d{4}-\d{2}-\d{2}))?[^\n]*\n([\s\S]*)$/);
    if (!m) continue;
    const cuerpo = m[3].trim();
    const proxima = /sin publicar/i.test(m[1]);
    if (proxima && !cuerpo) continue;
    out.push({ version: m[1].trim(), fecha: m[2] ?? null, cuerpo, proxima });
  }
  return out;
}

/** -1, 0 o 1 comparando versiones X.Y.Z (0.10.0 > 0.9.3). */
export function compararVersiones(a: string, b: string): number {
  const pa = a.replace(/^v/, '').split(/[.-]/).map((x) => Number(x) || 0), pb = b.replace(/^v/, '').split(/[.-]/).map((x) => Number(x) || 0);
  for (let i = 0; i < 3; i++) if ((pa[i] ?? 0) !== (pb[i] ?? 0)) return (pa[i] ?? 0) > (pb[i] ?? 0) ? 1 : -1;
  return 0;
}

/** Apartados («### Título» y sus puntos) de una versión. Los puntos pueden llevar subpuntos con sangría. */
export type Apartado = { titulo: string | null; puntos: { texto: string; nivel: number }[]; parrafos: string[] };
export function apartados(cuerpo: string): Apartado[] {
  const out: Apartado[] = [];
  let act: Apartado | null = null;
  for (const l of cuerpo.split('\n')) {
    if (!l.trim()) continue;
    if (l.startsWith('### ')) { act = { titulo: l.slice(4).trim(), puntos: [], parrafos: [] }; out.push(act); continue; }
    if (!act) { act = { titulo: null, puntos: [], parrafos: [] }; out.push(act); }
    const m = l.match(/^(\s*)[-*] (.*)$/);
    if (m) act.puntos.push({ texto: m[2].trim(), nivel: Math.min(2, Math.floor(m[1].length / 2)) });
    else if (act.puntos.length && /^\s+/.test(l)) act.puntos[act.puntos.length - 1].texto += ' ' + l.trim();
    else act.parrafos.push(l.trim());
  }
  return out.filter((a) => a.puntos.length || a.parrafos.length);
}
