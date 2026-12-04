# Revisión visual B04

Capturas reales de Chromium con Next.js y PostgreSQL. Reproducción: `npm run db:up` y `npm run test:e2e`. El runner prepara una base temporal propia con seed A/B, Liga del Parque mediante B02 y casos propios sin partidos/sin disputar; no modifica la base de trabajo. Los UUID de esa base son efímeros: los enlaces locales estables de trabajo están en [B04_REPORT](../../B04_REPORT.md).

Cada escena tiene captura completa `nombre-ancho.png` y primer viewport `nombre-ancho-viewport.png`. Dimensiones: 390×844, 768×1024, 1440×900 y 1920×1080. Se espera al contenido funcional y al final de las transiciones antes de capturar; no se usan esqueletos de carga como evidencia de una pantalla terminada. Los full-page conservan la barra móvil fija a la altura de su viewport; no representa un corte del contenido.

| Escena                                            | Móvil 390                       | Tablet 768                      | Escritorio 1440                  | Amplio 1920                      |
| ------------------------------------------------- | ------------------------------- | ------------------------------- | -------------------------------- | -------------------------------- |
| Calendario J10, cinco partidos y descanso         | [Ver](calendar-390.png)         | [Ver](calendar-768.png)         | [Ver](calendar-1440.png)         | [Ver](calendar-1920.png)         |
| Calendario filtrado, nombre largo/campo pendiente | [Ver](team-calendar-390.png)    | [Ver](team-calendar-768.png)    | [Ver](team-calendar-1440.png)    | [Ver](team-calendar-1920.png)    |
| Selector de jornada con foco                      | [Ver](round-selector-390.png)   | [Ver](round-selector-768.png)   | [Ver](round-selector-1440.png)   | [Ver](round-selector-1920.png)   |
| Resultados J1, incluido 0–0                       | [Ver](results-390.png)          | [Ver](results-768.png)          | [Ver](results-1440.png)          | [Ver](results-1920.png)          |
| J9 parcial, cuatro finalizados y un aplazado      | [Ver](partial-results-390.png)  | [Ver](partial-results-768.png)  | [Ver](partial-results-1440.png)  | [Ver](partial-results-1920.png)  |
| Clasificación publicada, once equipos             | [Ver](standings-390.png)        | [Ver](standings-768.png)        | [Ver](standings-1440.png)        | [Ver](standings-1920.png)        |
| Tabla desplazada / columnas esenciales visibles   | [Ver](standings-scroll-390.png) | [Ver](standings-scroll-768.png) | [Ver](standings-scroll-1440.png) | [Ver](standings-scroll-1920.png) |
| Clasificación calculada/provisional               | [Ver](calculated-390.png)       | [Ver](calculated-768.png)       | [Ver](calculated-1440.png)       | [Ver](calculated-1920.png)       |
| A: publicación discrepante y detalle              | [Ver](discrepancy-390.png)      | [Ver](discrepancy-768.png)      | [Ver](discrepancy-1440.png)      | [Ver](discrepancy-1920.png)      |
| Jornada sin partidos                              | [Ver](empty-390.png)            | [Ver](empty-768.png)            | [Ver](empty-1440.png)            | [Ver](empty-1920.png)            |
| Temporada sin disputar, posiciones compartidas    | [Ver](unplayed-390.png)         | [Ver](unplayed-768.png)         | [Ver](unplayed-1440.png)         | [Ver](unplayed-1920.png)         |
| Eliminatoria sin clasificación de liga aplicable  | [Ver](knockout-390.png)         | [Ver](knockout-768.png)         | [Ver](knockout-1440.png)         | [Ver](knockout-1920.png)         |

El selector es nativo: la captura muestra el control enfocado, no una recreación del popup del sistema operativo. Las pruebas comprueban sus 22 jornadas y opción de temporada completa, selección directa y límites. En desktop amplio la tabla cabe completa, por lo que `standings-scroll` coincide con la vista sin scroll.

`regression/` conserva capturas nuevas del resumen aceptado, navegación/contexto y A/B de los tests existentes. Las evidencias históricas [B03.1](../b03-1/README.md) no se sobrescriben. Para comparar la continuidad: [antes segunda móvil](../b03-1/second-390.png), [después resumen móvil](regression/second-390.png), [antes escritorio](../b03-1/second-1440.png), [después resumen escritorio](regression/second-1440.png).

Los contactos `contact-full-ANCHO.jpg` y `contact-viewport-ANCHO.jpg` permiten revisar la validez del conjunto; se reproducen con `powershell -NoProfile -File scripts/b04-contact.ps1`. Los PNG originales son la evidencia de legibilidad. El informe registra problemas corregidos, resultado de revisión y límites de accesibilidad.
