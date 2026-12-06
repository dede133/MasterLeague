# B07 — Extracción, adaptación y actualización deportiva

Fecha: 2026-12-05. B05 y B06 aceptados funcionalmente por el usuario antes de comenzar. B07 implementado y verificado con material sintético propio; queda entregado para revisión. **B08 no iniciado.** Sin commits, pushes, publicación ni despliegue. El sistema visual se conserva; B09 mantiene la revisión de UX/UI.

## 1. Arquitectura implementada

El módulo `src/modules/extraction/` separa contratos locales, adquisición, parsers estructurados, OCR, normalización, pipeline y recuperación. El flujo es manifiesto → check → descubrimiento opcional → extracción → revisión/normalización → JSON v1 → preview B02 → apply explícito B02. La [referencia operativa](EXTRACTION.md) es propietaria de configuración y comandos.

La obtención conserva recursos autorizados por hash, estado, fechas, validadores HTTP y errores. La extracción se cachea por bytes/configuración/versión, no por URL. Se conservan filas originales, regiones OCR, revisiones y candidatos; la promoción comprueba que esos artefactos siguen correspondiéndose. Cuatro niveles de hallazgos: información, advertencia, error y pendiente de revisión.

`src/adapters/estadi-atletisme.ts` aísla rutas y límites propios de Estadi. `src/adapters/extraction-synthetic.ts` genera un caso propio independiente. El dominio y motor de importación no conocen Estadi ni sus URL. No hay un framework de scraping ni un segundo motor de importación.

**Modelo e importación:** B07 no añade tablas, migraciones o entidades deportivas ni modifica el contrato JSON v1. Reutiliza el registro de entidades y garantías B02/B06. El staging tiene manifiesto/revisión v1 propios, separados del contrato de importación. La única ampliación visible del portal es la fecha de última importación aceptada por organización, leída de PostgreSQL, sin rediseño.

## 2. Fuentes soportadas y permisos

Se revisaron AGENTS, TASKS, ROADMAP, B00/B02/B06, DATA_SOURCES, ARCHITECTURE e IMPORTS. Se reutilizó el inventario B00 de 27 rutas, incluidas divisiones, calendario/resultados/clasificación/goleadores, Copa, destacados, documentos, comité, sanciones e información. No se repitió el rastreo deportivo.

