# Novedades

## [Sin publicar]

### Correcciones

- Publicar desde Actions → Release → Run workflow con «patch», «minor» o «major» preparaba la versión en main pero no subía su etiqueta, y la compilación se paraba. Ahora la etiqueta se sube siempre, y si una ejecución anterior se cortó así, basta con volver a lanzarla con el número de versión (por ejemplo 0.3.0).

## [0.3.0] - 2026-12-11

### Versiones

- Pantalla «Versiones y novedades»: la lista de versiones a un lado y lo que trae cada una al otro, con la que estás usando marcada. Se abre desde el pie del menú («Versión X: ver novedades») o desde Ajustes.
- Después de cada actualización sale una vez «App FCT se ha actualizado a la versión X», con un botón para ver qué ha cambiado.
- La web se actualiza sola: cuando se publica una versión nueva en GitHub Pages, las pestañas abiertas lo notan (al volver a ellas o cada cinco minutos) y se recargan a los diez segundos. Si estás escribiendo, tienes una ventana abierta o queda algo por guardar, espera a que termines.

### Más sencilla

- Menú ordenado en tres grupos: «Tu trabajo» (Mi día, Alumnado y Empresas), «Coordinación» (Panel del centro, Reparto de tutorías y Listados) y «Ayuda».
- Panel del centro: lo que hay que resolver sale primero; el calendario y las cifras del curso, debajo.
- Ajustes más corto: la versión y las actualizaciones pasan a «Versiones y novedades».

### Cómo se hace en SAO

- Pantalla nueva «Cómo se hace una FE en SAO», en el menú: los pasos en ITACA SAO-Gestió en orden (datos del alumno, empresa, usuarios y centro de trabajo, convenio, formación, periodos, las cuatro confirmaciones, seguimiento, cese o interrupción y cierre), con quién hace cada uno, dónde está en SAO y qué casilla de la app se marca. Cada paso dice en cuántos alumnos está hecho.
- La explicación de cada paso en la ficha del alumno, «Mi día» y la guía de la primera vez enlazan con esta pantalla.

## [0.2.1] - 2026-12-01

### Empresas

- Importar empresas de otro Excel (por ejemplo, el de cursos pasados) o de un CSV, desde «Empresas». La app propone a qué dato corresponde cada columna y se puede cambiar; antes de guardar enseña cuántas empresas son nuevas, cuántas se completan y cuántas líneas de histórico se apuntan. De las empresas que ya están solo se rellena lo que falta, y si se importa dos veces no se repite nada.
- Histórico de alumnado por empresa: la hoja nueva «HISTÓRICO EMPRESAS» (curso, ciclo, empresa y alumnos) se suma a lo que sale de las hojas de otros cursos. En la ficha de cada empresa se ve el total y el detalle por curso.
- Convenio: cada empresa tiene «Convenio» (sí, en trámite o no) y la fecha de firma. En Empresas se ve cuántas tienen convenio y se puede filtrar por él. En el Excel son dos columnas nuevas al final de EMPRESAS, que la app añade la primera vez que se usan.
- Escribir a varias empresas a la vez, con las que haya en la lista (por ejemplo, las que tienen convenio o las que colaboraron otros años). La app no envía nada: abre el correo con las direcciones en copia oculta, en tandas si son muchas; copia las direcciones, o descarga una lista para la combinación de correspondencia de Word u Outlook, con un correo personal a cada empresa. Hay plantillas para pedir plazas, firmar el convenio y agradecer la colaboración. Al apuntarlo como enviado queda el contacto en cada empresa.
- Listado nuevo «Cartera de empresas»: contacto, convenio y alumnado de este curso y de los anteriores, para imprimir o abrir en Excel.
- Al dar de alta varias empresas a la vez, la tabla de EMPRESAS del Excel las abarca todas y cada fila nueva lleva las fórmulas de la de encima.

### Correcciones

- La web mostraba la versión anterior (v0.1.0) después de publicar la 0.2.0: el commit de la versión lo hace el robot de GitHub y eso no volvía a publicar la web. Ahora, al terminar una release, se vuelve a publicar la web con la versión nueva.

## [0.2.0] - 2026-11-30

### Más fácil de usar

