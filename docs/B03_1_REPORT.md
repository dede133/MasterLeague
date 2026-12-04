# B03.1 — Refinamiento deportivo y demostración representativa

2026-12-04. **Implementado para revisión. B04 sin iniciar.** Se mantienen dominio, persistencia, motor B02 y organizaciones A/B. Sin dependencias nuevas, cambios de esquema, commits, pushes ni publicaciones.

## Resultado visible

Organización en menú de cabecera y temporada discreta; divisiones y competiciones mediante enlaces directos generados desde la base. En escritorio, rail lateral y listados/tabla en paralelo dentro de 1720px; en móvil, navegación horizontal de divisiones y barra inferior de cuatro iconos con destinos reales. Fases y grupos mantienen sus rutas. Los apartados completos pendientes continúan identificados y sin enlaces simulados.

Equipos y escudos originales ganan protagonismo, con marcadores tabulares de 21–22px y guiones claramente distintos de 0–0. Las filas conservan los equipos en vertical, agrupando jornada/fecha; campo, zona y evidencias quedan en detalles accesibles por grupo. La tabla presenta hasta 12 filas compactas, nombres completos y puntos destacados. No hay titulares comerciales ni nuevos efectos decorativos.

Se modifican `Portal`, `MatchList`, `StandingsSummary`, `ContextSelect` y estilos. `TeamIdentity` incorpora SVG determinista para sintéticos, color configurable y fallback ante fallo de escudo local; `Icon` comparte siete símbolos de trazo coherente. `table-quality` solo genera avisos de calidad, sin recalcular la clasificación. Rutas y consultas deportivas B03 se conservan; el catálogo de navegación abarca ahora la temporada completa y valida explícitamente la relación fase/competición.

## Demostración e integridad

**Liga del Parque · 2026/27**, propia y ficticia. Primera y tercera: 8 equipos y 56 partidos cada una. Segunda: 11 equipos, 22 jornadas, 110 enfrentamientos, 22 descansos, 42 resultados en las primeras nueve jornadas, 3 aplazados y 65 pendientes. Copa con dos grupos de 4 y dos semifinales con plazas desconocidas. Dos campos ficticios. Total: 27 equipos distintos y 539 registros importados mediante B02.

Calendario por rotación y vuelta invertida: cada pareja juega una vez por sentido, cada equipo 20 partidos y dos descansos. La clasificación sintética procede del cálculo existente con corte 9; los goleadores acumulados suman los GF de cada equipo. En la base local se verifican todos los campos de la tabla y los 33 goleadores de segunda: 191 goles y ningún descuadre. La tabla tiene partidos sin finalizar en el corte, y lo indica.

La integración importa dos veces el contrato y compara todas las filas de A/B antes/después, incluidos metadatos: no cambian. La segunda aplicación devuelve el mismo lote sin creaciones/actualizaciones. La regeneración del JSON también conserva exactamente su SHA-256. Detalles y comandos en [DEMO_DATA](DEMO_DATA.md); auditoría real en [data-integrity.json](validation/b03-1/data-integrity.json).

## Comparación visual y correcciones

[Comparativa móvil antes/después](validation/b03-1/comparison-mobile.png) · [Comparativa de escritorio](validation/b03-1/comparison-desktop.png). Mismo contexto Roble de A y mismos datos; las capturas B03 se conservan.

El primer partido de la nueva segunda aparece antes de 400px en 390×844, verificado por Playwright. Antes, los selectores y la navegación ocupaban el tramo principal de la pantalla. Los listados muestran ahora equipos/marcadores con menos metadatos repetidos y la clasificación tiene más espacio en escritorio. El menú permite cambiar de organización sin ocupar una fila permanente.

Tras la primera inspección se compactaron altura de fila y tabla, se eliminó la división repetida por grupo y se equilibraron las vistas sin clasificación. El revisor independiente pidió un único ajuste material: que los problemas conocidos de tablas no quedasen dentro de la procedencia. Ahora A muestra su fila publicada que requiere revisión (GF/GC/DG no cuadran), sin corregirla; segunda muestra sus tres partidos sin finalizar en el corte. Los detalles explican los valores originales. El pase final `ship` confirma ese ajuste resuelto en las ocho tablas de los cuatro tamaños; no se presenta como una nueva auditoría completa.

**Capturas prioritarias:** [segunda móvil](validation/b03-1/second-390-viewport.png), [segunda tablet](validation/b03-1/second-768-viewport.png), [segunda escritorio](validation/b03-1/second-1440-viewport.png), [1920px](validation/b03-1/second-1920-viewport.png). [Índice completo](validation/b03-1/README.md): inicio, segunda, próximos, resultados, clasificación, navegación, menú y organización original en los cuatro tamaños, más regresiones A/B y estrés a 360px.

## Comprobaciones

| Comprobación               | Resultado                                                                                                       |
| -------------------------- | --------------------------------------------------------------------------------------------------------------- |
| Typecheck                  | Superado, TypeScript estricto y rutas Next                                                                      |
| Lint                       | Superado, cero warnings                                                                                         |
| Formato                    | `format:check` superado al cierre                                                                               |
| Build                      | Superado fuera del sandbox por junctions de Turbopack/Windows                                                   |
| Unitarias                  | 47 superadas: 41 existentes y 6 nuevas de demostración/avisos                                                   |
| PostgreSQL                 | 48 superadas: 47 anteriores y una integración representativa                                                    |
| Playwright                 | 12 superadas; navegación A/B/C, temporadas, divisiones, fases, grupos, estados, foco, nombres largos y capturas |
| Auditoría de datos locales | Ida/vuelta, descansos, tabla y goleadores correctos, sin inventar datos desconocidos                            |
| Regeneración del fixture   | SHA-256 idéntico                                                                                                |
| Revisión visual            | Capturas reales abiertas y revisión independiente; único ajuste material resuelto                               |

El detector Impeccable se ejecutó una vez: advirtió tamaños/colores fuera del DESIGN.md anterior. Se actualiza el sistema intencionadamente mediante la documentación final; no se afirma un resultado de cero hallazgos porque la salida extensa quedó truncada. Docker, Playwright y build necesitaron los permisos locales ya descritos. Se corrigieron durante el trabajo una marca BOM en package.json, una exportación de evidencia UTF-16 y el mapeo estricto del auditor DB→dominio; ninguna incidencia exigió cambiar el importador, el esquema o relajar pruebas.

## Revisión local y pendientes

URL de la nueva organización: **http://127.0.0.1:3001/o/liga-del-parque/2026-27**. Accede a Segunda División mediante el rail o las pestañas. El servidor de producción local usa el build final y PostgreSQL; no es un despliegue. Para reproducir: seguir README y `npm run dev`.

Pendientes: revisión/aceptación del usuario, páginas completas de B04, goleadores completos, Copa/documentos completos y datos reales autorizados. No hay auditoría WCAG integral, lector de pantalla, Firefox/WebKit ni prueba de carga. El logo local opcional tiene fallback implementado, pero no se ha ensayado con un asset real autorizado. Sin Git en esta carpeta, no se puede ofrecer diff/commit; no se inicializó un repositorio. **Detenido en B03.1 hasta la revisión.**