Se comprobaron únicamente [condiciones de uso](https://www.estadiatletisme.cat/condicionsdus) y [robots.txt](https://www.estadiatletisme.cat/robots.txt); se conservan estados, fecha, hashes y exclusiones en [source-review.json](validation/b07/source-review.json). La accesibilidad pública no concede derechos de transformación/reutilización. **No existe autorización suficiente acreditada para extraer y persistir contenido deportivo real.** No se descargaron sus imágenes, PDFs, hojas ni filas deportivas. El adaptador entregado tiene permiso pendiente y red desactivada.

| Fuente/formato                                              | Implementado                                                                        | Verificado en B07                                       | Pendiente real                                                                                        |
| ----------------------------------------------------------- | ----------------------------------------------------------------------------------- | ------------------------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| HTML de navegación y referencias a imágenes/enlaces/iframes | Descubrimiento sin seguimiento; diferencia hoja publicada de otros embeds           | HTML propio con variantes de envoltorio y URL           | Inventario B00 reutilizado; navegación actual no recrawleada                                          |
| HTML con tablas deportivas                                  | Parser determinista por cabeceras explícitas, errores ante estructura ambigua       | Tablas propias y cambios de orden/espacios              | B00 identificó JPG en las divisiones, no tablas numéricas HTML; ningún parser deportivo real validado |
| CSV y exportación estructurada autorizada                   | Delimitador/codificación configurados, cabeceras/referencias explícitas             | Tres publicaciones originales                           | Disponibilidad/licencia de exportaciones reales                                                       |
| Google Sheets publicado de Copa                             | Entrada HTML/CSV si se autoriza/configura una URL exacta; reconocimiento del enlace | Descubrimiento simulado y parsers comunes               | Hoja real sin abrir, sin verificar su temporada, gid, columnas, permisos o exportación                |
| JPG de calendario/resultados/clasificación/goleadores       | OCR local con regiones calibradas, revisión obligatoria                             | Ocho imágenes propias PNG/JPEG                          | Píxeles/formato/fechas/equipos y precisión reales sin verificar                                       |
| Copa, grupos, cruces, reconocimientos y resto del dominio   | Registros JSON B02 y mapeo tabular genérico a entidades existentes                  | Exportación sintética B06 completa; contrato preservado | Estructuras reales de Copa/destacados no verificadas; redirecciones solo conocidas por B00            |
| Reglamentos/documentos                                      | Referencias autorizadas mediante registros estructurados                            | Documento propio y corrección de versión                | Contenido/vigencia real; no extractor de texto PDF ni redistribución                                  |
| Comité, sanciones, contacto                                 | JSON/tablas configuradas o transcripción local revisada                             | Registros propios, asociaciones y actualización B06     | Parser específico de páginas reales no acreditado; no convertir normativa en sanciones individuales   |

La adaptación contempla organizaciones, temporadas, divisiones, equipos, jornadas, calendario, resultados, descansos, rankings, Copa y publicaciones mediante las entidades B02, sin hardcodear datos deportivos de Estadi. Eso no significa que todos sus formatos de origen estén automatizados. La errata `/resutlats2a`, la hoja y las redirecciones se conservan como metadatos de investigación, no como endpoints deportivos recién verificados.

## 3. Métodos de extracción y justificación

Se priorizan formatos estructurados. `parse5` interpreta HTML real tolerando envoltorios, entidades y reordenación de columnas; se exige una única tabla con cabeceras configuradas. Tablas combinadas, cabeceras ambiguas o filas incompletas provocan error. El lector CSV admite comillas/saltos y UTF-8/Windows-1252 explícitos; no adivina codificación o delimitador. JSON nativo valida todos los tipos del contrato existente y conserva sus valores originales.

Las fechas exigen año completo, formato y ámbito explícitos. No se inventan horarios, temporadas, equipos, descansos, ganadores o criterios. El 0–0 es distinto de vacío. Los IDs de partido provienen de correspondencias estables; cambiar fecha/marcador no crea otra identidad. Los alias son literales normalizados según B02; no hay corrección aproximada. El calendario y resultado solo se combinan cuando coinciden inequívocamente las referencias configuradas.

La extracción detecta referencias desconocidas/ambiguas, duplicados, fechas/marcadores inválidos, incompatibilidad con calendario y estructura incompleta. Reutiliza el contrato, validador deportivo, preview y transacción B02 para integridad contextual y discrepancias publicada/calculada. Un total individual superior a GF colectivos bloquea únicamente con ámbito/corte comparables. Los valores publicados incoherentes se conservan con advertencia, nunca se sustituyen por un cálculo.

El descubrimiento no sigue enlaces ni concede autorización. HTTP exige lista exacta, autorización declarada, revisión de condiciones y robots, HTTPS remoto, sin redirecciones ni credenciales en URL. Se limita tamaño, tiempo y frecuencia. Un cambio legal/robots bloquea hasta nueva revisión. No se exploran API privadas, gid alternativos ni endpoints deducidos.

## 4. Herramientas OCR evaluadas

Se comprobó la ausencia del ejecutable nativo Tesseract en PATH y su ubicación habitual de Windows. Se revisó su [documentación de instalación](https://tesseract-ocr.github.io/tessdoc/Installation.html); no se instaló otro binario ni se hizo un benchmark nativo.

Se eligió **un único motor Tesseract**, ejecutado mediante [Tesseract.js](https://github.com/naptha/tesseract.js) 7.0.0 con modelo inglés local `@tesseract.js-data/eng` 1.0.0. Su [API documentada](https://github.com/naptha/tesseract.js/blob/master/docs/api.md) permite segmentación y salida TSV. Se probó realmente en Windows con Node 22.16.0. Sharp 0.35.6 genera/preprocesa imágenes propias; `parse5` 8.1.1 sirve al HTML. Versiones exactas en lockfile.

El idioma se instala como dependencia npm y se carga desde disco; no se usan claves, API, modelos descargados durante extracción ni servicios de pago. No se compararon múltiples motores, modelos catalán/español, IA o visión externa. La evaluación nativa es de disponibilidad/documentación, no de precisión.

Se ensayó primero segmentación de tabla completa y luego una mejora acotada por celdas, con recorte, escalado/grises y margen blanco. La rejilla es manual/configurada; no existe detector general de filas/columnas. Se conservan confianza, texto/TSV y región original, sin reparación probabilística de nombres o marcadores. Se detuvo el ajuste tras demostrar el límite práctico.

## 5. Precisión reproducible

Ocho imágenes originales: calendario, resultados, clasificación y goleadores, cada una en resolución normal y JPEG reducido/degradado. Incluyen nombres largos/acentos, alias explícitos, huecos, texto de varios tamaños, fechas, horas y marcadores. Los valores esperados se generan antes de extraer; no se corrigen las expectativas a partir del OCR.

Comparación estricta tras normalizar espacios. Una fila correcta exige todas sus celdas correctas. Las detecciones siguientes excluyen el bloqueo general por revisión, para no inflar la capacidad del validador.

| Método                | Registros completos correctos | Celdas correctas  | Filas erróneas detectadas / no detectadas por reglas               | Celdas erróneas con confianza ≥85 | Tiempo de esta ejecución |
| --------------------- | ----------------------------- | ----------------- | ------------------------------------------------------------------ | --------------------------------- | ------------------------ |
| CSV/HTML/JSON propios | 38/38                         | 232/232 tabulares | Sin errores en estas muestras válidas; casos adversos en unitarias | No aplica                         | 13,7 ms de parsing       |
| OCR tabla completa    | 0/24                          | 64/180 (35,6 %)   | 22 / 2                                                             | 9                                 | 2,89 s                   |
| OCR por celdas        | 3/24 (12,5 %)                 | 146/180 (81,1 %)  | 21 / 0                                                             | 19                                | 3,64 s                   |

Los JSON nativos cuentan como registros, no como celdas tabulares. Tiempo de parsing estructurado excluye PostgreSQL/red; tiempos OCR incluyen su ejecución local medida por el script. Son observaciones de una máquina/ejecución y pueden variar. Los [JSON y filas crudas](validation/b07/README.md) permiten repetir y auditar cada diferencia.

El 0 de errores no detectados del modo por celdas solo describe estas 24 filas con cuatro equipos conocidos y configuración calibrada. **No demuestra detección universal:** una prueba introduce un marcador erróneo pero plausible 9–1 y demuestra que las reglas pueden aceptarlo; la revisión obligatoria lo mantiene sin aplicar. Tampoco una confianza alta garantiza exactitud.

Todas las 24 filas OCR necesitan cotejo del operador. El test de corrección usa valores esperados sintéticos para construir una revisión y comprobar el flujo; no mide precisión ni rapidez de una persona. No se ha medido un estudio humano ni una muestra deportiva real autorizada.

Conclusión operativa: el OCR local sirve como borrador, **no alcanza fiabilidad suficiente para importar sin revisión**. La alternativa económica es CSV autorizado o transcripción/revisión breve local con el mismo validador. No se justifica añadir motores o contratar servicios sin conocer antes la muestra real y sus permisos. La precisión sintética no se extrapola a JPG de Estadi.

## 6. Comandos disponibles

`npm run extract --` ofrece `inventory`, `init-estadi`, `check [--full]`, `discover`, `extract`, `normalize`, `inspect`, `preview`, `apply`, `rollback-plan` y `rollback-apply`. Revisión local con `--review`; aplicación/compensación con `--by`; recuperación con UUID explícito `--run`.

`npm run extract:fixtures` regenera material propio. `npm run extract:benchmark -- --table` y sin flag miden los dos modos del mismo motor; `node --import tsx scripts/extraction-structured-benchmark.ts` mide extracción estructurada. `test:extract` selecciona las unitarias de extracción; `test:update` las ocho de actualización con PostgreSQL. [EXTRACTION](EXTRACTION.md) contiene la secuencia completa, argumentos, archivos, códigos de salida, revisión y tratamiento de fallos.

No se instala cron, tarea Windows, infraestructura cloud, cola ni panel. Una futura tarea local podría preparar borradores y guardar salida; revisión y apply seguirían explícitos. No se ha programado esa ejecución en B07.

## 7. Flujo completo de actualización verificado

La competición propia vive en organización aislada; A/B y Parque se cargan como controles de preservación. Las pruebas usan bases temporales, no la base de trabajo:

1. **Publicación inicial:** jerarquía, cuatro equipos, dos jornadas y cuatro encuentros pendientes; 24 registros creados.
2. **Resultados/tablas:** m1 finaliza 2–1, m2 aplazado, clasificación y goleadores publicados, documento/comité/sanción/reconocimiento/contacto propios; 13 registros creados y 2 actualizados, 22 sin cambio.
3. **Corrección:** m1 pasa a 1–1; m3 cambia a 20:30; se corrigen tablas/goleadores y versión de documento. Cero creaciones, 9 actualizados, 28 sin cambio.

Los partidos conservan UUID. Se comprueba aplicación con datos dudosos bloqueada, corrección literal mediante archivo local, recurso requerido retirado, discrepancias conservadas y fallo SQL deliberado después de una primera escritura: toda la transacción deportiva se revierte. El último lote válido queda disponible; no se elimina información por pérdida de un recurso.

Playwright ejecuta las mismas tres publicaciones contra su PostgreSQL temporal y consulta la interfaz SSR: pendiente → 2–1 → 1–1, aplazamiento, hora 20:30, goleadora 2 → 1, puntos publicados 3 → 1 y última importación. Se verifican móvil/escritorio y ausencia de desbordamiento, sin iteraciones estéticas.

La recuperación de la tercera publicación restablece los valores anteriores con un nuevo lote compensatorio y conserva cuatro partidos e historial. Solo se admite el último lote aceptado de organización/fuente compuesto por actualizaciones, sin nuevas identidades/alias/metadatos, y con after-images coincidentes. Se rechazan creación inicial, recuperación de lotes anteriores y cambios posteriores. No es un undo general ni borra nuevos documentos/snapshots.

## 8. Idempotencia y detección de cambios

[update-flow.json](validation/b07/update-flow.json) conserva IDs observados, conteos, hashes antes/después y resultados reales de las pruebas. La repetición exacta de publicación 3 devuelve `unchanged`, cero creaciones/actualizaciones, y no modifica ninguna fila ni otro lote. Los snapshots completos de las tres organizaciones de control coinciden antes/después.

Se prueban mismo contenido/misma URL, bytes idénticos en URL nueva y contenido nuevo en URL estable. La caché evita reextraer también al cambiar la URL sin cambiar bytes; la revisión depende además del fingerprint/configuración. ETag/Last-Modified y 304 se prueban mediante servidor HTTP local controlado, incluido 304 sin caché, redirección rechazada, 404, 500, cambio de condiciones y robots. `--full` detecta cambio de bytes aun si un servidor mantiene un ETag incorrectamente inmutable.

Un recurso retirado/inaccesible registra error y retiene hash previo; no ejecuta bajas deportivas. Los fallos de extracción/revisión no sustituyen el último lote válido. El artefacto original/candidato modificado o una revisión obsoleta bloquean promoción. La CLI real se prueba con preview/apply/repetición/inspect en PostgreSQL temporal.

La atomicidad cubre PostgreSQL. Un cierre entre commit e informe local puede retrasar `state.lastApplied`; B02 sigue siendo la autoridad y repetir el mismo lote revalida sin duplicados. Se documenta ese procedimiento; no se afirma atomicidad distribuida entre archivos y base.

## 9. Coste estimado semanal

**Servicios externos recurrentes: 0 €** con el equipo Windows/PostgreSQL existente; sin API, cuenta de pago ni cloud. Las dependencias/modelo se instalan una vez con npm. Electricidad, almacenamiento y mantenimiento del equipo no se han medido. El coste real dependerá del número de recursos modificados, su calidad y permisos.

Presupuesto ilustrativo, no medición real: 6 tablas modificadas × 40 filas × 5–10 segundos de cotejo por fila + 5 minutos de operación = **25–45 minutos semanales**. Si se valora ese tiempo a 20 €/hora como supuesto interno, serían 8,33–15 € de dedicación; no es una tarifa externa ni precisión/tiempo acreditado sobre Estadi. CSV autorizado reduciría revisión mecánica, manteniendo preview y resolución de advertencias. No existe una actualización real semanal medida.

## 10. Intervención manual necesaria

Obtener permiso suficiente; configurar recursos exactos, ámbito, IDs/alias y formato; para imágenes calibrar regiones. Tras cada cambio, cotejar filas requeridas contra original, confirmar/corregir/excluir con motivo y revisor. Revisar advertencias/discrepancias y preview; aplicar explícitamente. Ninguna regla elige un equipo aproximado ni inventa un valor faltante.

No se usan votos, administración, aprobación multiusuario ni interfaces nuevas. El formato local de revisión está ligado a recursos/configuración por fingerprint. Una fila excluida no elimina información existente; una publicación nueva de ranking requiere identidad/corte nuevos configurados, mientras una corrección puede conservar su identidad.

## 11. Funcionalidades realmente verificadas

- **Implementadas y verificadas con material propio:** parsers CSV/HTML/JSON, OCR local Windows, revisión/fingerprint, validación, almacenamiento/caché, transportes HTTP controlados, pipeline/CLI, recuperación acotada y tres actualizaciones B02/PostgreSQL/interfaz. Exportación nativa B06 y A conserva todos los valores del contrato.
- **Verificadas sobre fuente real solo como metadatos de permiso:** respuesta/hash de condiciones y robots. Se reutilizan observaciones B00 para rutas/formatos potenciales.
- **No verificadas con datos deportivos reales autorizados:** ninguna extracción/conciliación deportiva de Estadi, exactitud de OCR real, estructura de hoja/tabla real, temporada/alias/reglas/volúmenes/vigencia documental.

Las funcionalidades deportivas ya aceptadas siguen en B06; B07 incorpora alimentación y actualización, sin nuevas reglas deportivas. Los controles A/B/Parque y las suites previas se mantienen.

## 12. Limitaciones y deuda técnica

Permiso deportivo real pendiente; no se puede afirmar alimentación productiva de Estadi. No hay parser específico verificado para sus imágenes/hoja/documentos ni extracción PDF. El OCR requiere calibración y revisión completa; no se ha medido calidad con otros idiomas o formatos reales.

El flujo es acotado: 50 recursos, 8 MiB por recurso, HTTP 15 s, intervalo remoto 1,5 s por origen, 20 millones de píxeles, 30 s por imagen, rejilla hasta 200 filas/20 columnas y JSON B02 de 2 MiB/5.000 registros. No crawling recursivo, JavaScript dinámico, exportación deducida, endpoints privados, eliminación automática o sincronización programada.

El lock y journal son locales; no coordinan varios hosts. Ante cierre brusco se inspecciona el lock antes de retirarlo manualmente. El historial local puede crecer; no hay política automática de retención/backup ni transacción conjunta filesystem/PostgreSQL. La compensación no cubre altas, metadatos ni modificaciones posteriores; en esos casos se prepara un parche explícito. No hay benchmark de grandes volúmenes o operación real semanal.

## 13. Resultado individual de pruebas

Entorno: Windows, Node 22.16.0, PostgreSQL local real mediante Compose; bases temporales independientes en integración/E2E. Automatización sin dependencia de Estadi u otra web externa. Resultado final registrado también en [validación](validation/b07/README.md).

| Comprobación                 | Comando                                  | Resultado                                                                                             |
| ---------------------------- | ---------------------------------------- | ----------------------------------------------------------------------------------------------------- |
| TypeScript y rutas Next      | `npm run typecheck`                      | Correcto, código 0                                                                                    |
| ESLint sin warnings          | `npm run lint`                           | Correcto, cero warnings                                                                               |
| Formato                      | `npm run format:check`                   | Correcto, todos los archivos incluidos cumplen Prettier                                               |
| Build producción             | `npm run build`                          | Correcto, compilación/TypeScript/generación finalizados                                               |
| Unitarias completas          | `npm run test`                           | 84/84 correctas; incluye 16 de extracción; 5,94 s                                                     |
| PostgreSQL completo          | `npm run test:db`                        | 72/72 correctas; incluye 8 de actualización; 60,76 s                                                  |
| Playwright producción        | `npm run test:e2e:production`            | 38/38 correctas, 1,5 min; incluye flujo B07 y las 37 previas                                          |
| Extracción estructurada      | Script de benchmark                      | 38/38 registros; 232/232 celdas tabulares                                                             |
| OCR baseline                 | `npm run extract:benchmark -- --table`   | Ejecutado; precisión insuficiente, 64/180 celdas                                                      |
| OCR por celdas               | `npm run extract:benchmark`              | Ejecutado; 146/180 celdas, revisión obligatoria                                                       |
| Cambios/errores/recuperación | Unitarias + `tests/database/b07.test.ts` | Correctos: caché/HTTP/fallos/revisión/atomicidad/compensación/CLI; incluidos en suites completas      |
| Móvil/escritorio             | Playwright, 390/1440 px B07              | Capturas inspeccionadas: 1–1 corregido, aplazado, nombres largos y fecha de importación; sin overflow |

El primer pase de navegador obtuvo 37 correctas y un fallo de selector en el último control de B07 por coexistencia del estado de carga y contenido SSR. Se corrigió el selector de prueba a `#contenido`; la suite completa repetida obtuvo 38 correctas. No se modificó lógica deportiva para resolverlo. La configuración de desarrollo permanece disponible, pero el resultado final citado corresponde a producción local.

La inspección de capturas detectó que se habían tomado durante el estado de carga pese a existir ya el texto en el DOM de streaming. Se añadió espera explícita de fin de carga/contenido visible y se repitió la prueba B07: 1/1 correcta, 10,3 s con preparación. Las dos capturas regeneradas se abrieron y muestran los datos finales. No se hicieron ajustes estéticos.

## 14. Propuesta concreta para B08

Tras revisión y nueva autorización: incorporar una segunda liga con exportación expresamente autorizada; si no existe permiso, utilizar otro fixture original identificado como sintético. Definir su manifiesto/fuente, marca, temporada, campos, equipos, formatos y puntuación distintos mediante configuración y contrato existente. Ejecutar dos actualizaciones, una corrección y repetición, comprobar referencias/alias, procedencia, aislamiento y navegación frente a A/B/Parque.

Aceptar B08 solo con evidencia de que no requiere condicionales por nombre de liga en dominio/componentes y con límites reales/sintéticos separados. Si se obtiene permiso de Estadi, hacer antes un ensayo pequeño autorizado con ground truth independiente y revisión completa; no extrapolar este benchmark. No abrir B09 ni rediseñar en B08. **B07 se detiene aquí para revisión; B08 no iniciado.**