- «Mi día»: cada tutor ve solo lo suyo (su alumnado con el paso que le toca, sus plazos y las empresas que lleva). Es la pantalla de entrada cuando ha dicho quién es.
- Los pasos de la tramitación usan su nombre completo y cada uno explica qué es y quién lo hace.
- Cartas y correos ya rellenados para revisar y enviar: confirmar la FE en SAO, recordatorio y advertencia del registro en SAO (alumnado) y petición de confirmación a la empresa. La app no envía nada: abre el correo, copia el texto o lo imprime.
- Historial de cambios en la ficha de cada alumno y empresa: quién cambió qué y cuándo. Se guarda en el propio fichero (hoja «HISTORIAL» del Excel, que la app crea la primera vez, o tabla `cambios` de SQLite).
- Listados para imprimir, guardar en PDF o descargar para Excel: FE sin confirmar, alumnado sin empresa o sin tutor, tutores con su alumnado y empresas con las que hablar.
- Menos color: «Sin empresa» y «Sin tutor» solo se resaltan si la FE empieza en menos de 45 días. En Empresas se explica qué son los asignados y las plazas, y el aviso dice cuántas plazas faltan.
- Guía corta la primera vez que se abre la app, que se puede volver a ver desde Ajustes.
- El panel general pasa a llamarse «Panel del centro».

### Base de datos: Excel o SQLite

- La app abre el Excel compartido de siempre o una base de datos SQLite (.sqlite). Reconoce el formato por el contenido del fichero.
- En Ajustes, «Crear base de datos SQLite con estos datos» pasa el Excel abierto a SQLite sin tocar el Excel.
- SQLite se guarda con el mismo cuidado que el Excel: comprueba si otro profesor ha guardado, une los cambios y escribe a un temporal antes de sustituir el fichero. Sirve también en una carpeta de OneDrive compartida.
- La demostración se puede probar en Excel o en SQLite.

### Interfaz

- Panel: cifras con su proporción, avisos agrupados (una línea por curso y plazo en lugar de una por alumno), próximas fechas límite e inicios, tramitación por fases con el paso que más falta, estado de la cartera de empresas y grupos con barras de avance.
- Búsqueda de alumnado y empresas desde cualquier pantalla (Ctrl+K o «/»).
- Contadores en el menú: avisos urgentes, empresas con las que hablar y alumnado sin empresa.
- Alumnado: columna «Siguiente paso» para marcarlo con un clic y vista «Por fases», con cada alumno en la fase de su primer paso pendiente. La búsqueda no distingue tildes.
- Empresas: ocupación de plazas de cada empresa y total de plazas libres.
- Reparto: avance de cada profesor (asignados frente a los que le tocan).
- Pantalla de inicio renovada, con la explicación de los dos formatos.
- Las pantallas se cargan al entrar en ellas y el motor de SQLite solo cuando se usa: la app arranca antes.
- Panel: calendario de las próximas diez semanas con una fila por grupo, el último día para confirmar la FE y el día en que empieza; un resumen de una frase con lo que hay que hacer hoy; y «¿Quién eres?» para ver primero tu alumnado y tus empresas.
- Ficha del alumno: la tramitación aparece primero, por fases, con el paso siguiente destacado.
- Confirmaciones breves al guardar, con «Deshacer» al marcar pasos, al aplicar la propuesta de tutores y al dar de alta alumnado o empresas.
- Empresas: los filtros son botones con su número, como en Alumnado, en lugar de tarjetas de cifras.
- Textos más claros (sin separadores de puntos), cursor, selección y barras de desplazamiento con los colores de la app, y mejor contraste en los textos de ejemplo de los campos.


### Primera versión

- Panel con lo urgente: avisos del plazo de 10 días para confirmar la FE, NUSS pendientes, alumnado menor de edad y sin empresa.
- Empresas: estado, plazas, responsable y próxima acción; filtro «Hay que hablar con ellas»; registro de contactos; alumnado de este curso y de otros años.
- Alumnado: tramitación de cada alumno (16 pasos en SAO), empresa, tutor, fechas y observaciones; marcar un paso a varios alumnos a la vez.
- Alta de alumnado pegando la lista de ITACA, columnas de Excel o nombres escritos a mano, con revisión antes de guardar; las filas nuevas llevan sus casillas y fórmulas.
- Reparto de tutorías por las horas del horario (sin la tutoría de grupo), con peso y ajuste editables y propuesta de tutores para el alumnado sin tutor.
- El Excel compartido en OneDrive es la base de datos: se guarda al momento y se combinan los cambios de varios profesores.
- Aplicación de escritorio para Windows con actualización automática, y versión web.
