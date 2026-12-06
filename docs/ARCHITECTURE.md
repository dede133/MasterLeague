# Arquitectura implementada — B01 a B07

B03.1 refina la presentación sin modificar stack, esquema, migraciones, dominio o motor. `src/db/portal.ts` carga la navegación de toda la temporada y valida explícitamente que la fase seleccionada pertenece a la competición antes de consultar resúmenes; las consultas deportivas siguen acotadas. `src/adapters/representative-synthetic.ts` genera un tercer contrato B02 propio, aplicado con la CLI existente. Datos/reproducción en [DEMO_DATA](DEMO_DATA.md), componentes y composición en [DESIGN_SYSTEM](DESIGN_SYSTEM.md).

Monolito modular: una aplicación Next.js, una base PostgreSQL y un único proyecto npm. Sin servicios adicionales, autenticación, RLS ni panel de administración. B07 prepara obtención externa autorizada; no existe conexión deportiva real habilitada. B00 queda como evidencia histórica en [su informe](B00_REPORT.md). B01 incorporó fases, grupos y rankings en persistencia; B03–B06 añaden vistas públicas e información complementaria; B07 incorpora extracción y actualización local descritas abajo.

## Stack verificado

Versiones exactas en `package.json` y lockfile. B02 mantiene las dependencias de B01, sin añadir paquetes. Resultados de la base en [B01_REPORT](B01_REPORT.md) y de importación en [B02_REPORT](B02_REPORT.md).

| Componente     | Implementado                                                                          |
| -------------- | ------------------------------------------------------------------------------------- |
| Runtime        | Node 22.16.0 probado; engines admite rama 22 desde 22.13, 24 y 26+                    |
| Aplicación     | Next.js 16.5.0 App Router, React/React DOM 19.3.1                                     |
| Tipos          | TypeScript 5.9.3, strict y noUncheckedIndexedAccess                                   |
| Estilos        | Tailwind CSS y plugin PostCSS 4.3.5; CSS mínimo sin fuentes externas                  |
| Persistencia   | PostgreSQL 18.7 Alpine en Compose; Drizzle ORM 0.45.4, Kit 0.31.11, pg 8.23.1         |
| Contratos      | Zod 4.6.7                                                                             |
| Pruebas        | Vitest 5.1.2 con Vite 8.4.1; Playwright 1.65.2 con Chromium                           |
| Calidad        | ESLint 10.16.0, plugin oficial Next 16.5.0, typescript-eslint 8.74.0, Prettier 3.10.2 |
| CLI TypeScript | tsx 4.20.6, sin framework de comandos                                                 |

Decisiones respecto a B00:

- Se conserva el Node 22 LTS disponible en lugar de modificar globalmente el entorno a Node 24. Satisface los requisitos verificados de Next, Vitest, Vite y ESLint. Node 24 también está admitido; no se ha ejecutado la suite en esa versión.
- TypeScript 5.9 cumple el peer de typescript-eslint (<6.1); no se usa el compilador 7 propuesto por la etiqueta latest del registro.
- `eslint-config-next` arrastraba plugins con peers limitados a ESLint 9. Se usa ESLint 10 con el plugin de Next y typescript-eslint compatibles, sin ignorar conflictos ni emplear legacy-peer-deps.
- Override acotado: `@esbuild-kit/core-utils > esbuild = 0.25.12`, para eliminar el aviso de seguridad de la versión antigua transitiva de Kit. Generación y ejecución de migraciones verificadas tras el cambio. Revisar su necesidad al actualizar Kit.
- El proyecto es ESM. No se han añadido dotenv, librerías de componentes, autenticación, utilidades de fechas ni proveedores de infraestructura.

## Estructura y dependencias

```text
src/app/                         páginas SSR de selección y resúmenes deportivos, layout, estados, CSS
src/components/                  contexto y componentes deportivos B03
src/config/                      configuración visual por organización
src/modules/competitions/        contratos Zod y auditoría de coherencia
src/modules/standings/           cálculo y comparación puros
src/modules/imports/             contrato, resolución, plan, validación y transacción
src/modules/extraction/          adquisición permitida, parsing/OCR, revisión, pipeline y recuperación B07
src/adapters/                    fixtures propios y configuración aislada de Estadi bloqueada por defecto
src/db/                         esquema, conexión, catálogo, fixtures y seed
scripts/                        entorno local, migraciones, seed, Playwright
drizzle/                        migraciones y snapshots de esquema
tests/database/                 pruebas sobre PostgreSQL temporal real
tests/e2e/                      catálogo en navegador
docs/research/                  evidencias B00, ajenas al código de producto
```

