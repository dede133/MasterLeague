# B05 — goleadores y consolidación de divisiones

2026-12-04. B04 aceptado funcionalmente; B05 implementado para revisión con la dirección B03.1. Sin cambios de esquema, dominio deportivo ni motor B02. Sin nuevas dependencias, perfiles o estadísticas avanzadas. No se realizan commits, pushes ni publicaciones; B06 no iniciado.

## 1. Funcionalidades implementadas

Página completa de goleadores por competición/fase/grupo con posición, nombre publicado, equipo/escudo, goles, temporada, competición, corte, fecha publicada y procedencia por publicación/fila. Filtros de equipo y búsqueda, posiciones publicadas y cálculo por goles separados, vacíos y URL compartible. Pestaña operativa, enlaces entre divisiones y resumen de tres filas bajo clasificación cuando existen datos. Se conservan calendario, resultados, clasificación y sus controles.

Enlaces directos de la base local de trabajo:

- [Primera División](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/302904cd-289d-48b8-a512-e04113f8cae4/goleadores)
- [Segunda División](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/df7d745b-2d14-4894-8337-2a49f1ce1f5d/goleadores)
- [Tercera División](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/ee4d8d4f-47f5-408f-b363-fede882c9c6e/goleadores)

Los UUID de otra base importada pueden variar; los enlaces de la aplicación se resuelven desde PostgreSQL.

## 2. Componentes reutilizados

`Portal`, `SportsPage`, `ContextSelect`, `SectionHeading`, `EmptyState`, `TeamIdentity`, tablas semánticas y disclosures conservan sus responsabilidades. `ScorersPage`, su tabla y `ScorersSummary` añaden solo la presentación requerida. `CompetitionTabs` mantiene la pestaña activa dentro del scroll horizontal sin desplazar el documento. `application/scorers-view.ts` prepara posiciones/filtros; la UI no importa fixtures deportivos.

La consulta de metadatos de rankings existente se reutiliza para ambos tipos; filas con evidencia se leen por conjunto dentro del contexto. Sin N+1, consultas por jugador o datos deportivos de otras organizaciones. [Arquitectura](ARCHITECTURE.md) y [sistema visual](DESIGN_SYSTEM.md).

## 3. Rankings, posiciones y empates

Se elige la publicación más reciente del ámbito por fecha publicada y observación, con ID como desempate estable de presentación; no se mezclan snapshots ni grupos. El orden predeterminado usa posiciones publicadas cuando existen. Un rango ausente se conserva como guion en ese modo. Si no se publicaron posiciones, la vista inicial identifica el cálculo por goles.

«Por goles» calcula posiciones entre las **filas disponibles**, compartiendo puesto cuando empatan y conservando saltos posteriores. Se calcula antes de filtrar y nunca sustituye valores publicados. Una selección parcial no permite afirmar una posición global en toda la competición; el aviso de cobertura es visible y los detalles amplían sus límites.

Cada fila mantiene ID, equipo, clave de fuente y evidencia. Homónimos no se fusionan; filas con una clave compartida y equipos distintos tampoco se suman ni permiten inferir un traspaso. No hay identidad global de jugador, partidos jugados individuales ni eventos de gol. No se calculan medias o estadísticas desde marcadores colectivos. Equipos/nombres largos envuelven y un equipo desconocido se identifica como no informado.

## 4. Filtros y búsquedas

Sufijo `/goleadores` en las rutas existentes. Parámetros `equipo=UUID`, `buscar=texto` y `orden=publicado|goles`. Búsqueda GET etiquetada, sin distinguir mayúsculas/acentos, máximo 100 caracteres; conserva el nombre original. Filtro por equipos del contexto, combinación con búsqueda, limpiar, recarga y atrás/adelante comprobados. Los filtros conservan posiciones y no eliminan la publicación o su evidencia.

Cambiar división conserva el apartado y limpia filtros incompatibles; organización/temporada reinician el ámbito dependiente. Parámetros repetidos, búsqueda excesiva, orden no soportado o equipo ajeno muestran selección no válida con restablecimiento. Filtros de jornadas/fuente de tabla no se aceptan en goleadores y viceversa.

## 5. Validación de todas las divisiones

| División | Equipos | Jornadas | Partidos de temporada | Goleadores disponibles                         |
| -------- | ------- | -------- | --------------------- | ---------------------------------------------- |
| Primera  | 8       | 14       | 56                    | 24 filas, 8 equipos                            |
| Segunda  | 11      | 22       | 110                   | 33 filas, 11 equipos, una posición desconocida |
| Tercera  | 8       | 14       | 56                    | 12 filas, 6 equipos; anterior de 24 conservada |

Mismos lectores, rutas y componentes, sin bifurcación por nombre de división. Cada división tiene un caso funcional de resumen→goleadores→calendario/selección de jornada/equipo→resultados→clasificación publicada/calculada→otra división con filtros reiniciados. A mantiene dos goleadores empatados; B verifica otras temporadas y ausencia de ranking. Copa/grupos conservan sus ámbitos y vacíos. En eliminatorias no se ofrece clasificación de liga en navegación ni una tarjeta vacía de liga; el acceso directo antiguo explica su incompatibilidad.

## 6. Datos sintéticos

Adaptador versión 2 con contrato B02 v1: **552 registros**, frente a 539. Aplicación en la base de trabajo: 13 creados, 8 actualizados, 531 sin cambios, cero errores. Añade selección de tercera con doce filas, homónimos con claves distintas, nombre largo y posición no informada. Se conserva el histórico de publicación, equipos, calendario, resultados y tablas; A/B no se modifican. [DEMO_DATA](DEMO_DATA.md) describe generación e importación.

