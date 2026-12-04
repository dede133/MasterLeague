# Entrega B01 — Aplicación, dominio y persistencia

Fecha: 2026-12-04. Estado: **implementado para revisión; B02 no iniciado**. Todo el dataset es propio y sintético. Se conservan pendientes la autorización de reutilización, extracción real y validación deportiva de Estadi. Sin commits, pushes, publicación ni despliegue.

## 1. Arquitectura implementada

Monolito Next.js con App Router y SSR, TypeScript estricto, Tailwind, PostgreSQL local, Drizzle y Zod. Dominio puro en `src/modules/`, separado de aplicación y persistencia. El catálogo consulta PostgreSQL; no usa fixtures como sustituto silencioso de una conexión fallida. [ARCHITECTURE](ARCHITECTURE.md) es la referencia de versiones, dependencias y decisiones.

Se mantiene Node 22.16.0 disponible y compatible, sin modificar globalmente el entorno a Node 24. Las dependencias se fijan en lockfile. ESLint 10 usa plugins compatibles; un override acotado de esbuild corrige una dependencia transitiva de Kit. No hay frameworks de administración, colas, APIs deportivas o librerías visuales adicionales.

## 2. Modelo y decisiones

21 tablas: organización/temporada/competición; divisiones/fases/grupos; equipos e inscripciones/participaciones; instalaciones/campos; jornadas, partidos y descansos; ajustes; snapshots y filas de clasificaciones/goleadores; fuentes, lotes y evidencias.

Las participaciones reutilizan una identidad de equipo entre temporadas y fases. Las FK compuestas evitan mezclar organizaciones o competiciones. Se verifican grupos también cuando son nulos, tipos de ranking y conflictos descanso/partido mediante triggers SQL. Los filtros de consulta complementan esta integridad; no hay autorización ni RLS.

El resultado vive en la fila del partido para garantizar atómicamente estado y marcador. Pendiente, aplazado y cancelado exigen goles nulos; finalizado exige dos participantes, dos goles y evidencia. Un 0-0 es un resultado real válido. Fecha, hora, campo y plazas de eliminatoria pueden faltar.

Las tablas publicadas conservan nulos y discrepancias. El cálculo devuelve una estructura distinta, identificada como calculada y con origen oficial/sintético. Un ranking acumulado no genera actas, plantilla, perfiles globales ni eventos de gol. Documentos y sanciones individuales se incorporarán en B06 como describe la arquitectura; los ajustes de puntos con evidencia ya están representados.

## 3. Estructura de archivos

```text
src/app/                         page.tsx, layout.tsx, globals.css
src/modules/competitions/        contracts.ts, audit.ts
src/modules/standings/           calculate.ts, compare.ts, standings.test.ts
src/db/                         schema.ts, client.ts, catalog.ts, fixtures.ts, seed.ts
scripts/                        setup-env.mjs, migrate.ts, seed.ts,
                                database-error.ts, playwright.mjs
drizzle/                        0000 (esquema), 0001 (integridad),
                                0002 (bloqueos de participaciones), meta/
tests/database/                 persistence.test.ts
tests/e2e/                      catalog.spec.ts
docs/validation/                capturas desktop/mobile de B01
```

Configuración en raíz: `package.json`, lockfile, `compose.yaml`, `.env.example`, `.gitignore`, `.npmrc`, `.nvmrc`, TypeScript, Next, PostCSS, Drizzle, ESLint, Prettier, Vitest y Playwright. Actualizados AGENTS, README, ARCHITECTURE, REQUIREMENTS, DATA_SOURCES, ROADMAP y TASKS. Las evidencias de investigación y el informe histórico de B00 se conservan.

## 4. Funcionalidades realmente implementadas

