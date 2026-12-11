import type { ReactNode } from 'react';
import { AlertTriangle, Info } from 'lucide-react';
import { useApp } from '../datos/estado';
import { PASOS } from '../datos/modelo';
import { PageHeader } from '../componentes/ui';

/**
 * Cómo se hace una FE en ITACA SAO-Gestió, de principio a fin, en lenguaje llano.
 * Sale de las guías de Conselleria (empresas y formaciones), el diagrama del centro y las novedades del curso 2026-27.
 * Cada paso dice quién lo hace y qué casilla de la app se marca cuando está hecho.
 */
type PasoGuia = { titulo: string; quien: string; donde?: string; puntos: ReactNode[]; marca?: string[] };
type Etapa = { titulo: string; resumen: string; pasos: PasoGuia[] };

const ETAPAS: Etapa[] = [
  {
    titulo: 'Antes de empezar', resumen: 'Que el alumno pueda darse de alta en la Seguridad Social.',
    pasos: [
      {
        titulo: 'Revisa los datos del alumno', quien: 'Tutor/a de FE', donde: 'ITACA', marca: ['nuss_ok'],
        puntos: [
          <>Tiene que tener el <strong>NUSS</strong> (número de la Seguridad Social) y la formación básica de <strong>prevención de riesgos laborales</strong>. Sin ellos, SAO no deja confirmar.</>,
          <>Si es <strong>menor de edad</strong>, necesita la autorización firmada por su familia antes de confirmar.</>,
          <>Alumnado extracomunitario sin NUSS: firma el documento de información y queda cubierto por el seguro de CASER (póliza 50407644).</>,
        ],
      },
    ],
  },
  {
    titulo: 'La empresa y el convenio', resumen: 'Solo la primera vez que el centro trabaja con esa empresa.',
    pasos: [
      {
        titulo: 'Busca la empresa en SAO', quien: 'Tutor/a de FE', donde: 'SAO, Empresas', marca: ['empresa_asignada', 'empresa_sao'],
        puntos: [
          <>Marca <strong>«Ver todas las empresas»</strong>: si no, solo salen las que ya tienen convenio.</>,
          <>Si no está, pulsa <strong>«Nueva empresa»</strong> con el CIF, nombre, dirección, actividad y gerente. No puede haber dos con el mismo CIF.</>,
          <>Si es de la <strong>Generalitat</strong>, no la crees: pide el alta a formacio_empresa@gva.es con el asunto «Alta empresa GVA».</>,
        ],
      },
      {
        titulo: 'Da de alta a las personas y el centro de trabajo', quien: 'Tutor/a de FE', donde: 'SAO, detalle de la empresa',
        puntos: [
          <>Pestaña <strong>Usuarios</strong>: primero alguien con perfil <strong>coordinador</strong>, después el instructor o instructora que tendrá al alumno. Tienen que estar activos.</>,
          <>Pestaña <strong>Centro de trabajo</strong>: dirección, representante y la ubicación (con «Ver mapa» si no sabes la latitud y longitud).</>,
        ],
      },
      {
        titulo: 'Haz el convenio', quien: 'Tutor/a, empresa y Dirección', donde: 'SAO, pestaña Convenios', marca: ['convenio_vigor', 'conv_direccion', 'conv_empresa', 'conv_sao'],
        puntos: [
          <>Pon la fecha de inicio (la de fin sale sola) y <strong>genera la plantilla</strong> del convenio.</>,
          <>Lo firman la empresa y Dirección. Después <strong>sube el convenio firmado</strong> en la misma pestaña.</>,
          <>Sin convenio en vigor la empresa no aparece al crear la formación.</>,
        ],
      },
    ],
  },
  {
    titulo: 'La formación del alumno', resumen: 'Tiene que estar confirmada por las cuatro partes 10 días naturales antes de empezar.',
    pasos: [
      {
        titulo: 'Crea la formación', quien: 'Tutor/a de FE', donde: 'SAO, Formaciones, Añadir', marca: ['form_creada'],
        puntos: [
          <>Pestaña <strong>Formación</strong>: alumno, horas de prevención de riesgos, fechas de inicio y fin, horas totales y tipo de formación. Guarda <strong>sin marcar «Confirmación»</strong> todavía.</>,
          <>Si es una situación excepcional (fines de semana, festivos, julio, turno de noche, organismo público o movilidad), márcala en <strong>Motivos de autorización</strong>.</>,
          <>Ten preparados las fechas de cada alumno, el reparto de horas por módulo y el periodo.</>,
        ],
      },
      {
        titulo: 'Añade el periodo en la empresa', quien: 'Tutor/a de FE', donde: 'SAO, pestaña Periodos',
        puntos: [
          <>Empresa, centro de trabajo, instructor, fechas, <strong>horario de cada día</strong> y los módulos con sus horas.</>,
          <>La suma de horas de los módulos tiene que coincidir con las horas de la formación, o SAO no deja confirmar.</>,
          <>Si hace la FE en dos empresas a la vez (mañana y tarde), son dos periodos.</>,
        ],
      },
      {
        titulo: 'Confírmala como tutor', quien: 'Tutor/a de FE', donde: 'SAO, pestaña Formación', marca: ['form_tutor'],
        puntos: [
          <>Marca <strong>«Confirmación»</strong> y guarda. SAO comprueba el NUSS, la prevención de riesgos y las horas.</>,
          <>Después ya no se pueden cambiar los datos ni los periodos. Para corregir algo, Dirección tiene que <strong>anular las confirmaciones</strong>.</>,
        ],
      },
      {
        titulo: 'Dirección la confirma y la autoriza', quien: 'Dirección', donde: 'SAO', marca: ['form_direccion', 'form_autorizada'],
        puntos: [<>Avisa a Dirección en cuanto la hayas confirmado tú: también tiene que estar antes del plazo.</>],
      },
      {
        titulo: 'El alumno y la empresa la confirman', quien: 'Alumno/a y empresa', donde: 'SAO, con su usuario', marca: ['form_alumno', 'form_empresa'],
        puntos: [
          <>Cada uno entra en SAO y confirma. Mándales la guía de confirmación (la app tiene la carta preparada en la ficha del alumno).</>,
          <>Con esta están las cuatro confirmaciones. Tienen que estar <strong>al menos 10 días naturales antes del inicio</strong>; si no, SAO bloquea la FE y no hay alta en la Seguridad Social.</>,
        ],
      },
    ],
  },
  {
    titulo: 'Durante la FE', resumen: 'Seguimiento semanal en el diario de SAO.',
    pasos: [
      {
        titulo: 'Presenta al alumno en la empresa', quien: 'Tutor/a de FE',
        puntos: [<>El primer día, en persona. El alumno rellena el <strong>diario de SAO</strong> todos los días.</>],
      },
      {
        titulo: 'Revisa el diario y visita la empresa', quien: 'Tutor/a de FE', donde: 'SAO, Diario',
        puntos: [
          <>Revisa el diario <strong>dos veces por semana</strong>. A mitad de la FE, visita de seguimiento.</>,
          <>Si la FE se para y seguirá ese curso (otra empresa o causa sobrevenida), es una <strong>interrupción</strong>: se añade un periodo nuevo en la misma formación, sin esperar 10 días.</>,
          <>Si se acaba del todo, es un <strong>cese</strong>: se rellena el cese en SAO y se gestiona la baja con laboral.</>,
        ],
      },
    ],
  },
  {
    titulo: 'Al terminar', resumen: 'Evaluación y cierre.',
    pasos: [
      {
        titulo: 'Asigna y evalúa los resultados de aprendizaje', quien: 'Tutor/a y empresa', donde: 'SAO, Resultados de aprendizaje', marca: ['ra'],
        puntos: [
          <>Los resultados de aprendizaje se pueden añadir después de crear la formación si aún no estaban cargados.</>,
          <>La empresa evalúa en SAO y tú evalúas los resultados en ITACA para el acta.</>,
        ],
      },
      {
        titulo: 'Cierra la gestión', quien: 'Tutor/a de FE', marca: ['gestion_completa', 'laboral'],
        puntos: [<>Revisa el acta de evaluación y comunícalo al departamento de prácticas y laboral del centro.</>],
      },
    ],
  },
];

