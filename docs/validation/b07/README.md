# Evidencias funcionales B07

Material original sintético, salvo metadatos de condiciones/robots. No contiene descargas deportivas de Estadi. Informe propietario: [B07_REPORT](../../B07_REPORT.md); operación: [EXTRACTION](../../EXTRACTION.md).

[checks.json](checks.json) resume los resultados finales observados: typecheck, lint, formato y build correctos; 84 unitarias, 72 PostgreSQL y 38 Playwright correctas. Incluye la repetición B07 para capturar contenido visible; las capturas se abrieron para inspección funcional.

| Archivo                                                                    | Evidencia y reproducción                                                                                                                                                   |
| -------------------------------------------------------------------------- | -------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| [source-review.json](source-review.json)                                   | Estado/hash/fecha de legal y robots, sin contenido deportivo. Script manual `scripts/research-estadi-b07.ts`; no forma parte de pruebas automáticas                        |
| [structured-benchmark.json](structured-benchmark.json)                     | 38/38 registros, 232/232 celdas tabulares. `node --import tsx scripts/extraction-structured-benchmark.ts`                                                                  |
| [ocr-benchmark-table.json](ocr-benchmark-table.json)                       | Baseline del mismo Tesseract, 64/180 celdas y 0/24 filas correctas. `npm run extract:benchmark -- --table`                                                                 |
| [ocr-benchmark.json](ocr-benchmark.json)                                   | Recortes por celda, 146/180 celdas y 3/24 filas correctas. `npm run extract:benchmark`                                                                                     |
| [ocr-rows-table.json](ocr-rows-table.json), [ocr-rows.json](ocr-rows.json) | Texto/confianza/regiones originales y hashes de imágenes/configuración para auditar métricas                                                                               |
| [update-flow.json](update-flow.json)                                       | Tres publicaciones observadas, IDs/conteos, repetición sin cambios, recuperación y controles de preservación A/B/Parque. `npm run test:update` o suite PostgreSQL completa |
| [updated-results-390.png](updated-results-390.png)                         | Resultado corregido leído desde PostgreSQL temporal en móvil                                                                                                               |
| [updated-results-1440.png](updated-results-1440.png)                       | Misma publicación en escritorio                                                                                                                                            |

Fixtures en `fixtures/extraction/`; `npm run extract:fixtures` regenera imágenes, formatos estructurados, manifiestos y expectativas. Las capturas se regeneran con `npm run build` y después `npm run test:e2e:production`; no ejecutar ambos simultáneamente. Los PNG pueden estar ignorados en un clon; sus scripts y este índice se conservan.

Las imágenes OCR contienen calendario/resultados/clasificación/goleadores en resolución normal y JPEG reducido/degradado. Se comparan textos exactos tras espacios, con rejillas calibradas manualmente; no se confunden porcentajes de celdas con filas completas. La comparación estructurada usa valores esperados redactados antes de serializar; JSON nativo cuenta como registros, no como celdas.

Los tiempos son los medidos por cada script en esta máquina, no SLA. Las 24 filas OCR requieren revisión. Los casos de HTTP se prueban con servidor loopback propio; las pruebas no dependen de disponibilidad de ninguna web externa. No existe prueba deportiva real autorizada ni estudio de precisión humana.
