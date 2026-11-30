import { PASOS, nombreCompleto, type Alumno, type Datos, type Empresa } from './modelo';

/**
 * Avisos según la normativa de FE 2026-27 (correos de la DGFP y de Dirección):
 * - La FE tiene que estar creada y confirmada por las cuatro partes (tutor, dirección, alumno y empresa)
 *   al menos 10 días naturales antes del inicio; si no, SAO la bloquea (sin alta en la SS ni diario).
 * - Sin NUSS no hay alta en la Seguridad Social.
 * - El alumnado menor de edad necesita la autorización firmada.
 */
export type TipoAviso = 'empezado' | 'vencido' | 'plazo' | 'nuss' | 'menor' | 'sinEmpresa';
export type Aviso = { nivel: 'urgente' | 'atencion' | 'info'; tipo: TipoAviso; texto: string; alumno?: Alumno; empresa?: Empresa; fecha?: string };

export const hoyISO = () => new Date().toISOString().slice(0, 10);
export const dias = (desde: string, hasta: string) => Math.round((Date.parse(hasta) - Date.parse(desde)) / 864e5);
export const sumarDias = (iso: string, n: number) => new Date(Date.parse(iso) + n * 864e5).toISOString().slice(0, 10);
export const FIRMAS = ['form_tutor', 'form_direccion', 'form_alumno', 'form_empresa'];

export function progreso(a: Alumno) {
  const hechos = PASOS.filter((p) => a.pasos[p.clave]).length;
  return { hechos, total: PASOS.length, siguiente: PASOS.find((p) => !a.pasos[p.clave]) ?? null };
}

export function avisosAlumno(a: Alumno, hoy = hoyISO()): Aviso[] {
  const out: Aviso[] = [];
  const nombre = nombreCompleto(a);
  if (a.fechaInicio) {
    const limite = sumarDias(a.fechaInicio, -10);
    const faltan = dias(hoy, limite);
    const confirmada = FIRMAS.every((f) => a.pasos[f]);
    if (!confirmada) {
      if (dias(hoy, a.fechaInicio) < 0) out.push({ nivel: 'urgente', tipo: 'empezado', texto: `${nombre} ha empezado sin la FE confirmada por las cuatro partes.`, alumno: a, fecha: a.fechaInicio });
      else if (faltan < 0) out.push({ nivel: 'urgente', tipo: 'vencido', texto: `${nombre}: ha pasado el plazo de 10 días (era el ${fechaLarga(limite)}). SAO bloquea la FE.`, alumno: a, fecha: limite });
      else if (faltan <= 21) out.push({ nivel: faltan <= 7 ? 'urgente' : 'atencion', tipo: 'plazo', texto: `${nombre}: la FE debe estar confirmada antes del ${fechaLarga(limite)} (quedan ${faltan} días).`, alumno: a, fecha: limite });
    }
    if (!a.nuss && dias(hoy, a.fechaInicio) <= 45) out.push({ nivel: 'atencion', tipo: 'nuss', texto: `${nombre}: falta el NUSS (sin él no hay alta en la Seguridad Social).`, alumno: a, fecha: a.fechaInicio });
    if (a.fechaNacimiento && edadEn(a.fechaNacimiento, a.fechaInicio) < 18) out.push({ nivel: 'info', tipo: 'menor', texto: `${nombre} será menor de edad al empezar: hace falta la autorización firmada.`, alumno: a, fecha: a.fechaInicio });
  }
  if (!a.empresa) out.push({ nivel: 'info', tipo: 'sinEmpresa', texto: `${nombre} no tiene empresa asignada.`, alumno: a });
  return out;
}

export function edadEn(nacimiento: string, fecha: string) {
  const [y, m, d] = nacimiento.split('-').map(Number);
  const [Y, M, D] = fecha.split('-').map(Number);
  return Y - y - (M < m || (M === m && D < d) ? 1 : 0);
}

