# Requisitos V1

Inventario de evidencia de B00 a 2026-12-04. B01 implementa dominio y persistencia; B02 añade importación manual estructurada. B03 implementa sistema visual, navegación y resúmenes de partidos y tablas publicadas sobre PostgreSQL sintético. No acredita extracción real, páginas deportivas completas, actualización automática ni paridad V1. Estado concreto en [B01_REPORT](B01_REPORT.md), [B02_REPORT](B02_REPORT.md) y [B03_REPORT](B03_REPORT.md). Las fuentes se detallan únicamente en [DATA_SOURCES](DATA_SOURCES.md).

## Inventario funcional y aceptación

| ID  | Capacidad                   | Evidencia localizada                                                     | Aceptación de V1                                                                                               |
| --- | --------------------------- | ------------------------------------------------------------------------ | -------------------------------------------------------------------------------------------------------------- |
| F01 | Principal de fútbol         | Portal `/f7`                                                             | Presenta competiciones y enlaces de información dentro de la organización seleccionada                         |
| F02 | Navegación entre divisiones | Portadas de 1ª, 2ª y 3ª y enlaces cruzados                               | Cambia división conservando temporada cuando existe; informa si no está disponible                             |
| F03 | Calendario por jornadas     | Páginas de calendario con referencias JPG                                | Jornada configurable, local, visitante, fecha/hora/campo si constan; descansos explícitos                      |
| F04 | Resultados                  | Páginas de resultados con referencias JPG                                | Distingue finalizado, pendiente y estados acreditados; no representa ausencias como 0-0                        |
| F05 | Clasificación               | Una referencia JPG por división                                          | Tabla publicada trazable y cálculo separado; diferencia explicada sin corrección silenciosa                    |
| F06 | Goleadores                  | Una referencia JPG por división                                          | Nombre deportivo, equipo y goles cuando existan; empates y datos ausentes visibles                             |
| F07 | Tres divisiones iniciales   | Rutas verificadas en las tres                                            | Misma lógica y vistas sin condiciones por nombre o número de división                                          |
| F08 | Copa, grupos                | Página localizada, datos no acreditados                                  | Grupos, partidos y clasificación con participantes y reglas configurables; estado sin datos                    |
| F09 | Copa, eliminatorias         | Google Sheets publicado incrustado                                       | Rondas y emparejamientos, plazas aún sin resolver, resultado y vencedor acreditados; no inferir por orden      |
| F10 | Jugadores destacados        | Enlace del portal redirige al inicio                                     | Presenta información solo si existe y está autorizada; ausencia explícita, sin perfiles inventados             |
| F11 | Reglamento de competición   | Dos referencias PDF distintas                                            | Documento o enlace autorizado, versión y ámbito; vigencia sin inferir por nombre                               |
| F12 | Reglamento disciplinario    | Dos referencias PDF distintas                                            | Igual criterio de versión y procedencia que F11                                                                |
| F13 | Comité                      | Página con referencia PDF                                                | Acceso a información o documento autorizado; no inventar integrantes o resoluciones                            |
| F14 | Sanciones                   | Página enlaza reglamento disciplinario; no acreditada lista de sanciones | Resoluciones disponibles y su ámbito, o estado sin información; no equiparar reglamento con sanción individual |
| F15 | Información y contacto      | HTML, formulario y mapa localizados                                      | Información configurable y contacto por enlace/canal aprobado; no requiere backend de formularios propio       |
| F16 | Temporadas                  | Necesidad del producto; histórico fuente no localizado                   | Dos temporadas de prueba aisladas y seleccionables; ninguna fecha de consulta se usa como temporada            |
| F17 | Importación                 | Fuentes no tabulares y PDF/Sheets localizados                            | Entrada validada, procedencia por registro, previsualización, incidencias y publicación transaccional          |
| F18 | Actualización               | Necesidad; frecuencia oficial desconocida                                | Reimportación idempotente, cambios revisables, historial mínimo y última actualización exitosa visible         |

La ruta de porteros descubierta en el sitemap no funciona como página propia. No se añade una estadística nueva por ese indicio; se revisará su alcance si aparece contenido verificable.

## Criterios transversales

- N01: una organización no puede leer por error datos de otra mediante relaciones o consultas; claves y pruebas de aislamiento.
- N02: organización, temporada, división, equipos, jugadores, jornadas, campos, puntuación, formato y marca son datos/configuración, nunca constantes de negocio específicas de Estadi.
- N03: fuente, localizador, fecha de observación y estado de revisión acompañan los datos. Separar oficial, calculado y sintético; el cálculo hereda la condición sintética si corresponde.
- N04: nombres originales y alias explícitos; coincidencias dudosas bloquean la promoción del dato, no crean fusiones automáticas.
- N05: fechas de origen conservadas; zona horaria por organización; nulos para datos desconocidos. Un descanso requiere evidencia propia.
- N06: contraste WCAG AA, teclado, foco visible, encabezados de tablas y lectura a 360/768/1440 px; pruebas y revisión visual en B03/B09.
- N07: TypeScript estricto, validación de entradas con Zod, integridad relacional y migraciones revisables. Vitest para reglas; Playwright para flujos públicos.
- N08: páginas públicas con renderizado servidor y JS cliente limitado a interacciones necesarias; carga y comportamiento medidos en B09, sin objetivo de rendimiento inventado en B00.
- N09: sin datos personales innecesarios ni recursos cuya reutilización no esté acreditada. No hay cuentas de participantes ni panel de plantillas en V1.

## Cobertura B04

F03–F05 cuentan con páginas funcionales de calendario, resultados y clasificación por competición/fase/grupo, sobre PostgreSQL sintético. Se verifican filtros, jornadas variables, descansos, desconocidos, estados, tablas publicadas/calculadas y diferencias contextualizadas. La aceptación con fuentes reales de Estadi permanece pendiente de autorización y validación deportiva; las demostraciones no acreditan esa paridad. Evidencias, comprobaciones y límites: [B04_REPORT](B04_REPORT.md).

## Cobertura B05

F06–F07: goleadores publicados por ámbito, equipo y nombre, posiciones originales y cálculo por goles diferenciado, empates y nulos, identidad por fila y evidencia. Consolidación de las tres divisiones con las mismas páginas B04/B05, sin variantes por nombre. Los rankings disponibles no se presentan como plantillas exhaustivas. Datos de demostración, pruebas y revisión: [B05_REPORT](B05_REPORT.md). La validación real y los permisos de Estadi continúan pendientes.

## Cobertura B06

F08–F15 tienen consulta funcional sobre PostgreSQL sintético: grupos, tablas B04, cruces/rondas y varios encuentros, plazas sin resolver, penaltis y clasificados publicados; reconocimientos genéricos condicionales; documentos de distintos formatos referenciados; comité, sanciones estructuradas o solo documentales y contacto opcional. Se conservan las capacidades B01–B05. El inventario comparativo y los resultados individuales están en [B06_REPORT](B06_REPORT.md), incluida la distinción entre capacidad implementada y contenido real no autorizado/verificado. F17/F18 continúan parciales por extracción/operación futura. La revisión profunda de UX/UI queda para B09.
