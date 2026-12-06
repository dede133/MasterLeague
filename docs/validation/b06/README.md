# Evidencia funcional B06

Capturas reales generadas por `tests/e2e/b06.spec.ts` sobre el build de producción de Next.js y PostgreSQL efímero propio, con datos sintéticos. Los PNG quedan locales según `.gitignore`. Se conservan las evidencias históricas B04/B05. Reproducción: `npm run build` y después `npm run test:e2e:production`.

| Escena                                                   | 390×844               | 1440×900               |
| -------------------------------------------------------- | --------------------- | ---------------------- |
| Cruces, rondas, ida/vuelta, penaltis y plazas pendientes | `cruces-390.png`      | `cruces-1440.png`      |
| Documentos y enlaces                                     | `documentos-390.png`  | `documentos-1440.png`  |
| Comité y publicaciones                                   | `comite-390.png`      | `comite-1440.png`      |
| Sanciones y filtros                                      | `sanciones-390.png`   | `sanciones-1440.png`   |
| Información/contacto opcionales                          | `informacion-390.png` | `informacion-1440.png` |
| Reconocimientos publicados                               | `destacados-390.png`  | `destacados-1440.png`  |

La prueba comprueba ausencia de desbordamiento de documento y errores JS, controles etiquetados y contenido cargado. Las pruebas funcionales adicionales recorren fases/grupos, tablas, documentos HTML, filtros/reload y A/B. No constituyen revisión estética B09 ni auditoría WCAG exhaustiva. Resultado final en [B06_REPORT](../../B06_REPORT.md).

Doce capturas inspeccionadas: contenido legible, cruces en listado móvil, estados/penaltis/plazas visibles, filtros operativos y sin desbordamiento del documento. Se corrigieron destinos móviles que apuntaban a anclas de otra página y se habilitó el foco de teclado para desplazar rondas. Sin cambio de identidad o refinamiento estético general. Suite completa final: 37/37, incluidas las 31 pruebas anteriores.

[data-integrity.json](data-integrity.json) registra la lectura de la base local, incluidos el ajuste original de A y rutas resueltas. [production-smoke.json](production-smoke.json) registra nueve rutas locales HTTP 200. No contienen credenciales ni datos reales de Estadi.