Lectura de PostgreSQL en [data-integrity.json](validation/b05/data-integrity.json): primera atribuye 159 goles, segunda 191 y tercera 97 en su selección reciente. Por equipo nunca exceden los GF conocidos del mismo corte. Primera/segunda cubren los goles conocidos del escenario, sin acreditar plantillas exhaustivas; tercera publica solo una selección. Ausencia de un equipo/jugador no se transforma en cero. Los nombres son propios y ficticios; no se accede a Estadi ni a datos personales reales.

## 7. Capturas de revisión

[Índice visual B05](validation/b05/README.md): ocho escenas en 390×844, 768×1024, 1440×900 y 1920×1080, completas y primer viewport (64 PNG), más regresiones anteriores en otra carpeta. Incluye rankings de las tres divisiones, filtro, búsqueda de homónimos, orden por goles, resumen y Copa sin ranking. Capturas reales con Next.js, PostgreSQL y Chromium; las imágenes quedan locales según `.gitignore`.

Problemas corregidos en la revisión: exceso de texto/título repetido antes de la primera fila móvil; pestaña activa parcialmente fuera del rail; captura de estados de streaming antes de revelar el contenido y mutación de caret durante hidratación por la herramienta de capturas. Se reduce redundancia manteniendo cobertura visible, se reserva margen horizontal a la pestaña y se espera al contenido funcional antes de capturar. La prueba de cada vista móvil exige pestaña completa y primer nombre de jugador antes de 700px, también al ordenar por goles.

La [revisión independiente de Impeccable](validation/b05/finish-review.md) valida la continuidad B04, datos y 64 capturas, y pide un único ajuste material de espacio previo en móvil. Se reduce ese espacio 32px sin cambiar los controles de 44px o esconder cobertura. El [veredicto posterior](validation/b05/verdict.md) califica ese hallazgo **resuelto**, con `disposition: ship` al alcance del ajuste: nombres alrededor de y677 publicados/y693 por goles. No es una segunda auditoría completa. La [comprobación documental](validation/b05/documentation-check.md) actualiza mínimamente los índices visuales conservando tokens y seis muestras. Detector ejecutado una vez: 110 avisos orientativos de tamaños/colores/radio frente a los índices, cero bloqueantes; sin ampliar este bloque para reparar deriva preexistente.

## 8. Comprobaciones

| Comprobación                              | Resultado                                    |
| ----------------------------------------- | -------------------------------------------- |
| Typecheck                                 | Correcto: Next typegen y TypeScript estricto |
| Lint                                      | Correcto, cero warnings                      |
| Formato                                   | Correcto: Prettier                           |
| Build                                     | Correcto: Next 16.5.0, rutas SSR dinámicas   |
| Unitarias dominio/importador/presentación | 64 correctas                                 |
| PostgreSQL dominio/importador/B04/B05     | 54 correctas                                 |
| Playwright                                | 31 correctas; Chromium y los cuatro tamaños  |

[Comprobación de producción local](validation/b05/production-smoke.json): el build final en `127.0.0.1:3001` sirve las tres páginas con respuesta 200 y 24/33/12 filas, sin desbordamiento de página en 390px. Build y Playwright se ejecutan fuera del sandbox Windows por el bloqueo conocido de junctions de Turbopack; no se cambia la configuración del sistema.

Se mantienen las comprobaciones anteriores; se acotan selectores de tablas de resumen por nombre accesible al existir también la tabla de goleadores. La expectativa de pestaña pendiente pasa a enlace funcional y las capturas se escriben en B05 sin sobrescribir B04. El tamaño esperado del lote pasa a 552 y la coherencia de goleadores se comprueba por publicación, sin sumar históricos. El flujo largo de tres divisiones se separa en tres casos equivalentes para no agotar 30 segundos acumulados. No se relajan aserciones deportivas.

## 9. Limitaciones

La cobertura exhaustiva de jugadores no está modelada; se identifica como no acreditada, incluso para una publicación de apariencia completa. El cálculo por goles clasifica filas publicadas, no identidades globales de jugador. No se agregan equipos anteriores ni se permiten comparaciones estadísticas por partido sin evidencia. No hay selector histórico de publicaciones ni paginación; se prueba la escala disponible de 33 filas y consultas acotadas por fase.

Liga del Parque tiene una sola temporada; el cambio real entre temporadas se verifica con B, que tiene dos y no publica goleadores. La columna de escudos del modelo no existe: se conserva el componente con escudo opcional/fallback y SVG propio en las demostraciones. Sin auditoría WCAG exhaustiva, lectores de pantalla físicos, Safari/Firefox o dispositivos reales. Datos reales y paridad deportiva con Estadi continúan pendientes de autorización. Sin perfiles, cartas, asistencias, fantasy, auth o administración.

## 10. Propuesta concreta para B06

Tras revisión y aceptación de B05: completar la consulta de Copa reutilizando fases/grupos/encuentros, con reglas y plazas acreditadas y sin avance inferido; añadir reglamentos y documentos con organización, temporada/competición, versión/vigencia conocida y procedencia. Comité/sanciones solo con información propia o permitida, diferenciando resoluciones y ajustes de puntos, sin convertir textos ambiguos en penalizaciones. Comprobar vacíos, grupos, cruces/plazas desconocidas, navegación y aislamiento A/B/C en PostgreSQL/Playwright y capturas. B06 queda sin iniciar hasta nueva autorización.