- Cálculo determinista de PJ/V/E/D, GF/GC/DG y puntos de resultados finalizados, con ajustes y corte por jornada.
- Puntuación parametrizada; desempates ordenados entre los cuatro criterios soportados. Rechazo explícito de criterios no soportados.
- Puestos compartidos y marca provisional ante reglas desconocidas, empates irresueltos, corte desconocido, avisos de programación o encuentros sin terminar dentro del corte.
- Auditoría de ámbitos, referencias, jornadas, duplicados y conflictos con descansos; no corrige entradas.
- Comparación publicada/calculada conservando valores, ausencias y nulos, sin mezclar organizaciones o datos sintéticos/oficiales ni presentar cortes distintos como concluyentes.
- Persistencia, tres migraciones versionadas, seed transaccional repetible y catálogo SSR navegable por organización, temporada y competición, con consulta de divisiones, fases y grupos.

Los datos deportivos se prueban en el dominio y se almacenan, pero no hay todavía pantallas de calendario, resultados, clasificación o goleadores, scraper ni importador general.

## 5. Datos sintéticos disponibles

| Caso                 | Estructura                                                                                                                                    |
| -------------------- | --------------------------------------------------------------------------------------------------------------------------------------------- |
| Organización A       | Una temporada, una liga, dos divisiones de 3 y 2 equipos; puntuación 3/1/0 y desempates desconocidos                                          |
| Organización B       | Dos temporadas y dos competiciones: torneo de 4 equipos con grupos y eliminatorias, y liga posterior de 3 equipos; puntuaciones 2/1/0 y 4/2/0 |
| Equipos reutilizados | Tres equipos de B conservan su identidad en ambas temporadas                                                                                  |

Total: 9 equipos distintos, 12 inscripciones, 16 participaciones de fase, 5 fases, 2 grupos, 10 jornadas, 11 partidos y 6 descansos. De los partidos: 6 finalizados, 2 pendientes, 2 aplazados y 1 cancelado. Incluye un 0-0, plazas desconocidas y fechas/horas/campos nulos.

Una clasificación publicada sintética con tres filas, un ranking con dos goleadores ficticios empatados, un ajuste de -1 punto y 31 evidencias en dos lotes propios. La clasificación publicada conserva intencionadamente GF=1 para Azul, mientras los resultados calculan GF=0. No representa una inconsistencia de Estadi.

## 6. Ejecución local

Instrucciones completas y comportamiento de las herramientas en [README](../README.md). Con Node compatible, npm y Docker iniciado:

```powershell
npm ci
npm run env:local
npm run db:up
npm run db:migrate
npm run db:seed
npm run dev
```

`env:local` no reemplaza `.env` existente ni imprime secretos. PostgreSQL queda en loopback:55432; Next imprime su dirección local. No se configura alojamiento externo.

## 7. Resultado individual de comprobaciones

Entorno probado: Windows, Node 22.16.0, npm 11.20.0, Docker Desktop y PostgreSQL **18.7**.

| Comprobación                        | Resultado observado                                                                                                                            |
| ----------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------- |
| Instalación y árbol de dependencias | Correctos; `npm ls --all --omit=optional` termina con código 0, sin peers obligatorios inválidos                                               |
| `npm audit --json`                  | 0 vulnerabilidades informadas en la consulta final; no es una garantía futura                                                                  |
| `npm run db:generate`               | Esquema y snapshots coherentes: no detecta cambios pendientes                                                                                  |
| Migración local                     | Tres migraciones aplicadas; hashes guardados coinciden con los archivos actuales                                                               |
| Migración desde vacío               | Verificada con los archivos originales en base temporal real; segunda aplicación sin duplicación                                               |
| Seed repetido                       | Verificado en las 21 tablas; conserva cantidades y el valor publicado discrepante                                                              |
| `npm run test`                      | **33 pruebas superadas**, sin aplicación web ni fuente externa                                                                                 |
| `npm run test:db`                   | **20 pruebas superadas** en PostgreSQL; base temporal eliminada, cero bases de test restantes                                                  |
| `npm run typecheck`                 | Superado, incluyendo tipos de rutas Next y TypeScript estricto                                                                                 |
| `npm run lint`                      | Superado con cero warnings                                                                                                                     |
| `npm run build`                     | Superado; `/` es dinámica SSR y no consulta la BD durante el build                                                                             |
| `npm run test:e2e`                  | **2 pruebas superadas** en Chromium, con datos reales de la base sintética                                                                     |
| Formato final                       | Superado con `npm run format:check`; artefactos históricos y generados excluidos                                                               |
| Revisión visual                     | Capturas de [1280 px](validation/b01-desktop.png) y [360 px](validation/b01-mobile.png) inspeccionadas; sin desbordamiento horizontal en móvil |