Las reglas deportivas en competitions/standings no importan Next, PostgreSQL, fixtures o adaptadores. El servicio de aplicación imports integra esas reglas con Drizzle; no importa adaptadores. B03 conserva el catálogo y añade `src/db/portal.ts` para resolver la jerarquía y `src/db/sports.ts` para consultar resúmenes con procedencia y ámbito explícito. `/` selecciona organización y `/o/[organization]/[[...context]]` recibe temporada, competición, fase y grupo. La estructura y sus decisiones están en [DESIGN_SYSTEM](DESIGN_SYSTEM.md). No hay API nueva, cambios del dominio/esquema ni adaptador Estadi.

## Modelo relacional: 23 tablas

| Tablas                         | Decisión                                                                                                |
| ------------------------------ | ------------------------------------------------------------------------------------------------------- |
| organizations                  | Identidad, slug, idioma, zona, configuración visual opcional y etiqueta de datos de la demostración     |
| seasons                        | Temporadas de una organización; etiqueta y fechas opcionales                                            |
| competitions                   | Edición de competición dentro de temporada; puntuación obligatoria y desempates configurables           |
| divisions, stages, groups      | División opcional de una fase; fase de liga, grupos o eliminatoria; grupos dentro de fase               |
| teams                          | Identidad estable dentro de organización, sin temporada                                                 |
| entries                        | Equipo inscrito en una competición; único por competición/equipo                                        |
| stage_entries                  | Participación por fase y grupo opcional; reutiliza la inscripción en fases sucesivas                    |
| facilities, pitches            | Instalación y campos de esa instalación, sin cantidades fijas                                           |
| rounds                         | Jornada con etiqueta y orden por fase, sin total fijo                                                   |
| matches                        | Programación, participantes o plazas pendientes, estado y resultado confirmado opcional                 |
| byes                           | Descanso explícito de una participación en una jornada; nunca equipo ficticio                           |
| point_adjustments              | Ajuste firmado, motivo, evidencia y jornada de efecto                                                   |
| ranking_snapshots              | Cabecera de clasificación publicada o ranking acumulado de goleadores, con ámbito y corte opcional      |
| standing_rows                  | Valores publicados, incluidos nulos y discrepancias; no se reemplazan por cálculos                      |
| scorer_rows                    | Nombre tal como se publica, equipo si se conoce, clave del origen opcional, posición y goles acumulados |
| sources, import_runs, evidence | Fuente, clase oficial/sintética, permiso, observación/lote y localizador con valor original opcional    |

### Simplificaciones deliberadas

B02 añade únicamente `external_identities` y `team_aliases`, necesarias para correspondencias persistentes y alias con ámbito. La primera separa claves de fuente de UUID internos e incluye organización, fuente, tipo y competición cuando corresponde; la segunda conserva alias original/normalizado con fuente, competición, equipo y evidencia. Las FK protegen sus padres; el motor verifica tipo, existencia y ámbito del destino polimórfico de una identidad. La unicidad de identidades globales usa NULLS NOT DISTINCT. Los índices nuevos tienen nombres explícitos cortos para evitar truncamientos de PostgreSQL.

Se amplían tablas existentes: `sources.source_key` identifica la fuente sin depender de su URI, e `import_runs.applied_at/report` conservan fecha real y el contrato, plan, antes/después y resultado del lote. No se crean tablas de eventos, revisiones por campo, tareas o colas.

El resultado es un objeto de valor en `matches`, no una tabla separada: una restricción CHECK puede exigir simultáneamente estado finalizado, participantes, dos goles no negativos y evidencia de resultado. Pendiente, aplazado y cancelado exigen ambos goles nulos. Un 0-0 finalizado es válido. No existe marcador por defecto.

No hay una tabla global de jugadores todavía. El ranking no prueba identidad entre temporadas, plantilla, participación individual en partidos ni eventos de gol. Su clave del origen y nombre se conservan sin fusionar personas por parecido.

Las eliminatorias admiten participantes desconocidos y etiquetas de plaza, pero no se calcula un cuadro, ganador o avance automático. Liga y copa pueden ser competiciones distintas que reutilizan equipos. Todas las fases heredan por ahora las reglas de su competición; una anulación por fase se añadirá solo si las fuentes lo exigen.

### Integridad e índices

