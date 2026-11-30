# Novedades

## [Sin publicar]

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


### Primera versión

- Panel con lo urgente: avisos del plazo de 10 días para confirmar la FE, NUSS pendientes, alumnado menor de edad y sin empresa.
- Empresas: estado, plazas, responsable y próxima acción; filtro «Hay que hablar con ellas»; registro de contactos; alumnado de este curso y de otros años.
- Alumnado: tramitación de cada alumno (16 pasos en SAO), empresa, tutor, fechas y observaciones; marcar un paso a varios alumnos a la vez.
- Alta de alumnado pegando la lista de ITACA, columnas de Excel o nombres escritos a mano, con revisión antes de guardar; las filas nuevas llevan sus casillas y fórmulas.
- Reparto de tutorías por las horas del horario (sin la tutoría de grupo), con peso y ajuste editables y propuesta de tutores para el alumnado sin tutor.
- El Excel compartido en OneDrive es la base de datos: se guarda al momento y se combinan los cambios de varios profesores.
- Aplicación de escritorio para Windows con actualización automática, y versión web.
