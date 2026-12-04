# Entrega B02 — Motor de importación estructurada

Fecha: 2026-12-04. Estado: **implementado para revisión; B03 no iniciado**. B00/B01 aceptados. Solo datos propios sintéticos; autorización, extracción real y validación deportiva de Estadi pendientes. Sin publicación, commits ni pushes.

## 1. Resumen de implementación

Motor común en `src/modules/imports/`, independiente de adaptadores y sin particularidades de ninguna liga. Lee un contrato JSON v1, resuelve identidades, combina parches con PostgreSQL, reutiliza el dominio B01, genera un plan y lo aplica transaccionalmente. No hay interfaz administrativa, scraper, OCR/IA externa, cron o cola.

Se mantienen las dependencias y el stack B01. Se añaden únicamente dos tablas necesarias: `external_identities` y `team_aliases`. Fuentes y lotes existentes reciben clave estable, fecha de aplicación e informe JSON. Las reglas deportivas, fixtures y pruebas B01 no se han sustituido. El catálogo y su diseño no se modifican.

## 2. Contrato y ejemplos

Referencia completa: [IMPORTS](IMPORTS.md), con el contrato Zod como fuente ejecutable. Cada archivo incluye versión, organización, fuente, observación, registros y alias. Representa las 17 clases de entidades del núcleo deportivo, horarios, resultado atómico, snapshots publicados, goleadores acumulados, ajustes y procedencia.

Los datos son parches: omisión conserva; null declara desconocido; `{"$clear":true}` retira un valor opcional. Se conservan las intenciones en el contrato guardado y en el antes/después efectivo. Una ausencia de registro nunca provoca borrado.

Ejemplo del contenido de un registro parcial tras importar sus identidades:

```json
{
  "type": "match",
  "externalId": "partido-17",
  "competition": { "externalId": "liga-2099" },
  "locator": "resultados/jornada-3/fila-2",
  "data": { "status": "finished", "result": { "homeGoals": 0, "awayGoals": 0 } }
}
```

Hay [16 archivos de ejemplo](../fixtures/imports/initial-a.json): iniciales A/B, vinculación explícita del seed A/B, jornada parcial, corrección de marcador, horario, aplazado, 0-0, desconocido, clear, alias, ambigüedad, clasificación discrepante, referencia desconocida y versión inválida. El adaptador local los obtiene de los fixtures B01 sin convertir rankings acumulados en eventos individuales.

## 3. Comandos

```powershell
npm run import:validate -- fixtures/imports/bootstrap-a.json
npm run import:preview -- fixtures/imports/bootstrap-a.json
npm run import:apply -- fixtures/imports/bootstrap-a.json
npm run import:show -- demo-a UUID_DEL_LOTE
```

Validate solo comprueba formato/versión y no necesita BD. Preview y apply comprueban referencias y estado combinado. Show exige ámbito de organización además del UUID. Sobre el seed B01 se usan `bootstrap-a/b`; sobre una base vacía, `initial-a/b`. Las correcciones de ejemplo no se han aplicado a los partidos de la base principal: los ensayos de aplicación se ejecutan en bases temporales propias.

