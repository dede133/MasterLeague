# Portal deportivo público

Modo: Operate. Rutas: `/o/[organization]/[[...context]]`.
La dirección la fija el encargo de B03 y confirma el usuario: compacta y legible. Implementación en código; sin imágenes ni comps generadas.

## Direction contract

THESIS: consultar fútbol amateur con contexto explícito y filas de marcador alineadas. Las competiciones son datos, y el producto muestra solo lo que está disponible.

OWN-WORLD: superficies neutras frías, tinta oscura, cabecera de acento configurable. Tipografía Segoe UI de sistema, numerales tabulares, separadores finos, escudos tipográficos discretos y ningún efecto decorativo. Dirección fijada por el usuario; prevalece sobre la asignación del generador (ac86f703).

STORY: elegir organización y temporada, entrar en competición, seleccionar división/fase/grupo y consultar los partidos y la tabla publicada sintética sin perder el contexto. Una sección pendiente no parece un enlace disponible.

FIRST VIEWPORT: cabecera de organización, selectores de contexto, título y competiciones. En detalle: selectores, pestaña resumen y partidos. Escritorio con tabla lateral cuando existe; móvil con equipos y marcador antes de la clasificación. La firma de interacción es cambiar fase y ver nombres, encuentros, estados y tabla del mismo ámbito en una URL compartible.

FORM: la gramática deportiva solicitada por el usuario, con filas de equipos a dos líneas y marcador en columna fija. Las referencias aportadas son inspiración de jerarquía, no assets ni plantillas.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## B03.1 — refinamiento autorizado (prevalece sobre el primer encuadre)

THESIS: jugador y aficionado llegan a los partidos antes que a los controles; mantener rutas, dominio, motor y organizaciones anteriores.

OWN-WORLD: mismos neutros y acento configurable, cabecera blanca compacta con marca de organización, títulos de sección contenidos, números de marcador de 21–22 px, escudos SVG originales y filas de dos equipos. Sin nuevos efectos ni bibliotecas visuales.

STORY: organización en disclosure de cabecera y temporada discreta; divisiones y competiciones como enlaces generados desde PostgreSQL. Grupos y eliminatorias mantienen contexto y rutas existentes. Pendientes escritos y sin enlaces simulados.

FIRST VIEWPORT: en 390 px, cabecera de 64 px, rail desplazable de divisiones, título/pestañas y primeros equipos antes de 400 px. En escritorio, rail lateral de 196 px, listados y tabla publicada en paralelo; máximo 1720 px. Una competición sin tabla usa dos columnas de encuentros en vez de un lateral vacío.

FORM: refinamiento del sistema existente dirigido explícitamente por el usuario hacia densidad deportiva de FotMob. La firma de interacción son enlaces directos de división y tabla accesible desde la navegación móvil. Las filas agrupan fecha/jornada y guardan trazabilidad en detalles por grupo. Liga del Parque aporta 11 equipos/22 jornadas/110 partidos para evaluar la escala.

FINISH: unreviewed and undocumented is unfinished; this build ends with the finish review, the verdict, DESIGN.md, and every shipping raster carrying its provenance

## B04 — extensión funcional autorizada; conservar B03.1 aceptado

THESIS: consultar todos los partidos y la tabla del ámbito elegido sin perderse entre jornadas, equipos o fuentes. No realizar otro rediseño.

OWN-WORLD: mismos tokens, cabecera, rail, escudos, numerales y filas de B03.1. Solo controles deportivos necesarios y tabla completa. Sin assets raster, nuevas marcas ni decoraciones.

STORY: desde resumen entrar en calendario/resultados/clasificación; navegar jornadas anterior/siguiente/directa, filtrar equipo o abrir temporada agrupada, compartir URL y volver sin perder filtros. Descansos fuera de partidos; desconocidos explícitos. Ver publicada por defecto o cálculo B01 separado; diferencias con contexto temporal y cobertura, nunca corrección silenciosa.

FIRST VIEWPORT: contexto aceptado compacto, pestaña activa y controles etiquetados con primeros partidos visibles en móvil. Tabla móvil desplazable en su propia región con posición/equipo/PJ/puntos fijos y aviso de scroll; escritorio aprovecha la tabla completa. No se aplica el objetivo de resumen «primer partido antes de 400px» a páginas con controles de jornadas adicionales.

FORM: extensión en código de la dirección aceptada; ninguna comp nueva. Referencia visual principal Liga del Parque; A/B verifican reglas alternativas, discrepancias y aislamiento. Goleadores/B05 y cuadros completos/B06 siguen pendientes.

FINISH: capturas reales 390/768/1440/1920, revisión acotada, reviewer fresco y comprobación documental, sin ampliar el alcance.

## B05 — goleadores y consolidación; extensión de B03.1/B04 aceptados

THESIS: consultar goleadores de la publicación y encontrar un jugador o equipo sin alterar sus posiciones ni perder el contexto deportivo.

OWN-WORLD: mismos tokens, tablas compactas, escudos, números y navegación. Sin rediseño, fotos de jugadores ni elementos decorativos nuevos. Implementación en código, sin comp ni raster nuevos.

STORY: pestaña Goleadores operativa; filtro de equipo y búsqueda GET con URL, orden publicado o posiciones por goles explícitamente limitadas a las filas disponibles. Homónimos conservan filas distintas. Una publicación parcial no acredita plantillas completas; vacíos sin relleno. Resumen de tres filas bajo la clasificación solo si hay datos. Divisiones/temporadas/organizaciones comparten lectura y componentes; no clasificación de liga en navegación eliminatoria.

FIRST VIEWPORT: en 390×844, pestaña Goleadores completa y primer jugador visible antes de 700px; buscar/equipo etiquetados, cobertura breve y fuente antes de tabla. Equipo debajo del jugador en móvil; escritorio en columna propia. Resto del portal conserva jerarquía B04 y prioridad de resultados, encuentros y tabla.

FORM: tabla deportiva, cuatro columnas en escritorio y tres visuales en móvil con equipo bajo jugador. Posición y goles alineados, nombres largos envueltos, sin podio ni perfiles. Liga del Parque con 24/33/12 filas disponibles y A/B para vacíos/empates/temporadas. B06 y demás funciones siguen pendientes.

FINISH: capturas reales 390/768/1440/1920, revisión acotada, reviewer fresco y comprobación documental. Sin commits, pushes, publicaciones ni B06.