/** ¿Hay que hablar con la empresa? Mismo criterio que la columna «HAY QUE HABLAR» del Excel. */
export function hayQueHablar(e: Empresa, asignados: number, hoy = hoyISO()): string | null {
  if (e.estado === 'Contactar') return 'Pendiente de contactar';
  if (e.estado === 'Pendiente respuesta') return 'Esperando su respuesta';
  if (e.fechaProxima && e.fechaProxima <= hoy) return e.proximaAccion ? `${e.proximaAccion} (${fechaLarga(e.fechaProxima)})` : `Acción pendiente desde el ${fechaLarga(e.fechaProxima)}`;
  if (e.plazas !== null && asignados > e.plazas) return `${asignados - e.plazas === 1 ? 'Falta 1 plaza' : `Faltan ${asignados - e.plazas} plazas`}: ${asignados} ${asignados === 1 ? 'alumno asignado' : 'alumnos asignados'} y ${e.plazas} ${e.plazas === 1 ? 'plaza ofrecida' : 'plazas ofrecidas'}`;
  return null;
}

export function todosLosAvisos(d: Datos, hoy = hoyISO()): Aviso[] {
  const orden = { urgente: 0, atencion: 1, info: 2 };
  return d.alumnos.flatMap((a) => avisosAlumno(a, hoy)).sort((a, b) => orden[a.nivel] - orden[b.nivel] || (a.fecha ?? '9').localeCompare(b.fecha ?? '9'));
}

export const fechaLarga = (iso: string | null | undefined) =>
  iso ? new Date(iso + 'T12:00').toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: iso.slice(0, 4) === String(new Date().getFullYear()) ? undefined : 'numeric' }) : '';

/**
 * Agrupa los avisos iguales (mismo tipo, curso y fecha) para no repetir diez veces la misma frase:
 * «2DAM · 10 alumnos: confirmar la FE antes del 4 dic».
 */
export type GrupoAvisos = { clave: string; nivel: Aviso['nivel']; tipo: TipoAviso; curso: string; fecha?: string; avisos: Aviso[] };
export function agruparAvisos(avisos: Aviso[]): GrupoAvisos[] {
  const m = new Map<string, GrupoAvisos>();
  for (const a of avisos) {
    const curso = a.alumno?.curso ?? '';
    const clave = `${a.tipo}|${curso}|${a.fecha ?? ''}|${a.nivel}`;
    const g = m.get(clave) ?? { clave, nivel: a.nivel, tipo: a.tipo, curso, fecha: a.fecha, avisos: [] };
    g.avisos.push(a); m.set(clave, g);
  }
  const orden = { urgente: 0, atencion: 1, info: 2 };
  return [...m.values()].sort((a, b) => orden[a.nivel] - orden[b.nivel] || (a.fecha ?? '9').localeCompare(b.fecha ?? '9') || a.curso.localeCompare(b.curso));
}

/** Frase de un grupo de avisos, sin repetir el nombre del curso ni de los alumnos. */
export function textoGrupo(g: GrupoAvisos, hoy = hoyISO()): string {
  const n = g.avisos.length;
  const quien = n === 1 && g.avisos[0].alumno ? nombreCompleto(g.avisos[0].alumno) : `${n} alumnos`;
  switch (g.tipo) {
    case 'empezado': return `${quien}: ${n === 1 ? 'ha empezado' : 'han empezado'} sin la FE confirmada por las cuatro partes`;
    case 'vencido': return `${quien}: el plazo de 10 días acabó el ${fechaLarga(g.fecha)} y SAO bloquea la FE`;
    case 'plazo': { const q = g.fecha ? dias(hoy, g.fecha) : 0; return `${quien}: confirmar la FE antes del ${fechaLarga(g.fecha)} (${q === 0 ? 'hoy' : q === 1 ? 'queda 1 día' : `quedan ${q} días`})`; }
    case 'nuss': return `${quien}: falta el NUSS para el alta en la Seguridad Social`;
    case 'menor': return `${quien}: ${n === 1 ? 'será menor' : 'serán menores'} de edad al empezar; hace falta la autorización firmada`;
    case 'sinEmpresa': return `${quien}: sin empresa asignada`;
  }
}