`import:fixtures` regenera los ejemplos propios. `test:imports` selecciona las unitarias de importación; `test:db` incluye las de B01 y B02. Códigos de salida y uso directo sin encabezados npm en [IMPORTS](IMPORTS.md#cli).

## 4. Identidades y alias

Claves externas por organización/fuente/tipo y, en entidades deportivas, competición. Los UUID internos nuevos son aleatorios e independientes de la fuente; las actualizaciones consultan el vínculo existente. Un horario o resultado nunca entra en la clave del partido.

Los targets explícitos permiten vincular registros B01. No se reasigna una clave ya vinculada a otro target. Los alias conservan original y normalización NFKC/espacios/case, con fuente y competición. No se borran acentos ni se usa fuzzy matching. Cero coincidencias o varias requieren revisión/correspondencia explícita; no se fusiona ni se elige el primer equipo.

Los tests prueban claves iguales entre organizaciones y entre dos competiciones de una misma organización, alias con significados distintos por competición y rechazo de referencias cruzadas.

## 5. Actualizaciones y errores

Preview utiliza REPEATABLE READ/READ ONLY sin registrar lotes. Apply reconstruye el plan en SERIALIZABLE con bloqueo por organización. Se comprueba la estructura final combinada y PostgreSQL conserva sus FK, CHECK, unicidades y triggers como última barrera.

Se admiten correcciones parciales y registros incompletos compatibles con B01. Un finalizado necesita marcador completo; 0-0 es válido y desconocido se conserva como null. Cambiar a pendiente o aplazado no elimina silenciosamente un marcador: el archivo debe retirar el resultado expresamente cuando corresponda.

Errores bloqueantes no promueven datos. Las diferencias publicadas/calculadas son advertencias con ambos valores, ámbito, corte, campos desconocidos y razones de provisionalidad; no corrigen la tabla importada. La discrepancia sintética GF publicado=7/calculado=0 se conserva en su ensayo.

Cada lote aceptado guarda contrato original limitado, hash, versión del adaptador si se aporta, observación, fecha real de aplicación, plan y antes/después. Registros creados/modificados o identidades vinculadas tienen evidencia con localizador y original. Metadatos de organización/fuente también conservan antes/después.

Un fallo SQL revierte todo. Con padres existentes se guarda después solo un intento fallido en `import_runs`, consultable por CLI. Sin organización/fuente previa se devuelve el informe con runId null; no se crean padres para alojarlo. Los archivos inválidos tampoco dejan filas. Los contadores de preview o de una aplicación rechazada describen el plan, no escrituras comprometidas.

## 6. Evidencias de idempotencia y atomicidad

- Repetición exacta del inicial A: 0 nuevos, 0 modificados, 44 sin cambios, mismo runId; comparación de todas las filas de las 23 tablas sin diferencias.
- Repetición de una corrección parcial: tampoco modifica filas ni añade un lote.
- Un hash ya conocido no evita revalidar: una edición posterior en PostgreSQL se detecta y el archivo se compara de nuevo con ella.
- Preview inicial y preview de actualización comparados antes/después incluyendo metadatos: ninguna modificación.
- Cambio de horario y marcador conserva UUID y número de partidos; registros ausentes y descansos permanecen.
- Fallo SQL deliberado al actualizar un partido después de una modificación previa de equipo: ambas se revierten, junto con evidencias, alias y correspondencias. Solo queda el informe fallido fuera de la transacción deportiva.
- Vinculación explícita de ambas organizaciones del seed: 0 creaciones/modificaciones deportivas; las 18 tablas de identidad y datos deportivos conservan sus valores. Solo cambian los metadatos de fuente y se añaden lotes, evidencias, alias y correspondencias.
- CLI validate/preview/apply/show ejecutada en un proceso separado apuntando a la base temporal, con consulta del informe persistido y códigos de salida comprobados.

Las bases temporales se crean localmente, reciben migraciones originales desde vacío y se eliminan por nombre propio. No se usa SQLite ni una simulación del driver.

## 7. Archivos creados y modificados

Nuevos:

- `src/modules/imports/`: contract, tipos de informe, registro finito de entidades, lectura de archivo, carga de estado, resolución/plan, integridad combinada, motor y pruebas unitarias.
- `src/adapters/local-synthetic.ts`; `scripts/import.ts` y `scripts/import-fixtures.ts`.
- `fixtures/imports/*.json`: 16 ejemplos propios.
- `tests/database/imports.test.ts`: integración, CLI, aislamiento y rollback.
- `drizzle/0003_regular_supreme_intelligence.sql` y snapshot; journal de migraciones actualizado.
- `docs/IMPORTS.md` y este informe.

Modificados: `src/db/schema.ts`, scripts de `package.json`, AGENTS, README, ARCHITECTURE, REQUIREMENTS, DATA_SOURCES, ROADMAP y TASKS. Un enlace del informe histórico B01 se actualiza al nuevo estado de TASKS. No se cambian fuentes deportivas reales, pantallas, dependencias, fixtures o pruebas de B01.

## 8. Resultado individual de comprobaciones

Entorno: Windows, Node 22.16.0 y PostgreSQL 18.7 de Compose. Resultado final observado:

| Comprobación                         | Resultado                                                                             |
| ------------------------------------ | ------------------------------------------------------------------------------------- |
| Dominio B01                          | 33 pruebas originales superadas dentro de `npm run test` (41 unitarias en total)      |
| Importación unitaria                 | 8 pruebas superadas                                                                   |
| PostgreSQL B01/B02                   | 46 pruebas superadas: 20 originales + 26 nuevas                                       |
| CLI                                  | Verificada dentro de las nuevas pruebas PostgreSQL                                    |
| Migración 0003 local                 | Aplicada; la colisión inicial de nombres truncados se corrigió antes de su aplicación |
| Migraciones desde vacío y repetición | Verificadas por las pruebas B01/B02 con archivos originales                           |
| Typecheck                            | Superado en la pasada final                                                           |
| Lint                                 | Superado en la pasada final, cero warnings                                            |
| Formato                              | `npm run format:check` superado                                                       |
| Build                                | Superado fuera del sandbox Windows, con permisos para junctions de Turbopack          |
| Playwright B01 existente             | 2 pruebas superadas en Chromium, sin cambios de UI                                    |

Todas las comprobaciones solicitadas se ejecutaron. Build y navegador se ejecutaron con los permisos de junctions que requiere este sandbox Windows; no se ha ampliado el diseño visual. Se comprobó además coherencia del esquema sin migraciones pendientes, coincidencia de los cuatro hashes aplicados con sus archivos y cero bases temporales restantes. La base principal conserva sus once partidos sintéticos, sin aplicaciones de ejemplos de corrección.

## 9. Límites y decisiones pendientes

Sin extracción real ni reutilización de Estadi. Su futuro adaptador estará en `src/adapters/estadi-atletisme/` y producirá el contrato común, sin escrituras propias. No se crea todavía un directorio vacío o una implementación ficticia del scraper.

Solo JSON v1 local y parches: no hay borrado de entidades, cambio de claves de organización/fuente ni reubicación de jerarquías estables. El estado se carga por organización sin prueba de carga masiva. Los reintentos de serialización son explícitos y no existe sincronización/rollback operativo de lotes de B07.

La tabla de identidades tiene destino polimórfico validado por el motor, no una FK a 17 tablas. No protege contra un administrador SQL que lo dañe deliberadamente; el daño se detecta al resolver la identidad. No hay autenticación, permisos multiusuario o panel SaaS.

Una autorización declarada debe ser comprobada por el operador. Los tests solo validan muestras propias y no acreditan calidad de OCR, reglas oficiales, permisos de terceros o compatibilidad con otra liga real. Firefox, WebKit y Node 24 no forman parte de esta ejecución.

## 10. Propuesta para B03

Sistema visual y navegación: acordar dirección con el usuario, crear tokens y componentes accesibles, conectar organización/temporada/competición/división/fase al catálogo existente y demostrar dos marcas configurables. Revisar teclado, foco, contraste y 360/768/1440 px. Mantener el importador como CLI y reservar las pantallas deportivas para B04. Secuencia en [TASKS](TASKS.md#propuesta-b03-tras-revisión).

Se detiene el trabajo al finalizar B02 para revisión del usuario.