export default function GuiaSao() {
  const { datos } = useApp();
  const total = datos.alumnos.length;
  const hechos = (claves: string[]) => datos.alumnos.filter((a) => claves.every((c) => a.pasos[c])).length;
  let n = 0;

  return (
    <>
      <PageHeader title="Cómo se hace una FE en SAO">
        Los pasos en ITACA SAO-Gestió, en orden, con quién hace cada uno. Cuando termines uno, márcalo en la ficha del alumno.
      </PageHeader>

      <div className="mb-6 flex max-w-3xl items-start gap-3 rounded-lg border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900" role="note">
        <AlertTriangle size={18} className="mt-0.5 shrink-0" aria-hidden />
        <p><strong>La regla de los 10 días.</strong> Las cuatro confirmaciones (tutor, Dirección, alumno y empresa) tienen que estar 10 días naturales antes de empezar. Si se pasa el plazo, avisa enseguida a Dirección para que anule las confirmaciones y cambia las fechas.</p>
      </div>

      <div className="max-w-3xl space-y-10">
        {ETAPAS.map((e) => (
          <section key={e.titulo} aria-labelledby={`etapa-${e.titulo}`}>
            <h2 id={`etapa-${e.titulo}`} className="text-lg font-bold text-slate-900">{e.titulo}</h2>
            <p className="muted mb-4">{e.resumen}</p>
            <ol className="space-y-3">
              {e.pasos.map((p) => {
                n += 1;
                const h = p.marca && total ? hechos(p.marca) : null;
                const nombres = p.marca?.map((c) => PASOS.find((x) => x.clave === c)?.label).filter(Boolean) as string[] | undefined;
                return (
                  <li key={p.titulo} className="card flex gap-4 p-4">
                    <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-blue-50 text-sm font-bold tabular-nums text-blue-800" aria-hidden>{n}</span>
                    <div className="min-w-0 flex-1">
                      <h3 className="font-bold text-slate-900"><span className="sr-only">Paso {n}: </span>{p.titulo}</h3>
                      <p className="mt-0.5 text-xs text-slate-600">{p.quien}{p.donde ? `, en ${p.donde}` : ''}</p>
                      <ul className="mt-2 space-y-1.5 text-[15px] leading-relaxed text-slate-700">
                        {p.puntos.map((x, i) => <li key={i} className="flex gap-2"><span className="mt-2.5 size-1.5 shrink-0 rounded-full bg-slate-400" aria-hidden /><span>{x}</span></li>)}
                      </ul>
                      {nombres && nombres.length > 0 && (
                        <p className="mt-3 border-t border-slate-200 pt-2 text-xs text-slate-600">
                          En la app se marca {nombres.map((x) => `«${x}»`).join(', ')}.
                          {h !== null && <> <a className="font-semibold text-blue-700 underline" href="#/alumnado">{h === total ? 'Hecho en todo el alumnado' : `Hecho en ${h} de ${total} alumnos`}</a></>}
                        </p>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          </section>
        ))}
        <p className="flex items-center gap-1.5 text-xs text-slate-600">
          <Info size={13} aria-hidden /> Fuente: guías de Conselleria para empresas y formaciones, diagrama de FE del centro y novedades del curso 2026-27. SAO no se toca desde la app.
        </p>
      </div>
    </>
  );
}