UUID internos; IDs deterministas únicamente en fixtures. Claves compuestas de organización/competición/fase impiden referencias cruzadas aunque los IDs sean globales. La jerarquía se protege en PostgreSQL, además de filtros en consultas. Esto es aislamiento de datos, no autorización de usuarios.

Unicidad de slugs en su ámbito, inscripción equipo/competición, participación inscripción/fase, orden de jornada/fase, descanso jornada/participante y fila publicada snapshot/participante. No se declaran únicos los nombres de equipos o goleadores ni las posiciones empatadas.

La coincidencia jornada/oponentes es un candidato duplicado detectado por el dominio; no hay una restricción SQL que elimine repeticiones deportivas legítimas. El cálculo rechaza una pareja duplicada en la misma jornada hasta resolverla. Dos enfrentamientos en jornadas distintas son válidos. Varias apariciones contra rivales diferentes en una jornada generan aviso, pues pueden ser legítimas.

FK y CHECK protegen organización, temporada, división, fase, grupo, campo, evidencia, estado y cantidades. Los triggers verifican grupo incluso cuando es nulo, tipo de ranking y conflictos descanso/partido, y protegen cambios de grupos o cabeceras ya referenciadas. Bloqueos de jornada y participaciones coordinan escrituras relacionadas. Los triggers viven en migraciones SQL, no en un motor de reglas adicional.

Índices para catálogo por organización/temporada, fases y participaciones por ámbito, partidos por fase/grupo/jornada y fecha, rankings por fase/tipo y observaciones de fuente. Las PK y restricciones únicas aportan índices adicionales. No se imponen identidades numéricas, diez equipos, dos campos, treinta jornadas ni 3/1/0.

Las fechas y horas son campos independientes y anulables. Se guarda zona y texto original, sin asumir año, convertir una hora incompleta a UTC ni inventar precisión. PostgreSQL valida los tipos DATE/TIME. B07 normaliza ISO o día/mes/año completo según configuración explícita, sin deducir año ni zona.

### Procedencia y clasificaciones

Cadena: registro deportivo → evidence → import_run → source. Partidos, resultados, descansos, ajustes y filas de ranking exigen evidencia; programación y resultado pueden tener evidencias diferentes. El lote tiene observación, versión de adaptador y hash opcional; la evidencia tiene localizador y valor original opcional. Los fixtures apuntan al archivo propio y están etiquetados como sintéticos.

La metadata jerárquica del seed B01 se documenta por archivo/versión. B02 añade evidencia de cada registro creado/modificado o vinculado, correspondencias y alias, y el contrato original de cada lote aceptado. Así quedan trazables también nombres y jerarquía sin añadir una columna de evidencia a todas las tablas. Los cambios conservan antes/después y las intenciones unknown/clear; una repetición idéntica no genera observaciones duplicadas. La autorización se declara por fuente y se comprueba antes de promover; no equivale a verificar una licencia externa.

Los snapshots son siempre información publicada. Su carácter oficial o sintético se obtiene de la fuente; las funciones devuelven un resultado `kind: calculated` y `basedOn: official|synthetic`, sin persistirlo como oficial. Se permiten incoherencias aritméticas en filas publicadas para no perder la evidencia original; las restricciones solo impiden cantidades estructuralmente inválidas.

El aislamiento de grupos exige correspondencia exacta: un ranking de grupo usa sus participaciones; un ranking sin grupo usa participaciones sin grupo. No se implementa todavía una agregación de toda una fase sobre varios grupos.

## Dominio determinista

- `calculateStandings`: solo resultados finalizados, PJ/V/E/D, GF/GC/DG y puntos configurados, ajustes con evidencia y jornada de efecto. No altera entradas.
- Puntos como criterio principal; desempates soportados en orden explícito: diferencia de goles, goles a favor, menos goles en contra y victorias. Se rechazan criterios no soportados o repetidos.
- Si faltan desempates, hay empates sin resolver, corte desconocido, avisos de programación o partidos aún pendientes/aplazados dentro del corte, se marca provisional. Los empatados comparten puesto; su orden de presentación no añade un criterio deportivo.
- `compareStandings`: exige mismo ámbito y clase de datos. Conserva ambos valores, detecta filas ausentes, trata nulos como desconocidos y evita comparar puestos provisionales como oficiales. Un corte distinto o desconocido no da una comparación concluyente.
- `auditCompetition`: valida formato, referencias de participantes/jornadas, ámbito, IDs, participaciones repetidas, posibles partidos duplicados y conflictos de descansos. No modifica ni completa datos.

