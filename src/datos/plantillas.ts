import { FIRMAS, edadEn, fechaLarga, sumarDias } from './avisos';
import { nombreCompleto, type Alumno, type Empresa } from './modelo';

/**
 * Cartas y correos ya rellenados con los datos del alumno o de la empresa. Son BORRADORES: la app no envía nada;
 * se abren en el programa de correo, se copian o se imprimen, y el profesor los revisa antes.
 * Textos basados en las cartas de Dirección (recordatorio y advertencia del registro en SAO) y en la normativa de FE 2026-27.
 */
export type Borrador = { id: string; titulo: string; para: string; asunto: string; cuerpo: string };

export const firma = (tutor: string | null) => (tutor ? `${capital(tutor)}\nTutor/a de Formación en Empresa\nFlorida Cicles Formatius` : 'Tutoría de Formación en Empresa\nFlorida Cicles Formatius');
const capital = (s: string) => s.split(' ').map((p) => p.charAt(0).toUpperCase() + p.slice(1).toLowerCase()).join(' ');
const periodo = (a: Alumno) => (a.fechaInicio ? ` del ${fechaLarga(a.fechaInicio)}${a.fechaFin ? ` al ${fechaLarga(a.fechaFin)}` : ''}` : '');

export function borradoresAlumno(a: Alumno, tutor: string | null): Borrador[] {
  const nombre = nombreCompleto(a);
  const out: Borrador[] = [];
  const confirmada = FIRMAS.every((f) => a.pasos[f]);
  if (a.fechaInicio && !confirmada) {
    const limite = sumarDias(a.fechaInicio, -10);
    out.push({
      id: 'confirmar', titulo: 'Confirmar la FE en SAO', para: a.email, asunto: `Confirma tu Formación en Empresa en SAO antes del ${fechaLarga(limite)}`,
      cuerpo: `Hola, ${a.nombre}:

Tu Formación en Empresa${a.empresa ? ` en ${a.empresa}` : ''} empieza el ${fechaLarga(a.fechaInicio)}. Antes tienes que confirmarla en SAO.

La normativa obliga a que la FE esté confirmada por las cuatro partes (tutor, Dirección, empresa y tú) al menos 10 días naturales antes del inicio, es decir, antes del ${fechaLarga(limite)}. Si no, SAO la bloquea: no se te puede dar de alta en la Seguridad Social y no podrás empezar ni rellenar el diario.

Entra en SAO y confirma la formación siguiendo la guía de confirmación para el alumnado.${a.fechaNacimiento && edadEn(a.fechaNacimiento, a.fechaInicio) < 18 ? '\n\nComo serás menor de edad al empezar, antes de confirmar necesitas la autorización firmada por tu madre, padre o tutor legal. Tráemela cuanto antes.' : ''}

Si tienes cualquier problema, escríbeme hoy mismo.

Un saludo,
${firma(tutor)}`,
    });
  }
  out.push({
    id: 'recordatorio', titulo: 'Recordatorio del registro en SAO', para: a.email, asunto: 'Recordatorio: registro diario de actividades y horas en SAO',
    cuerpo: `Hola, ${a.nombre}:

Durante tu Formación en Empresa${a.empresa ? ` en ${a.empresa}` : ''}${periodo(a)} tienes que registrar de forma periódica y completa en SAO las actividades realizadas y las horas de cada jornada.

Este registro sirve para hacer el seguimiento de tu formación y para calcular las horas reales, que hacen falta para validar el periodo de FE y para el alta y la cotización en la Seguridad Social.

No registrar las actividades y las horas se considera un incumplimiento de las tareas obligatorias de la FE y puede ser motivo para que la formación se califique como NO APTA. El centro no se hace responsable de errores en la cotización que vengan de no haber registrado las horas a tiempo.

Te recomiendo hacerlo cada día, sin acumular, y comprobar que los datos son correctos.

Un saludo,
${firma(tutor)}`,
  });
  out.push({
    id: 'advertencia', titulo: 'Advertencia por no registrar en SAO', para: a.email, asunto: 'Advertencia por incumplimiento del registro en SAO (Formación en Empresa)',
    cuerpo: `Estimado/a ${nombre}:

Desde la Dirección de Florida Cicles Formatius se le informa de que se ha detectado un incumplimiento en el registro de actividades y horas en SAO, requisito obligatorio durante la Formación en Empresa${a.empresa ? ` en ${a.empresa}` : ''}.

Como se ha indicado en las comunicaciones anteriores, este registro es indispensable para el seguimiento de la formación, para validar las horas realizadas y para gestionar el alta y la cotización en la Seguridad Social.

Este escrito es un aviso formal. Se le insta a regularizar la situación de inmediato y a mantener el registro al día a partir de ahora.

Si el incumplimiento se repite, la Formación en Empresa podrá evaluarse como NO APTA, por considerarse una falta grave de las obligaciones del alumnado en este periodo.

Atentamente,

Dirección de Florida Cicles Formatius`,
  });
  return out;
}

/** Correo a la empresa para que confirme en SAO la FE de su alumnado antes del plazo. */
export function borradorEmpresa(e: Empresa, alumnos: Alumno[], tutor: string | null): Borrador {
  const pendientes = alumnos.filter((a) => a.fechaInicio && !FIRMAS.every((f) => a.pasos[f]));
  const lista = (pendientes.length ? pendientes : alumnos).map((a) => {
    const limite = a.fechaInicio ? sumarDias(a.fechaInicio, -10) : null;
    return `- ${nombreCompleto(a)} (${a.curso})${a.fechaInicio ? `: empieza el ${fechaLarga(a.fechaInicio)}${limite ? `; confirmar antes del ${fechaLarga(limite)}` : ''}` : ''}`;
  }).join('\n');
  return {
    id: 'empresa', titulo: 'Pedir a la empresa que confirme la FE', para: e.email,
    asunto: 'Confirmación en SAO de la Formación en Empresa de nuestro alumnado',
    cuerpo: `Buenos días${e.contacto ? `, ${e.contacto}` : ''}:

Gracias por acoger alumnado de Florida Cicles Formatius en ${e.nombre}.

Para que la Formación en Empresa pueda empezar, la empresa tiene que confirmarla en SAO. La normativa exige que esté confirmada por las cuatro partes (tutor del centro, Dirección, alumno y empresa) al menos 10 días naturales antes del inicio; si no, la aplicación la bloquea y no se puede dar de alta al alumnado en la Seguridad Social.

${lista || '- (Añada aquí el alumnado)'}

Le adjunto la guía de confirmación para empresas. Si tiene cualquier duda, puede escribirme o llamarme.

Un saludo,
${firma(tutor)}`,
  };
}

export const enlaceCorreo = (b: Borrador) => `mailto:${encodeURIComponent(b.para)}?subject=${encodeURIComponent(b.asunto)}&body=${encodeURIComponent(b.cuerpo)}`;
