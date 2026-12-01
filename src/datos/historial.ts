import { PASOS, nombreCompleto, type Datos, type Operacion, type Registro } from './modelo';

/**
 * Historial de cambios: cada cambio que se hace desde la app deja una línea con la fecha, el profesor
 * (el de «¿Quién eres?» en ese equipo) y lo que ha cambiado. Se guarda en el propio fichero, junto con el cambio:
 * en la hoja «HISTORIAL» del Excel o en la tabla `cambios` de SQLite.
 */

const CAMPOS: Record<string, string> = {
  nombre: 'Nombre', apellido1: 'Primer apellido', apellido2: 'Segundo apellido', nia: 'NIA', nif: 'NIF', nuss: 'NUSS', email: 'Correo',
  empresa: 'Empresa', tutor: 'Tutor de FE', fechaInicio: 'Fecha de inicio', fechaFin: 'Fecha de fin', horas: 'Horas', fechaNacimiento: 'Fecha de nacimiento',
  estado: 'Estado', plazas: 'Plazas', responsable: 'Responsable', proximaAccion: 'Próxima acción', fechaProxima: 'Fecha de la próxima acción',
  contacto: 'Persona de contacto', telefono: 'Teléfono', localidad: 'Localidad', sector: 'Sector', ciclos: 'Ciclos', cif: 'CIF', direccion: 'Dirección',
  ultimoContacto: 'Último contacto', cargo: 'Cargo', convenio: 'Convenio', fechaConvenio: 'Fecha del convenio', cursosColaborados: 'Cursos en que ha colaborado',
};
const LARGOS = new Set(['observaciones']);
const esFecha = (campo: string) => /^fecha|Contacto$/.test(campo) && campo !== 'contacto';
const fechaTexto = (iso: string) => (/^\d{4}-\d{2}-\d{2}$/.test(iso) ? `${iso.slice(8, 10)}/${iso.slice(5, 7)}/${iso.slice(0, 4)}` : iso);

/** «2026-11-30 11:58», en hora local: se ordena bien como texto y se lee bien en el Excel. */
export function ahora(d = new Date()) {
  const z = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())} ${z(d.getHours())}:${z(d.getMinutes())}`;
}

/** Qué ha cambiado, en una frase corta. */
export function describir(campo: string, valor: unknown): string {
  if (campo.startsWith('p:')) {
    const p = PASOS.find((x) => x.clave === campo.slice(2));
    return `${valor ? 'Hecho' : 'Pendiente otra vez'}: ${p?.label ?? campo.slice(2)}`;
  }
  if (LARGOS.has(campo)) return 'Cambia las observaciones';
  const nombre = CAMPOS[campo] ?? campo;
  if (valor === null || valor === undefined || valor === '') return `${nombre}: borrado`;
  return `${nombre}: ${esFecha(campo) ? fechaTexto(String(valor)) : String(valor)}`;
}

/** Las líneas de historial que corresponden a unas operaciones. */
export function registrosDe(ops: Operacion[], datos: Datos, quien: string | null, fecha = ahora()): Operacion[] {
  const out: Operacion[] = [];
  const base = { fecha, quien: quien ?? '' };
  for (const op of ops) {
    let r: Registro | null = null;
    if (op.tipo === 'alumno') {
      const a = datos.alumnos.find((x) => x.id === op.id);
      r = { ...base, tipo: 'alumno', clave: op.id, nombre: a ? nombreCompleto(a) : op.clave, texto: describir(op.campo, op.valor) };
    } else if (op.tipo === 'empresa') {
      const e = datos.empresas.find((x) => x.id === op.id);
      r = { ...base, tipo: 'empresa', clave: op.id, nombre: e?.nombre ?? op.id, texto: op.campo === 'observaciones' ? 'Registra un contacto o cambia las observaciones' : describir(op.campo, op.valor) };
    } else if (op.tipo === 'empresa_nueva') {
      r = { ...base, tipo: 'empresa', clave: op.nombre.trim().toLowerCase(), nombre: op.nombre.trim(), texto: op.nota ?? 'Alta en la cartera de empresas' };
    } else if (op.tipo === 'alumno_nuevo') {
      const d = { nombre: op.datos.nombre.trim(), apellido1: op.datos.apellido1?.trim() ?? '', apellido2: op.datos.apellido2?.trim() ?? '', nia: op.datos.nia?.trim() ?? '' };
      r = { ...base, tipo: 'alumno', clave: `${op.hoja}#${d.nia || d.nombre + ' ' + d.apellido1}`, nombre: nombreCompleto(d), texto: `Alta en ${op.hoja.split(' ')[0]}` };
    }
    if (r) out.push({ tipo: 'registro', r });
  }
  return out;
}

/** Historial de un alumno o una empresa, del más reciente al más antiguo. */
export const historialDe = (datos: Datos, tipo: Registro['tipo'], clave: string) =>
  datos.cambios.filter((r) => r.tipo === tipo && r.clave === clave).reverse();

/** «30 nov, 11:58» (o «30 nov 2025, 11:58» si no es de este año). */
export function cuando(fecha: string) {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?: (\d{2}:\d{2}))?/.exec(fecha);
  if (!m) return fecha;
  const d = new Date(`${m[1]}-${m[2]}-${m[3]}T12:00`);
  const dia = d.toLocaleDateString('es-ES', { day: 'numeric', month: 'short', year: +m[1] === new Date().getFullYear() ? undefined : 'numeric' });
  return m[4] ? `${dia}, ${m[4]}` : dia;
}