El corte es el orden de jornada aportado, no una inferencia desde la fecha de consulta. No hay desempate por enfrentamientos directos, reglas administrativas supuestas o reglas oficiales de Estadi incorporadas.

## Migraciones y operación

`0000` crea el esquema Drizzle; `0001` añade integridad entre filas; `0002` refuerza el bloqueo de participaciones ante cambios concurrentes de grupo; `0003` incorpora identidades, alias y metadatos de importación. La generación automática no sustituye los triggers. Las migraciones posteriores deben mantener ambas representaciones coherentes. No editar archivos ya aplicados.

El seed inserta dentro de una transacción con IDs estables y onConflictDoNothing, sin borrar ni restaurar cambios existentes. Repetirlo no duplica datos, pero tampoco sincroniza una versión modificada del fixture: un cambio de dataset necesita una decisión explícita de versión/migración.

Los tests de persistencia crean una base temporal local propia, aplican los archivos originales, vuelven a migrar y ejecutar seed y eliminan solo esa base. No se sustituyó PostgreSQL por SQLite o una simulación.

## Extensión B06

La migración `0004_safe_unicorn` añade seis tablas: `ties`, `documents`, `bulletins`, `sanctions`, `recognitions` y `organization_info`. Las eliminatorias agrupan los partidos existentes por fase/ronda; no duplican encuentros, equipos ni competiciones. `matches` recibe cruce/encuentro y penaltis opcionales; `stages` recibe información publicada de clasificación a fases siguientes. Los formatos se componen con fases `round_robin`, `groups` y `knockout`, sin un enum de Copa ni reglas por organización.

`ties` contiene etiqueta, orden, número de encuentros configurado y participante clasificado publicado opcional. Se muestran rondas horizontales en escritorio y listado vertical en móvil. No hay cálculo de avance, reglas de goles visitantes ni suma automática. El dominio conserva el rechazo de duplicados B01 y admite encuentros de la misma pareja cuando están diferenciados explícitamente por cruce y número de encuentro.

Las publicaciones tienen organización, temporada/competición opcionales, fecha y evidencia; documentos añaden categoría, descripción, versión y enlace; comité añade tipo/texto/documento o enlace; sanciones añaden destinatario opcional, jornada, tipo/texto/estado y documento; reconocimientos añaden nombre de ranking, jugador, equipo, posición, valor y unidad opcionales. No hay identidad global de jugador ni cálculo de MVP. Una única fila de información contiene los contactos y enlaces opcionales de la organización; las instalaciones reutilizan `facilities`.

FK compuestas protegen organización/fase/ronda y evidencia. Restricciones y triggers diferidos verifican configuración de eliminatorias, miembros, cantidades, penaltis y compatibilidad temporal/competitiva de publicaciones y documentos asociados al final de la transacción. Las migraciones anteriores se conservan. La asociación de una sanción a un documento no produce ajustes; el modelo B01 de ajustes explícitos permanece independiente, sin duplicación.

