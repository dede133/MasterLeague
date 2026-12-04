# B04 — calendario, resultados y clasificación

2026-12-04. B03.1 aceptado visualmente; B04 implementado para revisión. Se conserva esa dirección, el dominio B01, PostgreSQL, el motor B02 y los datos de las tres organizaciones. Sin migraciones, dependencias nuevas, commits, pushes ni publicaciones. B05 no iniciado.

## 1. Funcionalidades implementadas

Calendario y resultados completos por competición, división/fase y grupo, con jornadas anterior/siguiente/directa, equipo, temporada completa agrupada, recarga y navegación del navegador. Se muestran fecha, hora, campo, estado y marcador cuando existen. Descansos separados y trazables. Clasificación completa con diez columnas, elección publicada/calculada, reglas/ajustes y detalle de diferencias. Pestañas, resúmenes, rail y navegación móvil conectados.

Ajustes menores: concordancia partido/partidos y encuentro/encuentros; pestañas desplazables con área táctil y foco; temporada completa en disclosure de cabecera; nombres largos dentro de filas/celdas y estados activos del apartado. No se realiza otro rediseño.

## 2. Componentes reutilizados y creados

`Portal`, `ContextSelect`, `MatchList`, `TeamIdentity`, `Icon`, `SectionHeading`, `EmptyState` y `StandingsSummary` se mantienen. `MatchList` añade modo completo (hora/estado/campo) y puede omitir la jornada repetida. `SportsPage` comparte toolbar, navegación de jornada, filtros y agrupación entre ambas páginas; su tabla completa añade fuentes, comparación y reglas. Se conservan carga, error y selección no disponible.

`src/application/sports-view.ts` valida selección y adapta el modelo de lectura a las funciones estrictas `calculateStandings` y `compareStandings` existentes. Los componentes no recalculan puntos. `loadPortal` resuelve metadatos una vez y las consultas deportivas usan solo el contexto elegido, sin N+1. Detalle en [ARCHITECTURE](ARCHITECTURE.md) y [DESIGN_SYSTEM](DESIGN_SYSTEM.md).

## 3. Rutas disponibles

Base existente: `/o/:organizacion/:temporada/:competicion[/:faseId[/:grupoId]]`. Se añaden los sufijos `/calendario`, `/resultados` y `/clasificacion`. Fases y grupos conservan UUID porque no tienen slug; la división se resuelve desde su fase. Ninguna ruta depende de nombres o de tres divisiones fijas.

Enlaces directos de la base local de trabajo, segunda división de Liga del Parque:

- [Calendario](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/df7d745b-2d14-4894-8337-2a49f1ce1f5d/calendario)
- [Resultados](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/df7d745b-2d14-4894-8337-2a49f1ce1f5d/resultados)
- [Clasificación publicada](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/df7d745b-2d14-4894-8337-2a49f1ce1f5d/clasificacion) y [calculada](http://127.0.0.1:3001/o/liga-del-parque/2026-27/liga/df7d745b-2d14-4894-8337-2a49f1ce1f5d/clasificacion?tabla=calculada).

Otro seed/import inicial puede generar UUID distintos para C; los enlaces de navegación se generan siempre desde PostgreSQL, sin hardcodear este ID.

## 4. Jornadas, filtros y descansos

`jornada=UUID|todas` y `equipo=UUID` mantienen la selección compartible. Equipo representa un equipo del contexto, no una posición en un array. Calendario inicia en la jornada del próximo partido pendiente con fecha futura en la zona de la organización; si no existe usa el primer pendiente, y finalmente la última jornada disponible. Resultados inicia en el último orden deportivo con resultados, aunque sea parcial; sin resultados comienza en la primera jornada. Sin jornadas se explica el vacío.

Los límites se desactivan sin enlaces ficticios. El número de jornadas procede de la base. La temporada completa usa un disclosure por jornada y filtrar equipo lo abre para consultar sus encuentros y descansos. Cambiar apartado conserva filtros compatibles; cambiar división reinicia filtros y conserva apartado; cambiar organización/temporada reinicia el ámbito dependiente. UUID ajeno, parámetro repetido/desconocido o incompatible devuelve selección no válida con enlace para restablecer, sin fallback silencioso.

Los aplazados siguen en su jornada original, incluso si se disputan después. Un descanso es una fila separada con equipo y evidencia, nunca un partido. Hora, fecha y campo nulos conservan etiquetas; 0–0 se presenta como marcador final, mientras ausencia de resultado usa guiones y estado escrito. Los resultados incluyen encuentros aún sin finalizar de la jornada para que sea visible su cobertura.

## 5. Clasificaciones

Columnas Pos./Equipo/PJ/V/E/D/GF/GC/DG/Pts, abreviaturas con etiqueta y caption accesible. Publicada tiene prioridad; si falta se muestra calculada y se identifica. Elegir explícitamente publicada sin snapshot muestra su ausencia y acceso al cálculo. Fases/grupos tienen tablas separadas; eliminatorias explican que la clasificación de liga no se aplica.

El cálculo B01 usa resultados finalizados válidos hasta la última jornada deportiva con resultados, puntos y desempates configurados, ajustes con evidencia y posiciones compartidas. No adopta el corte anterior de una publicación para esconder resultados posteriores. Las reglas desconocidas, pendientes en el corte, empates sin resolver y otros avisos generan provisionalidad. No se inventan ascensos, descensos ni criterios oficiales.

La comparación B01 conserva valores originales y muestra campo/equipo/publicada/calculada. Fecha desconocida, observaciones posteriores, cortes diferentes o cálculo provisional impiden una conclusión deportiva. Fuentes oficiales y sintéticas no se mezclan. Toda la evidencia de navegador usa publicaciones **sintéticas**: la discrepancia A no es una clasificación oficial real. La rama de metadatos oficiales se comprueba con un caso hipotético unitario, sin descargar ni publicar datos reales.

## 6. Casos especiales comprobados

| Caso                                                         | Evidencia                                                                   |
| ------------------------------------------------------------ | --------------------------------------------------------------------------- |
| Segunda con 22 jornadas, 110 partidos y 22 descansos         | Lectura real PostgreSQL, filtro por equipo: 20 partidos + 2 descansos       |
| Primera/tercera de otras dimensiones; grupos                 | Navegación dinámica y tablas separadas A/B/C                                |
| Sin partidos; temporada sin disputar                         | Organización de prueba solo en base E2E, vacíos y cálculo cero identificado |
| Jornada parcial/aplazados                                    | C J9: cuatro resultados y un aplazado; pendientes no suman PJ               |
| Aplazado finalizado posteriormente                           | PostgreSQL temporal: queda en J9, cinco finalizados y dos PJ adicionales    |
| Fecha/hora/campo desconocidos, cancelado y 0–0               | Listados completos C/A/B y E2E                                              |
| Publicación discrepante, ajuste −1 y desempates desconocidos | A: valores preservados, diferencia GF y cálculo provisional                 |
| Sin publicación; puntuación alternativa                      | B: cálculo con 4/2/0; grupo con otra regla                                  |
| Publicación anterior al cálculo / observaciones posteriores  | Unitarias y PostgreSQL, comparación no concluyente                          |
| Eliminatoria                                                 | Sin tabla de liga forzada, plazas pendientes conservadas                    |
| Aislamiento y parámetros inválidos                           | PostgreSQL y E2E, sin datos de otro contexto                                |

## 7. Capturas y revisión

[Índice de capturas B04](validation/b04/README.md): doce escenas en 390×844, 768×1024, 1440×900 y 1920×1080, cada una completa y primer viewport. Incluye selector enfocado, equipo, J1/J9, ambas fuentes, discrepancia, scroll de tabla y vacíos. `regression/` contiene capturas nuevas de las pantallas anteriores y A/B; se conservan los originales B03/B03.1.

Problemas detectados y corregidos: mínimo intrínseco de grid que desbordaba la tabla; columnas sticky también en tablet; pintura de celdas superpuestas al desplazar (bordes separados y ancho de equipo contenido); estado escrito demasiado ajustado en la columna móvil; capturas tomadas durante streaming/transición (espera explícita al contenido y fuente correctos). Las capturas son de la interfaz real, sin resultados insertados en el DOM.

Revisión de acabado independiente con [Impeccable](C:/Users/roger/.codex/skills/impeccable/SKILL.md): **disposition: ship**, cinco secciones, 96 capturas de escena verificadas y originales de tabla móvil/scroll, estados y escritorio inspeccionados; sin correcciones materiales solicitadas. [Informe de revisión](validation/b04/finish-review.md). La comprobación documental sincroniza la extensión mínima de `DESIGN.md` y su sidecar, conservando tokens y seis muestras; [evidencia documental](validation/b04/documentation-check.md). El detector ejecutado una vez informa 100 avisos orientativos de rampas/colores/radio frente a los índices y cero bloqueantes; no se amplía B04 para reparar esa deriva preexistente.

## 8. Comprobaciones individuales

| Comprobación                               | Resultado                                            |
| ------------------------------------------ | ---------------------------------------------------- |
| Typecheck                                  | Correcto: Next typegen y TypeScript estricto         |
| Lint                                       | Correcto, cero warnings                              |
| Formato                                    | Correcto: Prettier                                   |
| Build                                      | Correcto: Next 16.5.0, rutas SSR dinámicas           |
| Unitarias dominio/importador/presentación  | 56 correctas                                         |
| PostgreSQL dominio/importador/lecturas B04 | 51 correctas                                         |
| Playwright                                 | 21 correctas; Chromium, cuatro tamaños y regresiones |

El build y la suite final de Playwright se ejecutaron fuera del sandbox Windows por el bloqueo de creación de junctions de Turbopack; no se cambió configuración del sistema. [Comprobación de producción local](validation/b04/production-smoke.json): navegador sobre el build servido en `127.0.0.1:3001`, cuatro accesos (calendario, resultados y ambas fuentes de clasificación) con respuesta 200 y contenido correcto de segunda división. [Integridad de la base de trabajo](validation/b04/data-integrity.json): se mantienen 11 equipos, 22 jornadas, 110 partidos, 22 descansos, 42 resultados y tabla publicada coherente de C.

Se mantienen las pruebas previas. Solo se adapta el acceso al selector de temporada, se sustituye la expectativa de pestaña pendiente por enlace funcional y las nuevas capturas van a B04. E2E prepara y elimina una base propia: los casos límite no sobrescriben A/B/C de trabajo. El esquema, fixtures originales, importador y funciones de dominio permanecen conservados.

## 9. Limitaciones y pendientes

No se han resuelto permisos ni paridad deportiva con Estadi. Sin auditoría WCAG completa, lector de pantalla físico, Safari/Firefox o dispositivos reales; evidencia de Chromium en tamaños definidos y teclado/foco/scroll. La selección nativa de jornada se captura enfocada, sin recrear su popup de sistema.

Consultas acotadas por competición/fase, con filtrado y cálculo en memoria de ese conjunto; sin paginación SQL ni benchmark de ligas masivas. La calculada usa la clase de los resultados/ajustes y rechaza fuentes mezcladas. No hay un cálculo histórico interactivo a cortes arbitrarios. Sin cuadros completos de Copa, goleadores completos, documentos, auth, administración ni funciones avanzadas.

## 10. Propuesta concreta para B05

Tras aceptación de B04: ranking completo de goleadores por organización/temporada/competición/fase/grupo, con nombres mínimos autorizados o propios, goles, posiciones compartidas y valores desconocidos; selección por URL y navegación reutilizada. Presentar publicación y fecha/cobertura con evidencia, sin inferir autores desde el marcador. Validar todas las divisiones de Liga del Parque y las organizaciones A/B, vacíos, empates y aislamiento en PostgreSQL/Playwright y capturas móvil/escritorio. No iniciar B05 antes de la revisión del usuario.