Las pruebas incluyen puntuaciones distintas, todos los criterios soportados y su prioridad, 0-0, descansos, estados sin resultado, ajustes efectivos por jornada, duplicados, diferencias publicadas, restricciones FK/CHECK/triggers, aislamiento y reutilización de equipos entre temporadas.

La primera ejecución de Playwright no localizó el navegador debido a las cachés aisladas del entorno; se resolvió con caché local al proyecto. Después, el sandbox Windows impidió crear junctions de Turbopack tanto en desarrollo como en la pasada final de build: ambas comprobaciones finales pasaron fuera del sandbox. No se han presentado las ejecuciones bloqueadas como superadas. El servidor de pruebas es propio, puerto 3107 y sin reutilización de servidores ajenos.

El detector de Impeccable señaló el uso de Arial como elección poco distintiva. Se mantiene deliberadamente la tipografía de sistema para respetar la interfaz provisional solicitada; no se ha invertido en un sistema visual B03. Ese aviso de diseño no equivale a una incidencia de lint o accesibilidad demostrada.

## 8. Límites y deuda técnica

- Autorización, extracción y datos reales siguen pendientes; no se ha consultado de nuevo Estadi durante B01.
- No se ha ejecutado esta suite con Node 24, Firefox, WebKit ni bajo carga. La revisión visual es de la página provisional, no certificación WCAG del producto final.
- No hay enfrentamientos directos ni criterios oficiales de desempate de Estadi. Los formatos aún no soportados se rechazan, no se sustituyen por reglas arbitrarias.
- Las fases heredan reglas de competición; sin agregación entre grupos, resolución de cuadros o avance de ganadores.
- La metadata jerárquica de los fixtures es trazable al archivo/versión. B02 completará procedencia y alias de identidades normalizadas junto al contrato de importación; no existe todavía ese pipeline.
- No hay historial de ediciones deportivas, promoción/revisión general de lotes, sincronización o reversión operativa de B07. El seed no sustituye esas funciones.
- Triggers SQL y esquema Drizzle deben evolucionar juntos; están cubiertos por pruebas de integración. El usuario local de Compose tiene privilegios de desarrollo, no es una configuración de producción.
- Mantener bajo revisión el override transitivo al actualizar Drizzle Kit.

## 9. Evidencia de reutilización

Una misma llamada a `calculateStandings` procesa fixtures de A, grupo Norte de B y segunda temporada de B. Los tests esperan respectivamente puntuaciones finales `[3,1,0]`, `[2,0]` y una victoria de 4 puntos. No hay ramas por nombre de organización, equipo o división en el dominio.

La misma página y el mismo acceso al catálogo sirven A con dos divisiones y B con grupos, eliminatorias y dos temporadas. Las pruebas PostgreSQL rechazan relaciones cruzadas y comprueban que solicitar una temporada de B dentro de A devuelve una selección vacía, sin competiciones ajenas. Es validación con dos estructuras sintéticas, no validación con otra liga real.

## 10. Propuesta concreta de B02

Contrato versionado de lote local, adaptadores separados de la normalización, resolución por claves de fuente/alias explícitos, evidencia por registro, CLI de vista previa e incidencias y promoción transaccional revisada. Primero JSON/CSV sintético o suministrado con permiso. Ensayo real de segunda solo cuando se resuelva su autorización. La secuencia y criterios de entrega se detallan en [TASKS](TASKS.md#b02-implementado-y-verificado).

Se detiene el trabajo al finalizar B01 para revisión del usuario.