`getPublications` lee registros de una sola organización, filtra sus ámbitos temporales/competitivos y recupera solo las evidencias referenciadas. No se agregan consultas por documento o jugador. Sigue siendo una lectura en memoria por organización, sin paginación ni benchmark masivo. La navegación omite documentos/comité/sanciones/destacados cuando no existen datos aplicables; los enlaces directos muestran vacíos reales. Los filtros disciplinarios son un formulario GET nativo con envío conjunto para evitar carreras entre cambios dependientes. El contrato B02 se amplía de forma compatible; detalle propietario en [IMPORTS](IMPORTS.md#extensión-compatible-b06).

No se descargan documentos reales. Los archivos HTML de `public/examples/` son propios y sintéticos; se admiten enlaces a otros formatos autorizados. No se implementan CMS, expedientes internos ni formularios externos.

## Extracción y actualización B07

`src/modules/extraction` contiene contratos de staging, adquisición autorizada acotada, parsing CSV/HTML/JSON, OCR local, normalización, orquestación y compensación. El adaptador `src/adapters/estadi-atletisme.ts` concentra inventario y reglas de acceso específicas; ningún módulo de dominio o importación lo importa. No hay framework de crawling, servidor nuevo, cola ni CMS.

El directorio local de trabajo conserva recursos por SHA-256, validadores HTTP/errores, caché de extracción por contenido/configuración/versión y revisiones por fingerprint. Los archivos se reemplazan atómicamente y un lock evita procesos simultáneos sobre el mismo trabajo. B02 conserva la autoridad transaccional y el historial de PostgreSQL; el filesystem no comparte su transacción. No se añaden tablas ni migraciones en B07.

La promoción recalcula el JSON v1, exige revisión de OCR/datos oficiales y rechaza artefactos alterados o recursos requeridos fallidos. Las correcciones son literales, sin fuzzy matching ni inferencia deportiva. La compensación usa los before/after B02 para el último lote con solo actualizaciones y estado actual coincidente; no es un sistema general de undo.

`parse5` interpreta HTML por cabeceras explícitas; Tesseract.js con modelo inglés local interpreta regiones PNG/JPEG/WebP preprocesadas con Sharp. Son dependencias fijadas y un único motor OCR, sin API o modelo remoto durante ejecución. La precisión sintética obliga a mantener revisión humana. Operación y límites en [EXTRACTION](EXTRACTION.md).

`loadPortal` añade una consulta acotada al último `import_runs.appliedAt` aceptado de la organización. La cabecera de procedencia del pie muestra esa fecha, sin confundirla con publicación oficial o comprobación de red. No cambia el diseño general.

## Lectura deportiva B04

El catch-all App Router resuelve el contexto y reconoce los sufijos `calendario`, `resultados` y `clasificacion`. `loadPortal` consulta una vez organización, temporadas y metadatos de navegación de la temporada elegida; `getSportsSummary` limita partidos, participantes, jornadas, descansos, ajustes y snapshots a las fases del ámbito seleccionado. Un grupo filtra por correspondencia exacta. La lista global de organizaciones solo aporta identidad para cambiar contexto, no datos deportivos. Consultas por conjuntos, sin un query por partido/equipo.

`src/application/sports-view.ts` valida los parámetros de URL y prepara jornadas/filtros y los contratos estrictos de B01. No calcula puntos en JSX: llama a `calculateStandings` por fase/grupo, y a `compareStandings` si coincide la clase de fuente. La calculada usa el último orden de jornada con resultados; la publicación conserva su corte y valores. Corte distinto, fecha de publicación desconocida, observaciones posteriores o cálculo provisional impiden interpretar diferencias como concluyentes. No hay agregación deportiva entre grupos ni tabla de liga para eliminatorias.

`SportsPage` comparte filtros y filas entre calendario/resultados y presenta la tabla completa con fuentes separadas. Los datos se leen en servidor y los selects nativos navegan mediante URL; no se añaden endpoints, tablas, dependencias ni un estado global cliente. Las páginas cargan el conjunto acotado de una competición/fase para filtrar y calcular, no todas las organizaciones. No hay paginación SQL ni benchmark de competiciones masivas; la referencia probada es 110 encuentros de una división.

Los E2E crean su propia base temporal local a través del runner, aplican las migraciones y seed originales y añaden Liga del Parque mediante B02. Los casos de una competición vacía y temporada sin disputar pertenecen solo a esa base. Se elimina únicamente el nombre aleatorio validado creado por ese proceso. Las pruebas PostgreSQL siguen usando sus bases independientes. Sin cambios de esquema, dominio, importador o fixtures A/B/C de trabajo.

## Rankings individuales B05

El mismo modelo `ranking_snapshots`/`scorer_rows` cubre publicaciones acumuladas, sin una entidad nueva de jugador ni eventos de gol por partido. La lectura deportiva incorpora metadatos de ambos tipos de ranking en la consulta existente y lee las filas de goleadores con evidencia propia en un conjunto acotado por organización/fase. Grupos conservan coincidencia exacta. No hay consultas por jugador ni agregación entre snapshots: se elige la publicación más reciente por fecha publicada, observación y desempate estable por ID.

`application/scorers-view.ts` prepara posiciones y filtra. Conserva cada fila y clave de fuente; ni nombres iguales ni claves repetidas en distintos equipos fusionan registros. El orden publicado conserva posiciones incluso cuando no siguen los goles. Por goles calcula puestos compartidos entre las filas de esa publicación antes de filtrar, y se etiqueta como cálculo limitado a esa selección. Sin posición publicada se muestra guion al elegir ese orden. No se deduce cobertura exhaustiva porque el esquema no la declara.

La búsqueda está limitada a 100 caracteres, validada junto con equipo/orden, y normaliza mayúsculas y diacríticos solo para comparar, sin modificar el nombre publicado. El formulario GET comparte URL y funciona con navegación del navegador. Se mantienen los campos deportivos originales; no se calculan medias, asistencias, traspasos ni goles por partido. B05 no modifica esquema ni motor B02. La demostración se amplía de forma determinista con el mismo contrato, preservando A/B y las competiciones existentes.
